"""
Service para ranqueamento dinâmico de candidatos por vaga.
Calcula score em tempo real, sem persistir.
Suporta dois fluxos:
1. Candidato se candidata (vincula + calcula score)
2. Gestor busca candidatos na base (match score para sugestões)
"""
import json
from src.models import db, Candidato, Vaga, CandidatoVaga, StatusCandidatoEnum
from src.services.candidato_service import CandidatoService


class RanqueamentoService:
    """Service para cálculos de match e ranqueamento dinâmico."""

    # ==================== SCORES INDIVIDUAIS ====================

    @staticmethod
    def calcular_score_experiencia(candidato, vaga):
        """
        Experiência: quanto mais meses, melhor.
        100% se candidato >= experiência da vaga
        """
        if vaga.anos_experiencia is None or vaga.anos_experiencia <= 0:
            return None  # Vaga não especifica experiência
        
        if candidato.anos_experiencia is None:
            return 0.0
        
        candidato_meses = candidato.anos_experiencia
        if candidato_meses >= vaga.anos_experiencia:
            return 100.0
        
        proporcao = candidato_meses / float(vaga.anos_experiencia)
        return max(0.0, min(100.0, round(proporcao * 100.0, 2)))

    # @staticmethod
    # def calcular_score_localizacao(candidato, vaga):
    #     """
    #     Localização: 100% mesma cidade, 80% mesmo estado, 85% mesma cidade outro estado
    #     """
    #     cand_estado = (candidato.estado or "").strip().lower()
    #     vaga_estado = (vaga.estado or "").strip().lower()
    #     cand_cidade = (candidato.cidade or "").strip().lower()
    #     vaga_cidade = (vaga.cidade or "").strip().lower()

    #     if not vaga_estado and not vaga_cidade:
    #         return None  # Vaga não especifica localização

    #     # Mesma cidade E mesmo estado
    #     if cand_estado and vaga_estado and cand_estado == vaga_estado:
    #         if cand_cidade and vaga_cidade and cand_cidade == vaga_cidade:
    #             return 100.0
    #         return 80.0

    #     # Mesma cidade, estados diferentes
    #     if cand_cidade and vaga_cidade and cand_cidade == vaga_cidade:
    #         return 85.0

    #     # Nenhuma correspondência
    #     return 20.0

    @staticmethod
    def calcular_score_salario(candidato, vaga):
        """
        Salário: 100% dentro da faixa, penaliza se acima/abaixo
        """
        pretensao = candidato.pretensao_salarial
        minimo = vaga.salario_minimo
        maximo = vaga.salario_maximo

        if pretensao is None or (minimo is None and maximo is None):
            return None  # Não há dados suficientes

        # Ambos os limites definidos
        if minimo is not None and maximo is not None:
            if minimo <= pretensao <= maximo:
                return 100.0
            
            if pretensao < minimo:
                # Abaixo do mínimo: candidato é um roubo!
                return 95.0
            
            # Acima do máximo: penaliza progressivamente
            excesso = pretensao - maximo
            tolerancia = max(maximo * 0.2, 1.0)  # 20% de tolerância
            score = 100.0 - (excesso / tolerancia) * 100.0
            return max(0.0, min(100.0, round(score, 2)))

        # Apenas um limite definido
        teto = maximo if maximo is not None else minimo
        if teto is None:
            return None

        if pretensao <= teto:
            return 100.0

        excesso = pretensao - teto
        tolerancia = max(teto * 0.2, 1.0)
        score = 100.0 - (excesso / tolerancia) * 100.0
        return max(0.0, min(100.0, round(score, 2)))

    @staticmethod
    def calcular_score_modalidade(candidato, vaga):
        """
        Modalidade: remoto/home office, híbrido, presencial
        """
        cand_modal = (candidato.modalidade_trabalho or "").strip().lower()
        vaga_modal = (vaga.jornada_trabalho.value if vaga.jornada_trabalho else "").strip().lower()

        if not cand_modal or not vaga_modal:
            return None

        # Normalização
        mapa = {
            "home_office": "remoto",
            "remoto": "remoto",
            "hibrido": "hibrido",
            "híbrido": "hibrido",
            "presencial": "presencial",
        }

        cand_norm = mapa.get(cand_modal, cand_modal)
        vaga_norm = mapa.get(vaga_modal, vaga_modal)

        if cand_norm == vaga_norm:
            return 100.0

        if "hibrido" in [cand_norm, vaga_norm]:
            # Híbrido aceita tudo com 70% de compatibilidade
            return 70.0

        return 30.0

    @staticmethod
    def calcular_score_avaliacoes(candidato):
        """
        Avaliações: média entre nota_overall e fit_cultural_score
        """
        notas = []
        
        if candidato.nota_overall is not None:
            notas.append(float(candidato.nota_overall))
        
        if candidato.fit_cultural_score is not None:
            notas.append(float(candidato.fit_cultural_score))

        if not notas:
            return None  # Sem avaliações ainda

        media = sum(notas) / len(notas)
        return max(0.0, min(100.0, round(media, 2)))

    @staticmethod
    def calcular_score_escolaridade(candidato, vaga):
        """
        Escolaridade: candidato com nível ≥ vaga recebe 100%
        """
        if not hasattr(candidato, 'escolaridade') or not candidato.escolaridade or not vaga.nivel_escolaridade:
            return None

        # Ordem: Ensino Médio < Superior < Pós-Graduação < MBA
        ordem = {
            "ensino_medio": 1,
            "tecnico": 1.5,
            "superior_incompleto": 1.8,
            "superior_completo": 2,
            "pos_graduacao": 3,
            "mestrado": 4,
            "doutorado": 5,
            "ensino_superior_completo": 2, # aliases
            "ensino_superior": 2,
        }

        # Vaga uses Enum
        vaga_val = vaga.nivel_escolaridade.value.lower() if hasattr(vaga.nivel_escolaridade, 'value') else str(vaga.nivel_escolaridade).lower()
        vaga_nivel = ordem.get(vaga_val, 0)
        
        # Candidato uses JSON text array ["SUPERIOR_COMPLETO"]
        cand_niveis = []
        try:
            items = json.loads(candidato.escolaridade) if isinstance(candidato.escolaridade, str) else candidato.escolaridade
            if isinstance(items, list):
                for item in items:
                    val = str(item).lower().strip()
                    cand_niveis.append(ordem.get(val, 0))
        except:
            pass
            
        cand_nivel = max(cand_niveis) if cand_niveis else 0

        if cand_nivel >= vaga_nivel:
            return 100.0

        # Penalização por estar abaixo
        penalizacao = (vaga_nivel - cand_nivel) * 25  # 25% a menos por nível
        score = 100.0 - penalizacao
        return max(0.0, min(100.0, round(score, 2)))

    # ==================== SCORE FINAL ====================

    @staticmethod
    def calcular_match_final(candidato, vaga, pesos=None):
        """
        Calcula score final ponderado (dinâmico, não persiste).
        
        Pesos padrão (em %):
        - Experiência: 35%
        - Localização: 20%
        - Salário: 20%
        - Modalidade: 10%
        - Escolaridade: 10%
        - Avaliações: 5%
        
        PENALIZAÇÃO: Candidatos com dados críticos faltando recebem cap no score.
        - Sem experiência: máximo 40% (crítico)
        - Sem salário + sem experiência: máximo 30%
        - Faltam 3+ critérios: máximo 50%
        """
        if pesos is None:
            pesos = {
                "experiencia": 35.0,
                "localizacao": 20.0,
                "salario": 20.0,
                "modalidade": 10.0,
                "escolaridade": 10.0,
                "avaliacoes": 5.0,
            }

        criterios = {
            "experiencia": {
                "peso": pesos["experiencia"],
                "score": RanqueamentoService.calcular_score_experiencia(candidato, vaga)
            },
            # "localizacao": {
            #     "peso": pesos["localizacao"],
            #     "score": RanqueamentoService.calcular_score_localizacao(candidato, vaga)
            # },
            "salario": {
                "peso": pesos["salario"],
                "score": RanqueamentoService.calcular_score_salario(candidato, vaga)
            },
            "modalidade": {
                "peso": pesos["modalidade"],
                "score": RanqueamentoService.calcular_score_modalidade(candidato, vaga)
            },
            "escolaridade": {
                "peso": pesos["escolaridade"],
                "score": RanqueamentoService.calcular_score_escolaridade(candidato, vaga)
            },
            "avaliacoes": {
                "peso": pesos["avaliacoes"],
                "score": RanqueamentoService.calcular_score_avaliacoes(candidato)
            },
        }

        # Calcula ponderação apenas com critérios disponíveis
        peso_total = 0.0
        soma_ponderada = 0.0
        critrios_faltando = []

        for chave, item in criterios.items():
            if item["score"] is not None:
                peso_total += item["peso"]
                soma_ponderada += item["score"] * item["peso"]
            else:
                critrios_faltando.append(chave)

        if peso_total == 0:
            score_final = 0.0
        else:
            score_final = round(soma_ponderada / peso_total, 2)

        # ========== PENALIZAÇÃO POR DADOS FALTANTES ==========
        # Datos críticos: experiência e salário
        cap_score = 100.0
        
        if "experiencia" in critrios_faltando:
            # Sem experiência (crítico): máximo 40%
            cap_score = min(cap_score, 40.0)
        
        if "salario" in critrios_faltando:
            # Sem salário: reduz cap em 15%
            cap_score = min(cap_score, cap_score - 15.0)
        
        # Se faltam 3+ critérios: máximo 50%
        if len(critrios_faltando) >= 3:
            cap_score = min(cap_score, 50.0)
        
        # Se faltam 2 critérios (não experiência): máximo 60%
        if len(critrios_faltando) == 2 and "experiencia" not in critrios_faltando:
            cap_score = min(cap_score, 60.0)
        
        # Aplica cap
        score_final = min(score_final, cap_score)

        return score_final, criterios

    # ==================== FLUXO 1: CANDIDATO SE CANDIDATA ====================

    @staticmethod
    def candidato_se_candidata(candidato_id, vaga_id):
        """
        Fluxo 1: Candidato clica em "Candidatar-me".
        
        Retorna: (candidatura, score, error_message)
        """
        candidato = Candidato.query.get(candidato_id)
        if not candidato:
            return None, None, "Candidato não encontrado"

        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return None, None, "Vaga não encontrada"

        # Verifica se já existe candidatura
        ja_existe = CandidatoVaga.query.filter_by(
            candidato_id=candidato_id,
            vaga_id=vaga_id
        ).first()

        if ja_existe:
            return None, None, "Candidato já se candidatou para esta vaga"

        try:
            # Cria candidatura
            candidatura = CandidatoService.criar_candidatura_para_vaga(candidato, vaga)

            # Calcula score DESSA CANDIDATURA
            score_final, criterios = RanqueamentoService.calcular_match_final(candidato, vaga)

            # Persiste score na avaliação do candidato
            candidato.nota_overall = score_final
            db.session.commit()

            return candidatura, {
                "score_final": score_final,
                "criterios": criterios
            }, None

        except Exception as e:
            db.session.rollback()
            return None, None, f"Erro ao criar candidatura: {str(e)}"

    # ==================== FLUXO 2: GESTOR BUSCA CANDIDATOS ====================

    @staticmethod
    def buscar_candidatos_match(vaga_id, empresa_id, score_minimo=60.0, limite=15):
        """
        Fluxo 2: Gestor busca candidatos compatíveis com vaga.
        Calcula score dinâmico para TODOS os candidatos da empresa.
        
        Retorna: [
            {
                "candidato_id": 1,
                "nome": "João",
                "email": "joao@...",
                "anos_experiencia": 5,
                "score_match": 95.5,
                "criterios": {...},
                "ja_candidato": False
            },
            ...
        ]
        """
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return None, "Vaga não encontrada"

        try:
            # Busca TODOS candidatos da empresa (que ainda não se candidataram)
            ja_candidatos = db.session.query(CandidatoVaga.candidato_id).filter_by(
                vaga_id=vaga_id
            ).all()
            já_candidatos_ids = [c[0] for c in ja_candidatos]

            # Candidatos disponíveis (não vinculados a essa vaga)
            candidatos = Candidato.query.filter(
                Candidato.empresa_id == empresa_id,
                ~Candidato.id.in_(já_candidatos_ids)
            ).all()

            resultados = []

            for candidato in candidatos:
                # Calcula score dinâmico
                score_final, criterios = RanqueamentoService.calcular_match_final(candidato, vaga)

                # Filtra por score_minimo
                if score_final >= score_minimo:
                    resultados.append({
                        "candidato_id": candidato.id,
                        "nome": candidato.nome,
                        "email": candidato.email,
                        "telefone": candidato.telefone,
                        "anos_experiencia": candidato.anos_experiencia,
                        "cidade": candidato.cidade,
                        "estado": candidato.estado,
                        "pretensao_salarial": candidato.pretensao_salarial,
                        "score_match": score_final,
                        "criterios": {
                            chave: {
                                "peso": valor["peso"],
                                "score": valor["score"]
                            }
                            for chave, valor in criterios.items()
                        },
                        "ja_candidato": candidato.id in já_candidatos_ids
                    })

            # Ordena por score DESC
            resultados.sort(key=lambda x: x["score_match"], reverse=True)

            # Limita quantidade
            resultados = resultados[:limite]

            return resultados, None

        except Exception as e:
            return None, f"Erro ao buscar candidatos: {str(e)}"

    # ==================== VINCULAR MÚLTIPLOS CANDIDATOS ====================

    @staticmethod
    def vincular_candidatos_em_lote(vaga_id, candidato_ids):
        """
        Vincula múltiplos candidatos a uma vaga de uma vez.
        Usado pelo gestor que selecionou na busca de match.
        
        Retorna: (sucesso, quantidade_vinculada, erros)
        """
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return False, 0, "Vaga não encontrada"

        try:
            quantidade = 0
            erros = []

            for candidato_id in candidato_ids:
                candidato = Candidato.query.get(candidato_id)
                if not candidato:
                    erros.append(f"Candidato {candidato_id} não encontrado")
                    continue

                # Verifica se já está vinculado
                ja_existe = CandidatoVaga.query.filter_by(
                    candidato_id=candidato_id,
                    vaga_id=vaga_id
                ).first()

                if ja_existe:
                    erros.append(f"Candidato {candidato_id} já vinculado")
                    continue

                # Cria candidatura
                try:
                    candidatura = CandidatoService.criar_candidatura_para_vaga(candidato, vaga)
                    
                    # Calcula e persiste score
                    score_final, _ = RanqueamentoService.calcular_match_final(candidato, vaga)
                    candidato.nota_overall = score_final
                    
                    quantidade += 1
                except Exception as e:
                    erros.append(f"Erro ao vincular candidato {candidato_id}: {str(e)}")

            db.session.commit()
            return True, quantidade, erros if erros else None

        except Exception as e:
            db.session.rollback()
            return False, 0, f"Erro ao vincular em lote: {str(e)}"

    # ==================== LISTAR COM SCORES (CANDIDATOS JÁ VINCULADOS) ====================

    @staticmethod
    def listar_candidatos_vaga_com_score(vaga_id):
        """
        Lista candidatos já vinculados a uma vaga com seus scores.
        Útil para gestor ver candidatos que já se candidataram ou foram vinculados.
        
        Retorna lista com scores recalculados dinamicamente.
        """
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return None, "Vaga não encontrada"

        try:
            candidaturas = CandidatoVaga.query.filter_by(vaga_id=vaga_id).all()

            resultados = []

            for candidatura in candidaturas:
                candidato = candidatura.candidato

                # Recalcula score dinâmico (não persiste)
                score_final, criterios = RanqueamentoService.calcular_match_final(candidato, vaga)

                resultados.append({
                    "candidato_id": candidato.id,
                    "candidatura_id": candidatura.id,
                    "nome": candidato.nome,
                    "email": candidato.email,
                    "etapa_atual": candidatura.etapa_atual_nome,
                    "status": candidatura.status.value if candidatura.status else None,
                    "score_match": score_final,
                    "criterios": {
                        chave: {
                            "peso": valor["peso"],
                            "score": valor["score"]
                        }
                        for chave, valor in criterios.items()
                    }
                })

            # Ordena por score DESC
            resultados.sort(key=lambda x: x["score_match"], reverse=True)

            return resultados, None

        except Exception as e:
            return None, f"Erro ao listar candidatos: {str(e)}"
