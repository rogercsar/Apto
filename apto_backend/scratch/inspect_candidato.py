import sys
import json
from app import app, db
from src.models import Candidato

with app.app_context():
    candidates = Candidato.query.all()
    print(f"Total candidates: {len(candidates)}")
    for c in candidates:
        print(f"Candidate: {c.nome} (ID: {c.id})")
        print(f"  endereco: {repr(c.endereco)}")
        print(f"  cidade: {repr(c.cidade)}")
        print(f"  estado: {repr(c.estado)}")
        print(f"  anos_experiencia: {repr(c.anos_experiencia)}")
        print(f"  modalidade_trabalho: {repr(c.modalidade_trabalho)}")
        print(f"  tipo_contratacao: {repr(c.tipo_contratacao)}")
        print(f"  cnh: {repr(c.cnh)}")
        print(f"  disponibilidade_inicio: {repr(c.disponibilidade_inicio)}")
        print(f"  experiencias count: {len(c.experiencias) if c.experiencias else 0}")
        print(f"  escolaridade count: {len(c.escolaridade) if c.escolaridade else 0}")
        print(f"  competencias count: {len(c.competencias) if c.competencias else 0}")
        print(f"  teste_comportamental: {c.teste_comportamental is not None}")
        if c.teste_comportamental:
            print(f"    Raw content: {c.teste_comportamental[:200]}")
