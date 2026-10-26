"""
Rotas para modulo de modelos de mensagens com placeholders dinamicos.
"""
import re
from datetime import datetime

from flask import Blueprint, jsonify, request

from src.models import (
    Candidato,
    CandidatoVaga,
    Empresa,
    ModeloMensagem,
    Vaga,
    db,
    UsuarioEmpresaAcesso,
)
from src.services.access_control_service import access_control_service
from src.utils.auth_utils import requer_autenticacao, validar_acesso_empresa

modelo_mensagem_bp = Blueprint('modelo_mensagem', __name__)

# Suporta placeholders amigaveis (#tag) e legado ({{tag}}).
# O formato #tag e o sugerido para novas mensagens.
PLACEHOLDER_RE = re.compile(
    r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}|(?<![a-zA-Z0-9_])#([a-zA-Z][a-zA-Z0-9_]*)"
)
STATUS_VALIDOS = {'ATIVO', 'INATIVO'}
PERMISSOES_MODELOS_VISUALIZAR = [
    'modelos_mensagens.visualizar',
    'modelos_mensagens.editar',
    'modelos_mensagens.criar',
]
PERMISSOES_MODELOS_CRIAR_EDITAR = [
    'modelos_mensagens.criar',
    'modelos_mensagens.editar',
]
PERMISSOES_MODELOS_EXCLUIR = [
    'modelos_mensagens.excluir',
    'modelos_mensagens.editar',
]


def _obter_empresa_do_contexto(usuario, dados=None):
    """
    Resolve empresa_id respeitando acesso do usuário a múltiplas empresas.
    Prioridade:
    1. dados['empresa_id'] (body JSON - para POST/PUT)
    2. query param empresa_id (para GET)
    3. header X-Empresa-Id
    4. Fallback: usuario.empresa_id
    """
    if not usuario:
        return None

    empresa_id_param = None
    
    # 1. Tentar obter de dados (body - POST/PUT)
    if isinstance(dados, dict):
        empresa_id_param = dados.get('empresa_id')
    
    # 2. Tentar query param
    if empresa_id_param is None:
        empresa_id_param = request.args.get('empresa_id', type=int)
    
    # 3. Tentar header
    if empresa_id_param is None:
        empresa_id_param = request.headers.get('X-Empresa-Id', type=int)
    
    # Se foi fornecido empresa_id_param, validar acesso
    if empresa_id_param:
        if access_control_service.can_access_empresa(usuario, empresa_id_param):
            return empresa_id_param
        # Se não tem acesso ao empresa_id_param, continua para fallback
    
    # Fallback: usar empresa_id padrão do usuário
    return usuario.empresa_id


def _tem_permissao(usuario, permissoes):
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return any(access_control_service.has_permission(usuario, codigo) for codigo in permissoes)


def _validar_empresa_do_usuario(usuario, empresa_id):
    if not usuario or not empresa_id:
        return False
    return access_control_service.can_access_empresa(usuario, empresa_id)


def _extract_tags(texto):
    if not texto:
        return []
    tags = []
    for match in PLACEHOLDER_RE.finditer(texto):
        chave = (match.group(1) or match.group(2) or '').strip()
        if chave:
            tags.append(chave)
    return sorted(set(tags))


def _render_text(texto, contexto):
    usados = []
    sem_valor = []

    def repl(match):
        chave = (match.group(1) or match.group(2) or '').strip()
        usados.append(chave)
        valor = contexto.get(chave)
        if valor is None:
            sem_valor.append(chave)
            return ''
        return str(valor)

    renderizado = PLACEHOLDER_RE.sub(repl, texto or '')
    return renderizado, sorted(set(usados)), sorted(set(sem_valor))


def _build_contexto(empresa, candidato=None, vaga=None, candidatura=None, extras=None):
    now = datetime.utcnow()

    contexto = {
        'data_atual': now.strftime('%Y-%m-%d'),
        'data_hora_atual': now.strftime('%Y-%m-%d %H:%M:%S'),
    }

    if empresa:
        contexto.update({
            'empresa_id': empresa.id,
            'empresa_nome': empresa.nome,
            'empresa_nome_fantasia': empresa.nome_fantasia,
            'empresa_razao_social': empresa.razao_social,
            'empresa_email': empresa.email,
        })

    if candidato:
        contexto.update({
            'candidato_id': candidato.id,
            'candidato_nome': candidato.nome,
            'candidato_email': candidato.email,
            'candidato_telefone': candidato.telefone,
            'candidato_cpf': candidato.cpf,
            'candidato_cidade': candidato.cidade,
            'candidato_estado': candidato.estado,
        })

    if vaga:
        contexto.update({
            'vaga_id': vaga.id,
            'vaga_titulo': vaga.titulo,
            'vaga_codigo': vaga.codigo,
            'vaga_area_atuacao': vaga.area_atuacao,
            'vaga_cidade': vaga.cidade,
            'vaga_estado': vaga.estado,
            'vaga_status': vaga.status.value if vaga.status else None,
            'vaga_salario_minimo': vaga.salario_minimo,
            'vaga_salario_maximo': vaga.salario_maximo,
        })

    if candidatura:
        contexto.update({
            'candidatura_id': candidatura.id,
            'candidatura_status': candidatura.status.value if candidatura.status else None,
            'etapa_atual_id': candidatura.etapa_atual_id,
            'etapa_atual_nome': candidatura.etapa_atual_nome,
            'score_match': candidatura.score_match if candidatura.score_match is not None else 0.0,
            'resultado_etapa': candidatura.resultado_etapa,
        })

    if isinstance(extras, dict):
        for chave, valor in extras.items():
            contexto[str(chave)] = valor

    return contexto


def _resolver_contexto_render(empresa_id, payload):
    payload = payload or {}
 
    candidatura_id = payload.get('candidato_vaga_id')
    candidato_id = payload.get('candidato_id')
    vaga_id = payload.get('vaga_id')
 
    candidatura = None
    candidato = None
    vaga = None
 
    empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
 
    if candidatura_id:
        candidatura = CandidatoVaga.query.get(candidatura_id)
        if not candidatura or not candidatura.candidato or candidatura.candidato.empresa_id not in empresa_ids:
            return None, None, None, 'Candidatura nao encontrada'
        candidato = candidatura.candidato
        vaga = candidatura.vaga
 
    if candidato is None and candidato_id:
        candidato = Candidato.query.filter(Candidato.id == candidato_id, Candidato.empresa_id.in_(empresa_ids)).first()
        if not candidato:
            return None, None, None, 'Candidato nao encontrado'
 
    if vaga is None and vaga_id:
        vaga = Vaga.query.filter(Vaga.id == vaga_id, db.or_(Vaga.empresa_id.in_(empresa_ids), Vaga.empresa_filial_id.in_(empresa_ids))).first()
        if not vaga:
            return None, None, None, 'Vaga nao encontrada'

    if candidatura is None and candidato and vaga:
        candidatura = CandidatoVaga.query.filter_by(candidato_id=candidato.id, vaga_id=vaga.id).first()

    return candidatura, candidato, vaga, None


@modelo_mensagem_bp.route('/modelos-mensagens', methods=['GET'])
@requer_autenticacao
def listar_modelos_mensagens(usuario):
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuario nao identificado ou sem empresa'}), 401

        if not _validar_empresa_do_usuario(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado para a empresa informada'}), 403

        if not _tem_permissao(usuario, PERMISSOES_MODELOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        query = ModeloMensagem.query.filter(ModeloMensagem.empresa_id.in_(empresa_ids))
 
        status = request.args.get('status')
        if status:
            query = query.filter_by(status=status.upper())
 
        modelos = query.order_by(ModeloMensagem.data_criacao.desc()).all()
        return jsonify({'modelos': [m.to_dict() for m in modelos], 'total': len(modelos)}), 200
    except Exception as e:
        return jsonify({'erro': f'Erro ao listar modelos de mensagem: {str(e)}'}), 500


@modelo_mensagem_bp.route('/modelos-mensagens/<int:modelo_id>', methods=['GET'])
@requer_autenticacao
def obter_modelo_mensagem(usuario, modelo_id):
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuario nao identificado ou sem empresa'}), 401

        if not _validar_empresa_do_usuario(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado para a empresa informada'}), 403

        if not _tem_permissao(usuario, PERMISSOES_MODELOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        modelo = ModeloMensagem.query.filter(ModeloMensagem.id == modelo_id, ModeloMensagem.empresa_id.in_(empresa_ids)).first()
        if not modelo:
            return jsonify({'erro': 'Modelo de mensagem nao encontrado'}), 404
 
        return jsonify(modelo.to_dict()), 200
    except Exception as e:
        return jsonify({'erro': f'Erro ao obter modelo de mensagem: {str(e)}'}), 500


@modelo_mensagem_bp.route('/modelos-mensagens', methods=['POST'])
@requer_autenticacao
def criar_modelo_mensagem(usuario):
    try:
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuario nao identificado ou sem empresa'}), 401

        if not _validar_empresa_do_usuario(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado para a empresa informada'}), 403

        if not _tem_permissao(usuario, PERMISSOES_MODELOS_CRIAR_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        nome = (dados.get('nome') or '').strip()
        descricao = (dados.get('descricao') or '').strip()
        status = (dados.get('status') or 'ATIVO').strip().upper()

        if not nome:
            return jsonify({'erro': 'Campo nome e obrigatorio'}), 422
        if not descricao:
            return jsonify({'erro': 'Campo descricao (corpo da mensagem) e obrigatorio'}), 422
        if status not in STATUS_VALIDOS:
            return jsonify({'erro': f'Status invalido. Use: {sorted(STATUS_VALIDOS)}'}), 422

        if ModeloMensagem.query.filter_by(empresa_id=empresa_id, nome=nome).first():
            return jsonify({'erro': 'Ja existe modelo com este nome nesta empresa'}), 409

        tags = _extract_tags(descricao)

        modelo = ModeloMensagem(
            nome=nome,
            status=status,
            descricao=descricao,
            empresa_id=empresa_id,
            criado_por=usuario.id,
        )
        modelo.set_tags(tags)

        db.session.add(modelo)
        db.session.commit()

        return jsonify({'mensagem': 'Modelo de mensagem criado com sucesso', 'modelo': modelo.to_dict()}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao criar modelo de mensagem: {str(e)}'}), 500


@modelo_mensagem_bp.route('/modelos-mensagens/<int:modelo_id>', methods=['PUT', 'PATCH'])
@requer_autenticacao
def atualizar_modelo_mensagem(usuario, modelo_id):
    try:
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuario nao identificado ou sem empresa'}), 401

        if not _validar_empresa_do_usuario(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado para a empresa informada'}), 403

        if not _tem_permissao(usuario, PERMISSOES_MODELOS_CRIAR_EDITAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        modelo = ModeloMensagem.query.filter(ModeloMensagem.id == modelo_id, ModeloMensagem.empresa_id.in_(empresa_ids)).first()
        if not modelo:
            return jsonify({'erro': 'Modelo de mensagem nao encontrado'}), 404

        if 'nome' in dados:
            nome = (dados.get('nome') or '').strip()
            if not nome:
                return jsonify({'erro': 'Campo nome nao pode ser vazio'}), 422
            existente = ModeloMensagem.query.filter(
                ModeloMensagem.empresa_id == empresa_id,
                ModeloMensagem.nome == nome,
                ModeloMensagem.id != modelo.id,
            ).first()
            if existente:
                return jsonify({'erro': 'Ja existe modelo com este nome nesta empresa'}), 409
            modelo.nome = nome

        if 'status' in dados:
            status = (dados.get('status') or '').strip().upper()
            if status not in STATUS_VALIDOS:
                return jsonify({'erro': f'Status invalido. Use: {sorted(STATUS_VALIDOS)}'}), 422
            modelo.status = status

        if 'descricao' in dados:
            descricao = (dados.get('descricao') or '').strip()
            if not descricao:
                return jsonify({'erro': 'Campo descricao (corpo da mensagem) nao pode ser vazio'}), 422
            modelo.descricao = descricao
            modelo.set_tags(_extract_tags(descricao))

        db.session.commit()
        return jsonify({'mensagem': 'Modelo de mensagem atualizado com sucesso', 'modelo': modelo.to_dict()}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao atualizar modelo de mensagem: {str(e)}'}), 500


@modelo_mensagem_bp.route('/modelos-mensagens/<int:modelo_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_modelo_mensagem(usuario, modelo_id):
    try:
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuario nao identificado ou sem empresa'}), 401

        if not _validar_empresa_do_usuario(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado para a empresa informada'}), 403

        if not _tem_permissao(usuario, PERMISSOES_MODELOS_EXCLUIR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        modelo = ModeloMensagem.query.filter(ModeloMensagem.id == modelo_id, ModeloMensagem.empresa_id.in_(empresa_ids)).first()
        if not modelo:
            return jsonify({'erro': 'Modelo de mensagem nao encontrado'}), 404

        db.session.delete(modelo)
        db.session.commit()

        return jsonify({'mensagem': 'Modelo de mensagem removido com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao remover modelo de mensagem: {str(e)}'}), 500


@modelo_mensagem_bp.route('/modelos-mensagens/<int:modelo_id>/render', methods=['POST'])
@requer_autenticacao
def renderizar_modelo_mensagem(usuario, modelo_id):
    """
    Renderiza o corpo do modelo substituindo placeholders por dados do banco.

    Body opcional:
    {
      "candidato_vaga_id": 1,
      "candidato_id": 10,
      "vaga_id": 7,
      "contexto": {"chave_extra": "valor"}
    }
    """
    try:
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuario nao identificado ou sem empresa'}), 401

        if not _validar_empresa_do_usuario(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado para a empresa informada'}), 403

        if not _tem_permissao(usuario, PERMISSOES_MODELOS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        modelo = ModeloMensagem.query.filter(ModeloMensagem.id == modelo_id, ModeloMensagem.empresa_id.in_(empresa_ids)).first()
        if not modelo:
            return jsonify({'erro': 'Modelo de mensagem nao encontrado'}), 404

        candidatura, candidato, vaga, erro = _resolver_contexto_render(empresa_id, dados)
        if erro:
            return jsonify({'erro': erro}), 404

        empresa = Empresa.query.get(empresa_id)
        contexto = _build_contexto(
            empresa=empresa,
            candidato=candidato,
            vaga=vaga,
            candidatura=candidatura,
            extras=dados.get('contexto'),
        )

        descricao_renderizada, tags_utilizadas, tags_sem_valor = _render_text(modelo.descricao, contexto)

        return jsonify({
            'modelo_id': modelo.id,
            'nome': modelo.nome,
            'status': modelo.status,
            'descricao_original': modelo.descricao,
            'descricao_renderizada': descricao_renderizada,
            'tags_detectadas': modelo.tags,
            'tags_utilizadas': tags_utilizadas,
            'tags_sem_valor': tags_sem_valor,
            'contexto_resolvido': contexto,
        }), 200
    except Exception as e:
        return jsonify({'erro': f'Erro ao renderizar modelo de mensagem: {str(e)}'}), 500


@modelo_mensagem_bp.route('/modelos-mensagens/tags-disponiveis', methods=['GET'])
@requer_autenticacao
def tags_disponiveis_modelo_mensagem(usuario):
    if not usuario:
        return jsonify({'erro': 'Nao autenticado'}), 401

    empresa_id = _obter_empresa_do_contexto(usuario)
    if not empresa_id or not _validar_empresa_do_usuario(usuario, empresa_id):
        return jsonify({'erro': 'Acesso negado para a empresa informada'}), 403

    if not _tem_permissao(usuario, PERMISSOES_MODELOS_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    return jsonify({
        'tags': [
            'empresa_nome',
            'empresa_nome_fantasia',
            'empresa_razao_social',
            'empresa_email',
            'candidato_nome',
            'candidato_email',
            'candidato_telefone',
            'candidato_cpf',
            'candidato_cidade',
            'candidato_estado',
            'vaga_titulo',
            'vaga_codigo',
            'vaga_area_atuacao',
            'vaga_cidade',
            'vaga_estado',
            'vaga_status',
            'vaga_salario_minimo',
            'vaga_salario_maximo',
            'candidatura_id',
            'candidatura_status',
            'etapa_atual_id',
            'etapa_atual_nome',
            'score_match',
            'resultado_etapa',
            'data_atual',
            'data_hora_atual',
        ],
        'exemplo': 'Ola #candidato_nome, sua candidatura para #vaga_titulo esta em #etapa_atual_nome.',
        'formato_sugerido': '#nomedoatributo',
        'formato_legado_aceito': '{{nomedoatributo}}',
    }), 200
