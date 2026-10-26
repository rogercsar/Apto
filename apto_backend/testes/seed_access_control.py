"""
Script de carga inicial do sistema de controle de acesso.

Cria:
  - 4 ações padrão (visualizar, criar, editar, excluir)
  - 9 módulos padrão (usuarios, empresas, unidades, vagas, candidatos, avaliacoes, dashboard, acessos, auditoria)
  - 36 permissões (cruzamento 9 módulos × 4 ações)
  - 8 perfis base (ADMIN, ADMINISTRADOR_ATS, ANALISTA, DECISOR, CONVIDADO, PROFISSIONAL, RESPONSAVEL, SUPERADMIN)
  - Atribuição de perfis aos usuários existentes (se não tiverem perfil ainda)

Uso:
    cd backend
    python seed_access_control.py

Pode ser executado multiplas vezes sem duplicar dados (idempotente).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

os.environ.setdefault('DB_USER', 'postgres')
os.environ.setdefault('DB_PASS', 'sr3dxtwn56ZwJotkE7xu')
os.environ.setdefault('DB_NAME', 'postgres')
os.environ.setdefault('DB_HOST', '31.97.250.120')
os.environ.setdefault('DB_PORT', '3356')
os.environ.setdefault('SECRET_KEY', 'dev_secret_key_123')

from src.main import app, db
from src.services.access_control_service import AccessControlService

def main():
    with app.app_context():
        service = AccessControlService()

        print('=== Seed: Controle de Acesso ===')
        print()

        # 1. Bootstrap: cria permissoes, perfis e vinculos perfil<->permissao
        print('[1/3] Criando módulos, ações, permissões e perfis base...')
        service.bootstrap_defaults()
        print(f'      - {len(service.ACOES_PADRAO)} ações sincronizadas')
        print(f'      - {len(service.MODULOS_PADRAO)} módulos sincronizados')
        print(f'      - ~{len(service.ACOES_PADRAO) * len(service.MODULOS_PADRAO)} permissões geradas (módulo × ação)')
        print(f'      - {len(service.DEFAULT_PROFILE_PERMISSIONS)} perfis sincronizados')
        print()

        # 2. Mostrar resumo
        from src.models import ModuloSistema, AcaoPermissao, PerfilAcesso, PermissaoAcesso, PerfilPermissao

        modulos = ModuloSistema.query.filter_by(ativo=True).all()
        acoes = AcaoPermissao.query.filter_by(ativo=True).all()
        perfis = PerfilAcesso.query.filter_by(ativo=True).all()
        permissoes = PermissaoAcesso.query.filter_by(ativo=True).all()

        print('[2/3] Resumo do banco:')
        print(f'      Módulos ativos:    {len(modulos)}')
        print(f'      Ações ativas:      {len(acoes)}')
        print(f'      Permissoes ativas: {len(permissoes)}')
        print(f'      Perfis ativos:     {len(perfis)}')
        print()

        print('[3/3] Permissões por módulo:')
        for modulo in sorted(modulos, key=lambda m: m.ordem):
            perms = [p for p in permissoes if p.modulo_id == modulo.id]
            print(f'      {modulo.codigo:15s} -> {len(perms)} permissões')
            for perm in sorted(perms, key=lambda p: p.acao.ordem):
                print(f'          {perm.codigo}')
        print()

        # 4. Atribuir perfil aos usuarios existentes que nao tem perfil
        from src.models import Usuario, UsuarioPerfil

        usuarios_sem_perfil = (
            db.session.query(Usuario)
            .outerjoin(UsuarioPerfil, UsuarioPerfil.usuario_id == Usuario.id)
            .filter(UsuarioPerfil.id.is_(None))
            .all()
        )

        if usuarios_sem_perfil:
            print(f'[BONUS] {len(usuarios_sem_perfil)} usuario(s) sem perfil atribuido. Atribuindo conforme tipo_usuario...')
            for u in usuarios_sem_perfil:
                tipo_key = u.tipo_usuario.value if u.tipo_usuario else None
                if not tipo_key:
                    print(f'      SKIP {u.email} - sem tipo_usuario')
                    continue
                perfil = PerfilAcesso.query.filter_by(codigo=tipo_key, ativo=True).first()
                if not perfil:
                    print(f'      SKIP {u.email} - perfil "{tipo_key}" nao encontrado')
                    continue
                db.session.add(UsuarioPerfil(usuario_id=u.id, perfil_id=perfil.id))
                print(f'      {u.email:40s} -> perfil {perfil.codigo}')
            db.session.commit()
            print()
        else:
            print('[INFO] Todos os usuarios ja possuem perfil atribuido.')
            print()

        print('=== Seed concluido com sucesso! ===')


if __name__ == '__main__':
    main()
