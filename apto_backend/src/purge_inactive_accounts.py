"""
Script de Automação LGPD: Anonimização de Contas Inativas
Regra de Retenção: Contas sem acesso/login por mais de 3 anos (Cláusula 10.2 e 12.3 dos Termos de Uso).

Pode ser executado diretamente ou agendado no crontab / Windows Task Scheduler.
Exemplo de uso:
  python purge_inactive_accounts.py
  python purge_inactive_accounts.py --anos 3
"""

import sys
import os
import argparse

# Garante inclusão do diretório pai para importação do módulo src
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from src.main import app
from src.services.candidato_auth_service import CandidatoAuthService

def run_purge(anos: int = 3):
    print(f"============================================================")
    print(f"[LGPD JOB] Iniciando varredura de contas inativas (> {anos} anos)...")
    print(f"============================================================")
    
    with app.app_context():
        try:
            resultado = CandidatoAuthService.anonimizar_contas_inativas(anos=anos)
            print(f"[LGPD JOB] Sucesso: {resultado['mensagem']}")
            print(f"[LGPD JOB] Total de contas anonimizadas: {resultado['anonimizados']}")
            print(f"[LGPD JOB] Data/Hora de conclusão: {resultado['data_execucao']}")
        except Exception as e:
            print(f"[LGPD JOB] ❌ Erro ao executar anonimização: {e}")
            sys.exit(1)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Automação de Retenção e Anonimização LGPD (Contas Inativas)")
    parser.add_argument("--anos", type=int, default=3, help="Tempo de inatividade em anos para expiração (padrão: 3)")
    args = parser.parse_args()
    
    run_purge(anos=args.anos)
