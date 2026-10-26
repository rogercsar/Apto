import os
import pg8000

def add_columns():
    # Database configurations from docker-compose/env
    DB_USER = os.environ.get('DB_USER', 'postgres')
    DB_PASS = os.environ.get('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
    DB_NAME = os.environ.get('DB_NAME', 'postgres')
    DB_HOST = os.environ.get('DB_HOST', '31.97.250.120')
    DB_PORT = os.environ.get('DB_PORT', '3356')

    print(f"🔗 Conectando ao banco para adicionar colunas: {DB_HOST}:{DB_PORT}/{DB_NAME}")

    try:
        conn = pg8000.connect(
            host=DB_HOST,
            port=int(DB_PORT),
            user=DB_USER,
            password=DB_PASS,
            database=DB_NAME,
            timeout=10
        )
        cursor = conn.cursor()

        # Add column to etapas_fluxo_modelo
        print("🛠 Adicionando coluna 'sub_etapas' à tabela 'etapas_fluxo_modelo'...")
        try:
            cursor.execute("ALTER TABLE etapas_fluxo_modelo ADD COLUMN sub_etapas TEXT;")
            print("✅ Coluna adicionada à etapas_fluxo_modelo!")
        except Exception as e:
            if "already exists" in str(e).lower():
                print("ℹ️ Coluna já existe na etapas_fluxo_modelo.")
            else:
                print(f"❌ Erro ao adicionar coluna na etapas_fluxo_modelo: {e}")

        # Add column to etapas_processo
        print("🛠 Adicionando coluna 'sub_etapas' à tabela 'etapas_processo'...")
        try:
            cursor.execute("ALTER TABLE etapas_processo ADD COLUMN sub_etapas TEXT;")
            print("✅ Coluna adicionada à etapas_processo!")
        except Exception as e:
            if "already exists" in str(e).lower():
                print("ℹ️ Coluna já existe na etapas_processo.")
            else:
                print(f"❌ Erro ao adicionar coluna na etapas_processo: {e}")

        conn.commit()
        cursor.close()
        conn.close()
        print("🎉 Operação concluída!")

    except Exception as e:
        print(f"❌ Falha crítica ao conectar ou executar: {e}")

if __name__ == "__main__":
    add_columns()
