"""
Schemas (DTOs) para Candidatos.
Responsáveis por validação de entrada e serialização de saída.
"""
import json

from marshmallow import Schema, fields, validate, ValidationError, pre_load, post_load, post_dump, EXCLUDE
from datetime import datetime


class CandidatoCreateSchema(Schema):
    """
    Schema para criar novo candidato.
    Campos obrigatórios: nome, email, telefone, data_nascimento, cpf, vaga_id
    """
    # Obrigatórios
    nome = fields.Str(
        required=True,
        validate=validate.Length(min=3, max=255),
        error_messages={'required': 'Nome é obrigatório'}
    )
    email = fields.Email(
        required=True,
        error_messages={'required': 'Email é obrigatório', 'invalid': 'Email inválido'}
    )
    telefone = fields.Str(
        required=True,
        validate=validate.Length(min=10, max=20),
        error_messages={'required': 'Telefone é obrigatório'}
    )
    data_nascimento = fields.Date(
        required=True,
        format='%Y-%m-%d',
        error_messages={'required': 'Data de nascimento é obrigatória'}
    )
    cpf = fields.Str(
        required=True,
        validate=validate.Length(min=11, max=14),
        error_messages={'required': 'CPF é obrigatório'}
    )
    vaga_id = fields.Int(
        allow_none=True,
        load_default=None
    )
    
    # Opcionais pessoais
    estado_civil = fields.Str(allow_none=True, validate=validate.Length(max=50))
    nacionalidade = fields.Str(allow_none=True, validate=validate.Length(max=50))
    
    # Opcionais endereço
    endereco = fields.Str(allow_none=True, validate=validate.Length(max=255))
    numero = fields.Str(allow_none=True, validate=validate.Length(max=20))
    cidade = fields.Str(allow_none=True, validate=validate.Length(max=100))
    estado = fields.Str(allow_none=True, validate=validate.Length(max=2))
    cep = fields.Str(allow_none=True, validate=validate.Length(max=10))
    
    # Opcionais links
    linkedin = fields.Str(allow_none=True, validate=validate.Length(max=500))
    portfolio = fields.Str(allow_none=True, validate=validate.Length(max=500))
    github = fields.Str(allow_none=True, validate=validate.Length(max=500))
    
    # Opcionais documentos
    curriculo_url = fields.Str(allow_none=True, validate=validate.Length(max=500))
    foto_url = fields.Str(allow_none=True, validate=validate.Length(max=500))
    
    # Opcionais profissional
    anos_experiencia = fields.Int(allow_none=True, validate=validate.Range(min=0, max=1000))
    pretensao_salarial = fields.Float(allow_none=True, validate=validate.Range(min=0))
    disponibilidade_inicio = fields.Str(allow_none=True, validate=validate.Length(max=100))
    modalidade_trabalho = fields.Str(allow_none=True, validate=validate.Length(max=50))
    tipo_contratacao = fields.Str(allow_none=True, validate=validate.Length(max=50))
    cnh = fields.Str(allow_none=True, validate=validate.Length(max=50))
    disponibilidade_viagem = fields.Bool(allow_none=True)
    escolaridade = fields.Raw(allow_none=True)
    experiencias = fields.Raw(allow_none=True)
    competencias = fields.Raw(allow_none=True)
    teste_comportamental = fields.Raw(allow_none=True)
    
    # Opcionais outros
    origem_candidato = fields.Str(allow_none=True, validate=validate.Length(max=100))
    consentimento_lgpd = fields.Bool(allow_none=True)
    banco_talentos = fields.Bool(allow_none=True)
    respostas_roteiro = fields.Str(allow_none=True)
    documentos_pessoais = fields.Str(allow_none=True)
    possui_deficiencia = fields.Bool(allow_none=True)
    sexo = fields.Str(allow_none=True, validate=validate.Length(max=20))
    raca_cor = fields.Str(allow_none=True, validate=validate.Length(max=50))
    orientacao_sexual = fields.Str(allow_none=True, validate=validate.Length(max=50))
    identidade_genero = fields.Str(allow_none=True, validate=validate.Length(max=50))
    nivel_escolaridade = fields.Str(allow_none=True, validate=validate.Length(max=100))
    
    @pre_load
    def normalize_urls(self, data, **kwargs):
        """Normaliza strings vazias para None em campos de URL e garante esquema http/https."""
        if not isinstance(data, dict):
            return data
        url_fields = {'linkedin', 'portfolio', 'github', 'curriculo_url', 'foto_url'}
        for field in list(data.keys()):
            if field in url_fields:
                val = data[field]
                if val == "":
                    data[field] = None
                elif isinstance(val, str):
                    val = val.strip()
                    if val and not val.startswith(('http://', 'https://')):
                        data[field] = 'https://' + val
        return data

    @pre_load
    def lowercase_email(self, data, **kwargs):
        """Normaliza email para minúsculas."""
        if 'email' in data:
            data['email'] = data['email'].strip().lower()

        for campo in ['escolaridade', 'experiencias', 'competencias']:
            valor = data.get(campo)
            if isinstance(valor, str):
                try:
                    data[campo] = json.loads(valor)
                except (TypeError, ValueError):
                    data[campo] = [item.strip() for item in valor.split(',') if item.strip()]
        return data

    class Meta:
        ordered = True
        unknown = EXCLUDE



class CandidatoUpdateSchema(Schema):
    """
    Schema para atualizar candidato.
    Todos os campos são opcionais (PATCH).
    Não permite alterar etapa_atual, resultado_etapa (use mover_etapa para isso).
    """
    nome = fields.Str(allow_none=True, validate=validate.Length(min=2, max=255))
    telefone = fields.Str(allow_none=True, validate=validate.Length(max=50))
    data_nascimento = fields.Date(allow_none=True, format='%Y-%m-%d')
    cpf = fields.Str(allow_none=True, validate=validate.Length(max=30))
    estado_civil = fields.Str(allow_none=True, validate=validate.Length(max=50))
    nacionalidade = fields.Str(allow_none=True, validate=validate.Length(max=50))
    
    endereco = fields.Str(allow_none=True, validate=validate.Length(max=255))
    numero = fields.Str(allow_none=True, validate=validate.Length(max=20))
    cidade = fields.Str(allow_none=True, validate=validate.Length(max=100))
    estado = fields.Str(allow_none=True, validate=validate.Length(max=50))
    cep = fields.Str(allow_none=True, validate=validate.Length(max=20))
    
    linkedin = fields.Str(allow_none=True, validate=validate.Length(max=500))
    portfolio = fields.Str(allow_none=True, validate=validate.Length(max=500))
    github = fields.Str(allow_none=True, validate=validate.Length(max=500))
    
    curriculo_url = fields.Str(allow_none=True, validate=validate.Length(max=500))
    foto_url = fields.Str(allow_none=True, validate=validate.Length(max=500))
    
    anos_experiencia = fields.Int(allow_none=True, validate=validate.Range(min=0, max=1000))
    pretensao_salarial = fields.Float(allow_none=True, validate=validate.Range(min=0))
    disponibilidade_inicio = fields.Str(allow_none=True, validate=validate.Length(max=100))
    modalidade_trabalho = fields.Str(allow_none=True, validate=validate.Length(max=50))
    tipo_contratacao = fields.Str(allow_none=True, validate=validate.Length(max=50))
    cnh = fields.Str(allow_none=True, validate=validate.Length(max=50))
    disponibilidade_viagem = fields.Bool(allow_none=True)
    escolaridade = fields.Raw(allow_none=True)
    experiencias = fields.Raw(allow_none=True)
    competencias = fields.Raw(allow_none=True)
    teste_comportamental = fields.Raw(allow_none=True)
    
    origem_candidato = fields.Str(allow_none=True, validate=validate.Length(max=100))
    vaga_id = fields.Int(allow_none=True)
    banco_talentos = fields.Bool(allow_none=True)
    observacoes = fields.Str(allow_none=True)
    respostas_roteiro = fields.Str(allow_none=True)
    documentos_pessoais = fields.Str(allow_none=True)
    possui_deficiencia = fields.Bool(allow_none=True)
    sexo = fields.Str(allow_none=True, validate=validate.Length(max=20))
    raca_cor = fields.Str(allow_none=True, validate=validate.Length(max=50))
    orientacao_sexual = fields.Str(allow_none=True, validate=validate.Length(max=50))
    identidade_genero = fields.Str(allow_none=True, validate=validate.Length(max=50))
    nivel_escolaridade = fields.Str(allow_none=True, validate=validate.Length(max=100))

    @pre_load
    def normalize_empty_strings(self, data, **kwargs):
        """Normaliza todas as strings vazias para None, limpa datas e garante URLs válidas."""
        if not isinstance(data, dict):
            return data
        url_fields = {'linkedin', 'portfolio', 'github', 'curriculo_url', 'foto_url'}
        for field, value in list(data.items()):
            if isinstance(value, str):
                val_strip = value.strip()
                if not val_strip:
                    data[field] = None
                elif field in url_fields:
                    if not val_strip.startswith(('http://', 'https://')):
                        data[field] = 'https://' + val_strip
                    else:
                        data[field] = val_strip
                elif field == 'data_nascimento':
                    if 'T' in val_strip:
                        data[field] = val_strip.split('T')[0]
                    elif '/' in val_strip:
                        parts = val_strip.split('/')
                        if len(parts) == 3 and len(parts[2]) == 4:
                            data[field] = f"{parts[2]}-{parts[1]}-{parts[0]}"
                        else:
                            data[field] = val_strip
                    else:
                        data[field] = val_strip
                elif field == 'pretensao_salarial':
                    cleaned = val_strip.replace('R$', '').replace('$', '').replace(' ', '').replace('.', '').replace(',', '.')
                    try:
                        data[field] = float(cleaned)
                    except ValueError:
                        data[field] = None
                elif field == 'anos_experiencia':
                    try:
                        data[field] = int(val_strip)
                    except ValueError:
                        data[field] = None
            elif value == "":
                data[field] = None
        return data

    @pre_load
    def normalize_arrays(self, data, **kwargs):
        for campo in ['escolaridade', 'experiencias', 'competencias', 'teste_comportamental']:
            valor = data.get(campo)
            if isinstance(valor, str):
                try:
                    data[campo] = json.loads(valor)
                except (TypeError, ValueError):
                    data[campo] = [item.strip() for item in valor.split(',') if item.strip()]
        return data
    
    class Meta:
        ordered = True
        unknown = EXCLUDE


class CandidatoSchema(Schema):
    """
    Schema para serializar candidato (saída/leitura).
    Retorna todos os dados do candidato com candidaturas aninhadas.
    """
    id = fields.Int(dump_only=True)
    nome = fields.Str()
    email = fields.Email()
    telefone = fields.Str()
    cpf = fields.Str()
    data_nascimento = fields.Date(format='%Y-%m-%d')
    
    estado_civil = fields.Str(allow_none=True)
    nacionalidade = fields.Str(allow_none=True)
    
    endereco = fields.Str(allow_none=True)
    numero = fields.Str(allow_none=True)
    cidade = fields.Str(allow_none=True)
    estado = fields.Str(allow_none=True)
    cep = fields.Str(allow_none=True)
    
    linkedin = fields.Str(allow_none=True, validate=validate.Length(max=500))
    portfolio = fields.Str(allow_none=True, validate=validate.Length(max=500))
    github = fields.Str(allow_none=True, validate=validate.Length(max=500))
    
    curriculo_url = fields.Str(allow_none=True, validate=validate.Length(max=500))
    foto_url = fields.Str(allow_none=True, validate=validate.Length(max=500))
    
    anos_experiencia = fields.Int(allow_none=True)
    pretensao_salarial = fields.Float(allow_none=True)
    
    disponibilidade_inicio = fields.Str(allow_none=True)
    modalidade_trabalho = fields.Str(allow_none=True)
    tipo_contratacao = fields.Str(allow_none=True)
    cnh = fields.Str(allow_none=True)
    disponibilidade_viagem = fields.Bool(allow_none=True)
    escolaridade = fields.Raw(allow_none=True)
    experiencias = fields.Raw(allow_none=True)
    competencias = fields.Raw(allow_none=True)
    teste_comportamental = fields.Raw(allow_none=True)
    
    origem_candidato = fields.Str(allow_none=True)
    consentimento_lgpd = fields.Bool()
    banco_talentos = fields.Bool()
    possui_deficiencia = fields.Bool(allow_none=True)
    sexo = fields.Str(allow_none=True)
    raca_cor = fields.Str(allow_none=True)
    orientacao_sexual = fields.Str(allow_none=True)
    identidade_genero = fields.Str(allow_none=True)
    nivel_escolaridade = fields.Str(allow_none=True)
    
    # Vaga principal (retrocompat)
    vaga_id = fields.Int(attribute='vaga_id_calculado', allow_none=True)
    vaga_titulo = fields.Str(allow_none=True)
    
    # Status e etapa (da candidatura principal)
    status = fields.Str(attribute='status_calculado')
    etapa_atual = fields.Str(attribute='etapa_atual_calculada')
    etapa_atual_id = fields.Int(allow_none=True)
    sub_etapa_id = fields.Str(allow_none=True)
    sub_etapa_nome = fields.Str(allow_none=True)
    resultado_etapa = fields.Str(allow_none=True)
    
    # Avaliações
    nota_overall = fields.Float(allow_none=True)
    fit_cultural_score = fields.Float(allow_none=True)
    disc_profile = fields.Str(allow_none=True)
    
    # Observações
    observacoes = fields.Str(allow_none=True)
    motivo_rejeicao = fields.Str(allow_none=True)
    respostas_roteiro = fields.Str(allow_none=True)
    
    # Auditoria
    data_inscricao = fields.DateTime(format='%Y-%m-%dT%H:%M:%S')
    data_atualizacao = fields.DateTime(format='%Y-%m-%dT%H:%M:%S')
    data_contratacao = fields.DateTime(allow_none=True, format='%Y-%m-%dT%H:%M:%S')
    
    # Relacionamentos
    empresa_id = fields.Int()
    
    # Candidaturas do candidato
    candidaturas = fields.Method('get_candidaturas', allow_none=True)

    def get_candidaturas(self, obj):
        candidaturas = getattr(obj, 'candidaturas', None)
        if not candidaturas:
            return []
        return [c.to_dict_resumido() if hasattr(c, 'to_dict_resumido') else c for c in candidaturas]
    
    @post_dump
    def post_dump_parse_json(self, data, **kwargs):
        """Garante que campos JSON sejam retornados como objetos/listas após o dump."""
        import json
        for campo in ['escolaridade', 'experiencias', 'competencias', 'teste_comportamental']:
            valor = data.get(campo)
            if isinstance(valor, str):
                try:
                    data[campo] = json.loads(valor)
                except (TypeError, ValueError):
                    data[campo] = []
            elif valor is None:
                data[campo] = []
        return data

    class Meta:
        ordered = True


class MoverEtapaSchema(Schema):
    """Schema para movimentação de candidato entre etapas."""
    etapa_destino = fields.Str(allow_none=True, validate=validate.Length(min=1))
    etapa_titulo = fields.Str(allow_none=True, validate=validate.Length(min=1))
    etapa_destino_id = fields.Int(allow_none=True)
    etapa_id = fields.Int(allow_none=True)
    resultado = fields.Str(
        allow_none=True,
        validate=validate.OneOf(['APROVADO', 'CLASSIFICADO', 'REPROVADO', 'EM_ANALISE', 'ACEITOU_PROPOSTA', 'RECUSOU_PROPOSTA', 'CONTRATADO'])
    )
    observacao = fields.Str(allow_none=True, validate=validate.Length(max=500))
    status = fields.Str(allow_none=True)
    vaga_id = fields.Int(allow_none=True)
    sub_etapa_id = fields.Raw(allow_none=True)
    sub_etapa_nome = fields.Str(allow_none=True)
    
    class Meta:
        ordered = True
        unknown = EXCLUDE


class AtualizarStatusSchema(Schema):
    """Schema para atualizar status de candidato."""
    status = fields.Str(allow_none=True)
    etapa_destino = fields.Str(allow_none=True)
    resultado = fields.Str(
        allow_none=True,
        validate=validate.OneOf(['APROVADO', 'CLASSIFICADO', 'REPROVADO', 'EM_ANALISE', 'ACEITOU_PROPOSTA', 'RECUSOU_PROPOSTA', 'CONTRATADO'])
    )
    vaga_id = fields.Int(allow_none=True)
    observacao = fields.Str(allow_none=True)
    sub_etapa_id = fields.Raw(allow_none=True)
    sub_etapa_nome = fields.Str(allow_none=True)
    
    class Meta:
        ordered = True
        unknown = EXCLUDE
