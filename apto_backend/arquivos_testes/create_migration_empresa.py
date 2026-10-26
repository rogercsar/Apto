"""
Script para criar migração Alembic para adicionar empresa_id a todas as tabelas.
Cria uma empresa padrão e associa todos os dados existentes a ela.
"""

import os
import sys
from datetime import datetime

# Adicionar o diretório src ao path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

from database import db
from models import (
    Empresa, Usuario, Paciente, Profissional, PlanoTerapeutico, 
    MetaTerapeutica, Agenda, ChecklistDiario
)
from main import app

def criar_empresa_padrao():
    """Cria a empresa padrão para migração de dados existentes"""
    with app.app_context():
        # Verificar se já existe
        empresa_existente = Empresa.query.filter_by(nome='Clínica Padrão').first()
        if empresa_existente:
            print(f"✓ Empresa padrão já existe (ID: {empresa_existente.id})")
            return empresa_existente.id
        
        # Criar nova empresa
        empresa = Empresa(
            nome='Clínica Padrão',
            cnpj='00.000.000/0000-00',
            email='contato@clinica-padrao.com.br',
            telefone='(11) 3000-0000',
            endereco='Rua Padrão, 000',
            cidade='São Paulo',
            estado='SP',
            cep='00000-000',
            responsavel='Administrador',
            status='ATIVA',
            plano='PROFISSIONAL'
        )
        
        db.session.add(empresa)
        db.session.commit()
        print(f"✓ Empresa padrão criada (ID: {empresa.id})")
        return empresa.id

def associar_dados_existentes(empresa_id):
    """Associa todos os dados existentes à empresa padrão"""
    with app.app_context():
        empresa = Empresa.query.get(empresa_id)
        if not empresa:
            print(f"✗ Empresa com ID {empresa_id} não encontrada")
            return False
        
        # Contar registros antes
        usuarios_sem_empresa = Usuario.query.filter_by(empresa_id=None).count()
        pacientes_sem_empresa = Paciente.query.filter_by(empresa_id=None).count()
        profissionais_sem_empresa = Profissional.query.filter_by(empresa_id=None).count()
        planos_sem_empresa = PlanoTerapeutico.query.filter_by(empresa_id=None).count()
        metas_sem_empresa = MetaTerapeutica.query.filter_by(empresa_id=None).count()
        agendas_sem_empresa = Agenda.query.filter_by(empresa_id=None).count()
        checklists_sem_empresa = ChecklistDiario.query.filter_by(empresa_id=None).count()
        
        # Associar Usuários
        if usuarios_sem_empresa > 0:
            Usuario.query.filter_by(empresa_id=None).update({'empresa_id': empresa_id})
            print(f"✓ {usuarios_sem_empresa} usuários associados à empresa")
        
        # Associar Pacientes
        if pacientes_sem_empresa > 0:
            Paciente.query.filter_by(empresa_id=None).update({'empresa_id': empresa_id})
            print(f"✓ {pacientes_sem_empresa} pacientes associados à empresa")
        
        # Associar Profissionais
        if profissionais_sem_empresa > 0:
            Profissional.query.filter_by(empresa_id=None).update({'empresa_id': empresa_id})
            print(f"✓ {profissionais_sem_empresa} profissionais associados à empresa")
        
        # Associar Planos Terapêuticos
        if planos_sem_empresa > 0:
            PlanoTerapeutico.query.filter_by(empresa_id=None).update({'empresa_id': empresa_id})
            print(f"✓ {planos_sem_empresa} planos terapêuticos associados à empresa")
        
        # Associar Metas Terapêuticas
        if metas_sem_empresa > 0:
            MetaTerapeutica.query.filter_by(empresa_id=None).update({'empresa_id': empresa_id})
            print(f"✓ {metas_sem_empresa} metas terapêuticas associadas à empresa")
        
        # Associar Agendamentos
        if agendas_sem_empresa > 0:
            Agenda.query.filter_by(empresa_id=None).update({'empresa_id': empresa_id})
            print(f"✓ {agendas_sem_empresa} agendamentos associados à empresa")
        
        # Associar Checklists Diários
        if checklists_sem_empresa > 0:
            ChecklistDiario.query.filter_by(empresa_id=None).update({'empresa_id': empresa_id})
            print(f"✓ {checklists_sem_empresa} checklists diários associados à empresa")
        
        db.session.commit()
        return True

def main():
    print("\n" + "="*60)
    print("Migração Multi-Tenancy - Associar Dados a Empresa Padrão")
    print("="*60 + "\n")
    
    try:
        # Criar empresa padrão
        empresa_id = criar_empresa_padrao()
        
        # Associar dados existentes
        sucesso = associar_dados_existentes(empresa_id)
        
        if sucesso:
            print("\n✓ Migração concluída com sucesso!")
            print(f"  Todos os dados foram associados à empresa ID: {empresa_id}")
            return 0
        else:
            print("\n✗ Erro ao associar dados")
            return 1
            
    except Exception as e:
        print(f"\n✗ Erro durante a migração: {e}")
        import traceback
        traceback.print_exc()
        return 1

if __name__ == '__main__':
    sys.exit(main())
