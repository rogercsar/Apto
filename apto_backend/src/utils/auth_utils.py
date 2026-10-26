"""
Utilitários para autenticação e autorização
"""
import jwt
import os
from functools import wraps
from flask import request, jsonify
from src.models import db, Usuario, TipoUsuarioEnum
from src.services.access_control_service import access_control_service

JWT_SECRET = os.environ.get('JWT_SECRET', 'sua-chave-secreta-super-segura')

def extrair_token_do_header():
    """Extrai o token JWT do header Authorization"""
    auth_header = request.headers.get('Authorization')
    if not auth_header:
        return None
    
    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != 'bearer':
        return None
    
    return parts[1]

def decodificar_token(token):
    """Decodifica e valida o token JWT"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

def obter_usuario_do_token():
    """Obtém o usuário a partir do token no header"""
    token = extrair_token_do_header()
    if not token:
        return None
    
    payload = decodificar_token(token)
    if not payload:
        return None
    
    usuario = Usuario.query.get(payload.get('user_id'))
    return usuario

def requer_autenticacao(f):
    """Decorator que requer autenticação"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario:
            from flask import request
            auth_header = request.headers.get('Authorization')
            print(f"[AUTH] Falha na autenticação. Header: {auth_header}")
            return jsonify({'erro': 'Não autenticado'}), 401
        
        print(f"[AUTH] Usuário autenticado: {usuario.id}")
        # Passa o usuário como argumento para a função
        return f(usuario, *args, **kwargs)
    
    return decorated_function


def requer_permissao(codigo_permissao):
    """Decorator para validar permissao explicita do usuario."""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            usuario = obter_usuario_do_token()
            if not usuario:
                return jsonify({'erro': 'Nao autenticado'}), 401

            if not access_control_service.has_permission(usuario, codigo_permissao):
                return jsonify({'erro': f'Sem permissao: {codigo_permissao}'}), 403

            return f(usuario, *args, **kwargs)

        return decorated_function

    return decorator


def validar_acesso_empresa(usuario, empresa_id):
    """Valida se o usuario pode acessar a empresa solicitada."""
    return access_control_service.can_access_empresa(usuario, empresa_id)


def validar_acesso_unidade(usuario, unidade_id):
    """Valida se o usuario pode acessar a unidade solicitada."""
    return access_control_service.can_access_unidade(usuario, unidade_id)

# def verificar_acesso_paciente(usuario, paciente_id):
#     """
#     Verifica se o usuário tem permissão para acessar um paciente específico
#     (Função mantida para compatibilidade com rotas desativadas)
    
#     - SUPERADMIN: acesso a todos de todas as empresas
#     - ADMIN: acesso a todos da sua empresa
    
#     Returns:
#         bool: True se tem acesso, False caso contrário
#     """
#     if not usuario:
#         return False
    
#     # Validar que paciente existe
#     paciente = Paciente.query.get(paciente_id)
#     if not paciente:
#         return False
    
#     # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
#     if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
#         if paciente.empresa_id != usuario.empresa_id:
#             return False
    
#     # SUPERADMIN e ADMIN têm acesso a todos da empresa
#     if usuario.tipo_usuario in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
#         return True
    
#     return False

# def obter_pacientes_autorizados(usuario):
#     """
#     Retorna lista de IDs de pacientes que o usuário tem permissão de acessar
#     (Função mantida para compatibilidade com rotas desativadas)
    
#     - SUPERADMIN: todos os pacientes de todas as empresas
#     - ADMIN: todos os pacientes da sua empresa
#     """
#     if not usuario:
#         return []
    
#     # SUPERADMIN tem acesso a tudo
#     if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
#         todos = Paciente.query.all()
#         return [p.id for p in todos]
    
#     # ADMIN tem acesso a todos da sua empresa
#     if usuario.tipo_usuario == TipoUsuarioEnum.ADMIN:
#         todos = Paciente.query.filter_by(empresa_id=usuario.empresa_id).all()
#         return [p.id for p in todos]
    
#     return []
