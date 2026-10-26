#!/usr/bin/env python3
"""
Teste rápido - simular uma requisição ao endpoint
"""
import requests
import sys

# Primeiro, fazer login
print("[1] Fazendo login...")
login_response = requests.post(
    'http://localhost:5000/api/auth/login',
    json={
        'email': 'admin@skillset.com',  # Ajuste conforme seu usuário
        'senha': 'admin123'  # Ajuste conforme sua senha
    }
)

print(f"Login status: {login_response.status_code}")
if login_response.status_code != 200:
    print(f"Erro no login: {login_response.text}")
    sys.exit(1)

login_data = login_response.json()
token = login_data.get('token')
print(f"Token obtido: {token[:20]}...")

# Agora testar o endpoint de empresas
print("\n[2] Chamando /api/usuario/acessos/empresas...")
empresas_response = requests.get(
    'http://localhost:5000/api/usuario/acessos/empresas',
    headers={
        'Authorization': f'Bearer {token}'
    }
)

print(f"Status: {empresas_response.status_code}")
print(f"Headers: {dict(empresas_response.headers)}")
print(f"Response text: {empresas_response.text}")
print(f"Response length: {len(empresas_response.text)}")

if empresas_response.status_code == 200:
    try:
        data = empresas_response.json()
        print(f"JSON parsed: {data}")
    except Exception as e:
        print(f"Erro ao fazer JSON parse: {e}")
