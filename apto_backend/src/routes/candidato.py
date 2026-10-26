# -*- coding: utf-8 -*-
"""
Rotas para gerenciamento de Candidatos (Applicant Tracking System - ATS)
Refatorado com Service Layer + DTOs (Marshmallow)
"""

from flask import Blueprint, request, jsonify, g
from functools import wraps
from datetime import datetime
from marshmallow import ValidationError

from src.models import db, Candidato, Vaga, Usuario, Empresa, TipoUsuarioEnum, AnotacaoCandidato, UsuarioEmpresaAcesso, HistoricoMovimentacao, ProcessoJuridicoCandidato, CandidatoVaga
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token
from src.services import CandidatoService
from src.services.access_control_service import access_control_service
from src.schemas import CandidatoSchema, CandidatoCreateSchema, CandidatoUpdateSchema, MoverEtapaSchema, AtualizarStatusSchema

candidato_bp = Blueprint('candidato', __name__)

PERMISSOES_CANDIDATOS_VISUALIZAR = [
    'candidatos.visualizar',
    'candidatos.criar',
    'candidatos.editar',
    'candidatos.excluir',
]
PERMISSOES_CANDIDATOS_CRIAR = [
    'candidatos.criar',
]
PERMISSOES_CANDIDATOS_EDITAR = [
    'candidatos.editar',
]
PERMISSOES_CANDIDATOS_MOVER_ETAPA = [
    'candidatos.editar',
    'vagas.editar',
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


def validar_acesso_candidato(usuario, candidato):
    """
    Verifica se o usuário tem acesso à empresa do candidato,
    ou se o candidato se candidatou a alguma vaga de alguma empresa a que o usuário tem acesso.
    """
    if not usuario or not candidato:
        return False
        
    if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
        return True
        
    # Empresas que o usuário tem acesso explícito
    empresas_acesso = [a.empresa_id for a in UsuarioEmpresaAcesso.query.filter_by(usuario_id=usuario.id).all()]
    if usuario.empresa_id and usuario.empresa_id not in empresas_acesso:
        empresas_acesso.append(usuario.empresa_id)
        
    if candidato.empresa_id in empresas_acesso:
        return True
        
    # Verificar se o candidato tem candidatura em alguma vaga de alguma empresa com acesso
    from src.models import CandidatoVaga, Vaga
    has_candidacy = db.session.query(CandidatoVaga.id).join(
        Vaga, CandidatoVaga.vaga_id == Vaga.id
    ).filter(
        CandidatoVaga.candidato_id == candidato.id,
        Vaga.empresa_id.in_(empresas_acesso)
    ).first() is not None
    
    return has_candidacy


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
    Filtros: vaga_id, status, nome, email, cpf, telefone, estado_civil, data_nascimento
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Monta filtros (apenas com valores não-vazios)
        filtros = {}
        if request.args.get('vaga_id'):
            g.vaga_contexto_id = int(request.args.get('vaga_id'))
            filtros['vaga_id'] = g.vaga_contexto_id
        if request.args.get('status'):
            filtros['status'] = request.args.get('status')
        if request.args.get('nome', '').strip():
            filtros['nome'] = request.args.get('nome').strip()
        if request.args.get('email', '').strip():
            filtros['email'] = request.args.get('email').strip()
        if request.args.get('cpf', '').strip():
            filtros['cpf'] = request.args.get('cpf').strip()
        if request.args.get('telefone', '').strip():
            filtros['telefone'] = request.args.get('telefone').strip()
        if request.args.get('estado_civil', '').strip():
            filtros['estado_civil'] = request.args.get('estado_civil').strip()
        if request.args.get('data_nascimento', '').strip():
            filtros['data_nascimento'] = request.args.get('data_nascimento').strip()
        if request.args.get('tag_ids'):
            filtros['tag_ids'] = request.args.get('tag_ids')
        if request.args.get('estado', '').strip():
            filtros['estado'] = request.args.get('estado').strip()
        if request.args.get('cidade', '').strip():
            filtros['cidade'] = request.args.get('cidade').strip()
        if request.args.get('regiao', '').strip():
            filtros['regiao'] = request.args.get('regiao').strip()
        if request.args.get('keywords'):
            filtros['keywords'] = request.args.get('keywords')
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

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Tenta obter o candidato ignorando o contexto de empresa_id para validar acesso multi-empresa
        candidato = Candidato.query.get(candidato_id)
        if not candidato:
            return jsonify({'erro': 'Candidato não encontrado'}), 404

        # Valida se o usuário tem acesso à empresa do candidato
        if not validar_acesso_candidato(usuario, candidato):
            return jsonify({'erro': 'Acesso negado à empresa deste candidato'}), 403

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

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_CRIAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Valida com schema
        schema = CandidatoCreateSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erros': e.messages}), 422

        # Cria candidato via service
        candidato = CandidatoService.criar_candidato(dados_validados, empresa_id, usuario_id=usuario.id)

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

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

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

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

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

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_MOVER_ETAPA):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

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
        print(f"DEBUG: Entrou em mover_candidatura_etapa id={candidato_vaga_id}")
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_MOVER_ETAPA):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        dados = request.json or {}
        print(f"DEBUG: Dados recebidos para mover_candidatura_etapa: {dados}")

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

@candidato_bp.route('/candidaturas/<int:candidato_vaga_id>/informacoes-complementares', methods=['PUT'])
@requer_autenticacao
@apenas_admin_ou_analista
def atualizar_informacoes_complementares(usuario, candidato_vaga_id):
    """
    Atualiza as informações complementares (parecer) de uma candidatura específica.
    """
    try:
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        dados = request.json or {}

        candidatura = CandidatoService.atualizar_informacoes_complementares(
            candidato_vaga_id,
            dados,
            usuario.id
        )

        return jsonify({
            'mensagem': 'Informações complementares atualizadas com sucesso',
            'candidatura': candidatura.to_dict()
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        print(f"[CANDIDATO] Erro em atualizar_informacoes_complementares: {str(e)}")
        return jsonify({'erro': f'Erro ao atualizar informações complementares: {str(e)}'}), 500

@candidato_bp.route('/candidaturas/<int:candidato_vaga_id>', methods=['DELETE'])
@requer_autenticacao
@apenas_admin_ou_analista
def deletar_candidatura(usuario, candidato_vaga_id):
    """
    Remove uma candidatura (CandidatoVaga) de uma vaga específica.
    """
    try:
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        # Busca a candidatura
        candidatura = CandidatoVaga.query.get(candidato_vaga_id)
        if not candidatura:
            return jsonify({'erro': 'Candidatura não encontrada'}), 404

        # Se for SUPERADMIN, permite direto. Caso contrário, verifica se tem acesso à empresa da vaga.
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            # Buscar a vaga para saber a empresa
            vaga = Vaga.query.get(candidatura.vaga_id)
            if not vaga or not access_control_service.can_access_empresa(usuario, vaga.empresa_id):
                return jsonify({'erro': 'Acesso negado - empresa incompatível'}), 403

        # Deleta a candidatura
        db.session.delete(candidatura)
        db.session.commit()

        return jsonify({'mensagem': 'Candidatura removida com sucesso'}), 200

    except Exception as e:
        db.session.rollback()
        print(f"[CANDIDATO] Erro ao deletar candidatura: {str(e)}")
        return jsonify({'erro': f'Erro ao deletar candidatura: {str(e)}'}), 500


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

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        # Tenta obter o candidato ignorando o contexto de empresa_id para validar acesso multi-empresa
        candidato = Candidato.query.get(candidato_id)
        if not candidato:
            return jsonify({'erro': 'Candidato não encontrado'}), 404

        # Valida se o usuário tem acesso à empresa do candidato
        if not validar_acesso_candidato(usuario, candidato):
            return jsonify({'erro': 'Acesso negado à empresa deste candidato'}), 403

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

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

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

# ==================== HISTORICO DE MOVIMENTACOES ====================

@requer_autenticacao
@candidato_bp.route('/candidatos/<int:candidato_id>/historico', methods=['GET'])
def listar_historico_candidato(candidato_id):
    """Lista o historico de movimentacoes de um candidato."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuario nao identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        # Tenta obter o candidato ignorando o contexto de empresa_id para validar acesso multi-empresa
        candidato = Candidato.query.get(candidato_id)
        if not candidato:
            return jsonify({'erro': 'Candidato não encontrado'}), 404

        # Valida se o usuário tem acesso à empresa do candidato
        if not validar_acesso_candidato(usuario, candidato):
            return jsonify({'erro': 'Acesso negado à empresa deste candidato'}), 403
        
        historico = HistoricoMovimentacao.query.filter_by(
            candidato_id=candidato_id
        ).order_by(HistoricoMovimentacao.data_criacao.desc()).all()

        return jsonify({
            'historico': [h.to_dict() for h in historico],
            'total': len(historico)
        }), 200

    except ValueError as e:
        return jsonify({'erro': str(e)}), 404
    except Exception as e:
        print(f"[CANDIDATO] Erro em listar_historico_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao listar historico: {str(e)}'}), 500


    # ==================== ANOTACOES - EDITAR E DELETAR ====================

@requer_autenticacao
@candidato_bp.route('/candidatos/<int:candidato_id>/anotacoes/<int:anotacao_id>', methods=['PUT'])
def editar_anotacao_candidato(candidato_id, anotacao_id):
    """Edita uma anotacao (apenas o autor pode editar)."""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuario nao identificado'}), 401

        empresa_id = obter_empresa_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Usuario sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        CandidatoService.obter_candidato(candidato_id, empresa_id)

        anotacao = AnotacaoCandidato.query.filter_by(
            id=anotacao_id, 
            candidato_id=candidato_id
        ).first()
        
        if not anotacao:
            return jsonify({'erro': 'Anotacao nao encontrada'}), 404

        if anotacao.autor_id != usuario.id:
            return jsonify({'erro': 'Apenas o autor pode editar esta anotacao'}), 403

        dados = request.json or {}
        
        if 'conteudo' in dados:
            anotacao.conteudo = dados['conteudo']
        
        anotacao.data_atualizacao = datetime.utcnow()
        db.session.commit()

        return jsonify({
            'mensagem': 'Anotacao atualizada com sucesso',
            'anotacao': anotacao.to_dict()
        }), 200

    except Exception as e:
        db.session.rollback()
        print(f"[CANDIDATO] Erro em editar_anotacao_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao editar anotacao: {str(e)}'}), 500


@requer_autenticacao
@candidato_bp.route('/candidatos/<int:candidato_id>/anotacoes/<int:anotacao_id>', methods=['DELETE'])
def deletar_anotacao_candidato(candidato_id, anotacao_id):
    """Deleta uma anotacao (apenas o autor pode deletar)."""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuario nao identificado'}), 401

        empresa_id = obter_empresa_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Usuario sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        CandidatoService.obter_candidato(candidato_id, empresa_id)

        anotacao = AnotacaoCandidato.query.filter_by(
            id=anotacao_id, 
            candidato_id=candidato_id
        ).first()
        
        if not anotacao:
            return jsonify({'erro': 'Anotacao nao encontrada'}), 404

        if anotacao.autor_id != usuario.id:
            return jsonify({'erro': 'Apenas o autor pode deletar esta anotacao'}), 403

        db.session.delete(anotacao)
        db.session.commit()

        return jsonify({
            'mensagem': 'Anotacao deletada com sucesso'
        }), 200

    except Exception as e:
        db.session.rollback()
        print(f"[CANDIDATO] Erro em deletar_anotacao_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao deletar anotacao: {str(e)}'}), 500


# ==================== PROCESSOS JURÍDICOS ====================

@requer_autenticacao
@candidato_bp.route('/candidatos/<int:candidato_id>/processos-juridicos', methods=['GET'])
def listar_processos_juridicos(candidato_id):
    """Lista processos jurídicos de um candidato."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        processos = CandidatoService.listar_processos_juridicos(candidato_id, empresa_id)
        return jsonify([p.to_dict() for p in processos]), 200

    except Exception as e:
        print(f"[CANDIDATO] Erro em listar_processos_juridicos: {str(e)}")
        return jsonify({'erro': f'Erro ao listar processos jurídicos: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@candidato_bp.route('/candidatos/<int:candidato_id>/processos-juridicos', methods=['POST'])
def criar_processo_juridico(candidato_id):
    """Cria um novo processo jurídico para o candidato."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        dados = request.json or {}
        if not dados.get('titulo'):
            return jsonify({'erro': 'Título é obrigatório'}), 400

        processo = CandidatoService.criar_processo_juridico(
            candidato_id, dados, empresa_id, usuario.id
        )

        return jsonify({
            'mensagem': 'Processo jurídico criado com sucesso',
            'processo': processo.to_dict()
        }), 201

    except Exception as e:
        print(f"[CANDIDATO] Erro em criar_processo_juridico: {str(e)}")
        return jsonify({'erro': f'Erro ao criar processo jurídico: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@candidato_bp.route('/candidatos/<int:candidato_id>/processos-juridicos/<int:processo_id>', methods=['PUT'])
def atualizar_processo_juridico(candidato_id, processo_id):
    """Atualiza um processo jurídico existente."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        dados = request.json or {}
        processo = CandidatoService.atualizar_processo_juridico(
            processo_id, dados, empresa_id
        )

        return jsonify({
            'mensagem': 'Processo jurídico atualizado com sucesso',
            'processo': processo.to_dict()
        }), 200

    except Exception as e:
        print(f"[CANDIDATO] Erro em atualizar_processo_juridico: {str(e)}")
        return jsonify({'erro': f'Erro ao atualizar processo jurídico: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@candidato_bp.route('/candidatos/<int:candidato_id>/processos-juridicos/<int:processo_id>', methods=['DELETE'])
def deletar_processo_juridico(candidato_id, processo_id):
    """Deleta um processo jurídico."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _tem_permissao(usuario, PERMISSOES_CANDIDATOS_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

        CandidatoService.deletar_processo_juridico(processo_id, empresa_id)

        return jsonify({'mensagem': 'Processo jurídico deletado com sucesso'}), 200

    except Exception as e:
        print(f"[CANDIDATO] Erro em deletar_processo_juridico: {str(e)}")
        return jsonify({'erro': f'Erro ao deletar processo jurídico: {str(e)}'}), 500

@requer_autenticacao
@apenas_admin_ou_analista
@candidato_bp.route('/candidatos/<int:candidato_id>/processos-juridicos/importar', methods=['POST'])
def importar_processos_juridicos(candidato_id):
    """Importa processos jurídicos de arquivo Excel."""
    try:
        usuario = obter_usuario_do_token()
        empresa_id = obter_empresa_contexto(usuario)
        
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
            
        if 'arquivo' not in request.files:
            return jsonify({'erro': 'Nenhum arquivo enviado'}), 400
        
        arquivo = request.files['arquivo']
        if not arquivo.filename:
            return jsonify({'erro': 'Nome de arquivo inválido'}), 400
            
        total = CandidatoService.importar_processos_juridicos_excel(
            candidato_id,
            arquivo,
            empresa_id,
            usuario.id
        )
        
        return jsonify({
            'mensagem': f'Importação concluída: {total} processos importados.',
            'total': total
        }), 200
        
    except Exception as e:
        print(f'[CANDIDATO] Erro ao importar processos: {str(e)}')
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro na importação: {str(e)}'}), 500


@candidato_bp.route('/candidatos/importar', methods=['POST'])
@requer_autenticacao
def importar_candidatos_geral(usuario):
    """Importa candidatos via Excel (Banco de Talentos)."""
    # Usar a mesma lógica de contexto de empresa das outras rotas
    empresa_id = obter_empresa_contexto(usuario)
    if not empresa_id:
        return jsonify({'erro': 'Empresa não identificada'}), 400

    if 'arquivo' not in request.files:
        return jsonify({'erro': 'Arquivo não enviado'}), 400
    
    arquivo = request.files['arquivo']
    if arquivo.filename == '':
        return jsonify({'erro': 'Arquivo vazio'}), 400

    vaga_id = request.form.get('vaga_id', type=int)

    try:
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
