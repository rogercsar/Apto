#!/usr/bin/env python
"""
Script para limpar cache de reflection e forçar SQLAlchemy a carregar novo schema
"""
import os
import sys

# Adicionar o diretório do backend ao path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from src.main import app, db
from src.models import Vaga, Candidato
from sqlalchemy import inspect

def clear_and_reload_schema():
    """Limpa cache de reflection e recarrega schema"""
    try:
        with app.app_context():
            print("🔄 Limpando cache de reflection do SQLAlchemy...")
            
            # Limpar cache de todas as tabelas
            db.metadata.clear()
            db.metadata.reflect(bind=db.engine)
            
            print("✅ Cache limpo!")
            
            # Inspecionar tabelas para confirmar
            inspector = inspect(db.engine)
            tables = inspector.get_table_names()
            
            print(f"\n📋 Tabelas encontradas no banco:")
            for table in sorted(tables):
                columns = [col['name'] for col in inspector.get_columns(table)]
                print(f"  - {table}: {', '.join(columns[:5])}{'...' if len(columns) > 5 else ''}")
            
            # Verificar especificamente vagas
            if 'vagas' in tables:
                vaga_cols = [col['name'] for col in inspector.get_columns('vagas')]
                print(f"\n🎯 Colunas de 'vagas':")
                for col in sorted(vaga_cols):
                    print(f"    ✓ {col}")
                
                if 'empresa_filial_id' in vaga_cols:
                    print("\n✅ SUCESSO: Coluna 'empresa_filial_id' encontrada!")
                elif 'unidade_id' in vaga_cols:
                    print("\n❌ ERRO: Coluna 'unidade_id' ainda existe! Migration pode ter falhado.")
                else:
                    print("\n⚠️ AVISO: Nenhuma das colunas esperadas encontrada!")
            
            print(f"\n💡 Para que as mudanças façam efeito, reinicie a aplicação Flask.")
            return True
    except Exception as e:
        print(f"❌ Erro ao limpar cache: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    success = clear_and_reload_schema()
    sys.exit(0 if success else 1)
