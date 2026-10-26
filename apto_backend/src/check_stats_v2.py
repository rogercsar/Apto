import os
import sys

# Adiciona o diretório atual ao path para garantir que 'src' seja importável
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from src.main import app
from src.models import db, CandidatoVaga, Vaga

with app.app_context():
    count = CandidatoVaga.query.count()
    print(f"TOTAL_CANDIDATURAS: {count}")
    
    vagas = Vaga.query.all()
    for v in vagas:
        cands_count = CandidatoVaga.query.filter_by(vaga_id=v.id).count()
        # Tenta pegar pelo relacionamento também para comparar
        try:
            rel_count = len(v.candidaturas)
        except Exception as e:
            rel_count = f"ERRO: {str(e)}"
        
        print(f"VAGA_ID: {v.id} | TITULO: {v.titulo} | QUERY_COUNT: {cands_count} | REL_COUNT: {rel_count}")
