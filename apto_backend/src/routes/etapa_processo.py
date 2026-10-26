"""
Rotas para gerenciamento de Etapas do Processo e Entrevistas
"""

from flask import Blueprint, request, jsonify
from functools import wraps
from datetime import datetime
from src.models import db, EtapaProcesso, Entrevista, RoteirEntrevista, Vaga, Candidato, Usuario, TipoUsuarioEnum, UsuarioEmpresaAcesso
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token

etapa_bp = Blueprint('etapa', __name__)


def _obter_empresa_do_contexto(usuario, dados=None):
    """
    Resolve empresa_id respeitando acesso do usuário a múltiplas empresas.
    Prioridade:
    1. dados['empresa_id'] (body JSON - para POST/PUT)
    2. query param empresa_id (para GET)
    3. header X-Empresa-Id
    4. Fallback: usuario.empresa_id
    """
    if not usuario:
        return None

    empresa_id_param = None
    
    # 1. Tentar obter de dados (body - POST/PUT)
    if isinstance(dados, dict):
        empresa_id_param = dados.get('empresa_id')
    
    # 2. Tentar query param
    if empresa_id_param is None:
        empresa_id_param = request.args.get('empresa_id', type=int)
    
    # 3. Tentar header
    if empresa_id_param is None:
        empresa_id_param = request.headers.get('X-Empresa-Id', type=int)
    
    # Se foi fornecido empresa_id_param, validar acesso
    if empresa_id_param:
        from src.services.access_control_service import access_control_service
        if access_control_service.can_access_empresa(usuario, empresa_id_param):
            return empresa_id_param
        # Se não tem acesso ao empresa_id_param, continua para fallback
    
    # Fallback: usar empresa_id padrão do usuário
    return usuario.empresa_id


def apenas_admin_ou_analista(f):
    """Decorator para permitir ADMIN, ANALISTA ou DECISOR"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario or usuario.tipo_usuario not in [
            TipoUsuarioEnum.ADMIN, 
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR
        ]:
            return jsonify({'erro': 'Acesso negado.'}), 403
        return f(*args, **kwargs)
    return decorated_function

# ==================== ETAPAS DO PROCESSO ====================

@requer_autenticacao
@etapa_bp.route('/etapas-processo', methods=['GET'])
def listar_etapas():
    """
    Lista todas as etapas do processo da empresa
    Filtros opcionais: vaga_id
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        query = EtapaProcesso.query.filter(EtapaProcesso.empresa_id.in_(empresa_ids))
        
        vaga_id = request.args.get('vaga_id')
        if vaga_id:
            query = query.filter_by(vaga_id=int(vaga_id))
        
        etapas = query.order_by(EtapaProcesso.ordem).all()
        
        return jsonify({
            'etapas': [e.to_dict() for e in etapas],
            'total': len(etapas)
        }), 200
    
    except Exception as e:
        print(f"[ETAPA] Erro em listar_etapas: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar etapas: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@etapa_bp.route('/etapas-processo', methods=['POST'])
def criar_etapa():
    """
    Cria uma nova etapa do processo para uma vaga
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        dados = request.json
        
        if not dados.get('vaga_id') or not dados.get('tipo_etapa') or not dados.get('titulo'):
            return jsonify({'erro': 'vaga_id, tipo_etapa e titulo são obrigatórios'}), 400
        
        # Verificar se vaga existe
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        vaga = Vaga.query.filter(
            Vaga.id == dados['vaga_id'],
            db.or_(
                Vaga.empresa_id.in_(empresa_ids),
                Vaga.empresa_filial_id.in_(empresa_ids)
            )
        ).first()
        
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404
        
        # Determinar ordem
        ultima_etapa = EtapaProcesso.query.filter_by(vaga_id=dados['vaga_id']).order_by(EtapaProcesso.ordem.desc()).first()
        ordem = (ultima_etapa.ordem + 1) if ultima_etapa else 1
        
        nova_etapa = EtapaProcesso(
            vaga_id=dados.get('vaga_id'),
            tipo_etapa=dados.get('tipo_etapa'),
            ordem=ordem,
            titulo=dados.get('titulo'),
            descricao=dados.get('descricao'),
            responsavel_id=dados.get('responsavel_id'),
            criterios_avanço=dados.get('criterios_avanço'),
            duracao_estimada=dados.get('duracao_estimada'),
            empresa_id=empresa_id
        )
        
        db.session.add(nova_etapa)
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Etapa criada com sucesso',
            'etapa': nova_etapa.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[ETAPA] Erro em criar_etapa: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar etapa: {str(e)}'}), 500


@requer_autenticacao
@etapa_bp.route('/etapas-processo/<int:etapa_id>', methods=['GET'])
def obter_etapa(etapa_id):
    """
    Obtém detalhes de uma etapa específica
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        etapa = EtapaProcesso.query.filter(
            EtapaProcesso.id == etapa_id,
            EtapaProcesso.empresa_id.in_(empresa_ids)
        ).first()
        
        if not etapa:
            return jsonify({'erro': 'Etapa não encontrada'}), 404
        
        return jsonify(etapa.to_dict()), 200
    
    except Exception as e:
        print(f"[ETAPA] Erro em obter_etapa: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao obter etapa: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@etapa_bp.route('/etapas-processo/<int:etapa_id>', methods=['PUT'])
def atualizar_etapa(etapa_id):
    """
    Atualiza uma etapa do processo
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        etapa = EtapaProcesso.query.filter(
            EtapaProcesso.id == etapa_id,
            EtapaProcesso.empresa_id.in_(empresa_ids)
        ).first()
        
        if not etapa:
            return jsonify({'erro': 'Etapa não encontrada'}), 404
        
        dados = request.json
        
        for campo in ['tipo_etapa', 'titulo', 'descricao', 'responsavel_id', 'criterios_avanço', 'duracao_estimada', 'ordem']:
            if campo in dados:
                setattr(etapa, campo, dados[campo])
        
        etapa.data_atualizacao = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Etapa atualizada com sucesso',
            'etapa': etapa.to_dict()
        }), 200
    
    except Exception as e:
        db.session.rollback()
        print(f"[ETAPA] Erro em atualizar_etapa: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao atualizar etapa: {str(e)}'}), 500


# ==================== ENTREVISTAS ====================

@requer_autenticacao
@etapa_bp.route('/entrevistas', methods=['GET'])
def listar_entrevistas():
    """
    Lista todas as entrevistas da empresa
    Filtros opcionais: candidato_id, etapa_id, status
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        query = Entrevista.query.filter(Entrevista.empresa_id.in_(empresa_ids))
        
        candidato_id = request.args.get('candidato_id')
        if candidato_id:
            query = query.filter_by(candidato_id=int(candidato_id))
        
        etapa_id = request.args.get('etapa_id')
        if etapa_id:
            query = query.filter_by(etapa_id=int(etapa_id))
        
        status = request.args.get('status')
        if status:
            query = query.filter_by(status=status)
        
        entrevistas = query.all()
        
        return jsonify({
            'entrevistas': [e.to_dict() for e in entrevistas],
            'total': len(entrevistas)
        }), 200
    
    except Exception as e:
        print(f"[ETAPA] Erro em listar_entrevistas: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar entrevistas: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@etapa_bp.route('/entrevistas', methods=['POST'])
def criar_entrevista():
    """
    Cria uma nova entrevista (agendamento)
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        dados = request.json
        
        if not dados.get('candidato_id') or not dados.get('etapa_id') or not dados.get('entrevistador_id'):
            return jsonify({'erro': 'candidato_id, etapa_id e entrevistador_id são obrigatórios'}), 400
        
        # Verificar se candidato e etapa existem
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        
        candidato = Candidato.query.filter(
            Candidato.id == dados['candidato_id'],
            Candidato.empresa_id.in_(empresa_ids)
        ).first()
        
        if not candidato:
            return jsonify({'erro': 'Candidato não encontrado'}), 404
        
        etapa = EtapaProcesso.query.filter(
            EtapaProcesso.id == dados['etapa_id'],
            EtapaProcesso.empresa_id.in_(empresa_ids)
        ).first()
        
        if not etapa:
            return jsonify({'erro': 'Etapa não encontrada'}), 404
        
        nova_entrevista = Entrevista(
            candidato_id=dados.get('candidato_id'),
            etapa_id=dados.get('etapa_id'),
            roteiro_id=dados.get('roteiro_id'),
            data_agendada=dados.get('data_agendada'),
            entrevistador_id=dados.get('entrevistador_id'),
            status=dados.get('status', 'PENDENTE'),
            empresa_id=empresa_id
        )
        
        db.session.add(nova_entrevista)
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Entrevista criada com sucesso',
            'entrevista': nova_entrevista.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[ETAPA] Erro em criar_entrevista: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar entrevista: {str(e)}'}), 500


@requer_autenticacao
@etapa_bp.route('/entrevistas/<int:entrevista_id>', methods=['GET'])
def obter_entrevista(entrevista_id):
    """
    Obtém detalhes de uma entrevista específica
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        entrevista = Entrevista.query.filter(
            Entrevista.id == entrevista_id,
            Entrevista.empresa_id.in_(empresa_ids)
        ).first()
        
        if not entrevista:
            return jsonify({'erro': 'Entrevista não encontrada'}), 404
        
        return jsonify(entrevista.to_dict()), 200
    
    except Exception as e:
        print(f"[ETAPA] Erro em obter_entrevista: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao obter entrevista: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@etapa_bp.route('/entrevistas/<int:entrevista_id>', methods=['PUT'])
def atualizar_entrevista(entrevista_id):
    """
    Atualiza uma entrevista com resultado/feedback
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        entrevista = Entrevista.query.filter(
            Entrevista.id == entrevista_id,
            Entrevista.empresa_id.in_(empresa_ids)
        ).first()
        
        if not entrevista:
            return jsonify({'erro': 'Entrevista não encontrada'}), 404
        
        dados = request.json
        
        for campo in ['data_agendada', 'data_realizada', 'duracao_minutos', 'nota', 'feedback', 'recomendacao', 'status']:
            if campo in dados:
                setattr(entrevista, campo, dados[campo])
        
        entrevista.data_atualizacao = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Entrevista atualizada com sucesso',
            'entrevista': entrevista.to_dict()
        }), 200
    
    except Exception as e:
        db.session.rollback()
        print(f"[ETAPA] Erro em atualizar_entrevista: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao atualizar entrevista: {str(e)}'}), 500


# ==================== ROTEIROS DE ENTREVISTA ====================

@requer_autenticacao
@etapa_bp.route('/roteiros-entrevista', methods=['GET'])
def listar_roteiros_entrevista():
    """
    Lista todos os roteiros de entrevista da empresa
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        roteiros = RoteirEntrevista.query.filter(RoteirEntrevista.empresa_id.in_(empresa_ids)).all()
        
        return jsonify({
            'roteiros': [r.to_dict() for r in roteiros],
            'total': len(roteiros)
        }), 200
    
    except Exception as e:
        print(f"[ETAPA] Erro em listar_roteiros_entrevista: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar roteiros: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@etapa_bp.route('/roteiros-entrevista', methods=['POST'])
def criar_roteiro_entrevista():
    """
    Cria um novo roteiro de entrevista
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        dados = request.json
        
        if not dados.get('titulo') or not dados.get('perguntas'):
            return jsonify({'erro': 'Título e perguntas são obrigatórios'}), 400
        
        novo_roteiro = RoteirEntrevista(
            titulo=dados.get('titulo'),
            descricao=dados.get('descricao'),
            tipo_entrevista=dados.get('tipo_entrevista', 'MISTA'),
            perguntas=dados.get('perguntas'),  # JSON string
            duracao_estimada=dados.get('duracao_estimada'),
            criterios_avaliacao=dados.get('criterios_avaliacao'),
            empresa_id=empresa_id,
            criado_por=usuario.id
        )
        
        db.session.add(novo_roteiro)
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Roteiro criado com sucesso',
            'roteiro': novo_roteiro.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[ETAPA] Erro em criar_roteiro_entrevista: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar roteiro: {str(e)}'}), 500
