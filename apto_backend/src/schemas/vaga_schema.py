"""Schemas (DTOs) para Vagas."""
from marshmallow import EXCLUDE, Schema, fields, validate


TIPO_VAGA_VALUES = ['INTERNA', 'EXTERNA', 'AMBAS']
REGIME_TRABALHO_VALUES = ['PRESENCIAL', 'HIBRIDO', 'HOME_OFFICE']
TIPO_CONTRATO_VALUES = ['CLT', 'PJ', 'ESTAGIO', 'TEMPORARIO']
JORNADA_TRABALHO_VALUES = ['INTEGRAL', 'PARCIAL']
NIVEL_ESCOLARIDADE_VALUES = [
    'FUNDAMENTAL',
    'MEDIO',
    'TECNICO',
    'SUPERIOR_INCOMPLETO',
    'SUPERIOR_COMPLETO',
    'POS_GRADUACAO',
    'MESTRADO',
    'DOUTORADO',
]
STATUS_VAGA_VALUES = ['EM_ANDAMENTO', 'CONCLUIDA', 'PAUSADA', 'CANCELADA']


class VagaCreateSchema(Schema):
    """Schema para criar nova vaga."""
    titulo = fields.Str(required=True, validate=validate.Length(min=3, max=255))
    codigo = fields.Str(allow_none=True, validate=validate.Length(max=50))
    descricao = fields.Str(allow_none=True)
    area_atuacao = fields.Str(allow_none=True, validate=validate.Length(max=100))
    tipo_vaga = fields.Str(allow_none=True, validate=validate.OneOf(TIPO_VAGA_VALUES))

    nivel_escolaridade = fields.Str(allow_none=True, validate=validate.OneOf(NIVEL_ESCOLARIDADE_VALUES))
    cursos_relevantes = fields.Raw(allow_none=True)
    anos_experiencia = fields.Int(allow_none=True)
    experiencias_relevantes = fields.Str(allow_none=True)

    regime_trabalho = fields.Str(allow_none=True, validate=validate.OneOf(REGIME_TRABALHO_VALUES))
    endereco = fields.Str(allow_none=True)
    cidade = fields.Str(allow_none=True)
    estado = fields.Str(allow_none=True, validate=validate.Length(max=2))
    pais = fields.Str(allow_none=True)

    tipo_contrato = fields.Str(allow_none=True, validate=validate.OneOf(TIPO_CONTRATO_VALUES))
    jornada_trabalho = fields.Str(allow_none=True, validate=validate.OneOf(JORNADA_TRABALHO_VALUES))
    horario_inicio = fields.Str(allow_none=True, validate=validate.Length(max=5))
    horario_fim = fields.Str(allow_none=True, validate=validate.Length(max=5))

    salario_minimo = fields.Float(allow_none=True)
    salario_maximo = fields.Float(allow_none=True)
    margem_comissao = fields.Float(allow_none=True)
    beneficios = fields.Raw(allow_none=True)

    responsabilidades = fields.Str(allow_none=True)
    requisitos = fields.Str(allow_none=True)
    idiomas = fields.Raw(allow_none=True)
    soft_skills = fields.Raw(allow_none=True)

    fluxo_etapas_id = fields.Int(allow_none=True)
    status = fields.Str(allow_none=True, validate=validate.OneOf(STATUS_VAGA_VALUES))
    data_publicacao = fields.Raw(allow_none=True)
    data_fechamento = fields.Raw(allow_none=True)
    justificativa_abertura = fields.Str(allow_none=True)
    justificativa_fechamento = fields.Str(allow_none=True)
    empresa_confidencial = fields.Bool(allow_none=True)
    logo_vaga_url = fields.Str(allow_none=True)
    empresa_filial_id = fields.Int(allow_none=True)
    empresa_id = fields.Int(allow_none=True)
    tag_ids = fields.List(fields.Int(), allow_none=True)

    setor = fields.Str(allow_none=True)
    setores = fields.List(fields.Raw(), allow_none=True)
    vagas_disponiveis = fields.Int(allow_none=True)

    class Meta:
        ordered = True
        unknown = EXCLUDE


class VagaUpdateSchema(VagaCreateSchema):
    """Schema para atualizar vaga."""
    titulo = fields.Str(allow_none=True, validate=validate.Length(min=3, max=255))


class VagaSchema(Schema):
    """Schema para serializar vaga (saida)."""
    id = fields.Int(dump_only=True)
    titulo = fields.Str()
    codigo = fields.Str(allow_none=True)
    descricao = fields.Str(allow_none=True)
    area_atuacao = fields.Str(allow_none=True)
    tipo_vaga = fields.Str(allow_none=True)

    nivel_escolaridade = fields.Str(allow_none=True)
    cursos_relevantes = fields.Raw(allow_none=True)
    anos_experiencia = fields.Int(allow_none=True)
    experiencias_relevantes = fields.Str(allow_none=True)

    regime_trabalho = fields.Str(allow_none=True)
    endereco = fields.Str(allow_none=True)
    cidade = fields.Str(allow_none=True)
    estado = fields.Str(allow_none=True)
    pais = fields.Str(allow_none=True)

    tipo_contrato = fields.Str(allow_none=True)
    jornada_trabalho = fields.Str(allow_none=True)
    horario_inicio = fields.Str(allow_none=True)
    horario_fim = fields.Str(allow_none=True)

    salario_minimo = fields.Float(allow_none=True)
    salario_maximo = fields.Float(allow_none=True)
    margem_comissao = fields.Float(allow_none=True)
    beneficios = fields.Raw(allow_none=True)

    responsabilidades = fields.Str(allow_none=True)
    requisitos = fields.Str(allow_none=True)
    idiomas = fields.Raw(allow_none=True)
    soft_skills = fields.Raw(allow_none=True)

    fluxo_etapas_id = fields.Int(allow_none=True)
    status = fields.Str(allow_none=True)
    data_publicacao = fields.Str(allow_none=True)
    data_fechamento = fields.Str(allow_none=True)
    justificativa_abertura = fields.Str(allow_none=True)
    justificativa_fechamento = fields.Str(allow_none=True)
    empresa_confidencial = fields.Bool(allow_none=True)
    logo_vaga_url = fields.Str(allow_none=True)

    empresa_id = fields.Int()
    empresa_filial_id = fields.Int(allow_none=True)
    empresa_filial_nome = fields.Str(allow_none=True)
    tag_ids = fields.List(fields.Int(), allow_none=True)
    setor = fields.Str(allow_none=True)
    setores = fields.List(fields.Dict(), allow_none=True)
    total_candidatos = fields.Int(allow_none=True)
    vagas_disponiveis = fields.Int(allow_none=True)
    total_visualizacoes = fields.Int(allow_none=True)

    data_criacao = fields.Str(allow_none=True)
    data_atualizacao = fields.Str(allow_none=True)

    class Meta:
        ordered = True
        unknown = EXCLUDE


class KanbanColunaSchema(Schema):
    """Schema para uma coluna do Kanban."""
    id = fields.Int(allow_none=True)
    ordem = fields.Int()
    titulo = fields.Str()
    sub_etapas = fields.List(fields.Dict(), allow_none=True)
    cards = fields.List(fields.Dict())
    total = fields.Int()
    
    class Meta:
        ordered = True


class KanbanSchema(Schema):
    """Schema para estrutura de Kanban de uma vaga."""
    vaga = fields.Nested(VagaSchema)
    colunas = fields.List(fields.Nested(KanbanColunaSchema))
    total_candidaturas = fields.Int()
    
    class Meta:
        ordered = True


class DashboardVagaSchema(Schema):
    """Schema para dashboard de uma vaga."""
    vaga = fields.Nested(VagaSchema)
    total_candidatos = fields.Int()
    contagem_status = fields.Dict()
    contagem_etapa = fields.Dict()
    contratados = fields.Int()
    taxa_conversao = fields.Float()
    
    class Meta:
        ordered = True
