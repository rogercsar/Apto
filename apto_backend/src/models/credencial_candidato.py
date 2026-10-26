"""
Modelo para autenticação de candidatos (portal separado).
Armazena credenciais de login dos candidatos sem usar tabela de usuários.
"""
from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash, check_password_hash
import secrets
from . import db


class CredencialCandidato(db.Model):
    """
    Credenciais de autenticação para candidatos.
    Cada candidato pode ter um login separado para acessar seu portal.
    """
    __tablename__ = 'credencial_candidato'

    id = db.Column(db.Integer, primary_key=True)
    
    # Relacionamento com Candidato (1:1)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False, unique=True, index=True)
    
    # Email para login (pode ser diferente do email de contato)
    email_login = db.Column(db.String(255), nullable=False, unique=True, index=True)
    
    # Senha (hash)
    senha_hash = db.Column(db.String(255), nullable=False)
    
    # Status de ativação
    ativo = db.Column(db.Boolean, nullable=False, default=True, index=True)
    email_verificado = db.Column(db.Boolean, nullable=False, default=False)
    data_verificacao_email = db.Column(db.DateTime, nullable=True)
    
    # Token para recuperação de senha
    token_reset_senha = db.Column(db.String(255), nullable=True, unique=True)
    data_expiracao_reset = db.Column(db.DateTime, nullable=True)
    
    # Token para verificação de email
    token_verificacao_email = db.Column(db.String(255), nullable=True, unique=True)
    data_expiracao_verificacao = db.Column(db.DateTime, nullable=True)
    
    # Auditoria
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    data_ultimo_login = db.Column(db.DateTime, nullable=True)
    
    # Relacionamentos
    candidato = db.relationship('Candidato', backref=db.backref('credencial', uselist=False, cascade='all, delete-orphan'), lazy=True)

    def __repr__(self):
        return f'<CredencialCandidato candidato_id={self.candidato_id} email="{self.email_login}">'

    # ==================== PASSWORD ====================

    def definir_senha(self, senha_plana):
        """Define a senha com hash."""
        self.senha_hash = generate_password_hash(senha_plana, method='pbkdf2')

    def verificar_senha(self, senha_plana):
        """Verifica se a senha está correta."""
        return check_password_hash(self.senha_hash, senha_plana)

    # ==================== RESET DE SENHA ====================

    def gerar_token_reset_senha(self, expiracao_minutos=15):
        """Gera código OTP numérico de 6 dígitos para reset de senha."""
        # Código aleatório de 6 dígitos (000000 a 999999)
        self.token_reset_senha = f"{secrets.randbelow(1000000):06d}"
        self.data_expiracao_reset = datetime.utcnow() + timedelta(minutes=expiracao_minutos)
        return self.token_reset_senha

    def validar_token_reset_senha(self, token):
        """Valida se o token de reset é válido e não expirou."""
        if not self.token_reset_senha or not self.data_expiracao_reset:
            return False
        
        if self.token_reset_senha != token:
            return False
        
        if datetime.utcnow() > self.data_expiracao_reset:
            return False
        
        return True

    def consumir_token_reset_senha(self):
        """Limpa o token após uso."""
        self.token_reset_senha = None
        self.data_expiracao_reset = None

    # ==================== VERIFICAÇÃO DE EMAIL ====================

    def gerar_token_verificacao_email(self, expiracao_minutos=24*60):
        """Gera token para verificação de email com expiração."""
        self.token_verificacao_email = secrets.token_urlsafe(32)
        self.data_expiracao_verificacao = datetime.utcnow() + timedelta(minutes=expiracao_minutos)
        return self.token_verificacao_email

    def validar_token_verificacao_email(self, token):
        """Valida se o token de verificação é válido e não expirou."""
        if not self.token_verificacao_email or not self.data_expiracao_verificacao:
            return False
        
        if self.token_verificacao_email != token:
            return False
        
        if datetime.utcnow() > self.data_expiracao_verificacao:
            return False
        
        return True

    def consumir_token_verificacao_email(self):
        """Marca email como verificado e limpa o token."""
        self.email_verificado = True
        self.data_verificacao_email = datetime.utcnow()
        self.token_verificacao_email = None
        self.data_expiracao_verificacao = None

    # ==================== LOGIN ====================

    def registrar_login(self):
        """Registra o timestamp do último login."""
        self.data_ultimo_login = datetime.utcnow()

    # ==================== SERIALIZAÇÃO ====================

    def to_dict(self):
        """Serializa credencial (sem expor senha)."""
        return {
            'id': self.id,
            'candidato_id': self.candidato_id,
            'email_login': self.email_login,
            'ativo': self.ativo,
            'email_verificado': self.email_verificado,
            'data_verificacao_email': self.data_verificacao_email.isoformat() if self.data_verificacao_email else None,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
            'data_ultimo_login': self.data_ultimo_login.isoformat() if self.data_ultimo_login else None,
        }
