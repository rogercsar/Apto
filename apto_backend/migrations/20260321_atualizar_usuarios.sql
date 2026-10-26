-- Migração: Atualizar tabela usuarios com novas colunas
-- Data: 2026-03-21
-- Descrição: Adiciona empresa_filial_id e empresa_id_ativa, remove/renomeia unidade_id

-- 1. Adicionar empresa_filial_id se não existir (renomear de unidade_id se existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'unidade_id') THEN
        ALTER TABLE usuarios RENAME COLUMN unidade_id TO empresa_filial_id;
        CREATE INDEX IF NOT EXISTS idx_usuarios_empresa_filial_id ON usuarios(empresa_filial_id);
    ELSIF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'empresa_filial_id') THEN
        ALTER TABLE usuarios ADD COLUMN empresa_filial_id INTEGER REFERENCES empresa(id) ON DELETE SET NULL;
        CREATE INDEX IF NOT EXISTS idx_usuarios_empresa_filial_id ON usuarios(empresa_filial_id);
    END IF;
END $$;

-- 2. Adicionar empresa_id_ativa se não existir (remove unidade_id_ativa se existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'unidade_id_ativa') THEN
        ALTER TABLE usuarios DROP COLUMN unidade_id_ativa;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'empresa_id_ativa') THEN
        ALTER TABLE usuarios ADD COLUMN empresa_id_ativa INTEGER REFERENCES empresa(id) ON DELETE SET NULL;
        CREATE INDEX IF NOT EXISTS idx_usuarios_empresa_id_ativa ON usuarios(empresa_id_ativa);
    END IF;
END $$;

-- 3. Garantir que empresa_filial_id tem índice
CREATE INDEX IF NOT EXISTS idx_usuarios_empresa_filial_id ON usuarios(empresa_filial_id);

-- Notas:
-- - A tabela usuarios agora tem: empresa_id (empresa-mãe), empresa_filial_id (filial/unidade), empresa_id_ativa (selecionada)
-- - Todas as FKs apontam para a tabela empresa (que agora é hierárquica)
-- - A coluna unidade_id_ativa foi consolidada em empresa_id_ativa
