"""
Modelo para Candidatos (inscritos em vagas)
Conforme doc.txt seção 6.
"""
import json
from datetime import datetime, date
from sqlalchemy import String, DateTime, Text, Integer, Enum, Float, Date
from enum import Enum as PyEnum
from . import db


def _parse_json(value):
    if not value:
        return []
    if isinstance(value, (list, dict)):
        return value
    try:
        parsed = json.loads(value)
        return parsed if parsed is not None else []
    except (TypeError, ValueError):
        return []


def _safe_isoformat(dt_value):
    """
    Safely convert datetime/date to ISO format string.
    Handles cases where the value is already a string.
    """
    if dt_value is None:
        return None
    if isinstance(dt_value, str):
        return dt_value
    if isinstance(dt_value, datetime):
        return dt_value.isoformat() + 'Z'
    if isinstance(dt_value, date):
        return dt_value.isoformat()
    return None


class StatusCandidatoEnum(PyEnum):
    INSCRITO = "INSCRITO"
    TRIAGEM = "TRIAGEM"
    ENTREVISTA_RH = "ENTREVISTA_RH"
    ENTREVISTA_GESTOR = "ENTREVISTA_GESTOR"
    ENTREVISTA = "ENTREVISTA"
    TESTE_TECNICO = "TESTE_TECNICO"
    DINAMICA_GRUPO = "DINAMICA_GRUPO"
    ENTREVISTA_FINAL = "ENTREVISTA_FINAL"
    PROPOSTA = "PROPOSTA"
    ADMISSAO = "ADMISSAO"
    APROVADO = "APROVADO"
    REPROVADO = "REPROVADO"
    CONTRATADO = "CONTRATADO"
    CANCELADO = "CANCELADO"
    EM_ANALISE = "EM_ANALISE"
    DESISTENTE = "DESISTENTE"
    BANCO_TALENTOS = "BANCO_TALENTOS"


class Candidato(db.Model):
    """
    Modelo para representar candidatos inscritos em vagas.
    Campos obrigatórios conforme doc.txt seção 6.1:
    - Nome Completo, E-mail, Telefone, Data de Nascimento, CPF, Documentos Pessoais
    """
    __tablename__ = 'candidatos'

    id = db.Column(db.Integer, primary_key=True)
    
    # Dados obrigatórios (doc.txt 6.1)
    nome = db.Column(String(255), nullable=False, index=True)
    email = db.Column(String(255), nullable=False, index=True)
    telefone = db.Column(String(20), nullable=False)
    data_nascimento = db.Column(db.Date, nullable=False)
    cpf = db.Column(String(14), nullable=False, index=True)
    documentos_pessoais = db.Column(Text, nullable=True)  # JSON: {"rg": "...", "cnh": "...", ...}

    # Novos campos pessoais
    estado_civil = db.Column(String(50), nullable=True)
    nacionalidade = db.Column(String(50), nullable=True)

    # Endereço (Opcional)
    endereco = db.Column(String(255), nullable=True)
    numero = db.Column(String(20), nullable=True)
    cidade = db.Column(String(100), nullable=True)
    estado = db.Column(String(2), nullable=True)
    cep = db.Column(String(10), nullable=True)

    # Links
    linkedin = db.Column(String(255), nullable=True)
    portfolio = db.Column(String(255), nullable=True)
    github = db.Column(String(255), nullable=True)

    # Currículo
    curriculo_url = db.Column(String(255), nullable=True)
    foto_url = db.Column(String(255), nullable=True)

    # Profissional
    anos_experiencia = db.Column(Integer, nullable=True)
    pretensao_salarial = db.Column(Float, nullable=True)

    # Qualificações para ranqueamento por tags
    # JSON array de strings, ex: ["SUPERIOR_COMPLETO", "POS_GRADUACAO"]
    escolaridade = db.Column(Text, nullable=True)
    # JSON array de strings, ex: ["python", "gestão de projetos", "atendimento ao cliente"]
    experiencias = db.Column(Text, nullable=True)
    # JSON array de objetos, ex: [{"nome": "React", "nivel": "avançado", "tipo": "tecnica"}]
    competencias = db.Column(Text, nullable=True)

    disponibilidade_inicio = db.Column(String(100), nullable=True)
    modalidade_trabalho = db.Column(String(50), nullable=True)  # remoto / presencial / hibrido
    tipo_contratacao = db.Column(String(50), nullable=True)  # CLT / PJ / Freelancer
    disponibilidade_viagem = db.Column(db.Boolean, nullable=True)
    cnh = db.Column(String(50), nullable=True) # CNH A, B, AB, C, D, E

    # Diversidade e Inclusão (Opcional)
    possui_deficiencia = db.Column(db.Boolean, nullable=True)
    sexo = db.Column(String(20), nullable=True)
    raca_cor = db.Column(String(50), nullable=True)
    orientacao_sexual = db.Column(String(50), nullable=True)
    identidade_genero = db.Column(String(50), nullable=True)
    nivel_escolaridade = db.Column(String(100), nullable=True)

    # Origem
    origem_candidato = db.Column(String(100), nullable=True)

    # LGPD
    consentimento_lgpd = db.Column(db.Boolean, default=False)
    data_consentimento = db.Column(DateTime, nullable=True)
    ip_consentimento = db.Column(String(45), nullable=True)
    versao_termos = db.Column(String(20), nullable=True, default='1.0')
    versao_aviso_privacidade = db.Column(String(20), nullable=True, default='1.0')
    user_agent_consentimento = db.Column(String(255), nullable=True)

    # Banco de talentos
    banco_talentos = db.Column(db.Boolean, default=False)

    # Relacionamentos
    vaga_id = db.Column(db.Integer, db.ForeignKey('vagas.id'), nullable=True, index=True)
    
    # Status no Processo (doc.txt 6.3)
    status = db.Column(db.Enum(StatusCandidatoEnum), nullable=False, default=StatusCandidatoEnum.INSCRITO, index=True)
    etapa_atual_id = db.Column(db.Integer, db.ForeignKey('etapas_processo.id'), nullable=True)  # Etapa atual no fluxo
    etapa_atual = db.Column(String(100), nullable=True)  # Nome da etapa (retrocompat)
    resultado_etapa = db.Column(String(50), nullable=True)  # APROVADO, REPROVADO, EM_ANALISE
    
    # Avaliações
    nota_overall = db.Column(Float, nullable=True)  # 0-100
    fit_cultural_score = db.Column(Float, nullable=True)  # 0-100
    disc_profile = db.Column(String(50), nullable=True)  # D, I, S, C
    teste_comportamental = db.Column(Text, nullable=True)  # JSON com resultados do teste PAT
    
    # Observações (campo simples - retrocompat)
    observacoes = db.Column(Text, nullable=True)
    motivo_rejeicao = db.Column(Text, nullable=True)
    
    # Respostas ao Roteiro de Entrevista (doc.txt 6.1)
    respostas_roteiro = db.Column(Text, nullable=True)  # JSON com respostas ao roteiro da vaga
    
    # Auditoria
    data_inscricao = db.Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    data_contratacao = db.Column(DateTime, nullable=True)  # Data de admissão (para cálculos dashboard)
    
    # Multi-tenancy
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    
    # Relacionamentos
    avaliacoes = db.relationship('Avaliacao', backref='candidato', lazy=True, cascade='all, delete-orphan')
    entrevistas = db.relationship('Entrevista', backref='candidato', lazy=True, cascade='all, delete-orphan')
    anotacoes = db.relationship('AnotacaoCandidato', backref='candidato', lazy=True, cascade='all, delete-orphan', order_by='AnotacaoCandidato.data_criacao.desc()')
    historico_movimentacoes = db.relationship('HistoricoMovimentacao', backref='candidato', lazy=True, cascade='all, delete-orphan', order_by='HistoricoMovimentacao.data_criacao.desc()')
    processos_juridicos = db.relationship('ProcessoJuridicoCandidato', backref='candidato', lazy=True, cascade='all, delete-orphan', order_by='ProcessoJuridicoCandidato.data_criacao.desc()')

    def __repr__(self):
        return f'<Candidato {self.nome} ({self.email})>'

    def obter_candidatura(self, vaga_id=None, candidatura_id=None):
        if candidatura_id is not None:
            return next((item for item in self.candidaturas if item.id == candidatura_id), None)
        if vaga_id is not None:
            return next((item for item in self.candidaturas if item.vaga_id == vaga_id), None)
            
        try:
            from flask import has_request_context, g, request
            if has_request_context():
                req_vaga_id = g.get('vaga_contexto_id') or request.args.get('vaga_id', type=int)
                if req_vaga_id:
                    cand = next((item for item in self.candidaturas if item.vaga_id == req_vaga_id), None)
                    if cand:
                        return cand
                req_empresa_id = g.get('empresa_contexto_id')
                if req_empresa_id:
                    cand = next((item for item in self.candidaturas if item.vaga and item.vaga.empresa_id == req_empresa_id), None)
                    if cand:
                        return cand
        except Exception:
            pass

        return self.candidaturas[0] if self.candidaturas else None

    @property
    def candidatura_principal(self):
        """Retorna a candidatura principal com base na vaga_id ou a primeira encontrada (respeitando contexto)."""
        try:
            from flask import has_request_context, g, request
            if has_request_context():
                req_vaga_id = g.get('vaga_contexto_id') or request.args.get('vaga_id', type=int)
                if req_vaga_id:
                    cand = next((item for item in self.candidaturas if item.vaga_id == req_vaga_id), None)
                    if cand:
                        return cand
                req_empresa_id = g.get('empresa_contexto_id')
                if req_empresa_id:
                    cand = next((item for item in self.candidaturas if item.vaga and item.vaga.empresa_id == req_empresa_id), None)
                    if cand:
                        return cand
        except Exception:
            pass

        return self.obter_candidatura(vaga_id=self.vaga_id) or self.obter_candidatura()

    @property
    def vaga_principal(self):
        """Retorna a vaga principal vinculada ao candidato."""
        cp = self.candidatura_principal
        return cp.vaga if cp and cp.vaga else self.vaga

    @property
    def vaga_id_calculado(self):
        """Retorna o ID da vaga principal (priorizando candidatura)."""
        cp = self.candidatura_principal
        return cp.vaga_id if cp else self.vaga_id

    @property
    def vaga_titulo(self):
        """Retorna o título da vaga principal ou None."""
        vp = self.vaga_principal
        return vp.titulo if vp else None

    @property
    def etapa_atual_calculada(self):
        """Retorna a etapa atual (priorizando candidatura)."""
        cp = self.candidatura_principal
        if cp and cp.etapa_atual_nome:
            return cp.etapa_atual_nome
        return self.etapa_atual

    @property
    def status_calculado(self):
        """Retorna o status atual (priorizando candidatura)."""
        cp = self.candidatura_principal
        if cp and cp.status:
            return cp.status.value if hasattr(cp.status, 'value') else str(cp.status)
        return self.status.value if self.status and hasattr(self.status, 'value') else (str(self.status) if self.status else None)

    def to_dict_resumido(self):
        """Retorna dados do candidato de forma rápida a partir dos atributos em memória, sem disparar N+1 queries."""
        return {
            'id': self.id,
            'nome': self.nome,
            'email': self.email,
            'telefone': self.telefone,
            'cpf': self.cpf,
            'data_nascimento': _safe_isoformat(self.data_nascimento),
            'estado_civil': self.estado_civil,
            'nacionalidade': self.nacionalidade,
            'cidade': self.cidade,
            'estado': self.estado,
            'cep': self.cep,
            'endereco': self.endereco,
            'numero': self.numero,
            'linkedin': self.linkedin,
            'portfolio': self.portfolio,
            'github': self.github,
            'curriculo_url': self.curriculo_url,
            'foto_url': self.foto_url,
            'anos_experiencia': self.anos_experiencia,
            'pretensao_salarial': self.pretensao_salarial,
            'disponibilidade_inicio': self.disponibilidade_inicio,
            'modalidade_trabalho': self.modalidade_trabalho,
            'tipo_contratacao': self.tipo_contratacao,
            'disponibilidade_viagem': self.disponibilidade_viagem,
            'cnh': self.cnh,
            'origem_candidato': self.origem_candidato,
            'consentimento_lgpd': self.consentimento_lgpd,
            'data_consentimento': _safe_isoformat(self.data_consentimento),
            'banco_talentos': self.banco_talentos,
            'escolaridade': _parse_json(self.escolaridade),
            'possui_deficiencia': self.possui_deficiencia,
            'sexo': self.sexo,
            'raca_cor': self.raca_cor,
            'orientacao_sexual': self.orientacao_sexual,
            'identidade_genero': self.identidade_genero,
            'nivel_escolaridade': self.nivel_escolaridade,
            'experiencias': _parse_json(self.experiencias),
            'competencias': _parse_json(self.competencias),
            'vaga_id': self.vaga_id,
            'status': self.status.value if self.status and hasattr(self.status, 'value') else (str(self.status) if self.status else None),
            'etapa_atual': self.etapa_atual,
            'etapa_atual_id': self.etapa_atual_id,
            'resultado_etapa': self.resultado_etapa,
            'nota_overall': self.nota_overall,
            'fit_cultural_score': self.fit_cultural_score,
            'disc_profile': self.disc_profile,
            'teste_comportamental': _parse_json(self.teste_comportamental),
            'data_inscricao': _safe_isoformat(self.data_inscricao),
            'data_atualizacao': _safe_isoformat(self.data_atualizacao),
            'data_contratacao': _safe_isoformat(self.data_contratacao),
            'empresa_id': self.empresa_id,
        }

    def to_dict(self):
        candidatura_principal = self.candidatura_principal
        vaga_principal = candidatura_principal.vaga if candidatura_principal and candidatura_principal.vaga else self.vaga

        return {
            'id': self.id,
            'nome': self.nome,
            'email': self.email,
            'telefone': self.telefone,
            'cpf': self.cpf,
            'data_nascimento': _safe_isoformat(self.data_nascimento),
            'estado_civil': self.estado_civil,
            'nacionalidade': self.nacionalidade,
            'cidade': self.cidade,
            'estado': self.estado,
            'cep': self.cep,
            'endereco': self.endereco,
            'numero': self.numero,
            'linkedin': self.linkedin,
            'portfolio': self.portfolio,
            'github': self.github,
            'curriculo_url': self.curriculo_url,
            'foto_url': self.foto_url,
            'anos_experiencia': self.anos_experiencia,
            'pretensao_salarial': self.pretensao_salarial,
            'disponibilidade_inicio': self.disponibilidade_inicio,
            'modalidade_trabalho': self.modalidade_trabalho,
            'tipo_contratacao': self.tipo_contratacao,
            'disponibilidade_viagem': self.disponibilidade_viagem,
            'cnh': self.cnh,
            'origem_candidato': self.origem_candidato,
            'consentimento_lgpd': self.consentimento_lgpd,
            'data_consentimento': _safe_isoformat(self.data_consentimento),
            'banco_talentos': self.banco_talentos,
            'escolaridade': _parse_json(self.escolaridade),
            'possui_deficiencia': self.possui_deficiencia,
            'sexo': self.sexo,
            'raca_cor': self.raca_cor,
            'orientacao_sexual': self.orientacao_sexual,
            'identidade_genero': self.identidade_genero,
            'nivel_escolaridade': self.nivel_escolaridade,
            'experiencias': _parse_json(self.experiencias),
            'competencias': _parse_json(self.competencias),
            'vaga_id': candidatura_principal.vaga_id if candidatura_principal else self.vaga_id,
            'vaga_titulo': vaga_principal.titulo if vaga_principal else None,
            'vaga_status': vaga_principal.status.value if vaga_principal and vaga_principal.status else None,
            'status': self.status_calculado,
            'etapa_atual': candidatura_principal.etapa_atual_nome if candidatura_principal and candidatura_principal.etapa_atual_nome else self.etapa_atual,
            'etapa_atual_id': candidatura_principal.etapa_atual_id if candidatura_principal and candidatura_principal.etapa_atual_id else self.etapa_atual_id,
            'resultado_etapa': candidatura_principal.resultado_etapa if candidatura_principal and candidatura_principal.resultado_etapa else self.resultado_etapa,
            'nota_overall': self.nota_overall,
            'fit_cultural_score': self.fit_cultural_score,
            'disc_profile': self.disc_profile,
            'teste_comportamental': _parse_json(self.teste_comportamental),
            'data_inscricao': _safe_isoformat(self.data_inscricao),
            'data_atualizacao': _safe_isoformat(self.data_atualizacao),
            'data_contratacao': _safe_isoformat(self.data_contratacao),
            'empresa_id': self.empresa_id,
            'candidaturas': [c.to_dict_resumido() for c in self.candidaturas],
        }

    def to_dict_completo(self):
        return {
            **self.to_dict(),
            'documentos_pessoais': self.documentos_pessoais,
            'observacoes': self.observacoes,
            'motivo_rejeicao': self.motivo_rejeicao,
            'curriculo_url': self.curriculo_url,
            'foto_url': self.foto_url,
            'github': self.github,
            'endereco': self.endereco,
            'teste_comportamental': _parse_json(self.teste_comportamental),
            'respostas_roteiro': self.respostas_roteiro,
            'avaliacoes': [a.to_dict() for a in self.avaliacoes],
            'entrevistas': [e.to_dict() for e in self.entrevistas],
            'anotacoes': [a.to_dict() for a in self.anotacoes],
            'historico_movimentacoes': [h.to_dict() for h in self.historico_movimentacoes],
            'processos_juridicos': [p.to_dict() for p in self.processos_juridicos],
        }


class AnotacaoCandidato(db.Model):
    """
    Anotações privadas do recrutador sobre o candidato (doc.txt 6.2).
    Jamais visíveis ao candidato. Registradas com data, hora e autor.
    """
    __tablename__ = 'anotacoes_candidatos'

    id = db.Column(db.Integer, primary_key=True)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False, index=True)
    autor_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False)
    conteudo = db.Column(Text, nullable=False)
    etapa_referencia = db.Column(String(100), nullable=True)  # Etapa onde a anotação foi feita
    
    # Auditoria
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos
    autor = db.relationship('Usuario', backref='anotacoes_candidatos', lazy=True)

    def __repr__(self):
        return f'<AnotacaoCandidato candidato_id={self.candidato_id}>'

    def to_dict(self):
        return {
            'id': self.id,
            'candidato_id': self.candidato_id,
            'autor_id': self.autor_id,
            'autor_nome': self.autor.nome if self.autor else None,
            'conteudo': self.conteudo,
            'etapa_referencia': self.etapa_referencia,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
        }


class ProcessoJuridicoCandidato(db.Model):
    """
    Processos jurídicos vinculados ao candidato.
    Inclui título, número, tipo, status e documentos.
    """
    __tablename__ = 'processos_juridicos_candidatos'

    id = db.Column(db.Integer, primary_key=True)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False, index=True)
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    autor_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False)
    
    titulo = db.Column(String(255), nullable=False)
    numero = db.Column(String(100), nullable=True)
    tipo = db.Column(String(100), nullable=True) # Trabalhista, Cível, etc.
    status = db.Column(String(50), nullable=True) # Ativo, Encerrado, etc.
    descricao = db.Column(Text, nullable=True)
    # Novos Campos Solicitados
    termo_buscado = db.Column(String(255), nullable=True)
    polo = db.Column(String(50), nullable=True)
    primario = db.Column(db.Boolean, default=False)
    processo_originario = db.Column(String(100), nullable=True)
    tipo_relacao = db.Column(String(100), nullable=True)
    url_processo = db.Column(Text, nullable=True)
    numero_antigo = db.Column(String(100), nullable=True)
    instancia = db.Column(String(50), nullable=True)
    tribunal = db.Column(String(100), nullable=True)
    segmento = db.Column(String(100), nullable=True)
    uf = db.Column(String(2), nullable=True)
    unidade_origem = db.Column(String(100), nullable=True)
    orgao_julgador = db.Column(String(255), nullable=True)
    juiz_relator = db.Column(String(255), nullable=True)
    assuntos = db.Column(Text, nullable=True)
    ramo_direito = db.Column(String(100), nullable=True)
    classe_processual = db.Column(String(100), nullable=True)
    data_distribuicao = db.Column(db.Date, nullable=True)
    valor_causa = db.Column(db.Float, nullable=True)
    data_arquivamento = db.Column(db.Date, nullable=True)
    data_transito_julgado = db.Column(db.Date, nullable=True)
    processo_digital = db.Column(db.Boolean, default=True)
    justica_gratuita = db.Column(db.Boolean, default=False)
    tutela_antecipada = db.Column(db.Boolean, default=False)
    
    # Partes e Advogados
    partes_ativas = db.Column(Text, nullable=True)
    partes_passivas = db.Column(Text, nullable=True)
    outras_partes = db.Column(Text, nullable=True)
    advogados_ativos = db.Column(Text, nullable=True)
    advogados_passivos = db.Column(Text, nullable=True)
    outros_advogados = db.Column(Text, nullable=True)
    
    # Movimentações e Julgamentos
    julgamentos = db.Column(Text, nullable=True)
    movimentacao_1 = db.Column(Text, nullable=True)
    movimentacao_2 = db.Column(Text, nullable=True)
    movimentacao_3 = db.Column(Text, nullable=True)
    data_atualizacao_externa = db.Column(DateTime, nullable=True)

    # Legado / Outros
    data_abertura = db.Column(db.Date, nullable=True)
    documento_url = db.Column(Text, nullable=True) # URL do documento jurídico
    
    # Auditoria
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos
    autor = db.relationship('Usuario', backref='processos_juridicos_criados', lazy=True)

    def __repr__(self):
        return f'<ProcessoJuridicoCandidato {self.titulo} - {self.numero}>'

    def to_dict(self):
        return {
            'id': self.id,
            'candidato_id': self.candidato_id,
            'empresa_id': self.empresa_id,
            'autor_id': self.autor_id,
            'autor_nome': self.autor.nome if self.autor else None,
            'titulo': self.titulo,
            'numero': self.numero,
            'status': self.status,
            'tipo': self.tipo,
            'descricao': self.descricao,
            'termo_buscado': self.termo_buscado,
            'polo': self.polo,
            'primario': self.primario,
            'processo_originario': self.processo_originario,
            'tipo_relacao': self.tipo_relacao,
            'url_processo': self.url_processo,
            'numero_antigo': self.numero_antigo,
            'instancia': self.instancia,
            'tribunal': self.tribunal,
            'segmento': self.segmento,
            'uf': self.uf,
            'unidade_origem': self.unidade_origem,
            'orgao_julgador': self.orgao_julgador,
            'juiz_relator': self.juiz_relator,
            'assuntos': self.assuntos,
            'ramo_direito': self.ramo_direito,
            'classe_processual': self.classe_processual,
            'data_distribuicao': self.data_distribuicao.isoformat() if self.data_distribuicao else None,
            'valor_causa': self.valor_causa,
            'data_arquivamento': self.data_arquivamento.isoformat() if self.data_arquivamento else None,
            'data_transito_julgado': self.data_transito_julgado.isoformat() if self.data_transito_julgado else None,
            'processo_digital': self.processo_digital,
            'justica_gratuita': self.justica_gratuita,
            'tutela_antecipada': self.tutela_antecipada,
            'partes_ativas': self.partes_ativas,
            'partes_passivas': self.partes_passivas,
            'outras_partes': self.outras_partes,
            'advogados_ativos': self.advogados_ativos,
            'advogados_passivos': self.advogados_passivos,
            'outros_advogados': self.outros_advogados,
            'julgamentos': self.julgamentos,
            'movimentacao_1': self.movimentacao_1,
            'movimentacao_2': self.movimentacao_2,
            'movimentacao_3': self.movimentacao_3,
            'data_atualizacao_externa': _safe_isoformat(self.data_atualizacao_externa),
            'data_abertura': _safe_isoformat(self.data_abertura),
            'documento_url': self.documento_url,
            'data_criacao': _safe_isoformat(self.data_criacao),
            'data_atualizacao': _safe_isoformat(self.data_atualizacao),
        }


class HistoricoMovimentacao(db.Model):
    """
    Histórico completo de movimentações do candidato entre etapas (doc.txt 6.3).
    Registra cada mudança de etapa com data, responsável e resultado.
    """
    __tablename__ = 'historico_movimentacoes'

    id = db.Column(db.Integer, primary_key=True)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False, index=True)
    candidato_vaga_id = db.Column(db.Integer, db.ForeignKey('candidato_vaga.id'), nullable=True, index=True)
    vaga_id = db.Column(db.Integer, db.ForeignKey('vagas.id'), nullable=True, index=True)
    
    # Movimentação
    etapa_origem_id = db.Column(db.Integer, db.ForeignKey('etapas_processo.id'), nullable=True)
    etapa_origem = db.Column(String(100), nullable=True)  # De qual etapa
    etapa_destino_id = db.Column(db.Integer, db.ForeignKey('etapas_processo.id'), nullable=True)
    etapa_destino = db.Column(String(100), nullable=False)  # Para qual etapa
    resultado = db.Column(String(50), nullable=True)  # APROVADO, REPROVADO, EM_ANALISE
    observacao = db.Column(Text, nullable=True)
    
    # Subetapa
    sub_etapa_origem_id = db.Column(String(100), nullable=True)
    sub_etapa_origem_nome = db.Column(String(255), nullable=True)
    sub_etapa_destino_id = db.Column(String(100), nullable=True)
    sub_etapa_destino_nome = db.Column(String(255), nullable=True)
    
    # Responsável
    # Responsável (pode ser nulo para inscrições via portal)
    responsavel_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    
    # Auditoria
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    
    # Relacionamentos
    candidatura = db.relationship('CandidatoVaga', backref=db.backref('historico_movimentacoes', lazy=True, cascade='all, delete-orphan'), lazy=True)
    vaga = db.relationship('Vaga', backref='historico_movimentacoes', lazy=True)
    etapa_origem_obj = db.relationship('EtapaProcesso', foreign_keys=[etapa_origem_id], lazy=True)
    etapa_destino_obj = db.relationship('EtapaProcesso', foreign_keys=[etapa_destino_id], lazy=True)
    responsavel = db.relationship('Usuario', backref='movimentacoes_realizadas', lazy=True)

    def __repr__(self):
        return f'<HistoricoMovimentacao candidato_id={self.candidato_id} {self.etapa_origem}->{self.etapa_destino}>'

    def to_dict(self):
        return {
            'id': self.id,
            'candidato_id': self.candidato_id,
            'candidato_vaga_id': self.candidato_vaga_id,
            'vaga_id': self.vaga_id,
            'etapa_origem_id': self.etapa_origem_id,
            'etapa_origem': self.etapa_origem,
            'etapa_destino_id': self.etapa_destino_id,
            'etapa_destino': self.etapa_destino,
            'sub_etapa_origem_id': self.sub_etapa_origem_id,
            'sub_etapa_origem_nome': self.sub_etapa_origem_nome,
            'sub_etapa_destino_id': self.sub_etapa_destino_id,
            'sub_etapa_destino_nome': self.sub_etapa_destino_nome,
            'resultado': self.resultado,
            'observacao': self.observacao,
            'responsavel_id': self.responsavel_id,
            'responsavel_nome': self.responsavel.nome if self.responsavel else None,
            'data_criacao': _safe_isoformat(self.data_criacao),
        }


class CandidatoVaga(db.Model):
    """
    Tabela de vínculo N:N entre Candidatos e Vagas.
    Um candidato pode se candidatar a múltiplas vagas.
    Uma vaga pode receber candidaturas de múltiplos candidatos.
    """
    __tablename__ = 'candidato_vaga'

    id = db.Column(db.Integer, primary_key=True)
    candidato_id = db.Column(db.Integer, db.ForeignKey('candidatos.id'), nullable=False, index=True)
    vaga_id = db.Column(db.Integer, db.ForeignKey('vagas.id'), nullable=False, index=True)
    
    # Status específico dessa candidatura
    status = db.Column(db.Enum(StatusCandidatoEnum), nullable=False, default=StatusCandidatoEnum.INSCRITO)
    # etapa_atual_id pode referenciar:
    # - etapas_fluxo_modelo.id (quando vaga.fluxo_etapas_id está preenchido)
    # - etapas_processo.id (quando vaga é legacy sem fluxo)
    # Sem FK constraint porque varia de tabela conforme a vaga
    etapa_atual_id = db.Column(db.Integer, nullable=True, index=True)
    etapa_atual_nome = db.Column(String(255), nullable=True)
    sub_etapa_atual_id = db.Column(String(100), nullable=True)
    sub_etapa_atual_nome = db.Column(String(255), nullable=True)
    resultado_etapa = db.Column(String(50), nullable=True)
    # Percentual de aderencia da candidatura nesta vaga (0-100)
    score_match = db.Column(Float, nullable=True, default=0.0, index=True)
    
    # Parecer / Informacoes complementares
    anotacoes_entrevista = db.Column(Text, nullable=True)
    sintese_entrevista = db.Column(Text, nullable=True)
    aderencia_perfil = db.Column(Text, nullable=True)
    informacoes_complementares = db.Column(Text, nullable=True)
    conclusao = db.Column(Text, nullable=True)
    
    # Auditoria
    data_inscricao = db.Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    ultima_movimentacao_em = db.Column(DateTime, nullable=True)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos
    candidato = db.relationship('Candidato', backref=db.backref('candidaturas', lazy=True, cascade='all, delete-orphan'), lazy=True)
    vaga = db.relationship('Vaga', backref=db.backref('candidaturas', lazy=True, cascade='all, delete-orphan'), lazy=True)
    
    # Unicidade: um candidato só pode se candidatar uma vez por vaga
    __table_args__ = (
        db.UniqueConstraint('candidato_id', 'vaga_id', name='uq_candidato_vaga'),
    )

    def __repr__(self):
        return f'<CandidatoVaga candidato_id={self.candidato_id} vaga_id={self.vaga_id}>'

    def to_dict_resumido(self):
        empresa_nome = 'Empresa Confidencial'
        if self.vaga and getattr(self.vaga, 'empresa', None):
            empresa_nome = self.vaga.empresa.nome_fantasia or self.vaga.empresa.razao_social or empresa_nome

        return {
            'id': self.id,
            'candidato_vaga_id': self.id,
            'vaga_id': self.vaga_id,
            'vaga_titulo': self.vaga.titulo if self.vaga else None,
            'vaga_status': self.vaga.status.value if self.vaga and self.vaga.status else None,
            'empresa_nome': empresa_nome,
            'status': self.status.value if self.status else None,
            'etapa_atual_id': self.etapa_atual_id,
            'etapa_atual_nome': self.etapa_atual_nome,
            'sub_etapa_id': self.sub_etapa_atual_id,
            'sub_etapa_nome': self.sub_etapa_atual_nome,
            'resultado_etapa': self.resultado_etapa,
            'score_match': self.score_match if self.score_match is not None else 0.0,
            'sintese_entrevista': self.sintese_entrevista,
            'anotacoes_entrevista': self.anotacoes_entrevista,
            'aderencia_perfil': self.aderencia_perfil,
            'informacoes_complementares': self.informacoes_complementares,
            'conclusao': self.conclusao,
            'data_inscricao': _safe_isoformat(self.data_inscricao),
            'ultima_movimentacao_em': _safe_isoformat(self.ultima_movimentacao_em),
        }

    def to_dict(self):
        return {
            'id': self.id,
            'candidato_id': self.candidato_id,
            'vaga_id': self.vaga_id,
            'vaga_titulo': self.vaga.titulo if self.vaga else None,
            'vaga_status': self.vaga.status.value if self.vaga and self.vaga.status else None,
            'candidato_nome': self.candidato.nome if self.candidato else None,
            'status': self.status.value if self.status else None,
            'etapa_atual_id': self.etapa_atual_id,
            'etapa_atual_nome': self.etapa_atual_nome,
            'sub_etapa_id': self.sub_etapa_atual_id,
            'sub_etapa_nome': self.sub_etapa_atual_nome,
            'resultado_etapa': self.resultado_etapa,
            'score_match': self.score_match if self.score_match is not None else 0.0,
            'sintese_entrevista': self.sintese_entrevista,
            'anotacoes_entrevista': self.anotacoes_entrevista,
            'aderencia_perfil': self.aderencia_perfil,
            'informacoes_complementares': self.informacoes_complementares,
            'conclusao': self.conclusao,
            'data_inscricao': _safe_isoformat(self.data_inscricao),
            'ultima_movimentacao_em': _safe_isoformat(self.ultima_movimentacao_em),
            'data_atualizacao': _safe_isoformat(self.data_atualizacao),
        }

    def to_card_dict(self):
        candidato_data = self.candidato.to_dict_resumido() if self.candidato else {}
        score_match = self.score_match if self.score_match is not None else 0.0
        vaga_titulo = self.vaga.titulo if self.vaga else None
        vaga_status = self.vaga.status.value if self.vaga and self.vaga.status else None
        
        return {
            **candidato_data,
            'id': self.candidato_id or (self.candidato.id if self.candidato else self.id),
            'candidato_id': self.candidato_id,
            'candidato_vaga_id': self.id,
            'vaga_id': self.vaga_id,
            'vaga_titulo': vaga_titulo,
            'vaga_status': vaga_status,
            'status_candidatura': self.status.value if self.status else None,
            'status': self.status.value if self.status else None,
            'etapa_atual_id': self.etapa_atual_id,
            'etapa_atual': self.etapa_atual_nome or 'Inscrito',
            'etapa_atual_nome': self.etapa_atual_nome or 'Inscrito',
            'sub_etapa_id': self.sub_etapa_atual_id,
            'sub_etapa_nome': self.sub_etapa_atual_nome,
            'resultado_etapa': self.resultado_etapa,
            'ultima_movimentacao_em': _safe_isoformat(self.ultima_movimentacao_em),
            'data_inscricao': _safe_isoformat(self.data_inscricao),
            'score_match': score_match,
            'sintese_entrevista': self.sintese_entrevista,
            'anotacoes_entrevista': self.anotacoes_entrevista,
            'aderencia_perfil': self.aderencia_perfil,
            'informacoes_complementares': self.informacoes_complementares,
            'conclusao': self.conclusao,
        }
