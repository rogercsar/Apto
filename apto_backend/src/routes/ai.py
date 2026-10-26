import os
import logging
import json
from flask import Blueprint, request, jsonify
from datetime import datetime
from src.models import db, Candidato, Vaga, CandidatoVaga, AnotacaoCandidato, TipoUsuarioEnum, ConversaChat, MensagemChat
from src.utils.auth_utils import requer_autenticacao
from src.routes.candidato import apenas_admin_ou_analista
from src.services.ai_agent_service import ReActAgentService
from src.services.access_control_service import access_control_service

logger = logging.getLogger(__name__)

ai_bp = Blueprint('ai', __name__)


def chamar_gemini(api_key, prompt, response_mime_type=None):
    """Chama a API do Gemini via google-generativeai SDK. Retorna texto ou lança exceção."""
    try:
        import google.generativeai as genai
        
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel("gemini-2.5-flash")
        
        config = {}
        if response_mime_type:
            config["response_mime_type"] = response_mime_type
            
        response = model.generate_content(prompt, generation_config=config if config else None)
        
        if response and hasattr(response, 'text') and response.text:
            return response.text.strip()
        else:
            return "Sem resposta da IA."
    except Exception as e:
        logger.error(f"Erro ao chamar Gemini: {str(e)}", exc_info=True)
        raise RuntimeError(f"Erro ao chamar Gemini: {str(e)}")


@ai_bp.route('/candidaturas/<int:candidato_vaga_id>/parecer-ia', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def gerar_parecer_ia(usuario, candidato_vaga_id):
    """
    Analisa anotações, currículo/experiências e perfil DISC do candidato
    e gera automaticamente as Informações Complementares e Aderência ao Perfil da Vaga via IA.
    """
    try:
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        # 1. Busca a candidatura
        candidatura = CandidatoVaga.query.get(candidato_vaga_id)
        if not candidatura:
            return jsonify({'erro': 'Candidatura não encontrada'}), 404

        # 2. Verifica a chave de API
        api_key = os.environ.get('GEMINI_API_KEY')
        if not api_key:
            return jsonify({
                'erro': 'Integração com IA não configurada no servidor (GEMINI_API_KEY faltando)'
            }), 400

        candidato = candidatura.candidato
        vaga = candidatura.vaga

        # 3. Carrega anotações do candidato
        anotacoes = AnotacaoCandidato.query.filter_by(candidato_id=candidato.id).all()
        anotacoes_txt = "\n".join([
            f"- {a.data_criacao.strftime('%d/%m/%Y')} (por {a.autor.nome if a.autor else 'Sistema'}): {a.conteudo}" 
            for a in anotacoes
        ]) if anotacoes else "Sem anotações registradas."

        # 4. Formata o perfil comportamental
        tc_parsed = {}
        if candidato.teste_comportamental:
            try:
                tc_parsed = json.loads(candidato.teste_comportamental) if isinstance(candidato.teste_comportamental, str) else candidato.teste_comportamental
            except Exception:
                pass
        
        disc_profile = candidato.disc_profile or "Não disponível"

        # 5. Formata experiências e escolaridade
        experiencias_txt = ""
        if candidato.experiencias:
            try:
                exp_list = json.loads(candidato.experiencias) if isinstance(candidato.experiencias, str) else candidato.experiencias
                if isinstance(exp_list, list):
                    experiencias_txt = "\n".join([
                        f"- Empresa: {e.get('empresa', '')} | Cargo: {e.get('cargo', '')} | Período: {e.get('data_inicio', '')} a {e.get('data_fim', '') or ('Atual' if e.get('atual') else '')}\n  Atividades: {e.get('descricao', '')}" 
                        for e in exp_list
                    ])
            except Exception:
                pass
        if not experiencias_txt:
            experiencias_txt = "Sem experiências registradas."

        escolaridade_txt = ""
        if candidato.escolaridade:
            try:
                esc_list = json.loads(candidato.escolaridade) if isinstance(candidato.escolaridade, str) else candidato.escolaridade
                if isinstance(esc_list, list):
                    escolaridade_txt = "\n".join([
                          f"- Nível: {esc.get('nivel', '')} | Curso: {esc.get('curso', '')} | Instituição: {esc.get('instituicao', '')} | Concluído: {'Não' if esc.get('cursando') else 'Sim'}" 
                        for esc in esc_list
                    ])
            except Exception:
                pass
        if not escolaridade_txt:
            escolaridade_txt = "Sem escolaridade registrada."

        # Anotações brutas da entrevista inseridas pelo RH
        anotacoes_entrevista_txt = candidatura.anotacoes_entrevista or "Nenhuma anotação de entrevista fornecida."

        # 6. Monta o Prompt para a IA
        prompt = f"""
Você é uma inteligência artificial especialista em Recrutamento e Seleção de Recursos Humanos, atuando no ATS da plataforma Apto.
Seu objetivo é analisar as informações de um candidato a uma vaga e gerar o Parecer Técnico de Seleção (especificamente as seções "Aderência ao Perfil da Vaga" e reescrever as anotações brutas de entrevista para gerar uma "Síntese da Entrevista" profissional e formal).

A análise deve ser extremamente técnica, culta, formal e clara para quem for ler o parecer (diretores, gerentes ou clientes).

Aqui estão os dados da vaga e do candidato:

=== DADOS DA VAGA ===
Título: {vaga.titulo}
Empresa: {vaga.empresa.nome_fantasia if vaga.empresa else 'Não informada'}
Cidade/UF: {vaga.cidade or '-'}/{vaga.estado or '-'}
Descrição/Requisitos: {vaga.descricao or 'Não informados'}

=== DADOS DO CANDIDATO ===
Nome: {candidato.nome}
Idade: {candidato.calcular_idade() if hasattr(candidato, 'calcular_idade') else '-'} anos
CPF: {candidato.cpf}
Estado Civil: {candidato.estado_civil or 'Não informado'}
Pretensão Salarial: {candidato.pretensao_salarial or 'Não informada'}
Contato: {candidato.telefone} | {candidato.email}
CNH: {candidato.cnh or 'Não informado'}
Disponibilidade: {candidato.disponibilidade_inicio or 'Não informada'}

=== FORMAÇÃO ACADÊMICA ===
{escolaridade_txt}

=== EXPERIÊNCIAS PROFISSIONAIS ===
{experiencias_txt}

=== PERFIL COMPORTAMENTAL (DISC / TESTE COMPORTAMENTAL) ===
Perfil DISC Predominante: {disc_profile}
Dados Adicionais do Teste: {json.dumps(tc_parsed, ensure_ascii=False)}

=== ANOTAÇÕES BRUTAS DA ENTREVISTA (REGISTRADAS PELO RH) ===
{anotacoes_entrevista_txt}

=== ANOTAÇÕES EXTRAS SOBRE O CANDIDATO ===
{anotacoes_txt}

---

Com base nesses dados, gere a análise no seguinte formato JSON (retorne APENAS o JSON puro, sem markdown, sem tags ```json ou qualquer outro texto explicativo, pois o resultado será decodificado diretamente):
{{
  "sintese_entrevista": "Texto profissional, formal, polido e bem estruturado que resume e reescreve de forma clara as 'ANOTAÇÕES BRUTAS DA ENTREVISTA' (se fornecidas). Se não houver anotações brutas, elabore um resumo profissional das experiências do candidato.",
  "aderencia_perfil": "Texto da aderência ao perfil da vaga, trazendo os pontos fortes e pontos de atenção de forma muito bem redigida e profissional. Siga este padrão de formatação:\\n\\nPontos de aderência:\\n• item 1\\n• item 2\\n\\nPonto de atenção/desenvolvimento:\\n• item 1\\n• item 2",
  "conclusao": "Uma conclusão crítica, formal e objetiva analisando se o candidato é APTO, PARCIALMENTE APTO ou INAPTO para a vaga. Esta análise deve cruzar de forma explícita os requisitos da vaga com a síntese da entrevista, experiências e o perfil comportamental do candidato."
}}

REGRAS DE FONTE DE DADOS PARA CADA CAMPO (siga rigorosamente, isso é crítico):

1. "aderencia_perfil" deve ser construído EXCLUSIVAMENTE a partir do cruzamento entre:
   - Os requisitos/descrição da vaga (seção "DADOS DA VAGA")
   - A formação acadêmica e as experiências profissionais do candidato (seções "FORMAÇÃO ACADÊMICA" e "EXPERIÊNCIAS PROFISSIONAIS")
   É TERMINANTEMENTE PROIBIDO usar o conteúdo da entrevista (anotações brutas ou síntese) como base para os "Pontos de aderência" ou "Pontos de atenção/desenvolvimento" neste campo. Avalie a aderência de forma técnica e objetiva: tempo de experiência no cargo/área, formação compatível com os requisitos, ferramentas/competências mencionadas no histórico profissional versus as exigidas na vaga. Se algo dito na entrevista for relevante para a adequação técnica, isso deve aparecer apenas na "conclusao", nunca neste campo.

2. "sintese_entrevista" deve ser construído EXCLUSIVAMENTE a partir das "ANOTAÇÕES BRUTAS DA ENTREVISTA". Não incorpore aqui avaliações de aderência à vaga.

3. "conclusao" é o ÚNICO campo que deve integrar TODOS os dados disponíveis de forma crítica e holística: requisitos da vaga, formação, experiências, perfil DISC/comportamental, anotações brutas da entrevista (e a síntese gerada), e anotações extras do RH. Pondere essas informações com a criticidade de um especialista sênior em recrutamento e seleção: aponte eventuais contradições entre o que foi dito na entrevista e o que está registrado no currículo, avalie se o perfil comportamental é compatível com as exigências/cultura da vaga, e justifique o veredito final (APTO, PARCIALMENTE APTO ou INAPTO) citando explicitamente quais evidências, de quais fontes, sustentam essa conclusão.

Lembre-se:
1. O texto gerado deve ser formal, polido, culto e técnico (evite gírias, frases vagas, linguagem coloquial).
2. Não altere e não tente gerar a 'Anotações da Entrevista' e as 'Informações Complementares'. Esses campos são manuais e não devem ser alterados ou inclusos na resposta JSON. A resposta JSON deve conter exclusivamente as chaves 'sintese_entrevista', 'aderencia_perfil' e 'conclusao'.
3. Retorne apenas o JSON decodificável.
"""

        # 7. Chama a IA
        logger.info(f"Gerando Parecer IA para candidatura {candidato_vaga_id} com prompt de {len(prompt)} chars")
        resposta_ia = chamar_gemini(api_key, prompt, response_mime_type="application/json")
        
        # Limpar possíveis marcações de markdown do JSON
        clean_json = resposta_ia.strip()
        if clean_json.startswith("```"):
            lines = clean_json.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            clean_json = "\n".join(lines).strip()
            
        dados_ia = json.loads(clean_json, strict=False)

        # 8. Atualiza e salva a candidatura
        candidatura.sintese_entrevista = dados_ia.get("sintese_entrevista", candidatura.sintese_entrevista)
        candidatura.aderencia_perfil = dados_ia.get("aderencia_perfil", candidatura.aderencia_perfil)
        candidatura.conclusao = dados_ia.get("conclusao", candidatura.conclusao)
        db.session.commit()

        return jsonify({
            "mensagem": "Parecer gerado com IA com sucesso",
            "candidatura": candidatura.to_dict()
        }), 200

    except json.JSONDecodeError as jde:
        logger.error(f"Erro ao decodificar JSON retornado pela IA: {resposta_ia}", exc_info=True)
        return jsonify({'erro': 'Erro ao decodificar dados gerados pela IA', 'detalhes': str(jde)}), 500
    except Exception as e:
        db.session.rollback()
        logger.error(f"Erro em gerar_parecer_ia: {str(e)}", exc_info=True)
        return jsonify({'erro': f'Erro ao processar parecer com IA: {str(e)}'}), 500


@ai_bp.route('/ai/test', methods=['POST'])
def ai_test():
    """
    Endpoint de teste simples para a IA (SEM autenticação).
    Body: { question: str }
    """
    data = request.get_json(silent=True) or {}
    question = (data.get('question') or '').strip()
    
    if not question:
        return jsonify({ 'erro': 'Pergunta é obrigatória.' }), 400
    
    api_key = os.environ.get('GEMINI_API_KEY')
    if not api_key:
        return jsonify({
            'answer': 'GEMINI_API_KEY não configurada',
            'using_ai': False,
            'api_key_set': False
        }), 200
    
    try:
        texto = chamar_gemini(api_key, question)
        return jsonify({ 'answer': texto, 'using_ai': True, 'api_key_set': True }), 200
    except Exception as e:
        return jsonify({ 'erro': str(e), 'using_ai': False, 'api_key_set': True }), 500


# =====================================================================
# CHAT AGENTE IA (ReAct Architecture)
# =====================================================================

def _obter_empresa_id(usuario):
    """Auxiliar seguro para obter o ID da empresa associada à requisição e validar acesso."""
    empresa_id = request.args.get('empresa_id', type=int) or request.headers.get('X-Empresa-Id', type=int)
    if not empresa_id:
        empresa_id = usuario.empresa_id

    if not empresa_id:
        return None

    if not access_control_service.can_access_empresa(usuario, empresa_id):
        return None

    return empresa_id


@ai_bp.route('/ai/agent/conversas', methods=['GET'])
@requer_autenticacao
@apenas_admin_ou_analista
def listar_conversas(usuario):
    """Lista todas as sessões de chat de conversa do usuário logado na empresa selecionada."""
    empresa_id = _obter_empresa_id(usuario)
    if not empresa_id:
        return jsonify({'erro': 'Acesso negado para a empresa selecionada ou ID não especificado.'}), 403

    vaga_id = request.args.get('vaga_id')
    query = ConversaChat.query.filter_by(usuario_id=usuario.id, empresa_id=empresa_id)
    if vaga_id:
        if vaga_id.lower() == 'null':
            query = query.filter(ConversaChat.vaga_id.is_(None))
        else:
            try:
                query = query.filter_by(vaga_id=int(vaga_id))
            except ValueError:
                pass

    conversas = query.order_by(ConversaChat.data_criacao.desc()).all()
    return jsonify([c.to_dict() for c in conversas]), 200


@ai_bp.route('/ai/agent/conversas', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def criar_conversa(usuario):
    """Cria uma nova sessão de conversa de chat para o usuário logado."""
    empresa_id = _obter_empresa_id(usuario)
    if not empresa_id:
        return jsonify({'erro': 'Acesso negado para a empresa selecionada ou ID não especificado.'}), 403

    data = request.get_json(silent=True) or {}
    titulo = data.get('titulo') or 'Nova conversa'
    vaga_id = data.get('vaga_id') or request.args.get('vaga_id')
    if vaga_id:
        try:
            vaga_id = int(vaga_id)
        except ValueError:
            vaga_id = None

    try:
        conversa = ConversaChat(
            titulo=titulo,
            usuario_id=usuario.id,
            empresa_id=empresa_id,
            vaga_id=vaga_id
        )
        db.session.add(conversa)
        db.session.commit()
        return jsonify(conversa.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao criar conversa: {str(e)}'}), 500


@ai_bp.route('/ai/agent/conversas/<int:conversa_id>', methods=['DELETE'])
@requer_autenticacao
@apenas_admin_ou_analista
def deletar_conversa(usuario, conversa_id):
    """Deleta uma sessão de conversa do usuário."""
    empresa_id = _obter_empresa_id(usuario)
    if not empresa_id:
        return jsonify({'erro': 'Acesso negado para a empresa selecionada ou ID não especificado.'}), 403

    conversa = ConversaChat.query.filter_by(id=conversa_id, usuario_id=usuario.id, empresa_id=empresa_id).first()
    if not conversa:
        return jsonify({'erro': 'Conversa não encontrada.'}), 404

    try:
        db.session.delete(conversa)
        db.session.commit()
        return jsonify({'mensagem': 'Conversa removida com sucesso.'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao deletar conversa: {str(e)}'}), 500


@ai_bp.route('/ai/agent/conversas/<int:conversa_id>/mensagens', methods=['GET'])
@requer_autenticacao
@apenas_admin_ou_analista
def listar_mensagens(usuario, conversa_id):
    """Retorna o histórico de mensagens para uma sessão de conversa específica."""
    empresa_id = _obter_empresa_id(usuario)
    if not empresa_id:
        return jsonify({'erro': 'Acesso negado para a empresa selecionada ou ID não especificado.'}), 403

    conversa = ConversaChat.query.filter_by(id=conversa_id, usuario_id=usuario.id, empresa_id=empresa_id).first()
    if not conversa:
        return jsonify({'erro': 'Conversa não encontrada.'}), 404

    mensagens = MensagemChat.query.filter_by(conversa_id=conversa_id).order_by(MensagemChat.data_criacao.asc()).all()
    return jsonify([m.to_dict() for m in mensagens]), 200


@ai_bp.route('/ai/agent/conversas/<int:conversa_id>/mensagens', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def enviar_mensagem_agente(usuario, conversa_id):
    """Envia uma mensagem na conversa e obtém a resposta do agente de IA usando o loop ReAct."""
    empresa_id = _obter_empresa_id(usuario)
    if not empresa_id:
        return jsonify({'erro': 'Acesso negado para a empresa selecionada ou ID não especificado.'}), 403

    api_key = os.environ.get('GEMINI_API_KEY')
    if not api_key:
        return jsonify({'erro': 'Chave de API do Gemini (GEMINI_API_KEY) não configurada no servidor.'}), 400

    conversa = ConversaChat.query.filter_by(id=conversa_id, usuario_id=usuario.id, empresa_id=empresa_id).first()
    if not conversa:
        return jsonify({'erro': 'Conversa não encontrada.'}), 404

    data = request.get_json(silent=True) or {}
    user_content = (data.get('message') or '').strip()

    if not user_content:
        return jsonify({'erro': 'A mensagem não pode ser vazia.'}), 400

    vaga_id = data.get('vaga_id') or request.args.get('vaga_id')
    print(f"\n[AGENT DEBUG] request body keys/values: {list(data.keys())} / {data}")
    print(f"[AGENT DEBUG] request query parameters (args): {dict(request.args)}")
    print(f"[AGENT DEBUG] resolved vaga_id: {vaga_id} (type: {type(vaga_id)})")
    print(f"[AGENT DEBUG] conversa.vaga_id: {conversa.vaga_id} (type: {type(conversa.vaga_id)})")

    if vaga_id:
        try:
            vaga_id = int(vaga_id)
        except ValueError:
            vaga_id = None

    if vaga_id and not conversa.vaga_id:
        try:
            conversa.vaga_id = vaga_id
            db.session.add(conversa)
            db.session.commit()
            print(f"[AGENT DEBUG] Successfully updated conversa.vaga_id to {vaga_id} in DB.")
        except Exception as e:
            logger.error(f"Erro ao salvar vaga_id associado na conversa: {e}")

    try:
        # 1. Salvar a mensagem do usuário no banco
        msg_user = MensagemChat(
            conversa_id=conversa.id,
            role='user',
            content=user_content
        )
        db.session.add(msg_user)
        db.session.flush() # Gerar ID temporário sem commitar tudo ainda

        # Se o título da conversa for "Nova conversa", podemos atualizar dinamicamente para os primeiros caracteres da pergunta
        if conversa.titulo == "Nova conversa":
            conversa.titulo = user_content[:40] + ("..." if len(user_content) > 40 else "")

        # 2. Obter as últimas 15 mensagens anteriores da conversa (para dar contexto sem estourar o prompt)
        mensagens_antigas = MensagemChat.query.filter(
            MensagemChat.conversa_id == conversa.id,
            MensagemChat.id != msg_user.id
        ).order_by(MensagemChat.data_criacao.desc()).limit(15).all()
        
        # Inverter para ordem cronológica ascendente
        mensagens_antigas.reverse()
        chat_history = [{'role': m.role, 'content': m.content} for m in mensagens_antigas]

        # 3. Inicializar e executar o agente de IA no loop ReAct
        agent = ReActAgentService(api_key=api_key, empresa_id=empresa_id, vaga_id=conversa.vaga_id or vaga_id)
        final_answer, accumulated_thought = agent.run(
            user_message=user_content,
            chat_history_list=chat_history
        )

        # 4. Salvar a mensagem do assistente e seus pensamentos ReAct
        msg_assistant = MensagemChat(
            conversa_id=conversa.id,
            role='assistant',
            content=final_answer,
            thought=accumulated_thought
        )
        db.session.add(msg_assistant)
        db.session.commit()

        return jsonify({
            'pergunta': msg_user.to_dict(),
            'resposta': msg_assistant.to_dict(),
            'titulo_conversa': conversa.titulo
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error(f"Erro ao processar mensagem do agente de IA: {str(e)}", exc_info=True)
        return jsonify({'erro': f'Erro ao processar raciocínio do agente: {str(e)}'}), 500