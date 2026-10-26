#!/usr/bin/env python3
"""
Script para executar a migração do campo opcoes na tabela perguntas
"""

import os
import sys
import psycopg2
from psycopg2 import sql

# Configurações do banco de dados
DB_CONFIG = {
    'host': os.getenv('DB_HOST', '31.97.250.120'),
    'port': os.getenv('DB_PORT', '3356'),
    'database': os.getenv('DB_NAME', 'skillset_db'),
    'user': os.getenv('DB_USER', 'skillset_user'),
    'password': os.getenv('DB_PASSWORD', 'skillset_password')
}

def executar_migracao():
    """Executa a migração para adicionar o campo opcoes"""
    try:
        print("Conectando ao banco de dados...")
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        print("Verificando se o campo opcoes já existe...")
        cursor.execute("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'perguntas' AND column_name = 'opcoes'
        """)
        
        if cursor.fetchone():
            print("✅ Campo 'opcoes' já existe na tabela 'perguntas'")
            return True
        
        print("Executando migração...")
        
        # Adicionar coluna opcoes
        cursor.execute("ALTER TABLE perguntas ADD COLUMN opcoes TEXT;")
        
        # Adicionar comentário
        cursor.execute("COMMENT ON COLUMN perguntas.opcoes IS 'Campo para armazenar opções de múltipla escolha em formato JSON';")
        
        # Commit das alterações
        conn.commit()
        
        print("✅ Migração executada com sucesso!")
        print("Campo 'opcoes' adicionado à tabela 'perguntas'")
        
        return True
        
    except psycopg2.Error as e:
        print(f"❌ Erro ao executar migração: {e}")
        if 'conn' in locals():
            conn.rollback()
        return False
        
    except Exception as e:
        print(f"❌ Erro inesperado: {e}")
        return False
        
    finally:
        if 'cursor' in locals():
            cursor.close()
        if 'conn' in locals():
            conn.close()

def verificar_migracao():
    """Verifica se a migração foi aplicada corretamente"""
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Verificar se a coluna existe
        cursor.execute("""
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns 
            WHERE table_name = 'perguntas' AND column_name = 'opcoes'
        """)
        
        resultado = cursor.fetchone()
        if resultado:
            print(f"✅ Campo 'opcoes' encontrado: {resultado}")
            return True
        else:
            print("❌ Campo 'opcoes' não encontrado")
            return False
            
    except Exception as e:
        print(f"❌ Erro ao verificar migração: {e}")
        return False
        
    finally:
        if 'cursor' in locals():
            cursor.close()
        if 'conn' in locals():
            conn.close()

if __name__ == "__main__":
    print("=== Migração: Adicionar campo opcoes à tabela perguntas ===")
    print()
    
    # Verificar se já existe
    if verificar_migracao():
        print("Migração já foi aplicada anteriormente.")
        sys.exit(0)
    
    # Executar migração
    if executar_migracao():
        print()
        print("=== Verificação pós-migração ===")
        verificar_migracao()
        print()
        print("✅ Migração concluída com sucesso!")
        print("Agora as perguntas do tipo MULTIPLA podem ter opções salvas no banco de dados.")
    else:
        print("❌ Falha na migração!")
        sys.exit(1)
