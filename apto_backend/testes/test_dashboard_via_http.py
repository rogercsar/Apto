import jwt
import requests
import psycopg2
from dotenv import load_dotenv
import os
import json

# Carregar variáveis de ambiente do .env
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

db_user = os.environ.get('DB_USER', 'postgres')
db_pass = os.environ.get('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
db_host = os.environ.get('DB_HOST', '31.97.250.120')
db_port = os.environ.get('DB_PORT', '3356')
db_name = os.environ.get('DB_NAME', 'postgres')
jwt_secret = os.environ.get('JWT_SECRET', '2QZbGRhLSEeq4bAA51DEf7MB3mv970gH6PRcE1hwxic')

def run():
    # 1. Conectar ao banco usando psycopg2
    print(f"Connecting to database {db_name} on {db_host}...")
    conn = psycopg2.connect(
        dbname=db_name,
        user=db_user,
        password=db_pass,
        host=db_host,
        port=db_port
    )
    cur = conn.cursor()
    
    # Obter primeiro usuário admin ou analista
    cur.execute("SELECT id, nome, empresa_id, tipo_usuario FROM usuarios WHERE ativo = true LIMIT 1;")
    user = cur.fetchone()
    if not user:
        print("No user found.")
        return
    
    user_id, user_nome, empresa_id, tipo_usuario = user
    print(f"User: {user_nome} (id={user_id}, empresa_id={empresa_id}, tipo={tipo_usuario})")
    
    # 2. Gerar Token JWT
    # Flask-JWT-Extended espera 'sub' (identity)
    # Vamos verificar o que o auth_utils.py usa.
    # Linha 32 em auth_utils/obter_usuario_do_token geralmente lê do JWT
    token = jwt.encode({'sub': str(user_id)}, jwt_secret, algorithm='HS256')
    
    # 3. Chamar API local
    url = "http://localhost:5000/api/ats/dashboard"
    headers = {
        "Authorization": f"Bearer {token}"
    }
    
    print(f"Sending GET request to {url}...")
    try:
        r = requests.get(url, headers=headers)
        print(f"Status Code: {r.status_code}")
        if r.status_code == 200:
            data = r.json()
            print("\nEvolucao Mensal:")
            print(json.dumps(data.get('evolucao_mensal'), indent=2, ensure_ascii=False))
        else:
            print(f"Error response: {r.text}")
    except Exception as e:
        print(f"Connection failed: {e}")

if __name__ == '__main__':
    run()
