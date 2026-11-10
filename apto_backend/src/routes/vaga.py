"""
Rotas para gerenciamento de Vagas (Applicant Tracking System - ATS)
Refatorado com Service Layer + DTOs (Marshmallow)
"""

from flask import Blueprint, request, jsonify, g
from functools import wraps
from marshmallow import ValidationError

from src.models import db, Vaga, Empresa, TipoUsuarioEnum, UsuarioEmpresaAcesso
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token
from src.services import VagaService
from src.services.access_control_service import access_control_service
from src.services.ranqueamento_service import RanqueamentoService
from src.schemas import VagaSchema, VagaCreateSchema, VagaUpdateSchema, KanbanSchema, DashboardVagaSchema

vaga_bp = Blueprint('vaga', __name__)

PERMISSOES_VAGAS_VISUALIZAR = [
    'vagas.visualizar',
    'vagas.criar',
    'vagas.editar',
    'vagas.excluir',
]
PERMISSOES_VAGAS_CRIAR = [
    'vagas.criar',
]
PERMISSOES_VAGAS_EDITAR = [
    'vagas.editar',
]
PERMISSOES_VAGAS_EXCLUIR = [
    'vagas.excluir',
]
PERMISSOES_CANDIDATOS_VISUALIZAR = [
    'candidatos.visualizar',
    'candidatos.editar',
]


def _tem_permissao(usuario, permissoes):
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return any(access_control_service.has_permission(usuario, codigo) for codigo in permissoes)


def obter_empresa_contexto(usuario, dados=None):
    """
    Resolve empresa_id respeitando acesso do usuário a múltiplas empresas.
    - Primeiro tenta query param empresa_id (se usuário tem acesso)
    - Fallback: usuario.empresa_id
    - Para SUPERADMIN: pode usar qualquer empresa válida do sistema
    """
    if not usuario:
        return None

    # Tentar obter empresa_id do query param ou body
    empresa_id_param = None
    if isinstance(dados, dict):
        empresa_id_param = dados.get('empresa_id')
    
    if empresa_id_param is None:
        empresa_id_param = request.args.get('empresa_id', type=int) or request.headers.get('X-Empresa-Id', type=int)
    
    # Se foi fornecido um empresa_id_param, validar acesso
    if empresa_id_param:
        # Validar se usuário tem acesso a essa empresa
        if access_control_service.can_access_empresa(usuario, empresa_id_param):
            g.empresa_contexto_id = empresa_id_param
            return empresa_id_param
        
        # Se não tem acesso ao empresa_id_param, continua para fallback
    
    # Fallback: usar empresa_id padrão do usuário
    if usuario.empresa_id:
        g.empresa_contexto_id = usuario.empresa_id
        return usuario.empresa_id
    
    # Para SUPERADMIN sem empresa fixa, aceitar empresa_id validado
    if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
        if empresa_id_param:
            empresa = Empresa.query.get(empresa_id_param)
            if empresa:
                g.empresa_contexto_id = empresa.id
                return empresa.id
        
        # Se não há empresa_id_param, usar a única empresa se houver
        empresas = Empresa.query.limit(2).all()
        if len(empresas) == 1:
            g.empresa_contexto_id = empresas[0].id
            return empresas[0].id
    
    return None


def apenas_admin_ou_analista(f):
    """Decorator para permitir apenas ADMIN, ANALISTA ou DECISOR"""
    @wraps(f)
    def decorated_function(usuario, *args, **kwargs):
        if not usuario or usuario.tipo_usuario not in [
            TipoUsuarioEnum.SUPERADMIN,
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR
        ]:
            return jsonify({'erro': 'Acesso negado. Apenas ADMIN ou ANALISTA podem acessar.'}), 403
        return f(usuario, *args, **kwargs)
    return decorated_function


# ==================== LISTAR ====================

@vaga_bp.route('/vagas', methods=['GET'])
@requer_autenticacao
def listar_vagas(usuario):
    """
    Lista todas as vagas da empresa com filtros opcionais.
    Filtros: status, area_atuacao (ou area), titulo
    """
    try:
        # usuario já fornecido pelo decorador
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Monta filtros
        filtros = {}
        if request.args.get('status'):
            filtros['status'] = request.args.get('status')
        if request.args.get('area_atuacao'):
            filtros['area_atuacao'] = request.args.get('area_atuacao')
        elif request.args.get('area'):
            filtros['area'] = request.args.get('area')
        if request.args.get('titulo'):
            filtros['titulo'] = request.args.get('titulo')

        # Chama service passando usuario para isolamento multitenancy estrito
        vagas = VagaService.listar_vagas(filtros, empresa_id, usuario=usuario)

        resultado = [vaga.to_dict() for vaga in vagas]

        return jsonify({
            'vagas': resultado,
            'total': len(resultado)
        }), 200

    except Exception as e:
        print(f"[VAGA] Erro em listar_vagas: {str(e)}")
        return jsonify({'erro': f'Erro ao listar vagas: {str(e)}'}), 500


# ==================== OBTER ====================

@vaga_bp.route('/vagas/<int:vaga_id>', methods=['GET'])
@requer_autenticacao
def obter_vaga(usuario, vaga_id):
    """Obtém uma vaga pelo ID garantindo isolamento por empresa."""
    try:
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Buscar vaga pelo ID com validação de escopo
        try:
            vaga = VagaService.obter_vaga(vaga_id, usuario=usuario)
        except ValueError as e_val:
            return jsonify({'erro': str(e_val)}), 404

        # Validar acesso do usuário à empresa da vaga
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]:
            # Usuário comum precisa ter acesso explícito à empresa da vaga
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario.id,
                empresa_id=vaga.empresa_id
            ).first()
            
            # Fallback: se não tem acesso explícito, aceita se é a empresa padrão do usuário
            if not acesso and usuario.empresa_id != vaga.empresa_id:
                return jsonify({'erro': 'Acesso negado - você não tem permissão para acessar esta vaga'}), 403

        resultado = vaga.to_dict_completo()

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em obter_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao obter vaga: {str(e)}'}), 500



# ==================== OBTER ====================

@vaga_bp.route('/vaga/codigo/<string:codigo>', methods=['GET'])
def obter_vaga_publica(codigo):
    """Obtém uma vaga pelo codigo."""
    try:
        # Buscar vaga pelo codigo_vaga
        vaga = Vaga.query.filter_by(codigo=codigo).first()
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        resultado = vaga.to_dict_publico()

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em obter_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao obter vaga: {str(e)}'}), 500




# ==================== CRIAR ====================

@vaga_bp.route('/vagas', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def criar_vaga(usuario):
    """Cria uma nova vaga."""
    try:
        # usuario já fornecido pelo decorador
        dados = request.json or {}
        empresa_id = obter_empresa_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_CRIAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Valida com schema
        schema = VagaCreateSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Cria vaga via service
        vaga = VagaService.criar_vaga(dados_validados, empresa_id)

        resultado = vaga.to_dict()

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

@vaga_bp.route('/vagas/<int:vaga_id>', methods=['PUT', 'PATCH'])
@requer_autenticacao
@apenas_admin_ou_analista
def atualizar_vaga(usuario, vaga_id):
    """Atualiza uma vaga."""
    try:
        # usuario já fornecido pelo decorador
        if not usuario:
            return jsonify({'erro': 'Usuário não autenticado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        dados = request.json or {}

        # Obter empresa_id do contexto para validar o acesso à vaga original
        empresa_id = obter_empresa_contexto(usuario, None)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401

        # Valida com schema
        schema = VagaUpdateSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Atualiza via service
        vaga = VagaService.atualizar_vaga(vaga_id, dados_validados, empresa_id)

        resultado = vaga.to_dict()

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

@vaga_bp.route('/vagas/<int:vaga_id>', methods=['DELETE'])
@requer_autenticacao
@apenas_admin_ou_analista
def deletar_vaga(usuario, vaga_id):
    """Deleta uma vaga."""
    try:
        # usuario já fornecido pelo decorador
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_EXCLUIR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        VagaService.deletar_vaga(vaga_id, empresa_id)

        return jsonify({
            'mensagem': 'Vaga deletada com sucesso'
        }), 200

    except ValueError as e:
        msg = str(e)
        status_code = 404 if "não encontrada" in msg.lower() or "not found" in msg.lower() else 400
        return jsonify({'erro': msg}), status_code
    except Exception as e:
        print(f"[VAGA] Erro em deletar_vaga: {str(e)}")
        return jsonify({'erro': f'Erro ao deletar vaga: {str(e)}'}), 500


# ==================== DUPLICAR VAGA ====================

@vaga_bp.route('/vagas/<int:vaga_id>/duplicar', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def duplicar_vaga(usuario, vaga_id):
    """
    Duplica uma vaga existente com todos seus detalhes.
    Cria uma nova vaga com mesmo conteúdo mas status EM_ANDAMENTO e sem candidatos.
    
    Body opcional:
    {
        "titulo_sufixo": " (Cópia)" (padrão),
        "mudar_status": false (manter status original ou sempre EM_ANDAMENTO)
    }
    
    Retorna a nova vaga criada.
    """
    try:
        # usuario já fornecido pelo decorador
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_CRIAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Buscar vaga original pelo ID (sem filtrar por empresa_id)
        vaga_original = Vaga.query.get(vaga_id)
        if not vaga_original:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Validar acesso do usuário à empresa da vaga original
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]:
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario.id,
                empresa_id=vaga_original.empresa_id
            ).first()
            
            if not acesso and usuario.empresa_id != vaga_original.empresa_id:
                return jsonify({'erro': 'Acesso negado - você não tem permissão para acessar esta vaga'}), 403

        # Usar a empresa da vaga original para criar a cópia
        empresa_id = vaga_original.empresa_id

        # Extrair opções do body
        dados = request.json or {}
        titulo_sufixo = dados.get('titulo_sufixo', ' (Cópia)')
        
        # Clonar dados da vaga original (usar to_dict() simples, sem relacionamentos)
        vaga_dict = vaga_original.to_dict()
        
        # Remover IDs e campos que não devem ser copiados
        vaga_dict.pop('id', None)
        vaga_dict.pop('created_at', None)
        vaga_dict.pop('updated_at', None)
        vaga_dict.pop('total_candidatos', None)
        vaga_dict.pop('total_visualizacoes', None)
        
        # Adicionar sufixo ao título
        novo_titulo = vaga_original.titulo + titulo_sufixo
        vaga_dict['titulo'] = novo_titulo
        
        # Gerar novo código único para a vaga duplicada
        novo_codigo = VagaService._gerar_codigo(empresa_id)
        vaga_dict['codigo'] = novo_codigo
        
        # Resetar data de publicação para hoje
        from datetime import date
        vaga_dict['data_publicacao'] = date.today().isoformat()
        
        # Status sempre EM_ANDAMENTO para nova vaga
        vaga_dict['status'] = 'EM_ANDAMENTO'
        
        # Criar via service
        nova_vaga = VagaService.criar_vaga(vaga_dict, empresa_id)

        # Copiar etapas do processo se existirem (para que a nova vaga tenha as mesmas etapas da original)
        from src.models import EtapaProcesso
        etapas_originais = EtapaProcesso.query.filter_by(vaga_id=vaga_id).all()
        for etapa_orig in etapas_originais:
            nova_etapa = EtapaProcesso(
                vaga_id=nova_vaga.id,
                tipo_etapa=etapa_orig.tipo_etapa,
                ordem=etapa_orig.ordem,
                titulo=etapa_orig.titulo,
                descricao=etapa_orig.descricao,
                fluxo_origem_id=etapa_orig.fluxo_origem_id,
                responsavel_id=etapa_orig.responsavel_id,
                responsavel_info=etapa_orig.responsavel_info,
                duracao_estimada=etapa_orig.duracao_estimada,
                sub_etapas=etapa_orig.sub_etapas,
                empresa_id=empresa_id
            )
            db.session.add(nova_etapa)
        
        if etapas_originais:
            db.session.commit()

        resultado = nova_vaga.to_dict()

        return jsonify({
            'mensagem': f'Vaga duplicada com sucesso',
            'vaga_original_id': vaga_id,
            'nova_vaga': resultado
        }), 201

    except ValueError as e:
        print(f"[VAGA] ValueError em duplicar_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[VAGA] Erro em duplicar_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao duplicar vaga: {str(e)}'}), 500


# ==================== CANDIDATOS DA VAGA ====================

@vaga_bp.route('/vagas/<int:vaga_id>/candidatos', methods=['GET'])
@requer_autenticacao
def listar_candidatos_vaga(usuario, vaga_id):
    """
    Lista candidatos de uma vaga com filtros opcionais.
    Filtros: status, etapa_id, nome
    """
    try:
        # usuario já fornecido pelo decorador
        empresa_id = obter_empresa_contexto(usuario)
        g.vaga_contexto_id = vaga_id
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Verifica se vaga existe
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Validar acesso do usuário à empresa da vaga (Multitenancy)
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]:
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario.id,
                empresa_id=vaga.empresa_id
            ).first()
            if not acesso and usuario.empresa_id != vaga.empresa_id:
                return jsonify({'erro': 'Acesso negado - você não tem permissão para acessar os candidatos desta vaga'}), 403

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

        return jsonify({'erro': f'Erro ao listar candidatos: {str(e)}'}), 500


# ==================== KANBAN ====================

@vaga_bp.route('/vagas/<int:vaga_id>/kanban', methods=['GET'])
@requer_autenticacao
def obter_kanban_vaga(usuario, vaga_id):
    """
    Retorna estrutura Kanban para uma vaga.
    Agrupa candidaturas por etapa com cards para drag-drop.
    """
    try:
        # usuario já fornecido pelo decorador
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Verifica se vaga existe (e pertence à empresa)
        # Verifica se vaga existe
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Validar acesso do usuário à empresa da vaga (Multitenancy)
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]:
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario.id,
                empresa_id=vaga.empresa_id
            ).first()
            if not acesso and usuario.empresa_id != vaga.empresa_id:
                return jsonify({'erro': 'Acesso negado - você não tem permissão para acessar este recurso da vaga'}), 403

        # Obtém estrutura Kanban
        kanban = VagaService.obter_kanban_vaga(vaga_id)

        # Serializa com schema
        schema = KanbanSchema()
        resultado = schema.dump(kanban)

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:

        return jsonify({'erro': f'Erro ao obter kanban: {str(e)}'}), 500


# ==================== DASHBOARD ====================

@vaga_bp.route('/vagas/<int:vaga_id>/dashboard', methods=['GET'])
@requer_autenticacao
def dashboard_vaga(usuario, vaga_id):
    """
    Retorna dados para dashboard de uma vaga.
    Inclui contagem por status, taxa de progresso, etc.
    """
    try:
        # usuario já fornecido pelo decorador
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Verifica se vaga existe (e pertence à empresa)
        # Verifica se vaga existe
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Validar acesso do usuário à empresa da vaga (Multitenancy)
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]:
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario.id,
                empresa_id=vaga.empresa_id
            ).first()
            if not acesso and usuario.empresa_id != vaga.empresa_id:
                return jsonify({'erro': 'Acesso negado - você não tem permissão para acessar este recurso da vaga'}), 403

        # Obtém dashboard
        dashboard = VagaService.dashboard_vaga(vaga_id)

        # Serializa com schema
        schema = DashboardVagaSchema()
        resultado = schema.dump(dashboard)

        return jsonify(resultado), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:

        return jsonify({'erro': f'Erro ao obter dashboard: {str(e)}'}), 500


# ==================== RANQUEAMENTO / MATCH ====================

@vaga_bp.route('/vagas/<int:vaga_id>/candidatar', methods=['POST'])
@requer_autenticacao
def candidato_se_candidata(usuario, vaga_id):
    """
    FLUXO 1: Candidato se candidata para uma vaga.
    
    Body esperado:
    {
        "candidato_id": 1
    }
    
    Retorna candidatura com score calculado dinamicamente.
    """
    try:
        # usuario já fornecido pelo decorador
        dados = request.json or {}
        
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        candidato_id = dados.get('candidato_id')
        if not candidato_id:
            return jsonify({'erro': 'candidato_id é obrigatório'}), 400

        # Verifica se vaga existe
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Cria candidatura e calcula score
        candidatura, score_info, erro = RanqueamentoService.candidato_se_candidata(
            candidato_id,
            vaga_id
        )

        if erro:
            return jsonify({'erro': erro}), 400

        return jsonify({
            'mensagem': 'Candidato se candidatou com sucesso',
            'candidatura': candidatura.to_dict(),
            'score': score_info
        }), 201

    except Exception as e:
        print(f"[VAGA] Erro em candidato_se_candidata: {str(e)}")
        return jsonify({'erro': f'Erro ao candidatar: {str(e)}'}), 500


@vaga_bp.route('/vagas/<int:vaga_id>/buscar-candidatos-match', methods=['GET'])
@requer_autenticacao
@apenas_admin_ou_analista
def buscar_candidatos_match(usuario, vaga_id):
    """
    FLUXO 2: Gestor busca candidatos compatíveis na base.
    
    Query params:
    - score_minimo: filtro de score mínimo (padrão: 60.0)
    - limite: quantidade máxima de resultados (padrão: 15)
    
    Retorna lista ordenada por score decrescente com sugestões de vinculação.
    """
    try:
        # usuario já fornecido pelo decorador
        empresa_id = obter_empresa_contexto(usuario)
        
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Parâmetros
        score_minimo = float(request.args.get('score_minimo', 60.0))
        limite = int(request.args.get('limite', 15))

        # Valida parâmetros
        if score_minimo < 0 or score_minimo > 100:
            return jsonify({'erro': 'score_minimo deve estar entre 0 e 100'}), 400

        if limite < 1 or limite > 100:
            return jsonify({'erro': 'limite deve estar entre 1 e 100'}), 400

        # Busca candidatos
        candidatos, erro = RanqueamentoService.buscar_candidatos_match(
            vaga_id,
            empresa_id,
            score_minimo=score_minimo,
            limite=limite
        )

        if erro:
            return jsonify({'erro': erro}), 400

        # Obtém dados da vaga para referência
        vaga = Vaga.query.get(vaga_id)

        return jsonify({
            'vaga_id': vaga_id,
            'vaga_titulo': vaga.titulo if vaga else None,
            'score_minimo_filtro': score_minimo,
            'total_candidatos': len(candidatos),
            'candidatos': candidatos
        }), 200

    except ValueError as e:
        return jsonify({'erro': f'Parâmetro inválido: {str(e)}'}), 400
    except Exception as e:
        print(f"[VAGA] Erro em buscar_candidatos_match: {str(e)}")
        return jsonify({'erro': f'Erro ao buscar candidatos: {str(e)}'}), 500


@vaga_bp.route('/vagas/<int:vaga_id>/vincular-candidatos', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def vincular_candidatos_em_lote(usuario, vaga_id):
    """
    Vincula múltiplos candidatos a uma vaga (em lote).
    Usado após o gestor selecionar candidatos da busca de match.
    
    Body esperado:
    {
        "candidato_ids": [1, 2, 3, 4, 5]
    }
    
    Retorna sucesso e quantidade vinculada.
    """
    try:
        # usuario já fornecido pelo decorador
        dados = request.json or {}
        
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        candidato_ids = dados.get('candidato_ids', [])
        if not isinstance(candidato_ids, list) or not candidato_ids:
            return jsonify({'erro': 'candidato_ids deve ser uma lista não vazia'}), 400

        # Valida que vaga existe
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Vincula em lote
        sucesso, quantidade, erros = RanqueamentoService.vincular_candidatos_em_lote(
            vaga_id,
            candidato_ids
        )

        if not sucesso:
            return jsonify({'erro': erros}), 400

        return jsonify({
            'mensagem': f'{quantidade} candidatos vinculados com sucesso',
            'quantidade_vinculada': quantidade,
            'erros': erros
        }), 200

    except Exception as e:
        print(f"[VAGA] Erro em vincular_candidatos_em_lote: {str(e)}")
        return jsonify({'erro': f'Erro ao vincular candidatos: {str(e)}'}), 500


@vaga_bp.route('/vagas/<int:vaga_id>/candidatos-ranking', methods=['GET'])
@requer_autenticacao
@apenas_admin_ou_analista
def listar_candidatos_com_score(usuario, vaga_id):
    """
    Lista candidatos já vinculados a uma vaga com seus scores em tempo real.
    Útil para gestor visualizar ranking de candidatos por compatibilidade.
    
    Query params:
    - ordenar_por: 'score' (padrão) ou 'nome'
    
    Retorna lista ordenada com scores dinâmicos recalculados.
    """
    try:
        # usuario já fornecido pelo decorador
        empresa_id = obter_empresa_contexto(usuario)
        g.vaga_contexto_id = vaga_id
        
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_VAGAS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Valida vaga
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Validar acesso do usuário à empresa da vaga (Multitenancy)
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]:
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario.id,
                empresa_id=vaga.empresa_id
            ).first()
            if not acesso and usuario.empresa_id != vaga.empresa_id:
                return jsonify({'erro': 'Acesso negado - você não tem permissão para acessar o ranking desta vaga'}), 403

        # Lista candidatos
        candidatos, erro = RanqueamentoService.listar_candidatos_vaga_com_score(vaga_id)

        if erro:
            return jsonify({'erro': erro}), 400

        return jsonify({
            'vaga_id': vaga_id,
            'vaga_titulo': vaga.titulo,
            'total_candidatos': len(candidatos),
            'candidatos': candidatos
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[VAGA] Erro em listar_candidatos_com_score: {str(e)}")
        return jsonify({'erro': f'Erro ao listar candidatos: {str(e)}'}), 500


@vaga_bp.route('/vagas/<int:vaga_id>/candidatos/importar', methods=['POST'])
@requer_autenticacao
@apenas_admin_ou_analista
def importar_candidatos(usuario, vaga_id):
    """Importa candidatos para uma vaga via Excel."""
    empresa_id = obter_empresa_contexto(usuario)
    if not empresa_id:
        return jsonify({'erro': 'Empresa não identificada'}), 400

    if 'arquivo' not in request.files:
        return jsonify({'erro': 'Arquivo não enviado'}), 400
    
    arquivo = request.files['arquivo']
    if arquivo.filename == '':
        return jsonify({'erro': 'Arquivo vazio'}), 400

    try:
        from src.services.candidato_service import CandidatoService
        resumo = CandidatoService.importar_candidatos_excel(
            vaga_id=vaga_id,
            arquivo_stream=arquivo,
            empresa_id=empresa_id,
            usuario_id=usuario.id
        )
        return jsonify(resumo), 200
    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[IMPORT] Erro: {str(e)}")
        return jsonify({'erro': 'Erro interno ao processar importação'}), 500


@vaga_bp.route('/vagas/importar-template', methods=['GET'])
def baixar_template_importacao():
    """Gera e retorna um template Excel para importação de candidatos."""
    import openpyxl
    from io import BytesIO
    from flask import send_file

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Importar Candidatos"

    headers = [
        "Nome Completo", "E-mail", "Telefone", "CPF", "Data de Nascimento",
        "Pretensão Salarial", "Anos de Experiência", "Experiência", "Linkedin", "GitHub",
        "Cidade", "Estado", "CEP"
    ]
    
    for col, header in enumerate(headers, 1):
        ws.cell(row=1, column=col, value=header)
        # Ajuste de largura básico
        ws.column_dimensions[openpyxl.utils.get_column_letter(col)].width = 20

    # Adicionar uma linha de exemplo
    exemplo = [
        "João da Silva", "joao.silva@exemplo.com", "11999999999", "123.456.789-00", "01/01/1990",
        "5000", "5", "Desenvolvedor Python, Django, React", "linkedin.com/in/joaosilva", "github.com/joaosilva",
        "São Paulo", "SP", "01001-000"
    ]
    for col, val in enumerate(exemplo, 1):
        ws.cell(row=2, column=col, value=val)

    output = BytesIO()
    wb.save(output)
    output.seek(0)

    return send_file(
        output,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        as_attachment=True,
        download_name='modelo_importacao_candidatos.xlsx'
    )
