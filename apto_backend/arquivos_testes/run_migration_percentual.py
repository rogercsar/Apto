#!/usr/bin/env python3
"""
Script para executar a migração do enum PERCENTUAL
Execute: python run_migration_percentual.py
"""

import os
import sys
import subprocess

def run_sql_migration():
    """
    Executa a migração SQL para adicionar PERCENTUAL ao enum
    """
    
    # Configurações do banco (ajuste conforme necessário)
    DB_HOST = os.getenv('DB_HOST', '31.97.250.120')
    DB_PORT = os.getenv('DB_PORT', '3356')
    DB_NAME = os.getenv('DB_NAME', 'skillset_db')
    DB_USER = os.getenv('DB_USER', 'postgres')
    DB_PASSWORD = os.getenv('DB_PASSWORD', 'postgres')
    
    # Caminho para o arquivo SQL
    sql_file = os.path.join(os.path.dirname(__file__), 'migrations', 'add_percentual_enum.sql')
    
    if not os.path.exists(sql_file):
        print(f"❌ Arquivo SQL não encontrado: {sql_file}")
        return False
    
    try:
        print("🔄 Executando migração para adicionar PERCENTUAL ao enum...")
        
        # Comando psql
        cmd = [
            'psql',
            f'-h {DB_HOST}',
            f'-p {DB_PORT}',
            f'-U {DB_USER}',
            f'-d {DB_NAME}',
            f'-f {sql_file}'
        ]
        
        # Definir senha como variável de ambiente
        env = os.environ.copy()
        env['PGPASSWORD'] = DB_PASSWORD
        
        # Executar comando
        result = subprocess.run(
            ' '.join(cmd),
            shell=True,
            env=env,
            capture_output=True,
            text=True
        )
        
        if result.returncode == 0:
            print("✅ Migração executada com sucesso!")
            print("📋 Saída:")
            print(result.stdout)
            return True
        else:
            print("❌ Erro na migração:")
            print(result.stderr)
            return False
            
    except Exception as e:
        print(f"❌ Erro ao executar migração: {e}")
        return False

def verify_migration():
    """
    Verifica se a migração foi aplicada corretamente
    """
    DB_HOST = os.getenv('DB_HOST', '31.97.250.120')
    DB_PORT = os.getenv('DB_PORT', '3356')
    DB_NAME = os.getenv('DB_NAME', 'skillset_db')
    DB_USER = os.getenv('DB_USER', 'postgres')
    DB_PASSWORD = os.getenv('DB_PASSWORD', 'postgres')
    
    try:
        print("\n🔍 Verificando se PERCENTUAL foi adicionado ao enum...")
        
        # Query para verificar valores do enum
        query = """
        SELECT 
            enumlabel as "Valores do Enum",
            enumsortorder as "Ordem"
        FROM pg_enum 
        WHERE enumtypid = (
            SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum'
        )
        ORDER BY enumsortorder;
        """
        
        env = os.environ.copy()
        env['PGPASSWORD'] = DB_PASSWORD
        
        cmd = [
            'psql',
            f'-h {DB_HOST}',
            f'-p {DB_PORT}',
            f'-U {DB_USER}',
            f'-d {DB_NAME}',
            '-c',
            f'"{query}"'
        ]
        
        result = subprocess.run(
            ' '.join(cmd),
            shell=True,
            env=env,
            capture_output=True,
            text=True
        )
        
        if result.returncode == 0:
            print("📋 Valores atuais do enum tipoperguntaenum:")
            print(result.stdout)
            
            if 'PERCENTUAL' in result.stdout:
                print("✅ PERCENTUAL encontrado no enum!")
                return True
            else:
                print("❌ PERCENTUAL não encontrado no enum!")
                return False
        else:
            print(f"❌ Erro ao verificar enum: {result.stderr}")
            return False
            
    except Exception as e:
        print(f"❌ Erro ao verificar migração: {e}")
        return False

if __name__ == "__main__":
    print("🚀 Iniciando migração para adicionar PERCENTUAL ao enum tipoperguntaenum")
    print("=" * 70)
    
    # Verificar se psql está disponível
    try:
        subprocess.run(['psql', '--version'], capture_output=True, check=True)
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("❌ psql não encontrado. Instale o PostgreSQL client ou use Docker.")
        print("💡 Alternativa: Execute o arquivo SQL diretamente no banco:")
        print("   psql -h localhost -U postgres -d skillset_db -f migrations/add_percentual_enum.sql")
        sys.exit(1)
    
    # Executar migração
    success = run_sql_migration()
    
    if success:
        # Verificar se funcionou
        verify_migration()
        
        print("\n🎉 Migração concluída!")
        print("Agora você pode usar o tipo PERCENTUAL nos formulários.")
        print("\n💡 Para testar:")
        print("1. Reinicie o servidor backend")
        print("2. Tente criar/editar um formulário com perguntas do tipo PERCENTUAL")
    else:
        print("\n❌ Falha na migração. Verifique os logs acima.")
        print("\n💡 Alternativa manual:")
        print("1. Conecte ao banco PostgreSQL")
        print("2. Execute: ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';")
