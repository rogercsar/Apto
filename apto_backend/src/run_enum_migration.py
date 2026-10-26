from src.main import app, db
from sqlalchemy import text

def migrate():
    with app.app_context():
        try:
            with db.engine.begin() as conn:
                print("Checking enum tipovagaenum in DB...")
                try:
                    conn.execute(text("ALTER TYPE tipovagaenum ADD VALUE 'AMBAS'"))
                    print("✅ Added 'AMBAS' to tipovagaenum type in DB.")
                except Exception as e:
                    print(f"Note/Error on tipovagaenum update: {e}")
        except Exception as e:
            print(f"❌ Error applying migration: {e}")

if __name__ == "__main__":
    migrate()
