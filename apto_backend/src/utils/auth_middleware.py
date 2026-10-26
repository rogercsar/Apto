"""
Middleware de autenticação JWT.

Valida tokens JWT e carrega o usuário autenticado em g.usuario_autenticado.
"""
import os
import jwt
from flask import g, request, jsonify
from src.models import Usuario

JWT_SECRET = os.environ.get('JWT_SECRET', 'sua-chave-secreta-super-segura')


def setup_auth_middleware(app):
    """
    Registra o middleware de autenticação no Flask app.
    
    Chama este função após criar o app:
    
        app = Flask(__name__)
        setup_auth_middleware(app)
    """

    @app.before_request
    def load_user_from_token():
        """
        Valida JWT token e carrega usuário em g.usuario_autenticado.
        
        Espera: Authorization: Bearer <token>
        
        Se válido, g.usuario_autenticado é setado.
        Se inválido ou ausente, g.usuario_autenticado fica None.
        """
        g.usuario_autenticado = None

        # Rotas públicas (não precisam de autenticação)
        rotas_publicas = [
            '/health',
            '/api/docs',
            '/api/openapi.json',
            '/api/hello',
            '/api/auth/login',
            '/api/auth/register',
        ]

        # Verificar se é rota pública
        if request.path in rotas_publicas or request.method == 'OPTIONS':
            return

        # Extrair token do header Authorization
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            # Não é obrigatório ter token em toda rota, apenas nas protegidas
            return

        token = auth_header.replace('Bearer ', '', 1)

        try:
            # Decodificar JWT
            payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
            user_id = payload.get('user_id')

            if not user_id:
                return

            # Carregar usuário do banco
            usuario = Usuario.query.get(user_id)
            if usuario and usuario.ativo:
                g.usuario_autenticado = usuario
                # Adicione outras infos do token se necessário
                g.user_email = payload.get('email')
                g.user_tipo = payload.get('tipo_usuario')

        except jwt.ExpiredSignatureError:
            # Token expirado - continua sem autenticar
            pass
        except jwt.InvalidTokenError:
            # Token inválido - continua sem autenticar
            pass
        except Exception:
            # Qualquer outro erro - continua sem autenticar
            pass
