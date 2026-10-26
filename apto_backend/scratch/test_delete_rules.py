import os
import sys

# Add project root to sys.path to allow imports from src
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.abspath(os.path.join(current_dir, ".."))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

from src.main import app
from src.models import db, Vaga, Candidato, CandidatoVaga, StatusVagaEnum, RegimeTrabalhoEnum, TipoContratoEnum, JornadaTrabalhoEnum
from src.services.vaga_service import VagaService

def run_tests():
    print("Initializing test vaga deletion rules...")
    
    with app.app_context():
        # Get first company in DB to use for tests
        from src.models.empresa import Empresa
        empresa = Empresa.query.first()
        if not empresa:
            print("ERROR: No company found in DB to run tests.")
            return
        
        print(f"Using company: {empresa.nome} (ID: {empresa.id})")
        
        # Test Case 1: Delete a job with NO candidates
        print("\n--- TEST CASE 1: Delete job with no candidates ---")
        vaga1 = Vaga(
            titulo="Vaga Teste 1 (Sem Candidatos)",
            codigo="TEST-VAG-1",
            empresa_id=empresa.id,
            status=StatusVagaEnum.EM_ANDAMENTO,
            regime_trabalho=RegimeTrabalhoEnum.PRESENCIAL,
            tipo_contrato=TipoContratoEnum.CLT,
            jornada_trabalho=JornadaTrabalhoEnum.INTEGRAL
        )
        db.session.add(vaga1)
        db.session.commit()
        print(f"Created Vaga: ID {vaga1.id}, Status: {vaga1.status}")
        
        # Try to delete it
        try:
            VagaService.deletar_vaga(vaga1.id, empresa.id)
            print("SUCCESS: Vaga 1 deleted successfully.")
        except Exception as e:
            print(f"FAILED: Could not delete Vaga 1: {str(e)}")
            db.session.rollback()
            
        # Test Case 2: Delete active job WITH candidates (should be BLOCKED)
        print("\n--- TEST CASE 2: Delete active job with candidates (should be blocked) ---")
        vaga2 = Vaga(
            titulo="Vaga Teste 2 (Ativa com Candidatos)",
            codigo="TEST-VAG-2",
            empresa_id=empresa.id,
            status=StatusVagaEnum.EM_ANDAMENTO,
            regime_trabalho=RegimeTrabalhoEnum.PRESENCIAL,
            tipo_contrato=TipoContratoEnum.CLT,
            jornada_trabalho=JornadaTrabalhoEnum.INTEGRAL
        )
        db.session.add(vaga2)
        
        # Create a candidate
        candidato = Candidato(
            nome="Candidato Teste",
            email="candidato.teste@example.com",
            telefone="11999999999",
            empresa_id=empresa.id
        )
        db.session.add(candidato)
        db.session.flush() # get IDs
        
        # Link candidate to vaga
        link = CandidatoVaga(
            vaga_id=vaga2.id,
            candidato_id=candidato.id,
            status="INSCRITO"
        )
        db.session.add(link)
        db.session.commit()
        print(f"Created Vaga: ID {vaga2.id}, Status: {vaga2.status}")
        print(f"Created Candidate: ID {candidato.id}")
        print(f"Created Link: ID {link.id}")
        
        # Try to delete active vaga with candidates
        try:
            VagaService.deletar_vaga(vaga2.id, empresa.id)
            print("FAILED: Active vaga with candidates was deleted (this is a bug!).")
        except ValueError as e:
            print(f"SUCCESS: Deletion blocked as expected. Error message: {str(e)}")
            db.session.rollback()
        except Exception as e:
            print(f"FAILED: Unexpected error: {str(e)}")
            db.session.rollback()
            
        # Test Case 3: Delete completed job WITH candidates (should be ALLOWED)
        print("\n--- TEST CASE 3: Delete completed job with candidates (should be allowed) ---")
        # Change status of vaga2 to CONCLUIDA
        vaga2_id = vaga2.id
        db.session.add(vaga2) # re-merge to session
        vaga2.status = StatusVagaEnum.CONCLUIDA
        db.session.commit()
        print(f"Updated Vaga ID {vaga2_id} status to: {vaga2.status}")
        
        # Try to delete completed vaga with candidates
        try:
            VagaService.deletar_vaga(vaga2_id, empresa.id)
            print("SUCCESS: Completed vaga with candidates was deleted successfully.")
            
            # Verify database states
            # Vaga should be gone
            deleted_vaga = Vaga.query.get(vaga2_id)
            # Link should be gone (cascade delete)
            deleted_link = CandidatoVaga.query.filter_by(vaga_id=vaga2_id).first()
            # Candidate should still exist
            existing_candidato = Candidato.query.get(candidato.id)
            
            if deleted_vaga is None:
                print("Verification: Vaga is confirmed DELETED.")
            else:
                print("Verification FAILED: Vaga still exists in database!")
                
            if deleted_link is None:
                print("Verification: CandidatoVaga link is confirmed DELETED.")
            else:
                print("Verification FAILED: CandidatoVaga link still exists in database!")
                
            if existing_candidato is not None:
                print(f"Verification: Candidate {existing_candidato.nome} still EXISTS (as expected).")
            else:
                print("Verification FAILED: Candidate was deleted!")
                
        except Exception as e:
            print(f"FAILED: Could not delete completed Vaga: {str(e)}")
            db.session.rollback()
            
        # Cleanup candidate
        try:
            candidato_to_del = Candidato.query.get(candidato.id)
            if candidato_to_del:
                db.session.delete(candidato_to_del)
                db.session.commit()
                print("\nCleaned up test candidate.")
        except Exception as e:
            print(f"Cleanup failed: {str(e)}")
            db.session.rollback()

if __name__ == "__main__":
    run_tests()
