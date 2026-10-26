from datetime import date
from . import db
from .meta_terapeutica import MetaTerapeutica
from .checklist_respostas import ChecklistResposta
from .formulario import Formulario

class ChecklistDiario(db.Model):
    __tablename__ = 'checklists_diarios'

    id = db.Column(db.Integer, primary_key=True)
    meta_id = db.Column(db.Integer, db.ForeignKey('metas_terapeuticas.id'), nullable=False)
    formulario_id = db.Column(db.Integer, db.ForeignKey('formularios.id'), nullable=True)
    data = db.Column(db.Date, nullable=False, default=date.today)
    nota = db.Column(db.Integer, nullable=True)
    observacao = db.Column(db.Text, nullable=True)
    descricao_sessao = db.Column(db.Text, nullable=True)  # Campo para descrição livre da sessão
    
    # Multi-tenancy
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)

    meta = db.relationship('MetaTerapeutica', back_populates='checklists_diarios')
    formulario = db.relationship('Formulario', backref='checklists_diarios')
    respostas = db.relationship('ChecklistResposta', back_populates='checklist', cascade='all, delete-orphan', lazy=True)

    __table_args__ = (
        db.UniqueConstraint('meta_id', 'data', name='unique_meta_data'),
    )

    def to_dict(self):
        # Buscar formulário se armazenado
        formulario_dict = None
        if self.formulario:
            formulario_dict = {
                'id': self.formulario.id,
                'nome': self.formulario.nome,
                'titulo': self.formulario.nome  # usar 'nome' como 'titulo' se necessário
            }
        
        # Buscar paciente_id e paciente_nome através da meta e seu plano
        paciente_id = None
        paciente_nome = None
        if self.meta and self.meta.plano:
            paciente_id = self.meta.plano.paciente_id
            if self.meta.plano.paciente:
                paciente_nome = self.meta.plano.paciente.nome
        
        # Não carregar perguntas aqui - usar método separado quando necessário
        return {
            'id': self.id,
            'meta_id': self.meta_id,
            'meta_descricao': self.meta.descricao if self.meta else None,
            'paciente_id': paciente_id,
            'paciente_nome': paciente_nome,
            'formulario_id': self.formulario_id,
            'formulario_nome': self.formulario.nome if self.formulario else None,
            'formulario_titulo': self.formulario.nome if self.formulario else None,
            'data': self.data.isoformat() if self.data else None,
            'nota': self.nota,
            'observacao': self.observacao,
            'descricao_sessao': self.descricao_sessao,
            'empresa_id': self.empresa_id,
            'respostas': [r.to_dict() for r in self.respostas]
        }
    
    def to_dict_com_perguntas(self):
        """
        Versão completa de to_dict que inclui perguntas com respostas.
        Use apenas quando necessário (ex: ao abrir editar registro).
        """
        resultado = self.to_dict()
        resultado['perguntas'] = self.obter_perguntas_com_respostas()
        return resultado
    
    def obter_perguntas_com_respostas(self):
        """
        Retorna apenas as perguntas que foram respondidas no checklist.
        OTIMIZADO: Evita N+1 queries usando dados já carregados em memória.
        """
        perguntas_com_respostas = []
        
        # Se não há respostas, retorna lista vazia
        if not self.respostas:
            return perguntas_com_respostas
        
        # Usar dados já carregados via relacionamento lazy
        # Não fazer nova query ao banco
        for resposta in self.respostas:
            if resposta.pergunta:
                perguntas_com_respostas.append({
                    'pergunta': resposta.pergunta.to_dict() if hasattr(resposta.pergunta, 'to_dict') else {
                        'id': resposta.pergunta.id,
                        'texto': resposta.pergunta.texto,
                        'sigla': getattr(resposta.pergunta, 'sigla', None),
                        'tipo': resposta.pergunta.tipo.value if hasattr(resposta.pergunta.tipo, 'value') else resposta.pergunta.tipo,
                    },
                    'resposta': resposta.to_dict() if hasattr(resposta, 'to_dict') else {
                        'resposta': resposta.resposta,
                        'resposta_calculada': getattr(resposta, 'resposta_calculada', None),
                    }
                })
        
        return perguntas_com_respostas

    def validar_respostas(self, respostas_dict, formulario=None):
        """
        Valida se todas as perguntas obrigatórias foram respondidas.
        respostas_dict: dict com {pergunta_id: resposta}
        formulario: instância de Formulario a ser validada. Se None, valida todos os formulários da meta.
        """
        if not self.meta:
            return True, "Nenhuma meta vinculada"
        
        # Definir o(s) formulário(s) a validar
        formularios_para_validar = []
        if formulario is not None:
            formularios_para_validar = [formulario]
        else:
            if hasattr(self.meta, 'formularios') and self.meta.formularios:
                formularios_para_validar = self.meta.formularios
            else:
                return True, "Nenhum formulário vinculado à meta"

        perguntas_obrigatorias = []
        for form in formularios_para_validar:
            if not hasattr(form, 'perguntas') or not form.perguntas:
                continue
            for pergunta in form.perguntas:
                if pergunta.obrigatoria and pergunta.tipo.value != 'FORMULA' and pergunta.tipo.value != 'PERCENTUAL':
                    perguntas_obrigatorias.append(pergunta)
        
        perguntas_nao_respondidas = []
        for pergunta in perguntas_obrigatorias:
            resposta = respostas_dict.get(str(pergunta.id), "")
            if not resposta or resposta.strip() == "":
                perguntas_nao_respondidas.append(pergunta.texto)
        
        if perguntas_nao_respondidas:
            return False, f"Perguntas obrigatórias não respondidas: {', '.join(perguntas_nao_respondidas)}"
        
        return True, "Validação aprovada"
