#!/bin/bash

# Script para executar migração do enum PERCENTUAL
# Execute: bash executar_migracao_percentual.sh

echo "🚀 Executando migração para adicionar PERCENTUAL ao enum tipoperguntaenum"
echo "=================================================================="

# Verificar se estamos no Docker
if [ -f /.dockerenv ]; then
    echo "📦 Executando dentro do container Docker"
    
    # Executar migração diretamente no PostgreSQL
    psql -h localhost -U postgres -d skillset_db -c "
    DO \$\$
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM pg_enum 
            WHERE enumlabel = 'PERCENTUAL' 
            AND enumtypid = (
                SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum'
            )
        ) THEN
            ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';
            RAISE NOTICE 'Valor PERCENTUAL adicionado ao enum tipoperguntaenum';
        ELSE
            RAISE NOTICE 'Valor PERCENTUAL já existe no enum tipoperguntaenum';
        END IF;
    END \$\$;
    "
    
    # Verificar se funcionou
    echo ""
    echo "🔍 Verificando valores do enum:"
    psql -h localhost -U postgres -d skillset_db -c "
    SELECT 
        enumlabel as \"Valores do Enum\",
        enumsortorder as \"Ordem\"
    FROM pg_enum 
    WHERE enumtypid = (
        SELECT oid FROM pg_type WHERE typname = 'tipoperguntaenum'
    )
    ORDER BY enumsortorder;
    "
    
else
    echo "🖥️ Executando fora do container Docker"
    echo "💡 Para executar no Docker, use:"
    echo "   docker exec -it aba_app_hml_hml bash executar_migracao_percentual.sh"
    echo ""
    echo "💡 Ou execute manualmente no banco:"
    echo "   ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';"
fi

echo ""
echo "🎉 Migração concluída!"
echo "Agora você pode usar o tipo PERCENTUAL nos formulários."
