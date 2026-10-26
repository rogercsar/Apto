"""
Modelo de Auditoria - src/models/auditoria.py
Logging centralizado de eventos de segurança
"""
from datetime import datetime
from . import db
import logging

logger = logging.getLogger(__name__)

class AuditoriaLog(db.Model):
    """
    Registro de auditoria para eventos de segurança
    
    Rastreia:
    - Logins (sucesso/falha)
    - Logouts
    - Criação/deleção/modificação de dados
    - Mudanças de permissão
    - Acessos a recursos sensíveis
    """
    
    __tablename__ = 'auditoria_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    
    # Timestamp
    timestamp = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        index=True,
        nullable=False
    )
    
    # Usuário (se conhecido)
    usuario_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id'),
        nullable=True,
        index=True
    )
    usuario_email = db.Column(db.String(120), nullable=True, index=True)
    
    # Ação
    acao = db.Column(
        db.String(50),
        nullable=False,
        index=True  # Para queries rápidas por tipo de ação
    )
    # Exemplos: 'login', 'logout', 'criar_vaga', 'deletar_candidato', 'alterar_permissao'
    
    descricao = db.Column(db.String(255), nullable=True)
    
    # Recurso afetado
    recurso_tipo = db.Column(db.String(50), index=True)
    # Exemplos: 'Usuario', 'Vaga', 'Candidato', 'Empresa'
    
    recurso_id = db.Column(db.Integer, index=True)
    
    # Resultado da ação
    resultado = db.Column(
        db.String(20),
        nullable=False,
        index=True
    )
    # 'sucesso', 'falha', 'erro', 'bloqueado'
    
    mensagem_erro = db.Column(db.String(500), nullable=True)
    
    # Origem da requisição
    ip_origem = db.Column(db.String(45), nullable=False, index=True)
    # IPv4: até 15 chars, IPv6: até 45 chars
    
    user_agent = db.Column(db.String(500), nullable=True)
    
    # Dados adicionais (JSON)
    dados = db.Column(db.JSON, nullable=True)
    # Armazenar contexto: email tentado, numero de tentativas, etc
    
    def __repr__(self):
        return (
            f'<AuditoriaLog {self.acao} '
            f'user={self.usuario_email or "unknown"} '
            f'at {self.timestamp.isoformat()}>'
        )
    
    def to_dict(self):
        """Serializa para JSON"""
        return {
            'id': self.id,
            'timestamp': self.timestamp.isoformat(),
            'usuario_id': self.usuario_id,
            'usuario_email': self.usuario_email,
            'acao': self.acao,
            'descricao': self.descricao,
            'recurso_tipo': self.recurso_tipo,
            'recurso_id': self.recurso_id,
            'resultado': self.resultado,
            'ip_origem': self.ip_origem,
            'dados': self.dados
        }

# ==================== SERVIÇO DE AUDITORIA ====================

class AuditoriaService:
    """Serviço centralizado para registro de eventos de auditoria"""
    
    @staticmethod
    def registrar(
        acao,
        resultado='sucesso',
        usuario_id=None,
        usuario_email=None,
        recurso_tipo=None,
        recurso_id=None,
        descricao=None,
        mensagem_erro=None,
        dados=None,
        ip_origem=None,
        user_agent=None
    ):
        """
        Registra evento de auditoria no banco de dados
        
        Args:
            acao (str): Tipo de ação ('login', 'criar_vaga', etc)
            resultado (str): 'sucesso', 'falha', 'erro', 'bloqueado'
            usuario_id (int): ID do usuário (None se login falho)
            usuario_email (str): Email do usuário
            recurso_tipo (str): Tipo de recurso afetado ('Usuario', 'Vaga', etc)
            recurso_id (int): ID do recurso
            descricao (str): Descrição amigável da ação
            mensagem_erro (str): Mensagem de erro (se falhou)
            dados (dict): Contexto adicional (JSON)
            ip_origem (str): IP de origem (preenchido automaticamente se None)
            user_agent (str): User-Agent do navegador (preenchido automaticamente se None)
        
        Returns:
            AuditoriaLog: Registro criado
        
        Example:
            AuditoriaService.registrar(
                acao='login',
                resultado='sucesso',
                usuario_id=123,
                usuario_email='user@example.com',
                recurso_tipo='Usuario',
                recurso_id=123
            )
        """
        from flask import request, has_request_context
        
        # Preencher IP e User-Agent automaticamente se estiver em contexto Flask
        if has_request_context():
            if ip_origem is None:
                ip_origem = request.remote_addr or 'desconhecido'
            
            if user_agent is None:
                user_agent = request.headers.get('User-Agent', '')[:500]
        
        log = AuditoriaLog(
            acao=acao,
            resultado=resultado,
            usuario_id=usuario_id,
            usuario_email=usuario_email,
            recurso_tipo=recurso_tipo,
            recurso_id=recurso_id,
            descricao=descricao,
            mensagem_erro=mensagem_erro,
            ip_origem=ip_origem or 'desconhecido',
            user_agent=user_agent,
            dados=dados or {}
        )
        
        db.session.add(log)
        db.session.commit()
        
        logger.info(
            f"[AUDIT] {acao} - {resultado} - "
            f"user={usuario_email or 'unknown'} - "
            f"ip={ip_origem}"
        )
        
        return log
    
    @staticmethod
    def registrar_login_sucesso(usuario_id, usuario_email):
        """Registra login bem-sucedido"""
        return AuditoriaService.registrar(
            acao='login',
            resultado='sucesso',
            usuario_id=usuario_id,
            usuario_email=usuario_email,
            recurso_tipo='Usuario',
            recurso_id=usuario_id,
            descricao='Login bem-sucedido'
        )
    
    @staticmethod
    def registrar_login_falha(usuario_email, motivo='credenciais_invalidas'):
        """Registra tentativa de login falhada"""
        return AuditoriaService.registrar(
            acao='login',
            resultado='falha',
            usuario_email=usuario_email,
            recurso_tipo='Usuario',
            descricao='Tentativa de login falhada',
            dados={'motivo': motivo}
        )
    
    @staticmethod
    def registrar_logout(usuario_id, usuario_email):
        """Registra logout"""
        return AuditoriaService.registrar(
            acao='logout',
            resultado='sucesso',
            usuario_id=usuario_id,
            usuario_email=usuario_email,
            recurso_tipo='Usuario',
            recurso_id=usuario_id
        )
    
    @staticmethod
    def registrar_criacao(usuario_id, usuario_email, recurso_tipo, recurso_id, dados=None):
        """Registra criação de recurso"""
        return AuditoriaService.registrar(
            acao='criar',
            resultado='sucesso',
            usuario_id=usuario_id,
            usuario_email=usuario_email,
            recurso_tipo=recurso_tipo,
            recurso_id=recurso_id,
            descricao=f'Criou {recurso_tipo.lower()} #{recurso_id}',
            dados=dados
        )
    
    @staticmethod
    def registrar_delecao(usuario_id, usuario_email, recurso_tipo, recurso_id):
        """Registra deleção de recurso"""
        return AuditoriaService.registrar(
            acao='deletar',
            resultado='sucesso',
            usuario_id=usuario_id,
            usuario_email=usuario_email,
            recurso_tipo=recurso_tipo,
            recurso_id=recurso_id,
            descricao=f'Deletou {recurso_tipo.lower()} #{recurso_id}'
        )
    
    @staticmethod
    def registrar_acesso_negado(usuario_id, usuario_email, recurso_tipo, recurso_id, motivo):
        """Registra tentativa de acesso negado"""
        return AuditoriaService.registrar(
            acao='acesso_negado',
            resultado='bloqueado',
            usuario_id=usuario_id,
            usuario_email=usuario_email,
            recurso_tipo=recurso_tipo,
            recurso_id=recurso_id,
            descricao='Tentativa de acesso negada',
            dados={'motivo': motivo}
        )
