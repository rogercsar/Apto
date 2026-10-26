-- Migration: Remover constraints de unicidade restritivas na tabela empresa
-- Motivo: Filiais podem compartilhar ou ter diferentes valores para nome, email, cnpj, codigo
-- Data: 2026-03-21

BEGIN;

-- Drop unique constraints that don't make sense for child entities (filiais/unidades)
ALTER TABLE empresa DROP CONSTRAINT IF EXISTS empresa_email_key;
ALTER TABLE empresa DROP CONSTRAINT IF EXISTS empresa_nome_key;
ALTER TABLE empresa DROP CONSTRAINT IF EXISTS empresa_cnpj_key;
ALTER TABLE empresa DROP CONSTRAINT IF EXISTS empresa_codigo_key;

-- Make fields nullable where appropriate for filiais
ALTER TABLE empresa ALTER COLUMN email SET NULL;

COMMIT;
