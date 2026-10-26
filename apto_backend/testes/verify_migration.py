import pg8000

conn = pg8000.connect(
    user='postgres',
    password='sr3dxtwn56ZwJotkE7xu',
    host='31.97.250.120',
    port=3356,
    database='postgres'
)
cur = conn.cursor()

# Check new tables exist
new_tables = ['unidade', 'fluxos_etapas', 'etapas_fluxo_modelo', 'anotacoes_candidatos', 'historico_movimentacoes']
print("=== NOVAS TABELAS ===")
for t in new_tables:
    cur.execute(f"SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '{t}')")
    exists = cur.fetchone()[0]
    print(f"  {t}: {'OK' if exists else 'FALTA'}")

# Check new columns in existing tables
print("\n=== NOVAS COLUNAS EM 'empresa' ===")
new_empresa_cols = ['razao_social', 'nome_fantasia', 'tipo', 'empresa_mae_id', 'bairro', 'cargo_responsavel', 'descricao', 'logo_url', 'carreiras_url', 'carreiras_descricao', 'carreiras_banner_url']
for col in new_empresa_cols:
    cur.execute(f"SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'empresa' AND column_name = '{col}')")
    exists = cur.fetchone()[0]
    print(f"  {col}: {'OK' if exists else 'FALTA'}")

print("\n=== NOVAS COLUNAS EM 'vagas' ===")
new_vagas_cols = ['cursos_relevantes', 'margem_comissao', 'responsabilidades', 'requisitos', 'idiomas', 'soft_skills', 'fluxo_etapas_id', 'total_visualizacoes', 'unidade_id']
for col in new_vagas_cols:
    cur.execute(f"SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'vagas' AND column_name = '{col}')")
    exists = cur.fetchone()[0]
    print(f"  {col}: {'OK' if exists else 'FALTA'}")

print("\n=== NOVAS COLUNAS EM 'candidatos' ===")
new_cand_cols = ['documentos_pessoais', 'pretensao_salarial', 'disponibilidade_inicio', 'etapa_atual_id', 'resultado_etapa', 'respostas_roteiro', 'data_contratacao']
for col in new_cand_cols:
    cur.execute(f"SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'candidatos' AND column_name = '{col}')")
    exists = cur.fetchone()[0]
    print(f"  {col}: {'OK' if exists else 'FALTA'}")

print("\n=== NOVOS ENUMS ===")
cur.execute("SELECT typname FROM pg_type WHERE typcategory = 'E' AND typname = 'tipoempresaenum'")
r = cur.fetchone()
print(f"  tipoempresaenum: {'OK' if r else 'FALTA'}")

conn.close()
print("\nVerificacao concluida!")
