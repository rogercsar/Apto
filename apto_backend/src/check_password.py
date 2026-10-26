import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from src.main import app
from src.models import db, Candidato, CredencialCandidato
from sqlalchemy import func

with app.app_context():
    email = "ROGERCSAR@OUTLOOK.COM"
    senha_teste = "Admin123"
    
    cred = CredencialCandidato.query.filter(func.upper(CredencialCandidato.email_login) == func.upper(email)).first()
    if not cred:
        print(f"Credencial {email} NÃO encontrada no banco.")
    else:
        print(f"Credencial encontrada: ID={cred.id}, EmailLogin={cred.email_login}, Ativo={cred.ativo}")
        is_correct = cred.verificar_senha(senha_teste)
        print(f"Senha '{senha_teste}' está correta? {is_correct}")
        
        # Let's inspect the hash structure
        print(f"Hash no banco: {cred.senha_hash}")
