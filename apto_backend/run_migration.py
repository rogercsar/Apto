#!/usr/bin/env python
"""
Script para executar migrations SQL no banco de dados
"""
import os
import sys
from pathlib import Path

# Adicionar o diretório do backend ao path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Importar a aplicação Flask
from src.main import app, db
from sqlalchemy import text

def run_migration(migration_file):
    """Executa um arquivo de migration SQL"""
    
    if not os.path.exists(migration_file):
        print(f"❌ Arquivo não encontrado: {migration_file}")
        return False
    
    print(f"📂 Lendo migration: {migration_file}")
    with open(migration_file, 'r', encoding='utf-8') as f:
        sql_content = f.read()
    
    try:
        with app.app_context():
            print(f"🔄 Executando migration...")
            # Usar conexão direta para executar a migration
            with db.engine.begin() as connection:
                connection.execute(text(sql_content))
            print(f"✅ Migration executada com sucesso!")
            return True
    except Exception as e:
        print(f"❌ Erro ao executar migration: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    migration_file = 'migrations/20260321_sincronizar_empresa.sql'
    
    # Se não for encontrado no path relativo, tentar path absoluto
    if not os.path.exists(migration_file):
        migration_file = os.path.join(os.path.dirname(__file__), 'migrations/20260321_sincronizar_empresa.sql')
    
    success = run_migration(migration_file)
    sys.exit(0 if success else 1)
