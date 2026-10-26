from src.app import create_app
from src.models import db, CandidatoVaga, Vaga

app = create_app()
with app.app_context():
    count = CandidatoVaga.query.count()
    print(f"Total CandidatoVaga: {count}")
    
    vagas_com_candidatos = db.session.query(CandidatoVaga.vaga_id).distinct().all()
    print(f"IDs de vagas com candidatos: {[v[0] for v in vagas_com_candidatos]}")
    
    for v_id in [v[0] for v in vagas_com_candidatos]:
        cands = CandidatoVaga.query.filter_by(vaga_id=v_id).count()
        vaga = Vaga.query.get(v_id)
        vaga_titulo = vaga.titulo if vaga else "N/A"
        print(f"Vaga {v_id} ({vaga_titulo}): {cands} candidatos")
