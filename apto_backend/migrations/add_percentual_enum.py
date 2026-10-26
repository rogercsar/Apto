#!/usr/bin/env python3
"""
Migração para adicionar o valor PERCENTUAL ao enum tipoperguntaenum
"""

import psycopg2
import os
from sqlalchemy import create_engine, text

def add_percentual_to_enum():
    """
    Adiciona o valor PERCENTUAL ao enum tipoperguntaenum no PostgreSQL
    """
    
    # Configuração do banco (ajuste conforme necessário)
    DATABASE_URL = os.getenv('DATABASE_URL', 'postgresql://postgres:postgres@31.97.250.120:3356/skillset_db')
    
    try:
        # Conectar ao banco
        engine = create_engine(DATABASE_URL)
        
        with engine.connect() as conn:
            # Verificar se o valor PERCENTUAL já existe
            result = conn.execute(text("""
                SELECT 1 FROM pg_enum 
                WHERE enumlabel = 'PERCENTUAL' 
                AND enumtypid = (
                    SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum'
                )
            """))
            
            if result.fetchone():
                print("✅ Valor PERCENTUAL já existe no enum tipoperguntaenum")
                return True
            
            # Adicionar o valor PERCENTUAL ao enum
            print("🔄 Adicionando PERCENTUAL ao enum tipoperguntaenum...")
            conn.execute(text("ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL'"))
            conn.commit()
            
            print("✅ Valor PERCENTUAL adicionado com sucesso ao enum tipoperguntaenum")
            return True
            
    except Exception as e:
        print(f"❌ Erro ao adicionar PERCENTUAL ao enum: {e}")
        return False

def verify_enum_values():
    """
    Verifica todos os valores do enum tipoperguntaenum
    """
    DATABASE_URL = os.getenv('DATABASE_URL', 'postgresql://postgres:sr3dxtwn56ZwJotkE7xu@kallebskillset-bancoskillset-rildyq:3356/postgresskillset_db')
    
    try:
        engine = create_engine(DATABASE_URL)
        
        with engine.connect() as conn:
            result = conn.execute(text("""
                SELECT enumlabel 
                FROM pg_enum 
                WHERE enumtypid = (
                    SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum'
                )
                ORDER BY enumsortorder
            """))
            
            values = [row[0] for row in result.fetchall()]
            print(f"📋 Valores atuais do enum tipoperguntaenum: {values}")
            
            if 'PERCENTUAL' in values:
                print("✅ PERCENTUAL encontrado no enum!")
                return True
            else:
                print("❌ PERCENTUAL não encontrado no enum!")
                return False
                
    except Exception as e:
        print(f"❌ Erro ao verificar enum: {e}")
        return False

if __name__ == "__main__":
    print("🚀 Iniciando migração para adicionar PERCENTUAL ao enum...")
    
    # Verificar valores atuais
    print("\n1. Verificando valores atuais do enum...")
    verify_enum_values()
    
    # Adicionar PERCENTUAL se não existir
    print("\n2. Adicionando PERCENTUAL ao enum...")
    success = add_percentual_to_enum()
    
    if success:
        # Verificar novamente
        print("\n3. Verificando valores após migração...")
        verify_enum_values()
        
        print("\n🎉 Migração concluída com sucesso!")
        print("Agora você pode usar o tipo PERCENTUAL nos formulários.")
    else:
        print("\n❌ Falha na migração. Verifique os logs acima.")
