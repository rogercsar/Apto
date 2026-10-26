"""
Service para Candidatos.
Centraliza toda a lógica de negócio relacionada a candidatos e candidaturas.
Isolada de routers e modelos, facilitando testes e manutenção.
"""
import json

from datetime import datetime
from sqlalchemy.exc import IntegrityError
from sqlalchemy import and_, or_, func

from src.models import db, Candidato, CandidatoVaga, EtapaProcesso, Vaga, HistoricoMovimentacao, FluxoEtapas, Tag
from src.models.candidato import StatusCandidatoEnum
from src.models.vaga import StatusVagaEnum


class CandidatoService:
    """
    Service para gerenciar candidatos, candidaturas e fluxo de etapas.
    Responsável por:
    - Validação de regras de negócio
    - Criação/atualização de candidatos e candidaturas
    - Movimentação de etapas com histórico
    - Sincronização de dados entre Candidato e CandidatoVaga
    """

    # ==================== HELPERS DE VALIDAÇÃO ====================

    @staticmethod
    def calcular_score_match(candidato, vaga):
        """Calcula percentual de match (0-100) no contexto da vaga."""
        if not candidato or not vaga:
            return 0.0
        try:
            from src.routes.ranqueamento import calcular_match_candidato
            score, _ = calcular_match_candidato(candidato, vaga)
            return max(0.0, min(100.0, round(float(score), 2)))
        except Exception:
            return 0.0

    @staticmethod
    def garantir_score_match_candidatura(candidatura):
        """Preenche score_match quando ausente, usando candidato+vaga da propria candidatura."""
        if not candidatura or candidatura.score_match is not None:
            return candidatura
        candidatura.score_match = CandidatoService.calcular_score_match(
            candidatura.candidato,
            candidatura.vaga,
        )
        return candidatura

    @staticmethod
    def obter_primeira_etapa_vaga(vaga_id):
        """Obtém a primeira etapa do fluxo de uma vaga.
        
        Se a vaga tem fluxo_etapas_id (usa template), busca de EtapaFluxoModelo.
        Senão, busca de EtapaProcesso (legacy per-vaga stages).
        """
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            raise ValueError(f"Vaga {vaga_id} não encontrada")
        
        # Se vaga tem fluxo vinculado, busca etapa do template
        if vaga.fluxo_etapas_id:
            fluxo = FluxoEtapas.query.filter_by(id=vaga.fluxo_etapas_id).first()
            if fluxo and fluxo.etapas:
                # Retorna a primeira etapa do template (ordem 1)
                return next((e for e in fluxo.etapas if e.ordem == 1), None)
        
        # Fallback: busca etapa legacy de EtapaProcesso
        primeira_etapa = EtapaProcesso.query.filter_by(
            vaga_id=vaga_id,
            ordem=1
        ).first()
        
        return primeira_etapa

    @staticmethod
    def normalizar_status_candidato(valor, padrao=None):
        """
        Converte valor string para StatusCandidatoEnum.
        Se valor é inválido, tenta mapear por nome ou valor, ou retorna padrão.
        """
        if isinstance(valor, StatusCandidatoEnum):
            return valor
        
        if isinstance(valor, str):
            clean = valor.strip().upper().replace(' ', '_')
            try:
                return StatusCandidatoEnum[clean]
            except KeyError:
                for item in StatusCandidatoEnum:
                    if item.value.upper() == clean:
                        return item
                if padrao is not None:
                    return padrao
                return None
        
        return padrao

    @staticmethod
    def resolver_etapa_destino(vaga_id, dados):
        """
        Resolve a etapa destino a partir de:
        1. etapa_destino_id (ID direto)
        2. etapa_destino (título)
        3. etapa_titulo (título alternativo)
        
        Busca em:
        - EtapaFluxoModelo (se vaga tem fluxo vinculado)
        - EtapaProcesso (legacy per-vaga)
        """
        if isinstance(dados, dict):
            etapa_id = dados.get('etapa_destino_id') or dados.get('etapa_id')
            etapa_titulo = dados.get('etapa_destino') or dados.get('etapa_titulo')
        else:
            etapa_id = getattr(dados, 'etapa_destino_id', None) or getattr(dados, 'etapa_id', None)
            etapa_titulo = getattr(dados, 'etapa_destino', None) or getattr(dados, 'etapa_titulo', None)

        vaga = Vaga.query.get(vaga_id)
        
        # Primeira tentativa: buscar em EtapaFluxoModelo se vaga tem fluxo
        if etapa_id and vaga and vaga.fluxo_etapas_id:
            from src.models.etapa_processo import EtapaFluxoModelo
            etapa = EtapaFluxoModelo.query.filter_by(
                id=etapa_id, 
                fluxo_id=vaga.fluxo_etapas_id
            ).first()
            if etapa:
                return etapa
        
        # Segunda tentativa: buscar por ID em EtapaProcesso (legacy)
        if etapa_id:
            etapa = EtapaProcesso.query.filter_by(id=etapa_id, vaga_id=vaga_id).first()
            if etapa:
                return etapa
        
        # Terceira tentativa: buscar por título em EtapaFluxoModelo
        if etapa_titulo and vaga and vaga.fluxo_etapas_id:
            from src.models.etapa_processo import EtapaFluxoModelo
            etapa = EtapaFluxoModelo.query.filter_by(
                titulo=etapa_titulo,
                fluxo_id=vaga.fluxo_etapas_id
            ).first()
            if etapa:
                return etapa
        
        # Quarta tentativa: buscar por título em EtapaProcesso (legacy)
        if etapa_titulo:
            etapa = EtapaProcesso.query.filter_by(titulo=etapa_titulo, vaga_id=vaga_id).first()
            if etapa:
                return etapa
        
        # Virtual stage: uma etapa não persistida (para status terminais)
        if etapa_titulo in ['CONTRATADO', 'REPROVADO', 'CANCELADO']:
            class VirtualEtapa:
                id = None
                titulo = etapa_titulo
                vaga_id = vaga_id
                ordem = 999
            return VirtualEtapa()
        
        raise ValueError(f"Etapa não encontrada para vaga {vaga_id}")

    @staticmethod
    def sincronizar_candidato_com_candidatura(candidato, candidatura):
        """
        Sincroniza campos de stage do Candidato com a CandidatoVaga principal.
        Usado para manter retrocompatibilidade com código legado.
        """
        if not candidatura:
            return
        
        candidato.etapa_atual_id = candidatura.etapa_atual_id
        candidato.etapa_atual = candidatura.etapa_atual_nome
        candidato.resultado_etapa = candidatura.resultado_etapa
        candidato.data_atualizacao = datetime.utcnow()

    @staticmethod
    def serializar_campos_json_candidato(dados):
        """Converte arrays de entrada para JSON string persistido no modelo."""
        dados_normalizados = dict(dados or {})
        for campo in ['escolaridade', 'experiencias', 'competencias', 'teste_comportamental']:
            if campo in dados_normalizados:
                valor = dados_normalizados[campo]
                if valor is None:
                    dados_normalizados[campo] = None
                elif isinstance(valor, str):
                    val_strip = valor.strip()
                    # Se parecer com um array JSON, deixa como está
                    if val_strip.startswith('[') and val_strip.endswith(']'):
                        dados_normalizados[campo] = val_strip
                    else:
                        # É uma string comum, converte em lista JSON
                        parts = []
                        if ',' in val_strip:
                            parts = [p.strip() for p in val_strip.split(',') if p.strip()]
                        elif ';' in val_strip:
                            parts = [p.strip() for p in val_strip.split(';') if p.strip()]
                        elif val_strip:
                            parts = [val_strip]
                        dados_normalizados[campo] = json.dumps(parts, ensure_ascii=False)
                else:
                    dados_normalizados[campo] = json.dumps(valor, ensure_ascii=False)
        return dados_normalizados

    # ==================== ENCERRAMENTO AUTOMÁTICO ====================

    @staticmethod
    def verificar_e_fechar_vaga_por_admissao(vaga_id):
        """
        Verifica se o número de candidatos contratados/admitidos
        atingiu o número de vagas disponíveis.
        Se atingiu, encerra a vaga automaticamente como CONCLUIDA.
        Retorna True se a vaga foi encerrada, False caso contrário.
        """
        if not vaga_id:
            return False

        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            return False

        # Não encerrar vagas que já estão finalizadas
        if vaga.status in (StatusVagaEnum.CONCLUIDA, StatusVagaEnum.CANCELADA):
            return False

        vagas_previstas = vaga.vagas_disponiveis or 1

        # Conta candidatos com status CONTRATADO ou ADMISSAO nessa vaga
        admissoes = CandidatoVaga.query.filter(
            CandidatoVaga.vaga_id == vaga_id,
            CandidatoVaga.status.in_([
                StatusCandidatoEnum.CONTRATADO,
                StatusCandidatoEnum.ADMISSAO,
            ])
        ).count()

        if admissoes >= vagas_previstas:
            from datetime import datetime as _dt
            vaga.status = StatusVagaEnum.CONCLUIDA
            vaga.data_fechamento = _dt.utcnow()
            if not vaga.justificativa_fechamento:
                vaga.justificativa_fechamento = (
                    f'Encerramento automático: {admissoes} de {vagas_previstas} '
                    f'vaga(s) preenchida(s).'
                )
            vaga.data_atualizacao = _dt.utcnow()
            print(
                f'[ATS] Vaga {vaga_id} encerrada automaticamente '
                f'({admissoes}/{vagas_previstas} admissões).'
            )
            return True

        return False

    @staticmethod
    def cancelar_outras_candidaturas(candidato_id, candidatura_id_preservada):
        """
        Cancela todas as candidaturas de um candidato, exceto a preservada.
        Usado quando o candidato é admitido/contratado em uma vaga específica.
        """
        if not candidato_id:
            return
            
        outras_candidaturas = CandidatoVaga.query.filter(
            CandidatoVaga.candidato_id == candidato_id,
            CandidatoVaga.id != candidatura_id_preservada,
            CandidatoVaga.status.notin_([
                StatusCandidatoEnum.CANCELADO,
                StatusCandidatoEnum.REPROVADO,
                StatusCandidatoEnum.CONTRATADO
            ])
        ).all()
        
        for cand in outras_candidaturas:
            vaga_nome = cand.vaga.titulo if cand.vaga else "Outra vaga"
            print(f"[ATS] Cancelando candidatura do candidato {candidato_id} na vaga {vaga_nome} (Admitido em outra)")
            cand.status = StatusCandidatoEnum.CANCELADO
            cand.resultado_etapa = "Cancelado: Admitido em outra vaga"
            cand.ultima_movimentacao_em = datetime.utcnow()
            
            # Registra no histórico do cancelamento
            historico = HistoricoMovimentacao(
                candidato_id=candidato_id,
                candidato_vaga_id=cand.id,
                vaga_id=cand.vaga_id,
                etapa_origem=cand.etapa_atual_nome,
                etapa_destino="CANCELADO",
                resultado="Cancelado: Admitido em outra vaga",
                responsavel_id=None, # Sistema
                data_criacao=datetime.utcnow(),
            )
            db.session.add(historico)

    @staticmethod
    def criar_candidatura_para_vaga(candidato, vaga, status_inicial=None, usuario_id=None):
        """
        Cria uma nova candidatura de um candidato a uma vaga.
        Inicia com a primeira etapa do fluxo, quando existir.
        """
        # Verifica se já existe candidatura
        candidatura_existente = CandidatoVaga.query.filter_by(
            candidato_id=candidato.id,
            vaga_id=vaga.id
        ).first()
        
        if candidatura_existente:
            raise ValueError(
                f"Candidato já possui candidatura ativa para vaga {vaga.id}"
            )
        
        # Obtém primeira etapa (opcional)
        primeira_etapa = CandidatoService.obter_primeira_etapa_vaga(vaga.id)

        etapa_atual_id = primeira_etapa.id if primeira_etapa else None
        etapa_atual_nome = primeira_etapa.titulo if primeira_etapa else 'Sem etapa definida'
        
        # Cria candidatura
        candidatura = CandidatoVaga(
            candidato_id=candidato.id,
            vaga_id=vaga.id,
            status=status_inicial or StatusCandidatoEnum.INSCRITO,
            etapa_atual_id=etapa_atual_id,
            etapa_atual_nome=etapa_atual_nome,
            score_match=CandidatoService.calcular_score_match(candidato, vaga),
            data_inscricao=datetime.utcnow(),
        )
        
        db.session.add(candidatura)
        db.session.flush()

        # Registra movimentação inicial
        from src.models.candidato import HistoricoMovimentacao
        historico = HistoricoMovimentacao(
            candidato_id=candidato.id,
            candidato_vaga_id=candidatura.id,
            vaga_id=vaga.id,
            etapa_origem=None,
            etapa_destino=candidatura.etapa_atual_nome,
            etapa_destino_id=candidatura.etapa_atual_id,
            resultado="INSCRITO",
            observacao="Candidatura iniciada.",
            responsavel_id=usuario_id,
            data_criacao=datetime.utcnow()
        )
        db.session.add(historico)

        
        return candidatura

    # ==================== LISTAR ====================

    @staticmethod
    def listar_candidatos(filtros=None, empresa_id=None):
        """
        Lista candidatos com filtros opcionais.
        Filtros suportados: vaga_id, status, nome, email, cpf, telefone, estado_civil, data_nascimento
        """
        if filtros is None:
            filtros = {}
        
        query = Candidato.query
        
        # Filtro por empresa (obrigatório para multi-tenancy)
        if empresa_id:
            try:
                from flask import has_request_context, g
                if has_request_context():
                    g.empresa_contexto_id = empresa_id
            except:
                pass
            from src.services.access_control_service import access_control_service
            empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
            
            candidatura_empresa_exists = db.session.query(CandidatoVaga.id).join(
                Vaga, CandidatoVaga.vaga_id == Vaga.id
            ).filter(
                CandidatoVaga.candidato_id == Candidato.id,
                Vaga.empresa_id.in_(empresa_ids)
            ).exists()
            
            query = query.filter(or_(Candidato.empresa_id.in_(empresa_ids), candidatura_empresa_exists))
        
        # Filtro por vaga
        vaga_id = filtros.get('vaga_id')
        if vaga_id:
            try:
                from flask import has_request_context, g
                if has_request_context():
                    g.vaga_contexto_id = vaga_id
            except:
                pass
            query = query.join(CandidatoVaga).filter(
                CandidatoVaga.vaga_id == vaga_id
            )
        
        # Filtro Avançado por Tags (Keywords da Tag)
        tag_ids = filtros.get('tag_ids')
        if tag_ids:
            # tag_ids pode vir como lista ou string separada por vírgula
            if isinstance(tag_ids, str):
                tag_ids = [int(id.strip()) for id in tag_ids.split(',') if id.strip().isdigit()]
            
            if tag_ids:
                from sqlalchemy import text, case
                from src.services.access_control_service import access_control_service
                
                # Converte os IDs de tag para uma string segura separada por vírgula
                ids_str = ",".join(str(tid) for tid in tag_ids)
                
                empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id) if empresa_id else []
                ids_emp_str = ",".join(str(eid) for eid in empresa_ids) if empresa_ids else "NULL"
                
                # Executa a query com JOIN LATERAL no Postgres para contar as palavras encontradas
                sql_tags = text(f"""
                    SELECT
                        c.id AS candidato_id,
                        COUNT(*) AS palavras_encontradas
                    FROM candidatos c
                    JOIN tags t ON t.id IN ({ids_str})
                    JOIN LATERAL unnest(string_to_array(lower(t.descricao), ',')) p(palavra)
                        ON lower(c.experiencias) LIKE '%' || trim(p.palavra) || '%'
                    WHERE c.empresa_id IN ({ids_emp_str})
                    GROUP BY c.id
                """)
                
                result = db.session.execute(sql_tags).fetchall()
                
                # Mapeamento de candidato_id -> contagem de palavras encontradas
                candidatos_tags_dict = {row.candidato_id: row.palavras_encontradas for row in result}
                matched_ids = list(candidatos_tags_dict.keys())
                
                if matched_ids:
                    query = query.filter(Candidato.id.in_(matched_ids))
                    
                    # Cria a ordenação decrescente baseada no número de palavras encontradas
                    order_case = case(
                        {cid: count for cid, count in candidatos_tags_dict.items()},
                        value=Candidato.id,
                        else_=0
                    )
                    query = query.order_by(order_case.desc())
                else:
                    # Se nenhuma tag/palavra coincidiu, a consulta deve retornar vazia
                    query = query.filter(Candidato.id == -1)

        # Filtro Genérico por Palavras-chave (sem depender de tags)
        keywords_generic = filtros.get('keywords')
        if keywords_generic and keywords_generic.strip():
            kws = [k.strip() for k in keywords_generic.split(',') if k.strip()]
            generic_filters = []
            for kw in kws:
                pattern = f"%{kw}%"
                generic_filters.append(Candidato.experiencias.ilike(pattern))
                generic_filters.append(Candidato.escolaridade.ilike(pattern))
                generic_filters.append(Candidato.observacoes.ilike(pattern))
                generic_filters.append(Candidato.respostas_roteiro.ilike(pattern))
                generic_filters.append(Candidato.nome.ilike(pattern))
            
            if generic_filters:
                query = query.filter(or_(*generic_filters))
        
        # Filtro por status / etapa do fluxo
        status = filtros.get('status')
        if status and str(status).strip().lower() != 'all':
            if str(status).strip().upper() == 'BANCO_TALENTOS':
                status_enum = CandidatoService.normalizar_status_candidato('BANCO_TALENTOS')
                banco_conds = [Candidato.banco_talentos.is_(True)]
                if status_enum:
                    banco_conds.append(Candidato.status == status_enum)
                query = query.filter(or_(*banco_conds))
            else:
                status_str = str(status).strip()
                status_upper = status_str.upper()
                status_enum = CandidatoService.normalizar_status_candidato(status_str)
                
                # Mapeamento de termos de etapas para cobrir títulos de etapas customizadas
                stage_keywords = {
                    'INSCRITO': ['inscrit', 'inscriç', 'inscric', 'novo'],
                    'TRIAGEM': ['triagem'],
                    'ENTREVISTA_RH': ['entrevista_rh', 'entrevista rh', 'entrevista com rh', 'rh'],
                    'ENTREVISTA_GESTOR': ['entrevista_gestor', 'entrevista gestor', 'entrevista com gestor', 'gestor'],
                    'TESTE_TECNICO': ['teste_tecnico', 'teste técnico', 'teste tecnico', 'prova técnica', 'prova tecnica', 'teste'],
                    'DINAMICA_GRUPO': ['dinamica', 'dinâmica', 'grupo'],
                    'ENTREVISTA_FINAL': ['entrevista_final', 'entrevista final', 'board', 'diretoria'],
                    'PROPOSTA': ['proposta', 'oferta'],
                    'APROVADO': ['aprovad'],
                    'REPROVADO': ['reprovad', 'desqualificad'],
                    'DESISTENTE': ['desistent', 'desistiu'],
                    'CONTRATADO': ['contratad'],
                    'ADMISSAO': ['admiss', 'admissão', 'admissao'],
                    'EM_ANALISE': ['analise', 'análise'],
                }
                kws = stage_keywords.get(status_upper, [status_str])

                # Condições na tabela CandidatoVaga (candidaturas / fluxo)
                conds_candidatura = []
                if status_enum:
                    conds_candidatura.append(CandidatoVaga.status == status_enum)
                for kw in kws:
                    conds_candidatura.append(CandidatoVaga.etapa_atual_nome.ilike(f"%{kw}%"))

                if vaga_id:
                    query = query.filter(or_(*conds_candidatura))
                else:
                    # Condições na tabela Candidato direta
                    conds_candidato_direto = []
                    if status_enum:
                        conds_candidato_direto.append(Candidato.status == status_enum)
                    for kw in kws:
                        conds_candidato_direto.append(Candidato.etapa_atual.ilike(f"%{kw}%"))

                    if empresa_id and 'empresa_ids' in locals() and empresa_ids:
                        candidatura_status_exists = db.session.query(CandidatoVaga.id).join(
                            Vaga, CandidatoVaga.vaga_id == Vaga.id
                        ).filter(
                            CandidatoVaga.candidato_id == Candidato.id,
                            or_(*conds_candidatura),
                            Vaga.empresa_id.in_(empresa_ids)
                        ).exists()
                    else:
                        candidatura_status_exists = db.session.query(CandidatoVaga.id).filter(
                            CandidatoVaga.candidato_id == Candidato.id,
                            or_(*conds_candidatura)
                        ).exists()
                    query = query.filter(or_(*conds_candidato_direto, candidatura_status_exists))
        
        # Filtro por nome (case-insensitive)
        nome = filtros.get('nome')
        if nome and nome.strip():
            query = query.filter(Candidato.nome.ilike(f"%{nome.strip()}%"))
        
        # Filtro por email (case-insensitive)
        email = filtros.get('email')
        if email and email.strip():
            query = query.filter(Candidato.email.ilike(f"%{email.strip()}%"))
        
        # Filtro por CPF
        cpf = filtros.get('cpf')
        if cpf and cpf.strip():
            query = query.filter(Candidato.cpf.ilike(f"%{cpf.strip()}%"))
        
        # Filtro por telefone
        telefone = filtros.get('telefone')
        if telefone and telefone.strip():
            query = query.filter(Candidato.telefone.ilike(f"%{telefone.strip()}%"))
        
        # Filtro por estado civil
        estado_civil = filtros.get('estado_civil')
        if estado_civil and estado_civil.strip():
            query = query.filter(Candidato.estado_civil == estado_civil.strip())
        
        # Filtro por data de nascimento (busca exata ou por período)
        data_nascimento = filtros.get('data_nascimento')
        if data_nascimento and data_nascimento.strip():
            query = query.filter(Candidato.data_nascimento == data_nascimento.strip())
        
        # Filtro por estado (UF) - busca exata pela sigla do estado
        estado = filtros.get('estado')
        if estado and str(estado).strip() and str(estado).strip().upper() != 'ALL':
            estado_limpo = str(estado).strip().upper()
            query = query.filter(func.upper(func.trim(Candidato.estado)) == estado_limpo)

        # Filtro por cidade (insensível a maiúsculas/minúsculas e acentos)
        cidade = filtros.get('cidade')
        if cidade and str(cidade).strip():
            cidade_term = f"%{str(cidade).strip()}%"
            try:
                query = query.filter(func.unaccent(Candidato.cidade).ilike(func.unaccent(cidade_term)))
            except Exception:
                query = query.filter(Candidato.cidade.ilike(cidade_term))

        # Filtro por região / localização / endereço (insensível a acentos e maiúsculas/minúsculas)
        regiao = filtros.get('regiao')
        if regiao and str(regiao).strip():
            termo_regiao = f"%{str(regiao).strip()}%"
            try:
                query = query.filter(or_(
                    func.unaccent(Candidato.cidade).ilike(func.unaccent(termo_regiao)),
                    func.unaccent(Candidato.estado).ilike(func.unaccent(termo_regiao)),
                    func.unaccent(Candidato.endereco).ilike(func.unaccent(termo_regiao))
                ))
            except Exception:
                query = query.filter(or_(
                    Candidato.cidade.ilike(termo_regiao),
                    Candidato.estado.ilike(termo_regiao),
                    Candidato.endereco.ilike(termo_regiao)
                ))
        
        # Aplicar DISTINCT para evitar duplicatas quando há joins
        if not tag_ids:
            query = query.distinct()
        
        # Ordenação
        query = query.order_by(Candidato.data_inscricao.desc())

        # Paginação opcional
        page_raw = filtros.get('page') if isinstance(filtros, dict) else None
        per_page_raw = filtros.get('per_page') if isinstance(filtros, dict) else None
        try:
            page = int(page_raw) if page_raw is not None and str(page_raw).strip() != '' else None
        except (TypeError, ValueError):
            page = None
        try:
            per_page = int(per_page_raw) if per_page_raw is not None and str(per_page_raw).strip() != '' else None
        except (TypeError, ValueError):
            per_page = None

        if page and per_page:
            # calcula total antes de aplicar limit/offset
            total = query.count()
            offset = (max(1, page) - 1) * max(1, per_page)
            items = query.offset(offset).limit(max(1, per_page)).all()
            return {
                'candidatos': items,
                'total': total,
                'page': page,
                'per_page': per_page,
            }

        return query.all()

    @staticmethod
    def obter_candidato(candidato_id, empresa_id=None):
        """Obtém um candidato pelo ID."""
        if empresa_id:
            try:
                from flask import has_request_context, g
                if has_request_context():
                    g.empresa_contexto_id = empresa_id
            except:
                pass
        query = Candidato.query.filter_by(id=candidato_id)
        
        if empresa_id:
            from src.services.access_control_service import access_control_service
            empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
            
            candidatura_empresa_exists = db.session.query(CandidatoVaga.id).join(
                Vaga, CandidatoVaga.vaga_id == Vaga.id
            ).filter(
                CandidatoVaga.candidato_id == Candidato.id,
                Vaga.empresa_id.in_(empresa_ids)
            ).exists()
            
            query = query.filter(or_(Candidato.empresa_id.in_(empresa_ids), candidatura_empresa_exists))
        
        candidato = query.first()
        if not candidato:
            raise ValueError(f"Candidato {candidato_id} não encontrado")
        
        return candidato

    @staticmethod
    def obter_candidatura(candidato_id, candidatura_id=None, vaga_id=None):
        """
        Obtém uma candidadura específica.
        Pode ser by candidatura_id ou by vaga_id.
        """
        query = CandidatoVaga.query.filter_by(candidato_id=candidato_id)
        
        if candidatura_id:
            query = query.filter_by(id=candidatura_id)
        elif vaga_id:
            query = query.filter_by(vaga_id=vaga_id)
        else:
            query = query.order_by(CandidatoVaga.data_inscricao.desc())
        
        candidatura = query.first()
        if not candidatura:
            raise ValueError("Candidatura não encontrada")
        
        return candidatura

    # ==================== CRIAR ====================

    @staticmethod
    def criar_candidato(dados, empresa_id, usuario_id=None):
        """
        Cria um novo candidato.
        Se candidato já existe (por email), reutiliza e cria candidatura para nova vaga.
        
        Dados esperados:
        - nome, email, telefone, data_nascimento, cpf (obrigatórios)
        - vaga_id (obrigatório)
        - outros campos opcionais
        """
        dados = CandidatoService.serializar_campos_json_candidato(dados)

        email = dados.get('email', '').strip().lower()
        if not email:
            raise ValueError("Email é obrigatório")
        
        vaga_id = dados.get('vaga_id')
        
        # Tenta reutilizar candidato existente
        candidato = Candidato.query.filter_by(email=email, empresa_id=empresa_id).first()
        
        if candidato:
            # Atualiza campos opcionais do candidato existente
            for campo in [
                'estado_civil', 'nacionalidade', 'endereco', 'numero', 'cidade', 'estado',
                'cep', 'linkedin', 'portfolio', 'github', 'curriculo_url',
                'foto_url', 'anos_experiencia', 'pretensao_salarial',
                'disponibilidade_inicio', 'modalidade_trabalho', 'tipo_contratacao',
                'disponibilidade_viagem', 'origem_candidato', 'consentimento_lgpd',
                'banco_talentos', 'respostas_roteiro', 'documentos_pessoais',
                'escolaridade', 'experiencias', 'competencias'
            ]:
                if campo in dados:
                    setattr(candidato, campo, dados[campo])

            if vaga_id:
                # Verifica se vaga existe
                vaga = Vaga.query.get(vaga_id)
                if not vaga:
                    raise ValueError(f"Vaga {vaga_id} não encontrada")
                # Candidato já existe: cria candidatura para nova vaga
                candidatura = CandidatoService.criar_candidatura_para_vaga(candidato, vaga, usuario_id=usuario_id)
                CandidatoService.sincronizar_candidato_com_candidatura(candidato, candidatura)
            
            db.session.commit()
            return candidato
        
        # Novo candidato: cria o registro
        candidato = Candidato(
            nome=dados.get('nome', ''),
            email=email,
            telefone=dados.get('telefone', ''),
            data_nascimento=dados.get('data_nascimento'),
            cpf=dados.get('cpf', ''),
            empresa_id=empresa_id,
            status=StatusCandidatoEnum.INSCRITO,
        )
        
        # Copia outros campos
        for campo in [
            'estado_civil', 'nacionalidade', 'endereco', 'numero', 'cidade', 'estado',
            'cep', 'linkedin', 'portfolio', 'github', 'curriculo_url',
            'foto_url', 'anos_experiencia', 'pretensao_salarial',
            'disponibilidade_inicio', 'modalidade_trabalho', 'tipo_contratacao',
            'disponibilidade_viagem', 'origem_candidato', 'consentimento_lgpd',
            'banco_talentos', 'respostas_roteiro', 'documentos_pessoais',
            'escolaridade', 'experiencias', 'competencias'
        ]:
            if campo in dados:
                setattr(candidato, campo, dados[campo])
        
        db.session.add(candidato)
        db.session.flush()
        
        if vaga_id:
            # Verifica se vaga existe
            vaga = Vaga.query.get(vaga_id)
            if not vaga:
                raise ValueError(f"Vaga {vaga_id} não encontrada")
            # Marca vaga atual para retrocompat
            candidato.vaga_id = vaga_id
            # Cria candidatura
            candidatura = CandidatoService.criar_candidatura_para_vaga(candidato, vaga, usuario_id=usuario_id)
            CandidatoService.sincronizar_candidato_com_candidatura(candidato, candidatura)
        else:
            # Sem vaga: adiciona ao banco de talentos
            candidato.banco_talentos = True
        
        db.session.commit()
        return candidato

    # ==================== ATUALIZAR ====================

    @staticmethod
    def atualizar_candidato(candidato_id, dados, empresa_id):
        """
        Atualiza dados de um candidato.
        Campos de stage (etapa_atual, resultado_etapa) são ignorados
        pois devem ser atualizados via mover_etapa.
        """
        dados = CandidatoService.serializar_campos_json_candidato(dados)
        candidato = CandidatoService.obter_candidato(candidato_id, empresa_id)
        
        # Campos que NÃO podem ser alterados aqui
        campos_bloqueados = {
            'etapa_atual', 'etapa_atual_id', 'resultado_etapa',
            'id', 'empresa_id', 'data_inscricao'
        }
        
        # Atualiza campos permitidos
        for campo, valor in dados.items():
            if campo not in campos_bloqueados and hasattr(candidato, campo):
                setattr(candidato, campo, valor)
        
        # Se vaga foi alterada, cria nova candidatura se necessário
        if 'vaga_id' in dados and dados['vaga_id'] != candidato.vaga_id:
            nova_vaga_id = dados['vaga_id']
            vaga = Vaga.query.get(nova_vaga_id)
            if not vaga:
                raise ValueError(f"Vaga {nova_vaga_id} não encontrada")
            
            # Verifica se já tem candidatura nessa vaga
            ja_existe = CandidatoVaga.query.filter_by(
                candidato_id=candidato.id,
                vaga_id=nova_vaga_id
            ).first()
            
            if not ja_existe:
                candidatura = CandidatoService.criar_candidatura_para_vaga(
                    candidato, vaga
                )
                CandidatoService.sincronizar_candidato_com_candidatura(
                    candidato, candidatura
                )
            
            candidato.vaga_id = nova_vaga_id
        
        # Recalcula score_match de todas as candidaturas ativas do candidato
        try:
            for cand_vaga in candidato.candidaturas:
                cand_vaga.score_match = CandidatoService.calcular_score_match(candidato, cand_vaga.vaga)
        except Exception as e:
            print(f"[CANDIDATO_SERVICE] Erro ao recalcular scores de match: {str(e)}")
        
        candidato.data_atualizacao = datetime.utcnow()
        db.session.commit()
        return candidato

    @staticmethod
    def atualizar_informacoes_complementares(candidatura_id, dados, usuario_id=None):
        """
        Atualiza as informações complementares (parecer) de uma candidatura.
        """
        candidatura = CandidatoVaga.query.get(candidatura_id)
        if not candidatura:
            raise ValueError(f"Candidatura {candidatura_id} não encontrada")
        
        if 'anotacoes_entrevista' in dados:
            candidatura.anotacoes_entrevista = dados['anotacoes_entrevista']
        if 'sintese_entrevista' in dados:
            candidatura.sintese_entrevista = dados['sintese_entrevista']
        if 'aderencia_perfil' in dados:
            candidatura.aderencia_perfil = dados['aderencia_perfil']
        if 'informacoes_complementares' in dados:
            candidatura.informacoes_complementares = dados['informacoes_complementares']
        if 'conclusao' in dados:
            candidatura.conclusao = dados['conclusao']
            
        candidatura.data_atualizacao = datetime.utcnow()
        db.session.commit()
        return candidatura

    @staticmethod
    def atualizar_status_candidato(candidato_id, dados, empresa_id, usuario_id):
        """
        Atualiza status de um candidato.
        Se for uma movimentação de etapa, registra no histórico.
        """
        candidato = CandidatoService.obter_candidato(candidato_id, empresa_id)
        
        novo_status = dados.get('status')
        etapa_destino = dados.get('etapa_destino')
        resultado = dados.get('resultado')
        vaga_id = dados.get('vaga_id') or candidato.vaga_id
        
        if not vaga_id:
            raise ValueError("Vaga não identificada para atualizar status")
        
        # Obtém ou cria candidatura
        candidatura = CandidatoVaga.query.filter_by(
            candidato_id=candidato.id,
            vaga_id=vaga_id
        ).first()
        
        if not candidatura:
            raise ValueError(
                f"Candidato não possui candidatura ativa para vaga {vaga_id}"
            )
        
        # Atualiza status na candidatura
        if novo_status:
            candidatura.status = CandidatoService.normalizar_status_candidato(
                novo_status
            )
        
        # Atualiza resultado
        if resultado:
            candidatura.resultado_etapa = resultado
        
        # Atualiza etapa e registra movimento
        if etapa_destino:
            etapa_obj = CandidatoService.resolver_etapa_destino(vaga_id, dados)
            etapa_origem = candidatura.etapa_atual_nome
            
            candidatura.etapa_atual_id = etapa_obj.id if hasattr(etapa_obj, 'id') and etapa_obj.id else None
            candidatura.etapa_atual_nome = etapa_obj.titulo
            candidatura.ultima_movimentacao_em = datetime.utcnow()
            
            # Registra no histórico
            historico = HistoricoMovimentacao(
                candidato_id=candidato.id,
                candidato_vaga_id=candidatura.id,
                vaga_id=vaga_id,
                etapa_origem=etapa_origem,
                etapa_destino=etapa_obj.titulo,
                resultado=resultado,
                responsavel_id=usuario_id,
                data_criacao=datetime.utcnow(),
            )
            db.session.add(historico)
        
        # Sincroniza de volta ao candidato para retrocompat
        CandidatoService.garantir_score_match_candidatura(candidatura)
        CandidatoService.sincronizar_candidato_com_candidatura(candidato, candidatura)
        candidato.data_atualizacao = datetime.utcnow()
        
        db.session.commit()

        # Verifica encerramento automático após commit
        if CandidatoService.verificar_e_fechar_vaga_por_admissao(vaga_id):
            db.session.commit()

        return candidato

    # ==================== MOVIMENTAÇÃO DE ETAPAS ====================

    @staticmethod
    def mover_candidato_etapa(candidato_id, dados, empresa_id, usuario_id):
        """
        Move um candidato para uma nova etapa.
        Registra movimento no histórico com responsável.
        """
        candidato = CandidatoService.obter_candidato(candidato_id, empresa_id)
        
        vaga_id = dados.get('vaga_id') or candidato.vaga_id
        etapa_destino = dados.get('etapa_destino')
        resultado = dados.get('resultado')
        
        if not vaga_id:
            raise ValueError("Vaga não identificada")
        
        if not etapa_destino:
            raise ValueError("Etapa destino é obrigatória")
        
        # Obtém candidatura
        candidatura = CandidatoVaga.query.filter_by(
            candidato_id=candidato.id,
            vaga_id=vaga_id
        ).first()
        
        if not candidatura:
            raise ValueError("Candidato não possui candidatura para essa vaga")
        
        # Resolve etapa destino
        etapa_obj = CandidatoService.resolver_etapa_destino(vaga_id, dados)
        # Salva estado anterior para o histórico
        etapa_origem_id_hist = candidatura.etapa_atual_id
        etapa_origem_nome_hist = candidatura.etapa_atual_nome
        sub_etapa_origem_id_hist = candidatura.sub_etapa_atual_id
        sub_etapa_origem_nome_hist = candidatura.sub_etapa_atual_nome
        
        # Atualiza candidatura
        candidatura.etapa_atual_id = etapa_obj.id if hasattr(etapa_obj, 'id') and etapa_obj.id else None
        candidatura.etapa_atual_nome = etapa_obj.titulo
        candidatura.sub_etapa_atual_id = dados.get('sub_etapa_id')
        candidatura.sub_etapa_atual_nome = dados.get('sub_etapa_nome')
        candidatura.resultado_etapa = resultado
        candidatura.ultima_movimentacao_em = datetime.utcnow()
        # Define o status (preserva o atual se não for enviado)
        novo_status = dados.get('status', candidatura.status)
        candidatura.status = CandidatoService.normalizar_status_candidato(novo_status)
        
        # Auto-atualiza status baseado no nome da etapa se a etapa é conclusiva
        if etapa_obj and etapa_obj.titulo:
            titulo_upper = etapa_obj.titulo.upper()
            if titulo_upper in ['ADMISSÃO', 'ADMISSAO', 'CONTRATADO', 'CONTRATAÇÃO']:
                candidatura.status = CandidatoService.normalizar_status_candidato('ADMISSAO')
            elif titulo_upper in ['REPROVADO', 'DESQUALIFICADO']:
                candidatura.status = CandidatoService.normalizar_status_candidato('REPROVADO')
        
        # Registra no histórico
        historico = HistoricoMovimentacao(
            candidato_id=candidato.id,
            candidato_vaga_id=candidatura.id,
            vaga_id=vaga_id,
            etapa_origem_id=etapa_origem_id_hist,
            etapa_origem=etapa_origem_nome_hist,
            sub_etapa_origem_id=sub_etapa_origem_id_hist,
            sub_etapa_origem_nome=sub_etapa_origem_nome_hist,
            etapa_destino_id=etapa_obj.id if hasattr(etapa_obj, 'id') and etapa_obj.id else None,
            etapa_destino=etapa_obj.titulo,
            sub_etapa_destino_id=dados.get('sub_etapa_id'),
            sub_etapa_destino_nome=dados.get('sub_etapa_nome'),
            resultado=resultado,
            observacao=dados.get('observacao'),
            responsavel_id=usuario_id,
            data_criacao=datetime.utcnow(),
        )
        db.session.add(historico)
        
        # Sincroniza com candidato
        CandidatoService.garantir_score_match_candidatura(candidatura)
        CandidatoService.sincronizar_candidato_com_candidatura(candidato, candidatura)
        candidato.data_atualizacao = datetime.utcnow()
        
        db.session.commit()

        # Verifica encerramento automático após commit
        if CandidatoService.verificar_e_fechar_vaga_por_admissao(vaga_id):
            db.session.commit()

        return candidato

    @staticmethod
    def mover_candidatura_etapa(candidato_vaga_id, dados, usuario_id):
        """
        Move uma candidatura específica para nova etapa.
        Usado para drag-drop no Kanban (opera direto na CandidatoVaga).
        """
        candidatura = CandidatoVaga.query.get(candidato_vaga_id)
        if not candidatura:
            raise ValueError(f"Candidatura {candidato_vaga_id} não encontrada")
        
        vaga_id = candidatura.vaga_id
        etapa_destino = dados.get('etapa_destino') or dados.get('etapa_titulo')
        resultado = dados.get('resultado')
        
        if not etapa_destino:
            raise ValueError("Etapa destino é obrigatória")
        
        # Resolve etapa destino
        etapa_obj = CandidatoService.resolver_etapa_destino(vaga_id, dados)
        # Salva estado anterior para o histórico
        etapa_origem_id_hist = candidatura.etapa_atual_id
        etapa_origem_nome_hist = candidatura.etapa_atual_nome
        sub_etapa_origem_id_hist = candidatura.sub_etapa_atual_id
        sub_etapa_origem_nome_hist = candidatura.sub_etapa_atual_nome
        
        # Atualiza candidatura
        candidatura.etapa_atual_id = etapa_obj.id if hasattr(etapa_obj, 'id') and etapa_obj.id else None
        candidatura.etapa_atual_nome = etapa_obj.titulo
        candidatura.sub_etapa_atual_id = dados.get('sub_etapa_id')
        candidatura.sub_etapa_atual_nome = dados.get('sub_etapa_nome')
        candidatura.resultado_etapa = resultado
        candidatura.ultima_movimentacao_em = datetime.utcnow()
        
        # Define o status (preserva o atual se não for enviado)
        novo_status = dados.get('status', candidatura.status)
        candidatura.status = CandidatoService.normalizar_status_candidato(novo_status)
        
        # Auto-atualiza status baseado no nome da etapa se a etapa é conclusiva
        if etapa_obj and hasattr(etapa_obj, 'titulo') and etapa_obj.titulo:
            titulo_upper = etapa_obj.titulo.upper()
            if titulo_upper in ['ADMISSÃO', 'ADMISSAO', 'CONTRATADO', 'CONTRATAÇÃO']:
                candidatura.status = CandidatoService.normalizar_status_candidato('ADMISSAO')
            elif titulo_upper in ['REPROVADO', 'DESQUALIFICADO']:
                candidatura.status = CandidatoService.normalizar_status_candidato('REPROVADO')

        
        # Registra no histórico
        historico = HistoricoMovimentacao(
            candidato_id=candidatura.candidato_id,
            candidato_vaga_id=candidatura.id,
            vaga_id=vaga_id,
            etapa_origem_id=etapa_origem_id_hist,
            etapa_origem=etapa_origem_nome_hist,
            sub_etapa_origem_id=sub_etapa_origem_id_hist,
            sub_etapa_origem_nome=sub_etapa_origem_nome_hist,
            etapa_destino_id=etapa_obj.id if hasattr(etapa_obj, 'id') and etapa_obj.id else None,
            etapa_destino=etapa_obj.titulo,
            sub_etapa_destino_id=dados.get('sub_etapa_id'),
            sub_etapa_destino_nome=dados.get('sub_etapa_nome'),
            resultado=resultado,
            observacao=dados.get('observacao'),
            responsavel_id=usuario_id,
            data_criacao=datetime.utcnow(),
        )
        db.session.add(historico)
        
        # Sincroniza com candidato
        candidato = candidatura.candidato
        CandidatoService.garantir_score_match_candidatura(candidatura)
        CandidatoService.sincronizar_candidato_com_candidatura(candidato, candidatura)
        candidato.data_atualizacao = datetime.utcnow()
        
        db.session.commit()

        # Verifica encerramento automático após commit
        if CandidatoService.verificar_e_fechar_vaga_por_admissao(vaga_id):
            db.session.commit()

        return candidatura

    # ==================== PROCESSOS JURÍDICOS ====================

    @staticmethod
    def listar_processos_juridicos(candidato_id, empresa_id):
        """Lista os processos jurídicos de um candidato."""
        from src.models.candidato import ProcessoJuridicoCandidato
        return ProcessoJuridicoCandidato.query.filter_by(
            candidato_id=candidato_id,
            empresa_id=empresa_id
        ).order_by(ProcessoJuridicoCandidato.data_criacao.desc()).all()

    @staticmethod
    def criar_processo_juridico(candidato_id, dados, empresa_id, usuario_id):
        """Cria um novo processo jurídico para o candidato."""
        from src.models.candidato import ProcessoJuridicoCandidato
        
        # Converte data se vier como string
        data_abertura = dados.get('data_abertura')
        if isinstance(data_abertura, str) and data_abertura:
            try:
                data_abertura = datetime.strptime(data_abertura.split('T')[0], '%Y-%m-%d').date()
            except ValueError:
                data_abertura = None

        processo = ProcessoJuridicoCandidato(
            candidato_id=candidato_id,
            empresa_id=empresa_id,
            autor_id=usuario_id,
            titulo=dados.get('titulo'),
            numero=dados.get('numero'),
            tipo=dados.get('tipo'),
            status=dados.get('status'),
            descricao=dados.get('descricao'),
            data_abertura=data_abertura,
            documento_url=dados.get('documento_url'),
            data_criacao=datetime.utcnow()
        )
        
        db.session.add(processo)
        db.session.commit()
        return processo

    @staticmethod
    def atualizar_processo_juridico(processo_id, dados, empresa_id):
        """Atualiza um processo jurídico existente."""
        from src.models.candidato import ProcessoJuridicoCandidato
        processo = ProcessoJuridicoCandidato.query.filter_by(
            id=processo_id,
            empresa_id=empresa_id
        ).first()
        
        if not processo:
            raise ValueError("Processo jurídico não encontrado")

        campos_editaveis = [
            'titulo', 'numero', 'tipo', 'status', 'descricao', 'documento_url'
        ]
        for campo in campos_editaveis:
            if campo in dados:
                setattr(processo, campo, dados[campo])

        if 'data_abertura' in dados:
            val = dados['data_abertura']
            if isinstance(val, str) and val:
                processo.data_abertura = datetime.strptime(val.split('T')[0], '%Y-%m-%d').date()
            else:
                processo.data_abertura = val

        processo.data_atualizacao = datetime.utcnow()
        db.session.commit()
        return processo

    @staticmethod
    def _parse_data_juridica(valor):
        """Helper para parsear datas de diversos formatos (Excel, String, ISO)."""
        if not valor:
            return None
        from datetime import date
        if isinstance(valor, date):
            return valor
        if isinstance(valor, datetime):
            return valor.date()
        if isinstance(valor, str):
            valor = valor.strip()
            if not valor: return None
            for fmt in ('%Y-%m-%d', '%d/%m/%Y', '%Y-%m-%dT%H:%M:%S'):
                try:
                    return datetime.strptime(valor.split(' ')[0].split('T')[0], fmt).date()
                except (ValueError, IndexError):
                    continue
        return None

    @staticmethod
    def criar_processo_juridico(candidato_id, dados, empresa_id, usuario_id):
        """Cria um novo processo jurídico para o candidato com todos os campos expandidos."""
        from src.models.candidato import ProcessoJuridicoCandidato
        
        data_dist = CandidatoService._parse_data_juridica(dados.get('data_distribuicao'))
        data_arq = CandidatoService._parse_data_juridica(dados.get('data_arquivamento'))
        data_trans = CandidatoService._parse_data_juridica(dados.get('data_transito_julgado'))
        data_aber = CandidatoService._parse_data_juridica(dados.get('data_abertura'))
        
        data_att_ext = dados.get('data_atualizacao_externa')
        if isinstance(data_att_ext, str) and data_att_ext:
            try:
                data_att_ext = datetime.fromisoformat(data_att_ext.replace('Z', '+00:00'))
            except ValueError:
                data_att_ext = None

        processo = ProcessoJuridicoCandidato(
            candidato_id=candidato_id,
            empresa_id=empresa_id,
            autor_id=usuario_id,
            titulo=dados.get('titulo', f"Processo {dados.get('numero', '')}"),
            numero=dados.get('numero'),
            tipo=dados.get('tipo'),
            status=dados.get('status'),
            descricao=dados.get('descricao'),
            termo_buscado=dados.get('termo_buscado'),
            polo=dados.get('polo'),
            primario=bool(dados.get('primario', False)),
            processo_originario=dados.get('processo_originario'),
            tipo_relacao=dados.get('tipo_relacao'),
            url_processo=dados.get('url_processo'),
            numero_antigo=dados.get('numero_antigo'),
            instancia=dados.get('instancia'),
            tribunal=dados.get('tribunal'),
            segmento=dados.get('segmento'),
            uf=dados.get('uf'),
            unidade_origem=dados.get('unidade_origem'),
            orgao_julgador=dados.get('orgao_julgador'),
            juiz_relator=dados.get('juiz_relator'),
            assuntos=dados.get('assuntos'),
            ramo_direito=dados.get('ramo_direito'),
            classe_processual=dados.get('classe_processual'),
            data_distribuicao=data_dist,
            valor_causa=float(dados.get('valor_causa')) if dados.get('valor_causa') else None,
            data_arquivamento=data_arq,
            data_transito_julgado=data_trans,
            processo_digital=bool(dados.get('processo_digital', True)),
            justica_gratuita=bool(dados.get('justica_gratuita', False)),
            tutela_antecipada=bool(dados.get('tutela_antecipada', False)),
            partes_ativas=dados.get('partes_ativas'),
            partes_passivas=dados.get('partes_passivas'),
            outras_partes=dados.get('outras_partes'),
            advogados_ativos=dados.get('advogados_ativos'),
            advogados_passivos=dados.get('advogados_passivos'),
            outros_advogados=dados.get('outros_advogados'),
            julgamentos=dados.get('julgamentos'),
            movimentacao_1=dados.get('movimentacao_1'),
            movimentacao_2=dados.get('movimentacao_2'),
            movimentacao_3=dados.get('movimentacao_3'),
            data_atualizacao_externa=data_att_ext,
            data_abertura=data_aber,
            documento_url=dados.get('documento_url'),
            data_criacao=datetime.utcnow()
        )
        
        db.session.add(processo)
        db.session.commit()
        return processo

    @staticmethod
    def atualizar_processo_juridico(processo_id, dados, empresa_id):
        """Atualiza um processo jurídico existente."""
        from src.models.candidato import ProcessoJuridicoCandidato
        processo = ProcessoJuridicoCandidato.query.filter_by(
            id=processo_id,
            empresa_id=empresa_id
        ).first()
        
        if not processo:
            raise ValueError("Processo jurídico não encontrado")

        campos_diretos = [
            'titulo', 'numero', 'tipo', 'status', 'descricao', 'termo_buscado',
            'polo', 'primario', 'processo_originario', 'tipo_relacao', 'url_processo',
            'numero_antigo', 'instancia', 'tribunal', 'segmento', 'uf',
            'unidade_origem', 'orgao_julgador', 'juiz_relator', 'assuntos',
            'ramo_direito', 'classe_processual', 'valor_causa', 'processo_digital',
            'justica_gratuita', 'tutela_antecipada', 'partes_ativas', 'partes_passivas',
            'outras_partes', 'advogados_ativos', 'advogados_passivos', 'outros_advogados',
            'julgamentos', 'movimentacao_1', 'movimentacao_2', 'movimentacao_3', 'documento_url'
        ]
        for campo in campos_diretos:
            if campo in dados:
                setattr(processo, campo, dados[campo])

        for campo_data in ['data_distribuicao', 'data_arquivamento', 'data_transito_julgado', 'data_abertura']:
            if campo_data in dados:
                setattr(processo, campo_data, CandidatoService._parse_data_juridica(dados[campo_data]))
        
        if 'data_atualizacao_externa' in dados:
            val = dados['data_atualizacao_externa']
            if isinstance(val, str) and val:
                try:
                    processo.data_atualizacao_externa = datetime.fromisoformat(val.replace('Z', '+00:00'))
                except ValueError:
                    pass
            else:
                processo.data_atualizacao_externa = val

        processo.data_atualizacao = datetime.utcnow()
        db.session.commit()
        return processo

    @staticmethod
    def deletar_processo_juridico(processo_id, empresa_id):
        """Deleta um processo jurídico."""
        from src.models.candidato import ProcessoJuridicoCandidato
        processo = ProcessoJuridicoCandidato.query.filter_by(
            id=processo_id,
            empresa_id=empresa_id
        ).first()
        
        if not processo:
            raise ValueError("Processo jurídico não encontrado")

        db.session.delete(processo)
        db.session.commit()
        return True

    @staticmethod
    def importar_processos_juridicos_excel(candidato_id, arquivo_stream, empresa_id, usuario_id):
        """Importa processos jurídicos de um arquivo Excel (.xlsx ou .xls)."""
        import openpyxl
        import io
        from src.models.candidato import ProcessoJuridicoCandidato
        
        try:
            wb = openpyxl.load_workbook(io.BytesIO(arquivo_stream.read()))
            sheet = wb.active
        except Exception as e:
            raise ValueError(f"Erro ao ler arquivo Excel: {str(e)}")

        mapping = {
            'Termo Buscado': 'termo_buscado',
            'Polo': 'polo',
            'Primário': 'primario',
            'Processo Originário': 'processo_originario',
            'Tipo de Relação': 'tipo_relacao',
            'URL do Processo': 'url_processo',
            'N° Processo': 'numero',
            'N° Processo Antigo': 'numero_antigo',
            'Instância': 'instancia',
            'Tribunal': 'tribunal',
            'Segmento': 'segmento',
            'UF': 'uf',
            'Unidade de Origem': 'unidade_origem',
            'Órgão Julgador': 'orgao_julgador',
            'Juiz / Relator': 'juiz_relator',
            'Assuntos': 'assuntos',
            'Ramo do Direito': 'ramo_direito',
            'Classe Processual': 'classe_processual',
            'Data de Distribuição': 'data_distribuicao',
            'Status': 'status',
            'Valor da Causa': 'valor_causa',
            'Data do Arquivamento': 'data_arquivamento',
            'Data Trânsito em Julgado': 'data_transito_julgado',
            'Processo Digital': 'processo_digital',
            'Justiça Gratuita': 'justica_gratuita',
            'Tutela Antecipada': 'tutela_antecipada',
            'Partes Ativas': 'partes_ativas',
            'Partes Passivas': 'partes_passivas',
            'Outras Partes': 'outras_partes',
            'Advogados Ativos': 'advogados_ativos',
            'Advogados Passivos': 'advogados_passivos',
            'Outros Advogados': 'outros_advogados',
            'Julgamentos': 'julgamentos',
            '1ª Movimentação': 'movimentacao_1',
            '2ª Movimentação': 'movimentacao_2',
            '3ª Movimentação': 'movimentacao_3',
            'Data de Atualização': 'data_atualizacao_externa'
        }

        headers = [cell.value for cell in sheet[1]]
        col_map = {}
        for idx, h in enumerate(headers):
            if h and h.strip() in mapping:
                col_map[mapping[h.strip()]] = idx + 1 
        
        if 'numero' not in col_map:
            for idx, h in enumerate(headers):
                if h and h.strip().lower() in ['numero', 'nº processo', 'n. processo', 'n processo']:
                    col_map['numero'] = idx + 1
                    break

        processos_criados = []
        for row_idx in range(2, sheet.max_row + 1):
            dados_linha = {}
            for field, col_idx in col_map.items():
                val = sheet.cell(row=row_idx, column=col_idx).value
                if field in ['data_distribuicao', 'data_arquivamento', 'data_transito_julgado']:
                    dados_linha[field] = CandidatoService._parse_data_juridica(val)
                elif field == 'data_atualizacao_externa':
                    if isinstance(val, datetime):
                        dados_linha[field] = val
                    else:
                        dados_linha[field] = None 
                elif field in ['primario', 'processo_digital', 'justica_gratuita', 'tutela_antecipada']:
                    if isinstance(val, str):
                        dados_linha[field] = val.strip().lower() in ['sim', 'true', '1', 's', 'yes']
                    else:
                        dados_linha[field] = bool(val)
                elif field == 'valor_causa':
                    try:
                        dados_linha[field] = float(val) if val is not None else 0.0
                    except (ValueError, TypeError):
                        dados_linha[field] = 0.0
                else:
                    dados_linha[field] = str(val) if val is not None else None

            if not dados_linha.get('numero'):
                continue 
            
            titulo = f"Processo {dados_linha.get('numero')}"
            processo = ProcessoJuridicoCandidato(
                candidato_id=candidato_id,
                empresa_id=empresa_id,
                autor_id=usuario_id,
                titulo=titulo,
                **dados_linha,
                data_criacao=datetime.utcnow()
            )
            db.session.add(processo)
            processos_criados.append(processo)

        db.session.commit()
        return len(processos_criados)

    @staticmethod
    def importar_candidatos_excel(vaga_id, arquivo_stream, empresa_id, usuario_id):
        """
        Importa candidatos de um arquivo Excel e os vincula a uma vaga (opcional).
        Retorna dicionário com resumo da operação.
        """
        import openpyxl
        import io
        from src.models import Vaga, Candidato, CandidatoVaga, EtapaProcesso, FluxoEtapas
        from src.services.ranqueamento_service import RanqueamentoService
        
        try:
            # Garante que o stream está no início
            arquivo_stream.seek(0)
            wb = openpyxl.load_workbook(io.BytesIO(arquivo_stream.read()))
            sheet = wb.active
        except Exception as e:
            raise ValueError(f"Erro ao ler arquivo Excel: {str(e)}")

        vaga = Vaga.query.get(vaga_id) if vaga_id else None
        
        # Resolve etapa inicial se houver vaga
        etapa_inicial = None
        if vaga:
            etapa_inicial = EtapaProcesso.query.filter_by(vaga_id=vaga_id).order_by(EtapaProcesso.ordem).first()
            if not etapa_inicial and vaga.fluxo_etapas_id:
                fluxo = FluxoEtapas.query.get(vaga.fluxo_etapas_id)
                if fluxo and fluxo.etapas:
                    etapas_fluxo = sorted(fluxo.etapas, key=lambda x: x.ordem)
                    etapa_inicial = etapas_fluxo[0]

        mapping = {
            'Nome': 'nome',
            'Nome Completo': 'nome',
            'E-mail': 'email',
            'Email': 'email',
            'Telefone': 'telefone',
            'Celular': 'telefone',
            'CPF': 'cpf',
            'Data de Nascimento': 'data_nascimento',
            'Nascimento': 'data_nascimento',
            'Pretensão Salarial': 'pretensao_salarial',
            'Anos de Experiência': 'anos_experiencia',
            'Experiência': 'experiencias',
            'Experiencias': 'experiencias',
            'Experiencia': 'experiencias',
            'Linkedin': 'linkedin',
            'GitHub': 'github',
            'Cidade': 'cidade',
            'Estado': 'estado',
            'CEP': 'cep'
        }

        headers = [str(cell.value).strip() if cell.value else "" for cell in sheet[1]]
        col_map = {}
        for idx, h in enumerate(headers):
            if h in mapping:
                col_map[mapping[h]] = idx + 1
        
        # Validação de campos mínimos obrigatórios no cabeçalho
        campos_obrigatorios = ['nome', 'email', 'telefone', 'cpf', 'data_nascimento']
        faltando = [c for c in campos_obrigatorios if c not in col_map]
        if faltando:
            raise ValueError(f"O arquivo deve conter as colunas: {', '.join(faltando)}")

        resumo = {'total': 0, 'sucesso': 0, 'atualizados': 0, 'erros': 0, 'detalhes': []}
        
        for row_idx in range(2, sheet.max_row + 1):
            resumo['total'] += 1
            try:
                dados_candidato = {}
                for field, col_idx in col_map.items():
                    val = sheet.cell(row=row_idx, column=col_idx).value
                    if val is not None:
                        if field == 'data_nascimento':
                            if isinstance(val, datetime):
                                dados_candidato[field] = val.date()
                            elif isinstance(val, str):
                                try:
                                    dados_candidato[field] = datetime.strptime(val, '%d/%m/%Y').date()
                                except:
                                    try:
                                        dados_candidato[field] = datetime.strptime(val, '%Y-%m-%d').date()
                                    except:
                                        raise ValueError(f"Data de nascimento inválida: {val}")
                        elif field == 'cpf':
                            dados_candidato[field] = str(val).replace('.', '').replace('-', '').strip()
                        elif field == 'pretensao_salarial':
                            try:
                                dados_candidato[field] = float(val)
                            except:
                                dados_candidato[field] = 0.0
                        elif field == 'experiencias':
                            val_str = str(val).strip()
                            parts = []
                            if ',' in val_str:
                                parts = [p.strip() for p in val_str.split(',') if p.strip()]
                            elif ';' in val_str:
                                parts = [p.strip() for p in val_str.split(';') if p.strip()]
                            elif val_str:
                                parts = [val_str]
                            dados_candidato[field] = json.dumps(parts, ensure_ascii=False)
                        else:
                            dados_candidato[field] = str(val).strip()

                if not dados_candidato.get('email') or not dados_candidato.get('cpf'):
                    resumo['erros'] += 1
                    resumo['detalhes'].append(f"Linha {row_idx}: E-mail ou CPF ausentes")
                    continue

                # Busca candidato existente
                candidato = Candidato.query.filter(
                    (Candidato.cpf == dados_candidato['cpf']) | (Candidato.email == dados_candidato['email'])
                ).first()

                if candidato:
                    # Atualiza dados básicos se não existirem
                    for k, v in dados_candidato.items():
                        if not getattr(candidato, k, None):
                            setattr(candidato, k, v)
                    resumo['atualizados'] += 1
                else:
                    candidato = Candidato(**dados_candidato, empresa_id=empresa_id)
                    db.session.add(candidato)
                    db.session.flush()
                    resumo['sucesso'] += 1

                # Verifica se já está na vaga (apenas se vaga_id foi fornecido)
                if vaga_id:
                    candidatura = CandidatoVaga.query.filter_by(candidato_id=candidato.id, vaga_id=vaga_id).first()
                    if not candidatura:
                        candidatura = CandidatoVaga(
                            candidato_id=candidato.id,
                            vaga_id=vaga_id,
                            etapa_atual_id=etapa_inicial.id if etapa_inicial else None,
                            etapa_atual_nome=etapa_inicial.titulo if etapa_inicial else "Triagem",
                            data_inscricao=datetime.utcnow()
                        )
                        db.session.add(candidatura)
                        db.session.flush()
                        
                        # Recalcula Score
                        RanqueamentoService.calcular_match_vaga(candidatura.id)

                        # Registra movimentação inicial
                        from src.models.candidato import HistoricoMovimentacao
                        historico = HistoricoMovimentacao(
                            candidato_id=candidato.id,
                            candidato_vaga_id=candidatura.id,
                            vaga_id=vaga_id,
                            etapa_origem=None,
                            etapa_destino=candidatura.etapa_atual_nome,
                            etapa_destino_id=candidatura.etapa_atual_id,
                            resultado="INSCRITO",
                            observacao="Importado via Excel",
                            responsavel_id=usuario_id,
                            data_criacao=datetime.utcnow()
                        )
                        db.session.add(historico)

            except Exception as e:
                resumo['erros'] += 1
                resumo['detalhes'].append(f"Linha {row_idx}: {str(e)}")

        db.session.commit()
        return resumo
