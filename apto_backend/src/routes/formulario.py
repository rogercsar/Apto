from flask import Blueprint, request, jsonify
from src.models import db, UsuarioEmpresaAcesso
from src.models.formulario import Formulario
from src.models.pergunta import Pergunta, TipoPerguntaEnum
from src.utils.auth_utils import obter_usuario_do_token
import json

formulario_bp = Blueprint("formulario", __name__)


def _obter_empresa_do_contexto(usuario):
    """
    Resolve empresa_id respeitando acesso do usuário a múltiplas empresas.
    - Primeiro tenta query param empresa_id (se usuário tem acesso)
    - Fallback: usuario.empresa_id
    """
    if not usuario:
        return None

    # Tentar obter empresa_id do query param
    empresa_id_param = request.args.get('empresa_id', type=int)
    
    if empresa_id_param:
        # Validar se usuário tem acesso a essa empresa
        acesso = UsuarioEmpresaAcesso.query.filter_by(
            usuario_id=usuario.id,
            empresa_id=empresa_id_param
        ).first()
        
        if acesso:
            return empresa_id_param
        # Se não tem acesso ao empresa_id_param, continua para fallback
    
    # Fallback: usar empresa_id padrão do usuário
    return usuario.empresa_id

# Listar todos
@formulario_bp.route("/formularios", methods=["GET"])
def listar_formularios():
    """
    Lista todos os formulários
    ---
    tags:
      - Formulários
    responses:
      200:
        description: Lista de formulários
        schema:
          type: array
          items:
            type: object
            properties:
              id:
                type: integer
              nome:
                type: string
              descricao:
                type: string
              categoria:
                type: string
              perguntas:
                type: array
                items:
                  type: object
                  properties:
                    id:
                      type: integer
                    texto:
                      type: string
                    tipo:
                      type: string
                    obrigatoria:
                      type: boolean
                    ordem:
                      type: integer
    """
    # Obter usuário autenticado
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401
    
    # Filtrar formulários por empresa do usuário
    forms = Formulario.query.filter_by(empresa_id=_obter_empresa_do_contexto(usuario)).all()
    print(f"[FORMULARIO] Usuário {usuario.id} (empresa {usuario.empresa_id}) - Retornando {len(forms)} formulários")
    return jsonify([f.to_dict() for f in forms]), 200


# Obter 1
@formulario_bp.route("/formularios/<int:id>", methods=["GET"])
def obter_formulario(id):
    """
    Obtém um formulário específico
    ---
    tags:
      - Formulários
    parameters:
      - name: id
        in: path
        type: integer
        required: true
        description: ID do formulário
    responses:
      200:
        description: Formulário encontrado
      404:
        description: Formulário não encontrado
    """
    # Obter usuário autenticado
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401
    
    form = Formulario.query.filter_by(id=id, empresa_id=usuario.empresa_id).first()
    if not form:
        return jsonify({'erro': 'Formulário não encontrado ou acesso negado'}), 404
    
    return jsonify(form.to_dict()), 200


# Criar
@formulario_bp.route("/formularios", methods=["POST"])
def criar_formulario():
    """
    Cria um novo formulário
    ---
    tags:
      - Formulários
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - nome
          properties:
            nome:
              type: string
            descricao:
              type: string
            categoria:
              type: string
              default: avaliacao
            perguntas:
              type: array
              items:
                type: object
                properties:
                  texto:
                    type: string
                  tipo:
                    type: string
                    default: texto
                  obrigatoria:
                    type: boolean
                    default: false
                  formula:
                    type: string
    responses:
      201:
        description: Formulário criado com sucesso
      400:
        description: Erro de validação
    """
    # Obter usuário autenticado
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401
    
    dados = request.get_json()
    if not dados.get("nome"):
        return jsonify({"erro": "Nome é obrigatório"}), 400

    form = Formulario(
        nome=dados["nome"],
        descricao=dados.get("descricao"),
        categoria=dados.get("categoria", "avaliacao"),
        empresa_id=usuario.empresa_id
    )
    db.session.add(form)
    db.session.flush()  # garante ID disponível antes das perguntas

    for i, p in enumerate(dados.get("perguntas", []), start=1):
      # Converter opções para JSON string
      opcoes_json = None
      if p.get("opcoes") and isinstance(p["opcoes"], list):
        opcoes_json = json.dumps(p["opcoes"])

      # Converter tipo para Enum padronizado (maiúsculo)
      tipo_val = p.get("tipo", "TEXTO")
      try:
        tipo_enum = TipoPerguntaEnum[tipo_val.upper()]
      except Exception:
        return jsonify({"erro": f"Tipo de pergunta inválido: {tipo_val}"}), 400

      pergunta = Pergunta(
        texto=p["texto"],
        descricao=p.get("descricao"),
        sigla=p.get("sigla"),
        tipo=tipo_enum,
        obrigatoria=p.get("obrigatoria", False),
        ordem=i,
        formulario_id=form.id,
        formula=p.get("formula"),
        opcoes=opcoes_json
      )
      db.session.add(pergunta)

    db.session.commit()
    return jsonify(form.to_dict()), 201




# Atualizar
@formulario_bp.route("/formularios/<int:id>", methods=["PUT"])
def atualizar_formulario(id):
    """
    Atualiza um formulário existente
    --- 
    tags:
      - Formulários
    parameters:
      - name: id
        in: path
        type: integer
        required: true
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            nome:
              type: string
            descricao:
              type: string
            categoria:
              type: string
            perguntas:
              type: array
              items:
                type: object
                properties:
                  id:
                    type: integer
                  texto:
                    type: string
                  tipo:
                    type: string
                  obrigatoria:
                    type: boolean
                  formula:
                    type: string
    responses:
      200:
        description: Formulário atualizado com sucesso
      404:
        description: Formulário não encontrado
    """
    # Obter usuário autenticado
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401
    
    form = Formulario.query.filter_by(id=id, empresa_id=usuario.empresa_id).first()
    if not form:
        return jsonify({'erro': 'Formulário não encontrado ou acesso negado'}), 404
    
    dados = request.get_json()

    form.nome = dados.get("nome", form.nome)
    form.descricao = dados.get("descricao", form.descricao)
    form.categoria = dados.get("categoria", form.categoria)

    try:
        for i, p in enumerate(dados.get("perguntas", []), start=1):
            print(f"[FORMULARIO][PUT] Item {i}: id={p.get('id')} tipo={p.get('tipo')} texto={p.get('texto')}")

            # Normalizar opções
            has_opcoes = "opcoes" in p
            opcoes_json = None
            if has_opcoes:
                opcoes_val = p.get("opcoes")
                if isinstance(opcoes_val, str):
                    opcoes_val = [o.strip() for o in opcoes_val.split(',') if o.strip()]
                if isinstance(opcoes_val, list):
                    opcoes_json = json.dumps(opcoes_val)

            # Tipo
            tipo_enum = None
            if p.get("tipo") is not None:
                tipo_raw = p.get("tipo")
                if isinstance(tipo_raw, str):
                    tipo_raw = tipo_raw.upper().strip()
                try:
                    tipo_enum = TipoPerguntaEnum[tipo_raw]
                except KeyError:
                    return jsonify({"erro": f"Tipo de pergunta inválido: {p.get('tipo')}"}), 400

            if p.get("id"):
                pergunta = Pergunta.query.filter_by(id=p["id"], formulario_id=form.id).first()
                if not pergunta:
                    return jsonify({"erro": f"Pergunta id {p.get('id')} não encontrada no formulário"}), 404
                if "texto" in p:
                    pergunta.texto = p["texto"]
                if "descricao" in p:
                    pergunta.descricao = p.get("descricao")
                if "sigla" in p:
                    pergunta.sigla = p.get("sigla")
                if tipo_enum is not None:
                    pergunta.tipo = tipo_enum
                if "obrigatoria" in p:
                    pergunta.obrigatoria = bool(p.get("obrigatoria"))
                pergunta.ordem = i
                if "formula" in p:
                    if pergunta.tipo in (TipoPerguntaEnum.FORMULA, TipoPerguntaEnum.PERCENTUAL):
                        pergunta.formula = p.get("formula") or None
                    else:
                        pergunta.formula = None
                if has_opcoes:
                    if pergunta.tipo == TipoPerguntaEnum.MULTIPLA and opcoes_json:
                        pergunta.opcoes = opcoes_json
                    elif pergunta.tipo != TipoPerguntaEnum.MULTIPLA:
                        pergunta.opcoes = None
            else:
                if not p.get("texto"):
                    return jsonify({"erro": "Texto da pergunta é obrigatório para itens novos"}), 400
                if tipo_enum is None:
                    tipo_enum = TipoPerguntaEnum.TEXTO
                nova = Pergunta(
                    texto=p["texto"],
                    descricao=p.get("descricao"),
                    sigla=p.get("sigla"),
                    tipo=tipo_enum,
                    obrigatoria=bool(p.get("obrigatoria", False)),
                    ordem=i,
                    formulario_id=form.id,
                    formula=None,
                    opcoes=None
                )
                if nova.tipo in (TipoPerguntaEnum.FORMULA, TipoPerguntaEnum.PERCENTUAL):
                    nova.formula = p.get("formula") or None
                if nova.tipo == TipoPerguntaEnum.MULTIPLA and opcoes_json:
                    nova.opcoes = opcoes_json
                db.session.add(nova)

        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"[FORMULARIO][PUT] Erro ao atualizar formulário {id}: {e}")
        return jsonify({"erro": "Falha interna ao atualizar formulário", "detalhe": str(e)}), 500

    return jsonify(form.to_dict()), 200



# Deletar
@formulario_bp.route("/formularios/<int:id>", methods=["DELETE"])
def deletar_formulario(id):
    """
    Deleta um formulário
    ---
    tags:
      - Formulários
    parameters:
      - name: id
        in: path
        type: integer
        required: true
    responses:
      200:
        description: Formulário deletado com sucesso
      404:
        description: Formulário não encontrado
    """
    # Obter usuário autenticado
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401
    
    form = Formulario.query.filter_by(id=id, empresa_id=usuario.empresa_id).first()
    if not form:
        return jsonify({'erro': 'Formulário não encontrado ou acesso negado'}), 404
    
    db.session.delete(form)
    db.session.commit()
    return jsonify({"mensagem": "Formulário deletado com sucesso"}), 200
