#!/usr/bin/env python
# Script para criar usuário ATS de teste

import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from src.main import app, db
from src.models import Usuario, Empresa, TipoUsuarioEnum
from datetime import date

try:
    with app.app_context():
        EMPRESA_NOME = 'Tech Company'
        EMPRESA_CNPJ = '00.000.000/0000-00'
        EMPRESA_EMAIL = 'empresa@example.com'

        # Evita violar constraint UNIQUE: primeiro busca por CNPJ, depois email e nome.
        empresa = Empresa.query.filter_by(cnpj=EMPRESA_CNPJ).first()
        if not empresa:
            empresa = Empresa.query.filter_by(email=EMPRESA_EMAIL).first()
        if not empresa:
            empresa = Empresa.query.filter_by(nome=EMPRESA_NOME).first()

        if not empresa:
            empresa = Empresa(
                nome=EMPRESA_NOME,
                cnpj=EMPRESA_CNPJ,
                email=EMPRESA_EMAIL,
                status='ATIVA'
            )
            db.session.add(empresa)
            db.session.flush()
            print("✅ Empresa criada")
        else:
            print(f"ℹ️  Empresa já existe (id={empresa.id}, cnpj={empresa.cnpj})")
        
        # Verificar se usuário já existe
        usuario_existente = Usuario.query.filter_by(email='eliane@skillset.com').first()
        if usuario_existente:
            if usuario_existente.empresa_id != empresa.id:
                usuario_existente.empresa_id = empresa.id
                print("ℹ️  Usuário já existia e foi vinculado à empresa correta")
            print("ℹ️  Usuário já existe: eliane@skillset.com")
        else:
            admin = Usuario(
                email='eliane@skillset.com',
                nome='Administrador',
                tipo_usuario=TipoUsuarioEnum.ADMINISTRADOR_ATS,
                empresa_id=empresa.id,
                ativo=True
            )
            admin.set_senha('admin123')
            db.session.add(admin)
            print('✅ Usuário criado: eliane@skillset.com / admin123')

        db.session.commit()
        
        print("\n🎉 Pronto para login!")
        print("📍 Acesse: http://localhost:5174")
        print("📧 Email: eliane@skillset.com")
        print("🔑 Senha: admin123")
        
except Exception as e:
    db.session.rollback()
    print(f"❌ Erro: {str(e)}")
    import traceback
    traceback.print_exc()
