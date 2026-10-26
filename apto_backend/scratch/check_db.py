import os
import sys
sys.path.insert(0, r"c:\DEV\rh_app\backend")
from dotenv import load_dotenv
load_dotenv(r"c:\DEV\rh_app\backend\.env")

from src.main import app
from src.models import db, ConversaChat

with app.app_context():
    print("Listing last 10 chat sessions:")
    conversas = ConversaChat.query.order_by(ConversaChat.id.desc()).limit(10).all()
    if not conversas:
        print("No chat sessions found.")
    for c in conversas:
        print(f"ID: {c.id} | Titulo: {c.titulo} | Empresa ID: {c.empresa_id} | Vaga ID: {c.vaga_id}")
