"""
Modelo para Avaliações (Fit Cultural, DISC, Testes Técnicos)
"""
from datetime import datetime
from sqlalchemy import String, DateTime, Text, Enum, Float, Boolean
from enum import Enum as PyEnum
from . import db

class TipoAvaliacaoEnum(PyEnum):
    FIT_CULTURAL = "FIT_CULTURAL"
    DISC = "DISC"
    TESTE_LOGICA = "TESTE_LOGICA"
    TESTE_PORTUGUES = "TESTE_PORTUGUES"
    TESTE_MATEMATICA = "TESTE_MATEMATICA"
    TESTE_INGLES = "TESTE_INGLES"
    TESTE_EXCEL = "TESTE_EXCEL"
    TESTE_CUSTOMIZADO = "TESTE_CUSTOMIZADO"
    ENTREVISTA_ESTRUTURADA = "ENTREVISTA_ESTRUTURADA"

class StatusAvaliacaoEnum(PyEnum):
    PENDENTE = "PENDENTE"
    EM_PROGRESSO = "EM_PROGRESSO"
    CONCLUIDA = "CONCLUIDA"
    CANCELADA = "CANCELADA"

class Avaliacao(db.Model):
    """
    Modelo para representar avaliações de candidatos
    """
    __tablename__ = 'avaliacoes'

    id = db.Column(db.Integer, primary_key=True)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False, index=True)
    tipo_avaliacao = db.Column(db.Enum(TipoAvaliacaoEnum), nullable=False, index=True)
    status = db.Column(db.Enum(StatusAvaliacaoEnum), nullable=False, default=StatusAvaliacaoEnum.PENDENTE)
    
    # Resultados
    score = db.Column(Float, nullable=True)  # 0-100
    resultado_texto = db.Column(Text, nullable=True)  # Para Fit Cultural, DISC, etc
    observacoes = db.Column(Text, nullable=True)
    
    # Timestamps
    data_envio = db.Column(DateTime, nullable=True)
    data_conclusao = db.Column(DateTime, nullable=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Auditoria
    avaliador_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    
    # Multi-tenancy
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)

    def __repr__(self):
        return f'<Avaliacao {self.tipo_avaliacao.value}>'

    def to_dict(self):
        return {
            'id': self.id,
            'candidato_id': self.candidato_id,
            'tipo_avaliacao': self.tipo_avaliacao.value if self.tipo_avaliacao else None,
            'status': self.status.value if self.status else None,
            'score': self.score,
            'resultado_texto': self.resultado_texto,
            'observacoes': self.observacoes,
            'data_envio': self.data_envio.isoformat() if self.data_envio else None,
            'data_conclusao': self.data_conclusao.isoformat() if self.data_conclusao else None,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'avaliador_id': self.avaliador_id,
            'empresa_id': self.empresa_id,
        }


class RoteiroCultural(db.Model):
    """
    Modelo para armazenar roteiros de Fit Cultural (questionários personalizáveis)
    """
    __tablename__ = 'roteiros_culturais'

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(String(255), nullable=False)
    descricao = db.Column(Text, nullable=True)
    perguntas = db.Column(Text, nullable=False)  # JSON stringificado com formato:
    # [{ "id": 1, "pergunta": "...", "tipo": "sim_nao|multipla_escolha|texto", "opcoes": [...] }]
    
    # Auditoria
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    criado_por = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f'<RoteiroCultural {self.nome}>'

    def to_dict(self):
        return {
            'id': self.id,
            'nome': self.nome,
            'descricao': self.descricao,
            'perguntas': self.perguntas,
            'empresa_id': self.empresa_id,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
        }


class RoteiroBibliotecaTestes(db.Model):
    """
    Modelo para armazenar testes pré-definidos (Lógica, Português, Matemática, Inglês, Excel)
    """
    __tablename__ = 'biblioteca_testes'

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(String(255), nullable=False, unique=True)
    tipo_teste = db.Column(String(100), nullable=False)  # LOGICA, PORTUGUES, MATEMATICA, INGLES, EXCEL, CUSTOMIZADO
    descricao = db.Column(Text, nullable=True)
    
    # Conteúdo do Teste (JSON)
    perguntas = db.Column(Text, nullable=False)  # JSON das perguntas
    tempo_limite = db.Column(db.Integer, nullable=True)  # em minutos
    
    # Configuração
    pontuacao_total = db.Column(Float, nullable=False, default=100.0)
    eh_customizada = db.Column(Boolean, nullable=False, default=False)
    
    # Auditoria
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=True)  # NULL para testes globais
    criado_por = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)

    def __repr__(self):
        return f'<BibliotecaTestes {self.nome}>'

    def to_dict(self):
        return {
            'id': self.id,
            'nome': self.nome,
            'tipo_teste': self.tipo_teste,
            'descricao': self.descricao,
            'tempo_limite': self.tempo_limite,
            'pontuacao_total': self.pontuacao_total,
            'eh_customizada': self.eh_customizada,
            'empresa_id': self.empresa_id,
        }
