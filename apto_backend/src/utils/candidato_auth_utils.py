"""
Utilitários para autenticação de candidatos (portal separado).
Decoradores e helpers para proteger rotas de candidatos.
"""
from functools import wraps
from flask import request, jsonify, current_app
from src.services.candidato_auth_service import CandidatoAuthService
from src.models import CredencialCandidato


def extrair_token_candidato():
    """Extrai o JWT de candidato do header Authorization."""
    auth_header = request.headers.get('Authorization')
    if not auth_header:
        return None
    
    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != 'bearer':
        return None
    
    return parts[1]


def obter_credencial_do_token():
    """
    Valida o token e retorna a credencial do candidato.
    Retorna: CredencialCandidato ou None
    """
    token = extrair_token_candidato()
    if not token:
        return None
    
    payload = CandidatoAuthService.validar_token(token)
    if not payload:
        return None
    
    credencial_id = payload.get('credencial_id')
    if not credencial_id:
        return None
    
    credencial = CandidatoAuthService.obter_credencial(credencial_id)
    return credencial


def requer_autenticacao_candidato(f):
    """
    Decorator que requer autenticação de candidato.
    Verifica JWT válido no header Authorization.
    Insere 'credencial_candidato' no contexto da request.
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        credencial = obter_credencial_do_token()
        
        if not credencial:
            return jsonify({
                'erro': 'Acesso negado. Autenticação de candidato requerida.',
                'codigo_erro': 'AUTH_CANDIDATO_REQUERIDA'
            }), 401
        
        # Insere credencial no contexto para acesso na função
        request.credencial_candidato = credencial
        request.candidato = credencial.candidato
        
        return f(*args, **kwargs)
    
    return decorated_function


def apenas_candidato_dono(f):
    """
    Decorator adicional que valida se o candidato só pode acessar seus próprios dados.
    Deve ser usado DEPOIS de requer_autenticacao_candidato.
    Valida se o candidato_id na URL é igual ao candidato autenticado.
    """
    @wraps(f)
    def decorated_function(candidato_id, *args, **kwargs):
        credencial = getattr(request, 'credencial_candidato', None)
        candidato = getattr(request, 'candidato', None)
        
        if not credencial or not candidato:
            return jsonify({
                'erro': 'Acesso negado. Autenticação de candidato requerida.',
                'codigo_erro': 'AUTH_CANDIDATO_REQUERIDA'
            }), 401
        
        # Valida propriedade
        if candidato.id != int(candidato_id):
            return jsonify({
                'erro': 'Acesso negado. Você só pode acessar seus próprios dados.',
                'codigo_erro': 'ACESSO_NEGADO_PROPRIEDADE'
            }), 403
        
        return f(candidato_id, *args, **kwargs)
    
    return decorated_function
