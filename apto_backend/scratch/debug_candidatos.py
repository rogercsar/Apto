from src.main import app
from src.models import db, CandidatoVaga, Candidato, Vaga

with app.app_context():
    vaga_id = 8
    vaga = Vaga.query.get(vaga_id)
    if not vaga:
        print(f"ERRO: Vaga {vaga_id} nao encontrada.")
    else:
        print(f"Vaga: {vaga.titulo} (ID: {vaga.id})")
        
        cvs = CandidatoVaga.query.filter_by(vaga_id=vaga_id).all()
        print(f"CandidatosVaga encontrados: {len(cvs)}")
        for cv in cvs:
            print(f"  - CV ID: {cv.id}, Candidato ID: {cv.candidato_id}, Status: {cv.status}")
