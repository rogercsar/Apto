"""
Schemas para autenticação de candidatos.
Validação de entrada/saída com Marshmallow.
"""
from marshmallow import Schema, fields, validate, ValidationError


class CandidatoRegistroSchema(Schema):
    """Schema para registro de novo candidato."""
    nome = fields.String(required=True, validate=validate.Length(min=3))
    email_login = fields.Email(required=True)
    email_contato = fields.Email(required=True)
    telefone = fields.String(required=True, validate=validate.Length(min=10))
    data_nascimento = fields.Date(required=True)  # YYYY-MM-DD
    cpf = fields.String(required=True, validate=validate.Length(min=11, max=14))
    senha = fields.String(required=True, validate=validate.Length(min=6))
    confirmar_senha = fields.String(required=True, validate=validate.Length(min=6))
    
    # Campos opcionais (preenchidos depois no perfil)
    escolaridade = fields.String(load_default=None, allow_none=True)
    cidade = fields.String(load_default=None, allow_none=True)
    estado = fields.String(load_default=None, allow_none=True)
    anos_experiencia = fields.Integer(load_default=None, allow_none=True)
    pretensao_salarial = fields.Float(load_default=None, allow_none=True)
    modalidade_trabalho = fields.String(load_default=None, allow_none=True)
    cnh = fields.String(load_default=None, allow_none=True)
    disponibilidade_inicio = fields.String(load_default=None, allow_none=True)
    
    # LGPD Aceite obrigatório
    consentimento_lgpd = fields.Boolean(
        required=True, 
        validate=validate.Equal(True, error="É necessário ler e aceitar os Termos de Uso e o Aviso de Privacidade para criar sua conta.")
    )
    versao_termos = fields.String(load_default='1.0', allow_none=True)
    versao_aviso_privacidade = fields.String(load_default='1.0', allow_none=True)

    class Meta:
        ordered = True

    def validate_senhas(data):
        """Valida se as senhas coincidem."""
        if data.get('senha') != data.get('confirmar_senha'):
            raise ValidationError("As senhas não correspondem", field_name='confirmar_senha')


class CandidatoLoginSchema(Schema):
    """Schema para login de candidato."""
    email_login = fields.Email(required=True)
    senha = fields.String(required=True)

    class Meta:
        ordered = True


class CandidatoSolicitarResetSchema(Schema):
    """Schema para solicitar reset de senha."""
    email_login = fields.Email(required=True)

    class Meta:
        ordered = True


class CandidatoResetSenhaSchema(Schema):
    """Schema para resetar senha."""
    email_login = fields.Email(required=True)
    token = fields.String(required=True)
    nova_senha = fields.String(required=True, validate=validate.Length(min=6))
    confirmar_senha = fields.String(required=True, validate=validate.Length(min=6))

    class Meta:
        ordered = True

    def validate_senhas(data):
        """Valida se as senhas coincidem."""
        if data.get('nova_senha') != data.get('confirmar_senha'):
            raise ValidationError("As senhas não correspondem", field_name='confirmar_senha')

class CandidatoValidarCodigoSchema(Schema):
    """Schema para validar o código OTP recebido por email."""
    email_login = fields.Email(required=True)
    codigo = fields.String(required=True, validate=validate.Length(min=6, max=6))

    class Meta:
        ordered = True


class CandidatoAlterarSenhaSchema(Schema):
    """Schema para alterar senha do candidato autenticado."""
    senha_atual = fields.String(required=True)
    nova_senha = fields.String(required=True, validate=validate.Length(min=6))
    confirmar_senha = fields.String(required=True, validate=validate.Length(min=6))

    class Meta:
        ordered = True

    def validate_senhas(data):
        """Valida se as novas senhas coincidem."""
        if data.get('nova_senha') != data.get('confirmar_senha'):
            raise ValidationError("As novas senhas não correspondem", field_name='confirmar_senha')


class CandidatoRefreshTokenSchema(Schema):
    """Schema para renovar token de acesso."""
    refresh_token = fields.String(required=True)

    class Meta:
        ordered = True


class CredencialCandidatoSchema(Schema):
    """Schema para serializar credencial de candidato."""
    id = fields.Integer()
    candidato_id = fields.Integer()
    email_login = fields.Email()
    ativo = fields.Boolean()
    email_verificado = fields.Boolean()
    data_criacao = fields.DateTime()
    data_atualizacao = fields.DateTime()
    data_ultimo_login = fields.DateTime()

    class Meta:
        ordered = True
