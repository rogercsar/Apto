"""
Modelo para bloqueio temporário de novos cadastros após exclusão de conta (LGPD).
Conforme Cláusula 10.4 do Aviso de Privacidade da Plataforma SKILLSET ATS:
"Para evitar fraudes e duplicidade de cadastros, a pessoa candidata ficará impedido
de realizar novo cadastro por um período de 10 (dez) dias. Para aplicar esse bloqueio,
a SKILLSET conservará, somente durante esse período, o dado mínimo necessário para
identificar a tentativa de novo cadastro (art. 7º, IX, da LGPD)."
"""
from datetime import datetime
from . import db


class BloqueioCadastroExclusao(db.Model):
    __tablename__ = 'bloqueios_cadastro_exclusao'

    id = db.Column(db.Integer, primary_key=True)
    cpf_hash = db.Column(db.String(64), nullable=False, index=True)
    email_hash = db.Column(db.String(64), nullable=False, index=True)
    data_exclusao = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    bloqueado_ate = db.Column(db.DateTime, nullable=False, index=True)
    motivo = db.Column(db.String(100), nullable=False, default='EXCLUSAO_VOLUNTARIA_LGPD')

    def __repr__(self):
        return f'<BloqueioCadastroExclusao id={self.id} bloqueado_ate={self.bloqueado_ate}>'
