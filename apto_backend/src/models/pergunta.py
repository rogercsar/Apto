from enum import Enum
from . import db
import json

# Enum padronizado com letras maiúsculas para coincidir com o banco
class TipoPerguntaEnum(Enum):
    TEXTO = "TEXTO"
    NUMERO = "NUMERO"
    BOOLEANO = "BOOLEANO"
    MULTIPLA = "MULTIPLA"
    FORMULA = "FORMULA"
    PERCENTUAL = "PERCENTUAL"

class Pergunta(db.Model):
    __tablename__ = "perguntas"

    id = db.Column(db.Integer, primary_key=True)
    texto = db.Column(db.String(255), nullable=False)
    descricao = db.Column(db.String(400), nullable=True)
    sigla = db.Column(db.String(50), nullable=True)
    tipo = db.Column(db.Enum(TipoPerguntaEnum, name="tipoperguntaenum"), nullable=False)
    obrigatoria = db.Column(db.Boolean, default=False)
    ordem = db.Column(db.Integer, nullable=False)
    formulario_id = db.Column(db.Integer, db.ForeignKey("formularios.id"), nullable=False)
    formula = db.Column(db.Text, nullable=True)  # Campo para armazenar a fórmula
    opcoes = db.Column(db.Text, nullable=True)  # Campo para armazenar as opções (JSON)

    def to_dict(self):
        # Converter opções de JSON string para lista
        opcoes_lista = []
        if self.opcoes:
            try:
                opcoes_lista = json.loads(self.opcoes)
            except (json.JSONDecodeError, TypeError):
                opcoes_lista = []
        return {
            "id": self.id,
            "texto": self.texto,
            "descricao": self.descricao,
            "sigla": self.sigla,  # Use este campo como identificador único para fórmulas
            "tipo": self.tipo.value,  # retorna string maiúscula
            "obrigatoria": self.obrigatoria,
            "ordem": self.ordem,
            "formulario_id": self.formulario_id,
            "formula": self.formula,
            "opcoes": opcoes_lista
        }
