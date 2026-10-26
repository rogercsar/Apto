"""
Security headers middleware - src/utils/headers.py
Adiciona headers HTTP essenciais para proteção contra comuns vulnerabilidades
"""
from flask import request

def register_security_headers(app):
    """
    Registra middleware para adicionar headers de segurança em TODAS as respostas
    
    Protege contra:
    - Clickjacking (X-Frame-Options)
    - MIME sniffing (X-Content-Type-Options)
    - XSS (X-XSS-Protection)
    - Injection (Content-Security-Policy)
    """
    
    @app.after_request
    def set_security_headers(response):
        # ==================== CLICKJACKING ====================
        # Impede site ser carregado em iframe
        response.headers['X-Frame-Options'] = 'DENY'
        
        # ==================== MIME TYPE SNIFFING ====================
        # Força respeitar Content-Type enviado
        response.headers['X-Content-Type-Options'] = 'nosniff'
        
        # ==================== XSS PROTECTION ====================
        # Para navegadores antigos (Chrome/Firefox têm XSS Auditor)
        response.headers['X-XSS-Protection'] = '1; mode=block'
        
        # ==================== CONTENT SECURITY POLICY ====================
        # Define origens permitidas para scripts, estilos, imagens, etc
        response.headers['Content-Security-Policy'] = (
            "default-src 'self'; "
            "script-src 'self'; "  # Sem unsafe-inline em produção!
            "style-src 'self' 'unsafe-inline'; "  # Bootstrap precisa (mitigar depois)
            "img-src 'self' data: https:; "
            "font-src 'self'; "
            "connect-src 'self'; "  # XMLHttpRequest/fetch apenas para mesmo domínio
            "frame-ancestors 'none'; "  # Não pode ser embutido em iframes
            "base-uri 'self'; "  # base href só do domínio
            "form-action 'self';"  # forms só submetem ao domínio
        )
        
        # ==================== REFERRER POLICY ====================
        # Não enviar referrer para sites externos
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        
        # ==================== PERMISSIONS POLICY ====================
        # Controlar acesso a recursos do device (camera, microphone, etc)
        response.headers['Permissions-Policy'] = (
            "geolocation=(), "
            "microphone=(), "
            "camera=(), "
            "payment=(), "
            "usb=(), "
            "magnetometer=(), "
            "gyroscope=(), "
            "accelerometer=()"
        )
        
        # ==================== CACHE CONTROL ====================
        # Não cacher dados sensíveis (APIs)
        if request.path.startswith('/api/'):
            response.headers['Cache-Control'] = (
                'no-store, no-cache, must-revalidate, max-age=0, private'
            )
            response.headers['Pragma'] = 'no-cache'
            response.headers['Expires'] = 'Thu, 01 Jan 1970 00:00:00 GMT'
        
        # ==================== HSTS (HTTPS ONLY) ====================
        # Apenas em HTTPS produção
        if hasattr(app, 'config'):
            is_production = app.config.get('ENV') == 'production'
            is_https = request.is_secure or app.config.get('FORCE_HTTPS', False)
            
            if is_production and is_https:
                response.headers['Strict-Transport-Security'] = (
                    'max-age=31536000; includeSubDomains; preload'
                )
        
        # ==================== REMOVER HEADERS INFORMATIVOS ====================
        # Não expor versão do servidor
        response.headers.pop('Server', None)
        
        return response
    
    return app
