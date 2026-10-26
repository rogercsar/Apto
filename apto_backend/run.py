#!/usr/bin/env python3
"""
Script simplificado para iniciar o backend - sem migrations/seed
"""
import os
import sys

# Adicionar o diretório src ao path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ''))

# Configurar variáveis de ambiente
os.environ['DB_USER'] = 'postgres'
os.environ['DB_PASS'] = 'sr3dxtwn56ZwJotkE7xu'
os.environ['DB_NAME'] = 'postgres'
os.environ['DB_HOST'] = '31.97.250.120'
os.environ['DB_PORT'] = '3356'
os.environ['SECRET_KEY'] = 'dev_secret_key_123'

print("🚀 Iniciando aplicação Flask...")
print("   API rodará em: http://localhost:5000")
print("   Documentação em: http://localhost:5000/api/")
print("")

# Importar e iniciar a aplicação
try:
    from src.main import app
    app.run(host='127.0.0.1', port=5000, debug=True)
except Exception as e:
    print(f"❌ Erro ao iniciar aplicação: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
