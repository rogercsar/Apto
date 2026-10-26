@REM Script Windows para limpeza de cache e rebuild com versionamento
@REM Uso: scripts\clean-and-rebuild.bat patch
@REM       scripts\clean-and-rebuild.bat minor
@REM       scripts\clean-and-rebuild.bat major

@echo off
setlocal enabledelayedexpansion

set BUMP_TYPE=%1
if "%BUMP_TYPE%"=="" set BUMP_TYPE=patch

echo.
echo 🧹 Limpando cache e arquivos de build...
echo.

REM Limpar diretórios
if exist dist (
  rmdir /s /q dist
  echo ✓ Removido dist/
)

if exist node_modules\.vite (
  rmdir /s /q node_modules\.vite
  echo ✓ Removido node_modules/.vite
)

if exist .eslintcache (
  del .eslintcache
  echo ✓ Removido .eslintcache
)

echo.
echo 📦 Instalando dependências...
call npm ci --prefer-offline

echo.
echo 🚀 Building com versionamento (%BUMP_TYPE%)...
call npm run build:%BUMP_TYPE%

echo.
echo ✅ Build concluído com sucesso!
echo.
echo 📋 Versão atual:
type version.json

echo.
echo ⚠️  Não esqueça de commitar as mudanças:
echo    git add package.json version.json
echo    git commit -m "build: version bump"
echo.

endlocal
