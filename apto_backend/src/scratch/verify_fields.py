import os
import pg8000
from dotenv import load_dotenv

load_dotenv()

DB_USER = os.environ.get('DB_USER', 'postgres')
DB_PASS = os.environ.get('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
DB_NAME = os.environ.get('DB_NAME', 'postgres')
DB_HOST = os.environ.get('DB_HOST', '31.97.250.120')
DB_PORT = os.environ.get('DB_PORT', '3356')

try:
    conn = pg8000.connect(host=DB_HOST, port=int(DB_PORT), user=DB_USER, password=DB_PASS, database=DB_NAME)
    cursor = conn.cursor()
    
    fields = [
        ("cnh", "VARCHAR(50)"),
        ("disponibilidade_inicio", "VARCHAR(100)"),
        ("modalidade_trabalho", "VARCHAR(50)"),
        ("tipo_contratacao", "VARCHAR(50)"),
        ("teste_comportamental", "TEXT")
    ]
    
    for field, type in fields:
        try:
            cursor.execute(f"ALTER TABLE candidatos ADD COLUMN IF NOT EXISTS {field} {type};")
            print(f"✅ Campo '{field}' verificado.")
        except Exception as e:
            print(f"⚠️ Erro no campo '{field}': {e}")
            conn.rollback()

    conn.commit()
    cursor.close()
    conn.close()
    print("🎯 Todos os campos profissionais verificados!")
except Exception as e:
    print(f"❌ Erro: {e}")
