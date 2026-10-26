import pg8000

conn = pg8000.connect(
    user='postgres',
    password='sr3dxtwn56ZwJotkE7xu',
    host='31.97.250.120',
    port=3356,
    database='postgres'
)
cur = conn.cursor()

# Check where alembic_version exists
cur.execute("SELECT schemaname, tablename FROM pg_tables WHERE tablename = 'alembic_version'")
print('alembic_version tables:', cur.fetchall())

# Check aba schema
try:
    cur.execute('SELECT * FROM aba.alembic_version')
    print('aba.alembic_version:', cur.fetchall())
except Exception as e:
    conn.rollback()
    print('aba error:', e)

# Check public schema
try:
    cur.execute('SELECT * FROM public.alembic_version')
    print('public.alembic_version:', cur.fetchall())
except Exception as e:
    conn.rollback()
    print('public error:', e)

conn.close()
