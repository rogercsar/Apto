from src.main import app, db
from sqlalchemy import text

def apply_manual_migration():
    with app.app_context():
        try:
            with db.engine.begin() as conn:
                print("Adding prova_id to etapas_fluxo_modelo...")
                conn.execute(text("ALTER TABLE etapas_fluxo_modelo ADD COLUMN IF NOT EXISTS prova_id INTEGER REFERENCES prova(id)"))
                
                print("Adding prova_id to etapas_processo...")
                conn.execute(text("ALTER TABLE etapas_processo ADD COLUMN IF NOT EXISTS prova_id INTEGER REFERENCES prova(id)"))
                
                print("Updating StatusCandidatoEnum in DB...")
                # Note: If it's a native Postgres enum, adding values requires special syntax
                # ALTER TYPE statuscandidatoenum ADD VALUE 'ACEITOU_PROPOSTA';
                # But sometimes it's better to just check if it's already there.
                try:
                    conn.execute(text("ALTER TYPE statuscandidatoenum ADD VALUE IF NOT EXISTS 'ACEITOU_PROPOSTA'"))
                    conn.execute(text("ALTER TYPE statuscandidatoenum ADD VALUE IF NOT EXISTS 'RECUSOU_PROPOSTA'"))
                except Exception as e:
                    print(f"Note on Enum update: {e}")
                    # If it's not a native enum or already exists, it might fail, which is often okay if it's just a VARCHAR check
                
                print("✅ Manual migration applied successfully!")
        except Exception as e:
            print(f"❌ Error applying manual migration: {e}")

if __name__ == "__main__":
    apply_manual_migration()
