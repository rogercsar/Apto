#!/usr/bin/env python3
"""
Script de inicialização simplificado do banco de dados para Docker
"""
import os
import sys
import time
import subprocess

def wait_for_database():
    """Aguarda o banco de dados estar disponível usando pg8000"""
    print("🔄 Aguardando banco de dados estar disponível...")
    
    # Configurações do banco
    DB_USER = os.environ.get('DB_USER', 'postgres')
    DB_PASS = os.environ.get('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
    DB_NAME = os.environ.get('DB_NAME', 'postgres')
    DB_HOST = os.environ.get('DB_HOST', '31.97.250.120')
    DB_PORT = os.environ.get('DB_PORT', '3356')
    
    print(f"🔗 Conectando ao banco: {DB_HOST}:{DB_PORT}/{DB_NAME}")
    
    max_attempts = 30
    attempt = 0
    
    while attempt < max_attempts:
        try:
            import pg8000
            
            # Tentar conectar diretamente
            conn = pg8000.connect(
                host=DB_HOST,
                port=int(DB_PORT),
                user=DB_USER,
                password=DB_PASS,
                database=DB_NAME,
                timeout=5
            )
            conn.close()
            print("✅ Banco de dados está disponível!")
            return True
            
        except Exception as e:
            print(f"⏳ Tentativa {attempt + 1}/{max_attempts} - Erro: {str(e)[:50]}...")
        
        attempt += 1
        time.sleep(2)
    
    print("❌ Timeout: Banco de dados não ficou disponível")
    return False

def run_migrations():
    """Executa migrations do Flask-Migrate"""
    print("📦 Executando migrations...")
    
    try:
        env = os.environ.copy()
        env.setdefault('FLASK_APP', 'app.py')

        # Executar flask db upgrade
        result = subprocess.run([
            sys.executable, '-m', 'flask', 'db', 'upgrade'
        ], capture_output=True, text=True, check=True, env=env)
        
        print("✅ Migrations executadas com sucesso!")
        if result.stdout.strip():
            print(f"Output: {result.stdout.strip()}")
        return True
        
    except subprocess.CalledProcessError as e:
        print(f"❌ Erro ao executar migrations: {e}")
        if e.stdout:
            print(f"STDOUT: {e.stdout}")
        if e.stderr:
            print(f"STDERR: {e.stderr}")
        return False

def run_seed_data():
    """Executa seed data"""
    print("🌱 Executando seed data...")
    
    try:
        # Adicionar diretório src ao path
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))
        
        from src.database.seed_data import create_seed_data
        from src.main import app
        
        with app.app_context():
            create_seed_data()
        
        print("✅ Seed data executado com sucesso!")
        return True
        
    except Exception as e:
        print(f"❌ Erro ao executar seed data: {e}")
        import traceback
        traceback.print_exc()
        return False

def run_custom_db_migrations():
    """Executa scripts SQL manuais/customizados no banco de dados"""
    print("🛠️ Executando migrações SQL manuais...")
    try:
        from src.main import app, db
        from sqlalchemy import text
        with app.app_context():
            with db.engine.begin() as conn:
                try:
                    conn.execute(text("ALTER TYPE tipovagaenum ADD VALUE 'AMBAS'"))
                    print("✅ Added 'AMBAS' to tipovagaenum type in DB.")
                except Exception as e:
                    print(f"TipoVagaEnum update note: {e}")
        return True
    except Exception as e:
        print(f"❌ Erro ao rodar migrações SQL manuais: {e}")
        return False

def main():
    """Função principal de inicialização"""
    print("🚀 Iniciando inicialização do banco de dados...")
    
    # Aguardar banco estar disponível
    if not wait_for_database():
        print("❌ Falha na inicialização: banco não disponível")
        sys.exit(1)
    
    # Executar migrations
    if not run_migrations():
        print("⚠️ Migrations falharam, mas continuando...")
    
    # Executar migrations SQL manuais
    run_custom_db_migrations()
    
    # Executar seed data
    if not run_seed_data():
        print("⚠️ Seed data falhou, mas continuando...")
    
    print("🎉 Inicialização do banco concluída!")
    print("\n📋 Próximos passos:")
    print("   1. Inicie a aplicação Flask")
    print("   2. Acesse a documentação da API em /api/")
    print("   3. Use as credenciais criadas para fazer login")

if __name__ == "__main__":
    main()
