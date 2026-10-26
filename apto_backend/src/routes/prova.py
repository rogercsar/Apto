from flask import Blueprint, request, jsonify
from src.models import db
from src.models.prova import (
    Prova,
    PerguntaProva,
    OpcaoResposta,
    ResultadoProva,
    RespostaUsuario,
)
from src.utils.auth_utils import obter_usuario_do_token
from src.services.access_control_service import access_control_service
from src.services.empresa_access_validator import validar_acesso_empresa

prova_bp = Blueprint('prova', __name__)

PERMISSOES_PROVAS_VISUALIZAR = [
    'avaliacoes.visualizar',
    'avaliacoes.editar',
]
PERMISSOES_PROVAS_EDITAR = [
    'avaliacoes.editar',
]


def _obter_usuario():
    usuario = obter_usuario_do_token()
    if not usuario:
        return None, (jsonify({'erro': 'Não autenticado'}), 401)
    return usuario, None


def _tem_permissao(usuario, permissoes):
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return any(access_control_service.has_permission(usuario, codigo) for codigo in permissoes)


def _obter_e_validar_empresa(usuario, dados=None):
    """
    Obtém empresa_id respeitando acesso do usuário a múltiplas empresas.
    Prioridade:
    1. dados['empresa_id'] (body JSON - para POST/PUT)
    2. query param empresa_id (para GET)
    3. header X-Empresa-Id
    4. Fallback: usuario.empresa_id se estiver definido
    Retorna (empresa_id, None) se válido ou (None, erro_response) se inválido
    """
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
        # Validar se usuário tem acesso a essa empresa
        if not access_control_service.can_access_empresa(usuario, empresa_id_param):
            return None, (jsonify({'erro': 'Acesso negado a esta empresa'}), 403)
        return empresa_id_param, None
    
    # Fallback: usar empresa_id padrão do usuário
    if usuario.empresa_id:
        return usuario.empresa_id, None
    
    # Nenhuma empresa disponível
    return None, (jsonify({'erro': 'Nenhuma empresa identificada para o usuário'}), 400)


@prova_bp.route('/provas', methods=['GET'])
def listar_provas():
    usuario, erro = _obter_usuario()
    if erro:
        return erro

    if not _tem_permissao(usuario, PERMISSOES_PROVAS_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    empresa_id, erro = _obter_e_validar_empresa(usuario)
    if erro:
        return erro

    empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
    provas = Prova.query.filter(Prova.empresa_id.in_(empresa_ids)).order_by(Prova.data_criacao.desc()).all()
    return jsonify([p.to_dict() for p in provas]), 200


@prova_bp.route('/provas/<int:prova_id>', methods=['GET'])
def obter_prova(prova_id):
    usuario, erro = _obter_usuario()
    if erro:
        return erro

    if not _tem_permissao(usuario, PERMISSOES_PROVAS_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    empresa_id, erro = _obter_e_validar_empresa(usuario)
    if erro:
        return erro

    empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
    prova = Prova.query.filter(Prova.id == prova_id, Prova.empresa_id.in_(empresa_ids)).first()
    if not prova:
        return jsonify({'erro': 'Prova não encontrada'}), 404

    return jsonify(prova.to_dict()), 200


@prova_bp.route('/provas', methods=['POST'])
def criar_prova():
    usuario, erro = _obter_usuario()
    if erro:
        return erro

    if not _tem_permissao(usuario, PERMISSOES_PROVAS_EDITAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    dados = request.get_json(silent=True) or {}
    empresa_id, erro = _obter_e_validar_empresa(usuario, dados)
    if erro:
        return erro

    dados = request.get_json(silent=True) or {}
    titulo = (dados.get('titulo') or '').strip()

    if not titulo:
        return jsonify({'erro': 'Título é obrigatório'}), 400

    prova = Prova(
        empresa_id=empresa_id,
        titulo=titulo,
        descricao=dados.get('descricao'),
        tipo=dados.get('tipo', 'OBJETIVA'),
        status=dados.get('status', 'ATIVA'),
        tempo_limite=dados.get('tempo_limite'),
        pontuacao_minima=dados.get('pontuacao_minima', 60.0),
    )
    db.session.add(prova)
    db.session.flush()

    for idx, pergunta_data in enumerate(dados.get('perguntas', []), start=1):
        texto = (pergunta_data.get('texto') or '').strip()
        if not texto:
            db.session.rollback()
            return jsonify({'erro': f'Texto da pergunta #{idx} é obrigatório'}), 400

        pergunta = PerguntaProva(
            prova_id=prova.id,
            texto=texto,
            tipo=pergunta_data.get('tipo', 'MULTIPLA_ESCOLHA'),
            pontuacao=pergunta_data.get('pontuacao', 1.0),
            ordem=idx,
            justificativa=pergunta_data.get('justificativa'),
        )
        db.session.add(pergunta)
        db.session.flush()

        for op_idx, opcao_data in enumerate(pergunta_data.get('opcoes', []), start=1):
            opcao_texto = (opcao_data.get('texto') or '').strip()
            if not opcao_texto:
                continue

            opcao = OpcaoResposta(
                pergunta_id=pergunta.id,
                texto=opcao_texto,
                ordem=op_idx,
                eh_correta=bool(opcao_data.get('eh_correta', False)),
                feedback=opcao_data.get('feedback'),
            )
            db.session.add(opcao)

    db.session.commit()
    return jsonify(prova.to_dict()), 201


@prova_bp.route('/provas/<int:prova_id>', methods=['PUT'])
def atualizar_prova(prova_id):
    usuario, erro = _obter_usuario()
    if erro:
        return erro

    if not _tem_permissao(usuario, PERMISSOES_PROVAS_EDITAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    dados = request.get_json(silent=True) or {}
    empresa_id, erro = _obter_e_validar_empresa(usuario, dados)
    if erro:
        return erro

    empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
    prova = Prova.query.filter(Prova.id == prova_id, Prova.empresa_id.in_(empresa_ids)).first()
    if not prova:
        return jsonify({'erro': 'Prova não encontrada'}), 404

    dados = request.get_json(silent=True) or {}

    if 'titulo' in dados:
        titulo = (dados.get('titulo') or '').strip()
        if not titulo:
            return jsonify({'erro': 'Título é obrigatório'}), 400
        prova.titulo = titulo

    if 'descricao' in dados:
        prova.descricao = dados.get('descricao')
    if 'tipo' in dados:
        prova.tipo = dados.get('tipo')
    if 'status' in dados:
        prova.status = dados.get('status')
    if 'tempo_limite' in dados:
        prova.tempo_limite = dados.get('tempo_limite')
    if 'pontuacao_minima' in dados:
        prova.pontuacao_minima = dados.get('pontuacao_minima')

    # Se veio lista de perguntas, substitui as perguntas/opcoes atuais
    if 'perguntas' in dados:
        PerguntaProva.query.filter_by(prova_id=prova.id).delete()
        db.session.flush()

        for idx, pergunta_data in enumerate(dados.get('perguntas', []), start=1):
            texto = (pergunta_data.get('texto') or '').strip()
            if not texto:
                db.session.rollback()
                return jsonify({'erro': f'Texto da pergunta #{idx} é obrigatório'}), 400

            pergunta = PerguntaProva(
                prova_id=prova.id,
                texto=texto,
                tipo=pergunta_data.get('tipo', 'MULTIPLA_ESCOLHA'),
                pontuacao=pergunta_data.get('pontuacao', 1.0),
                ordem=idx,
                justificativa=pergunta_data.get('justificativa'),
            )
            db.session.add(pergunta)
            db.session.flush()

            for op_idx, opcao_data in enumerate(pergunta_data.get('opcoes', []), start=1):
                opcao_texto = (opcao_data.get('texto') or '').strip()
                if not opcao_texto:
                    continue

                opcao = OpcaoResposta(
                    pergunta_id=pergunta.id,
                    texto=opcao_texto,
                    ordem=op_idx,
                    eh_correta=bool(opcao_data.get('eh_correta', False)),
                    feedback=opcao_data.get('feedback'),
                )
                db.session.add(opcao)

    db.session.commit()
    return jsonify(prova.to_dict()), 200


@prova_bp.route('/provas/<int:prova_id>', methods=['DELETE'])
def deletar_prova(prova_id):
    usuario, erro = _obter_usuario()
    if erro:
        return erro

    if not _tem_permissao(usuario, PERMISSOES_PROVAS_EDITAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    empresa_id, erro = _obter_e_validar_empresa(usuario)
    if erro:
        return erro

    empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
    prova = Prova.query.filter(Prova.id == prova_id, Prova.empresa_id.in_(empresa_ids)).first()
    if not prova:
        return jsonify({'erro': 'Prova não encontrada'}), 404

    db.session.delete(prova)
    db.session.commit()
    return jsonify({'mensagem': 'Prova removida com sucesso'}), 200


@prova_bp.route('/provas/<int:prova_id>/responder', methods=['POST'])
def responder_prova(prova_id):
    usuario, erro = _obter_usuario()
    if erro:
        return erro

    if not _tem_permissao(usuario, PERMISSOES_PROVAS_EDITAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    empresa_id, erro = _obter_e_validar_empresa(usuario)
    if erro:
        return erro

    empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
    prova = Prova.query.filter(Prova.id == prova_id, Prova.empresa_id.in_(empresa_ids)).first()
    if not prova:
        return jsonify({'erro': 'Prova não encontrada'}), 404

    dados = request.get_json(silent=True) or {}
    respostas_payload = dados.get('respostas', [])
    candidato_id = dados.get('candidato_id')

    if not candidato_id:
        return jsonify({'erro': 'candidato_id é obrigatório'}), 400

    resultado = ResultadoProva(
        prova_id=prova.id,
        candidato_id=candidato_id,
        tempo_gasto=dados.get('tempo_gasto'),
    )
    db.session.add(resultado)
    db.session.flush()

    mapa_perguntas = {p.id: p for p in prova.perguntas}
    total_pontos = sum((p.pontuacao or 0) for p in prova.perguntas)
    pontos_obtidos_total = 0.0

    for item in respostas_payload:
        pergunta_id = item.get('pergunta_id')
        pergunta = mapa_perguntas.get(pergunta_id)
        if not pergunta:
            continue

        opcao_id = item.get('opcao_id')
        resposta_texto = item.get('resposta_texto')
        esta_correta = None
        pontos_obtidos = 0.0

        if pergunta.tipo in ['MULTIPLA_ESCOLHA', 'VERDADEIRO_FALSO']:
            opcao_correta = next((o for o in pergunta.opcoes if o.eh_correta), None)
            esta_correta = bool(opcao_correta and opcao_correta.id == opcao_id)
            pontos_obtidos = pergunta.pontuacao if esta_correta else 0.0
        else:
            # Perguntas abertas/texto ficam para correção manual
            esta_correta = None
            pontos_obtidos = 0.0

        resposta = RespostaUsuario(
            resultado_id=resultado.id,
            pergunta_id=pergunta.id,
            opcao_selecionada_id=opcao_id,
            resposta_texto=resposta_texto,
            esta_correta=esta_correta,
            pontos_obtidos=pontos_obtidos,
        )
        db.session.add(resposta)
        pontos_obtidos_total += pontos_obtidos

    percentual = (pontos_obtidos_total / total_pontos * 100.0) if total_pontos > 0 else 0.0
    resultado.pontuacao_total = pontos_obtidos_total
    resultado.percentual = percentual
    resultado.passou = percentual >= (prova.pontuacao_minima or 0)

    db.session.commit()

    return jsonify({
        'resultado': resultado.to_dict(),
        'resumo': {
            'pontuacao_total': pontos_obtidos_total,
            'pontuacao_maxima': total_pontos,
            'percentual': percentual,
            'passou': resultado.passou,
        }
    }), 200


@prova_bp.route('/provas/<int:prova_id>/resultados', methods=['GET'])
def listar_resultados_prova(prova_id):
    usuario, erro = _obter_usuario()
    if erro:
        return erro

    if not _tem_permissao(usuario, PERMISSOES_PROVAS_VISUALIZAR):
        return jsonify({'erro': 'Acesso negado - permissao insuficiente'}), 403

    empresa_id, erro = _obter_e_validar_empresa(usuario)
    if erro:
        return erro

    empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
    prova = Prova.query.filter(Prova.id == prova_id, Prova.empresa_id.in_(empresa_ids)).first()
    if not prova:
        return jsonify({'erro': 'Prova não encontrada'}), 404

    resultados = ResultadoProva.query.filter_by(prova_id=prova.id).order_by(ResultadoProva.id.desc()).all()
    return jsonify([r.to_dict() for r in resultados]), 200
