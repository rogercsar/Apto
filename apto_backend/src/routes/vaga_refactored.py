"""
Rotas para gerenciamento de Vagas (Applicant Tracking System - ATS)
Refatorado com Service Layer + DTOs (Marshmallow)
"""

from flask import Blueprint, request, jsonify
from functools import wraps
from marshmallow import ValidationError

from src.models import db, Vaga, Empresa, TipoUsuarioEnum
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token
from src.services import VagaService
from src.schemas import VagaSchema, VagaCreateSchema, VagaUpdateSchema, KanbanSchema, DashboardVagaSchema

vaga_bp = Blueprint('vaga', __name__)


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
        return empresa.id if empresa else None

    empresas = Empresa.query.limit(2).all()
    if len(empresas) == 1:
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
@vaga_bp.route('/vagas', methods=['GET'])
def listar_vagas():
    """
    Lista todas as vagas da empresa com filtros opcionais.
    Filtros: status, area, titulo
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        # Monta filtros
        filtros = {}
        if request.args.get('status'):
            filtros['status'] = request.args.get('status')
        if request.args.get('area'):
            filtros['area'] = request.args.get('area')
        if request.args.get('titulo'):
            filtros['titulo'] = request.args.get('titulo')

        # Chama service
        vagas = VagaService.listar_vagas(filtros, empresa_id)

        # Serializa com schema
        schema = VagaSchema(many=True)
        resultado = schema.dump(vagas)

        return jsonify({
            'vagas': resultado,
            'total': len(resultado)
        }), 200

    except Exception as e:
        print(f"[VAGA] Erro em listar_vagas: {str(e)}")
        return jsonify({'erro': f'Erro ao listar vagas: {str(e)}'}), 500


# ==================== OBTER ====================

@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['GET'])
def obter_vaga(vaga_id):
    """Obtém uma vaga pelo ID."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        vaga = VagaService.obter_vaga(vaga_id, empresa_id)

        schema = VagaSchema()
        resultado = schema.dump(vaga)

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em obter_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao obter vaga: {str(e)}'}), 500


# ==================== CRIAR ====================

@requer_autenticacao
@apenas_admin_ou_analista
@vaga_bp.route('/vagas', methods=['POST'])
def criar_vaga():
    """Cria uma nova vaga."""
    try:
        usuario = obter_usuario_do_token()
        dados = request.json or {}
        empresa_id = obter_empresa_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        # Valida com schema
        schema = VagaCreateSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Cria vaga via service
        vaga = VagaService.criar_vaga(dados_validados, empresa_id)

        # Serializa resposta
        schema_resposta = VagaSchema()
        resultado = schema_resposta.dump(vaga)

        return jsonify({
            'mensagem': 'Vaga criada com sucesso',
            'vaga': resultado
        }), 201

    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[VAGA] Erro em criar_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao criar vaga: {str(e)}'}), 500


# ==================== ATUALIZAR ====================

@requer_autenticacao
@apenas_admin_ou_analista
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['PUT', 'PATCH'])
def atualizar_vaga(vaga_id):
    """Atualiza uma vaga."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        dados = request.json or {}

        # Valida com schema
        schema = VagaUpdateSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Atualiza via service
        vaga = VagaService.atualizar_vaga(vaga_id, dados_validados, empresa_id)

        # Serializa resposta
        schema_resposta = VagaSchema()
        resultado = schema_resposta.dump(vaga)

        return jsonify({
            'mensagem': 'Vaga atualizada com sucesso',
            'vaga': resultado
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em atualizar_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao atualizar vaga: {str(e)}'}), 500


# ==================== DELETAR ====================

@requer_autenticacao
@apenas_admin_ou_analista
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['DELETE'])
def deletar_vaga(vaga_id):
    """Deleta uma vaga."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        VagaService.deletar_vaga(vaga_id, empresa_id)

        return jsonify({
            'mensagem': 'Vaga deletada com sucesso'
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em deletar_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao deletar vaga: {str(e)}'}), 500


# ==================== CANDIDATOS DA VAGA ====================

@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>/candidatos', methods=['GET'])
def listar_candidatos_vaga(vaga_id):
    """
    Lista candidatos de uma vaga com filtros opcionais.
    Filtros: status, etapa_id, nome
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        # Verifica se vaga existe (e pertence à empresa)
        VagaService.obter_vaga(vaga_id, empresa_id)

        # Monta filtros
        filtros = {}
        if request.args.get('status'):
            filtros['status'] = request.args.get('status')
        if request.args.get('etapa_id'):
            filtros['etapa_id'] = int(request.args.get('etapa_id'))
        if request.args.get('nome'):
            filtros['nome'] = request.args.get('nome')
        if request.args.get('page'):
            filtros['page'] = request.args.get('page')
        if request.args.get('per_page'):
            filtros['per_page'] = request.args.get('per_page')

        # Lista candidatos via service
        candidatos_data = VagaService.listar_candidatos_vaga(vaga_id, filtros)

        if isinstance(candidatos_data, dict):
            return jsonify({
                'candidatos': candidatos_data.get('candidatos', []),
                'total': candidatos_data.get('total', 0),
                'page': candidatos_data.get('page'),
                'per_page': candidatos_data.get('per_page'),
            }), 200

        return jsonify({
            'candidatos': candidatos_data,
            'total': len(candidatos_data)
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em listar_candidatos_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao listar candidatos: {str(e)}'}), 500


# ==================== KANBAN ====================

@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>/kanban', methods=['GET'])
def obter_kanban_vaga(vaga_id):
    """
    Retorna estrutura Kanban para uma vaga.
    Agrupa candidaturas por etapa com cards para drag-drop.
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        # Verifica se vaga existe (e pertence à empresa)
        VagaService.obter_vaga(vaga_id, empresa_id)

        # Obtém estrutura Kanban
        kanban = VagaService.obter_kanban_vaga(vaga_id)

        # Serializa com schema
        schema = KanbanSchema()
        resultado = schema.dump(kanban)

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em obter_kanban_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao obter kanban: {str(e)}'}), 500


# ==================== DASHBOARD ====================

@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>/dashboard', methods=['GET'])
def dashboard_vaga(vaga_id):
    """
    Retorna dados para dashboard de uma vaga.
    Inclui contagem por status, taxa de progresso, etc.
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        # Verifica se vaga existe (e pertence à empresa)
        VagaService.obter_vaga(vaga_id, empresa_id)

        # Obtém dashboard
        dashboard = VagaService.dashboard_vaga(vaga_id)

        # Serializa com schema
        schema = DashboardVagaSchema()
        resultado = schema.dump(dashboard)

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em dashboard_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao obter dashboard: {str(e)}'}), 500
