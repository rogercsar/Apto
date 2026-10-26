from flask import Blueprint, jsonify, request
from src.models import db, PerfilAcesso, PermissaoAcesso, PerfilPermissao
from src.services.access_control_service import access_control_service
from src.utils.auth_utils import requer_autenticacao

perfil_acesso_bp = Blueprint('perfil_acesso', __name__)


def _pode_gerenciar_perfis(usuario):
    """Verifica se usuário pode gerenciar perfis usando permissões efetivas."""
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return (
        access_control_service.has_permission(usuario, 'acessos.gerenciar')
        or access_control_service.has_permission(usuario, 'perfis.gerenciar')
    )


def _format_permission(permissao):
    """Formata uma permissão para retornar na API"""
    nomes_modulos = {
        'fluxo_etapas': 'Fluxo de Etapas',
        'modelos_mensagens': 'Modelos de Mensagens',
        'tags': 'Tags',
        'vagas': 'Vagas',
        'candidatos': 'Candidatos',
        'avaliacoes': 'Avaliações',
        'empresas': 'Empresas',
        'unidades': 'Unidades',
        'usuarios': 'Usuários',
        'dashboard': 'Dashboard',
        'perfis': 'Perfis de Acesso',
        'acessos': 'Acessos',
        'auditoria': 'Auditoria',
        'whatsapp': 'WhatsApp'
    }
    nomes_acoes = {
        'visualizar': 'Visualizar',
        'criar': 'Criar',
        'editar': 'Editar',
        'excluir': 'Excluir',
        'gerenciar': 'Gerenciar'
    }
    partes = permissao.codigo.split('.')
    if len(partes) == 2:
        modulo, acao = partes[0], partes[1]
        mod_label = nomes_modulos.get(modulo, modulo.replace('_', ' ').title())
        acao_label = nomes_acoes.get(acao, acao.capitalize())
        nome = f"{acao_label} {mod_label}"
    else:
        nome = permissao.codigo.replace('.', ' ').capitalize()
    
    return {
        'id': permissao.id,
        'codigo': permissao.codigo,
        'nome': permissao.descricao or nome,
        'descricao': permissao.descricao or ''
    }


@perfil_acesso_bp.route('/perfis', methods=['GET'])
@requer_autenticacao
def listar_perfis(usuario_logado):
    """Lista todos os perfis de acesso"""
    if not _pode_gerenciar_perfis(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403

    try:
        perfis = PerfilAcesso.query.filter_by(ativo=True).all()
        resultado = []
        
        for perfil in perfis:
            permissoes = db.session.query(PermissaoAcesso).join(
                PerfilPermissao, PerfilPermissao.permissao_id == PermissaoAcesso.id
            ).filter(
                PerfilPermissao.perfil_id == perfil.id
            ).all()
            
            resultado.append({
                'id': perfil.id,
                'codigo': perfil.codigo,
                'nome': perfil.nome,
                'descricao': perfil.descricao,
                'permissoes': [_format_permission(p) for p in permissoes],
                'ativo': perfil.ativo,
                'data_criacao': perfil.data_criacao.isoformat() if perfil.data_criacao else None,
            })
        
        return jsonify(resultado), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@perfil_acesso_bp.route('/perfis/<int:perfil_id>', methods=['GET'])
@requer_autenticacao
def obter_perfil(usuario_logado, perfil_id):
    """Obtém detalhes de um perfil específico"""
    if not _pode_gerenciar_perfis(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403

    try:
        perfil = PerfilAcesso.query.get(perfil_id)
        if not perfil:
            return jsonify({'erro': 'Perfil não encontrado'}), 404
        
        permissoes = db.session.query(PermissaoAcesso).join(
            PerfilPermissao, PerfilPermissao.permissao_id == PermissaoAcesso.id
        ).filter(
            PerfilPermissao.perfil_id == perfil.id
        ).all()
        
        return jsonify({
            'id': perfil.id,
            'codigo': perfil.codigo,
            'nome': perfil.nome,
            'descricao': perfil.descricao,
            'permissoes': [_format_permission(p) for p in permissoes],
            'ativo': perfil.ativo,
            'data_criacao': perfil.data_criacao.isoformat() if perfil.data_criacao else None,
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@perfil_acesso_bp.route('/perfis', methods=['POST'])
@requer_autenticacao
def criar_perfil(usuario_logado):
    """Cria um novo perfil de acesso"""
    if not _pode_gerenciar_perfis(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403
    
    try:
        data = request.get_json() or {}
        
        codigo = (data.get('codigo') or '').strip().upper()
        nome = (data.get('nome') or '').strip()
        descricao = (data.get('descricao') or '').strip()
        permissao_ids = data.get('permissao_ids', [])
        
        if not codigo or not nome:
            return jsonify({'erro': 'Código e nome são obrigatórios'}), 400
        
        # Verificar duplicação
        if PerfilAcesso.query.filter_by(codigo=codigo).first():
            return jsonify({'erro': f'Perfil com código {codigo} já existe'}), 400
        
        # Criar perfil
        perfil = PerfilAcesso(
            codigo=codigo,
            nome=nome,
            descricao=descricao,
            ativo=True
        )
        db.session.add(perfil)
        db.session.flush()  # Para obter o ID
        
        # Vincular permissões
        for perm_id in permissao_ids:
            permissao = PermissaoAcesso.query.get(perm_id)
            if permissao:
                vínculo = PerfilPermissao(perfil_id=perfil.id, permissao_id=perm_id)
                db.session.add(vínculo)
        
        db.session.commit()
        
        return jsonify({
            'id': perfil.id,
            'codigo': perfil.codigo,
            'nome': perfil.nome,
            'descricao': perfil.descricao,
            'mensagem': 'Perfil criado com sucesso'
        }), 201
    
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@perfil_acesso_bp.route('/perfis/<int:perfil_id>', methods=['PUT'])
@requer_autenticacao
def atualizar_perfil(usuario_logado, perfil_id):
    """Atualiza um perfil e suas permissões"""
    if not _pode_gerenciar_perfis(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403
    
    try:
        perfil = PerfilAcesso.query.get(perfil_id)
        if not perfil:
            return jsonify({'erro': 'Perfil não encontrado'}), 404
        
        data = request.get_json() or {}
        
        # Atualizar campos
        if 'nome' in data:
            perfil.nome = data['nome'].strip()
        if 'descricao' in data:
            perfil.descricao = data['descricao'].strip()
        if 'ativo' in data:
            perfil.ativo = bool(data['ativo'])
        
        # Atualizar permissões
        if 'permissao_ids' in data:
            permissao_ids = data['permissao_ids']
            
            # Remover permissões antigas
            PerfilPermissao.query.filter_by(perfil_id=perfil.id).delete()
            
            # Adicionar novas
            for perm_id in permissao_ids:
                permissao = PermissaoAcesso.query.get(perm_id)
                if permissao:
                    vínculo = PerfilPermissao(perfil_id=perfil.id, permissao_id=perm_id)
                    db.session.add(vínculo)
        
        db.session.commit()
        access_control_service.invalidate_users_by_profile(perfil.id)
        
        return jsonify({
            'id': perfil.id,
            'nome': perfil.nome,
            'mensagem': 'Perfil atualizado com sucesso'
        }), 200
    
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@perfil_acesso_bp.route('/perfis/<int:perfil_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_perfil(usuario_logado, perfil_id):
    """Deleta um perfil (soft delete)"""
    if not _pode_gerenciar_perfis(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403
    
    try:
        perfil = PerfilAcesso.query.get(perfil_id)
        if not perfil:
            return jsonify({'erro': 'Perfil não encontrado'}), 404
        
        # Soft delete
        perfil.ativo = False
        db.session.commit()
        access_control_service.invalidate_users_by_profile(perfil.id)
        
        return jsonify({'mensagem': 'Perfil deletado com sucesso'}), 200
    
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@perfil_acesso_bp.route('/permissoes', methods=['GET'])
@requer_autenticacao
def listar_permissoes(usuario_logado):
    """Lista todas as permissões disponíveis"""
    if not _pode_gerenciar_perfis(usuario_logado):
        return jsonify({'erro': 'Acesso negado'}), 403

    try:
        # Garante que novas permissões padrão do sistema estejam persistidas
        try:
            access_control_service.bootstrap_defaults(actor_usuario_id=usuario_logado.id)
        except Exception:
            pass

        permissoes = PermissaoAcesso.query.filter_by(ativo=True).order_by(PermissaoAcesso.codigo).all()
        
        resultado = [_format_permission(p) for p in permissoes]
        
        return jsonify(resultado), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500
