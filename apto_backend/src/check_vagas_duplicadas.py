from src.main import app
from src.models import db, Vaga, CandidatoVaga

with app.app_context():
    vagas = Vaga.query.filter(Vaga.titulo.ilike('%teste teste (Cópia)%')).all()
    print(f"Encontradas {len(vagas)} vagas:")
    for v in vagas:
        cands = db.session.query(CandidatoVaga).filter_by(vaga_id=v.id).count()
        print(f"ID: {v.id} | CODIGO: {v.codigo} | CANDIDATOS: {cands} | STATUS: {v.status}")
