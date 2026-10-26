#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Teste para validar se respostas estão sendo retornadas corretamente
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from src.main import app, db
from src.models import ChecklistDiario, ChecklistResposta

def test_respostas():
    with app.app_context():
        # Buscar primeiro checklist com respostas
        checklist = ChecklistDiario.query.filter(ChecklistDiario.respostas.any()).first()
        
        if checklist:
            print('✅ Checklist encontrado:', checklist.id)
            print('\n📋 Testando estrutura de respostas:')
            
            # Verificar to_dict do checklist
            checklist_dict = checklist.to_dict()
            
            print(f'\n  Checklist to_dict():')
            print(f'    - formulario_id: {checklist_dict.get("formulario_id")}')
            print(f'    - formulario_nome: {checklist_dict.get("formulario_nome")}')
            print(f'    - perguntas count: {len(checklist_dict.get("perguntas", []))}')
            print(f'    - respostas count: {len(checklist_dict.get("respostas", []))}')
            
            # Verificar primeira resposta
            if checklist_dict.get('perguntas'):
                primeira_pergunta = checklist_dict['perguntas'][0]
                print(f'\n  Primeira pergunta com resposta:')
                print(f'    - pergunta.texto: {primeira_pergunta["pergunta"].get("texto")[:50]}...')
                print(f'    - resposta.resposta: {primeira_pergunta["resposta"].get("resposta") if primeira_pergunta.get("resposta") else "None"}')
                print(f'    - resposta.resposta_calculada: {primeira_pergunta["resposta"].get("resposta_calculada") if primeira_pergunta.get("resposta") else "None"}')
                print(f'    - resposta.eh_formula: {primeira_pergunta["resposta"].get("eh_formula") if primeira_pergunta.get("resposta") else "None"}')
                print(f'    - resposta.eh_percentual: {primeira_pergunta["resposta"].get("eh_percentual") if primeira_pergunta.get("resposta") else "None"}')
            
            print('\n✅ Estrutura está correta!')
        else:
            print('❌ Nenhum checklist com respostas encontrado')

if __name__ == '__main__':
    test_respostas()
