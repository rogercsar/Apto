-- Migração: Sincronizar colunas da tabela empresa com o modelo
-- Data: 2026-03-21
-- Descrição: Adiciona colunas faltantes na tabela empresa

-- 1. Adicionar colunas de endereço se não existirem
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'complemento') THEN
        ALTER TABLE empresa ADD COLUMN complemento VARCHAR(255);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'bairro') THEN
        ALTER TABLE empresa ADD COLUMN bairro VARCHAR(100);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'cidade') THEN
        ALTER TABLE empresa ADD COLUMN cidade VARCHAR(100);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'estado') THEN
        ALTER TABLE empresa ADD COLUMN estado VARCHAR(2);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'cep') THEN
        ALTER TABLE empresa ADD COLUMN cep VARCHAR(9);
    END IF;
END $$;

-- 2. Adicionar colunas de responsável se não existirem
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'responsavel') THEN
        ALTER TABLE empresa ADD COLUMN responsavel VARCHAR(255);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'cargo_responsavel') THEN
        ALTER TABLE empresa ADD COLUMN cargo_responsavel VARCHAR(100);
    END IF;
END $$;

-- 3. Adicionar colunas de descrição e logo se não existirem
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'descricao') THEN
        ALTER TABLE empresa ADD COLUMN descricao TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'logo_url') THEN
        ALTER TABLE empresa ADD COLUMN logo_url VARCHAR(255);
    END IF;
END $$;

-- 4. Adicionar colunas de carreiras se não existirem
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'carreiras_url') THEN
        ALTER TABLE empresa ADD COLUMN carreiras_url VARCHAR(255);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'carreiras_descricao') THEN
        ALTER TABLE empresa ADD COLUMN carreiras_descricao TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'carreiras_banner_url') THEN
        ALTER TABLE empresa ADD COLUMN carreiras_banner_url VARCHAR(255);
    END IF;
END $$;

-- 5. Adicionar coluna plano se não existir
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'plano') THEN
        ALTER TABLE empresa ADD COLUMN plano VARCHAR(50) DEFAULT 'BASICO';
    END IF;
END $$;

-- 5.1 Adicionar coluna codigo se não existir
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'codigo') THEN
        ALTER TABLE empresa ADD COLUMN codigo VARCHAR(50);
    END IF;
END $$;

-- 6. Adicionar colunas de hierarquia se não existirem
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'empresa_pai_id') THEN
        ALTER TABLE empresa ADD COLUMN empresa_pai_id INTEGER REFERENCES empresa(id) ON DELETE RESTRICT;
        CREATE INDEX IF NOT EXISTS idx_empresa_pai_id ON empresa(empresa_pai_id);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'tipo') THEN
        ALTER TABLE empresa ADD COLUMN tipo VARCHAR(50) DEFAULT 'MATRIZ' CHECK (tipo IN ('MATRIZ', 'FILIAL', 'UNIDADE'));
        CREATE INDEX IF NOT EXISTS idx_empresa_tipo ON empresa(tipo);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'criado_por') THEN
        ALTER TABLE empresa ADD COLUMN criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
        CREATE INDEX IF NOT EXISTS idx_empresa_criado_por ON empresa(criado_por);
    END IF;
END $$;

-- Nota: Todas as colunas necessárias para o modelo Empresa agora existem no banco de dados
