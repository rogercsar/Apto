"""
Rotas de match e ranqueamento de candidatos por vaga (doc secao 9).
Implementa sem alterar endpoints existentes.
"""

import json
from functools import wraps

from flask import Blueprint, jsonify, request

from src.models import Candidato, CandidatoVaga, TipoUsuarioEnum, Vaga, db
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token

ranqueamento_bp = Blueprint("ranqueamento", __name__)


def _apenas_usuarios_ats(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario or usuario.tipo_usuario not in [
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR,
            TipoUsuarioEnum.CONVIDADO,
        ]:
            return jsonify({"erro": "Acesso negado."}), 403
        return f(*args, **kwargs)

    return decorated


def _normalizar(valor):
    if isinstance(valor, str):
        texto = valor.strip().lower()
        return texto
    return valor


def _parse_json_texto(valor):
    if not valor:
        return None
    if isinstance(valor, (dict, list)):
        return valor
    if isinstance(valor, str):
        try:
            return json.loads(valor)
        except (TypeError, ValueError):
            return None
    return None


def _score_experiencia(candidato, vaga):
    if vaga.anos_experiencia is None or vaga.anos_experiencia <= 0:
        return None
    if candidato.anos_experiencia is None:
        return 0.0

    candidato_meses = candidato.anos_experiencia
    if candidato_meses >= vaga.anos_experiencia:
        return 100.0

    proporcao = candidato_meses / float(vaga.anos_experiencia)
    return max(0.0, min(100.0, round(proporcao * 100.0, 2)))


def _score_localizacao(candidato, vaga):
    cand_estado = _normalizar(candidato.estado)
    vaga_estado = _normalizar(vaga.estado)
    cand_cidade = _normalizar(candidato.cidade)
    vaga_cidade = _normalizar(vaga.cidade)

    if not vaga_estado and not vaga_cidade:
        return None

    if cand_estado and vaga_estado and cand_estado == vaga_estado:
        if cand_cidade and vaga_cidade and cand_cidade == vaga_cidade:
            return 100.0
        return 80.0

    if cand_cidade and vaga_cidade and cand_cidade == vaga_cidade:
        return 85.0

    return 20.0


def _score_salario(candidato, vaga):
    pretensao = candidato.pretensao_salarial
    minimo = vaga.salario_minimo
    maximo = vaga.salario_maximo

    if pretensao is None or (minimo is None and maximo is None):
        return None

    if minimo is not None and maximo is not None:
        if minimo <= pretensao <= maximo:
            return 100.0
        if pretensao < minimo:
            return 90.0
        excesso = pretensao - maximo
        tolerancia = max(maximo * 0.2, 1.0)
        score = 100.0 - (excesso / tolerancia) * 100.0
        return max(0.0, min(100.0, round(score, 2)))

    teto = maximo if maximo is not None else minimo
    if teto is None:
        return None

    if pretensao <= teto:
        return 100.0

    excesso = pretensao - teto
    tolerancia = max(teto * 0.2, 1.0)
    score = 100.0 - (excesso / tolerancia) * 100.0
    return max(0.0, min(100.0, round(score, 2)))


def _score_modalidade(candidato, vaga):
    cand = _normalizar(candidato.modalidade_trabalho)
    reg = _normalizar(vaga.regime_trabalho.value if vaga.regime_trabalho else None)

    if not cand or not reg:
        return None

    mapa = {
        "home_office": "home_office",
        "remoto": "home_office",
        "hibrido": "hibrido",
        "híbrido": "hibrido",
        "presencial": "presencial",
    }

    cand_norm = mapa.get(cand, cand)
    reg_norm = mapa.get(reg, reg)

    if cand_norm == reg_norm:
        return 100.0

    if "hibrido" in [cand_norm, reg_norm]:
        return 70.0

    return 30.0


def _score_avaliacoes(candidato):
    notas = []
    if candidato.fit_cultural_score is not None:
        notas.append(float(candidato.fit_cultural_score))

    if not notas:
        return None

    media = sum(notas) / len(notas)
    return max(0.0, min(100.0, round(media, 2)))


def _score_tags(candidato, vaga):
    """
    Pontua o candidato com base nas tags da vaga.
    Para cada tag, verifica se ao menos uma palavra-chave da descricao da tag
    aparece no array de escolaridade ou experiencias do candidato.
    Retorna a proporcao de tags satisfeitas (0-100).
    """
    tags = list(vaga.tags) if vaga.tags else []
    if not tags:
        return None

    # Monta lista e texto normalizados das qualificacoes do candidato
    cand_items = []
    for campo in [candidato.escolaridade, candidato.experiencias]:
        parsed = _parse_json_texto(campo)
        if isinstance(parsed, list):
            for item in parsed:
                if item:
                    cand_items.append(str(item).strip().lower())

    if not cand_items:
        return 0.0

    cand_texto = " | ".join(cand_items)

    matched = 0
    for tag in tags:
        keywords = [k.strip().lower() for k in (tag.descricao or '').split(',') if k.strip()]
        if any(kw in cand_texto for kw in keywords):
            matched += 1

    return round((matched / len(tags)) * 100.0, 2)


def calcular_match_candidato(candidato, vaga):
    """
    Retorna score final e detalhamento dos criterios.
    Pesos iniciais podem ser ajustados quando a metodologia oficial for definida.
    """
    criterios = {
        "experiencia": {"peso": 30.0, "score": _score_experiencia(candidato, vaga)},
        "localizacao": {"peso": 15.0, "score": _score_localizacao(candidato, vaga)},
        "salario": {"peso": 15.0, "score": _score_salario(candidato, vaga)},
        "modalidade": {"peso": 10.0, "score": _score_modalidade(candidato, vaga)},
        "avaliacoes": {"peso": 10.0, "score": _score_avaliacoes(candidato)},
        "tags": {"peso": 20.0, "score": _score_tags(candidato, vaga)},
    }

    peso_total = 0.0
    soma_ponderada = 0.0
    for item in criterios.values():
        if item["score"] is None:
            continue
        peso_total += item["peso"]
        soma_ponderada += item["score"] * item["peso"]

    if peso_total == 0:
        score_final = 0.0
    else:
        score_final = round(soma_ponderada / peso_total, 2)

    return score_final, criterios


@ranqueamento_bp.route("/ats/vagas/<int:vaga_id>/ranqueamento", methods=["GET"])
@requer_autenticacao
@_apenas_usuarios_ats
def ranqueamento_por_vaga(usuario, vaga_id):
    """Gera ranking por compatibilidade para uma vaga."""
    try:
        if not usuario or not usuario.empresa_id:
            return jsonify({"erro": "Usuario sem empresa vinculada"}), 401

        vaga = Vaga.query.filter_by(id=vaga_id, empresa_id=usuario.empresa_id).first()
        if not vaga:
            return jsonify({"erro": "Vaga nao encontrada"}), 404

        persistir = str(request.args.get("persistir", "true")).lower() in ["1", "true", "sim", "yes"]

        candidaturas = (
            CandidatoVaga.query.filter_by(vaga_id=vaga_id)
            .join(Candidato)
            .filter(Candidato.empresa_id == usuario.empresa_id)
            .all()
        )

        ranking = []
        for candidatura in candidaturas:
            candidato = candidatura.candidato
            if not candidato:
                continue
            score, criterios = calcular_match_candidato(candidato, vaga)
            if persistir:
                candidatura.score_match = score
            ranking.append(
                {
                    "candidato_vaga_id": candidatura.id,
                    "candidato_id": candidato.id,
                    "nome": candidato.nome,
                    "email": candidato.email,
                    "status": candidato.status.value if candidato.status else None,
                    "score_match": score,
                    "criterios": {
                        chave: {"peso": valor["peso"], "score": valor["score"]}
                        for chave, valor in criterios.items()
                    },
                }
            )

        ranking.sort(key=lambda item: item["score_match"], reverse=True)

        for posicao, item in enumerate(ranking, start=1):
            item["posicao"] = posicao

        if persistir:
            db.session.commit()

        return jsonify(
            {
                "vaga_id": vaga.id,
                "vaga_titulo": vaga.titulo,
                "total_candidatos": len(ranking),
                "ranking": ranking,
            }
        ), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"erro": f"Erro ao gerar ranqueamento: {str(e)}"}), 500


@ranqueamento_bp.route("/ats/candidatos/<int:candidato_id>/recalcular-match", methods=["POST"])
@requer_autenticacao
@_apenas_usuarios_ats
def recalcular_match_candidato(usuario, candidato_id):
    """Recalcula score de match de um candidato com sua vaga."""
    try:
        if not usuario or not usuario.empresa_id:
            return jsonify({"erro": "Usuario sem empresa vinculada"}), 401

        candidato = Candidato.query.filter_by(id=candidato_id, empresa_id=usuario.empresa_id).first()
        if not candidato:
            return jsonify({"erro": "Candidato nao encontrado"}), 404

        payload = request.get_json(silent=True) or {}
        vaga_id = payload.get("vaga_id") or request.args.get("vaga_id") or candidato.vaga_id
        if not vaga_id:
            return jsonify({"erro": "Informe vaga_id para recalcular match da candidatura"}), 400

        vaga = Vaga.query.filter_by(id=vaga_id, empresa_id=usuario.empresa_id).first()
        if not vaga:
            return jsonify({"erro": "Vaga vinculada nao encontrada"}), 404

        candidatura = CandidatoVaga.query.filter_by(candidato_id=candidato.id, vaga_id=vaga.id).first()
        if not candidatura:
            return jsonify({"erro": "Candidatura nao encontrada para esta vaga"}), 404

        score, criterios = calcular_match_candidato(candidato, vaga)
        candidatura.score_match = score
        db.session.commit()

        return jsonify(
            {
                "mensagem": "Match recalculado com sucesso",
                "candidato_id": candidato.id,
                "candidato_vaga_id": candidatura.id,
                "vaga_id": vaga.id,
                "score_match": score,
                "criterios": {
                    chave: {"peso": valor["peso"], "score": valor["score"]}
                    for chave, valor in criterios.items()
                },
            }
        ), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"erro": f"Erro ao recalcular match: {str(e)}"}), 500
