import pg8000

conn = pg8000.connect(
    user='postgres',
    password='sr3dxtwn56ZwJotkE7xu',
    host='31.97.250.120',
    port=3356,
    database='postgres'
)
cur = conn.cursor()
cur.execute("""
    SELECT e.enumlabel 
    FROM pg_enum e 
    JOIN pg_type t ON e.enumtypid = t.oid 
    WHERE t.typname = 'tipoetapaenum' 
    ORDER BY e.enumsortorder
""")
print("tipoetapaenum values:")
for row in cur.fetchall():
    print(f"  {row[0]}")

cur.execute("""
    SELECT e.enumlabel 
    FROM pg_enum e 
    JOIN pg_type t ON e.enumtypid = t.oid 
    WHERE t.typname = 'statuscandidatoenum' 
    ORDER BY e.enumsortorder
""")
print("\nstatuscandidatoenum values:")
for row in cur.fetchall():
    print(f"  {row[0]}")

conn.close()
