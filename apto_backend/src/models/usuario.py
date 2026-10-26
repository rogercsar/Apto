from datetime import date
from enum import Enum
from werkzeug.security import generate_password_hash, check_password_hash
from . import db

class TipoUsuarioEnum(Enum):
    SUPERADMIN = "SUPERADMIN"
    ADMIN = "ADMIN"
    PROFISSIONAL = "PROFISSIONAL"
    RESPONSAVEL = "RESPONSAVEL"
    # Perfis ATS
    ADMINISTRADOR_ATS = "ADMINISTRADOR_ATS"
    DECISOR = "DECISOR"
    ANALISTA = "ANALISTA"
    CONVIDADO = "CONVIDADO"

class Usuario(db.Model):
    __tablename__ = 'usuarios'
    
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    senha_hash = db.Column(db.String(255), nullable=False)
    nome = db.Column(db.String(100), nullable=False)
    tipo_usuario = db.Column(db.Enum(TipoUsuarioEnum), nullable=False)
    ativo = db.Column(db.Boolean, default=True, nullable=False)
    data_criacao = db.Column(db.Date, nullable=False, default=date.today)
    
    # Multi-tenancy - Hierarquia: MATRIZ > FILIAL > UNIDADE
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=True, index=True)
    empresa_filial_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=True, index=True)  # Filial ou Unidade
    
    # Empresa/Filial atualmente ATIVA (selecionada) para o usuário
    # Esse campo indica qual empresa o usuário está "olhando" no momento (via seletor frontend)
    empresa_id_ativa = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=True, index=True)
    
    # Relacionamentos
    empresa = db.relationship('Empresa', foreign_keys=[empresa_id], lazy=True)
    empresa_ativa = db.relationship('Empresa', foreign_keys=[empresa_id_ativa], lazy=True)
    acessos_empresa = db.relationship('UsuarioEmpresaAcesso', backref='usuario', lazy=True, cascade='all, delete-orphan')
    
    def __repr__(self):
        return f'<Usuario {self.email}>'
    
    def set_senha(self, senha):
        """Define a senha do usuário (com hash)"""
        self.senha_hash = generate_password_hash(senha)
    
    def verificar_senha(self, senha):
        """Verifica se a senha está correta"""
        return check_password_hash(self.senha_hash, senha)
    
    def to_dict(self):
        return {
            'id': self.id,
            'email': self.email,
            'nome': self.nome,
            'tipo_usuario': self.tipo_usuario.value if self.tipo_usuario else None,
            'ativo': self.ativo,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'empresa_id': self.empresa_id,
            'empresa_filial_id': self.empresa_filial_id,
            'empresa_filial_nome': self.empresa.nome if self.empresa else None,
            # Empresa ativa (selecionada no frontend)
            'empresa_id_ativa': self.empresa_id_ativa,
            'empresa_ativa_nome': self.empresa_ativa.nome if self.empresa_ativa else None,
        }
    
    def pode_editar_dados(self):
        """Verifica se o usuário pode editar dados do sistema"""
        return self.tipo_usuario in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]
    
    def pode_criar_planos(self):
        """Mantido por compatibilidade com o módulo clínico desativado."""
        return False
    
    def pode_registrar_progresso(self):
        """Mantido por compatibilidade com o módulo clínico desativado."""
        return False

