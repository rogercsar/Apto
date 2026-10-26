#!/bin/bash

# Script para executar a migração do campo opcoes
# Este script adiciona o campo opcoes à tabela perguntas

echo "=== Migração: Adicionar campo opcoes à tabela perguntas ==="
echo

# Verificar se o Python está disponível
if ! command -v python3 &> /dev/null; then
    echo "❌ Python3 não encontrado. Instale o Python3 para continuar."
    exit 1
fi

# Verificar se o psycopg2 está disponível
if ! python3 -c "import psycopg2" &> /dev/null; then
    echo "❌ psycopg2 não encontrado. Instale com: pip install psycopg2-binary"
    exit 1
fi

# Executar migração
echo "Executando migração..."
python3 run_migration_opcoes.py

if [ $? -eq 0 ]; then
    echo
    echo "✅ Migração concluída com sucesso!"
    echo "Campo 'opcoes' adicionado à tabela 'perguntas'"
    echo "Agora as perguntas do tipo MULTIPLA podem ter opções salvas no banco de dados."
else
    echo "❌ Falha na migração!"
    exit 1
fi
