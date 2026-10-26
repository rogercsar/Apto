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
from src.models import db

if __name__ == '__main__':
    with app.app_context():
        # Usar o cliente de teste do Flask
        with app.test_client() as client:
            print("Testando novo endpoint: GET /pacientes/13/metas-e-formularios...")
            
            response = client.get('/pacientes/13/metas-e-formularios')
            
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.get_json()
                print(f"\nData type: {type(data)}")
                print(f"Data: {data}")
                
                if data is None:
                    print("Response data is None!")
                    print(f"Raw response: {response.data}")
                else:
                    print(f"\nPaciente: {data['paciente']['nome']}")
                    print(f"Total de Metas: {len(data['metas'])}")
                    print(f"Total de Formularios: {len(data['formularios'])}")
                    
                    if data['metas']:
                        print(f"\nPrimeira Meta: {data['metas'][0]['descricao']}")
                    
                    if data['formularios']:
                        print(f"Primeiro Formulario: {data['formularios'][0].get('nome', 'Sem nome')}")
                    
                    print("\n✅ Endpoint funcionando corretamente!")
            else:
                print(f"Erro: {response.get_json()}")
