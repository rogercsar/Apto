FROM python:3.11-slim

# Definir diretório de trabalho
WORKDIR /app

# Instalar dependências do sistema (pg_isready para health/wait)
RUN apt-get update && apt-get install -y \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# ✅ SECURITY: Set Python path and ensure unbuffered output
ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH=/app:$PYTHONPATH
ENV FLASK_APP=src.main:app

# Copiar requirements e instalar dependências Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar código da aplicação
COPY . .

# Criar diretório para logs
RUN mkdir -p /app/logs

# Tornar scripts de inicialização executáveis
RUN chmod +x entrypoint.sh init_db.py init_db_simple.py

# Expor porta
EXPOSE 5000

# ✅ SECURITY: Use entrypoint.sh for proper startup
ENTRYPOINT ["/app/entrypoint.sh"]
CMD []
