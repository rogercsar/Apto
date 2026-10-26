"""
Rotas para gerenciamento de instâncias WhatsApp via Evolution API.

Permissões usadas:
  whatsapp.gerenciar  — criar, conectar, editar, deletar instâncias
  whatsapp.visualizar — listar e consultar instâncias
"""
from flask import Blueprint, jsonify, request

from src.models import db, Empresa
from src.models.whatsapp_instancia import WhatsAppInstancia, WhatsAppMessageQueue, WhatsAppMessageHistory
from src.services import whatsapp_service
from src.services.access_control_service import access_control_service
from src.utils.auth_utils import requer_autenticacao

whatsapp_bp = Blueprint('whatsapp', __name__)

PERMISSOES_GERENCIAR = ['whatsapp.gerenciar']
PERMISSOES_VISUALIZAR = ['whatsapp.visualizar', 'whatsapp.gerenciar']


def _tem_permissao(usuario, permissoes):
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return any(access_control_service.has_permission(usuario, p) for p in permissoes)


def _pode_acessar_empresa(usuario, empresa_id):
    return access_control_service.can_access_empresa(usuario, empresa_id)


# ---------------------------------------------------------------------------
# POST /whatsapp/instancias  — criar instância
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/instancias', methods=['POST'])
@requer_autenticacao
def criar_instancia(usuario):
    if not _tem_permissao(usuario, PERMISSOES_GERENCIAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    dados = request.get_json(silent=True) or {}
    empresa_id = dados.get('empresa_id')
    numero = dados.get('numero')

    if not empresa_id or not numero:
        return jsonify({'erro': 'empresa_id e numero são obrigatórios'}), 400

    if not _pode_acessar_empresa(usuario, empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    empresa = Empresa.query.get(empresa_id)
    if not empresa:
        return jsonify({'erro': 'Empresa não encontrada'}), 404

    # Gera nome único para a instância (igual ao padrão do TypeScript)
    instance_name = f'{empresa.nome}_{numero}'.replace(' ', '_')

    # Verifica duplicata
    existente = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if existente:
        return jsonify({'erro': 'Já existe uma instância com esse nome para esta empresa/número'}), 409

    try:
        evo_response = whatsapp_service.criar_instancia(instance_name, numero)
    except Exception as e:
        return jsonify({'erro': 'Falha ao criar instância na Evolution API', 'detalhe': str(e)}), 502

    instancia = WhatsAppInstancia(
        empresa_id=empresa_id,
        numero_telefone=numero,
        instance_name=instance_name,
        status='desconectado',
        criado_por=usuario.id,
    )
    db.session.add(instancia)
    db.session.commit()

    # Adiciona a nova instância ao polling em background
    try:
        whatsapp_service.whatsapp_poller.add_instance(instance_name)
    except Exception as poller_err:
        import logging
        logging.getLogger(__name__).error(f"[WhatsApp] Falha ao adicionar instância {instance_name} ao polling: {poller_err}")

    return jsonify({
        'instancia': instancia.to_dict(),
        'qrcode': evo_response.get('qrcode'),
    }), 201


# ---------------------------------------------------------------------------
# GET /whatsapp/instancias/<empresa_id>  — listar instâncias de uma empresa
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/instancias/<int:empresa_id>', methods=['GET'])
@requer_autenticacao
def listar_instancias(usuario, empresa_id):
    if not _tem_permissao(usuario, PERMISSOES_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    if not _pode_acessar_empresa(usuario, empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    # Obter a hierarquia da empresa para incluir instâncias das empresas pais/matrizes
    from src.models.empresa import Empresa
    empresa = Empresa.query.get(empresa_id)
    empresa_ids = [empresa_id]
    if empresa:
        hierarquia = empresa.get_hierarquia()
        empresa_ids = [e.id for e in hierarquia]

    instancias = WhatsAppInstancia.query.filter(WhatsAppInstancia.empresa_id.in_(empresa_ids)).all()

    resultado = []
    for inst in instancias:
        item = inst.to_dict()
        try:
            evo_data = whatsapp_service.buscar_dados_instancia(inst.instance_name)
            item['status'] = evo_data.get('connectionStatus', inst.status)
        except Exception:
            pass  # mantém status salvo no banco
        resultado.append(item)

    return jsonify(resultado), 200


# ---------------------------------------------------------------------------
# GET /whatsapp/instancia/<instance_name>  — obter instância pelo nome
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/instancia/<instance_name>', methods=['GET'])
@requer_autenticacao
def obter_instancia(usuario, instance_name):
    if not _tem_permissao(usuario, PERMISSOES_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    instancia = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if not instancia:
        return jsonify({'erro': 'Instância não encontrada'}), 404

    if not _pode_acessar_empresa(usuario, instancia.empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    item = instancia.to_dict()
    try:
        evo_data = whatsapp_service.buscar_dados_instancia(instance_name)
        item['status'] = evo_data.get('connectionStatus', instancia.status)
        item['qrcode'] = evo_data.get('qrcode', {}).get('base64') if isinstance(evo_data.get('qrcode'), dict) else None
    except Exception:
        item['qrcode'] = None

    return jsonify(item), 200


# ---------------------------------------------------------------------------
# GET /whatsapp/instancia/<instance_name>/conectar  — obter QR Code / reconectar
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/instancia/<instance_name>/conectar', methods=['GET'])
@requer_autenticacao
def conectar_instancia(usuario, instance_name):
    if not _tem_permissao(usuario, PERMISSOES_GERENCIAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    instancia = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if not instancia:
        return jsonify({'erro': 'Instância não encontrada'}), 404

    if not _pode_acessar_empresa(usuario, instancia.empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    try:
        evo_response = whatsapp_service.conectar_instancia(instance_name)
    except Exception as e:
        return jsonify({'erro': 'Falha ao conectar instância', 'detalhe': str(e)}), 502

    return jsonify({
        'qrcode': evo_response.get('base64'),
        'code': evo_response.get('code'),
        'pairingCode': evo_response.get('pairingCode'),
    }), 200


# ---------------------------------------------------------------------------
# PUT /whatsapp/instancia/<instance_name>  — editar número/status local
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/instancia/<instance_name>', methods=['PUT'])
@requer_autenticacao
def editar_instancia(usuario, instance_name):
    if not _tem_permissao(usuario, PERMISSOES_GERENCIAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    instancia = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if not instancia:
        return jsonify({'erro': 'Instância não encontrada'}), 404

    if not _pode_acessar_empresa(usuario, instancia.empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    dados = request.get_json(silent=True) or {}

    if 'numero' in dados:
        instancia.numero_telefone = dados['numero']
    if 'status' in dados:
        instancia.status = dados['status']

    db.session.commit()
    return jsonify(instancia.to_dict()), 200


# ---------------------------------------------------------------------------
# DELETE /whatsapp/instancia/<instance_name>  — deletar instância
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/instancia/<instance_name>', methods=['DELETE'])
@requer_autenticacao
def deletar_instancia(usuario, instance_name):
    if not _tem_permissao(usuario, PERMISSOES_GERENCIAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    instancia = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if not instancia:
        return jsonify({'erro': 'Instância não encontrada'}), 404

    if not _pode_acessar_empresa(usuario, instancia.empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    # Tenta remover na Evolution API (não bloqueia se falhar)
    try:
        whatsapp_service.deletar_instancia(instance_name)
    except Exception as e:
        import logging
        logging.warning(f'[WhatsApp] Falha ao deletar na Evolution API ({instance_name}): {e}')

    db.session.delete(instancia)
    db.session.commit()

    # Remove a instância do polling em background
    try:
        whatsapp_service.whatsapp_poller.remove_instance(instance_name)
    except Exception as poller_err:
        import logging
        logging.getLogger(__name__).error(f"[WhatsApp] Falha ao remover instância {instance_name} do polling: {poller_err}")

    return jsonify({'mensagem': 'Instância removida com sucesso'}), 200


# ---------------------------------------------------------------------------
# GET /whatsapp/message-queue/<instance_name>  — obter fila de mensagens pendentes
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/message-queue/<instance_name>', methods=['GET'])
@requer_autenticacao
def obter_fila_mensagens(usuario, instance_name):
    if not _tem_permissao(usuario, PERMISSOES_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    instancia = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if not instancia:
        return jsonify({'erro': 'Instância não encontrada'}), 404

    if not _pode_acessar_empresa(usuario, instancia.empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    mensagens = WhatsAppMessageQueue.query.filter_by(
        instance_name=instance_name, status='pending'
    ).order_by(WhatsAppMessageQueue.created_at.asc()).all()

    resultado = []
    for msg in mensagens:
        item = msg.to_dict()
        item['candidato_nome'] = msg.candidato.nome if msg.candidato else None
        resultado.append(item)

    return jsonify(resultado), 200


# ---------------------------------------------------------------------------
# GET /whatsapp/message-history/<instance_name>  — obter histórico de mensagens enviadas
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/message-history/<instance_name>', methods=['GET'])
@requer_autenticacao
def obter_historico_mensagens(usuario, instance_name):
    if not _tem_permissao(usuario, PERMISSOES_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    instancia = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if not instancia:
        return jsonify({'erro': 'Instância não encontrada'}), 404

    if not _pode_acessar_empresa(usuario, instancia.empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403

    page = request.args.get('page', 1, type=int)
    limit = request.args.get('limit', 100, type=int)

    query = WhatsAppMessageHistory.query.filter_by(instance_name=instance_name)
    total = query.count()

    pagination = query.order_by(WhatsAppMessageHistory.sent_at.desc()).paginate(
        page=page, per_page=limit, error_out=False
    )

    resultado = []
    for msg in pagination.items:
        item = msg.to_dict()
        item['candidato_nome'] = msg.candidato.nome if msg.candidato else None
        resultado.append(item)

    return jsonify({
        'messages': resultado,
        'total': total,
        'page': page,
        'limit': limit,
        'totalPages': (total + limit - 1) // limit
    }), 200


# ---------------------------------------------------------------------------
# POST /whatsapp/notificar-bulk — disparar notificações para múltiplos candidatos
# ---------------------------------------------------------------------------
@whatsapp_bp.route('/whatsapp/notificar-bulk', methods=['POST'])
@requer_autenticacao
def notificar_bulk(usuario):
    if not _tem_permissao(usuario, PERMISSOES_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    dados = request.get_json(silent=True) or {}
    candidaturas_ids = dados.get('candidatos_ids', [])  # candidato_vaga_id
    modelo_id = dados.get('modelo_id')
    instance_name = dados.get('instance_name')

    if not candidaturas_ids:
        return jsonify({'erro': 'Nenhum candidato selecionado'}), 400
    if not modelo_id:
        return jsonify({'erro': 'Modelo de mensagem é obrigatório'}), 400
    if not instance_name:
        return jsonify({'erro': 'Instância WhatsApp é obrigatória'}), 400

    # Busca o modelo de mensagem pelo ID diretamente
    from src.models.modelo_mensagem import ModeloMensagem
    modelo = ModeloMensagem.query.get(modelo_id)
    if not modelo:
        return jsonify({'erro': 'Modelo de mensagem não encontrado'}), 404

    # Valida acesso do usuário à empresa do modelo de mensagem
    if not _pode_acessar_empresa(usuario, modelo.empresa_id):
        return jsonify({'erro': 'Sem permissão para usar este modelo de mensagem'}), 403

    # Valida se a instância WhatsApp existe
    instancia = WhatsAppInstancia.query.filter_by(instance_name=instance_name).first()
    if not instancia:
        return jsonify({'erro': 'Instância WhatsApp não cadastrada'}), 404

    # Valida se o usuário tem acesso à empresa da instância WhatsApp
    if not _pode_acessar_empresa(usuario, instancia.empresa_id):
        return jsonify({'erro': 'Sem acesso à instância WhatsApp desta empresa'}), 403

    # Importa helpers de renderização do modelo_mensagem
    from src.routes.modelo_mensagem import _render_text, _build_contexto
    from src.models import CandidatoVaga, Empresa

    sucessos = 0
    erros = 0
    erros_detalhe = []

    for cv_id in candidaturas_ids:
        try:
            cv = CandidatoVaga.query.get(cv_id)
            if not cv or not _pode_acessar_empresa(usuario, cv.candidato.empresa_id):
                erros += 1
                erros_detalhe.append(f"Candidatura {cv_id} não encontrada ou sem acesso.")
                continue

            candidato = cv.candidato
            vaga = cv.vaga
            empresa = Empresa.query.get(candidato.empresa_id)
            empresa_id = candidato.empresa_id

            # Prepara o contexto de renderização
            contexto = _build_contexto(
                empresa=empresa,
                candidato=candidato,
                vaga=vaga,
                candidatura=cv
            )

            # Renderiza a mensagem
            msg_renderizada, _, _ = _render_text(modelo.descricao, contexto)

            # Valida o telefone
            telefone = candidato.telefone
            if not telefone:
                erros += 1
                erros_detalhe.append(f"Candidato {candidato.nome} não possui telefone cadastrado.")
                continue

            # Enfileira na fila do WhatsApp
            whatsapp_service.enfileirar_mensagem(
                empresa_id=empresa_id,
                destino=telefone,
                mensagem=msg_renderizada,
                instance_name=instance_name,
                candidato_id=candidato.id
            )
            sucessos += 1

        except Exception as e:
            erros += 1
            erros_detalhe.append(f"Erro ao processar candidatura {cv_id}: {str(e)}")

    return jsonify({
        'mensagem': f'Disparo concluído: {sucessos} adicionado(s) à fila, {erros} com erro.',
        'sucessos': sucessos if 'successes' in locals() else sucessos,
        'erros': erros,
        'erros_detalhe': erros_detalhe
    }), 200

