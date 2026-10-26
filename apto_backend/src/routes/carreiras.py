"""
Rotas para Página de Carreiras pública (doc.txt seção 3.1).
Endpoints acessíveis sem autenticação para candidatos externos.
"""

from flask import Blueprint, request, jsonify
from datetime import datetime
from sqlalchemy import func
from src.models import db, Vaga, Candidato, CandidatoVaga, Empresa, StatusVagaEnum, StatusCandidatoEnum, EtapaProcesso
from src.utils.candidato_auth_utils import requer_autenticacao_candidato
from src.services.candidato_service import CandidatoService
from src.services.ranqueamento_service import RanqueamentoService
from src.utils.security import limiter


carreiras_bp = Blueprint('carreiras', __name__)


def serializar_vaga_publica(vaga):
    """Retorna apenas campos públicos da vaga, sem dados sensíveis."""
    dados = vaga.to_dict()
    campos_publicos = [
        'id', 'codigo', 'titulo', 'descricao', 'area_atuacao', 'tipo_vaga',
        'nivel_escolaridade', 'cursos_relevantes', 'anos_experiencia', 'experiencias_relevantes',
        'regime_trabalho', 'endereco', 'cidade', 'estado', 'pais',
        'tipo_contrato', 'jornada_trabalho', 'horario_inicio', 'horario_fim',
        'salario_minimo', 'salario_maximo', 'margem_comissao', 'beneficios',
        'idiomas', 'soft_skills', 'responsabilidades', 'requisitos',
        'status', 'data_publicacao', 'data_fechamento', 'logo_vaga_url',
        'total_visualizacoes', 'setor', 'setores', 'tags'
    ]
    return {campo: dados.get(campo) for campo in campos_publicos}


def obter_primeira_etapa_vaga(vaga_id):
    return EtapaProcesso.query.filter_by(vaga_id=vaga_id).order_by(EtapaProcesso.ordem.asc()).first()


@carreiras_bp.route('/<int:empresa_id>', methods=['GET'])
@limiter.exempt
def pagina_carreiras(empresa_id):
    """
    Página de carreiras pública - lista vagas abertas de uma empresa e suas filiais.
    Não requer autenticação.
    """
    try:
        from sqlalchemy.orm import joinedload

        empresa = Empresa.query.get(empresa_id)
        if not empresa:
            return jsonify({'erro': 'Empresa não encontrada'}), 404

        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)

        # Eagerly load empresa e empresa_filial para evitar N+1
        vagas = Vaga.query.options(
            joinedload(Vaga.empresa),
            joinedload(Vaga.empresa_filial),
        ).filter(
            db.or_(
                Vaga.empresa_id.in_(empresa_ids),
                Vaga.empresa_filial_id.in_(empresa_ids)
            ),
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).order_by(Vaga.data_publicacao.desc()).all()

        print(f"[CARREIRAS] /{empresa_id} - Total vagas EM_ANDAMENTO encontradas: {len(vagas)}")

        vagas_publicas = []
        for vaga in vagas:
            try:
                vagas_publicas.append(vaga.to_dict_publico())
            except Exception as e_vaga:
                print(f"[CARREIRAS] Erro ao serializar vaga id={vaga.id}: {str(e_vaga)}")

        return jsonify({
            'empresa': {
                'id': empresa.id,
                'razao_social': getattr(empresa, 'razao_social', None),
                'nome_fantasia': empresa.nome_fantasia,
                'descricao': empresa.carreiras_descricao or empresa.descricao,
                'logo_url': empresa.logo_url,
                'banner_url': empresa.carreiras_banner_url,
            },
            'vagas': vagas_publicas,
            'total_vagas': len(vagas_publicas),
        }), 200

    except Exception as e:
        print(f"[CARREIRAS] Erro: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao carregar carreiras: {str(e)}'}), 500

@carreiras_bp.route('/todas', methods=['GET'])
@limiter.exempt
def listar_todas_vagas_publicas():
    """
    Lista todas as vagas abertas de todas as empresas.
    Não requer autenticação.
    Equivalente a: SELECT e.nome, e.tipo, v.* FROM vagas v INNER JOIN empresa e ON e.id = v.empresa_id
    """
    try:
        from sqlalchemy.orm import joinedload

        # Eagerly load empresa e empresa_filial para evitar N+1 e garantir dados da empresa
        vagas = Vaga.query.options(
            joinedload(Vaga.empresa),
            joinedload(Vaga.empresa_filial),
        ).filter(
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).order_by(Vaga.data_publicacao.desc()).all()

        print(f"[CARREIRAS] /todas - Total vagas EM_ANDAMENTO encontradas no banco: {len(vagas)}")

        vagas_publicas = []
        erros_serializacao = 0
        for vaga in vagas:
            try:
                vagas_publicas.append(vaga.to_dict_publico())
            except Exception as e_vaga:
                erros_serializacao += 1
                print(f"[CARREIRAS] Erro ao serializar vaga id={vaga.id} titulo='{vaga.titulo}': {str(e_vaga)}")

        if erros_serializacao > 0:
            print(f"[CARREIRAS] AVISO: {erros_serializacao} vagas falharam na serialização (de {len(vagas)} total)")

        print(f"[CARREIRAS] /todas - Retornando {len(vagas_publicas)} vagas serializadas com sucesso")

        return jsonify({
            'empresa': None,
            'vagas': vagas_publicas,
            'total_vagas': len(vagas_publicas),
        }), 200

    except Exception as e:
        print(f"[CARREIRAS] Erro em listar_todas_vagas_publicas: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao carregar todas as vagas: {str(e)}'}), 500


@carreiras_bp.route('/vaga/<string:vaga_identificador>', methods=['GET'])
@limiter.exempt
def detalhe_vaga_publica_sem_empresa(vaga_identificador):
    """
    Detalhe de uma vaga pública aceitando ID numérico ou slug amigável.
    """
    try:
        from src.utils.seo_prerender import extrair_id_do_slug
        vaga_id = extrair_id_do_slug(vaga_identificador)

        if not vaga_id:
            return jsonify({'erro': 'Identificador de vaga inválido'}), 400

        vaga = Vaga.query.filter(
            Vaga.id == vaga_id,
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).first()

        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        empresa = Empresa.query.get(vaga.empresa_filial_id or vaga.empresa_id)

        return jsonify({
            'vaga': vaga.to_dict_publico(),
            'empresa': {
                'id': empresa.id if empresa else None,
                'razao_social': getattr(empresa, 'razao_social', None),
                'nome_fantasia': empresa.nome_fantasia if empresa else None,
                'logo_url': empresa.logo_url if empresa else None,
                'descricao': (empresa.carreiras_descricao or empresa.descricao) if empresa else None,
                'banner_url': empresa.carreiras_banner_url if empresa else None,
            }
        }), 200

    except Exception as e:
        print(f"[CARREIRAS] Erro em detalhe_vaga_publica_sem_empresa para vaga {vaga_identificador}: {str(e)}")
        return jsonify({'erro': f'Erro ao carregar vaga: {str(e)}'}), 500


@carreiras_bp.route('/<int:empresa_id>/vaga/<string:vaga_identificador>', methods=['GET'])
@limiter.exempt
def detalhe_vaga_publica(empresa_id, vaga_identificador):
    """
    Detalhe de uma vaga pública - visível para candidatos externos (aceita ID ou slug).
    """
    try:
        from src.utils.seo_prerender import extrair_id_do_slug
        from src.services.access_control_service import access_control_service

        vaga_id = extrair_id_do_slug(vaga_identificador)
        if not vaga_id:
            return jsonify({'erro': 'Identificador de vaga inválido'}), 400

        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)

        vaga = Vaga.query.filter(
            Vaga.id == vaga_id,
            db.or_(
                Vaga.empresa_id.in_(empresa_ids),
                Vaga.empresa_filial_id.in_(empresa_ids)
            ),
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).first()

        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        empresa = Empresa.query.get(vaga.empresa_filial_id or vaga.empresa_id)

        return jsonify({
            'vaga': vaga.to_dict_publico(),
            'empresa': {
                'nome_fantasia': empresa.nome_fantasia if empresa else None,
                'logo_url': empresa.logo_url if empresa else None,
            }
        }), 200

    except Exception as e:
        return jsonify({'erro': f'Erro ao carregar vaga: {str(e)}'}), 500


@carreiras_bp.route('/vaga/codigo/<string:codigo>', methods=['GET'])
@limiter.exempt
def detalhe_vaga_publica_por_codigo(codigo):
    """
    Detalhe público de vaga por código.
    Não retorna candidatos nem dados internos sensíveis.
    """
    try:
        codigo_normalizado = (codigo or '').strip()
        if not codigo_normalizado:
            return jsonify({'erro': 'Código da vaga é obrigatório'}), 400

        vaga = Vaga.query.filter(
            func.lower(Vaga.codigo) == codigo_normalizado.lower(),
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).first()

        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        empresa = Empresa.query.get(vaga.empresa_filial_id or vaga.empresa_id)

        return jsonify({
            'vaga': vaga.to_dict_publico(),
            'empresa': {
                'id': empresa.id if empresa else None,
                'razao_social': getattr(empresa, 'razao_social', None),
                'nome_fantasia': empresa.nome_fantasia if empresa else None,
                'descricao': (empresa.carreiras_descricao or empresa.descricao) if empresa else None,
                'logo_url': empresa.logo_url if empresa else None,
                'banner_url': empresa.carreiras_banner_url if empresa else None,
            }
        }), 200

    except Exception as e:
        print(f"[CARREIRAS] Erro ao buscar vaga por código: {str(e)}")
        return jsonify({'erro': f'Erro ao carregar vaga: {str(e)}'}), 500


@carreiras_bp.route('/<int:empresa_id>/vaga/<int:vaga_id>/track-view', methods=['POST'])
@limiter.exempt
def track_view_vaga(empresa_id, vaga_id):
    """
    Rastreia uma visualização de vaga pública (incrementa contador).
    Rota separada para evitar contagem duplicada.
    Retorna 204 (sem conteúdo) para não carregar dados adicionais.
    """
    try:
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)

        vaga = Vaga.query.filter(
            Vaga.id == vaga_id,
            db.or_(
                Vaga.empresa_id.in_(empresa_ids),
                Vaga.empresa_filial_id.in_(empresa_ids)
            ),
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).first()

        if not vaga:
            return '', 404

        # Incrementar visualizações
        vaga.total_visualizacoes = (vaga.total_visualizacoes or 0) + 1
        db.session.commit()

        return '', 204

    except Exception as e:
        print(f"[CARREIRAS] Erro ao rastrear visualização: {str(e)}")
        return '', 500


@carreiras_bp.route('/<int:empresa_id>/vaga/<int:vaga_id>/candidatar', methods=['POST'])
def candidatar_se(empresa_id, vaga_id):
    """
    Inscrição pública de um candidato em uma vaga (doc.txt 6.1).
    Campos obrigatórios: nome, email, telefone, data_nascimento, cpf
    """
    try:
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)

        vaga = Vaga.query.filter(
            Vaga.id == vaga_id,
            db.or_(
                Vaga.empresa_id.in_(empresa_ids),
                Vaga.empresa_filial_id.in_(empresa_ids)
            ),
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).first()

        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada ou não está aberta'}), 404

        dados = request.json

        # Validar campos obrigatórios (doc.txt 6.1)
        campos_obrigatorios = ['nome', 'email', 'telefone', 'data_nascimento', 'cpf']
        for campo in campos_obrigatorios:
            if not dados.get(campo):
                return jsonify({'erro': f'Campo obrigatório: {campo}'}), 400

        # Verificar se candidato já se inscreveu nesta vaga
        candidato = Candidato.query.filter(
            func.upper(Candidato.email) == func.upper(dados['email']),
            Candidato.empresa_id == vaga.empresa_id,
        ).first()

        if candidato:
            candidatura_existente = CandidatoVaga.query.filter_by(
                candidato_id=candidato.id,
                vaga_id=vaga_id,
            ).first()
            if candidatura_existente:
                return jsonify({'erro': 'Você já se inscreveu nesta vaga'}), 409
        else:
            candidato = Candidato(
                nome=dados['nome'],
                email=dados['email'],
                telefone=dados['telefone'],
                data_nascimento=datetime.strptime(dados['data_nascimento'], '%Y-%m-%d').date(),
                cpf=dados['cpf'],
                documentos_pessoais=dados.get('documentos_pessoais'),
                endereco=dados.get('endereco'),
                cidade=dados.get('cidade'),
                estado=dados.get('estado'),
                linkedin=dados.get('linkedin'),
                portfolio=dados.get('portfolio'),
                curriculo_url=dados.get('curriculo_url'),
                pretensao_salarial=dados.get('pretensao_salarial'),
                cnh=dados.get('cnh'),
                disponibilidade_inicio=dados.get('disponibilidade_inicio'),
                respostas_roteiro=dados.get('respostas_roteiro'),
                vaga_id=vaga_id,
                anos_experiencia=dados.get('anos_experiencia'),
                status=StatusCandidatoEnum.INSCRITO,
                etapa_atual='Inscrição',
                empresa_id=vaga.empresa_id,
            )
            db.session.add(candidato)
            db.session.flush()

        # Usar CandidatoService para criar candidatura (já possui as travas de ADMISSAO)
        try:
            candidatura = CandidatoService.criar_candidatura_para_vaga(candidato, vaga)
            db.session.commit()
        except ValueError as ve:
            db.session.rollback()
            return jsonify({'erro': str(ve)}), 400
        except Exception as e:
            db.session.rollback()
            return jsonify({'erro': f'Erro ao criar candidatura: {str(e)}'}), 500

        return jsonify({
            'mensagem': 'Inscrição realizada com sucesso!',
            'candidato_id': candidato.id,
            'candidato_vaga_id': candidatura.id,
        }), 201

    except Exception as e:
        db.session.rollback()
        print(f"[CARREIRAS] Erro em candidatar_se: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao realizar inscrição: {str(e)}'}), 500


@carreiras_bp.route('/<int:empresa_id>/vaga/<int:vaga_id>/candidatar-autenticado', methods=['POST'])
@requer_autenticacao_candidato
def candidatar_se_autenticado(empresa_id, vaga_id):
    """
    Inscrição pública de um candidato já autenticado.
    Usa os dados do candidato já existentes no banco e valida-os contra a vaga.
    """
    try:
        candidato = request.candidato
        dados = request.get_json(silent=True) or {}
        
        # 1. Update candidate with provided data if any
        atualizou = False
        import json
        
        if 'escolaridade' in dados and dados['escolaridade']:
            if isinstance(dados['escolaridade'], list):
                candidato.escolaridade = json.dumps(dados['escolaridade'])
            else:
                candidato.escolaridade = json.dumps([dados['escolaridade']])
            atualizou = True
        
        if 'cidade' in dados and dados['cidade']:
            candidato.cidade = dados['cidade']
            atualizou = True
            
        if 'estado' in dados and dados['estado']:
            candidato.estado = dados['estado']
            atualizou = True

        if 'modalidade_trabalho' in dados and dados['modalidade_trabalho']:
            candidato.modalidade_trabalho = dados['modalidade_trabalho']
            atualizou = True

        if 'pretensao_salarial' in dados and dados['pretensao_salarial'] is not None:
            candidato.pretensao_salarial = float(dados['pretensao_salarial'])
            atualizou = True
            
        if 'anos_experiencia' in dados and dados['anos_experiencia'] is not None:
            candidato.anos_experiencia = int(dados['anos_experiencia'])
            atualizou = True

        if atualizou:
            db.session.commit()

        # Validar preenchimento do Teste Comportamental (PAT)
        pat_ok = False
        if candidato.teste_comportamental:
            try:
                pat_data = json.loads(candidato.teste_comportamental) if isinstance(candidato.teste_comportamental, str) else candidato.teste_comportamental
                if isinstance(pat_data, dict) and pat_data.get('parte1') and pat_data.get('parte2') and len(pat_data['parte1']) >= 10 and len(pat_data['parte2']) >= 10:
                    pat_ok = True
            except:
                pass
        
        # Lista de campos obrigatórios para candidatura: Apenas Informações Pessoais + Formulário DISC (PAT)
        campos_faltantes = []
        if not candidato.nome:
            campos_faltantes.append('nome')
        if not candidato.cpf:
            campos_faltantes.append('cpf')
        if not candidato.telefone:
            campos_faltantes.append('telefone')
        if not candidato.data_nascimento:
            campos_faltantes.append('data_nascimento')
        if not pat_ok:
            campos_faltantes.append('teste_comportamental')
        
        if campos_faltantes:
            return jsonify({
                'status': 'dados_incompletos',
                'erro': 'Perfil incompleto. As únicas informações obrigatórias são as informações pessoais e o formulário DISC.',
                'campos_faltantes': campos_faltantes
            }), 400
        
        # Validar se a vaga existe e está aberta
        vaga = Vaga.query.filter(
            Vaga.id == vaga_id,
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).first()

        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada ou não está aberta'}), 404

        # Efetuar candidatura via RanqueamentoService (já resolve cálculos de match e evita duplicidade se checado antes)
        # O serviço espera `candidato_id` e `vaga_id` e devolve a candidatura ou erro
        # Verifica duplicidade
        candidatura_existente = CandidatoVaga.query.filter_by(
            candidato_id=candidato.id,
            vaga_id=vaga_id,
        ).first()

        if candidatura_existente:
            return jsonify({'erro': 'Você já se inscreveu nesta vaga'}), 409

        candidatura, score_info, erro = RanqueamentoService.candidato_se_candidata(
            candidato_id=candidato.id,
            vaga_id=vaga_id
        )

        if erro:
            return jsonify({'erro': erro}), 400

        return jsonify({
            'mensagem': 'Inscrição realizada com sucesso!',
            'candidato_vaga_id': candidatura.id,
            'score': score_info
        }), 201

    except Exception as e:
        print(f"[CARREIRAS] Erro em candidatar_se_autenticado: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao realizar aplicação: {str(e)}'}), 500
