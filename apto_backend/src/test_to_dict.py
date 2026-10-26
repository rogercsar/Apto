from src.main import app
from src.models import db, Vaga

with app.app_context():
    vaga = Vaga.query.get(8)
    if vaga:
        data = vaga.to_dict()
        print(f"VAGA 8 DATA: {data}")
        print(f"total_candidatos: {data.get('total_candidatos')}")
    else:
        print("Vaga 8 não encontrada")
