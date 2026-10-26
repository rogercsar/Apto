import sys
from unittest.mock import MagicMock

# Mock flask_migrate to avoid ModuleNotFoundError when running outside the virtualenv
sys.modules['flask_migrate'] = MagicMock()
sys.modules['flask_limiter'] = MagicMock()
sys.modules['flask_wtf'] = MagicMock()

import os
import json

# Adiciona o diretório raiz do backend ao path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import app
from src.routes.dashboard_ats import dashboard_geral
from src.models import Usuario

def test_dashboard_real():
    with app.app_context():
        # Obter o primeiro usuário para simular autenticação
        usuario = Usuario.query.first()
        if not usuario:
            print("No users found in database.")
            return
        
        print(f"Testing dashboard using user: {usuario.nome} (empresa_id={usuario.empresa_id})")
        
        # Vamos zombar obter_usuario_do_token para retornar este usuário
        import src.routes.dashboard_ats as db_ats
        original_obter_usuario = db_ats.obter_usuario_do_token
        db_ats.obter_usuario_do_token = lambda: usuario
        
        try:
            # Chamar a rota diretamente
            response, status_code = dashboard_geral()
            print(f"Status Code: {status_code}")
            
            data = response.get_json()
            if data:
                print("\nEvolucao Mensal:")
                print(json.dumps(data.get('evolucao_mensal'), indent=2, ensure_ascii=False))
            else:
                print("No data received or error:", response.get_data(as_text=True))
                
        finally:
            db_ats.obter_usuario_do_token = original_obter_usuario

if __name__ == '__main__':
    test_dashboard_real()
