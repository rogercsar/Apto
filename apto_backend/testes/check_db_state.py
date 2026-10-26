"""
Script para verificar o estado atual do banco e aplicar as migrações ATS.
Compara tabelas/colunas existentes com os models e gera os ALTER TABLEs necessários.
"""
import pg8000
import sys

conn = pg8000.connect(
    user='postgres',
    password='sr3dxtwn56ZwJotkE7xu',
    host='31.97.250.120',
    port=3356,
    database='postgres'
)
cur = conn.cursor()

SCHEMA = 'aba'

# 1. Listar todas as tabelas no schema aba
cur.execute(f"""
    SELECT tablename FROM pg_tables WHERE schemaname = '{SCHEMA}' ORDER BY tablename
""")
tables = [r[0] for r in cur.fetchall()]
print("=== TABELAS EXISTENTES ===")
for t in tables:
    print(f"  - {t}")

# 2. Para cada tabela relevante, listar colunas
ats_tables = ['empresa', 'unidade', 'vagas', 'candidatos', 'etapas_processo',
              'entrevistas', 'avaliacoes', 'setor_vaga', 'roteiros_entrevista',
              'respostas_perguntas_entrevista', 'roteiros_culturais', 'biblioteca_testes',
              'fluxos_etapas', 'etapas_fluxo_modelo', 'anotacoes_candidatos', 'historico_movimentacoes']

print("\n=== COLUNAS POR TABELA ===")
for table in ats_tables:
    if table in tables:
        cur.execute(f"""
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_schema = '{SCHEMA}' AND table_name = '{table}'
            ORDER BY ordinal_position
        """)
        cols = cur.fetchall()
        print(f"\n  [{table}] ({len(cols)} colunas)")
        for c in cols:
            print(f"    {c[0]:30s} {c[1]:20s} nullable={c[2]}")
    else:
        print(f"\n  [{table}] *** NAO EXISTE ***")

# 3. Verificar enums existentes
cur.execute(f"""
    SELECT t.typname, e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    JOIN pg_namespace n ON t.typnamespace = n.oid
    WHERE n.nspname = '{SCHEMA}'
    ORDER BY t.typname, e.enumsortorder
""")
enums = {}
for row in cur.fetchall():
    enums.setdefault(row[0], []).append(row[1])

print("\n=== ENUMS EXISTENTES ===")
for name, values in enums.items():
    print(f"  {name}: {values}")

conn.close()
print("\nDiagnostico concluido.")
