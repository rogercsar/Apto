import os
import sys
from src.models import db

def create_seed_data():
    """Cria dados iniciais para o sistema"""
    print("🌱 Seed data bypass: modelos antigos foram removidos.")
    return

def clear_all_data():
    """Remove todos os dados do banco (cuidado!)"""
    print("🗑️  Clear data bypass: modelos antigos foram removidos.")
    return

if __name__ == "__main__":
    from src.main import app
    with app.app_context():
        create_seed_data()