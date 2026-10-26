import os
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

load_dotenv()

db_user = os.getenv('DB_USER')
db_pass = os.getenv('DB_PASS')
db_host = os.getenv('DB_HOST')
db_port = os.getenv('DB_PORT', '5432')
db_name = os.getenv('DB_NAME')

# Try to use DATABASE_URL if available
db_url = os.getenv('DATABASE_URL')
if not db_url:
    # Use pg8000 as configured in the app
    db_url = f"postgresql+pg8000://{db_user}:{db_pass}@{db_host}:{db_port}/{db_name}"

print(f"Connecting to {db_host}:{db_port}/{db_name}...")
engine = create_engine(db_url)

sql = """
ALTER TABLE etapas_fluxo_modelo ADD COLUMN IF NOT EXISTS duracao_estimada INTEGER;
ALTER TABLE etapas_processo ADD COLUMN IF NOT EXISTS duracao_estimada INTEGER;
"""

with engine.connect() as conn:
    print("Executing migration...")
    conn.execute(text(sql))
    conn.commit()
    print("Column 'duracao_estimada' added successfully!")
