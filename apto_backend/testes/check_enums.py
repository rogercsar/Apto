import pg8000

conn = pg8000.connect(
    user='postgres',
    password='sr3dxtwn56ZwJotkE7xu',
    host='31.97.250.120',
    port=3356,
    database='postgres'
)
cur = conn.cursor()
cur.execute("SELECT typname FROM pg_type WHERE typcategory = 'E' ORDER BY typname")
for row in cur.fetchall():
    print(row[0])
conn.close()
