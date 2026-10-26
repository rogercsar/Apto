#!/bin/bash

# Script para limpeza de cache do frontend e rebuild com versionamento
# Uso: ./scripts/clean-and-rebuild.sh [patch|minor|major]

set -e

BUMP_TYPE=${1:-patch}
FRONTEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "🧹 Limpando cache e arquivos de build..."

# Limpar diretórios
rm -rf "$FRONTEND_DIR/dist"
rm -rf "$FRONTEND_DIR/node_modules/.vite"
rm -rf "$FRONTEND_DIR/.eslintcache"

echo "📦 Instalando dependências..."
cd "$FRONTEND_DIR"
npm ci --prefer-offline

echo "🚀 Building com versionamento ($BUMP_TYPE)..."
npm run "build:$BUMP_TYPE"

echo "✅ Build concluído com sucesso!"
echo "📋 Versão atual:"
cat "$FRONTEND_DIR/version.json" | jq .

echo ""
echo "⚠️ Não esqueça de commitar as mudanças:"
echo "  git add package.json version.json"
echo "  git commit -m \"build: version bump to $(jq -r .version $FRONTEND_DIR/version.json)\""
