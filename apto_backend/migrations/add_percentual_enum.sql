-- Migração para adicionar PERCENTUAL ao enum tipoperguntaenum
-- Execute este script no PostgreSQL

-- Verificar se o valor PERCENTUAL já existe
DO $$
BEGIN
    -- Verificar se PERCENTUAL já existe no enum
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum 
        WHERE enumlabel = 'PERCENTUAL' 
        AND enumtypid = (
            SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum'
        )
    ) THEN
        -- Adicionar PERCENTUAL ao enum
        ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';
        RAISE NOTICE 'Valor PERCENTUAL adicionado ao enum tipoperguntaenum';
    ELSE
        RAISE NOTICE 'Valor PERCENTUAL já existe no enum tipoperguntaenum';
    END IF;
END $$;

-- Verificar todos os valores do enum
SELECT 
    enumlabel as "Valores do Enum",
    enumsortorder as "Ordem"
FROM pg_enum 
WHERE enumtypid = (
    SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum'
)
ORDER BY enumsortorder;
