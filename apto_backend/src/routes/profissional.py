import logging
from flask import Blueprint, request, jsonify
from src.models import db, Profissional, TipoUsuarioEnum
from src.utils.auth_utils import requer_autenticacao

# Configurar logger
logger = logging.getLogger('profissional_logger')
logger.setLevel(logging.DEBUG)
handler = logging.StreamHandler()  # Log no console
formatter = logging.Formatter('[%(asctime)s] %(levelname)s in %(module)s: %(message)s')
handler.setFormatter(formatter)
logger.addHandler(handler)

profissional_bp = Blueprint('profissional', __name__)

# --- LISTAR ---
@profissional_bp.route('/profissionais', methods=['GET'])
@requer_autenticacao
def listar_profissionais(usuario):
    """
    Lista profissionais conforme permissões do usuário
    - ADMIN: todos os profissionais
    - PROFISSIONAL: apenas a si mesmo
    - RESPONSAVEL: não tem acesso
    """
    try:
        # SUPERADMIN vê todos
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            profissionais = Profissional.query.all()
            logger.info(f"SUPERADMIN listando todos os {len(profissionais)} profissionais")
        # ADMIN vê todos da sua empresa
        elif usuario.tipo_usuario == TipoUsuarioEnum.ADMIN:
            profissionais = Profissional.query.filter_by(empresa_id=usuario.empresa_id).all()
            logger.info(f"ADMIN listando {len(profissionais)} profissionais da empresa {usuario.empresa_id}")
        # PROFISSIONAL vê apenas a si mesmo
        elif usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id:
                profissionais = Profissional.query.filter_by(id=usuario.profissional_id).all()
                logger.info(f"PROFISSIONAL {usuario.email} listando sua própria info")
            else:
                logger.warning(f"PROFISSIONAL {usuario.email} sem profissional_id vinculado")
                profissionais = []
        # RESPONSAVEL não tem acesso
        else:
            logger.warning(f"RESPONSAVEL {usuario.email} tentando acessar profissionais")
            return jsonify({'erro': 'Acesso negado'}), 403
        
        return jsonify([profissional.to_dict() for profissional in profissionais]), 200
    except Exception as e:
        logger.exception("Erro ao listar profissionais")
        return jsonify({'erro': str(e)}), 500

# --- OBTER ---
@profissional_bp.route('/profissionais/<int:profissional_id>', methods=['GET'])
@requer_autenticacao
def obter_profissional(usuario, profissional_id):
    try:
        profissional = Profissional.query.get_or_404(profissional_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if profissional.empresa_id != usuario.empresa_id:
                logger.warning(f"Usuário {usuario.email} tentando acessar profissional de outra empresa")
                return jsonify({'erro': 'Acesso negado - profissional de outra empresa'}), 403
        
        # PROFISSIONAL: só pode ver a si mesmo
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != profissional_id:
                logger.warning(f"PROFISSIONAL {usuario.email} tentando acessar outro profissional ID {profissional_id}")
                return jsonify({'erro': 'Acesso negado'}), 403
        # RESPONSAVEL: não tem acesso
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            logger.warning(f"RESPONSAVEL {usuario.email} tentando acessar profissional ID {profissional_id}")
            return jsonify({'erro': 'Acesso negado'}), 403
        
        logger.info(f"Profissional obtido: {profissional.nome} (ID {profissional.id})")
        return jsonify(profissional.to_dict()), 200
    except Exception as e:
        logger.exception(f"Erro ao obter profissional ID {profissional_id}")
        return jsonify({'erro': str(e)}), 500

# --- CRIAR ---
@profissional_bp.route('/profissionais', methods=['POST'])
@requer_autenticacao
def criar_profissional(usuario):
    try:
        # Apenas SUPERADMIN e ADMIN podem criar profissionais
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode criar profissionais'}), 403
        
        dados = request.get_json()
        logger.debug(f"Dados recebidos para criar profissional: {dados}")

        # Validações
        for campo in ['nome', 'especialidade', 'email', 'telefone']:
            if not dados.get(campo):
                logger.warning(f"Campo obrigatório ausente: {campo}")
                return jsonify({'erro': f'{campo} é obrigatório'}), 400

        # Checar email duplicado
        if Profissional.query.filter_by(email=dados['email']).first():
            logger.warning(f"Email já cadastrado: {dados['email']}")
            return jsonify({'erro': 'Email já cadastrado'}), 400
        
        # MULTITENANCY: Usar empresa_id do usuário logado (exceto SUPERADMIN que pode especificar)
        empresa_id = usuario.empresa_id
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN and dados.get('empresa_id'):
            empresa_id = dados['empresa_id']
        
        logger.debug(f"Usuario ID: {usuario.id}, Email: {usuario.email}, Tipo: {usuario.tipo_usuario}, empresa_id: {usuario.empresa_id}")
        
        if not empresa_id:
            return jsonify({
                'erro': 'Seu usuário não possui empresa_id associada. Entre em contato com o administrador para vincular seu usuário a uma empresa.',
                'debug': f'Usuario {usuario.email} (ID: {usuario.id}) não tem empresa_id'
            }), 400

        profissional = Profissional(
            nome=dados['nome'],
            especialidade=dados['especialidade'],
            email=dados['email'],
            telefone=dados['telefone'],
            empresa_id=empresa_id
        )

        db.session.add(profissional)
        db.session.commit()

        logger.info(f"Profissional criado: {profissional.nome} (ID {profissional.id})")
        return jsonify(profissional.to_dict()), 201

    except Exception as e:
        db.session.rollback()
        logger.exception("Erro ao criar profissional")
        return jsonify({'erro': str(e)}), 500

# --- ATUALIZAR ---
@profissional_bp.route('/profissionais/<int:profissional_id>', methods=['PUT'])
@requer_autenticacao
def atualizar_profissional(usuario, profissional_id):
    try:
        profissional = Profissional.query.get_or_404(profissional_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if profissional.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - profissional de outra empresa'}), 403
        
        # Verificar permissão (apenas ADMIN e SUPERADMIN podem atualizar)
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode atualizar profissionais'}), 403
        
        dados = request.get_json()
        logger.debug(f"Atualizando profissional ID {profissional_id} com dados: {dados}")

        if 'email' in dados and dados['email'] != profissional.email:
            if Profissional.query.filter_by(email=dados['email']).first():
                logger.warning(f"Email já cadastrado: {dados['email']}")
                return jsonify({'erro': 'Email já cadastrado'}), 400

        for campo in ['nome', 'especialidade', 'email', 'telefone']:
            if campo in dados:
                setattr(profissional, campo, dados[campo])

        db.session.commit()
        logger.info(f"Profissional atualizado: {profissional.nome} (ID {profissional.id})")
        return jsonify(profissional.to_dict()), 200

    except Exception as e:
        db.session.rollback()
        logger.exception(f"Erro ao atualizar profissional ID {profissional_id}")
        return jsonify({'erro': str(e)}), 500

# --- DELETAR ---
@profissional_bp.route('/profissionais/<int:profissional_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_profissional(usuario, profissional_id):
    try:
        # Apenas SUPERADMIN e ADMIN podem deletar profissionais
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode deletar profissionais'}), 403
        
        profissional = Profissional.query.get_or_404(profissional_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if profissional.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - profissional de outra empresa'}), 403
        db.session.delete(profissional)
        db.session.commit()
        logger.info(f"Profissional deletado: {profissional.nome} (ID {profissional.id})")
        return jsonify({'mensagem': 'Profissional deletado com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        logger.exception(f"Erro ao deletar profissional ID {profissional_id}")
        return jsonify({'erro': str(e)}), 500
