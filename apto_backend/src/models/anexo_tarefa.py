from datetime import datetime
from . import db

class AnexoTarefa(db.Model):
    __tablename__ = 'anexos_tarefas'

    id = db.Column(db.Integer, primary_key=True)
    
    # Foreign Keys
    tarefa_id = db.Column(db.Integer, db.ForeignKey('tarefas.id'), nullable=False, index=True)
    
    # Dados do arquivo
    nome_arquivo = db.Column(db.String(255), nullable=False)
    tipo_arquivo = db.Column(db.String(100), nullable=False)  # MIME type
    tamanho_bytes = db.Column(db.Integer, nullable=False)
    caminho_arquivo = db.Column(db.String(500), nullable=False)  # Caminho físico no servidor
    descricao = db.Column(db.Text, nullable=True)
    
    # Metadata
    criado_em = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    criado_por_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    
    # Multi-tenancy
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    
    # Relacionamentos
    tarefa = db.relationship('Tarefa', back_populates='anexos')
    criado_por = db.relationship('Usuario', backref='anexos_tarefas_criados')

    def __repr__(self):
        return f'<AnexoTarefa {self.nome_arquivo}>'

    def to_dict(self):
        return {
            'id': self.id,
            'tarefa_id': self.tarefa_id,
            'nome_arquivo': self.nome_arquivo,
            'tipo_arquivo': self.tipo_arquivo,
            'tamanho_bytes': self.tamanho_bytes,
            'tamanho_mb': round(self.tamanho_bytes / (1024 * 1024), 2),
            'descricao': self.descricao,
            'criado_em': self.criado_em.isoformat() if self.criado_em else None,
            'criado_por_id': self.criado_por_id,
            'empresa_id': self.empresa_id
        }
