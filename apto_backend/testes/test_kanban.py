import sys
sys.path.insert(0, '.')
from app import app
from src.models import Vaga, CandidatoVaga
from src.schemas import KanbanSchema

with app.app_context():
    try:
        vaga = Vaga.query.filter_by(id=1).first()
        if not vaga:
            print('No vaga found')
            sys.exit(0)
        
        print('[1] Testing Vaga.to_dict()...')
        d = vaga.to_dict()
        print('    OK')
        
        print('[2] Testing CandidatoVaga cards...')
        cvs = CandidatoVaga.query.filter_by(vaga_id=1).all()
        for cv in cvs:
            card = cv.to_card_dict()
        print(f'    OK - {len(cvs)} cards')
        
        print('[3] Testing Kanban full structure...')
        from src.services import VagaService
        kanban = VagaService.obter_kanban_vaga(1)
        schema = KanbanSchema()
        resultado = schema.dump(kanban)
        print('    OK')
        print(f'    - Colunas: {len(resultado.get("colunas", []))}')
        print(f'    - Total: {resultado.get("total_candidaturas", 0)}')
        print('[SUCCESS] All serializations work')
    except Exception as e:
        import traceback
        print(f'[ERROR] {e}')
        traceback.print_exc()
