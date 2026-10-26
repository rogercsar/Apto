import sys
import json
from src.main import app
from src.models import db, Vaga

with app.app_context():
    # Simula o que a rota faz
    vagas = Vaga.query.all()
    resultado = [v.to_dict() for v in vagas]
    
    # Procura a vaga 8
    v8 = next((v for v in resultado if v['id'] == 8), None)
    if v8:
        print(f"VAGA 8 NO RESULTADO DA ROTA: {json.dumps(v8, indent=2)}")
    else:
        print("VAGA 8 NAO ENCONTRADA NO RESULTADO")
    
    sys.stdout.flush()
