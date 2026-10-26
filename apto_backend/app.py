"""
Ponto de entrada para Flask CLI (flask db migrate, flask db upgrade, etc.)
Flask detecta este arquivo automaticamente via FLASK_APP=app.py

Uso:
    flask db migrate -m "descrição da mudança"
    flask db upgrade
    flask db downgrade
    flask db history
    flask db current
"""
import os
import sys

# Configura o path e variáveis de ambiente antes de importar a app
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

os.environ.setdefault('DB_USER', 'postgres')
os.environ.setdefault('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
os.environ.setdefault('DB_NAME', 'postgres')
os.environ.setdefault('DB_HOST', '31.97.250.120')
os.environ.setdefault('DB_PORT', '3356')
os.environ.setdefault('SECRET_KEY', 'dev_secret_key_123')

from src.main import app, db
