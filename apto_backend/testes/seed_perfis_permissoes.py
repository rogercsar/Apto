"""
Script para popular dados iniciais de permissões e perfis
"""
import sys
import os

# Adiciona a pasta raiz do projeto ao sys.path
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(current_dir, '..'))

from src.models import db, PermissaoAcesso, PerfilAcesso, PerfilPermissao
from src.main import app

# Permissões padrão do sistema
PERMISSOES_PADRAO = [
    # Vagas
    {'codigo': 'vagas.visualizar', 'descricao': 'Permite visualizar vagas publicadas'},
    {'codigo': 'vagas.criar', 'descricao': 'Permite criar novas vagas'},
    {'codigo': 'vagas.editar', 'descricao': 'Permite editar vagas existentes'},
    {'codigo': 'vagas.excluir', 'descricao': 'Permite excluir vagas'},

    # Modelos de Mensagens
    {'codigo': 'modelos_mensagens.visualizar', 'descricao': 'Permite visualizar modelos de mensagens'},
    {'codigo': 'modelos_mensagens.criar', 'descricao': 'Permite criar novos modelos de mensagens'},
    {'codigo': 'modelos_mensagens.editar', 'descricao': 'Permite editar modelos de mensagens existentes'},
    {'codigo': 'modelos_mensagens.excluir', 'descricao': 'Permite excluir modelos de mensagens'},
    
    # Candidatos
    {'codigo': 'candidatos.visualizar', 'descricao': 'Permite visualizar candidatos e suas informações'},
    {'codigo': 'candidatos.criar', 'descricao': 'Permite criar novos candidatos'},
    {'codigo': 'candidatos.editar', 'descricao': 'Permite editar dados dos candidatos'},
    {'codigo': 'candidatos.excluir', 'descricao': 'Permite excluir candidatos'},
    
    # Avaliações
    {'codigo': 'avaliacoes.visualizar', 'descricao': 'Permite visualizar avaliações de candidatos'},
    {'codigo': 'avaliacoes.criar', 'descricao': 'Permite criar novas avaliações'},
    {'codigo': 'avaliacoes.editar', 'descricao': 'Permite editar avaliações existentes'},
    
    # Empresas
    {'codigo': 'empresas.visualizar', 'descricao': 'Permite visualizar dados das empresas'},
    {'codigo': 'empresas.criar', 'descricao': 'Permite criar empresas'},
    {'codigo': 'empresas.editar', 'descricao': 'Permite editar dados das empresas'},
    {'codigo': 'empresas.excluir', 'descricao': 'Permite excluir empresas'},
    
    # Unidades
    {'codigo': 'unidades.visualizar', 'descricao': 'Permite visualizar unidades da empresa'},
    {'codigo': 'unidades.criar', 'descricao': 'Permite criar unidades da empresa'},
    {'codigo': 'unidades.editar', 'descricao': 'Permite editar dados das unidades'},
    {'codigo': 'unidades.excluir', 'descricao': 'Permite excluir unidades da empresa'},
    
    # Usuários
    {'codigo': 'usuarios.visualizar', 'descricao': 'Permite visualizar usuários do sistema'},
    {'codigo': 'usuarios.criar', 'descricao': 'Permite criar novos usuários'},
    {'codigo': 'usuarios.editar', 'descricao': 'Permite editar usuários existentes'},
    {'codigo': 'usuarios.excluir', 'descricao': 'Permite excluir usuários'},
    
    # Sistema
    {'codigo': 'dashboard.visualizar', 'descricao': 'Permite acessar o dashboard do sistema'},
    {'codigo': 'perfis.gerenciar', 'descricao': 'Permite criar e editar perfis de acesso'},
    {'codigo': 'acessos.gerenciar', 'descricao': 'Permite gerenciar acessos de usuários (perfis, permissões e escopos)'},
    {'codigo': 'auditoria.visualizar', 'descricao': 'Permite visualizar logs de auditoria'},
    
    # Fluxos
    {'codigo': 'fluxos.visualizar', 'descricao': 'Permite visualizar fluxos de etapas'},
    {'codigo': 'fluxos.editar', 'descricao': 'Permite editar fluxos de etapas'},
]

# Perfis padrão do sistema
PERFIS_PADRAO = [
    {
        'codigo': 'ADMIN_ATS',
        'nome': 'Administrador ATS',
        'descricao': 'Acesso total ao sistema ATS',
        'permissoes': [p['codigo'] for p in PERMISSOES_PADRAO]  # Todas as permissões
    },
    {
        'codigo': 'RECRUTADOR',
        'nome': 'Recrutador',
        'descricao': 'Gerencia vagas e candidatos',
        'permissoes': [
            'vagas.visualizar', 'vagas.criar', 'vagas.editar',
            'modelos_mensagens.visualizar', 'modelos_mensagens.criar', 'modelos_mensagens.editar',
            'candidatos.visualizar', 'candidatos.criar', 'candidatos.editar',
            'avaliacoes.visualizar', 'avaliacoes.criar', 'avaliacoes.editar',
            'dashboard.visualizar'
        ]
    },
    {
        'codigo': 'ANALISTA',
        'nome': 'Analista de Recrutamento',
        'descricao': 'Analisa candidatos e avaliações',
        'permissoes': [
            'vagas.visualizar',
            'modelos_mensagens.visualizar',
            'candidatos.visualizar', 'candidatos.criar', 'candidatos.editar',
            'avaliacoes.visualizar', 'avaliacoes.criar', 'avaliacoes.editar',
            'dashboard.visualizar'
        ]
    },
    {
        'codigo': 'GESTOR',
        'nome': 'Gestor de Recursos Humanos',
        'descricao': 'Gerencia vagas, candidatos e usuários',
        'permissoes': [
            'vagas.visualizar', 'vagas.criar', 'vagas.editar', 'vagas.excluir',
            'modelos_mensagens.visualizar', 'modelos_mensagens.criar', 'modelos_mensagens.editar', 'modelos_mensagens.excluir',
            'candidatos.visualizar', 'candidatos.criar', 'candidatos.editar', 'candidatos.excluir',
            'avaliacoes.visualizar', 'avaliacoes.criar', 'avaliacoes.editar',
            'empresas.visualizar', 'empresas.criar', 'empresas.editar', 'empresas.excluir',
            'unidades.visualizar', 'unidades.criar', 'unidades.editar', 'unidades.excluir',
            'usuarios.visualizar', 'usuarios.criar', 'usuarios.editar',
            'perfis.gerenciar', 'acessos.gerenciar',
            'dashboard.visualizar',
            'auditoria.visualizar'
        ]
    },
    {
        'codigo': 'LEITOR',
        'nome': 'Leitor de Dados',
        'descricao': 'Apenas visualiza dados (sem editar)',
        'permissoes': [
            'vagas.visualizar',
            'modelos_mensagens.visualizar',
            'candidatos.visualizar',
            'avaliacoes.visualizar',
            'empresas.visualizar',
            'unidades.visualizar',
            'usuarios.visualizar',
            'dashboard.visualizar'
        ]
    }
]


def seed_permissoes():
    """Popula permissões padrão no banco"""
    print("Inserindo permissões...")
    
    for perm_data in PERMISSOES_PADRAO:
        # Verificar se já existe
        existe = PermissaoAcesso.query.filter_by(codigo=perm_data['codigo']).first()
        if existe:
            print(f"  ✓ {perm_data['codigo']} já existe")
            continue
        
        perm = PermissaoAcesso(
            codigo=perm_data['codigo'],
            descricao=perm_data['descricao'],
            modulo=perm_data['codigo'].split('.')[0],  # Ex: vagas, candidatos, etc
            ativo=True
        )
        db.session.add(perm)
        print(f"  + {perm_data['codigo']}")
    
    db.session.commit()
    print("✅ Permissões inseridas com sucesso!")


def seed_perfis():
    """Popula perfis padrão com suas permissões"""
    print("\nInserindo perfis...")
    
    for perfil_data in PERFIS_PADRAO:
        # Verificar se já existe
        existe = PerfilAcesso.query.filter_by(codigo=perfil_data['codigo']).first()
        if existe:
            print(f"  ✓ {perfil_data['codigo']} já existe")
            continue
        
        perfil = PerfilAcesso(
            codigo=perfil_data['codigo'],
            nome=perfil_data['nome'],
            descricao=perfil_data['descricao'],
            ativo=True
        )
        db.session.add(perfil)
        db.session.flush()  # Para obter o ID
        
        # Vincular permissões
        for perm_codigo in perfil_data['permissoes']:
            perm = PermissaoAcesso.query.filter_by(codigo=perm_codigo).first()
            if perm:
                vinculo = PerfilPermissao(perfil_id=perfil.id, permissao_id=perm.id)
                db.session.add(vinculo)
        
        print(f"  + {perfil_data['codigo']} ({len(perfil_data['permissoes'])} perms)")
    
    db.session.commit()
    print("✅ Perfis inseridos com sucesso!")


if __name__ == '__main__':
    with app.app_context():
        try:
            print("🌱 Iniciando seed de dados...\n")
            seed_permissoes()
            seed_perfis()
            print("\n✨ Seed completo!")
        except Exception as e:
            print(f"\n❌ Erro: {e}")
            db.session.rollback()
            sys.exit(1)
