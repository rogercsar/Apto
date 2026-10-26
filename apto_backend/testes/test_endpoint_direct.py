#!/usr/bin/env python3
"""
Teste direto dos endpoints de acesso de usuario.

Este script evita chamar a funcao de view diretamente. Em vez disso,
usa o test_client do Flask com JWT valido para reproduzir o comportamento
real de uma requisicao HTTP.
"""
import json
import os

import jwt

from app import app
from src.models import Usuario


def gerar_token(usuario_id):
    secret = os.environ.get('JWT_SECRET', 'sua-chave-secreta-super-segura')
    return jwt.encode({'user_id': usuario_id}, secret, algorithm='HS256')


def imprimir_resposta(label, response):
    body_text = response.get_data(as_text=True)
    print(f"\n[{label}] status={response.status_code}")
    print(f"[{label}] content-type={response.content_type}")
    print(f"[{label}] content-length={response.headers.get('Content-Length')}")
    print(f"[{label}] body_length={len(body_text)}")
    print(f"[{label}] body_raw={body_text!r}")

    try:
        payload = response.get_json(silent=True)
    except Exception:
        payload = None

    print(f"[{label}] json={payload}")


def main():
    with app.app_context():
        print("\n[ROTAS] Mapeamento contendo 'acessos' e '/api/<path:path>':")
        for rule in sorted(app.url_map.iter_rules(), key=lambda r: r.rule):
            if 'acessos' in rule.rule or rule.rule == '/api/<path:path>':
                print(f"  {rule.rule}  methods={sorted(rule.methods)}  endpoint={rule.endpoint}")

        usuario = Usuario.query.order_by(Usuario.id.asc()).first()
        if not usuario:
            print("ERRO: nenhum usuario encontrado")
            raise SystemExit(1)

        print(f"Usuario teste: {usuario.nome} (id={usuario.id})")
        token = gerar_token(usuario.id)
        headers = {'Authorization': f'Bearer {token}'}

        with app.test_client() as client:
            resp_empresas = client.get('/api/usuario/acessos/empresas?t=1', headers=headers)
            imprimir_resposta('EMPRESAS', resp_empresas)

            resp_unidades = client.get('/api/usuario/acessos/unidades?t=1', headers=headers)
            imprimir_resposta('UNIDADES', resp_unidades)

            if resp_empresas.status_code == 200 and resp_unidades.status_code == 200:
                print("\nOK: ambos endpoints responderam HTTP 200")
            else:
                print("\nFALHA: algum endpoint nao respondeu HTTP 200")


if __name__ == '__main__':
    main()

