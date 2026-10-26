"""
Modelos para integração WhatsApp via Evolution API.
"""
from datetime import datetime
from sqlalchemy import String, DateTime, Text, Integer, ForeignKey
from . import db


class WhatsAppInstancia(db.Model):
    """Instância WhatsApp vinculada a uma empresa (via Evolution API)."""
    __tablename__ = 'whatsapp_instancias'

    id = db.Column(Integer, primary_key=True)
    empresa_id = db.Column(Integer, ForeignKey('empresa.id'), nullable=False, index=True)
    numero_telefone = db.Column(String(30), nullable=False)
    instance_name = db.Column(String(255), nullable=False, unique=True, index=True)
    status = db.Column(String(50), nullable=False, default='desconectado')
    evolution_data = db.Column(Text, nullable=True)  # JSON retornado pela Evolution API

    criado_por = db.Column(Integer, ForeignKey('usuarios.id'), nullable=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    empresa = db.relationship('Empresa', backref=db.backref('whatsapp_instancias', lazy='dynamic'))

    def __repr__(self):
        return f'<WhatsAppInstancia {self.instance_name}>'

    def __init__(self, **kwargs):
        for key, value in kwargs.items():
            setattr(self, key, value)

    def to_dict(self):
        return {
            'id': self.id,
            'empresa_id': self.empresa_id,
            'numero_telefone': self.numero_telefone,
            'instance_name': self.instance_name,
            'status': self.status,
            'criado_por': self.criado_por,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
        }


class WhatsAppMessageQueue(db.Model):
    """Fila de mensagens WhatsApp pendentes de envio."""
    __tablename__ = 'whatsapp_message_queue'

    id = db.Column(db.Integer, primary_key=True)
    instance_name = db.Column(db.String(255), nullable=False, index=True)
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    destination = db.Column(db.String(30), nullable=False)
    message = db.Column(db.Text, nullable=False)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=True, index=True)
    status = db.Column(db.String(50), nullable=False, default='pending')
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    # Relacionamentos
    empresa = db.relationship('Empresa', backref=db.backref('whatsapp_queue', lazy='dynamic'))
    candidato = db.relationship('Candidato', backref=db.backref('whatsapp_queue', lazy='dynamic'))

    def __init__(self, **kwargs):
        for key, value in kwargs.items():
            setattr(self, key, value)

    def to_dict(self):
        return {
            'id': self.id,
            'instance_name': self.instance_name,
            'empresa_id': self.empresa_id,
            'destination': self.destination,
            'message': self.message,
            'candidato_id': self.candidato_id,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class WhatsAppMessageHistory(db.Model):
    """Histórico de mensagens WhatsApp enviadas (com sucesso ou erro)."""
    __tablename__ = 'whatsapp_message_history'

    id = db.Column(db.Integer, primary_key=True)
    instance_name = db.Column(db.String(255), nullable=False, index=True)
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    destination = db.Column(db.String(30), nullable=False)
    message = db.Column(db.Text, nullable=False)
    sent_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    instance_number = db.Column(db.String(255), nullable=True)
    error = db.Column(db.Text, nullable=True)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=True, index=True)

    # Relacionamentos
    empresa = db.relationship('Empresa', backref=db.backref('whatsapp_history', lazy='dynamic'))
    candidato = db.relationship('Candidato', backref=db.backref('whatsapp_history', lazy='dynamic'))

    def __init__(self, **kwargs):
        for key, value in kwargs.items():
            setattr(self, key, value)

    def to_dict(self):
        return {
            'id': self.id,
            'instance_name': self.instance_name,
            'empresa_id': self.empresa_id,
            'destination': self.destination,
            'message': self.message,
            'sent_at': self.sent_at.isoformat() if self.sent_at else None,
            'instance_number': self.instance_number,
            'error': self.error,
            'candidato_id': self.candidato_id,
        }

