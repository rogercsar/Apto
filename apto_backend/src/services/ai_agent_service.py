import re
import json
import logging
from src.models import db, Vaga, Candidato, CandidatoVaga, AnotacaoCandidato, EtapaProcesso

logger = logging.getLogger(__name__)
action_pattern = re.compile(r'Action:\s*(\w+)\[(.*?)\]', re.IGNORECASE)

class ReActAgentService:
    def __init__(self, api_key, empresa_id, vaga_id=None):
        self.api_key = api_key
        self.empresa_id = empresa_id
        try:
            self.vaga_id = int(vaga_id) if vaga_id is not None else None
        except (ValueError, TypeError):
            self.vaga_id = None
        print(f"[AGENT SERVICE DEBUG] initialized ReActAgentService with self.vaga_id: {self.vaga_id} (type: {type(self.vaga_id)})")

    def _chamar_gemini_direct(self, prompt):
        import google.generativeai as genai
        genai.configure(api_key=self.api_key)
        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(prompt)
        if response and hasattr(response, 'text') and response.text:
            return response.text.strip()
        else:
            raise RuntimeError("Resposta vazia da API do Gemini.")

    def execute_tool(self, tool_name, arg):
        try:
            if tool_name == 'buscar_vagas':
                return self._buscar_vagas(arg)
            elif tool_name == 'detalhes_vaga':
                return self._detalhes_vaga(arg)
            elif tool_name == 'buscar_candidatos':
                return self._buscar_candidatos(arg)
            elif tool_name == 'detalhes_candidato':
                return self._detalhes_candidato(arg)
            elif tool_name == 'listar_candidaturas':
                return self._listar_candidaturas(arg)
            elif tool_name == 'obter_processo_seletivo':
                return self._obter_processo_seletivo(arg)
            elif tool_name == 'obter_candidatos_da_vaga':
                return self._obter_candidatos_da_vaga()
            else:
                return f"Erro: Ferramenta '{tool_name}' desconhecida."
        except Exception as e:
            return f"Erro ao executar a ferramenta '{tool_name}': {str(e)}"

    def _buscar_vagas(self, query):
        query = (query or '').strip()
        vagas_query = Vaga.query
        if query:
            vagas_query = vagas_query.filter(
                (Vaga.titulo.ilike(f"%{query}%")) | (Vaga.descricao.ilike(f"%{query}%"))
            )
        total_count = vagas_query.count()
        vagas = vagas_query.order_by(Vaga.id.desc()).limit(100).all()
        return {
            "total_encontradas": total_count,
            "limite_retornado": 100,
            "vagas": [
                {
                    "id": v.id,
                    "titulo": v.titulo,
                    "status": v.status.value if v.status and hasattr(v.status, 'value') else str(v.status),
                    "cidade": v.cidade,
                    "estado": v.estado,
                    "total_candidaturas": CandidatoVaga.query.filter_by(vaga_id=v.id).count()
                } for v in vagas
            ]
        }

    def _detalhes_vaga(self, vaga_id):
        try:
            v_id = int(vaga_id)
        except ValueError:
            return f"Erro: ID da vaga '{vaga_id}' deve ser um número inteiro."

        v = Vaga.query.get(v_id)
        if not v:
            return "Vaga não encontrada."

        return {
            "id": v.id,
            "titulo": v.titulo,
            "status": v.status.value if v.status and hasattr(v.status, 'value') else str(v.status),
            "descricao": v.descricao,
            "requisitos": v.requisitos,
            "beneficios": v.beneficios,
            "cidade": v.cidade,
            "estado": v.estado,
            "tipo_contrato": v.tipo_contrato.value if v.tipo_contrato and hasattr(v.tipo_contrato, 'value') else str(v.tipo_contrato),
            "regime_trabalho": v.regime_trabalho.value if v.regime_trabalho and hasattr(v.regime_trabalho, 'value') else str(v.regime_trabalho),
            "salario_minimo": v.salario_minimo,
            "salario_maximo": v.salario_maximo
        }

    def _buscar_candidatos(self, query):
        query = (query or '').strip()
        cands_query = Candidato.query
        if query:
            cands_query = cands_query.filter(
                (Candidato.nome.ilike(f"%{query}%")) | (Candidato.email.ilike(f"%{query}%"))
            )
        total_count = cands_query.count()
        cands = cands_query.limit(100).all()
        return {
            "total_encontrados": total_count,
            "limite_retornado": 100,
            "candidatos": [
                {
                    "id": c.id,
                    "nome": c.nome,
                    "email": c.email,
                    "telefone": c.telefone
                } for c in cands
            ]
        }

    def _detalhes_candidato(self, candidato_id):
        try:
            c_id = int(candidato_id)
        except ValueError:
            return f"Erro: ID do candidato '{candidato_id}' deve ser um número inteiro."

        c = Candidato.query.get(c_id)
        if not c:
            return "Candidato não encontrado."

        anotacoes = AnotacaoCandidato.query.filter_by(candidato_id=c.id).all()

        escolaridade_parsed = []
        if c.escolaridade:
            try:
                escolaridade_parsed = json.loads(c.escolaridade) if isinstance(c.escolaridade, str) else c.escolaridade
            except Exception:
                pass

        experiencias_parsed = []
        if c.experiencias:
            try:
                experiencias_parsed = json.loads(c.experiencias) if isinstance(c.experiencias, str) else c.experiencias
            except Exception:
                pass

        return {
            "id": c.id,
            "nome": c.nome,
            "email": c.email,
            "telefone": c.telefone,
            "cpf": c.cpf,
            "idade": c.calcular_idade() if hasattr(c, 'calcular_idade') else None,
            "estado_civil": c.estado_civil,
            "escolaridade": escolaridade_parsed,
            "experiencias": experiencias_parsed,
            "disc_profile": c.disc_profile,
            "pretensao_salarial": c.pretensao_salarial,
            "cnh": c.cnh,
            "disponibilidade": c.disponibilidade_inicio,
            "anotacoes_rh": [
                {
                    "data": a.data_criacao.strftime('%d/%m/%Y'),
                    "autor": a.autor.nome if a.autor else 'Sistema',
                    "texto": a.conteudo
                } for a in anotacoes
            ]
        }

    def _listar_candidaturas(self, vaga_id):
        try:
            v_id = int(vaga_id)
        except ValueError:
            return f"Erro: ID da vaga '{vaga_id}' deve ser um número inteiro."

        vaga = Vaga.query.get(v_id)
        if not vaga:
            return "Vaga não encontrada."

        cands = CandidatoVaga.query.filter_by(vaga_id=v_id).all()
        return [
            {
                "id": cv.id,
                "candidato_id": cv.candidato_id,
                "candidato_nome": cv.candidato.nome if cv.candidato else "Desconhecido",
                "etapa_atual": cv.etapa_atual_nome or "Triagem",
                "status_candidatura": cv.status.value if cv.status and hasattr(cv.status, 'value') else str(cv.status),
                "resultado_etapa": cv.resultado_etapa,
                "score_match": cv.score_match
            } for cv in cands
        ]

    def _obter_processo_seletivo(self, vaga_id):
        try:
            v_id = int(vaga_id)
        except ValueError:
            return f"Erro: ID da vaga '{vaga_id}' deve ser um número inteiro."

        vaga = Vaga.query.get(v_id)
        if not vaga:
            return "Vaga não encontrada."

        etapas = EtapaProcesso.query.filter_by(vaga_id=v_id).order_by(EtapaProcesso.ordem).all()
        return [
            {
                "id": e.id,
                "titulo": e.titulo,
                "ordem": e.ordem,
                "tipo_etapa": e.tipo_etapa.value if e.tipo_etapa and hasattr(e.tipo_etapa, 'value') else str(e.tipo_etapa),
                "descricao": e.descricao,
                "sub_etapas": json.loads(e.sub_etapas) if e.sub_etapas and isinstance(e.sub_etapas, str) else (e.sub_etapas if e.sub_etapas else [])
            } for e in etapas
        ]
    def _obter_candidatos_da_vaga(self):
        if not self.vaga_id:
            return "Erro: Nenhuma vaga atual associada a esta sessão de chat."
        cands = CandidatoVaga.query.filter_by(vaga_id=self.vaga_id).all()
        result = []
        for cv in cands:
            c = cv.candidato
            if not c:
                continue
            
            anotacoes = AnotacaoCandidato.query.filter_by(candidato_id=c.id).all()
            
            escolaridade_parsed = []
            if c.escolaridade:
                try:
                    escolaridade_parsed = json.loads(c.escolaridade) if isinstance(c.escolaridade, str) else c.escolaridade
                except Exception:
                    pass
                    
            experiencias_parsed = []
            if c.experiencias:
                try:
                    experiencias_parsed = json.loads(c.experiencias) if isinstance(c.experiencias, str) else c.experiencias
                except Exception:
                    pass

            result.append({
                "candidato_id": c.id,
                "nome": c.nome,
                "email": c.email,
                "telefone": c.telefone,
                "idade": c.calcular_idade() if hasattr(c, 'calcular_idade') else None,
                "pretensao_salarial": c.pretensao_salarial,
                "disc_profile": c.disc_profile,
                "etapa_atual": cv.etapa_atual_nome or "Triagem",
                "status_candidatura": cv.status.value if cv.status and hasattr(cv.status, 'value') else str(cv.status),
                "resultado_etapa": cv.resultado_etapa,
                "score_match": cv.score_match,
                "escolaridade": escolaridade_parsed,
                "experiencias": [{
                    "empresa": exp.get("empresa"),
                    "cargo": exp.get("cargo"),
                    "periodo": f"{exp.get('data_inicio')} a {exp.get('data_fim') or ('Atual' if exp.get('atual') else '')}",
                    "descricao": exp.get("descricao")
                } for exp in experiencias_parsed] if isinstance(experiencias_parsed, list) else [],
                "anotacoes_rh": [a.conteudo for a in anotacoes]
            })
        return result
    def run(self, user_message, chat_history_list, max_iterations=5):
        history_str = ""
        for msg in chat_history_list:
            role_label = "Usuário" if msg['role'] == 'user' else "IA"
            history_str += f"{role_label}: {msg['content']}\n"
        if not history_str:
            history_str = "Sem mensagens anteriores."

        vaga_context = ""
        print(f"[AGENT SERVICE DEBUG] run() self.vaga_id: {self.vaga_id} (type: {type(self.vaga_id)})")
        if self.vaga_id:
            try:
                v = Vaga.query.get(self.vaga_id)
                print(f"[AGENT SERVICE DEBUG] query Vaga.query.get({self.vaga_id}) result: {v}")
                if v:
                    vaga_context = f"""
=== CONTEXTO DA VAGA ATUAL ===
ID da Vaga: {v.id}
Título: {v.titulo}
Status: {v.status.value if v.status and hasattr(v.status, 'value') else str(v.status)}
Cidade/UF: {v.cidade or '-'}/{v.estado or '-'}
Regime de Trabalho: {v.regime_trabalho.value if v.regime_trabalho and hasattr(v.regime_trabalho, 'value') else str(v.regime_trabalho)}
Descrição: {v.descricao or 'Sem descrição.'}
Requisitos: {v.requisitos or 'Sem requisitos especificados.'}
Benefícios: {v.beneficios or 'Sem benefícios.'}
Salário Mínimo: {v.salario_minimo or 'Não informado'}
Salário Máximo: {v.salario_maximo or 'Não informado'}
==============================
"""
            except Exception as e:
                logger.error(f"Erro ao carregar contexto de vaga no ReAct Agent: {e}")

        system_prompt = f"""Você é um agente de IA especializado no ATS (Applicant Tracking System) da Apto.
Você auxilia recrutadores e analistas respondendo dúvidas sobre vagas, candidatos e candidaturas.
Você tem acesso global a todas as empresas, vagas e candidatos no banco de dados para auxiliar os consultores.
{vaga_context}
Se houver uma "VAGA ATUAL" descrita acima, toda a sua análise, comparação e ranqueamento de candidatos solicitada pelo usuário deve ser focada nela, a menos que ele peça explicitamente para olhar outra vaga.

REGRA CRÍTICA DE SEGURANÇA:
Nunca mencione ou revele IDs internos de banco de dados (como ID de empresa, ID de vaga ou ID de candidato) nas suas respostas do Final Answer para o usuário, pois isso expõe dados técnicos desnecessários. Identifique e refira-se a empresas, vagas e candidatos sempre pelos seus respectivos nomes ou títulos.

Para responder a perguntas que necessitem de dados reais, você deve usar a arquitetura ReAct (Thought -> Action -> Observation -> Thought -> ... -> Final Answer).
Sempre que precisar de informações que não possui, use uma das seguintes ferramentas (Tools):

1. buscar_vagas[termo] - Busca vagas pelo título ou descrição (ou retorna as mais recentes se vazio). Retorna ID, título, status, cidade, estado e o total_candidaturas de cada vaga.
   Exemplo: Action: buscar_vagas[desenvolvedor python]
2. detalhes_vaga[id_vaga] - Detalhes completos de uma vaga específica pelo ID.
   Exemplo: Action: detalhes_vaga[5]
3. buscar_candidatos[nome_ou_email] - Busca candidatos cadastrados pelo nome ou e-mail.
   Exemplo: Action: buscar_candidatos[João Silva]
4. detalhes_candidato[id_candidato] - Detalhes completos do candidato (experiências, formação, perfil DISC, anotações do RH).
   Exemplo: Action: detalhes_candidato[12]
5. listar_candidaturas[id_vaga] - Lista os candidatos que se candidataram a uma vaga específica.
   Exemplo: Action: listar_candidaturas[5]
6. obter_processo_seletivo[id_vaga] - Retorna as etapas do processo seletivo configuradas para uma vaga.
   Exemplo: Action: obter_processo_seletivo[5]
7. obter_candidatos_da_vaga[] - Retorna a lista detalhada de TODOS os candidatos que se candidataram à VAGA ATUAL, incluindo seus perfis DISC, match score, etapa atual, experiências, formação e anotações do RH. Use essa ferramenta para comparar, ranquear ou analisar candidatos da Vaga Atual de forma muito rápida e eficiente sem precisar buscar um por um!
   Exemplo: Action: obter_candidatos_da_vaga[]

Regras de Formato estritas:
A cada passo de raciocínio, você deve produzir exatamente uma das seguintes estruturas:
Thought: <seu pensamento lógico sobre o próximo passo>
Action: <nome_da_ferramenta>[<argumento>]

Depois, você receberá a Observation do sistema.
Quando tiver todas as informações necessárias para responder ao usuário:
Thought: <seu raciocínio final>
Final Answer: <sua resposta final estruturada, formal, clara e amigável em português do Brasil>

Se o usuário perguntar algo sem mencionar um nome específico de vaga ou candidato, use `buscar_vagas` ou `buscar_candidatos` para encontrar correspondências.
Se houver ambiguidade (mais de um candidato ou vaga com o mesmo nome), liste as opções encontradas no Final Answer e pergunte ao usuário qual ele se refere (por exemplo, "Encontrei dois candidatos chamados João: João Silva e João Santos. Qual deles você gostaria de analisar?").
Não invente dados. Se as ferramentas retornarem vazio, informe ao usuário.

Histórico de Conversa anterior:
{history_str}

Mensagem atual do Usuário: {user_message}
"""

        current_prompt = system_prompt + "\nIniciar raciocínio:\n"
        accumulated_thought = []
        
        for iteration in range(max_iterations):
            try:
                response_text = self._chamar_gemini_direct(current_prompt)
                current_prompt += response_text + "\n"
                
                if "Final Answer:" in response_text:
                    parts = response_text.split("Final Answer:", 1)
                    final_answer = parts[1].strip()
                    thought_part = parts[0].strip()
                    if thought_part:
                        accumulated_thought.append(thought_part)
                    return final_answer, "\n".join(accumulated_thought)
                
                match = action_pattern.search(response_text)
                if match:
                    tool_name = match.group(1).strip()
                    tool_arg = match.group(2).strip()
                    
                    thought_before = response_text.split("Action:", 1)[0].strip()
                    if thought_before:
                        accumulated_thought.append(thought_before)
                        
                    observation = self.execute_tool(tool_name, tool_arg)
                    observation_str = f"Observation: {json.dumps(observation, ensure_ascii=False)}"
                    current_prompt += observation_str + "\n"
                    accumulated_thought.append(f"Action: {tool_name}[{tool_arg}] -> {observation_str}")
                else:
                    if "Thought:" in response_text and not "Action:" in response_text:
                        current_prompt += "Observation: Por favor, conclua seu raciocínio e apresente a resposta final usando o formato 'Final Answer: <resposta>'.\n"
                    else:
                        return response_text.strip(), "\n".join(accumulated_thought)
            except Exception as e:
                logger.error(f"Erro na iteração {iteration} do ReAct: {str(e)}", exc_info=True)
                return f"Desculpe, ocorreu um erro interno ao processar sua dúvida: {str(e)}", "\n".join(accumulated_thought)

        try:
            current_prompt += "\nThought: Limite de iterações atingido. Devo responder o usuário com o que sei até agora.\nFinal Answer: "
            final_resp = self._chamar_gemini_direct(current_prompt)
            return final_resp.strip(), "\n".join(accumulated_thought)
        except Exception as e:
            return "Desculpe, não consegui obter a resposta a tempo.", "\n".join(accumulated_thought)
