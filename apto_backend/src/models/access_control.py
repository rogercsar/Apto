from datetime import datetime
from sqlalchemy import UniqueConstraint

from . import db


class PerfilAcesso(db.Model):
    __tablename__ = 'perfil_acesso'

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), nullable=False, unique=True, index=True)
    nome = db.Column(db.String(120), nullable=False)
    descricao = db.Column(db.Text, nullable=True)
    ativo = db.Column(db.Boolean, nullable=False, default=True)
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )


class PermissaoAcesso(db.Model):
    """Tabela de permissoes de acesso.

    Exemplos de codigo:
    - vagas.visualizar
    - modelos_mensagens.visualizar
    """
    __tablename__ = 'permissao_acesso'

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(120), nullable=False, unique=True, index=True)
    modulo = db.Column(db.String(50), nullable=True, index=True)
    descricao = db.Column(db.Text, nullable=True)
    ativo = db.Column(db.Boolean, nullable=False, default=True)
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)


class PerfilPermissao(db.Model):
    __tablename__ = 'perfil_permissao'

    id = db.Column(db.Integer, primary_key=True)
    perfil_id = db.Column(db.Integer, db.ForeignKey('perfil_acesso.id'), nullable=False, index=True)
    permissao_id = db.Column(db.Integer, db.ForeignKey('permissao_acesso.id'), nullable=False, index=True)
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('perfil_id', 'permissao_id', name='uq_perfil_permissao'),
    )


class UsuarioPerfil(db.Model):
    __tablename__ = 'usuario_perfil'

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False, index=True)
    perfil_id = db.Column(db.Integer, db.ForeignKey('perfil_acesso.id'), nullable=False, index=True)
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('usuario_id', 'perfil_id', name='uq_usuario_perfil'),
    )


class UsuarioPermissao(db.Model):
    __tablename__ = 'usuario_permissao'

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False, index=True)
    permissao_id = db.Column(db.Integer, db.ForeignKey('permissao_acesso.id'), nullable=False, index=True)
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('usuario_id', 'permissao_id', name='uq_usuario_permissao'),
    )


class UsuarioEmpresaAcesso(db.Model):
    __tablename__ = 'usuario_empresa_acesso'

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False, index=True)
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('usuario_id', 'empresa_id', name='uq_usuario_empresa_acesso'),
    )
    # Nota: UsuarioUnidadeAcesso foi consolidado aqui.
    # Use UsuarioEmpresaAcesso para ambos empresa-mãe e filiais/unidades com tipo='FILIAL' ou 'UNIDADE'


class AuditoriaAcesso(db.Model):
    __tablename__ = 'auditoria_acesso'

    id = db.Column(db.Integer, primary_key=True)
    ator_usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True, index=True)
    alvo_usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False, index=True)
    acao = db.Column(db.String(100), nullable=False, index=True)
    detalhes = db.Column(db.JSON, nullable=True)
    ip_origem = db.Column(db.String(64), nullable=True)
    user_agent = db.Column(db.String(255), nullable=True)
    data_evento = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, index=True)
