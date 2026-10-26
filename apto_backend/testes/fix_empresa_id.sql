-- Script para corrigir empresa_id em registros existentes
-- Execute este script no banco de dados PostgreSQL

-- 1. Verificar se existe alguma empresa
DO $$
DECLARE
    empresa_count INTEGER;
    empresa_id_padrao INTEGER;
BEGIN
    SELECT COUNT(*) INTO empresa_count FROM empresas;
    
    -- Se não existe nenhuma empresa, criar uma empresa padrão
    IF empresa_count = 0 THEN
        INSERT INTO empresas (nome, email, status, plano, cnpj, telefone, cidade, estado, created_at)
        VALUES ('Empresa Padrão', 'admin@empresa.com', 'ATIVA', 'BASICO', '', '', '', '', NOW())
        RETURNING id INTO empresa_id_padrao;
        
        RAISE NOTICE 'Empresa padrão criada com ID: %', empresa_id_padrao;
    ELSE
        -- Pegar o ID da primeira empresa
        SELECT id INTO empresa_id_padrao FROM empresas ORDER BY id LIMIT 1;
        RAISE NOTICE 'Usando empresa existente com ID: %', empresa_id_padrao;
    END IF;
    
    -- 2. Atualizar usuários sem empresa_id
    UPDATE usuarios 
    SET empresa_id = empresa_id_padrao 
    WHERE empresa_id IS NULL;
    
    RAISE NOTICE 'Usuários atualizados: %', (SELECT COUNT(*) FROM usuarios WHERE empresa_id = empresa_id_padrao);
    
    -- 3. Atualizar pacientes sem empresa_id
    UPDATE pacientes 
    SET empresa_id = empresa_id_padrao 
    WHERE empresa_id IS NULL;
    
    RAISE NOTICE 'Pacientes atualizados: %', (SELECT COUNT(*) FROM pacientes WHERE empresa_id = empresa_id_padrao);
    
    -- 4. Atualizar profissionais sem empresa_id
    UPDATE profissionais 
    SET empresa_id = empresa_id_padrao 
    WHERE empresa_id IS NULL;
    
    RAISE NOTICE 'Profissionais atualizados: %', (SELECT COUNT(*) FROM profissionais WHERE empresa_id = empresa_id_padrao);
    
    -- 5. Atualizar planos_terapeuticos sem empresa_id
    UPDATE planos_terapeuticos 
    SET empresa_id = empresa_id_padrao 
    WHERE empresa_id IS NULL;
    
    RAISE NOTICE 'Planos terapêuticos atualizados: %', (SELECT COUNT(*) FROM planos_terapeuticos WHERE empresa_id = empresa_id_padrao);
    
    -- 6. Atualizar metas_terapeuticas sem empresa_id
    UPDATE metas_terapeuticas 
    SET empresa_id = empresa_id_padrao 
    WHERE empresa_id IS NULL;
    
    RAISE NOTICE 'Metas terapêuticas atualizadas: %', (SELECT COUNT(*) FROM metas_terapeuticas WHERE empresa_id = empresa_id_padrao);
    
    -- 7. Atualizar checklists_diarios sem empresa_id
    UPDATE checklists_diarios 
    SET empresa_id = empresa_id_padrao 
    WHERE empresa_id IS NULL;
    
    RAISE NOTICE 'Checklists diários atualizados: %', (SELECT COUNT(*) FROM checklists_diarios WHERE empresa_id = empresa_id_padrao);
    
END $$;

-- Verificar resultado
SELECT 'Usuários' as tabela, COUNT(*) as total, COUNT(*) FILTER (WHERE empresa_id IS NOT NULL) as com_empresa 
FROM usuarios
UNION ALL
SELECT 'Pacientes', COUNT(*), COUNT(*) FILTER (WHERE empresa_id IS NOT NULL) FROM pacientes
UNION ALL
SELECT 'Profissionais', COUNT(*), COUNT(*) FILTER (WHERE empresa_id IS NOT NULL) FROM profissionais
UNION ALL
SELECT 'Planos', COUNT(*), COUNT(*) FILTER (WHERE empresa_id IS NOT NULL) FROM planos_terapeuticos
UNION ALL
SELECT 'Metas', COUNT(*), COUNT(*) FILTER (WHERE empresa_id IS NOT NULL) FROM metas_terapeuticas
UNION ALL
SELECT 'Checklists', COUNT(*), COUNT(*) FILTER (WHERE empresa_id IS NOT NULL) FROM checklists_diarios;
