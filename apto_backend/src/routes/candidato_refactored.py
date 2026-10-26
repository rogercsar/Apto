"""
Rotas para gerenciamento de Candidatos (Applicant Tracking System - ATS)
Refatorado com Service Layer + DTOs (Marshmallow)
"""

from flask import Blueprint, request, jsonify, g
from functools import wraps
from datetime import datetime
from marshmallow import ValidationError

from src.models import db, Candidato, Vaga, Usuario, Empresa, TipoUsuarioEnum, AnotacaoCandidato
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token
from src.services import CandidatoService
from src.schemas import CandidatoSchema, CandidatoCreateSchema, CandidatoUpdateSchema, MoverEtapaSchema, AtualizarStatusSchema

candidato_bp = Blueprint('candidato', __name__)


def obter_empresa_contexto(usuario, dados=None):
    """
    Resolve empresa_id para operações ATS.
    - Usuários comuns: usa usuario.empresa_id
    - SUPERADMIN sem empresa fixa: aceita empresa_id por body/query/header
    - Fallback: se existir apenas uma empresa no sistema, usa automaticamente
    """
    if not usuario:
        return None

    if usuario.empresa_id:
        g.empresa_contexto_id = usuario.empresa_id
        return usuario.empresa_id

    if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
        return None

    empresa_id_raw = None
    if isinstance(dados, dict):
        empresa_id_raw = dados.get('empresa_id')

    if empresa_id_raw is None:
        empresa_id_raw = request.args.get('empresa_id') or request.headers.get('X-Empresa-Id')

    if empresa_id_raw is not None and str(empresa_id_raw).strip() != '':
        try:
            empresa_id = int(empresa_id_raw)
        except (TypeError, ValueError):
            return None

        empresa = Empresa.query.get(empresa_id)
        if empresa:
            g.empresa_contexto_id = empresa.id
            return empresa.id
        return None

    empresas = Empresa.query.limit(2).all()
    if len(empresas) == 1:
        g.empresa_contexto_id = empresas[0].id
        return empresas[0].id

    return None


def apenas_admin_ou_analista(f):
    """Decorator para permitir apenas ADMIN, ANALISTA ou DECISOR"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario or usuario.tipo_usuario not in [
            TipoUsuarioEnum.SUPERADMIN,
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR
        ]:
            return jsonify({'erro': 'Acesso negado. Apenas ADMIN ou ANALISTA podem acessar.'}), 403
        return f(*args, **kwargs)
    return decorated_function


# ==================== LISTAR ====================

@requer_autenticacao
@candidato_bp.route('/candidatos', methods=['GET'])
def listar_candidatos():
    """
    Lista todos os candidatos da empresa com filtros opcionais.
    Filtros: vaga_id, status, nome, email
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        # Monta filtros
        filtros = {}
        if request.args.get('vaga_id'):
            g.vaga_contexto_id = int(request.args.get('vaga_id'))
            filtros['vaga_id'] = g.vaga_contexto_id
        if request.args.get('status'):
            filtros['status'] = request.args.get('status')
        if request.args.get('nome'):
            filtros['nome'] = request.args.get('nome')
        if request.args.get('email'):
            filtros['email'] = request.args.get('email')
        # Paginação (se fornecida)
        if request.args.get('page'):
            filtros['page'] = request.args.get('page')
        if request.args.get('per_page'):
            filtros['per_page'] = request.args.get('per_page')

        # Chama service (pode retornar lista ou dicionário com paginação)
        candidatos_data = CandidatoService.listar_candidatos(filtros, empresa_id)

        schema = CandidatoSchema(many=True)

        if isinstance(candidatos_data, dict):
            items = candidatos_data.get('candidatos') or []
            resultado = schema.dump(items)
            return jsonify({
                'candidatos': resultado,
                'total': candidatos_data.get('total', len(resultado)),
                'page': candidatos_data.get('page'),
                'per_page': candidatos_data.get('per_page')
            }), 200

        # compatibilidade: lista simples
        resultado = schema.dump(candidatos_data)
        return jsonify({
            'candidatos': resultado,
            'total': len(resultado)
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[CANDIDATO] Erro em listar_candidatos: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar candidatos: {str(e)}'}), 500


# ==================== OBTER ====================

@requer_autenticacao
@candidato_bp.route('/candidatos/<int:candidato_id>', methods=['GET'])
def obter_candidato(candidato_id):
    """Obtém um candidato pelo ID."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        candidato = CandidatoService.obter_candidato(candidato_id, empresa_id)

        schema = CandidatoSchema()
        resultado = schema.dump(candidato)

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[CANDIDATO] Erro em obter_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao obter candidato: {str(e)}'}), 500


# ==================== CRIAR ====================

@requer_autenticacao
@candidato_bp.route('/candidatos', methods=['POST'])
def criar_candidato():
    """
    Cria um novo candidato (inscrição em vaga).
    Se candidato já existe (por email), reutiliza para nova vaga.
    """
    try:
        usuario = obter_usuario_do_token()
        dados = request.json or {}
        empresa_id = obter_empresa_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        # Valida com schema
        schema = CandidatoCreateSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Cria candidato via service
        candidato = CandidatoService.criar_candidato(dados_validados, empresa_id)

        # Serializa resposta
        schema_resposta = CandidatoSchema()
        resultado = schema_resposta.dump(candidato)

        return jsonify({
            'mensagem': 'Candidato criado com sucesso',
            'candidato': resultado
        }), 201

    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[CANDIDATO] Erro em criar_candidato: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar candidato: {str(e)}'}), 500


# ==================== ATUALIZAR ====================

@requer_autenticacao
@candidato_bp.route('/candidatos/<int:candidato_id>', methods=['PUT', 'PATCH'])
def atualizar_candidato(candidato_id):
    """
    Atualiza dados de um candidato.
    Campos de stage (etapa_atual, resultado_etapa) são ignorados.
    Use mover_etapa para essas operações.
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        dados = request.json or {}

        # Valida com schema
        schema = CandidatoUpdateSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Atualiza via service
        candidato = CandidatoService.atualizar_candidato(
            candidato_id,
            dados_validados,
            empresa_id
        )

        # Serializa resposta
        schema_resposta = CandidatoSchema()
        resultado = schema_resposta.dump(candidato)

        return jsonify({
            'mensagem': 'Candidato atualizado com sucesso',
            'candidato': resultado
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[CANDIDATO] Erro em atualizar_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao atualizar candidato: {str(e)}'}), 500


# ==================== STATUS ====================

@requer_autenticacao
@apenas_admin_ou_analista
@candidato_bp.route('/candidatos/<int:candidato_id>/status', methods=['PUT'])
def atualizar_status_candidato(candidato_id):
    """
    Atualiza status de um candidato.
    Se incluir etapa_destino, registra movimento no histórico.
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        dados = request.json or {}

        # Valida com schema
        schema = AtualizarStatusSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Atualiza via service
        candidato = CandidatoService.atualizar_status_candidato(
            candidato_id,
            dados_validados,
            empresa_id,
            usuario.id
        )

        # Serializa resposta
        schema_resposta = CandidatoSchema()
        resultado = schema_resposta.dump(candidato)

        return jsonify({
            'mensagem': 'Status atualizado com sucesso',
            'candidato': resultado
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[CANDIDATO] Erro em atualizar_status_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao atualizar status: {str(e)}'}), 500


# ==================== MOVIMENTAÇÃO ====================

@requer_autenticacao
@apenas_admin_ou_analista
@candidato_bp.route('/candidatos/<int:candidato_id>/mover-etapa', methods=['POST'])
def mover_candidato_etapa(candidato_id):
    """
    Move um candidato para uma nova etapa.
    Registra movimento no histórico com responsável.
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        dados = request.json or {}

        # Valida com schema
        schema = MoverEtapaSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Move via service
        candidato = CandidatoService.mover_candidato_etapa(
            candidato_id,
            dados_validados,
            empresa_id,
            usuario.id
        )

        # Serializa resposta
        schema_resposta = CandidatoSchema()
        resultado = schema_resposta.dump(candidato)

        return jsonify({
            'mensagem': 'Candidato movido de etapa com sucesso',
            'candidato': resultado
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[CANDIDATO] Erro em mover_candidato_etapa: {str(e)}")
        return jsonify({'erro': f'Erro ao mover candidato: {str(e)}'}), 500


# ==================== MOVIMENTAÇÃO CANDIDATURA (KANBAN) ====================

@candidato_bp.route('/candidaturas/<int:candidato_vaga_id>/mover-etapa', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def mover_candidatura_etapa(usuario, candidato_vaga_id):
    """
    Move uma candidatura específica para nova etapa.
    Usado para drag-drop no Kanban.
    Diferente de mover_candidato_etapa: opera direto na CandidatoVaga.
    """
    try:
        dados = request.json or {}

        # Valida com schema
        schema = MoverEtapaSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            print(f"[CANDIDATO] Erro de validação em mover_candidatura_etapa: {e.messages}")
            return jsonify({'erros': e.messages}), 422

        # Move via service
        candidatura = CandidatoService.mover_candidatura_etapa(
            candidato_vaga_id,
            dados_validados,
            usuario.id
        )

        resultado = candidatura.to_dict()

        return jsonify({
            'mensagem': 'Candidatura movida de etapa com sucesso',
            'candidatura': resultado
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[CANDIDATO] Erro em mover_candidatura_etapa: {str(e)}")
        return jsonify({'erro': f'Erro ao mover candidatura: {str(e)}'}), 500


# ==================== ANOTAÇÕES ====================

@requer_autenticacao
@candidato_bp.route('/candidatos/<int:candidato_id>/anotacoes', methods=['GET'])
def listar_anotacoes_candidato(candidato_id):
    """Lista anotações privadas de um candidato."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        candidato = CandidatoService.obter_candidato(candidato_id, empresa_id)
        anotacoes = AnotacaoCandidato.query.filter_by(candidato_id=candidato_id).all()

        return jsonify({
            'anotacoes': [a.to_dict() for a in anotacoes],
            'total': len(anotacoes)
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[CANDIDATO] Erro em listar_anotacoes_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao listar anotações: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@candidato_bp.route('/candidatos/<int:candidato_id>/anotacoes', methods=['POST'])
def criar_anotacao_candidato(candidato_id):
    """Cria uma anotação privada no candidato."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        candidato = CandidatoService.obter_candidato(candidato_id, empresa_id)
        dados = request.json or {}

        if not dados.get('conteudo'):
            return jsonify({'erro': 'Conteúdo da anotação é obrigatório'}), 400

        anotacao = AnotacaoCandidato(
            candidato_id=candidato_id,
            autor_id=usuario.id,
            conteudo=dados.get('conteudo'),
            etapa_referencia=dados.get('etapa_referencia')
        )

        db.session.add(anotacao)
        db.session.commit()

        return jsonify({
            'mensagem': 'Anotação criada com sucesso',
            'anotacao': anotacao.to_dict()
        }), 201

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[CANDIDATO] Erro em criar_anotacao_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao criar anotação: {str(e)}'}), 500
