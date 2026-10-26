"""
Schemas de validação - src/schemas/base.py
Marshmallow schemas para validação de entrada em todas as rotas
"""
from marshmallow import Schema, fields, validate, ValidationError, pre_load
import re

class EmailField(fields.Email):
    """Campo de email com validações extras"""
    
    def __init__(self, *args, **kwargs):
        kwargs['required'] = kwargs.get('required', True)
        kwargs['error_messages'] = kwargs.get('error_messages', {})
        kwargs['error_messages'].update({
            'required': 'Email é obrigatório',
            'invalid': 'Email inválido'
        })
        super().__init__(*args, **kwargs)

class PasswordField(fields.String):
    """Campo de senha com validações de força"""
    
    def __init__(self, min_length=8, require_uppercase=True, 
                 require_number=True, *args, **kwargs):
        self.min_length = min_length
        self.require_uppercase = require_uppercase
        self.require_number = require_number
        
        kwargs['required'] = kwargs.get('required', True)
        kwargs['load_only'] = True  # Não serializar passwords
        
        super().__init__(*args, **kwargs)
    
    def _deserialize(self, value, attr, data, **kwargs):
        """Valida a força da senha"""
        if not isinstance(value, str):
            raise ValidationError('Senha deve ser texto')
        
        # Verificar comprimento
        if len(value) < self.min_length:
            raise ValidationError(
                f'Senha deve ter no mínimo {self.min_length} caracteres'
            )
        
        # Verificar maiúscula
        if self.require_uppercase and not any(c.isupper() for c in value):
            raise ValidationError(
                'Senha deve conter pelo menos uma letra maiúscula'
            )
        
        # Verificar número
        if self.require_number and not any(c.isdigit() for c in value):
            raise ValidationError(
                'Senha deve conter pelo menos um número'
            )
        
        # Bloquear caracteres perigosos
        if not all(c.isalnum() or c in '!@#$%^&*()_+-=' for c in value):
            raise ValidationError(
                'Senha contém caracteres inválidos. Use only: a-z, A-Z, 0-9, !@#$%^&*()_+=-'
            )
        
        return value

class NameField(fields.String):
    """Campo de nome com validações"""
    
    def __init__(self, *args, **kwargs):
        kwargs['required'] = kwargs.get('required', True)
        kwargs['validate'] = validate.And(
            validate.Length(min=3, max=100),
            validate.Regexp(r'^[a-zA-ZÀ-ÿ\s\-\.\']+$', error='Nome contém caracteres inválidos')
        )
        kwargs['error_messages'] = {
            'required': 'Nome é obrigatório',
            'validator_failed': 'Nome deve ter entre 3 e 100 caracteres'
        }
        super().__init__(*args, **kwargs)

# ==================== SCHEMAS DE AUTENTICAÇÃO ====================

class LoginSchema(Schema):
    """Validação para login"""
    
    email = EmailField(required=True)
    senha = fields.String(
        required=True,
        error_messages={'required': 'Senha é obrigatória'}
    )

class RegistroSchema(Schema):
    """Validação para registro de usuário"""
    
    email = EmailField(required=True)
    senha = PasswordField(required=True)
    confirmar_senha = fields.String(
        required=True,
        load_only=True,
        error_messages={'required': 'Confirmação de senha é obrigatória'}
    )
    nome = NameField(required=True)
    
    def validate_senhas_coincidem(self, data):
        """Valida se senhas coincidem"""
        if data.get('senha') != data.get('confirmar_senha'):
            raise ValidationError({
                'confirmar_senha': ['Senhas não coincidem']
            })

class ResetSenhaSchema(Schema):
    """Validação para reset de senha"""
    
    email = EmailField(required=True)

class MudarSenhaSchema(Schema):
    """Validação para mudança de senha autenticada"""
    
    senha_atual = fields.String(required=True, load_only=True)
    senha_nova = PasswordField(required=True)
    confirmar_senha = fields.String(required=True, load_only=True)
    
    def validate_senhas_coincidem(self, data):
        """Valida se novas senhas coincidem"""
        if data.get('senha_nova') != data.get('confirmar_senha'):
            raise ValidationError({
                'confirmar_senha': ['Senhas não coincidem']
            })
    
    def validate_senhas_diferentes(self, data):
        """Valida se nova senha é diferente da atual"""
        if data.get('senha_atual') == data.get('senha_nova'):
            raise ValidationError({
                'senha_nova': ['Senha nova deve ser diferente da atual']
            })

# ==================== SCHEMAS DE NEGÓCIO ====================

class VagaSchema(Schema):
    """Validação para criação/atualização de vaga"""
    
    titulo = fields.String(
        required=True,
        validate=validate.Length(min=5, max=200)
    )
    descricao = fields.String(
        required=True,
        validate=validate.Length(min=20, max=5000)
    )
    empresa_id = fields.Integer(required=True)
    salario_minimo = fields.Float(allow_none=True)
    salario_maximo = fields.Float(allow_none=True)
    ativa = fields.Boolean(load_default=True)
    
    def validate_salarios(self, data):
        """Valida faixa salarial"""
        minimo = data.get('salario_minimo')
        maximo = data.get('salario_maximo')
        
        if minimo and maximo and minimo > maximo:
            raise ValidationError({
                'salario_maximo': ['Salário máximo deve ser maior que mínimo']
            })

class CandidatoSchema(Schema):
    """Validação para criação de candidato"""
    
    nome = NameField(required=True)
    email = EmailField(required=True)
    telefone = fields.String(
        allow_none=True,
        validate=validate.Regexp(r'^\+?[\d\s\-\(\)]{10,}$', error='Telefone inválido')
    )
    cpf = fields.String(
        allow_none=True,
        validate=validate.Regexp(r'^\d{3}\.\d{3}\.\d{3}-\d{2}$', error='CPF inválido')
    )

# ==================== BASE SCHEMA COM PRÉ-PROCESSAMENTO ====================

class BaseSchema(Schema):
    """Schema base com pré-processamento de segurança"""
    
    @pre_load
    def sanitize_input(self, data, **kwargs):
        """Sanitiza entradas perigosas antes de validar"""
        # Remove espaços extras
        for field, value in data.items():
            if isinstance(value, str):
                data[field] = value.strip()
        
        return data
