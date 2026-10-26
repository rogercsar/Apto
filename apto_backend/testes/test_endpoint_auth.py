#!/usr/bin/env python3
"""
Teste simples - verificar se o no_cache_decorator preserva dados
"""
from app import app
from flask import jsonify

def test_endpoint():
    @app.route('/test-decorator', methods=['GET'])
    def test_route():
        return jsonify({
            'empresas': [
                {'id': 1, 'nome': 'SkillSet Consultoria', 'cnpj': '00.000.000/0000-00'}
            ],
            'total': 1
        }), 200

with app.app_context():
    # Registrar a rota de teste
    test_endpoint()
    
    # Testar com test_client
    with app.test_client() as client:
        print("[TEST] Chamando /test-decorator...")
        response = client.get('/test-decorator')
        
        data_bytes = response.get_data()
        data_text = response.get_data(as_text=True)
        
        print(f"Status: {response.status_code}")
        print(f"Bytes: {len(data_bytes)}")
        print(f"Data: {data_text}")
        
        if len(data_text) > 0:
            try:
                data = response.get_json()
                print(f"\n✓ Sucesso! Dados retornados:")
                print(f"  {data}")
            except Exception as e:
                print(f"\n✗ Erro parsing: {e}")
        else:
            print("\n✗ PROBLEMA: Response vazia!")
