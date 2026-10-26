#!/usr/bin/env python
# -*- coding: utf-8 -*-

import sys
import os
import json

# Adiciona a pasta raiz do projeto ao sys.path
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.abspath(current_dir)
sys.path.insert(0, project_root)

from src.main import app

if __name__ == '__main__':
    with app.app_context():
        # Usar o cliente de teste do Flask
        with app.test_client() as client:
            print("Testando novo endpoint: GET /api/pacientes/13/metas-e-formularios...")
            
            response = client.get('/api/pacientes/13/metas-e-formularios')
            
            print(f"\nStatus Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.get_json()
                
                if data:
                    print(f"\n✅ Paciente: {data['paciente']['nome']}")
                    print(f"✅ Total de Metas: {len(data['metas'])}")
                    print(f"✅ Total de Formularios: {len(data['formularios'])}")
                    
                    if data['metas']:
                        print(f"\n📋 Primeira Meta: {data['metas'][0]['descricao']}")
                        print(f"   ID: {data['metas'][0]['id']}")
                    
                    if data['formularios']:
                        print(f"\n📋 Primeiro Formulário: {data['formularios'][0].get('nome', 'Sem nome')}")
                        print(f"   ID: {data['formularios'][0]['id']}")
                    
                    print("\n✅✅✅ Endpoint funcionando corretamente!")
                else:
                    print("Response é None!")
            else:
                print(f"Erro: {response.get_json()}")
