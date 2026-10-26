#!/usr/bin/env python3
"""
Script para iniciar o ambiente de desenvolvimento local (ajustado para pg8000)
"""
import os
import sys
import subprocess
import time


def check_requirements():
    """Verifica se os requirements estão instalados"""
    print("🔍 Verificando dependências...")

    try:
        import flask
        import flask_sqlalchemy
        import pg8000
        print("✅ Dependências Python OK")
        return True
    except ImportError as e:
        print(f"❌ Dependência faltando: {e}")
        print("💡 Instalando dependências automaticamente...")
        try:
            subprocess.run(
                [sys.executable, "-m", "pip", "install", "-r", "requirements.txt"],
                check=True,
            )
            print("✅ Dependências instaladas com sucesso")
            return True
        except subprocess.CalledProcessError:
            print("❌ Falha ao instalar dependências.")
            return False


def check_postgres():
    """Verifica se o PostgreSQL está rodando"""
    print("🔍 Verificando PostgreSQL...")

    try:
        import pg8000

        conn = pg8000.connect(
            user="postgres",
            password="sr3dxtwn56ZwJotkE7xu",
            host="31.97.250.120",
            port=3356,
            database="postgres",
        )
        conn.close()
        print("✅ PostgreSQL OK")
        return True
    except Exception as e:
        print(f"❌ PostgreSQL não disponível: {e}")
        print("💡 Execute: docker-compose up db (ou verifique se o serviço está ativo)")
        return False


def setup_environment():
    """Configura variáveis de ambiente"""
    print("⚙️ Configurando ambiente...")

    env_vars = {
        "DB_USER": "postgres",
        "DB_PASS": "sr3dxtwn56ZwJotkE7xu",
        "DB_NAME": "postgres",
        "DB_HOST": "31.97.250.120",
        "SECRET_KEY": "dev_secret_key_123",
    }

    for key, value in env_vars.items():
        os.environ[key] = value
        print(f"   {key}={value}")

    print("✅ Ambiente configurado")


def run_migrations():
    """Executa migrations"""
    print("📦 Executando migrations...")
    
    try:
        # Use o Python do virtualenv para chamar o módulo alembic
        result = subprocess.run([
            sys.executable, "-m", "alembic", "upgrade", "head"
        ], capture_output=True, text=True, check=True)
        
        print(result.stdout)  # Para ver a saída do alembic
        print("✅ Migrations OK")
        return True
        
    except subprocess.CalledProcessError as e:
        print(f"❌ Erro nas migrations:\n{e.stdout}\n{e.stderr}")
        return False


def run_seed_data():
    """Executa seed data"""
    print("🌱 Executando seed data...")

    try:
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), "src"))

        from src.database.seed_data import create_seed_data
        from src.main import app

        with app.app_context():
            create_seed_data()

        print("✅ Seed data OK")
        return True

    except Exception as e:
        print(f"❌ Erro no seed data: {e}")
        return False


def start_app():
    """Inicia a aplicação Flask"""
    print("🚀 Iniciando aplicação Flask...")

    try:
        subprocess.run([sys.executable, "src/main.py"])
    except KeyboardInterrupt:
        print("\n👋 Aplicação encerrada pelo usuário")


def main():
    """Função principal"""
    print("🎯 Iniciando ambiente de desenvolvimento...")

    # Verificar dependências
    if not check_requirements():
        return

    # Verificar PostgreSQL
    if not check_postgres():
        return

    # Configurar ambiente
    setup_environment()

    # Executar migrations
    if not run_migrations():
        print("⚠️ Migrations falharam, mas continuando...")

    # Executar seed data
    if not run_seed_data():
        print("⚠️ Seed data falhou, mas continuando...")

    # Iniciar aplicação
    start_app()


if __name__ == "__main__":
    main()
