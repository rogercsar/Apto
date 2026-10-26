"""
Rotas para autenticação de candidatos (portal separado).
Login, registro, reset de senha, e renovação de tokens.
"""
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError

from src.services.candidato_auth_service import CandidatoAuthService
from src.schemas.candidato_auth_schema import (
    CandidatoRegistroSchema,
    CandidatoLoginSchema,
    CandidatoSolicitarResetSchema,
    CandidatoResetSenhaSchema,
    CandidatoAlterarSenhaSchema,
    CandidatoRefreshTokenSchema
)
from src.schemas.candidato_schema import CandidatoUpdateSchema
from src.utils.candidato_auth_utils import requer_autenticacao_candidato

candidato_auth_bp = Blueprint('candidato_auth', __name__)


# ==================== REGISTRO ====================

@candidato_auth_bp.route('/candidato/auth/registro', methods=['POST'])
def registro():
    """
    Registra um novo candidato.
    
    Body esperado:
    {
        "nome": "João Silva",
        "email_login": "joao@email.com",
        "email_contato": "joao.silva@email.com",
        "telefone": "11999999999",
        "data_nascimento": "1990-05-15",
        "cpf": "12345678900",
        "senha": "senha123",
        "confirmar_senha": "senha123"
    }
    """
    try:
        dados = request.json or {}
        
        # Valida com schema
        schema = CandidatoRegistroSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({
                'erro': 'Validação falhou',
                'detalhes': e.messages
            }), 422
        
        # Valida se senhas coincidem
        if dados_validados.get('senha') != dados_validados.get('confirmar_senha'):
            return jsonify({
                'erro': 'As senhas não correspondem'
            }), 422
        
        # Extrai IP e User-Agent para auditoria de consentimento LGPD (Art. 8º, § 2º)
        ip_origem = request.headers.get('X-Forwarded-For')
        if ip_origem:
            ip_origem = ip_origem.split(',')[0].strip()
        else:
            ip_origem = request.remote_addr
        user_agent = (request.headers.get('User-Agent') or '')[:255]

        # Registra candidato
        candidato, credencial = CandidatoAuthService.registrar_candidato(
            nome=dados_validados['nome'],
            email_login=dados_validados['email_login'],
            email_contato=dados_validados['email_contato'],
            telefone=dados_validados['telefone'],
            data_nascimento=dados_validados['data_nascimento'].isoformat() if hasattr(dados_validados['data_nascimento'], 'isoformat') else dados_validados['data_nascimento'],
            cpf=dados_validados['cpf'],
            senha=dados_validados['senha'],
            escolaridade=dados_validados.get('escolaridade'),
            cidade=dados_validados.get('cidade'),
            estado=dados_validados.get('estado'),
            anos_experiencia=dados_validados.get('anos_experiencia'),
            pretensao_salarial=dados_validados.get('pretensao_salarial'),
            modalidade_trabalho=dados_validados.get('modalidade_trabalho'),
            cnh=dados_validados.get('cnh'),
            disponibilidade_inicio=dados_validados.get('disponibilidade_inicio'),
            consentimento_lgpd=dados_validados.get('consentimento_lgpd', True),
            ip_consentimento=ip_origem,
            versao_termos=dados_validados.get('versao_termos', '1.0'),
            versao_aviso_privacidade=dados_validados.get('versao_aviso_privacidade', '1.0'),
            user_agent_consentimento=user_agent
        )
        
        if not candidato:
            return jsonify({
                'erro': credencial  # credencial aqui contém a mensagem de erro
            }), 400
        
        # Gera tokens
        token_acesso = CandidatoAuthService.gerar_token_acesso(credencial.id)
        token_refresh = CandidatoAuthService.gerar_token_refresh(credencial.id)
        
        return jsonify({
            'mensagem': 'Candidato registrado com sucesso',
            'candidato': {
                'id': candidato.id,
                'nome': candidato.nome,
                'email': candidato.email,
                'telefone': candidato.telefone
            },
            'tokens': {
                'acesso': token_acesso,
                'refresh': token_refresh
            }
        }), 201
    
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em registro: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'erro': f'Erro ao registrar candidato: {str(e)}'
        }), 500


# ==================== LOGIN ====================

@candidato_auth_bp.route('/candidato/auth/login', methods=['POST'])
def login():
    """
    Autentica um candidato.
    
    Body esperado:
    {
        "email_login": "joao@email.com",
        "senha": "senha123"
    }
    """
    try:
        dados = request.json or {}
        
        # Valida com schema
        schema = CandidatoLoginSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({
                'erro': 'Validação falhou',
                'detalhes': e.messages
            }), 422
        
        # Faz login
        credencial, tokens_ou_erro = CandidatoAuthService.fazer_login(
            email_login=dados_validados['email_login'],
            senha=dados_validados['senha']
        )
        
        if not credencial:
            return jsonify({
                'erro': tokens_ou_erro  # Contém mensagem de erro
            }), 401
        
        return jsonify({
            'mensagem': 'Login realizado com sucesso',
            'tokens': tokens_ou_erro,
            'credencial': credencial.to_dict()
        }), 200
    
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em login: {str(e)}")
        return jsonify({
            'erro': f'Erro ao fazer login: {str(e)}'
        }), 500


# ==================== REFRESH TOKEN ====================

@candidato_auth_bp.route('/candidato/auth/refresh-token', methods=['POST'])
def refresh_token():
    """
    Renova o token de acesso usando um refresh token válido.
    
    Body esperado:
    {
        "refresh_token": "token_anterior..."
    }
    """
    try:
        dados = request.json or {}
        
        # Valida com schema
        schema = CandidatoRefreshTokenSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({
                'erro': 'Validação falhou',
                'detalhes': e.messages
            }), 422
        
        # Renova token
        novo_token = CandidatoAuthService.renovar_token_acesso(
            dados_validados['refresh_token']
        )
        
        if not novo_token:
            return jsonify({
                'erro': 'Refresh token inválido ou expirado'
            }), 401
        
        return jsonify({
            'mensagem': 'Token renovado com sucesso',
            'tokens': {
                'acesso': novo_token
            }
        }), 200
    
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em refresh_token: {str(e)}")
        return jsonify({
            'erro': f'Erro ao renovar token: {str(e)}'
        }), 500


# ==================== RESET DE SENHA ====================

@candidato_auth_bp.route('/candidato/auth/solicitar-reset', methods=['POST'])
def solicitar_reset_senha():
    """
    Solicita um código OTP para reset de senha e envia por e-mail.
    """
    try:
        dados = request.json or {}
        
        schema = CandidatoSolicitarResetSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erro': 'Validação falhou', 'detalhes': e.messages}), 422
        
        email_login = dados_validados['email_login'].strip()
        token = CandidatoAuthService.solicitar_reset_senha(email_login)
        
        if not token:
            return jsonify({'erro': 'usuario ou email nao encontrado'}), 404
            
        from src.services.email_service import EmailService
        email_service = EmailService()
        email_service.send_email(
            to_email=email_login,
            subject="Apto - Código de Recuperação de Senha",
            body_html=f"<p>Você solicitou a recuperação de senha do portal de vagas.</p><p>Seu código de verificação é: <strong>{token}</strong></p><p>Este código expira em 15 minutos.</p>"
        )
        
        return jsonify({
            'mensagem': 'Código de redefinição enviado com sucesso.'
        }), 200
    
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em solicitar_reset_senha: {str(e)}")
        return jsonify({'erro': f'Erro ao solicitar reset: {str(e)}'}), 500


@candidato_auth_bp.route('/candidato/auth/validar-codigo-senha', methods=['POST'])
def validar_codigo_senha():
    """
    Apenas valida se o código OTP informado está correto e não expirou.
    """
    from src.schemas.candidato_auth_schema import CandidatoValidarCodigoSchema
    try:
        dados = request.json or {}
        schema = CandidatoValidarCodigoSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erro': 'Validação falhou', 'detalhes': e.messages}), 422
        
        valido, mensagem = CandidatoAuthService.validar_codigo_reset(
            email_login=dados_validados['email_login'],
            token_reset=dados_validados['codigo']
        )
        
        if not valido:
            return jsonify({'valido': False, 'erro': mensagem}), 400
            
        return jsonify({'valido': True, 'mensagem': mensagem}), 200
        
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em validar_codigo_senha: {str(e)}")
        return jsonify({'erro': f'Erro ao validar código: {str(e)}'}), 500


@candidato_auth_bp.route('/candidato/auth/reset-senha', methods=['POST'])
def reset_senha():
    """
    Reseta a senha usando um código válido cruzado com o e-mail.
    """
    try:
        dados = request.json or {}
        
        schema = CandidatoResetSenhaSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({'erro': 'Validação falhou', 'detalhes': e.messages}), 422
        
        if dados_validados['nova_senha'] != dados_validados['confirmar_senha']:
            return jsonify({'erro': 'As senhas não correspondem'}), 422
        
        resultado = CandidatoAuthService.reset_senha(
            email_login=dados_validados['email_login'],
            token_reset=dados_validados['token'],
            nova_senha=dados_validados['nova_senha'],
            confirmar_senha=dados_validados['confirmar_senha']
        )
        
        if resultado is not True:
            return jsonify({'erro': resultado}), 400
        
        return jsonify({'mensagem': 'Senha redefinida com sucesso. Faça login novamente.'}), 200
    
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em reset_senha: {str(e)}")
        return jsonify({'erro': f'Erro ao resetar senha: {str(e)}'}), 500


# ==================== ALTERAR SENHA (AUTENTICADO) ====================

@candidato_auth_bp.route('/candidato/auth/alterar-senha', methods=['POST'])
@requer_autenticacao_candidato
def alterar_senha():
    """
    Altera a senha do candidato autenticado.
    Requer token de acesso válido.
    
    Body esperado:
    {
        "senha_atual": "senhaAnterior123",
        "nova_senha": "novaSenha456",
        "confirmar_senha": "novaSenha456"
    }
    """
    try:
        credencial = request.credencial_candidato
        dados = request.json or {}
        
        # Valida com schema
        schema = CandidatoAlterarSenhaSchema()
        try:
            dados_validados = schema.load(dados)
        except ValidationError as e:
            return jsonify({
                'erro': 'Validação falhou',
                'detalhes': e.messages
            }), 422
        
        # Valida senhas
        if dados_validados['nova_senha'] != dados_validados['confirmar_senha']:
            return jsonify({
                'erro': 'As novas senhas não correspondem'
            }), 422
        
        # Altera senha
        resultado = CandidatoAuthService.alterar_senha(
            credencial_id=credencial.id,
            senha_atual=dados_validados['senha_atual'],
            nova_senha=dados_validados['nova_senha'],
            confirmar_senha=dados_validados['confirmar_senha']
        )
        
        if resultado is not True:
            return jsonify({
                'erro': resultado  # Contém mensagem de erro
            }), 400
        
        return jsonify({
            'mensagem': 'Senha alterada com sucesso'
        }), 200
    
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em alterar_senha: {str(e)}")
        return jsonify({
            'erro': f'Erro ao alterar senha: {str(e)}'
        }), 500


# ==================== EXCLUSÃO DE CONTA (LGPD ART. 18, VI) ====================

@candidato_auth_bp.route('/candidato/auth/excluir-conta', methods=['POST', 'DELETE'])
@requer_autenticacao_candidato
def excluir_conta_candidato():
    """
    Exclui voluntariamente a conta do candidato sob demanda da LGPD.
    Anonimiza dados pessoais ativos e aplica carência de 10 dias para novo cadastro.
    """
    try:
        credencial = request.credencial_candidato
        dados = request.json or {}
        senha = dados.get('senha')
        motivo = dados.get('motivo')

        sucesso, msg = CandidatoAuthService.excluir_conta_candidato(
            credencial_id=credencial.id,
            senha=senha,
            motivo=motivo
        )

        if not sucesso:
            return jsonify({'erro': msg}), 400

        return jsonify({
            'mensagem': msg,
            'sucesso': True
        }), 200

    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro em excluir_conta_candidato: {str(e)}")
        return jsonify({'erro': f'Erro ao processar exclusão da conta: {str(e)}'}), 500


# ==================== PERFIL (AUTENTICADO) ====================

@candidato_auth_bp.route('/candidato/auth/perfil', methods=['GET', 'POST', 'PUT'], strict_slashes=False)
@candidato_auth_bp.route('/candidato/auth/perfil/', methods=['GET', 'POST', 'PUT'])
@requer_autenticacao_candidato
def perfil_handler():
    """
    Obtém ou atualiza os dados do perfil do candidato autenticado.
    """
    candidato = request.candidato
    print(f"[CANDIDATO_AUTH] Perfil Handler - Method: {request.method}")
    
    if request.method == 'GET':
        try:
            credencial = request.credencial_candidato
            return jsonify({
                'candidato': candidato.to_dict(),
                'credencial': credencial.to_dict()
            }), 200
        except Exception as e:
            print(f"[CANDIDATO_AUTH] Erro em obter_perfil: {str(e)}")
            return jsonify({'erro': f'Erro ao obter perfil: {str(e)}'}), 500
            
    elif request.method in ['POST', 'PUT']:
        try:
            dados = request.json or {}
            
            # Valida com schema
            schema = CandidatoUpdateSchema()
            try:
                dados_validados = schema.load(dados)
            except ValidationError as e:
                print(f"[CANDIDATO_AUTH] Validação falhou para candidado {candidato.id}: {e.messages}")
                return jsonify({
                    'erro': 'Validação falhou',
                    'detalhes': e.messages
                }), 422
            
            # Atualiza perfil
            candidato_atualizado = CandidatoAuthService.atualizar_perfil(
                candidato_id=candidato.id,
                dados=dados_validados
            )
            
            return jsonify({
                'mensagem': 'Perfil atualizado com sucesso',
                'candidato': candidato_atualizado.to_dict()
            }), 200
        except Exception as e:
            print(f"[CANDIDATO_AUTH] Erro em atualizar_perfil: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({'erro': f'Erro ao atualizar perfil: {str(e)}'}), 500

@candidato_auth_bp.route('/candidato/auth/perfil/parse-curriculo', methods=['POST'])
@requer_autenticacao_candidato
def parse_curriculo_handler():
    """
    Recebe um PDF de upload, extrai o texto e retorna um JSON heurístico.
    """
    if 'cv' not in request.files:
        return jsonify({'erro': 'Nenhum arquivo enviado com a chave "cv"'}), 400
        
    file = request.files['cv']
    if file.filename == '':
        return jsonify({'erro': 'Nenhum arquivo selecionado'}), 400
        
    if not file.filename.lower().endswith('.pdf'):
        return jsonify({'erro': 'O arquivo deve ser um PDF'}), 400
        
    try:
        from src.utils.cv_parser import parse_pdf_cv
        
        # Passa o file stream diretamente pro parser
        parsed_data = parse_pdf_cv(file)
        
        if "erro" in parsed_data:
            return jsonify({'erro': parsed_data["erro"]}), 422
            
        print(f"[CANDIDATO_AUTH] PDF Processado com heurística de {file.filename}")
        return jsonify({'dados': parsed_data}), 200
        
    except Exception as e:
        print(f"[CANDIDATO_AUTH] Erro interno em parse_curriculo: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao processar PDF: {str(e)}'}), 500

