import os
import sys

# Adicionar diretório backend ao path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import app
from src.models import db, Empresa, Tag, Vaga
from src.services.access_control_service import access_control_service

def verify_tag_sharing():
    with app.app_context():
        print("--- VERIFICAÇÃO DE COMPARTILHAMENTO DE TAGS ---")
        
        # 1. Obter todas as empresas
        empresas = Empresa.query.all()
        print(f"Total de empresas: {len(empresas)}")
        for emp in empresas:
            grupo = access_control_service.obter_empresas_do_grupo(emp.id)
            print(f"Empresa: {emp.nome} (ID={emp.id}, Pai={emp.empresa_pai_id}, Tipo={emp.tipo.value}) -> Grupo: {grupo}")

        # 2. Testar obter_empresas_do_grupo
        # Se houver pelo menos uma filial/unidade, testar a resolução
        filial = Empresa.query.filter(Empresa.empresa_pai_id != None).first()
        if filial:
            grupo_filial = access_control_service.obter_empresas_do_grupo(filial.id)
            print(f"\n✓ Teste obter_empresas_do_grupo para a filial '{filial.nome}' (ID={filial.id}): {grupo_filial}")
            if filial.empresa_pai_id in grupo_filial:
                print("  ✓ Sucesso: A Matriz está incluída no grupo da filial!")
            else:
                print("  ✗ Erro: A Matriz não está no grupo da filial.")
        else:
            print("\n⚠️ Nenhuma filial encontrada no BD para testar a hierarquia.")

if __name__ == '__main__':
    verify_tag_sharing()
