"""
CSRF Protection - src/utils/csrf.py
Integração com Flask-WTF para proteção contra CSRF
"""
from flask_wtf.csrf import CSRFProtect, generate_csrf
from flask import jsonify
import logging

logger = logging.getLogger(__name__)

# Instância global de CSRF protection (que será inicializada em main.py)
csrf = CSRFProtect()

def init_csrf(app):
    """
    Inicializa CSRF protection na aplicação
    
    Deve ser chamado em src/main.py após criar o app
    """
    csrf.init_app(app)
    
    # Configuração
    app.config['WTF_CSRF_CHECK_DEFAULT'] = False  # Opt-in por rota
    app.config['WTF_CSRF_TIME_LIMIT'] = None  # Tokens não expiram
    app.config['WTF_CSRF_METHODS'] = ['POST', 'PUT', 'DELETE', 'PATCH']
    
    logger.info("CSRF Protection inicializado")
    return app

def require_csrf(*args, **kwargs):
    """
    Decorator para proteger rotas contra CSRF
    Deve ser aplicado em POST, PUT, DELETE, PATCH
    
    E.g:
        @app.route('/api/vagas', methods=['POST'])
        @require_csrf()
        def criar_vaga():
            ...
    """
    def decorator(f):
        return csrf.protect(f)
    
    if args and callable(args[0]):
        # Chamado sem parênteses: @require_csrf
        return csrf.protect(args[0])
    else:
        # Chamado com parênteses: @require_csrf()
        return decorator

# ==================== ROTAS PÚBLICAS PARA CSRF TOKEN ====================
def register_csrf_routes(app):
    """
    Registra rotas necessárias para obter token CSRF
    Deve ser chamado após criar o app em src/main.py
    """
    
    @app.route('/api/csrf-token', methods=['GET'])
    def get_csrf_token():
        """
        Retorna token CSRF para usar em requisições POST/PUT/DELETE
        
        Response:
            {
                "csrf_token": "..."
            }
        
        Uso no Frontend:
            const response = await fetch('/api/csrf-token')
            const { csrf_token } = await response.json()
            
            // Em requisição POST:
            fetch('/api/vagas', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': csrf_token  // ← Enviar aqui
                },
                body: JSON.stringify(dados)
            })
        """
        token = generate_csrf()
        return jsonify({'csrf_token': token}), 200
