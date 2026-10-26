"""
Modelo para Etapas do Processo Seletivo, Fluxos e Entrevistas.
Conforme doc.txt seções 4 e 6.3.
"""
from datetime import datetime
from sqlalchemy import String, DateTime, Text, Integer, Enum, Boolean
from enum import Enum as PyEnum
from . import db


class TipoEtapaEnum(PyEnum):
    """Tipos de etapa padrão conforme doc.txt seção 4.2"""
    TRIAGEM = "TRIAGEM"
    ENTREVISTA_RH = "ENTREVISTA_RH"
    ENTREVISTA_GESTOR = "ENTREVISTA_GESTOR"
    TESTE_TECNICO = "TESTE_TECNICO"
    DINAMICA_GRUPO = "DINAMICA_GRUPO"
    ENTREVISTA_FINAL = "ENTREVISTA_FINAL"  # Entrevista Final / Board
    PROPOSTA = "PROPOSTA"  # Proposta / Oferta
    ADMISSAO = "ADMISSAO"
    PERSONALIZADA = "PERSONALIZADA"  # Etapas personalizadas


class StatusEtapaEnum(PyEnum):
    PENDENTE = "PENDENTE"
    EM_PROGRESSO = "EM_PROGRESSO"
    CONCLUIDA = "CONCLUIDA"
    CANCELADA = "CANCELADA"


class FluxoEtapas(db.Model):
    """
    Modelo para Fluxos de Etapas reutilizáveis (doc.txt seção 4.1).
    O usuário pode criar quantos modelos de fluxo desejar, nomeá-los
    e definir as etapas que o compõem. Cada fluxo pode ser vinculado
    a uma ou mais vagas.
    """
    __tablename__ = 'fluxos_etapas'

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(String(255), nullable=False, index=True)  # Ex: Fluxo Comercial, Fluxo Técnico
    descricao = db.Column(Text, nullable=True)
    status = db.Column(String(20), nullable=False, default='ATIVO')  # ATIVO, INATIVO
    
    # Vínculo com empresa filial (doc.txt 4.1)
    # Cada fluxo pode ter responsáveis por filial/unidade
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    empresa_filial_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=True, index=True)
    
    # Etapas do fluxo (JSON com definição das etapas)
    # Formato: [{"ordem": 1, "tipo": "TRIAGEM", "titulo": "Triagem de CVs", "descricao": "...", "responsavel_tipo": "ANALISTA"}, ...]
    etapas_json = db.Column(Text, nullable=True)
    
    # Auditoria
    criado_por = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos
    etapas = db.relationship('EtapaFluxoModelo', backref='fluxo', lazy=True, cascade='all, delete-orphan', order_by='EtapaFluxoModelo.ordem')
    empresa = db.relationship('Empresa', foreign_keys=[empresa_id], lazy=True)
    empresa_filial = db.relationship('Empresa', foreign_keys=[empresa_filial_id], lazy=True)

    def __repr__(self):
        return f'<FluxoEtapas {self.nome}>'

    def to_dict(self):
        return {
            'id': self.id,
            'nome': self.nome,
            'descricao': self.descricao,
            'status': self.status,
            'empresa_id': self.empresa_id,
            'empresa_filial_id': self.empresa_filial_id,
            'empresa_nome': self.empresa.nome if self.empresa else None,
            'empresa_tipo': self.empresa.tipo.value if self.empresa and self.empresa.tipo else None,
            'empresa_filial_nome': self.empresa_filial.nome if self.empresa_filial else None,
            'empresa_filial_tipo': self.empresa_filial.tipo.value if self.empresa_filial and self.empresa_filial.tipo else None,
            'etapas': [e.to_dict() for e in self.etapas],
            'total_vagas_vinculadas': len(self.vagas_vinculadas) if hasattr(self, 'vagas_vinculadas') else 0,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
        }


class EtapaFluxoModelo(db.Model):
    """
    Etapas que compõem um fluxo modelo (template).
    Quando o fluxo é vinculado a uma vaga, essas etapas são copiadas
    para EtapaProcesso da vaga.
    """
    __tablename__ = 'etapas_fluxo_modelo'

    id = db.Column(db.Integer, primary_key=True)
    fluxo_id = db.Column(db.Integer, db.ForeignKey('fluxos_etapas.id'), nullable=False, index=True)
    tipo_etapa = db.Column(db.Enum(TipoEtapaEnum), nullable=False)
    ordem = db.Column(Integer, nullable=False)
    titulo = db.Column(String(255), nullable=False)
    descricao = db.Column(Text, nullable=True)
    responsavel_tipo = db.Column(String(255), nullable=True)  # ANALISTA, DECISOR, ou nomes separados por vírgula
    duracao_estimada = db.Column(Integer, nullable=True)  # em minutos
    sub_etapas = db.Column(Text, nullable=True)  # JSON com subetapas
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)

    def __repr__(self):
        return f'<EtapaFluxoModelo {self.titulo} (ordem={self.ordem})>'

    def to_dict(self):
        import json
        return {
            'id': self.id,
            'fluxo_id': self.fluxo_id,
            'tipo_etapa': self.tipo_etapa.value if self.tipo_etapa else None,
            'ordem': self.ordem,
            'titulo': self.titulo,
            'descricao': self.descricao,
            'responsavel_tipo': self.responsavel_tipo,
            'duracao_estimada': self.duracao_estimada,
            'sub_etapas': json.loads(self.sub_etapas) if self.sub_etapas and isinstance(self.sub_etapas, str) else (self.sub_etapas if self.sub_etapas else []),
        }

class EtapaProcesso(db.Model):
    """
    Modelo para representar as etapas do processo seletivo
    """
    __tablename__ = 'etapas_processo'

    id = db.Column(db.Integer, primary_key=True)
    vaga_id = db.Column(db.Integer, db.ForeignKey('vagas.id'), nullable=False, index=True)
    tipo_etapa = db.Column(db.Enum(TipoEtapaEnum), nullable=False)
    ordem = db.Column(Integer, nullable=False)  # Ordem de execução
    titulo = db.Column(String(255), nullable=False)
    descricao = db.Column(Text, nullable=True)
    
    # Origem do fluxo modelo (doc.txt 4.3)
    fluxo_origem_id = db.Column(db.Integer, db.ForeignKey('fluxos_etapas.id'), nullable=True)  # De qual fluxo modelo veio
    
    # Responsabilidades
    responsavel_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    responsavel_info = db.Column(db.Text, nullable=True)  # Nomes ou IDs de múltiplos responsáveis (separados por vírgula)
    
    # Configurações
    criterios_avanço = db.Column(Text, nullable=True)  # JSON com critérios
    duracao_estimada = db.Column(Integer, nullable=True)  # em minutos
    sub_etapas = db.Column(Text, nullable=True)  # JSON com subetapas
    
    # Auditoria
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos
    entrevistas = db.relationship('Entrevista', backref='etapa', lazy=True, cascade='all, delete-orphan')

    def __repr__(self):
        return f'<EtapaProcesso {self.tipo_etapa.value}>'

    def to_dict(self):
        import json
        from src.models.candidato import CandidatoVaga
        count = CandidatoVaga.query.filter_by(vaga_id=self.vaga_id, etapa_atual_id=self.id).count()
        
        return {
            'id': self.id,
            'vaga_id': self.vaga_id,
            'tipo_etapa': self.tipo_etapa.value if self.tipo_etapa else None,
            'ordem': self.ordem,
            'titulo': self.titulo,
            'descricao': self.descricao,
            'responsavel_id': self.responsavel_id,
            'responsavel_info': self.responsavel_info,
            'duracao_estimada': self.duracao_estimada,
            'sub_etapas': json.loads(self.sub_etapas) if self.sub_etapas and isinstance(self.sub_etapas, str) else (self.sub_etapas if self.sub_etapas else []),
            'total_candidatos': count,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
        }


class Entrevista(db.Model):
    """
    Modelo para representar entrevistas com candidatos
    """
    __tablename__ = 'entrevistas'

    id = db.Column(db.Integer, primary_key=True)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False, index=True)
    etapa_id = db.Column(db.Integer, db.ForeignKey('etapas_processo.id'), nullable=False)
    
    # Roteiro
    roteiro_id = db.Column(db.Integer, db.ForeignKey('roteiros_entrevista.id'), nullable=True)
    
    # Agendamento
    data_agendada = db.Column(DateTime, nullable=True)
    data_realizada = db.Column(DateTime, nullable=True)
    duracao_minutos = db.Column(Integer, nullable=True)
    
    # Entrevistador
    entrevistador_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False)
    
    # Avaliação
    nota = db.Column(db.Float, nullable=True)  # 0-100
    feedback = db.Column(Text, nullable=True)
    recomendacao = db.Column(String(50), nullable=True)  # AVANCAR, REJEITAR, AGUARDAR
    
    # Status
    status = db.Column(db.Enum(StatusEtapaEnum), nullable=False, default=StatusEtapaEnum.PENDENTE)
    
    # Auditoria
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f'<Entrevista candidato_id={self.candidato_id}>'

    def to_dict(self):
        return {
            'id': self.id,
            'candidato_id': self.candidato_id,
            'etapa_id': self.etapa_id,
            'roteiro_id': self.roteiro_id,
            'data_agendada': self.data_agendada.isoformat() if self.data_agendada else None,
            'data_realizada': self.data_realizada.isoformat() if self.data_realizada else None,
            'duracao_minutos': self.duracao_minutos,
            'entrevistador_id': self.entrevistador_id,
            'nota': self.nota,
            'recomendacao': self.recomendacao,
            'status': self.status.value if self.status else None,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
        }


class RoteirEntrevista(db.Model):
    """
    Modelo para armazenar roteiros de entrevista estruturados
    """
    __tablename__ = 'roteiros_entrevista'

    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(String(255), nullable=False)
    descricao = db.Column(Text, nullable=True)
    tipo_entrevista = db.Column(String(100), nullable=False)  # COMPORTAMENTAL, TECNICA, MISTA
    
    # Perguntas (JSON)
    perguntas = db.Column(Text, nullable=False)  # JSON com formato:
    # [{ "id": 1, "pergunta": "...", "tipo": "aberta|fechada|multipla", "tempo_estimado": 5 }]
    
    # Configuração
    duracao_estimada = db.Column(Integer, nullable=True)  # em minutos
    criterios_avaliacao = db.Column(Text, nullable=True)  # JSON com critérios
    
    # Auditoria
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    criado_por = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f'<RoteirEntrevista {self.titulo}>'

    def to_dict(self):
        return {
            'id': self.id,
            'titulo': self.titulo,
            'descricao': self.descricao,
            'tipo_entrevista': self.tipo_entrevista,
            'duracao_estimada': self.duracao_estimada,
            'empresa_id': self.empresa_id,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
        }


class RespostaPerguntaEntrevista(db.Model):
    """
    Modelo para armazenar respostas às perguntas de entrevista
    """
    __tablename__ = 'respostas_perguntas_entrevista'

    id = db.Column(db.Integer, primary_key=True)
    entrevista_id = db.Column(db.Integer, db.ForeignKey('entrevistas.id'), nullable=False, index=True)
    pergunta_id = db.Column(Integer, nullable=False)  # Referência ao ID da pergunta no JSON
    resposta = db.Column(Text, nullable=True)
    tempo_resposta = db.Column(Integer, nullable=True)  # em segundos
    avaliacao_resposta = db.Column(Text, nullable=True)  # Anotações do entrevistador
    
    # Auditoria
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)

    def __repr__(self):
        return f'<RespostaPerguntaEntrevista entrevista_id={self.entrevista_id}>'

    def to_dict(self):
        return {
            'id': self.id,
            'entrevista_id': self.entrevista_id,
            'pergunta_id': self.pergunta_id,
            'resposta': self.resposta,
            'tempo_resposta': self.tempo_resposta,
            'avaliacao_resposta': self.avaliacao_resposta,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
        }
