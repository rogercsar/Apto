#!/usr/bin/env python
# -*- coding: utf-8 -*-

import sys
import os

# Adiciona a pasta raiz do projeto ao sys.path
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.abspath(current_dir)
sys.path.insert(0, project_root)

from src.main import app
from src.models import db, ChecklistDiario

if __name__ == '__main__':
    with app.app_context():
        print("Testando paciente_id no ChecklistDiario.to_dict()...")
        
        # Buscar um checklist
        checklist = ChecklistDiario.query.filter_by(id=75).first()
        
        if checklist:
            data = checklist.to_dict()
            print(f"\nID: {data.get('id')}")
            print(f"Meta ID: {data.get('meta_id')}")
            print(f"Paciente ID: {data.get('paciente_id')}")
            print(f"Formulario ID: {data.get('formulario_id')}")
            print(f"Formulario Nome: {data.get('formulario_nome')}")
            
            if data.get('paciente_id'):
                print("\n✅ Paciente ID retornado com sucesso!")
            else:
                print("\n❌ Paciente ID nao encontrado!")
        else:
            print("Checklist nao encontrado!")
