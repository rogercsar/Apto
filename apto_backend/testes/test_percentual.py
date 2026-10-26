#!/usr/bin/env python
"""
Script de teste para validar o cálculo de PERCENTUAL no VB-MAPP
"""

import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from src import create_app
from src.models import db, ChecklistDiario, ChecklistResposta, Pergunta, MetaTerapeutica
from datetime import date
import json

def main():
    app = create_app()
    
    with app.app_context():
        print("=" * 80)
        print("TESTE DE CÁLCULO PERCENTUAL - VB-MAPP")
        print("=" * 80)
        
        # 1. Buscar um ChecklistDiario do VB-MAPP (formulario_id = 33)
        checklist = ChecklistDiario.query.filter_by(formulario_id=33).first()
        
        if not checklist:
            print("❌ Nenhum ChecklistDiario encontrado para o VB-MAPP")
            return
        
        print(f"\n✅ ChecklistDiario encontrado: ID={checklist.id}, Data={checklist.data}")
        
        # 2. Buscar as respostas
        respostas = ChecklistResposta.query.filter_by(checklist_id=checklist.id).all()
        print(f"\n✅ Respostas carregadas: {len(respostas)}")
        
        # 3. Separar respostas PERCENTUAL
        respostas_percentual = [r for r in respostas if r.pergunta and r.pergunta.tipo.value == 'PERCENTUAL']
        respostas_normais = [r for r in respostas if r.pergunta and r.pergunta.tipo.value != 'PERCENTUAL']
        
        print(f"\n📊 Distribuição:")
        print(f"   - Respostas PERCENTUAL: {len(respostas_percentual)}")
        print(f"   - Respostas normais: {len(respostas_normais)}")
        
        # 4. Verificar quais PERCENTUAL tem valor calculado
        print(f"\n{'='*80}")
        print("VERIFICAÇÃO DE PERCENTUAIS:")
        print(f"{'='*80}")
        
        percentuais_vazios = 0
        percentuais_preenchidos = 0
        
        for resp in respostas_percentual:
            status = "✅ COM VALOR" if resp.resposta_calculada else "❌ SEM VALOR"
            valor = resp.resposta_calculada or "NULL"
            print(f"{status} | Sigla: {resp.pergunta.sigla:15s} | Valor: {valor:10s} | Fórmula: {resp.pergunta.formula}")
            
            if resp.resposta_calculada:
                percentuais_preenchidos += 1
            else:
                percentuais_vazios += 1
        
        print(f"\n{'='*80}")
        print(f"RESUMO: {percentuais_preenchidos} preenchidos, {percentuais_vazios} vazios")
        print(f"{'='*80}\n")
        
        # 5. Mostrar algumas respostas normais para contexto
        print("AMOSTRA DE RESPOSTAS NORMAIS:")
        for resp in respostas_normais[:5]:
            print(f"  - {resp.pergunta.sigla}: {resp.resposta}")

if __name__ == '__main__':
    main()
