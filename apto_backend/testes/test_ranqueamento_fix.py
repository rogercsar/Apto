"""
Script para testar o novo comportamento do ranqueamento com penalizações.
Verifica se candidatos incompletos recebem scores mais baixos.
"""
import sys
sys.path.insert(0, '/DEV/rh_app/backend')

from src.models import Candidato, Vaga
from src.services.ranqueamento_service import RanqueamentoService

# Simulando candidato "comum" que só preencheu modalidade
class MockCandidato:
    anos_experiencia = None  # Não preencheu
    pretensao_salarial = None  # Não preencheu
    modalidade_trabalho = "remoto"
    nota_overall = None
    fit_cultural_score = None
    escolaridade = []

class MockVaga:
    anos_experiencia = 3
    salario_minimo = 3000
    salario_maximo = 5000
    jornada_trabalho = type('obj', (object,), {'value': 'remoto'})()
    nivel_escolaridade = type('obj', (object,), {'value': 'superior_completo'})()

# Teste 1: Candidato SEM experiência, SEM salário, COM modalidade=remoto
print("=" * 60)
print("TESTE 1: Candidato incompleto (só modalidade preenchida)")
print("=" * 60)

candidato1 = MockCandidato()
vaga1 = MockVaga()

score1, criterios1 = RanqueamentoService.calcular_match_final(candidato1, vaga1)

print(f"\n✓ Score Final: {score1}%")
print(f"✓ Esperado: ≤ 40% (cap por falta de experiência)")
print(f"✓ Critérios:")
for chave, dados in criterios1.items():
    print(f"   - {chave}: score={dados['score']}, peso={dados['peso']}%")

assert score1 <= 40.0, f"ERRO: Score {score1}% deveria ser ≤ 40%"
print("\n✅ TESTE 1 PASSOU!")

# Teste 2: Candidato COM experiência adequada
print("\n" + "=" * 60)
print("TESTE 2: Candidato completo (experiência + salário)")
print("=" * 60)

class MockCandidatoCompleto:
    anos_experiencia = 5  # Preenche, e é ≥ 3
    pretensao_salarial = 4000  # Preenche, e está na faixa
    modalidade_trabalho = "remoto"
    nota_overall = 85.0  # Tem avaliação
    fit_cultural_score = 80.0
    escolaridade = ["superior_completo"]

candidato2 = MockCandidatoCompleto()
score2, criterios2 = RanqueamentoService.calcular_match_final(candidato2, vaga1)

print(f"\n✓ Score Final: {score2}%")
print(f"✓ Esperado: > 80% (candidato bem qualificado)")
print(f"✓ Critérios:")
for chave, dados in criterios2.items():
    print(f"   - {chave}: score={dados['score']}, peso={dados['peso']}%")

assert score2 > 80.0, f"ERRO: Score {score2}% deveria ser > 80%"
print("\n✅ TESTE 2 PASSOU!")

print("\n" + "=" * 60)
print("✅ TODOS OS TESTES PASSARAM!")
print("=" * 60)
print("\nRESUMO:")
print(f"- Candidato incompleto: {score1}% (antes seria ~70%)")
print(f"- Candidato completo: {score2}% (continua alto, como esperado)")
