from datetime import datetime
from enum import Enum
from . import db

class StatusTarefaEnum(Enum):
    PENDENTE = "Pendente"
    CONCLUIDA = "Concluída"
    EM_PROGRESSO = "Em Progresso"
    ATRASADA = "Atrasada"

class Tarefa(db.Model):
    __tablename__ = 'tarefas'

    id = db.Column(db.Integer, primary_key=True)
    
    # Foreign Keys
    paciente_id = db.Column(db.Integer, db.ForeignKey('pacientes.id'), nullable=False, index=True)
    profissional_id = db.Column(db.Integer, db.ForeignKey('profissionais.id'), nullable=False, index=True)
    
    # Dados da tarefa
    titulo = db.Column(db.String(200), nullable=False)
    descricao = db.Column(db.Text, nullable=True)
    instrucoes = db.Column(db.Text, nullable=True)  # Instruções detalhadas para o responsável
    
    # Status e conclusão
    status = db.Column(db.Enum(StatusTarefaEnum), default=StatusTarefaEnum.PENDENTE, nullable=False)
    concluida = db.Column(db.Boolean, default=False, nullable=False)
    descricao_conclusao = db.Column(db.Text, nullable=True)  # Descrição do responsável sobre a conclusão
    observacoes_responsavel = db.Column(db.Text, nullable=True)  # Observações adicionais
    
    # Datas
    data_criacao = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    data_vencimento = db.Column(db.DateTime, nullable=True)
    data_conclusao = db.Column(db.DateTime, nullable=True)
    
    # Multi-tenancy
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    
    # Relacionamentos
    paciente = db.relationship('Paciente', backref='tarefas')
    profissional = db.relationship('Profissional', backref='tarefas_criadas')
    anexos = db.relationship(
        'AnexoTarefa',
        back_populates='tarefa',
        lazy=True,
        cascade='all, delete-orphan'
    )

    def __repr__(self):
        return f'<Tarefa {self.titulo} - {self.status.value}>'

    def to_dict(self, incluir_anexos=False):
        dados = {
            'id': self.id,
            'paciente_id': self.paciente_id,
            'profissional_id': self.profissional_id,
            'titulo': self.titulo,
            'descricao': self.descricao,
            'instrucoes': self.instrucoes,
            'status': self.status.value,
            'concluida': self.concluida,
            'descricao_conclusao': self.descricao_conclusao,
            'observacoes_responsavel': self.observacoes_responsavel,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_vencimento': self.data_vencimento.isoformat() if self.data_vencimento else None,
            'data_conclusao': self.data_conclusao.isoformat() if self.data_conclusao else None,
            'empresa_id': self.empresa_id
        }
        
        if incluir_anexos:
            dados['anexos'] = [anexo.to_dict() for anexo in self.anexos]
        
        return dados
    
    def to_dict_completo(self):
        """Retorna dados completos da tarefa com informações do profissional e anexos"""
        return {
            'id': self.id,
            'paciente_id': self.paciente_id,
            'paciente_nome': self.paciente.nome if self.paciente else None,
            'profissional_id': self.profissional_id,
            'profissional_nome': self.profissional.nome if self.profissional else None,
            'profissional_especialidade': self.profissional.especialidade if self.profissional else None,
            'titulo': self.titulo,
            'descricao': self.descricao,
            'instrucoes': self.instrucoes,
            'status': self.status.value,
            'concluida': self.concluida,
            'descricao_conclusao': self.descricao_conclusao,
            'observacoes_responsavel': self.observacoes_responsavel,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_vencimento': self.data_vencimento.isoformat() if self.data_vencimento else None,
            'data_conclusao': self.data_conclusao.isoformat() if self.data_conclusao else None,
            'anexos': [anexo.to_dict() for anexo in self.anexos],
            'total_anexos': len(self.anexos)
        }
    
    def esta_atrasada(self):
        """Verifica se a tarefa está atrasada"""
        if self.concluida or not self.data_vencimento:
            return False
        return datetime.utcnow() > self.data_vencimento
