#!/bin/bash

# Script simples para iniciar o backend
# Carrega automaticamente as variáveis do .env

echo "🚀 Iniciando Backend skillset..."

# Navegar para o diretório do backend
cd "$(dirname "$0")"

# Verificar se .env existe
if [ ! -f .env ]; then
    echo "❌ Arquivo .env não encontrado!"
    exit 1
fi

# Carregar variáveis do .env
export $(cat .env | grep -v '^#' | xargs)

# Iniciar Flask
echo "✅ Variáveis carregadas do .env"
echo "📡 Conectando ao banco: $DATABASE_URL"
echo "🌐 Servidor iniciando na porta $PORT..."
echo ""

# ✅ SECURITY: Use module syntax for proper import resolution
python3 -m src.main
