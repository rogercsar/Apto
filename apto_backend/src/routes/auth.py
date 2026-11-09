from flask import Blueprint, request, jsonify, session
from sqlalchemy import func
from src.models import db, Usuario, TipoUsuarioEnum, Empresa, UsuarioEmpresaAcesso
from src.config import config
import jwt
import os
import hmac
import hashlib
import time
import threading
from datetime import datetime, timedelta


auth_bp = Blueprint('auth', __name__)

# Chave secreta para JWT (em produção, usar variável de ambiente)
JWT_SECRET = os.environ.get('JWT_SECRET', 'sua-chave-secreta-super-segura')
JWT_EXPIRATION_MINUTES = config.JWT_EXPIRATION_MINUTES
LOGIN_CACHE_TTL_SECONDS = int(os.environ.get('LOGIN_CACHE_TTL_SECONDS', '20'))

LOGIN_CACHE = {}
LOGIN_CACHE_LOCK = threading.Lock()
EMAIL_LOCKS = {}
EMAIL_LOCKS_GUARD = threading.Lock()


def _senha_fingerprint(senha):
    # Avoid storing plain passwords in memory while still allowing deterministic cache lookup.
    return hmac.new(JWT_SECRET.encode('utf-8'), senha.encode('utf-8'), hashlib.sha256).hexdigest()


def _get_email_lock(email):
    with EMAIL_LOCKS_GUARD:
        if email not in EMAIL_LOCKS:
            EMAIL_LOCKS[email] = threading.Lock()
        return EMAIL_LOCKS[email]


def _get_cached_login(email, senha):
    now = time.time()
    senha_fp = _senha_fingerprint(senha)
    with LOGIN_CACHE_LOCK:
        entry = LOGIN_CACHE.get(email)
        if not entry:
            return None
        if entry['cache_expires_at'] <= now:
            LOGIN_CACHE.pop(email, None)
            return None
        if entry['senha_fp'] != senha_fp:
            return None
        return {
            'token': entry['token'],
            'usuario': entry['usuario'],
            'expires_in': JWT_EXPIRATION_MINUTES * 60
        }


def _set_cached_login(email, senha, token, user_data):
    with LOGIN_CACHE_LOCK:
        LOGIN_CACHE[email] = {
            'senha_fp': _senha_fingerprint(senha),
            'token': token,
            'usuario': user_data,
            'cache_expires_at': time.time() + LOGIN_CACHE_TTL_SECONDS,
        }


def _clear_cached_login(email):
    with LOGIN_CACHE_LOCK:
        LOGIN_CACHE.pop(email, None)

@auth_bp.route('/auth/login', methods=['POST'])
def login():
    """Realiza login do usuário"""
    try:
        dados = request.get_json()
        
        # Validações
        if not dados.get('email'):
            return jsonify({'erro': 'Email é obrigatório'}), 400
        if not dados.get('senha'):
            return jsonify({'erro': 'Senha é obrigatória'}), 400

        email = dados['email'].strip().lower()
        senha = dados['senha']

        # Fast-path cache to absorb concurrent login spikes for same credentials.
        cached = _get_cached_login(email, senha)
        if cached:
            return jsonify(cached), 200

        email_lock = _get_email_lock(email)
        with email_lock:
            # Double-check cache to avoid duplicate hash work while waiting lock.
            cached = _get_cached_login(email, senha)
            if cached:
                return jsonify(cached), 200
        
            # Buscar usuário
            usuario = Usuario.query.filter(func.upper(Usuario.email) == func.upper(email)).first()

            if not usuario or not usuario.verificar_senha(senha):
                return jsonify({'erro': 'Email ou senha incorretos'}), 401

            if not usuario.ativo:
                return jsonify({'erro': 'Usuário inativo'}), 401

            # If account still uses legacy scrypt hash, rehash to pbkdf2 on successful login.
            if isinstance(usuario.senha_hash, str) and usuario.senha_hash.startswith('scrypt:'):
                usuario.set_senha(senha)
                db.session.commit()

            # Gerar token JWT
            payload = {
                'user_id': usuario.id,
                'email': usuario.email,
                'tipo_usuario': usuario.tipo_usuario.value,
                'exp': datetime.utcnow() + timedelta(minutes=JWT_EXPIRATION_MINUTES)
            }

            token = jwt.encode(payload, JWT_SECRET, algorithm='HS256')

            # Dados do usuário para retorno
            user_data = usuario.to_dict()

            # Adicionar nome da empresa
            if usuario.empresa:
                user_data['empresa'] = usuario.empresa.nome

            response_payload = {
                'token': token,
                'usuario': user_data,
                'expires_in': JWT_EXPIRATION_MINUTES * 60  # em segundos
            }

            _set_cached_login(email, senha, token, user_data)

            return jsonify(response_payload), 200
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

@auth_bp.route('/auth/register', methods=['POST'])
def register():
    """Registra um novo usuário"""
    try:
        dados = request.get_json()
        
        # Validações
        if not dados.get('email'):
            return jsonify({'erro': 'Email é obrigatório'}), 400
        if not dados.get('senha'):
            return jsonify({'erro': 'Senha é obrigatória'}), 400
        if not dados.get('nome'):
            return jsonify({'erro': 'Nome é obrigatório'}), 400
        if not dados.get('tipo_usuario'):
            return jsonify({'erro': 'Tipo de usuário é obrigatório'}), 400
        
        # Verificar se email já existe
        usuario_existente = Usuario.query.filter(func.upper(Usuario.email) == func.upper(dados['email'])).first()
        if usuario_existente:
            return jsonify({'erro': 'Email já cadastrado'}), 400
        
        # Validar tipo de usuário
        try:
            tipo_usuario = TipoUsuarioEnum(dados['tipo_usuario'])
        except ValueError:
            return jsonify({'erro': 'Tipo de usuário inválido'}), 400
        
        empresa_id = dados.get('empresa_id')
        empresa_filial_id = dados.get('empresa_filial_id')  # Filial/Unidade (agora é empresa com tipo FILIAL/UNIDADE)

        # Validações específicas por tipo
        # For administrative profiles, empresa can come from body.
        # Se não vier, tenta fallback seguro quando existir apenas uma empresa.
        if not empresa_id:
            empresas = Empresa.query.filter_by(tipo='MATRIZ').limit(2).all()
            if len(empresas) == 1:
                empresa_id = empresas[0].id
            else:
                return jsonify({'erro': 'empresa_id é obrigatório para cadastro deste perfil'}), 400

        empresa = Empresa.query.get(empresa_id)
        if not empresa:
            return jsonify({'erro': 'Empresa não encontrada'}), 404

        empresa_filial_resolvida = None
        if empresa_filial_id is not None:
            try:
                empresa_filial_resolvida = int(empresa_filial_id)
            except (TypeError, ValueError):
                return jsonify({'erro': 'empresa_filial_id inválido'}), 400

            empresa_filial = Empresa.query.filter_by(id=empresa_filial_resolvida, empresa_pai_id=empresa.id).first()
            if not empresa_filial:
                return jsonify({'erro': 'Filial/Unidade não encontrada para a empresa informada'}), 404
        
        # Criar usuário
        usuario = Usuario(
            email=dados['email'],
            nome=dados['nome'],
            tipo_usuario=tipo_usuario,
            empresa_id=empresa.id,
            empresa_filial_id=empresa_filial_resolvida,
        )
        
        usuario.set_senha(dados['senha'])
        
        db.session.add(usuario)
        db.session.flush()  # Para obter o ID do usuário recém-criado
        
        # Criar registro de acesso à empresa MATRIZ
        acesso_empresa = UsuarioEmpresaAcesso(
            usuario_id=usuario.id,
            empresa_id=empresa.id
        )
        db.session.add(acesso_empresa)
        
        # Se há filial/unidade, também criar acesso a ela
        if empresa_filial_resolvida:
            acesso_filial = UsuarioEmpresaAcesso(
                usuario_id=usuario.id,
                empresa_id=empresa_filial_resolvida
            )
            db.session.add(acesso_filial)
        
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Usuário criado com sucesso',
            'usuario': usuario.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        import traceback
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

@auth_bp.route('/auth/verify-token', methods=['POST'])
def verify_token():
    """Verifica se o token JWT é válido"""
    try:
        token = request.headers.get('Authorization')
        
        if not token:
            return jsonify({'erro': 'Token não fornecido'}), 401
        
        # Remover 'Bearer ' do início se presente
        if token.startswith('Bearer '):
            token = token[7:]
        
        # Decodificar token
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return jsonify({'erro': 'Token expirado'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'erro': 'Token inválido'}), 401
        
        # Buscar usuário
        usuario = Usuario.query.get(payload['user_id'])
        if not usuario or not usuario.ativo:
            return jsonify({'erro': 'Usuário não encontrado ou inativo'}), 401
        
        # Dados do usuário para retorno
        user_data = usuario.to_dict()
        
        # Adicionar nome da empresa
        if usuario.empresa:
            user_data['empresa'] = usuario.empresa.nome
        
        return jsonify({
            'valido': True,
            'usuario': user_data
        }), 200
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

@auth_bp.route('/auth/permissoes', methods=['GET'])
def obter_permissoes_usuario():
    """Retorna os códigos de permissão do usuário autenticado"""
    try:
        token = request.headers.get('Authorization')
        if not token:
            return jsonify({'erro': 'Token não fornecido'}), 401
        if token.startswith('Bearer '):
            token = token[7:]

        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return jsonify({'erro': 'Token expirado'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'erro': 'Token inválido'}), 401

        usuario = Usuario.query.get(payload['user_id'])
        if not usuario or not usuario.ativo:
            return jsonify({'erro': 'Usuário não encontrado ou inativo'}), 401

        from src.services.access_control_service import access_control_service
        codes = access_control_service.get_user_permission_codes(usuario)
        return jsonify({'permissoes': sorted(codes)}), 200

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500


@auth_bp.route('/auth/logout', methods=['POST'])
def logout():
    """Realiza logout do usuário"""
    # Em uma implementação com JWT, o logout é feito no frontend removendo o token
    # Aqui podemos implementar uma blacklist de tokens se necessário
    return jsonify({'mensagem': 'Logout realizado com sucesso'}), 200

@auth_bp.route('/auth/change-password', methods=['PUT'])
def change_password():
    """Altera a senha do usuário"""
    try:
        token = request.headers.get('Authorization')
        
        if not token:
            return jsonify({'erro': 'Token não fornecido'}), 401
        
        # Remover 'Bearer ' do início se presente
        if token.startswith('Bearer '):
            token = token[7:]
        
        # Decodificar token
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return jsonify({'erro': 'Token expirado'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'erro': 'Token inválido'}), 401
        
        # Buscar usuário
        usuario = Usuario.query.get(payload['user_id'])
        if not usuario:
            return jsonify({'erro': 'Usuário não encontrado'}), 404
        
        dados = request.get_json()
        
        # Validações
        if not dados.get('senha_atual'):
            return jsonify({'erro': 'Senha atual é obrigatória'}), 400
        if not dados.get('nova_senha'):
            return jsonify({'erro': 'Nova senha é obrigatória'}), 400
        
        # Verificar senha atual
        if not usuario.verificar_senha(dados['senha_atual']):
            return jsonify({'erro': 'Senha atual incorreta'}), 400
        
        # Alterar senha
        usuario.set_senha(dados['nova_senha'])
        db.session.commit()
        _clear_cached_login(usuario.email)
        
        return jsonify({'mensagem': 'Senha alterada com sucesso'}), 200
        
    except Exception as e:
        db.session.rollback()
        import traceback
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

# Função auxiliar para verificar autenticação em outras rotas
def verificar_autenticacao():
    """Função auxiliar para verificar autenticação em outras rotas"""
    token = request.headers.get('Authorization')
    
    if not token:
        return None, {'erro': 'Token não fornecido'}, 401
    
    # Remover 'Bearer ' do início se presente
    if token.startswith('Bearer '):
        token = token[7:]
    
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
    except jwt.ExpiredSignatureError:
        return None, {'erro': 'Token expirado'}, 401
    except jwt.InvalidTokenError:
        return None, {'erro': 'Token inválido'}, 401
    
    # Buscar usuário
    usuario = Usuario.query.get(payload['user_id'])
    if not usuario or not usuario.ativo:
        return None, {'erro': 'Usuário não encontrado ou inativo'}, 401
    
    return usuario, None, None
