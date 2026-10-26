from flask import Blueprint, jsonify, request

from src.models import TipoUsuarioEnum
from src.services.access_control_service import access_control_service
from src.utils.auth_utils import requer_autenticacao


acesso_bp = Blueprint('acesso', __name__)


def _pode_gerenciar_acesso(usuario):
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return (
        access_control_service.has_permission(usuario, 'acessos.gerenciar')
        or access_control_service.has_permission(usuario, 'perfis.gerenciar')
    )


@acesso_bp.route('/acessos/bootstrap', methods=['POST'])
@requer_autenticacao
def bootstrap_acessos(usuario_logado):
    if not _pode_gerenciar_acesso(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403

    try:
        access_control_service.bootstrap_defaults(actor_usuario_id=usuario_logado.id)
        return jsonify({'ok': True, 'mensagem': 'Perfis e permissoes base sincronizados'}), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@acesso_bp.route('/acessos/usuarios/<int:usuario_id>', methods=['GET'])
@requer_autenticacao
def obter_acessos_usuario(usuario_logado, usuario_id):
    if not _pode_gerenciar_acesso(usuario_logado) and usuario_logado.id != usuario_id:
        return jsonify({'erro': 'Acesso negado'}), 403

    try:
        snapshot = access_control_service.get_user_access_snapshot(usuario_id)
        return jsonify(snapshot), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@acesso_bp.route('/acessos/usuarios/<int:usuario_id>/perfis', methods=['PUT'])
@requer_autenticacao
def definir_perfis_usuario(usuario_logado, usuario_id):
    if not _pode_gerenciar_acesso(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403

    data = request.get_json() or {}
    perfis = data.get('perfis', [])
    if not isinstance(perfis, list):
        return jsonify({'erro': 'Campo perfis deve ser lista'}), 400

    try:
        access_control_service.assign_user_profiles(
            ator_usuario_id=usuario_logado.id,
            alvo_usuario_id=usuario_id,
            profile_codes=perfis,
            ip_origem=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
        )
        snapshot = access_control_service.get_user_access_snapshot(usuario_id)
        return jsonify({'ok': True, 'snapshot': snapshot}), 200
    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@acesso_bp.route('/acessos/usuarios/<int:usuario_id>/permissoes', methods=['PUT'])
@requer_autenticacao
def definir_permissoes_usuario(usuario_logado, usuario_id):
    if not _pode_gerenciar_acesso(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403

    data = request.get_json() or {}
    permissoes = data.get('permissoes', [])
    if not isinstance(permissoes, list):
        return jsonify({'erro': 'Campo permissoes deve ser lista'}), 400

    try:
        access_control_service.assign_user_permissions(
            ator_usuario_id=usuario_logado.id,
            alvo_usuario_id=usuario_id,
            permission_codes=permissoes,
            ip_origem=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
        )
        snapshot = access_control_service.get_user_access_snapshot(usuario_id)
        return jsonify({'ok': True, 'snapshot': snapshot}), 200
    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@acesso_bp.route('/acessos/usuarios/<int:usuario_id>/escopo', methods=['PUT'])
@requer_autenticacao
def definir_escopo_usuario(usuario_logado, usuario_id):
    from flask import current_app
    
    current_app.logger.info(f'[ACESSO] ===== DEFINIR ESCOPO USUÁRIO =====')
    current_app.logger.info(f'[ACESSO] Ator (usuario_logado): {usuario_logado.id}')
    current_app.logger.info(f'[ACESSO] Alvo (usuario_id): {usuario_id}')
    
    if not _pode_gerenciar_acesso(usuario_logado):
        current_app.logger.warning(f'[ACESSO] ✗ Acesso negado para usuário {usuario_logado.id}')
        return jsonify({'erro': 'Acesso negado'}), 403

    data = request.get_json() or {}
    current_app.logger.info(f'[ACESSO] Dados recebidos do body: {data}')
    
    empresa_ids = data.get('empresa_ids', [])
    unidade_ids = data.get('unidade_ids', [])

    current_app.logger.info(f'[ACESSO] empresa_ids: {empresa_ids} (len={len(empresa_ids)}, tipo={type(empresa_ids).__name__})')
    current_app.logger.info(f'[ACESSO] unidade_ids: {unidade_ids} (len={len(unidade_ids) if unidade_ids else 0}, tipo={type(unidade_ids).__name__ if unidade_ids else "None"})')

    if not isinstance(empresa_ids, list) or not isinstance(unidade_ids, list):
        current_app.logger.error(f'[ACESSO] ✗ Tipos inválidos: empresa_ids={type(empresa_ids).__name__}, unidade_ids={type(unidade_ids).__name__}')
        return jsonify({'erro': 'empresa_ids e unidade_ids devem ser listas'}), 400

    try:
        current_app.logger.info(f'[ACESSO] ➜ Chamando assign_user_scope...')
        access_control_service.assign_user_scope(
            ator_usuario_id=usuario_logado.id,
            alvo_usuario_id=usuario_id,
            empresa_ids=empresa_ids,
            unidade_ids=unidade_ids,
            ip_origem=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
        )
        current_app.logger.info(f'[ACESSO] ✓ assign_user_scope concluído com sucesso')
        
        snapshot = access_control_service.get_user_access_snapshot(usuario_id)
        current_app.logger.info(f'[ACESSO] Snapshot retornado: escopo.empresa_ids={snapshot.get("escopo", {}).get("empresa_ids", [])}')
        current_app.logger.info(f'[ACESSO] ===== FIM DEFINIR ESCOPO USUÁRIO =====')
        return jsonify({'ok': True, 'snapshot': snapshot}), 200
    except ValueError as e:
        current_app.logger.error(f'[ACESSO] ✗ ValueError: {str(e)}')
        return jsonify({'erro': str(e)}), 400
    except Exception as e:
        current_app.logger.error(f'[ACESSO] ✗ Exception: {str(e)}')
        import traceback
        current_app.logger.error(traceback.format_exc())
        return jsonify({'erro': str(e)}), 500


@acesso_bp.route('/acessos/check', methods=['POST'])
@requer_autenticacao
def check_acesso(usuario_logado):
    data = request.get_json() or {}

    permissao = data.get('permissao')
    empresa_id = data.get('empresa_id')
    unidade_id = data.get('unidade_id')

    try:
        permitido = True

        if permissao:
            permitido = permitido and access_control_service.has_permission(usuario_logado, permissao)

        if empresa_id is not None:
            permitido = permitido and access_control_service.can_access_empresa(usuario_logado, empresa_id)

        if unidade_id is not None:
            permitido = permitido and access_control_service.can_access_unidade(usuario_logado, unidade_id)

        return jsonify({'permitido': bool(permitido)}), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@acesso_bp.route('/acessos/auditoria', methods=['GET'])
@requer_autenticacao
def listar_auditoria_acesso(usuario_logado):
    if not _pode_gerenciar_acesso(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403

    try:
        alvo_usuario_id = request.args.get('alvo_usuario_id', type=int)
        limit = request.args.get('limit', 100, type=int)
        limit = max(1, min(limit, 500))

        rows = access_control_service.list_auditoria(alvo_usuario_id=alvo_usuario_id, limit=limit)
        return jsonify(rows), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500
