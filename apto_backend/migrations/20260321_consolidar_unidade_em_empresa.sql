-- Migração: Consolidar Unidade em Empresa (Estrutura Hierárquica)
-- Data: 2026-03-21
-- Descrição: Transforma tabela unidade em coluna empresa_pai_id na empresa
--            Cria estrutura: MATRIZ -> FILIAL -> UNIDADE
--            Adiciona criado_por para auditoria

-- 1. Adicionar colunas à tabela empresa (se não existirem já)
-- Nota: PostgreSQL 9.1+, usar ALTER TABLE ... ADD COLUMN IF NOT EXISTS
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'empresa_pai_id') THEN
        ALTER TABLE empresa ADD COLUMN empresa_pai_id INTEGER REFERENCES empresa(id) ON DELETE RESTRICT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'tipo') THEN
        ALTER TABLE empresa ADD COLUMN tipo VARCHAR(50) DEFAULT 'MATRIZ' CHECK (tipo IN ('MATRIZ', 'FILIAL', 'UNIDADE'));
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresa' AND column_name = 'criado_por') THEN
        ALTER TABLE empresa ADD COLUMN criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 2. Criar índices para performance de hierarquia (se não existirem)
CREATE INDEX IF NOT EXISTS idx_empresa_pai_id ON empresa(empresa_pai_id);
CREATE INDEX IF NOT EXISTS idx_empresa_tipo ON empresa(tipo);
CREATE INDEX IF NOT EXISTS idx_empresa_criado_por ON empresa(criado_por);

-- 3. Inserir unidades como empresas filiais (SE tabela unidade existir)
-- Verificar se a tabela unidade existe antes de fazer o INSERT
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'unidade') THEN
        INSERT INTO empresa (
          nome, razao_social, nome_fantasia, cnpj,
          email, telefone, endereco, complemento, bairro, cidade, estado, cep,
          responsavel, cargo_responsavel, logo_url, descricao, 
          status, empresa_pai_id, tipo, criado_por, data_criacao
        )
        SELECT 
          u.nome, u.razao_social, u.nome_fantasia, u.cnpj,
          u.email, u.telefone, u.endereco, u.complemento, u.bairro, u.cidade, u.estado, u.cep,
          u.responsavel, u.cargo_responsavel, u.logo_url, u.descricao,
          u.status, u.empresa_id, 'FILIAL', NULL, COALESCE(u.data_criacao, NOW())
        FROM unidade
        ON CONFLICT (nome, email) DO NOTHING;
    END IF;
END $$;

-- 4. Atualizar candidatos.unidade_id → empresa_filial_id (se coluna existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'candidatos' AND column_name = 'unidade_id') THEN
        ALTER TABLE candidatos RENAME COLUMN unidade_id TO empresa_filial_id;
        CREATE INDEX IF NOT EXISTS idx_candidatos_empresa_filial_id ON candidatos(empresa_filial_id);
    END IF;
END $$;

-- 5. Atualizar vagas.unidade_id → empresa_filial_id (se coluna existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vagas' AND column_name = 'unidade_id') THEN
        ALTER TABLE vagas RENAME COLUMN unidade_id TO empresa_filial_id;
        CREATE INDEX IF NOT EXISTS idx_vagas_empresa_filial_id ON vagas(empresa_filial_id);
    END IF;
END $$;

-- 6. Atualizar fluxos_etapas.unidade_id → empresa_filial_id (se coluna existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'fluxos_etapas' AND column_name = 'unidade_id') THEN
        ALTER TABLE fluxos_etapas RENAME COLUMN unidade_id TO empresa_filial_id;
        CREATE INDEX IF NOT EXISTS idx_fluxos_etapas_empresa_filial_id ON fluxos_etapas(empresa_filial_id);
    END IF;
END $$;

-- 7. Consolidar usuario_unidade_acesso em usuario_empresa_acesso (SE tabela existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'usuario_unidade_acesso') THEN
        INSERT INTO usuario_empresa_acesso (usuario_id, empresa_id)
        SELECT usuario_id, unidade_id FROM usuario_unidade_acesso
        ON CONFLICT (usuario_id, empresa_id) DO NOTHING;
    END IF;
END $$;

-- 8. Remover tabela usuario_unidade_acesso (SE existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'usuario_unidade_acesso') THEN
        DROP TABLE IF EXISTS usuario_unidade_acesso;
    END IF;
END $$;

-- 9. Remover tabela unidade (SE existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'unidade') THEN
        DROP TABLE IF EXISTS unidade CASCADE;
    END IF;
END $$;

-- 10. Nota de auditoria
-- Todas as estruturas de unidade agora usam empresa com tipo='FILIAL'
-- e empresa_pai_id apontando para a MATRIZ (empresa com tipo='MATRIZ')
