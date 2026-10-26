"""
Configuração centralizada da aplicação - src/config.py
Lê TODAS as configurações de variáveis de ambiente (OBRIGATÓRIO)
"""
import os
import urllib.parse
from datetime import timedelta
from dotenv import load_dotenv

# ✅ SECURITY: Carregar .env ANTES de ler variáveis
load_dotenv()

class Config:
    """Configuração base"""
    
    # ==================== VALIDAÇÃO OBRIGATÓRIA ====================
    # Se qualquer uma faltar, a aplicação NÃO inicia
    
    SECRET_KEY = os.environ.get('SECRET_KEY')
    if not SECRET_KEY:
        raise ValueError("❌ ERRO: SECRET_KEY não definida em variáveis de ambiente")
    
    JWT_SECRET = os.environ.get('JWT_SECRET')
    if not JWT_SECRET:
        raise ValueError("❌ ERRO: JWT_SECRET não definida em variáveis de ambiente")
    
    # ==================== JWT ====================
    JWT_EXPIRATION_MINUTES = int(os.environ.get('JWT_EXPIRATION_MINUTES', '43200'))
    JWT_REFRESH_EXPIRATION_DAYS = int(os.environ.get('JWT_REFRESH_EXPIRATION_DAYS', '30'))
    
    # ==================== BANCO DE DADOS ====================
    DATABASE_URL = os.environ.get('DATABASE_URL')
    
    if not DATABASE_URL:
        # Construir connection string a partir de variáveis individuais
        DB_USER = os.environ.get('DB_USER')
        DB_PASS = os.environ.get('DB_PASS')
        DB_HOST = os.environ.get('DB_HOST')
        DB_PORT = os.environ.get('DB_PORT', '5432')
        DB_NAME = os.environ.get('DB_NAME')
        
        if not all([DB_USER, DB_PASS, DB_HOST, DB_NAME]):
            raise ValueError(
                "❌ ERRO: Variáveis de banco de dados incompletas. "
                "Use DATABASE_URL ou defina DB_USER, DB_PASS, DB_HOST, DB_NAME"
            )
        
        encoded_pass = urllib.parse.quote_plus(DB_PASS)
        DATABASE_URL = f"postgresql+pg8000://{DB_USER}:{encoded_pass}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    else:
        # Auto-normalizar para pg8000 se o usuário colar postgresql:// ou postgres://
        if DATABASE_URL.startswith('postgres://'):
            DATABASE_URL = DATABASE_URL.replace('postgres://', 'postgresql+pg8000://', 1)
        elif DATABASE_URL.startswith('postgresql://') and '+pg8000' not in DATABASE_URL and '+psycopg' not in DATABASE_URL:
            DATABASE_URL = DATABASE_URL.replace('postgresql://', 'postgresql+pg8000://', 1)
            
        # Codificar caracteres especiais na senha (ex: @ ou !) caso haja múltiplos @ na URL
        if '://' in DATABASE_URL and DATABASE_URL.split('://', 1)[1].count('@') > 1:
            prefix, rest = DATABASE_URL.split('://', 1)
            creds, host_part = rest.rsplit('@', 1)
            if ':' in creds:
                user, password = creds.split(':', 1)
                encoded_password = urllib.parse.quote_plus(urllib.parse.unquote_plus(password))
                DATABASE_URL = f"{prefix}://{user}:{encoded_password}@{host_part}"
    
    # SQLAlchemy database URI (para Flask-SQLAlchemy)
    SQLALCHEMY_DATABASE_URI = DATABASE_URL
    
    # ==================== CORS ====================
    # Converter string de origens em lista
    _cors_raw = os.environ.get(
        'CORS_ORIGINS',
        'https://aptoportal.netlify.app,https://app.apto.com.br,https://apto.com.br,https://app.skillsetconsultoria.com,https://api.skillsetconsultoria.com,http://localhost:5000,http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173'
    )
    CORS_ORIGINS = [origin.strip() for origin in _cors_raw.split(',') if origin.strip()]
    # ⚠️ IMPORTANTE: Não use "*" em produção!
    
    # ==================== SEGURANÇA ====================
    DEBUG = os.environ.get('FLASK_ENV', 'production') == 'development'
    TESTING = False
    PROPAGATE_EXCEPTIONS = False  # Não expor exceptions
    
    # Flask
    MAX_CONTENT_LENGTH = 50 * 1024 * 1024  # 50MB para uploads
    SEND_FILE_MAX_AGE_DEFAULT = 0
    
    # SQLAlchemy
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_size': 20,
        'max_overflow': 40,
        'pool_timeout': 90,
        'pool_recycle': 1800,
        'pool_pre_ping': True,
    }
    
    # Rate Limiting
    RATELIMIT_STORAGE_URL = os.environ.get('RATELIMIT_STORAGE_URL', 'memory://')
    
    # ==================== LOGGING ====================
    LOG_LEVEL = os.environ.get('LOG_LEVEL', 'INFO')
    LOG_FILE = os.environ.get('LOG_FILE', 'app.log')

class DevelopmentConfig(Config):
    """Desenvolvimento - Debug ativo"""
    DEBUG = True
    LOG_LEVEL = 'DEBUG'

class ProductionConfig(Config):
    """Produção - Segurança máxima"""
    DEBUG = False
    LOG_LEVEL = 'INFO'

class TestingConfig(Config):
    """Testes - BD em memória"""
    TESTING = True
    DATABASE_URL = 'sqlite:///:memory:'
    JWT_SECRET = 'test-secret-key'
    SECRET_KEY = 'test-secret-key'

# Selecionar configuração baseada em variável de ambiente
FLASK_ENV = os.environ.get('FLASK_ENV', 'production')

if FLASK_ENV == 'development':
    config = DevelopmentConfig()
    CONFIG_NAME = 'DEVELOPMENT'
elif FLASK_ENV == 'testing':
    config = TestingConfig()
    CONFIG_NAME = 'TESTING'
else:
    config = ProductionConfig()
    CONFIG_NAME = 'PRODUCTION'
