# Multi-stage build
FROM node:20-alpine AS builder

WORKDIR /app

# Copiar todo o código fonte primeiro
COPY . .

# Instalar dependências
RUN npm cache clean --force && npm ci

# Bumpar versão antes de build
RUN node scripts/bump-version.js patch

# Build da aplicação
ENV VITE_API_BASE_URL_API=https://api.skillsetconsultoria.com/api
RUN npm run build

# Stage final
FROM node:20-alpine

WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/version.json ./dist/version.json

RUN npm install -g serve

ENV NODE_ENV=production

EXPOSE 5173

# serve -s serve como SPA (redireciona tudo para index.html)
CMD ["serve", "-s", "dist", "-l", "5173"]
