import sys
import os

# Adiciona o diretório raiz do backend ao path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from src.routes.dashboard_ats import normalizar_nome_etapa

def run_test():
    test_cases = [
        # (Original, Expected Normalized Key)
        ("Triagem de Currículos", "triagem curriculos"),
        ("Triagem de currículos", "triagem curriculos"),
        ("Entrevista com a Consultoria", "entrevista consultoria"),
        ("Entrevista com a consultoria", "entrevista consultoria"),
        ("Entrevista com consultoria", "entrevista consultoria"),
        ("Teste Técnico", "teste tecnico"),
        ("Analise Parecer pela Contratante", "analise parecer contratante"),
        ("Analise de parecer pela contratante", "analise parecer contratante"),
        ("Analise parecer pela contratante", "analise parecer contratante"),
        ("Entrevista com Gestor", "entrevista gestor"),
        ("Entrevista com o gestor", "entrevista gestor"),
        ("Entrevista Final / Board", "entrevista final board"),
        ("Entrevista com o Gestor/Contratante", "entrevista gestor contratante"),
        ("Proposta", "proposta"),
        ("Admissão", "admissao"),
        ("Proposta / Oferta", "proposta oferta")
    ]

    print("Running normalization tests...")
    success = True
    for original, expected in test_cases:
        normalized = normalizar_nome_etapa(original)
        if normalized == expected:
            print(f"[OK] Success: '{original}' -> '{normalized}'")
        else:
            print(f"[FAIL] Failed: '{original}' -> '{normalized}' (Expected: '{expected}')")
            success = False

    if success:
        print("\nAll tests passed successfully!")
        sys.exit(0)
    else:
        print("\nSome tests failed.")
        sys.exit(1)

if __name__ == '__main__':
    run_test()
