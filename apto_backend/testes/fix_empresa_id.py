"""
Script para corrigir empresa_id em registros existentes
Execute: python fix_empresa_id.py
"""
import os
import sys
from datetime import datetime

# Adicionar o diretório raiz ao path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from src.models import db, Empresa, Usuario, Paciente, Profissional, PlanoTerapeutico, MetaTerapeutica, ChecklistDiario
from src.main import app

def fix_empresa_id():
    with app.app_context():
        print("🔧 Iniciando correção de empresa_id...")
        print("-" * 60)
        
        # 1. Verificar se existe alguma empresa
        empresas = Empresa.query.all()
        
        if not empresas:
            print("❌ Nenhuma empresa encontrada!")
            print("📝 Criando empresa padrão...")
            
            empresa_padrao = Empresa(
                nome='Empresa Padrão',
                email='admin@empresa.com',
                status='ATIVA',
                plano='BASICO',
                cnpj='',
                telefone='',
                cidade='',
                estado='',
                created_at=datetime.now()
            )
            db.session.add(empresa_padrao)
            db.session.commit()
            print(f"✅ Empresa padrão criada com ID: {empresa_padrao.id}")
            empresa_id_padrao = empresa_padrao.id
        else:
            empresa_id_padrao = empresas[0].id
            print(f"✅ Usando empresa existente: {empresas[0].nome} (ID: {empresa_id_padrao})")
        
        print("-" * 60)
        
        # 2. Atualizar usuários sem empresa_id
        usuarios_sem_empresa = Usuario.query.filter_by(empresa_id=None).all()
        if usuarios_sem_empresa:
            print(f"👤 Atualizando {len(usuarios_sem_empresa)} usuários sem empresa_id...")
            for usuario in usuarios_sem_empresa:
                usuario.empresa_id = empresa_id_padrao
                print(f"   - {usuario.nome} ({usuario.email})")
            db.session.commit()
            print(f"✅ {len(usuarios_sem_empresa)} usuários atualizados")
        else:
            print("✅ Todos os usuários já possuem empresa_id")
        
        # 3. Atualizar pacientes sem empresa_id
        pacientes_sem_empresa = Paciente.query.filter_by(empresa_id=None).all()
        if pacientes_sem_empresa:
            print(f"🧒 Atualizando {len(pacientes_sem_empresa)} pacientes sem empresa_id...")
            for paciente in pacientes_sem_empresa:
                paciente.empresa_id = empresa_id_padrao
                print(f"   - {paciente.nome}")
            db.session.commit()
            print(f"✅ {len(pacientes_sem_empresa)} pacientes atualizados")
        else:
            print("✅ Todos os pacientes já possuem empresa_id")
        
        # 4. Atualizar profissionais sem empresa_id
        profissionais_sem_empresa = Profissional.query.filter_by(empresa_id=None).all()
        if profissionais_sem_empresa:
            print(f"👨‍⚕️ Atualizando {len(profissionais_sem_empresa)} profissionais sem empresa_id...")
            for profissional in profissionais_sem_empresa:
                profissional.empresa_id = empresa_id_padrao
                print(f"   - {profissional.nome}")
            db.session.commit()
            print(f"✅ {len(profissionais_sem_empresa)} profissionais atualizados")
        else:
            print("✅ Todos os profissionais já possuem empresa_id")
        
        # 5. Atualizar planos terapêuticos sem empresa_id
        planos_sem_empresa = PlanoTerapeutico.query.filter_by(empresa_id=None).all()
        if planos_sem_empresa:
            print(f"📋 Atualizando {len(planos_sem_empresa)} planos terapêuticos sem empresa_id...")
            for plano in planos_sem_empresa:
                plano.empresa_id = empresa_id_padrao
            db.session.commit()
            print(f"✅ {len(planos_sem_empresa)} planos terapêuticos atualizados")
        else:
            print("✅ Todos os planos terapêuticos já possuem empresa_id")
        
        # 6. Atualizar metas terapêuticas sem empresa_id
        metas_sem_empresa = MetaTerapeutica.query.filter_by(empresa_id=None).all()
        if metas_sem_empresa:
            print(f"🎯 Atualizando {len(metas_sem_empresa)} metas terapêuticas sem empresa_id...")
            for meta in metas_sem_empresa:
                meta.empresa_id = empresa_id_padrao
            db.session.commit()
            print(f"✅ {len(metas_sem_empresa)} metas terapêuticas atualizadas")
        else:
            print("✅ Todas as metas terapêuticas já possuem empresa_id")
        
        # 7. Atualizar checklists diários sem empresa_id
        checklists_sem_empresa = ChecklistDiario.query.filter_by(empresa_id=None).all()
        if checklists_sem_empresa:
            print(f"✅ Atualizando {len(checklists_sem_empresa)} checklists diários sem empresa_id...")
            for checklist in checklists_sem_empresa:
                checklist.empresa_id = empresa_id_padrao
            db.session.commit()
            print(f"✅ {len(checklists_sem_empresa)} checklists diários atualizados")
        else:
            print("✅ Todos os checklists diários já possuem empresa_id")
        
        print("-" * 60)
        print("🎉 Correção concluída com sucesso!")
        print("-" * 60)
        
        # Resumo final
        print("\n📊 RESUMO FINAL:")
        print(f"   Empresas: {Empresa.query.count()}")
        print(f"   Usuários: {Usuario.query.count()} (com empresa: {Usuario.query.filter(Usuario.empresa_id.isnot(None)).count()})")
        print(f"   Pacientes: {Paciente.query.count()} (com empresa: {Paciente.query.filter(Paciente.empresa_id.isnot(None)).count()})")
        print(f"   Profissionais: {Profissional.query.count()} (com empresa: {Profissional.query.filter(Profissional.empresa_id.isnot(None)).count()})")
        print(f"   Planos: {PlanoTerapeutico.query.count()} (com empresa: {PlanoTerapeutico.query.filter(PlanoTerapeutico.empresa_id.isnot(None)).count()})")
        print(f"   Metas: {MetaTerapeutica.query.count()} (com empresa: {MetaTerapeutica.query.filter(MetaTerapeutica.empresa_id.isnot(None)).count()})")
        print(f"   Checklists: {ChecklistDiario.query.count()} (com empresa: {ChecklistDiario.query.filter(ChecklistDiario.empresa_id.isnot(None)).count()})")

if __name__ == '__main__':
    try:
        fix_empresa_id()
    except Exception as e:
        print(f"\n❌ Erro ao executar correção: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
