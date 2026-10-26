from datetime import datetime
from . import db
from .formulario import Formulario
from .pergunta import Pergunta, TipoPerguntaEnum

class DenverChecklist(db.Model):
    __tablename__ = "denver_checklists"

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(255), nullable=False)
    idade_meses_min = db.Column(db.Integer, nullable=False)
    idade_meses_max = db.Column(db.Integer, nullable=False)
    area = db.Column(db.String(100), nullable=False)  # Comunicação, Motor, Cognitivo, Social
    criado_em = db.Column(db.DateTime, default=datetime.utcnow)
    atualizado_em = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamento com o formulário
    formulario_id = db.Column(db.Integer, db.ForeignKey("formularios.id"), nullable=True)
    formulario = db.relationship("Formulario", backref="denver_checklists")
    
    # Itens do checklist Denver
    itens = db.relationship("DenverItem", back_populates="checklist", cascade="all, delete-orphan")
    
    def to_dict(self):
        return {
            "id": self.id,
            "nome": self.nome,
            "idade_meses_min": self.idade_meses_min,
            "idade_meses_max": self.idade_meses_max,
            "area": self.area,
            "criado_em": self.criado_em.isoformat() if self.criado_em else None,
            "atualizado_em": self.atualizado_em.isoformat() if self.atualizado_em else None,
            "formulario_id": self.formulario_id,
            "itens": [item.to_dict() for item in self.itens]
        }
    
    def criar_formulario_associado(self):
        """Cria um formulário baseado neste checklist Denver"""
        if self.formulario_id:
            return self.formulario_id
            
        formulario = Formulario(
            nome=f"Denver - {self.area} ({self.idade_meses_min}-{self.idade_meses_max} meses)",
            descricao=f"Checklist Denver para avaliação de {self.area} para crianças de {self.idade_meses_min} a {self.idade_meses_max} meses",
            categoria="denver"
        )
        db.session.add(formulario)
        db.session.flush()
        
        # Criar perguntas baseadas nos itens do checklist
        for i, item in enumerate(self.itens, start=1):
            pergunta = Pergunta(
                texto=item.descricao,
                tipo=TipoPerguntaEnum.MULTIPLA,  # Pode ser adaptado conforme necessário
                obrigatoria=True,
                ordem=i,
                formulario_id=formulario.id
            )
            db.session.add(pergunta)
        
        self.formulario_id = formulario.id
        db.session.commit()
        return formulario.id


class DenverItem(db.Model):
    __tablename__ = "denver_itens"
    
    id = db.Column(db.Integer, primary_key=True)
    checklist_id = db.Column(db.Integer, db.ForeignKey("denver_checklists.id"), nullable=False)
    descricao = db.Column(db.String(500), nullable=False)
    ordem = db.Column(db.Integer, nullable=False)
    
    # Relacionamento com o checklist
    checklist = db.relationship("DenverChecklist", back_populates="itens")
    
    def to_dict(self):
        return {
            "id": self.id,
            "checklist_id": self.checklist_id,
            "descricao": self.descricao,
            "ordem": self.ordem
        }