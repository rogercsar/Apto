import os
import pg8000
from dotenv import load_dotenv

# Carrega variáveis do .env se existir
load_dotenv()

DB_USER = os.environ.get('DB_USER', 'postgres')
DB_PASS = os.environ.get('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
DB_NAME = os.environ.get('DB_NAME', 'postgres')
DB_HOST = os.environ.get('DB_HOST', '31.97.250.120')
DB_PORT = os.environ.get('DB_PORT', '3356')

print(f"🔗 Conectando ao banco: {DB_HOST}:{DB_PORT}/{DB_NAME}")

try:
    conn = pg8000.connect(
        host=DB_HOST,
        port=int(DB_PORT),
        user=DB_USER,
        password=DB_PASS,
        database=DB_NAME
    )
    cursor = conn.cursor()
    
    print("🚀 Adicionando colunas à tabela 'candidatos'...")
    
    # Adiciona cnh se não existir
    try:
        cursor.execute("ALTER TABLE candidatos ADD COLUMN IF NOT EXISTS cnh VARCHAR(50);")
        print("✅ Coluna 'cnh' adicionada ou já existente.")
    except Exception as e:
        print(f"⚠️ Erro ao adicionar 'cnh': {e}")
        conn.rollback()

    # Garante que teste_comportamental existe
    try:
        cursor.execute("ALTER TABLE candidatos ADD COLUMN IF NOT EXISTS teste_comportamental TEXT;")
        print("✅ Coluna 'teste_comportamental' adicionada ou já existente.")
    except Exception as e:
        print(f"⚠️ Erro ao adicionar 'teste_comportamental': {e}")
        conn.rollback()

    conn.commit()
    cursor.close()
    conn.close()
    print("🎯 Migração concluída!")
except Exception as e:
    print(f"❌ Erro de conexão: {e}")
