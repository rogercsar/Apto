import os
import sys

# Configure Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault('DB_USER', 'postgres')
os.environ.setdefault('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
os.environ.setdefault('DB_NAME', 'postgres')
os.environ.setdefault('DB_HOST', '31.97.250.120')
os.environ.setdefault('DB_PORT', '3356')
os.environ.setdefault('SECRET_KEY', 'dev_secret_key_123')

from app import app
from src.models import db, Candidato, Vaga, CandidatoVaga, Empresa, StatusCandidatoEnum, StatusVagaEnum
from src.services.candidato_service import CandidatoService

def main():
    print("=" * 60)
    print("INICIANDO VERIFICAÇÃO DE CANDIDATO MULTI-EMPRESA")
    print("=" * 60)

    with app.app_context():
        # 1. Encontrar ou criar duas empresas
        empresa_a = Empresa.query.filter_by(nome_fantasia="Empresa A Teste").first()
        if not empresa_a:
            empresa_a = Empresa(nome="Empresa A Teste", nome_fantasia="Empresa A Teste", cnpj="00000000000001", status="ATIVA")
            db.session.add(empresa_a)
            db.session.flush()
        
        empresa_b = Empresa.query.filter_by(nome_fantasia="Empresa B Teste").first()
        if not empresa_b:
            empresa_b = Empresa(nome="Empresa B Teste", nome_fantasia="Empresa B Teste", cnpj="00000000000002", status="ATIVA")
            db.session.add(empresa_b)
            db.session.flush()

        print(f"Empresa A: {empresa_a.nome_fantasia} (ID: {empresa_a.id})")
        print(f"Empresa B: {empresa_b.nome_fantasia} (ID: {empresa_b.id})")

        # 2. Criar uma vaga para Empresa A
        vaga = Vaga.query.filter_by(titulo="Vaga de Teste Empresa A", empresa_id=empresa_a.id).first()
        if not vaga:
            vaga = Vaga(
                titulo="Vaga de Teste Empresa A",
                codigo="VAG-TESTE-A",
                status=StatusVagaEnum.EM_ANDAMENTO,
                regime_trabalho="remoto",
                tipo_contrato="CLT",
                jornada_trabalho="INTEGRAL",
                empresa_id=empresa_a.id
            )
            db.session.add(vaga)
            db.session.flush()
        print(f"Vaga criada na Empresa A: {vaga.titulo} (ID: {vaga.id})")

        # 3. Criar candidato na Empresa B
        candidato = Candidato.query.filter_by(email="candidatocrossteste@example.com").first()
        if candidato:
            # Limpar candidaturas antigas
            CandidatoVaga.query.filter_by(candidato_id=candidato.id).delete()
            db.session.delete(candidato)
            db.session.flush()

        from datetime import date
        candidato = Candidato(
            nome="Candidato Cross Empresa",
            email="candidatocrossteste@example.com",
            telefone="11999999999",
            data_nascimento=date(1995, 5, 15),
            cpf="12345678901",
            empresa_id=empresa_b.id,
            status=StatusCandidatoEnum.INSCRITO
        )
        db.session.add(candidato)
        db.session.flush()
        print(f"Candidato criado na Empresa B: {candidato.nome} (ID: {candidato.id}, empresa_id: {candidato.empresa_id})")

        # 4. Vincular o candidato da Empresa B à Vaga da Empresa A
        candidatura = CandidatoVaga(
            candidato_id=candidato.id,
            vaga_id=vaga.id,
            status=StatusCandidatoEnum.TRIAGEM,
            etapa_atual_nome="Triagem",
            score_match=85.5
        )
        db.session.add(candidatura)
        db.session.commit()
        print(f"Candidatura vinculada: Candidato {candidato.id} -> Vaga {vaga.id} (Triagem)")

        # 5. Listar candidatos filtrando por Empresa A
        print("\n--- TESTE: Listando candidatos da Empresa A ---")
        filtros = {}
        candidatos_data = CandidatoService.listar_candidatos(filtros, empresa_id=empresa_a.id)
        
        candidatos_ids = [c.id for c in candidatos_data]
        print(f"IDs retornados para Empresa A: {candidatos_ids}")
        
        # Verificar se Candidato Cross Empresa está na lista
        assert candidato.id in candidatos_ids, "ERRO: O candidato da Empresa B não foi listado sob a Empresa A mesmo tendo se candidatado à vaga dela!"
        print("✅ OK: Candidato da Empresa B listado sob a Empresa A com sucesso.")

        # 6. Serializar e verificar se puxou os dados do contexto da Empresa A (ou seja, vaga da Empresa A)
        candidato_objeto = next(c for c in candidatos_data if c.id == candidato.id)
        serialized = candidato_objeto.to_dict()
        
        print("\nDados serializados do Candidato:")
        print(f"  - vaga_titulo: {serialized.get('vaga_titulo')}")
        print(f"  - status: {serialized.get('status')}")
        print(f"  - etapa_atual: {serialized.get('etapa_atual')}")

        assert serialized.get('vaga_titulo') == "Vaga de Teste Empresa A", f"ERRO: Vaga incorreta retornada! Esperado: Vaga de Teste Empresa A, Obtido: {serialized.get('vaga_titulo')}"
        assert serialized.get('status') == "TRIAGEM", f"ERRO: Status incorreto retornado! Esperado: TRIAGEM, Obtido: {serialized.get('status')}"
        assert serialized.get('etapa_atual') == "Triagem", f"ERRO: Etapa incorreta retornada! Esperado: Triagem, Obtido: {serialized.get('etapa_atual')}"
        print("✅ OK: Contexto de candidatura correto foi serializado.")

        # 7. Limpar banco
        print("\nLimpando banco de dados...")
        CandidatoVaga.query.filter_by(candidato_id=candidato.id).delete()
        db.session.delete(candidato)
        db.session.delete(vaga)
        db.session.delete(empresa_a)
        db.session.delete(empresa_b)
        db.session.commit()
        print("✅ OK: Banco limpo.")

    print("\n" + "=" * 60)
    print("VERIFICAÇÃO CONCLUÍDA COM SUCESSO!")
    print("=" * 60)

if __name__ == '__main__':
    main()
