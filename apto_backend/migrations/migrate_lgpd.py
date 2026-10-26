"""
Script de migração para colunas e tabelas de LGPD.
Adiciona:
- Colunas de auditoria de consentimento LGPD na tabela 'candidatos'
- Tabela 'bloqueios_cadastro_exclusao' para a regra de 10 dias
"""
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from src.main import app
from src.models import db, BloqueioCadastroExclusao
from sqlalchemy import text

def run_migration():
    with app.app_context():
        print("Iniciando migração LGPD...")
        
        # 1. Criar tabela bloqueios_cadastro_exclusao se não existir
        db.create_all()
        print("✓ Tabelas verificadas/criadas via db.create_all()")
        
        # 2. Adicionar colunas em candidatos caso não existam
        colunas_candidatos = [
            ("ip_consentimento", "VARCHAR(45)"),
            ("versao_termos", "VARCHAR(20) DEFAULT '1.0'"),
            ("versao_aviso_privacidade", "VARCHAR(20) DEFAULT '1.0'"),
            ("user_agent_consentimento", "VARCHAR(255)")
        ]
        
        for col, col_type in colunas_candidatos:
            try:
                db.session.execute(text(f"ALTER TABLE candidatos ADD COLUMN IF NOT EXISTS {col} {col_type};"))
                db.session.commit()
                print(f"✓ Coluna candidatos.{col} OK")
            except Exception as e:
                db.session.rollback()
                print(f"⚠️ Erro ao verificar coluna {col}: {e}")
                
        print("✅ Migração LGPD concluída com sucesso!")

if __name__ == '__main__':
    run_migration()
