"""
Modelo para Gestão de Tags de Ranqueamento.
Tags possuem nome e uma descrição com palavras-chave separadas por vírgula,
usadas para pontuar candidatos no ranqueamento.
"""
from datetime import datetime
from sqlalchemy import String, DateTime, Text, Integer
from . import db


# Tabela associativa Vaga <-> Tag (many-to-many)
vagas_tags = db.Table(
    'vagas_tags',
    db.Column('vaga_id', db.Integer, db.ForeignKey('vagas.id'), primary_key=True),
    db.Column('tag_id', db.Integer, db.ForeignKey('tags.id'), primary_key=True),
)


class Tag(db.Model):
    """
    Tag de ranqueamento. Cada tag possui um nome e uma descrição contendo
    palavras-chave separadas por vírgula. Essas palavras-chave são comparadas
    com a escolaridade e experiências do candidato na hora do ranqueamento.
    """
    __tablename__ = 'tags'

    id = db.Column(Integer, primary_key=True)
    nome = db.Column(String(100), nullable=False, index=True)
    # Palavras-chave separadas por vírgula, ex: "python, django, flask, rest api"
    descricao = db.Column(Text, nullable=True)

    # Multi-tenancy
    empresa_id = db.Column(Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)

    # Auditoria
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Vagas que usam esta tag
    vagas = db.relationship('Vaga', secondary=vagas_tags, back_populates='tags', lazy='dynamic')

    def __repr__(self):
        return f'<Tag {self.nome}>'

    def keywords(self):
        """Retorna lista normalizada de palavras-chave da descrição."""
        if not self.descricao:
            return []
        return [k.strip().lower() for k in self.descricao.split(',') if k.strip()]

    def to_dict(self):
        return {
            'id': self.id,
            'nome': self.nome,
            'descricao': self.descricao,
            'keywords': self.keywords(),
            'empresa_id': self.empresa_id,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
        }
