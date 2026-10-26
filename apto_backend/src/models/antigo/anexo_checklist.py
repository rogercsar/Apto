from . import db
from datetime import datetime

class AnexoChecklist(db.Model):
    __tablename__ = 'anexos_checklist'
    
    id = db.Column(db.Integer, primary_key=True)
    checklist_id = db.Column(db.Integer, db.ForeignKey('checklists_diarios.id', ondelete='CASCADE'), nullable=False)
    nome_arquivo = db.Column(db.String(255), nullable=False)
    tipo_arquivo = db.Column(db.String(100))
    tamanho_bytes = db.Column(db.Integer)
    caminho_arquivo = db.Column(db.Text, nullable=False)
    descricao = db.Column(db.Text)
    criado_em = db.Column(db.DateTime, default=datetime.utcnow)
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'))
    
    # Relacionamentos
    checklist = db.relationship('ChecklistDiario', backref=db.backref('anexos', lazy='dynamic', cascade='all, delete-orphan'))
    empresa = db.relationship('Empresa', backref=db.backref('anexos_checklist', lazy='dynamic'))
    
    def to_dict(self):
        return {
            'id': self.id,
            'checklist_id': self.checklist_id,
            'nome_arquivo': self.nome_arquivo,
            'tipo_arquivo': self.tipo_arquivo,
            'tamanho_bytes': self.tamanho_bytes,
            'tamanho_formatado': self._formatar_tamanho(),
            'caminho_arquivo': self.caminho_arquivo,
            'descricao': self.descricao,
            'criado_em': self.criado_em.isoformat() if self.criado_em else None,
            'empresa_id': self.empresa_id,
            'url_download': f'/api/anexos-checklist/{self.id}/download'
        }
    
    def _formatar_tamanho(self):
        """Formata o tamanho do arquivo em formato legível"""
        if not self.tamanho_bytes:
            return 'Desconhecido'
        
        tamanho = self.tamanho_bytes
        for unidade in ['B', 'KB', 'MB', 'GB']:
            if tamanho < 1024.0:
                return f"{tamanho:.1f} {unidade}"
            tamanho /= 1024.0
        return f"{tamanho:.1f} TB"
