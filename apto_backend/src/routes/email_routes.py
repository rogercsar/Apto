from flask import Blueprint, jsonify, request
from src.models import db, Empresa, CandidatoVaga
from src.services.email_service import EmailService
from src.services.access_control_service import access_control_service
from src.utils.auth_utils import requer_autenticacao
import logging

email_bp = Blueprint('email', __name__)
logger = logging.getLogger(__name__)

PERMISSOES_VISUALIZAR = ['whatsapp.visualizar', 'whatsapp.gerenciar'] # Reusing whatsapp permissions for now, or creating new ones.

def _tem_permissao(usuario, permissoes):
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return any(access_control_service.has_permission(usuario, p) for p in permissoes)

@email_bp.route('/email/notificar-bulk', methods=['POST'])
@requer_autenticacao
def notificar_email_bulk(usuario):
    if not _tem_permissao(usuario, PERMISSOES_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    dados = request.get_json(silent=True) or {}
    candidaturas_ids = dados.get('candidatos_ids', [])
    modelo_id = dados.get('modelo_id')

    if not candidaturas_ids:
        return jsonify({'erro': 'Nenhum candidato selecionado'}), 400
    if not modelo_id:
        return jsonify({'erro': 'Modelo de mensagem é obrigatório'}), 400

    # Busca o modelo de mensagem pelo ID diretamente
    from src.models.modelo_mensagem import ModeloMensagem
    modelo = ModeloMensagem.query.get(modelo_id)
    if not modelo:
        return jsonify({'erro': 'Modelo de mensagem não encontrado'}), 404

    # Valida acesso do usuário à empresa do modelo de mensagem
    if not access_control_service.can_access_empresa(usuario, modelo.empresa_id):
        return jsonify({'erro': 'Sem permissão para usar este modelo de mensagem'}), 403

    from src.routes.modelo_mensagem import _render_text, _build_contexto
    
    email_service = EmailService()
    
    if not email_service.is_configured():
        return jsonify({'erro': 'Serviço de e-mail não configurado no servidor (credenciais SMTP ausentes).'}), 500

    sucessos = 0
    erros = 0
    erros_detalhe = []

    for cv_id in candidaturas_ids:
        try:
            cv = CandidatoVaga.query.get(cv_id)
            if not cv or not access_control_service.can_access_empresa(usuario, cv.candidato.empresa_id):
                erros += 1
                erros_detalhe.append(f"Candidatura {cv_id} não encontrada ou sem acesso.")
                continue

            candidato = cv.candidato
            vaga = cv.vaga
            to_email = candidato.email
            
            if not to_email:
                erros += 1
                erros_detalhe.append(f"Candidato {candidato.nome} não possui e-mail cadastrado.")
                continue

            # Obtém a empresa da candidatura para renderizar o contexto
            empresa = Empresa.query.get(candidato.empresa_id)

            # Prepara o contexto de renderização
            contexto = _build_contexto(
                empresa=empresa,
                candidato=candidato,
                vaga=vaga,
                candidatura=cv
            )

            # Renderiza a mensagem
            msg_renderizada, _, _ = _render_text(modelo.descricao, contexto)
            
            assunto = f"Atualização sobre a vaga: {vaga.titulo}" if vaga else "Atualização do Processo Seletivo"

            # Envia o email
            # TODO: Idealmente deve ser jogado pra fila (ex: Celery) para n travar o request, mas envio direto pra fins de MVP
            email_service.send_email(
                to_email=to_email,
                subject=assunto,
                body_text=msg_renderizada,
                body_html=msg_renderizada.replace('\n', '<br>')
            )
            sucessos += 1

        except Exception as e:
            erros += 1
            erros_detalhe.append(f"Erro ao processar candidatura {cv_id}: {str(e)}")

    return jsonify({
        'mensagem': f'Disparo concluído: {sucessos} e-mail(s) enviado(s), {erros} com erro.',
        'sucessos': sucessos,
        'erros': erros,
        'erros_detalhe': erros_detalhe
    }), 200
