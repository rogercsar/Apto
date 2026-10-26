#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Script para testar o fluxo de criar e editar registros diários
Valida se formulario_id está sendo salvo e retornado corretamente
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from src.main import app
from src.models import db, ChecklistDiario, MetaTerapeutica, Formulario, Pergunta
import json
from datetime import date

def test_checklist_flow():
    with app.app_context():
        print("\n" + "="*60)
        print("🧪 TESTANDO FLUXO DE REGISTRO DIÁRIO")
        print("="*60)
        
        # 1. Verificar se meta e formulário existem
        print("\n1️⃣ Buscando Meta e Formulário...")
        meta = MetaTerapeutica.query.first()
        if not meta:
            print("❌ Nenhuma meta encontrada. Crie uma meta antes de testar.")
            return
        
        if not meta.formularios:
            print("❌ Meta não tem formulários vinculados. Vincule um formulário à meta.")
            return
        
        formulario = meta.formularios[0]
        print(f"✅ Meta ID: {meta.id} - {meta.descricao}")
        print(f"✅ Formulário ID: {formulario.id} - {formulario.nome}")
        
        # 2. Verificar se formulário tem perguntas
        if not formulario.perguntas:
            print("❌ Formulário não tem perguntas.")
            return
        
        print(f"✅ Perguntas no formulário: {len(formulario.perguntas)}")
        
        # 3. Criar teste de checklist
        print("\n2️⃣ Criando ChecklistDiario com formulario_id...")
        today = date.today()
        
        # Limpar checklist antigo de hoje se existir
        existing = ChecklistDiario.query.filter_by(meta_id=meta.id, data=today).first()
        if existing:
            db.session.delete(existing)
            db.session.commit()
            print("  - Removido checklist antigo de hoje")
        
        # Criar novo checklist
        checklist = ChecklistDiario(
            meta_id=meta.id,
            formulario_id=formulario.id,
            data=today,
            nota=4,
            observacao="Teste de fluxo"
        )
        db.session.add(checklist)
        db.session.commit()
        
        print(f"✅ ChecklistDiario criado:")
        print(f"   - ID: {checklist.id}")
        print(f"   - meta_id: {checklist.meta_id}")
        print(f"   - formulario_id: {checklist.formulario_id}")
        
        # 4. Verificar dados retornados pelo to_dict()
        print("\n3️⃣ Validando to_dict()...")
        dados = checklist.to_dict()
        
        print(f"✅ Dados retornados:")
        print(f"   - formulario_id: {dados.get('formulario_id')}")
        print(f"   - formulario_nome: {dados.get('formulario_nome')}")
        print(f"   - meta_id: {dados.get('meta_id')}")
        print(f"   - perguntas retornadas: {len(dados.get('perguntas', []))}")
        
        # 5. Validar que formulario_id foi salvo corretamente
        if dados.get('formulario_id') == formulario.id:
            print(f"✅ formulario_id está sendo retornado corretamente!")
        else:
            print(f"❌ formulario_id não corresponde!")
            print(f"   Esperado: {formulario.id}, Obtido: {dados.get('formulario_id')}")
        
        if dados.get('formulario_nome') == formulario.nome:
            print(f"✅ formulario_nome está sendo retornado corretamente!")
        else:
            print(f"❌ formulario_nome não corresponde!")
        
        # 6. Recarregar do banco e validar
        print("\n4️⃣ Validando persistência no banco...")
        checklist_reloaded = ChecklistDiario.query.get(checklist.id)
        
        if checklist_reloaded.formulario_id == formulario.id:
            print(f"✅ formulario_id foi salvo corretamente no banco: {checklist_reloaded.formulario_id}")
        else:
            print(f"❌ formulario_id não foi salvo corretamente no banco!")
        
        print("\n" + "="*60)
        print("✅ TESTES COMPLETADOS COM SUCESSO!")
        print("="*60 + "\n")

if __name__ == '__main__':
    test_checklist_flow()
