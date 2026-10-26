from src.main import app
from src.models import db, Candidato, CandidatoVaga, HistoricoMovimentacao
from datetime import datetime

def fix():
    with app.app_context():
        print("🚀 Iniciando correção de históricos ausentes...")
        candidates = Candidato.query.all()
        fixed_count = 0
        
        for c in candidates:
            for cv in c.candidaturas:
                m_count = HistoricoMovimentacao.query.filter_by(candidato_vaga_id=cv.id).count()
                if m_count == 0:
                    print(f"📦 Criando movimento inicial para {c.nome} (Vaga {cv.vaga_id})")
                    
                    historico = HistoricoMovimentacao(
                        candidato_id=c.id,
                        candidato_vaga_id=cv.id,
                        vaga_id=cv.vaga_id,
                        etapa_origem=None,
                        etapa_destino=cv.etapa_atual_nome or "Inscrição",
                        etapa_destino_id=cv.etapa_atual_id,
                        resultado="INSCRITO",
                        observacao="Correção de histórico: Candidatura inicial.",
                        responsavel_id=None, # Permitido agora
                        data_criacao=cv.data_inscricao or datetime.utcnow()
                    )
                    db.session.add(historico)
                    fixed_count += 1
        
        db.session.commit()
        print(f"✅ Sucesso! {fixed_count} registros de histórico criados.")

if __name__ == "__main__":
    fix()
