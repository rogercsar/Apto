# Sistema de Versionamento Frontend

Este documento descreve o sistema de versionamento e limpeza de cache para o frontend.

## 📋 Estrutura de Versionamento

### Arquivos de Versionamento

- **`version.json`** - Arquivo de versão semantica com hash de build
- **`package.json`** - Versão sincronizada automaticamente
- **`.dockerignore`** - Evita cache desnecessário no Docker

### Variáveis Injetadas no Build

- `__APP_VERSION__` - Versão semântica (ex: 1.0.0)
- `__BUILD_TIME__` - Timestamp ISO do build
- `__BUILD_HASH__` - Hash único de 8 caracteres

## 🚀 Como Usar

### Incrementar Versão (Sem Build)

```bash
# Incrementar patch (0.0.0 → 0.0.1)
npm run version:patch

# Incrementar minor (0.0.0 → 0.1.0)
npm run version:minor

# Incrementar major (0.0.0 → 1.0.0)
npm run version:major
```

### Build com Versionamento Automático

```bash
# Build com incremento de patch
npm run build:patch

# Build com incremento de minor
npm run build:minor

# Build com incremento de major
npm run build:major
```

### Build Sem Versionamento

```bash
# Build mantém versão atual
npm run build
```

## 🐋 Docker/Nixpacks

### Usando Dockerfile Fornecido

```bash
# Build com Docker (incrementa patch automaticamente)
docker build -t app-frontend:latest .

# Run
docker run -p 5173:5173 app-frontend:latest
```

### Usando Nixpacks

Se estiver usando Nixpacks para deploy:

1. **Arquivo de configuração**: `.nixpacks` (já criado)
2. **Para limpar cache completamente**: Incrementar `cacheKey` em `.nixpacks`

```yaml
[build]
cacheKey = "v2"  # Incrementar para invalidar cache
```

3. **Deploy com versionamento**:
```bash
# Antes de fazer push/deploy
npm run build:patch

# Fazer commit de package.json e version.json atualizados git add package.json version.json
git commit -m "build: bump version to 1.0.1"

# Deploy com Nixpacks
git push
```

## 📦 Acessar Informações de Versão no Código

### No JavaScript/React

```javascript
console.log('App Version:', __APP_VERSION__)
console.log('Build Time:', __BUILD_TIME__)
console.log('Build Hash:', __BUILD_HASH__)
```

### No HTML

O arquivo `version.json` está disponível em `/version.json` durante runtime:

```javascript
fetch('/version.json')
  .then(r => r.json())
  .then(version => {
    console.log('Version:', version.version)
    console.log('Build Hash:', version.buildHash)
  })
```

## 🧹 Limpeza de Cache

### Cache do Docker

```bash
# Limpar imagem local
docker rmi app-frontend:latest

# Build sem cache
docker build --no-cache -t app-frontend:latest .
```

### Cache do Nixpacks

```bash
# Opção 1: Incrementar cacheKey em .nixpacks
# Opção 2: Manual platform deploy

# Plataforms.sh / Render / Railway - limpar build cache na interface
```

### Cache do Navegador

Os arquivos CSS/JS incluem hash automático para cache busting:

```
dist/assets/main.a1b2c3d4.js  # Hash muda a cada rebuild
dist/assets/style.e5f6g7h8.css # Cache navegador invalida automaticamente
```

## 📊 Workflow Recomendado

1. **Desenvolvimento**: `npm run dev`
2. **Antes de deploy**:
   ```bash
   npm run build:patch  # ou :minor/:major conforme necessário
   git add package.json version.json
   git commit -m "build: version bump"
   git push
   ```
3. **CI/CD será disparado** e fará o build automático com Docker/Nixpacks

## ⚠️ Troubleshooting

### "Versão antiga ainda aparece"

1. **Incialmente**: Limpar cache do navegador (Ctrl+Shift+Del)
2. **Servidor**: Verificar se `dist/` está limpo
   ```bash
   rm -rf dist/
   npm run build:patch
   ```
3. **Docker**: Limpar imagem
   ```bash
   docker system prune -a
   docker build --no-cache -t app-frontend:latest .
   ```

### "Build.json ou version.json não versionado"

Garantir que arquivos estão no `.gitignore` ou commitados corretamente:

```bash
git status  # Ver status
git add version.json package.json  # Adicionar explicitamente
git commit -m "chore: update versions"
```

## 📝 Arquivos Criados/Modificados

- ✅ `version.json` - Arquivo de versão
- ✅ `package.json` - Scripts de build com versionamento
- ✅ `vite.config.js` - Injeção de variáveis de build
- ✅ `scripts/bump-version.js` - Script de incremento de versão
- ✅ `Dockerfile` - Multi-stage com versionamento automático
- ✅ `.dockerignore` - Evita cache desnecessário
- ✅ `.nixpacks` - Configuração para Nixpacks deploy

---

**Versão deste README**: 1.0.0
**Última atualização**: 2026-03-14
