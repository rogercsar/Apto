import sys
import os

# Adiciona o diretório atual ao path
sys.path.append(os.getcwd())

from src.main import app
from src.models import db, Vaga

with app.app_context():
    print("Iniciando teste...")
    vaga = Vaga.query.get(8)
    if vaga:
        print(f"Vaga encontrada: {vaga.titulo}")
        try:
            data = vaga.to_dict()
            print(f"RESULTADO_FINAL_TOTAL: {data.get('total_candidatos')}")
        except Exception as e:
            print(f"Erro ao chamar to_dict: {e}")
    else:
        print("VAGA_NAO_ENCONTRADA")
    sys.stdout.flush()
