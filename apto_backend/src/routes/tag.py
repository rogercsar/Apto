"""
Rotas para Gestão de Tags de Ranqueamento.
Tags possuem nome e palavras-chave (descrição separada por vírgulas) usadas
para pontuar candidatos no ranqueamento por vaga.
"""

from flask import Blueprint, jsonify, request

from src.models import db, Tag, Vaga, Empresa, TipoUsuarioEnum, UsuarioEmpresaAcesso
from src.utils.auth_utils import requer_autenticacao
from src.services.access_control_service import access_control_service

tag_bp = Blueprint('tag', __name__)


def _obter_escopo_empresas_tag(usuario, dados=None):
    """
    Resolve empresa_id e empresa_ids autorizados para o usuário.
    """
    scope = access_control_service.get_user_scope(usuario)

    empresa_id_param = None
    if isinstance(dados, dict):
        empresa_id_param = dados.get('empresa_id')
    if empresa_id_param is None:
        empresa_id_param = request.args.get('empresa_id', type=int) or request.headers.get('X-Empresa-Id', type=int)

    if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN or scope.get('all_empresas'):
        if empresa_id_param and empresa_id_param > 0:
            empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id_param)
            return empresa_id_param, empresa_ids
        return (usuario.empresa_id or 1), [e.id for e in Empresa.query.all()]

    allowed_ids = set(scope.get('empresa_ids', []))
    if not allowed_ids:
        return None, []

    if empresa_id_param and empresa_id_param in allowed_ids:
        descendentes = access_control_service.obter_descendentes_empresa(empresa_id_param)
        empresa_ids = [eid for eid in descendentes if eid in allowed_ids]
        if not empresa_ids:
            empresa_ids = [empresa_id_param]
        return empresa_id_param, empresa_ids

    return list(allowed_ids)[0], list(allowed_ids)


def _normalizar_descricao_tags(descricao):
    if not descricao:
        return None

    keywords = [item.strip() for item in descricao.split(',') if item and item.strip()]
    if not keywords:
        return None

    return ', '.join(keywords)


# ==================== LISTAR ====================

@tag_bp.route('/tags', methods=['GET'])
@requer_autenticacao
def listar_tags(usuario):
    """Lista todas as tags da empresa."""
    try:
        empresa_id, empresa_ids = _obter_escopo_empresas_tag(usuario)
        if not usuario or not empresa_ids:
            return jsonify({'tags': [], 'total': 0}), 200

        tags = Tag.query.filter(Tag.empresa_id.in_(empresa_ids)).order_by(Tag.nome).all()
        return jsonify({'tags': [t.to_dict() for t in tags], 'total': len(tags)}), 200

    except Exception as e:
        return jsonify({'erro': f'Erro ao listar tags: {str(e)}'}), 500


# ==================== OBTER ====================

@tag_bp.route('/tags/<int:tag_id>', methods=['GET'])
@requer_autenticacao
def obter_tag(usuario, tag_id):
    """Obtém uma tag pelo ID."""
    try:
        empresa_id, empresa_ids = _obter_escopo_empresas_tag(usuario)
        if not usuario or not empresa_ids:
            return jsonify({'erro': 'Sem permissão de acesso'}), 403

        tag = Tag.query.filter(Tag.id == tag_id, Tag.empresa_id.in_(empresa_ids)).first()
        if not tag:
            return jsonify({'erro': 'Tag não encontrada'}), 404

        return jsonify(tag.to_dict()), 200

    except Exception as e:
        return jsonify({'erro': f'Erro ao obter tag: {str(e)}'}), 500


# ==================== CRIAR ====================

@tag_bp.route('/tags', methods=['POST'])
@requer_autenticacao
def criar_tag(usuario):
    """Cria uma nova tag."""
    try:
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _apenas_admin_ou_analista(usuario):
            return jsonify({'erro': 'Acesso negado.'}), 403

        dados = request.json or {}
        nome = (dados.get('nome') or '').strip()
        if not nome:
            return jsonify({'erro': 'O campo nome é obrigatório'}), 422

        descricao = _normalizar_descricao_tags((dados.get('descricao') or '').strip())
        if not descricao:
            return jsonify({'erro': 'Informe ao menos uma palavra-chave na descrição do grupo'}), 422

        tag = Tag(nome=nome, descricao=descricao or None, empresa_id=empresa_id)
        db.session.add(tag)
        db.session.commit()

        return jsonify({'mensagem': 'Tag criada com sucesso', 'tag': tag.to_dict()}), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao criar tag: {str(e)}'}), 500


# ==================== ATUALIZAR ====================

@tag_bp.route('/tags/<int:tag_id>', methods=['PUT', 'PATCH'])
@requer_autenticacao
def atualizar_tag(usuario, tag_id):
    """Atualiza uma tag existente."""
    try:
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _apenas_admin_ou_analista(usuario):
            return jsonify({'erro': 'Acesso negado.'}), 403

        tag = Tag.query.filter_by(id=tag_id, empresa_id=empresa_id).first()
        if not tag:
            return jsonify({'erro': 'Tag não encontrada'}), 404

        dados = request.json or {}
        if 'nome' in dados:
            nome = (dados['nome'] or '').strip()
            if not nome:
                return jsonify({'erro': 'O campo nome não pode ser vazio'}), 422
            tag.nome = nome
        if 'descricao' in dados:
            descricao = _normalizar_descricao_tags((dados['descricao'] or '').strip())
            if not descricao:
                return jsonify({'erro': 'Informe ao menos uma palavra-chave na descrição do grupo'}), 422
            tag.descricao = descricao

        db.session.commit()
        return jsonify({'mensagem': 'Tag atualizada com sucesso', 'tag': tag.to_dict()}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao atualizar tag: {str(e)}'}), 500


# ==================== DELETAR ====================

@tag_bp.route('/tags/<int:tag_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_tag(usuario, tag_id):
    """Remove uma tag. Remove automaticamente as associações com vagas."""
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _apenas_admin_ou_analista(usuario):
            return jsonify({'erro': 'Acesso negado.'}), 403

        tag = Tag.query.filter_by(id=tag_id, empresa_id=empresa_id).first()
        if not tag:
            return jsonify({'erro': 'Tag não encontrada'}), 404

        db.session.delete(tag)
        db.session.commit()
        return jsonify({'mensagem': 'Tag removida com sucesso'}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao deletar tag: {str(e)}'}), 500


# ==================== VAGA <-> TAGS ====================

@tag_bp.route('/vagas/<int:vaga_id>/tags', methods=['GET'])
@requer_autenticacao
def listar_tags_da_vaga(usuario, vaga_id):
    """Lista as tags associadas a uma vaga."""
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        vaga = Vaga.query.filter_by(id=vaga_id, empresa_id=empresa_id).first()
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        return jsonify({'tags': [t.to_dict() for t in vaga.tags], 'total': len(vaga.tags)}), 200

    except Exception as e:
        return jsonify({'erro': f'Erro ao listar tags da vaga: {str(e)}'}), 500


@tag_bp.route('/vagas/<int:vaga_id>/tags', methods=['POST'])
@requer_autenticacao
def associar_tag_vaga(usuario, vaga_id):
    """Associa uma ou mais tags a uma vaga. Body: {"tag_ids": [1, 2, 3]}"""
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _apenas_admin_ou_analista(usuario):
            return jsonify({'erro': 'Acesso negado.'}), 403

        vaga = Vaga.query.filter_by(id=vaga_id, empresa_id=empresa_id).first()
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        dados = request.json or {}
        tag_ids = dados.get('tag_ids', [])
        if not isinstance(tag_ids, list) or not tag_ids:
            return jsonify({'erro': 'tag_ids deve ser uma lista não vazia de IDs'}), 422

        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_empresas_do_grupo(empresa_id)

        tags = Tag.query.filter(
            Tag.id.in_(tag_ids),
            Tag.empresa_id.in_(empresa_ids),
        ).all()

        encontrados = {t.id for t in tags}
        nao_encontrados = [tid for tid in tag_ids if tid not in encontrados]
        if nao_encontrados:
            return jsonify({'erro': f'Tags não encontradas: {nao_encontrados}'}), 404

        ids_atuais = {t.id for t in vaga.tags}
        adicionadas = []
        for tag in tags:
            if tag.id not in ids_atuais:
                vaga.tags.append(tag)
                adicionadas.append(tag.id)

        db.session.commit()
        return jsonify({
            'mensagem': 'Tags associadas com sucesso',
            'adicionadas': adicionadas,
            'tags': [t.to_dict() for t in vaga.tags],
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao associar tags: {str(e)}'}), 500


@tag_bp.route('/vagas/<int:vaga_id>/tags', methods=['PUT'])
@requer_autenticacao
def definir_tags_vaga(usuario, vaga_id):
    """Define EXATAMENTE quais tags a vaga terá (substitui todas). Body: {"tag_ids": [1, 2]}"""
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _apenas_admin_ou_analista(usuario):
            return jsonify({'erro': 'Acesso negado.'}), 403

        vaga = Vaga.query.filter_by(id=vaga_id, empresa_id=empresa_id).first()
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        dados = request.json or {}
        tag_ids = dados.get('tag_ids', [])
        if not isinstance(tag_ids, list):
            return jsonify({'erro': 'tag_ids deve ser uma lista'}), 422

        if tag_ids:
            from src.services.access_control_service import access_control_service
            empresa_ids = access_control_service.obter_empresas_do_grupo(empresa_id)

            tags = Tag.query.filter(
                Tag.id.in_(tag_ids),
                Tag.empresa_id.in_(empresa_ids),
            ).all()
            encontrados = {t.id for t in tags}
            nao_encontrados = [tid for tid in tag_ids if tid not in encontrados]
            if nao_encontrados:
                return jsonify({'erro': f'Tags não encontradas: {nao_encontrados}'}), 404
        else:
            tags = []

        vaga.tags = tags
        db.session.commit()

        return jsonify({
            'mensagem': 'Tags da vaga atualizadas',
            'tags': [t.to_dict() for t in vaga.tags],
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao definir tags: {str(e)}'}), 500


@tag_bp.route('/vagas/<int:vaga_id>/tags/<int:tag_id>', methods=['DELETE'])
@requer_autenticacao
def remover_tag_vaga(usuario, vaga_id, tag_id):
    """Remove associação de uma tag com a vaga."""
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        if not _apenas_admin_ou_analista(usuario):
            return jsonify({'erro': 'Acesso negado.'}), 403

        vaga = Vaga.query.filter_by(id=vaga_id, empresa_id=empresa_id).first()
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        tag = next((t for t in vaga.tags if t.id == tag_id), None)
        if not tag:
            return jsonify({'erro': 'Tag não está associada a esta vaga'}), 404

        vaga.tags.remove(tag)
        db.session.commit()

        return jsonify({'mensagem': 'Tag removida da vaga com sucesso'}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao remover tag da vaga: {str(e)}'}), 500
