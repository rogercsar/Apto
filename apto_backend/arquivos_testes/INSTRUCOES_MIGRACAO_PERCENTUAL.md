# Instruções para Migração do Enum PERCENTUAL

## 🚨 Problema Identificado

O erro ocorre porque o enum `tipoperguntaenum` no PostgreSQL não inclui o valor `PERCENTUAL` que adicionamos no código Python.

**Erro:** `invalid input value for enum tipoperguntaenum: "PERCENTUAL"`

## 🔧 Soluções Disponíveis

### Opção 1: Executar no Container Docker (Recomendado)

```bash
# 1. Conectar ao container do banco
docker exec -it aba_app_hml_hml bash

# 2. Executar o comando SQL diretamente
psql -h localhost -U postgres -d skillset_db -c "
ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';
"

# 3. Verificar se funcionou
psql -h localhost -U postgres -d skillset_db -c "
SELECT enumlabel FROM pg_enum 
WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum')
ORDER BY enumsortorder;
"
```

### Opção 2: Usar Script SQL

```bash
# 1. Copiar o arquivo SQL para o container
docker cp backend/migrations/add_percentual_enum.sql aba_app_hml_hml:/tmp/

# 2. Executar no container
docker exec -it aba_app_hml_hml psql -h localhost -U postgres -d skillset_db -f /tmp/add_percentual_enum.sql
```

### Opção 3: Executar Localmente (se PostgreSQL estiver instalado)

```bash
# 1. Navegar para o diretório backend
cd backend

# 2. Executar script Python
python run_migration_percentual.py

# 3. Ou executar SQL diretamente
psql -h localhost -U postgres -d skillset_db -f migrations/add_percentual_enum.sql
```

## 🔍 Verificação

Após executar a migração, você deve ver:

```
Valores do Enum | Ordem
----------------+-------
TEXTO          |     1
NUMERO         |     2
BOOLEANO       |     3
MULTIPLA       |     4
FORMULA        |     5
PERCENTUAL     |     6
```

## 🧪 Teste

Após a migração:

1. **Reinicie o servidor backend** (se necessário)
2. **Acesse o frontend** e tente criar/editar um formulário
3. **Adicione uma pergunta do tipo PERCENTUAL**
4. **Salve o formulário** - deve funcionar sem erros

## 📋 Comandos Rápidos

### Para Docker:
```bash
# Comando único para adicionar PERCENTUAL
docker exec -it aba_app_hml_hml psql -h localhost -U postgres -d skillset_db -c "ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';"

# Verificar se funcionou
docker exec -it aba_app_hml_hml psql -h localhost -U postgres -d skillset_db -c "SELECT enumlabel FROM pg_enum WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum') ORDER BY enumsortorder;"
```

### Para PostgreSQL Local:
```sql
-- Adicionar PERCENTUAL ao enum
ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';

-- Verificar valores
SELECT enumlabel FROM pg_enum 
WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum')
ORDER BY enumsortorder;
```

## ⚠️ Importante

- **Faça backup** do banco antes de executar a migração
- **Teste em ambiente de desenvolvimento** primeiro
- **Verifique se não há conflitos** com dados existentes

## 🎯 Próximos Passos

Após executar a migração:

1. ✅ Teste criação de formulários com PERCENTUAL
2. ✅ Teste preenchimento de checklists
3. ✅ Verifique cálculos automáticos
4. ✅ Implemente relatórios com percentuais

## 🆘 Se Algo Der Errado

### Reverter a migração:
```sql
-- ATENÇÃO: Isso pode quebrar dados existentes!
-- Só execute se não houver dados importantes
DROP TYPE tipoperguntaenum CASCADE;
CREATE TYPE tipoperguntaenum AS ENUM ('TEXTO', 'NUMERO', 'BOOLEANO', 'MULTIPLA', 'FORMULA');
```

### Verificar logs:
```bash
# Ver logs do container
docker logs aba_app_hml_hml

# Ver logs específicos do PostgreSQL
docker exec -it aba_app_hml_hml tail -f /var/log/postgresql/postgresql.log
```
