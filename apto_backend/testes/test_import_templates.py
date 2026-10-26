# -*- coding: utf-8 -*-
"""
Script de teste para importacao de templates
Execute: python3 test_import_templates.py
"""

from src.main import app
from src.utils.importar_templates import importar_templates_empresa

def testar_importacao():
    with app.app_context():
        print("\n" + "="*60)
        print("TESTE DE IMPORTACAO DE TEMPLATES")
        print("="*60 + "\n")
        
        # Testar com empresa_id 1
        print("Executando importacao para empresa_id=6...")
        resultado = importar_templates_empresa(6)
        
        print("\n" + "="*60)
        print("RESULTADO")
        print("="*60)
        print(f"Sucesso: {resultado.get('sucesso')}")
        print(f"Total importados: {resultado.get('total_importados')}")
        print(f"Total erros: {resultado.get('total_erros', 0)}")
        
        if resultado.get('templates_importados'):
            print("\nTemplates importados:")
            for t in resultado['templates_importados']:
                print(f"  - {t['formulario']}")
                print(f"    Arquivo: {t['arquivo']}")
                print(f"    Perguntas: {t['perguntas']}")
        
        if resultado.get('erros'):
            print("\nErros encontrados:")
            for e in resultado['erros']:
                print(f"  - {e['arquivo']}")
                print(f"    Erro: {e['erro']}")
        
        print("\n" + "="*60 + "\n")

if __name__ == '__main__':
    testar_importacao()
