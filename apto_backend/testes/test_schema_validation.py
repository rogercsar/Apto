import json
import sys
import os

# Adiciona o diretório do backend ao path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

# Configura as variáveis de ambiente necessárias para o import não quebrar
os.environ['SECRET_KEY'] = 'test-secret'
os.environ['JWT_SECRET'] = 'test-secret'
os.environ['DATABASE_URL'] = 'sqlite:///:memory:'

from src.schemas.candidato_schema import CandidatoUpdateSchema
from marshmallow import ValidationError

schema = CandidatoUpdateSchema()

# Payload simulando the frontend with empty fields
payload = {
    "nome": "Candidato Teste",
    "telefone": "11999999999",
    "anos_experiencia": "",
    "pretensao_salarial": "",
    "vaga_id": "",
    "disponibilidade_viagem": "",
    "banco_talentos": "",
    "possui_deficiencia": "",
    "linkedin": "",
    "portfolio": "",
    "github": "",
    "cidade": "",
    "estado": "",
    "cep": "",
}

try:
    result = schema.load(payload)
    print("SUCCESS")
    print(json.dumps(result, indent=2))
except ValidationError as err:
    print("VALIDATION ERROR")
    print(json.dumps(err.messages, indent=2))

print("\n--- TESTE 2: URLs sem esquema, data_nascimento e CPF ---")
payload2 = {
    "nome": "Candidato Teste 2",
    "telefone": "11999999999",
    "data_nascimento": "1995-10-15",
    "cpf": "12345678901",
    "linkedin": "linkedin.com/in/candidatoteste",
    "github": "github.com/candidatoteste",
    "portfolio": "http://meu-portfolio.com"
}

try:
    result2 = schema.load(payload2)
    print("SUCCESS")
    print(str(result2))
    assert result2["linkedin"] == "https://linkedin.com/in/candidatoteste", "LinkedIn URL não foi corrigido"
    assert result2["github"] == "https://github.com/candidatoteste", "GitHub URL não foi corrigido"
    assert result2["portfolio"] == "http://meu-portfolio.com", "Portfolio com esquema http alterado incorretamente"
    assert str(result2["data_nascimento"]) == "1995-10-15", "data_nascimento incorreta"
    assert result2["cpf"] == "12345678901", "CPF incorreto"
    print("✓ Todos os asserts passaram com sucesso!")
except ValidationError as err:
    print("VALIDATION ERROR")
    print(json.dumps(err.messages, indent=2))
except AssertionError as assert_err:
    print("ASSERTION ERROR:", assert_err)
