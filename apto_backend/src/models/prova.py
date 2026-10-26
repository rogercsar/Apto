from src.models import db
from datetime import datetime
from enum import Enum
import json


class TipoProvaEnum(Enum):
    OBJETIVA = "OBJETIVA"
    DESCRITIVA = "DESCRITIVA"
    MIXTA = "MIXTA"


class TipoPerguntaProvaEnum(Enum):
    MULTIPLA_ESCOLHA = "MULTIPLA_ESCOLHA"
    VERDADEIRO_FALSO = "VERDADEIRO_FALSO"
    ABERTA = "ABERTA"


class Prova(db.Model):
    """Modelo para Provas/Avaliações"""
    __tablename__ = 'prova'
    
    id = db.Column(db.Integer, primary_key=True)
    empresa_id = db.Column(db.Integer, nullable=False)
    titulo = db.Column(db.String(255), nullable=False)
    descricao = db.Column(db.Text)
    tipo = db.Column(db.String(50), default='OBJETIVA')  # OBJETIVA, DESCRITIVA, MIXTA
    status = db.Column(db.String(50), default='ATIVA')  # ATIVA, PAUSADA, FINALIZADA
    tempo_limite = db.Column(db.Integer)  # segundos, opcional
    pontuacao_minima = db.Column(db.Float, default=60.0)  # % mínima para passar
    data_criacao = db.Column(db.DateTime, default=datetime.utcnow)
    data_atualizacao = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos
    perguntas = db.relationship('PerguntaProva', back_populates='prova', cascade='all, delete-orphan')
    resultados = db.relationship('ResultadoProva', back_populates='prova', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'empresa_id': self.empresa_id,
            'titulo': self.titulo,
            'descricao': self.descricao,
            'tipo': self.tipo,
            'status': self.status,
            'tempo_limite': self.tempo_limite,
            'pontuacao_minima': self.pontuacao_minima,
            'perguntas': [p.to_dict() for p in self.perguntas],
            'total_perguntas': len(self.perguntas),
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
        }


class PerguntaProva(db.Model):
    """Modelo para Perguntas dentro de uma Prova"""
    __tablename__ = 'pergunta_prova'
    
    id = db.Column(db.Integer, primary_key=True)
    prova_id = db.Column(db.Integer, db.ForeignKey('prova.id'), nullable=False)
    texto = db.Column(db.Text, nullable=False)
    tipo = db.Column(db.String(50), default='MULTIPLA_ESCOLHA')  # TEXTO, MULTIPLA_ESCOLHA, VERDADEIRO_FALSO, ABERTA
    pontuacao = db.Column(db.Float, default=1.0)  # Quanto vale a pergunta
    ordem = db.Column(db.Integer)  # Ordem de exibição
    justificativa = db.Column(db.Text)  # Resposta/justificativa para perguntas abertas
    data_criacao = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relacionamentos
    prova = db.relationship('Prova', back_populates='perguntas')
    opcoes = db.relationship('OpcaoResposta', back_populates='pergunta', cascade='all, delete-orphan')
    respostas_usuario = db.relationship('RespostaUsuario', back_populates='pergunta', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'prova_id': self.prova_id,
            'texto': self.texto,
            'tipo': self.tipo,
            'pontuacao': self.pontuacao,
            'ordem': self.ordem,
            'justificativa': self.justificativa,
            'opcoes': [o.to_dict() for o in self.opcoes],
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
        }


class OpcaoResposta(db.Model):
    """Modelo para Opções de Resposta em Perguntas de Múltipla Escolha"""
    __tablename__ = 'opcao_resposta'
    
    id = db.Column(db.Integer, primary_key=True)
    pergunta_id = db.Column(db.Integer, db.ForeignKey('pergunta_prova.id'), nullable=False)
    texto = db.Column(db.Text, nullable=False)
    ordem = db.Column(db.Integer)
    eh_correta = db.Column(db.Boolean, default=False)  # Marca a resposta correta
    feedback = db.Column(db.Text)  # Feedback opcional para cada opção
    data_criacao = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relacionamentos
    pergunta = db.relationship('PerguntaProva', back_populates='opcoes')
    
    def to_dict(self):
        return {
            'id': self.id,
            'pergunta_id': self.pergunta_id,
            'texto': self.texto,
            'ordem': self.ordem,
            'eh_correta': self.eh_correta,
            'feedback': self.feedback,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
        }


class ResultadoProva(db.Model):
    """Modelo para Armazenar Resultados de Provas Respondidas"""
    __tablename__ = 'resultado_prova'
    
    id = db.Column(db.Integer, primary_key=True)
    prova_id = db.Column(db.Integer, db.ForeignKey('prova.id'), nullable=False)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False)
    pontuacao_total = db.Column(db.Float, default=0.0)
    percentual = db.Column(db.Float, default=0.0)  # Percentual de acerto
    passou = db.Column(db.Boolean)  # True se >= pontuacao_minima
    tempo_gasto = db.Column(db.Integer)  # segundos
    data_inicio = db.Column(db.DateTime, default=datetime.utcnow)
    data_finalizacao = db.Column(db.DateTime)
    
    # Relacionamentos
    prova = db.relationship('Prova', back_populates='resultados')
    respostas = db.relationship('RespostaUsuario', back_populates='resultado', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'prova_id': self.prova_id,
            'candidato_id': self.candidato_id,
            'pontuacao_total': self.pontuacao_total,
            'percentual': self.percentual,
            'passou': self.passou,
            'tempo_gasto': self.tempo_gasto,
            'data_inicio': self.data_inicio.isoformat() if self.data_inicio else None,
            'data_finalizacao': self.data_finalizacao.isoformat() if self.data_finalizacao else None,
            'respostas': [r.to_dict() for r in self.respostas],
        }


class RespostaUsuario(db.Model):
    """Modelo para Armazenar Respostas do Usuário em uma Prova"""
    __tablename__ = 'resposta_usuario'
    
    id = db.Column(db.Integer, primary_key=True)
    resultado_id = db.Column(db.Integer, db.ForeignKey('resultado_prova.id'), nullable=False)
    pergunta_id = db.Column(db.Integer, db.ForeignKey('pergunta_prova.id'), nullable=False)
    opcao_selecionada_id = db.Column(db.Integer, db.ForeignKey('opcao_resposta.id'))  # Para múltipla escolha
    resposta_texto = db.Column(db.Text)  # Para perguntas abertas
    esta_correta = db.Column(db.Boolean)  # True se acertou
    pontos_obtidos = db.Column(db.Float, default=0.0)
    data_resposta = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relacionamentos
    resultado = db.relationship('ResultadoProva', back_populates='respostas')
    pergunta = db.relationship('PerguntaProva', back_populates='respostas_usuario')
    opcao = db.relationship('OpcaoResposta')
    
    def to_dict(self):
        return {
            'id': self.id,
            'resultado_id': self.resultado_id,
            'pergunta_id': self.pergunta_id,
            'opcao_selecionada_id': self.opcao_selecionada_id,
            'resposta_texto': self.resposta_texto,
            'esta_correta': self.esta_correta,
            'pontos_obtidos': self.pontos_obtidos,
            'data_resposta': self.data_resposta.isoformat() if self.data_resposta else None,
        }
