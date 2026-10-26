#!/usr/bin/env python3
"""Quick check if user empresa access data exists"""
import sys
from app import app, db
from src.models import Usuario, UsuarioEmpresaAcesso

with app.app_context():
    users = Usuario.query.all()
    total = UsuarioEmpresaAcesso.query.count()
    
    print(f"\n[CHECK] Total UsuarioEmpresaAcesso: {total}")
    for u in users:
        count = UsuarioEmpresaAcesso.query.filter_by(usuario_id=u.id).count()
        print(f"  {u.nome}: {count} acessos")
    
    if total == 0:
        print("\n⚠️  PROBLEMA: Nenhuma empresa acesso populada!")
        sys.exit(1)
    else:
        print("\n✓ Dados parecem estar OK")
        sys.exit(0)
