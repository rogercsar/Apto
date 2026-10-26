"""
Modelo para templates de mensagens (email/mensagem) com placeholders.
"""
import json
from datetime import datetime

from sqlalchemy import String, DateTime, Text

from . import db


class ModeloMensagem(db.Model):
    """
    Template de mensagem por empresa.

    Placeholders no corpo usam o formato {{chave}}.
    Exemplo: "Ola {{candidato_nome}}, sua entrevista para {{vaga_titulo}}..."
    """
    __tablename__ = 'modelos_mensagem'

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(String(255), nullable=False, index=True)
    status = db.Column(String(20), nullable=False, default='ATIVO', index=True)
    descricao = db.Column(Text, nullable=False)  # corpo da mensagem
    tags_json = db.Column(Text, nullable=True)   # lista de placeholders detectados

    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    criado_por = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)

    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('empresa_id', 'nome', name='uq_modelos_mensagem_empresa_nome'),
    )

    def __repr__(self):
        return f'<ModeloMensagem {self.nome}>'

    @property
    def tags(self):
        if not self.tags_json:
            return []
        if isinstance(self.tags_json, list):
            return self.tags_json
        try:
            parsed = json.loads(self.tags_json)
            return parsed if isinstance(parsed, list) else []
        except (TypeError, ValueError):
            return []

    def set_tags(self, tags):
        tags = tags or []
        tags = [str(tag).strip() for tag in tags if str(tag).strip()]
        self.tags_json = json.dumps(sorted(set(tags)), ensure_ascii=False)

    def to_dict(self):
        return {
            'id': self.id,
            'nome': self.nome,
            'status': self.status,
            'descricao': self.descricao,
            'tags': self.tags,
            'empresa_id': self.empresa_id,
            'criado_por': self.criado_por,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
        }
