#!/usr/bin/env python3
"""
Script para testar conexão com PostgreSQL remoto
"""
import os
import sys
import socket
import time
from urllib.parse import urlparse

def test_dns_resolution(host):
    """Testa se consegue resolver o hostname"""
    print(f"🔍 Testando resolução DNS para: {host}")
    try:
        ip = socket.gethostbyname(host)
        print(f"✅ DNS resolvido: {host} -> {ip}")
        return ip
    except socket.gaierror as e:
        print(f"❌ Erro ao resolver DNS: {e}")
        return None

def test_tcp_connection(host, port):
    """Testa conexão TCP na porta especificada"""
    print(f"🔗 Testando conexão TCP: {host}:{port}")
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(5)
    
    try:
        result = sock.connect_ex((host, port))
        if result == 0:
            print(f"✅ Porta {port} está aberta e respondendo")
            return True
        else:
            print(f"❌ Conexão recusada na porta {port}")
            return False
    except socket.timeout:
        print(f"❌ Timeout ao conectar em {host}:{port}")
        return False
    except Exception as e:
        print(f"❌ Erro na conexão: {e}")
        return False
    finally:
        sock.close()

def test_psycopg2_connection(connection_string):
    """Testa conexão com psycopg2"""
    print(f"🐘 Testando conexão PostgreSQL...")
    try:
        import psycopg2
        from psycopg2 import OperationalError
        
        print(f"   Connection string: {connection_string}")
        conn = psycopg2.connect(connection_string)
        
        print(f"✅ Conexão PostgreSQL bem-sucedida!")
        
        # Testa um comando simples
        cur = conn.cursor()
        cur.execute("SELECT version();")
        version = cur.fetchone()
        print(f"   PostgreSQL version: {version[0]}")
        
        conn.close()
        return True
        
    except OperationalError as e:
        print(f"❌ Erro operacional: {e}")
        return False
    except Exception as e:
        print(f"❌ Erro: {e}")
        return False

def main():
    print("=" * 60)
    print("🧪 TESTE DE CONEXÃO COM BANCO DE DADOS")
    print("=" * 60)
    
    # Ler variáveis de ambiente
    DB_USER = os.environ.get('DB_USER', 'postgres')
    DB_PASS = os.environ.get('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
    DB_HOST = os.environ.get('DB_HOST', '31.97.250.120')
    DB_PORT = os.environ.get('DB_PORT', '3356')
    DB_NAME = os.environ.get('DB_NAME', 'postgres')
    
    print(f"\n📋 Configuração:")
    print(f"   Host: {DB_HOST}")
    print(f"   Port: {DB_PORT}")
    print(f"   User: {DB_USER}")
    print(f"   Database: {DB_NAME}")
    print()
    
    # Teste 1: DNS
    ip = test_dns_resolution(DB_HOST)
    print()
    
    # Teste 2: TCP
    tcp_ok = test_tcp_connection(DB_HOST, int(DB_PORT))
    print()
    
    # Teste 3: PostgreSQL
    connection_string = f"postgresql+psycopg2://{DB_USER}:{DB_PASS}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    psql_ok = test_psycopg2_connection(connection_string)
    print()
    
    # Resumo
    print("=" * 60)
    print("📊 RESUMO:")
    print(f"   DNS: {'✅' if ip else '❌'}")
    print(f"   TCP: {'✅' if tcp_ok else '❌'}")
    print(f"   PostgreSQL: {'✅' if psql_ok else '❌'}")
    print("=" * 60)
    
    if not psql_ok:
        print("\n💡 DICAS:")
        if not ip:
            print("   1. Verifique se o hostname está correto")
            print("   2. Verifique sua conexão de internet")
        elif not tcp_ok:
            print("   1. Verifique se a porta 3356 está aberta no firewall")
            print("   2. Verifique se PostgreSQL está listening em 0.0.0.0")
            print("   3. Verifique se o serviço PostgreSQL está rodando no servidor remoto")
        else:
            print("   1. Verifique credenciais (user/pass)")
            print("   2. Verifique se o banco de dados existe")
            print("   3. Verifique permissões de acesso remoto no pg_hba.conf")

if __name__ == '__main__':
    main()
