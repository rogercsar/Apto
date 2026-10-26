from datetime import datetime
from src.models import db

class ConversaChat(db.Model):
    """
    Modelo para armazenar sessões de conversa/chat com o agente de IA.
    """
    __tablename__ = 'conversas_chat'

    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(db.String(255), nullable=False, default="Nova conversa")
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False, index=True)
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    vaga_id = db.Column(db.Integer, db.ForeignKey('vagas.id'), nullable=True, index=True)

    # Relacionamentos
    mensagens = db.relationship('MensagemChat', backref='conversa', lazy=True, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'titulo': self.titulo,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'usuario_id': self.usuario_id,
            'empresa_id': self.empresa_id,
            'vaga_id': self.vaga_id
        }

class MensagemChat(db.Model):
    """
    Modelo para armazenar mensagens individuais dentro de uma sessão de conversa do chat.
    """
    __tablename__ = 'mensagens_chat'

    id = db.Column(db.Integer, primary_key=True)
    conversa_id = db.Column(db.Integer, db.ForeignKey('conversas_chat.id'), nullable=False, index=True)
    role = db.Column(db.String(50), nullable=False) # 'user', 'assistant', 'system'
    content = db.Column(db.Text, nullable=False)
    thought = db.Column(db.Text, nullable=True) # Para armazenar o raciocínio do ReAct
    data_criacao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'conversa_id': self.conversa_id,
            'role': self.role,
            'content': self.content,
            'thought': self.thought,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None
        }
