import sys
from src.main import app
from src.models import db, Vaga

with app.app_context():
    vaga = Vaga.query.get(8)
    if vaga:
        data = vaga.to_dict()
        val = data.get('total_candidatos')
        print(f"RESULTADO_FINAL_TOTAL: {val}")
    else:
        print("VAGA_NAO_ENCONTRADA")
    sys.stdout.flush()
