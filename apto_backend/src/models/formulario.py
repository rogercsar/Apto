from datetime import datetime
from . import db

class Formulario(db.Model):
    __tablename__ = "formularios"

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(255), nullable=False)
    descricao = db.Column(db.String(2000))
    categoria = db.Column(db.String(50), nullable=False, default="avaliacao")
    criado_em = db.Column(db.DateTime, default=datetime.utcnow)
    atualizado_em = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Multi-tenancy
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)

    perguntas = db.relationship("Pergunta", backref="formulario", cascade="all, delete-orphan")

    def to_dict(self):
        perguntas_list = []
        try:
            perguntas_list = [p.to_dict() for p in self.perguntas]
        except Exception as e:
            print(f"Erro ao serializar perguntas do formulário {self.id}: {e}")
            perguntas_list = []
        
        return {
            "id": self.id,
            "nome": self.nome,
            "descricao": self.descricao,
            "categoria": self.categoria,
            "criadoEm": self.criado_em.isoformat() if self.criado_em else None,
            "atualizadoEm": self.atualizado_em.isoformat() if self.atualizado_em else None,
            "empresa_id": self.empresa_id,
            "perguntas": perguntas_list
        }
