"""
Decoradores para controle de acesso baseado em permissões.

Uso:
    @app.route('/api/vagas', methods=['POST'])
    @require_permission('vagas.criar')
    def criar_vaga():
        usuario = g.usuario_autenticado
        ...
"""
from functools import wraps
from flask import request, jsonify, g
from src.services.access_control_service import access_control_service
from src.models import Usuario


def require_permission(*permission_codes):
    """
    Decorador que valida se o usuário autenticado tem a permissão necessária.
    
    Args:
        *permission_codes: Códigos de permissão necessários (OR logic - precisa de QUALQUER um)
    
    Retorna:
        - 401 se não autenticado
        - 403 se autenticado mas sem permissão
        - Executa a função se tem permissão
    
    Uso:
        @bp.route('/vagas', methods=['POST'])
        @require_permission('vagas.criar', 'acessos.gerenciar')
        def criar_vaga():
            usuario = g.usuario_autenticado
            ...
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            # 1. Validar autenticação (espera que o usuario esteja em g.usuario_autenticado)
            usuario = getattr(g, 'usuario_autenticado', None)
            if not usuario:
                return jsonify({'erro': 'Não autenticado'}), 401

            # 2. Validar se usuario é ativo
            if not usuario.ativo:
                return jsonify({'erro': 'Usuário não está ativo'}), 403

            # 3. Validar permissão (OR logic - precisa de pelo menos UMA permissão)
            tem_permissao = any(
                access_control_service.has_permission(usuario, codigo)
                for codigo in permission_codes
            )

            if not tem_permissao:
                # Log auditoria
                access_control_service._registrar_auditoria(
                    ator_usuario_id=usuario.id,
                    alvo_usuario_id=usuario.id,
                    acao='acessos.permissao_negada',
                    detalhes={
                        'endpoint': request.path,
                        'metodo': request.method,
                        'permissoes_requeridas': list(permission_codes),
                    },
                    ip_origem=request.remote_addr,
                    user_agent=request.headers.get('User-Agent'),
                )
                return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

            # 4. Se tudo OK, executar função
            return f(*args, **kwargs)

        return decorated_function
    return decorator


def require_scope(scope_type='empresa'):
    """
    Decorador que valida se o usuário tem acesso ao escopo (empresa/unidade).
    
    Args:
        scope_type: 'empresa' ou 'unidade'
    
    Uso:
        @bp.route('/vagas/<int:vaga_id>')
        @require_permission('vagas.visualizar')
        @require_scope('empresa')
        def visualizar_vaga(vaga_id):
            # A função espera que kwargs contenha empresa_id ou unidade_id
            usuario = g.usuario_autenticado
            ...
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            usuario = getattr(g, 'usuario_autenticado', None)
            if not usuario:
                return jsonify({'erro': 'Não autenticado'}), 401

            # Extrair ID do escopo dos kwargs (passa do request handler)
            if scope_type == 'empresa':
                escopo_id = kwargs.get('empresa_id') or request.args.get('empresa_id')
                pode_acessar = (
                    access_control_service.can_access_empresa(usuario, escopo_id)
                    if escopo_id else True
                )
                tipo_escopo = 'empresa'
            elif scope_type == 'unidade':
                escopo_id = kwargs.get('unidade_id') or request.args.get('unidade_id')
                pode_acessar = (
                    access_control_service.can_access_unidade(usuario, escopo_id)
                    if escopo_id else True
                )
                tipo_escopo = 'unidade'
            else:
                return jsonify({'erro': 'Tipo de escopo inválido'}), 400

            if not pode_acessar:
                access_control_service._registrar_auditoria(
                    ator_usuario_id=usuario.id,
                    alvo_usuario_id=usuario.id,
                    acao='acessos.escopo_negado',
                    detalhes={
                        'tipo_escopo': tipo_escopo,
                        'escopo_id': escopo_id,
                        'endpoint': request.path,
                    },
                    ip_origem=request.remote_addr,
                    user_agent=request.headers.get('User-Agent'),
                )
                return jsonify({'erro': f'Acesso negado - sem acesso a {tipo_escopo}'}), 403

            return f(*args, **kwargs)

        return decorated_function
    return decorator


def load_usuario_from_context():
    """
    Decorador auxiliar que carrega o usuário autenticado do JWT token.
    
    Espera um JWT token no header Authorization: Bearer <token>
    
    Carrega a informação em g.usuario_autenticado para ser usada por outros decoradores.
    
    Uso:
        @bp.route('/meu-perfil')
        @load_usuario_from_context()
        @require_permission('usuarios.visualizar')
        def get_perfil():
            usuario = g.usuario_autenticado
            return jsonify(usuario.to_dict())
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            # Este decorador espera que a autenticação JWT já tenha sido feita
            # TODO: Integrar com o sistema de autenticação de token JWT da aplicação
            # Por enquanto, assume que g.usuario_autenticado já foi setado por auth middleware
            return f(*args, **kwargs)

        return decorated_function
    return decorator
