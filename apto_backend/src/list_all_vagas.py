from src.main import app
from src.models import db, Vaga, CandidatoVaga

with app.app_context():
    vagas = Vaga.query.all()
    print(f"Total de vagas no banco: {len(vagas)}")
    for v in vagas:
        cands = db.session.query(CandidatoVaga).filter_by(vaga_id=v.id).count()
        print(f"ID: {v.id} | TITULO: '{v.titulo}' | CODIGO: {v.codigo} | CANDIDATOS: {cands}")
