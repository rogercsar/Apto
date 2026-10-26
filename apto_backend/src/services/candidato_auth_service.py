"""
Service para autenticação de candidatos.
Gerencia login, registro, tokens JWT, e recuperação de senha.
"""
from datetime import datetime, timedelta
import jwt
import os
from functools import wraps
from flask import request, jsonify, current_app

from sqlalchemy import func
import hashlib
import secrets
from src.models import db, CredencialCandidato, Candidato, BloqueioCadastroExclusao, StatusCandidatoEnum


class CandidatoAuthService:
    """
    Service para autenticação de candidatos com JWT.
    Separado do sistema de usuários (admin/recrutadores).
    """

    # JWT configuration
    ALGORITHM = "HS256"
    
    @staticmethod
    def gerar_token_acesso(credencial_id, expiracao_horas=24):
        """
        Gera um JWT para candidato.
        Válido por 24 horas por padrão.
        """
        try:
            payload = {
                'credencial_id': credencial_id,
                'tipo': 'candidato',
                'exp': datetime.utcnow() + timedelta(hours=expiracao_horas),
                'iat': datetime.utcnow()
            }
            
            token = jwt.encode(
                payload,
                current_app.config['SECRET_KEY'],
                algorithm=CandidatoAuthService.ALGORITHM
            )
            
            return token
        except Exception as e:
            print(f"[CANDIDATO_AUTH] Erro ao gerar token: {str(e)}")
            raise

    @staticmethod
    def gerar_token_refresh(credencial_id, expiracao_dias=30):
        """
        Gera um refresh token JWT com validade maior.
        Válido por 30 dias por padrão.
        """
        try:
            payload = {
                'credencial_id': credencial_id,
                'tipo': 'refresh_candidato',
                'exp': datetime.utcnow() + timedelta(days=expiracao_dias),
                'iat': datetime.utcnow()
            }
            
            token = jwt.encode(
                payload,
                current_app.config['SECRET_KEY'],
                algorithm=CandidatoAuthService.ALGORITHM
            )
            
            return token
        except Exception as e:
            print(f"[CANDIDATO_AUTH] Erro ao gerar refresh token: {str(e)}")
            raise

    @staticmethod
    def validar_token(token_string):
        """
        Valida e decodifica um JWT de candidato.
        Retorna payload se válido, None se inválido.
        """
        try:
            payload = jwt.decode(
                token_string,
                current_app.config['SECRET_KEY'],
                algorithms=[CandidatoAuthService.ALGORITHM]
            )
            
            # Valida se é token de candidato (não refresh)
            if payload.get('tipo') == 'candidato':
                return payload
            
            return None
        except jwt.ExpiredSignatureError:
            print("[CANDIDATO_AUTH] Token expirado")
            return None
        except jwt.InvalidTokenError as e:
            print(f"[CANDIDATO_AUTH] Token inválido: {str(e)}")
            return None
        except Exception as e:
            print(f"[CANDIDATO_AUTH] Erro ao validar token: {str(e)}")
            return None

    @staticmethod
    def validar_refresh_token(token_string):
        """
        Valida um refresh token.
        Retorna payload se válido, None se inválido.
        """
        try:
            payload = jwt.decode(
                token_string,
                current_app.config['SECRET_KEY'],
                algorithms=[CandidatoAuthService.ALGORITHM]
            )
            
            # Valida se é refresh token
            if payload.get('tipo') == 'refresh_candidato':
                return payload
            
            return None
        except jwt.ExpiredSignatureError:
            print("[CANDIDATO_AUTH] Refresh token expirado")
            return None
        except jwt.InvalidTokenError as e:
            print(f"[CANDIDATO_AUTH] Refresh token inválido: {str(e)}")
            return None
        except Exception as e:
            print(f"[CANDIDATO_AUTH] Erro ao validar refresh token: {str(e)}")
            return None

    # ==================== LOGIN / REGISTRO ====================

    @staticmethod
    def registrar_candidato(nome, email_login, email_contato, telefone, data_nascimento, cpf, senha, 
                           escolaridade=None, cidade=None, estado=None, anos_experiencia=None, 
                           pretensao_salarial=None, modalidade_trabalho=None,
                           cnh=None, disponibilidade_inicio=None,
                           consentimento_lgpd=True, ip_consentimento=None,
                           versao_termos='1.0', versao_aviso_privacidade='1.0',
                           user_agent_consentimento=None):
        """
        Cria um novo candidato com credenciais de login e registro de auditoria LGPD.
        """
        
        # Valida campos obrigatórios (apenas os essenciais)
        if not all([nome, email_login, email_contato, telefone, data_nascimento, cpf, senha]):
            return None, "Todos os campos obrigatórios devem ser preenchidos"
        
        # Valida comprimento de senha
        if len(senha) < 6:
            return None, "Senha deve ter no mínimo 6 caracteres"

        # 1. Verifica regra de carência de 10 dias após exclusão voluntária (LGPD - Cláusula 10.4)
        cpf_limpo = ''.join(filter(str.isdigit, cpf or ''))
        cpf_hash = hashlib.sha256(cpf_limpo.encode('utf-8')).hexdigest()
        email_hash = hashlib.sha256((email_login or '').strip().upper().encode('utf-8')).hexdigest()

        bloqueio_ativo = BloqueioCadastroExclusao.query.filter(
            db.or_(
                BloqueioCadastroExclusao.cpf_hash == cpf_hash,
                BloqueioCadastroExclusao.email_hash == email_hash
            ),
            BloqueioCadastroExclusao.bloqueado_ate > datetime.utcnow()
        ).first()

        if bloqueio_ativo:
            data_desbloqueio = bloqueio_ativo.bloqueado_ate.strftime('%d/%m/%Y às %H:%M')
            return None, f"Esta conta foi excluída recentemente. Por questões de segurança e prevenção a fraudes (conforme previsto na Cláusula 10.4 do Aviso de Privacidade), novos cadastros com este CPF ou e-mail estão temporariamente bloqueados até {data_desbloqueio}."
        
        # Verifica se email_login já existe
        credencial_existente = CredencialCandidato.query.filter(func.upper(CredencialCandidato.email_login) == func.upper(email_login)).first()
        if credencial_existente:
            return None, f"Email de login '{email_login}' já cadastrado"
        
        # Verifica se candidato com mesmo CPF/email já existe
        candidato_existente = Candidato.query.filter(
            db.or_(
                Candidato.cpf == cpf,
                func.upper(Candidato.email) == func.upper(email_contato)
            )
        ).first()
        
        if candidato_existente:
            return None, "Candidato com este CPF ou email já existe"
        
        try:
            # Cria candidato com registro de auditoria LGPD (Art. 8º, § 2º)
            candidato = Candidato(
                nome=nome,
                email=email_contato,
                telefone=telefone,
                data_nascimento=datetime.strptime(data_nascimento, '%Y-%m-%d').date() if isinstance(data_nascimento, str) else data_nascimento,
                cpf=cpf,
                empresa_id=1,
                status="INSCRITO",
                escolaridade=escolaridade,
                cidade=cidade,
                estado=estado,
                anos_experiencia=anos_experiencia,
                pretensao_salarial=pretensao_salarial,
                modalidade_trabalho=modalidade_trabalho,
                cnh=cnh,
                disponibilidade_inicio=disponibilidade_inicio,
                consentimento_lgpd=bool(consentimento_lgpd),
                data_consentimento=datetime.utcnow(),
                ip_consentimento=ip_consentimento,
                versao_termos=versao_termos or '1.0',
                versao_aviso_privacidade=versao_aviso_privacidade or '1.0',
                user_agent_consentimento=user_agent_consentimento
            )
            
            db.session.add(candidato)
            db.session.flush()  # Obtém o ID do candidato
            
            # Cria credencial
            credencial = CredencialCandidato(
                candidato_id=candidato.id,
                email_login=email_login,
                ativo=True
            )
            credencial.definir_senha(senha)
            
            db.session.add(credencial)
            db.session.commit()
            
            return candidato, credencial
        
        except Exception as e:
            db.session.rollback()
            print(f"[CANDIDATO_AUTH] Erro ao registrar candidato: {str(e)}")
            return None, f"Erro ao registrar candidato: {str(e)}"

    @staticmethod
    def fazer_login(email_login, senha):
        """
        Autentica um candidato com email e senha.
        
        Retorna: (credencial, tokens) ou (None, error_message)
        onde tokens = {'acesso': '...', 'refresh': '...', 'candidato': {...}}
        """
        
        # Busca credencial
        credencial = CredencialCandidato.query.filter(func.upper(CredencialCandidato.email_login) == func.upper(email_login)).first()
        
        if not credencial:
            return None, "Email ou senha incorretos"
        
        # Verifica se está ativa
        if not credencial.ativo:
            return None, "Conta de candidato inativa"
        
        # Verifica senha
        if not credencial.verificar_senha(senha):
            return None, "Email ou senha incorretos"
        
        # Registra login
        credencial.registrar_login()
        db.session.commit()
        
        # Gera tokens
        token_acesso = CandidatoAuthService.gerar_token_acesso(credencial.id)
        token_refresh = CandidatoAuthService.gerar_token_refresh(credencial.id)
        
        candidato = credencial.candidato
        
        tokens = {
            'acesso': token_acesso,
            'refresh': token_refresh,
            'candidato': {
                'id': candidato.id,
                'nome': candidato.nome,
                'email': candidato.email,
                'telefone': candidato.telefone,
                'empresa_id': candidato.empresa_id
            }
        }
        
        return credencial, tokens

    @staticmethod
    def fazer_login_com_token_reset(token_reset):
        """
        Faz login usando um token de reset de senha.
        Útil para fluxos de primeira vez / esqueci a senha.
        
        Retorna: (credencial, tokens) ou (None, error_message)
        """
        
        credencial = CredencialCandidato.query.filter_by(token_reset_senha=token_reset).first()
        
        if not credencial:
            return None, "Token inválido ou expirado"
        
        if not credencial.validar_token_reset_senha(token_reset):
            return None, "Token inválido ou expirado"
        
        # Gera tokens
        token_acesso = CandidatoAuthService.gerar_token_acesso(credencial.id)
        token_refresh = CandidatoAuthService.gerar_token_refresh(credencial.id)
        
        candidato = credencial.candidato
        
        tokens = {
            'acesso': token_acesso,
            'refresh': token_refresh,
            'candidato': {
                'id': candidato.id,
                'nome': candidato.nome,
                'email': candidato.email,
                'telefone': candidato.telefone,
                'empresa_id': candidato.empresa_id
            }
        }
        
        return credencial, tokens

    # ==================== REFRESH TOKEN ====================

    @staticmethod
    def renovar_token_acesso(refresh_token):
        """
        Gera um novo token de acesso usando um refresh token válido.
        O refresh token não é consumido (pode ser reutilizado até expirar).
        
        Retorna: novo_token_acesso ou None
        """
        
        payload = CandidatoAuthService.validar_refresh_token(refresh_token)
        if not payload:
            return None
        
        credencial_id = payload.get('credencial_id')
        if not credencial_id:
            return None
        
        credencial = CredencialCandidato.query.get(credencial_id)
        if not credencial or not credencial.ativo:
            return None
        
        # Gera novo token de acesso
        return CandidatoAuthService.gerar_token_acesso(credencial.id)

    # ==================== SENHA ====================

    @staticmethod
    def solicitar_reset_senha(email_login):
        """
        Gera um token de reset de senha.
        Este token seria enviado por email ao candidato.
        
        Retorna: token ou None
        """
        
        from sqlalchemy import func
        from src.models.candidato import Candidato
        import secrets
        
        email_clean = email_login.strip()
        credencial = CredencialCandidato.query.filter(func.upper(CredencialCandidato.email_login) == func.upper(email_clean)).first()
        
        if not credencial:
            # Se não achou na Credencial, vamos verificar se existe em Candidato
            candidato = Candidato.query.filter(func.upper(Candidato.email) == func.upper(email_clean)).first()
            if candidato:
                print(f"[CANDIDATO_AUTH] Criando credencial automática para o candidato ID={candidato.id} ({email_clean})")
                credencial = CredencialCandidato(
                    candidato_id=candidato.id,
                    email_login=candidato.email,
                    ativo=True
                )
                # Define senha provisória aleatória apenas para a restrição de NOT NULL
                credencial.definir_senha(secrets.token_hex(16))
                db.session.add(credencial)
                db.session.flush() # Para gerar ID
            else:
                print(f"[CANDIDATO_AUTH] solicitar_reset_senha: Candidato não encontrado para o e-mail '{email_clean}'.")
                return None
        
        token = credencial.gerar_token_reset_senha()
        db.session.commit()
        
        return token

    @staticmethod
    def validar_codigo_reset(email_login, token_reset):
        """
        Apenas verifica se o código de reset é válido para o email informado.
        """
        credencial = CredencialCandidato.query.filter(func.upper(CredencialCandidato.email_login) == func.upper(email_login)).first()
        if not credencial:
            return False, "E-mail não encontrado"
        
        if not credencial.validar_token_reset_senha(token_reset):
            return False, "Código inválido ou expirado"
            
        return True, "Código válido"

    @staticmethod
    def reset_senha(email_login, token_reset, nova_senha, confirmar_senha):
        """
        Reseta a senha usando um token válido, cruzando com o email para evitar colisões de OTP.
        
        Retorna: True ou erro_message
        """
        
        if nova_senha != confirmar_senha:
            return "As senhas não correspondem"
        
        if len(nova_senha) < 6:
            return "Senha deve ter no mínimo 6 caracteres"
        
        credencial = CredencialCandidato.query.filter(func.upper(CredencialCandidato.email_login) == func.upper(email_login)).first()
        if not credencial:
            return "Código inválido ou expirado"
        
        if not credencial.validar_token_reset_senha(token_reset):
            return "Código inválido ou expirado"
        
        # Atualiza senha
        credencial.definir_senha(nova_senha)
        credencial.consumir_token_reset_senha()
        db.session.commit()
        
        return True

    @staticmethod
    def alterar_senha(credencial_id, senha_atual, nova_senha, confirmar_senha):
        """
        Altera a senha do candidato autenticado.
        
        Retorna: True ou erro_message
        """
        
        credencial = CredencialCandidato.query.get(credencial_id)
        if not credencial:
            return "Credencial não encontrada"
        
        if not credencial.verificar_senha(senha_atual):
            return "Senha atual incorreta"
        
        if nova_senha != confirmar_senha:
            return "As novas senhas não correspondem"
        
        if len(nova_senha) < 6:
            return "Senha deve ter no mínimo 6 caracteres"
        
        credencial.definir_senha(nova_senha)
        db.session.commit()
        
        return True

    # ==================== OBTER CREDENCIAL ====================

    @staticmethod
    def obter_credencial(credencial_id):
        """Obtém uma credencial pelo ID."""
        return CredencialCandidato.query.get(credencial_id)

    @staticmethod
    def obter_credencial_por_email(email_login):
        """Obtém uma credencial pelo email de login."""
        return CredencialCandidato.query.filter(func.upper(CredencialCandidato.email_login) == func.upper(email_login)).first()

    @staticmethod
    def obter_credencial_do_candidato(candidato_id):
        """Obtém a credencial de um candidato."""
        return CredencialCandidato.query.filter_by(candidato_id=candidato_id).first()

    @staticmethod
    def atualizar_perfil(candidato_id, dados):
        """
        Atualiza o perfil do candidato autenticado.
        Delega para o CandidatoService para manter a lógica centralizada.
        """
        from src.services.candidato_service import CandidatoService
        
        # O CandidatoService.atualizar_candidato já lida com 
        # permissões de campo e persistência JSON
        return CandidatoService.atualizar_candidato(
            candidato_id=candidato_id,
            dados=dados,
            empresa_id=None # No portal do candidato a empresa já é a do próprio candidato
        )

    # ==================== EXCLUSÃO E ANONIMIZAÇÃO LGPD ====================

    @staticmethod
    def excluir_conta_candidato(credencial_id, senha=None, motivo=None):
        """
        Executa a exclusão e anonimização voluntária da conta do candidato conforme LGPD (Art. 18, VI).
        Aplica bloqueio de novo cadastro por 10 dias (Cláusula 10.4 do Aviso de Privacidade).
        """
        credencial = CredencialCandidato.query.get(credencial_id)
        if not credencial:
            return False, "Credencial não encontrada"

        # Se forneceu senha, valida
        if senha and not credencial.verificar_senha(senha):
            return False, "Senha incorreta. Não foi possível confirmar a exclusão."

        candidato = credencial.candidato
        if not candidato:
            return False, "Candidato não encontrado"

        try:
            # 1. Registrar bloqueio de 10 dias antes de anonimizar (Cláusula 10.4)
            cpf_limpo = ''.join(filter(str.isdigit, candidato.cpf or ''))
            cpf_hash = hashlib.sha256(cpf_limpo.encode('utf-8')).hexdigest() if cpf_limpo else hashlib.sha256(f"cand_{candidato.id}".encode('utf-8')).hexdigest()
            email_hash = hashlib.sha256(credencial.email_login.strip().upper().encode('utf-8')).hexdigest()

            bloqueio = BloqueioCadastroExclusao(
                cpf_hash=cpf_hash,
                email_hash=email_hash,
                data_exclusao=datetime.utcnow(),
                bloqueado_ate=datetime.utcnow() + timedelta(days=10),
                motivo=motivo or 'EXCLUSAO_VOLUNTARIA_LGPD'
            )
            db.session.add(bloqueio)

            # 2. Cancelar/Encerrar candidaturas ativas (Cláusula 14.4)
            for cand_vaga in candidato.candidaturas:
                if cand_vaga.status not in (StatusCandidatoEnum.CONTRATADO, StatusCandidatoEnum.REPROVADO):
                    cand_vaga.status = StatusCandidatoEnum.CANCELADO

            # 3. Anonimizar dados pessoais identificáveis em Candidato (Art. 18, VI)
            candidato_id = candidato.id
            candidato.nome = f"Candidato Anonimizado #{candidato_id}"
            candidato.email = f"anonimizado_{candidato_id}@apto.priv"
            candidato.telefone = "0000000000"
            candidato.cpf = f"***.{str(candidato_id).zfill(3)}***-**"
            candidato.endereco = None
            candidato.numero = None
            candidato.cidade = None
            candidato.estado = None
            candidato.cep = None
            candidato.linkedin = None
            candidato.portfolio = None
            candidato.github = None
            candidato.curriculo_url = None
            candidato.foto_url = None
            candidato.documentos_pessoais = None
            candidato.status = StatusCandidatoEnum.CANCELADO
            candidato.observacoes = f"Conta voluntariamente excluída e anonimizada em {datetime.utcnow().strftime('%d/%m/%Y %H:%M')} (LGPD Art. 18, VI)."

            # 4. Inativar e anonimizar credencial
            credencial.ativo = False
            credencial.email_login = f"excluido_{candidato_id}_{secrets.token_hex(4)}@apto.priv"
            credencial.definir_senha(secrets.token_urlsafe(32))

            db.session.commit()
            return True, "Conta excluída e anonimizada com sucesso."

        except Exception as e:
            db.session.rollback()
            return False, f"Erro ao excluir conta: {str(e)}"

    @staticmethod
    def anonimizar_contas_inativas(anos=3):
        """
        Localiza contas sem acesso/login por mais de 'anos' (3 anos por padrão)
        e executa a anonimização e exclusão definitiva conforme Cláusula 10.2 do Aviso de Privacidade
        e Cláusula 12.3 dos Termos de Uso.
        """
        limite = datetime.utcnow() - timedelta(days=anos * 365)
        contas_inativas = CredencialCandidato.query.filter(
            CredencialCandidato.ativo == True,
            db.or_(
                CredencialCandidato.data_ultimo_login < limite,
                db.and_(
                    CredencialCandidato.data_ultimo_login.is_(None),
                    CredencialCandidato.data_criacao < limite
                )
            )
        ).all()

        total = 0
        for cred in contas_inativas:
            try:
                candidato = cred.candidato
                if candidato:
                    cid = candidato.id
                    candidato.nome = f"Candidato Anonimizado #{cid}"
                    candidato.email = f"anonimizado_{cid}@apto.priv"
                    candidato.telefone = "0000000000"
                    candidato.cpf = f"***.{str(cid).zfill(3)}***-**"
                    candidato.endereco = None
                    candidato.numero = None
                    candidato.cidade = None
                    candidato.estado = None
                    candidato.cep = None
                    candidato.linkedin = None
                    candidato.portfolio = None
                    candidato.github = None
                    candidato.curriculo_url = None
                    candidato.foto_url = None
                    candidato.documentos_pessoais = None
                    candidato.observacoes = f"Conta anonimizada por inatividade superior a {anos} anos em {datetime.utcnow().strftime('%d/%m/%Y %H:%M')} (LGPD Cláusula 10.2)."
                    for cv in candidato.candidaturas:
                        if cv.status not in (StatusCandidatoEnum.CONTRATADO, StatusCandidatoEnum.REPROVADO):
                            cv.status = StatusCandidatoEnum.CANCELADO
                cred.ativo = False
                cred.email_login = f"inativo_{cred.id}_{secrets.token_hex(4)}@apto.priv"
                cred.definir_senha(secrets.token_urlsafe(32))
                total += 1
            except Exception as err:
                print(f"[LGPD_CLEANUP] Erro ao anonimizar conta {cred.id}: {err}")

        db.session.commit()
        return {
            "sucesso": True,
            "anonimizados": total,
            "mensagem": f"{total} conta(s) inativa(s) anonimizada(s) com sucesso.",
            "data_execucao": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        }

