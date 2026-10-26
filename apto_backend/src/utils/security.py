"""
Security utilities - src/utils/security.py
Rate limiting, token blacklist, validação de tokens com JTI
"""
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask import jsonify
import logging
import secrets
import threading
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)

# ==================== RATE LIMITING ====================
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["5000 per day", "1000 per hour"],
    storage_uri="memory://"  # Em produção, usar Redis
)

# Decorators para diferentes endpoints
# Decorators para diferentes endpoints
def rate_limit_login(f):
    """Rate limit 5 tentativas por minuto para login"""
    return limiter.limit("5 per minute")(f)

def rate_limit_register(f):
    """Rate limit 10 registros por hora"""
    return limiter.limit("10 per hour")(f)

def rate_limit_password_reset(f):
    """Rate limit 3 resets por hora"""
    return limiter.limit("3 per hour")(f)

def rate_limit_api(f):
    """Rate limit padrão para APIs"""
    return limiter.limit("100 per minute")(f)

# Handler para rate limit excedido (será registrado no main.py)
def ratelimit_handler(e):
    """Handler quando rate limit é excedido"""
    logger.warning(f"Rate limit excedido: {e.description} - IP: {get_remote_address()}")
    return jsonify({
        'erro': 'Muitas requisições. Tente novamente em alguns minutos.',
        'status': 429
    }), 429

# ==================== TOKEN BLACKLIST ====================
class TokenBlacklist:
    """
    Gerencia tokens revogados (logout, mudança de senha)
    Em produção, usar Redis para persistência
    """
    
    def __init__(self):
        self._blacklist = {}  # {jti: expiration_timestamp}
        self._lock = threading.Lock()
    
    def revoke(self, jti, exp_timestamp):
        """Adiciona token à blacklist com data de expiração"""
        with self._lock:
            self._blacklist[jti] = exp_timestamp
            logger.info(f"Token revogado: {jti[:8]}...")
    
    def is_revoked(self, jti, current_timestamp=None):
        """Verifica se token foi revogado"""
        if current_timestamp is None:
            current_timestamp = datetime.utcnow().timestamp()
        
        with self._lock:
            if jti not in self._blacklist:
                return False
            
            # Se token expirou, remover da blacklist
            if self._blacklist[jti] <= current_timestamp:
                self._blacklist.pop(jti, None)
                return False
            
            return True
    
    def cleanup(self):
        """Remove tokens expirados da blacklist (economiza memória)"""
        current_time = datetime.utcnow().timestamp()
        with self._lock:
            expired = [jti for jti, exp in self._blacklist.items() if exp <= current_time]
            for jti in expired:
                self._blacklist.pop(jti)
            
            if expired:
                logger.debug(f"Limpeza: {len(expired)} tokens expirados removidos")

# Instância global de blacklist
token_blacklist = TokenBlacklist()

# ==================== GERAÇÃO SEGURA DE TOKENS ====================
def generate_secure_jti(length=32):
    """
    Gera JWT ID único e não-previsível
    Previne ataques por enumeração de IDs sequenciais
    """
    return secrets.token_urlsafe(length)

def generate_jwt_payload(user_id, jti=None, expiration_hours=1):
    """
    Cria payload JWT seguro com JTI único
    
    Args:
        user_id: ID do usuário
        jti: JWT ID (gerado automaticamente se não fornecido)
        expiration_hours: Horas até expiração
    
    Returns:
        dict: Payload para codificar com JWT
    """
    if jti is None:
        jti = generate_secure_jti()
    
    now = datetime.utcnow()
    exp = now + timedelta(hours=expiration_hours)
    
    return {
        'user_id': user_id,
        'jti': jti,
        'iat': now,
        'exp': exp,
        'type': 'access'
    }

# ==================== VALIDAÇÕES DE SEGURANÇA ====================
def validate_email(email):
    """Validação básica de email"""
    import re
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

def validate_password(password, min_length=8):
    """
    Valida força de senha
    
    Requisitos:
    - Mínimo 8 caracteres
    - Pelo menos 1 letra maiúscula
    - Pelo menos 1 número
    - Apenas caracteres alfanuméricos e alguns especiais
    """
    if len(password) < min_length:
        return False, f"Senha deve ter no mínimo {min_length} caracteres"
    
    if not any(c.isupper() for c in password):
        return False, "Senha deve ter pelo menos uma letra maiúscula"
    
    if not any(c.isdigit() for c in password):
        return False, "Senha deve ter pelo menos um número"
    
    # Bloquear caracteres perigosos
    if not all(c.isalnum() or c in '!@#$%^&*()_+-=' for c in password):
        return False, "Senha contém caracteres inválidos"
    
    return True, "OK"

def validate_required_env_vars():
    """
    Valida se variáveis obrigatórias estão definidas
    Chamada NO STARTUP da aplicação
    """
    import os
    
    required = ['JWT_SECRET', 'SECRET_KEY']
    
    # DB é opcional se DATABASE_URL estiver definida
    if not os.environ.get('DATABASE_URL'):
        required.extend(['DB_USER', 'DB_PASS', 'DB_HOST', 'DB_NAME'])
    
    missing = [var for var in required if not os.environ.get(var)]
    
    if missing:
        raise ValueError(
            f"❌ ERRO: Variáveis de ambiente obrigatórias ausentes: {', '.join(missing)}"
        )
    
    return True

# ==================== LOGGING DE SEGURANÇA ====================
def log_security_event(event_type, user_id=None, user_email=None, 
                      ip_address=None, status='success', details=None):
    """
    Log centralizado para eventos de segurança
    
    Args:
        event_type: 'auth.login', 'auth.logout', 'auth.failed', 'auth.jwt_revoked'
        user_id: ID do usuário (se conhecido)
        user_email: Email do usuário
        ip_address: IP de origem da requisição
        status: 'success', 'failure', 'error'
        details: Dict com detalhes adicionais
    """
    log_entry = {
        'timestamp': datetime.utcnow().isoformat(),
        'event_type': event_type,
        'status': status,
        'user_id': user_id,
        'user_email': user_email,
        'ip_address': ip_address,
        'details': details or {}
    }
    
    # Log em nível apropriado
    if status == 'failure':
        logger.warning(f"SECURITY_EVENT: {log_entry}")
    else:
        logger.info(f"SECURITY_EVENT: {log_entry}")
    
    # Em produção, enviar para sistema centralizado
    # (Sentry, DataDog, Splunk, etc)
    return log_entry
