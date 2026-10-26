import sys, os
sys.path.insert(0, '.')

# Usar o MESMO banco que o run.py
os.environ['DB_USER'] = 'postgres'
os.environ['DB_PASS'] = 'sr3dxtwn56ZwJotkE7xu'
os.environ['DB_NAME'] = 'postgres'
os.environ['DB_HOST'] = '31.97.250.120'
os.environ['DB_PORT'] = '3356'

from src.main import app, db
from src.models import Usuario, Empresa, TipoUsuarioEnum

with app.app_context():
    # Verificar se usuario existe
    u = Usuario.query.filter_by(email='admin@skillset.com').first()
    if u:
        print(f'Usuario encontrado: id={u.id}, email={u.email}, ativo={u.ativo}')
        result = u.verificar_senha('admin123')
        print(f'Verificar senha admin123: {result}')
    else:
        print('Usuario NAO encontrado! Criando...')
        # Buscar ou criar empresa
        empresa = Empresa.query.first()
        if not empresa:
            empresa = Empresa(nome='Tech Company', cnpj='00.000.000/0000-00', email='empresa@example.com', status='ATIVA')
            db.session.add(empresa)
            db.session.flush()
            print(f'Empresa criada: id={empresa.id}')
        else:
            print(f'Empresa existente: id={empresa.id}, nome={empresa.nome}')
        
        admin = Usuario(email='admin@skillset.com', nome='Administrador', tipo_usuario=TipoUsuarioEnum.ADMINISTRADOR_ATS, empresa_id=empresa.id, ativo=True)
        admin.set_senha('admin123')
        db.session.add(admin)
        db.session.commit()
        print('Usuario criado: admin@skillset.com / admin123')
