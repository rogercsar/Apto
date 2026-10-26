"""
Service para Vagas.
Centraliza lógica de negócio relacionada a vagas e Kanban.
"""
import json
from datetime import datetime
from src.models import (
    db,
    Vaga,
    Tag,
    CandidatoVaga,
    EtapaProcesso,
    Candidato,
    SetorVaga,
    FluxoEtapas,
    StatusVagaEnum,
    TipoVagaEnum,
    RegimeTrabalhoEnum,
    TipoContratoEnum,
    JornadaTrabalhoEnum,
    NivelEscolaridadeEnum,
    TipoUsuarioEnum,
)


class VagaService:
    """
    Service para gerenciar vagas e visualizações Kanban.
    Responsável por:
    - Listagem e filtros de vagas
    - Candidatos por vaga
    - Estrutura Kanban para drag-drop
    - Dashboard de vagas
    """

    @staticmethod
    def _enum_or_default(enum_cls, raw_value, default_value=None, field_name='campo'):
        if raw_value is None or raw_value == '':
            return default_value
        if isinstance(raw_value, enum_cls):
            return raw_value
        try:
            return enum_cls(raw_value)
        except ValueError:
            raise ValueError(f"Valor invalido para {field_name}: {raw_value}")

    @staticmethod
    def _int_or_none(raw_value):
        if raw_value is None or raw_value == '':
            return None
        return int(raw_value)

    @staticmethod
    def _normalize_estado_uf(raw_value):
        if raw_value is None:
            return None
        if not isinstance(raw_value, str):
            return raw_value

        estado = raw_value.strip().upper()
        if not estado:
            return None

        uf_por_nome = {
            'ACRE': 'AC',
            'ALAGOAS': 'AL',
            'AMAPA': 'AP',
            'AMAZONAS': 'AM',
            'BAHIA': 'BA',
            'CEARA': 'CE',
            'DISTRITO FEDERAL': 'DF',
            'ESPIRITO SANTO': 'ES',
            'GOIAS': 'GO',
            'MARANHAO': 'MA',
            'MATO GROSSO': 'MT',
            'MATO GROSSO DO SUL': 'MS',
            'MINAS GERAIS': 'MG',
            'PARA': 'PA',
            'PARAIBA': 'PB',
            'PARANA': 'PR',
            'PERNAMBUCO': 'PE',
            'PIAUI': 'PI',
            'RIO DE JANEIRO': 'RJ',
            'RIO GRANDE DO NORTE': 'RN',
            'RIO GRANDE DO SUL': 'RS',
            'RONDONIA': 'RO',
            'RORAIMA': 'RR',
            'SANTA CATARINA': 'SC',
            'SAO PAULO': 'SP',
            'SERGIPE': 'SE',
            'TOCANTINS': 'TO',
        }

        estado = uf_por_nome.get(estado, estado)
        if len(estado) > 2:
            raise ValueError('Campo estado deve conter UF com 2 caracteres (ex: SP)')
        return estado

    @staticmethod
    def _parse_datetime(raw_value, field_name):
        if raw_value is None or raw_value == '':
            return None
        if isinstance(raw_value, datetime):
            return raw_value
        if isinstance(raw_value, str):
            try:
                parsed = datetime.fromisoformat(raw_value.replace('Z', '+00:00'))
            except ValueError:
                try:
                    parsed = datetime.strptime(raw_value, '%Y-%m-%d')
                except ValueError:
                    raise ValueError(f'Formato invalido para {field_name}')

            if parsed.tzinfo is not None:
                parsed = parsed.astimezone().replace(tzinfo=None)
            return parsed

        raise ValueError(f'Valor invalido para {field_name}')

    @staticmethod
    def _gerar_codigo(empresa_id):
        base = f"VAG-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        codigo = base
        sufixo = 1
        while Vaga.query.filter_by(empresa_id=empresa_id, codigo=codigo).first():
            codigo = f"{base}-{sufixo}"
            sufixo += 1
        return codigo

    @staticmethod
    def _atualizar_setores(vaga_id, dados):
        if 'setor' not in dados and 'setores' not in dados:
            return

        SetorVaga.query.filter_by(vaga_id=vaga_id).delete()

        setores_payload = dados.get('setores') if isinstance(dados.get('setores'), list) else None
        if setores_payload:
            for setor_item in setores_payload:
                setor_nome = setor_item.get('setor_nome') if isinstance(setor_item, dict) else setor_item
                if isinstance(setor_nome, str) and setor_nome.strip():
                    db.session.add(SetorVaga(vaga_id=vaga_id, setor_nome=setor_nome.strip()))
        else:
            setor_nome = dados.get('setor')
            if isinstance(setor_nome, str) and setor_nome.strip():
                db.session.add(SetorVaga(vaga_id=vaga_id, setor_nome=setor_nome.strip()))

    @staticmethod
    def _atualizar_tags(vaga, dados, empresa_id):
        if 'tag_ids' not in dados:
            return

        tag_ids = dados.get('tag_ids')
        if tag_ids is None:
            vaga.tags = []
            return

        if not isinstance(tag_ids, list):
            raise ValueError('tag_ids deve ser uma lista')

        tag_ids = [int(tag_id) for tag_id in tag_ids if tag_id is not None]
        if not tag_ids:
            vaga.tags = []
            return

        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_empresas_do_grupo(empresa_id)

        tags = Tag.query.filter(
            Tag.empresa_id.in_(empresa_ids),
            Tag.id.in_(tag_ids),
        ).all()

        encontrados = {tag.id for tag in tags}
        nao_encontrados = [tag_id for tag_id in tag_ids if tag_id not in encontrados]
        if nao_encontrados:
            raise ValueError(f'Tags não encontradas: {nao_encontrados}')

        vaga.tags = tags

    @staticmethod
    def obter_vaga(vaga_id, empresa_id=None, usuario=None):
        """Obtém uma vaga pelo ID garantindo isolamento por empresa.
        Usa eager loading para evitar N+1 queries em to_dict_completo().
        """
        from sqlalchemy.orm import joinedload, subqueryload
        from src.models.candidato import CandidatoVaga
        
        query = Vaga.query.options(
            subqueryload(Vaga.candidaturas).joinedload(CandidatoVaga.candidato),
            joinedload(Vaga.empresa),
            joinedload(Vaga.empresa_filial),
            subqueryload(Vaga.etapas_processo),
            subqueryload(Vaga.setores),
            subqueryload(Vaga.tags),
            joinedload(Vaga.fluxo_modelo),
        ).filter(Vaga.id == vaga_id)
        
        if usuario and usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            from src.services.access_control_service import access_control_service
            scope = access_control_service.get_user_scope(usuario)
            if not scope['all_empresas']:
                allowed_ids = set(scope['empresa_ids'])
                query = query.filter(db.or_(Vaga.empresa_id.in_(allowed_ids), Vaga.empresa_filial_id.in_(allowed_ids)))
        elif empresa_id:
            from src.services.access_control_service import access_control_service
            empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
            query = query.filter(db.or_(Vaga.empresa_id.in_(empresa_ids), Vaga.empresa_filial_id.in_(empresa_ids)))
        
        vaga = query.first()
        if not vaga:
            raise ValueError(f"Vaga {vaga_id} não encontrada ou sem permissão de acesso")
        
        return vaga

    @staticmethod
    def listar_vagas(filtros=None, empresa_id=None, usuario=None):
        """
        Lista vagas com filtros opcionais, aplicando isolamento de multi-tenancy rigoroso.
        """
        if filtros is None:
            filtros = {}
        
        query = Vaga.query
        
        # Isolamento estrito de multitenancy
        if usuario and usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            from src.services.access_control_service import access_control_service
            scope = access_control_service.get_user_scope(usuario)
            if not scope['all_empresas']:
                allowed_ids = set(scope['empresa_ids'])
                if not allowed_ids:
                    return []
                if empresa_id:
                    descendentes = set(access_control_service.obter_descendentes_empresa(empresa_id))
                    target_ids = list(allowed_ids.intersection(descendentes))
                else:
                    target_ids = list(allowed_ids)
                
                if not target_ids:
                    return []
                query = query.filter(db.or_(Vaga.empresa_id.in_(target_ids), Vaga.empresa_filial_id.in_(target_ids)))
            elif empresa_id:
                from src.services.access_control_service import access_control_service
                empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
                query = query.filter(db.or_(Vaga.empresa_id.in_(empresa_ids), Vaga.empresa_filial_id.in_(empresa_ids)))
        elif empresa_id:
            from src.services.access_control_service import access_control_service
            empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
            query = query.filter(db.or_(Vaga.empresa_id.in_(empresa_ids), Vaga.empresa_filial_id.in_(empresa_ids)))
        
        status = filtros.get('status')
        if status:
            query = query.filter_by(status=status)
        
        area = filtros.get('area_atuacao') or filtros.get('area')
        if area:
            query = query.filter(Vaga.area_atuacao.ilike(f"%{area}%"))
        
        titulo = filtros.get('titulo')
        if titulo:
            query = query.filter(Vaga.titulo.ilike(f"%{titulo}%"))
        
        from sqlalchemy.orm import joinedload, selectinload
        query = query.options(
            joinedload(Vaga.empresa),
            joinedload(Vaga.empresa_filial),
            selectinload(Vaga.setores),
            selectinload(Vaga.tags),
            selectinload(Vaga.candidaturas),
        )

        query = query.order_by(Vaga.data_criacao.desc())
        return query.all()

    @staticmethod
    def listar_candidatos_vaga(vaga_id, filtros=None):
        """
        Lista candidatos de uma vaga com filtros.
        Retorna dados enriquecidos com candidatura info.
        """
        if filtros is None:
            filtros = {}
        
        # Verifica existência da vaga sem eager loading pesado
        vaga = Vaga.query.get(vaga_id)
        if not vaga:
            raise ValueError(f"Vaga {vaga_id} não encontrada")
        
        try:
            from sqlalchemy.orm import joinedload
            # Query principal com eager loading para candidato e vaga
            query = CandidatoVaga.query.options(
                joinedload(CandidatoVaga.candidato),
                joinedload(CandidatoVaga.vaga),
            ).filter(CandidatoVaga.vaga_id == vaga_id).join(Candidato)

            # Filtro por status / etapa do fluxo
            status = filtros.get('status')
            if status and str(status).strip().lower() != 'all':
                from src.services.candidato_service import CandidatoService
                status_str = str(status).strip()
                status_enum = CandidatoService.normalizar_status_candidato(status_str)
                conds = []
                if status_enum:
                    conds.append(CandidatoVaga.status == status_enum)
                conds.append(CandidatoVaga.etapa_atual_nome.ilike(f"%{status_str}%"))
                query = query.filter(or_(*conds))

            # Filtro por etapa
            etapa_id = filtros.get('etapa_id')
            if etapa_id:
                query = query.filter(CandidatoVaga.etapa_atual_id == etapa_id)

            # Filtro por nome candidato
            nome = filtros.get('nome')
            if nome:
                query = query.filter(Candidato.nome.ilike(f"%{nome}%"))

            # Ordenação
            query = query.order_by(CandidatoVaga.data_inscricao.desc())

            # Paginação
            page_raw = filtros.get('page')
            per_page_raw = filtros.get('per_page')
            try:
                page = int(page_raw) if page_raw is not None and str(page_raw).strip() != '' else None
            except (TypeError, ValueError):
                page = None
            try:
                per_page = int(per_page_raw) if per_page_raw is not None and str(per_page_raw).strip() != '' else None
            except (TypeError, ValueError):
                per_page = None

            if page and per_page:
                total = query.count()
                offset = (max(1, page) - 1) * max(1, per_page)
                candidaturas = query.offset(offset).limit(max(1, per_page)).all()
                return {
                    'candidatos': [c.to_card_dict() for c in candidaturas],
                    'total': total,
                    'page': page,
                    'per_page': per_page,
                }

            candidaturas = query.all()
            
            # Converte para o formato de card que o frontend espera (mesmo do Kanban)
            return [c.to_card_dict() for c in candidaturas]

        except Exception as e:
            print(f"[VagaService] Erro ao listar candidatos da vaga {vaga_id}: {str(e)}")
            db.session.rollback()
            return []

    @staticmethod
    def obter_kanban_vaga(vaga_id):
        """
        Retorna estrutura Kanban para uma vaga.
        Agrupa candidaturas por etapa com cards drag-drop.
        
        Query: Busca etapas do fluxo modelo vinculado à vaga
        - vaga -> fluxo_etapas -> etapas_fluxo_modelo
        
        Retorna:
        {
            'vaga': {...},
            'colunas': [
                {
                    'id': etapa.id,
                    'ordem': etapa.ordem,
                    'titulo': etapa.titulo,
                    'cards': [...candidatos em card format...],
                    'total': count
                },
                ...
            ],
            'total_candidaturas': int
        }
        """
        vaga = VagaService.obter_vaga(vaga_id)
        
        # SEMPRE priorizar EtapaProcesso vinculadas à vaga, pois são elas que contêm os candidatos
        etapas = EtapaProcesso.query.filter_by(vaga_id=vaga_id).order_by(
            EtapaProcesso.ordem
        ).all()

        # Se não houver etapas de processo ainda, mas houver um fluxo, usa as do fluxo como fallback
        if not etapas and vaga.fluxo_etapas_id:
            fluxo = FluxoEtapas.query.filter_by(id=vaga.fluxo_etapas_id).first()
            if fluxo:
                etapas = fluxo.etapas
        
        # Obtém candidaturas (fallback para schema legado)
        try:
            candidaturas = CandidatoVaga.query.filter_by(vaga_id=vaga_id).join(
                Candidato
            ).all()
        except Exception:
            db.session.rollback()
            candidaturas = []
        
        # Garante score_match persistido em candidaturas antigas (backfill lazy)
        from src.services.candidato_service import CandidatoService
        precisa_salvar_score = False
        for candidatura in candidaturas:
            if candidatura.score_match is None:
                CandidatoService.garantir_score_match_candidatura(candidatura)
                precisa_salvar_score = True

        if precisa_salvar_score:
            db.session.commit()
        
        # Agrupa por etapa (com fallback por nome para evitar órfãos)
        cards_por_etapa_id = {}
        cards_por_etapa_nome = {}
        for candidatura in candidaturas:
            eid = candidatura.etapa_atual_id
            enome = candidatura.etapa_atual_nome
            
            if eid not in cards_por_etapa_id:
                cards_por_etapa_id[eid] = []
            cards_por_etapa_id[eid].append(candidatura.to_card_dict())
            
            if enome:
                if enome not in cards_por_etapa_nome:
                    cards_por_etapa_nome[enome] = []
                cards_por_etapa_nome[enome].append(candidatura.to_card_dict())
        
        # Agrupa por etapa com IDs únicos para evitar duplicidade
        candidatos_mapeados_ids = set()
        colunas = []
        
        for etapa in etapas:
            # Busca cards para esta etapa (prioridade por ID)
            cards = cards_por_etapa_id.get(etapa.id, [])
            
            # Fallback por nome APENAS se não encontrou nada por ID
            if not cards and etapa.titulo in cards_por_etapa_nome:
                # Pegar apenas cards que ainda não foram mapeados por ID em nenhuma etapa do fluxo
                cards = [c for c in cards_por_etapa_nome[etapa.titulo] 
                         if c.get('candidato_vaga_id') not in candidatos_mapeados_ids]
            
            # Filtra duplicatas residuais e marca como mapeados
            cards_unicos = []
            for c in cards:
                cv_id = c.get('candidato_vaga_id') or c.get('id')
                if cv_id not in candidatos_mapeados_ids:
                    cards_unicos.append(c)
                    candidatos_mapeados_ids.add(cv_id)
            
            # Ordena por score
            cards_unicos.sort(key=lambda card: card.get('score_match', 0.0), reverse=True)
            
            # Parse sub_etapas
            sub_etapas = []
            if hasattr(etapa, 'sub_etapas') and etapa.sub_etapas:
                try:
                    sub_etapas = json.loads(etapa.sub_etapas) if isinstance(etapa.sub_etapas, str) else etapa.sub_etapas
                except Exception:
                    sub_etapas = []

            colunas.append({
                'id': etapa.id,
                'ordem': etapa.ordem,
                'titulo': etapa.titulo,
                'sub_etapas': sub_etapas,
                'cards': cards_unicos,
                'total': len(cards_unicos),
            })
        
        # Coluna virtual para órfãos reais (sem etapa mapeada)
        outras_candidaturas = []
        for cv in candidaturas:
            cv_id = cv.id
            if cv_id not in candidatos_mapeados_ids:
                outras_candidaturas.append(cv.to_card_dict())
                candidatos_mapeados_ids.add(cv_id)

        if outras_candidaturas:
            outras_candidaturas.sort(key=lambda card: card.get('score_match', 0.0), reverse=True)
            colunas.append({
                'id': None,
                'ordem': 999,
                'titulo': 'Sem Etapa Definida',
                'cards': outras_candidaturas,
                'total': len(outras_candidaturas),
            })
        
        return {
            'vaga': vaga.to_dict(),
            'colunas': colunas,
            'total_candidaturas': len(candidaturas),
        }

    @staticmethod
    def dashboard_vaga(vaga_id):
        """
        Retorna dados para dashboard de uma vaga.
        Inclui contagem por status, taxa de progresso, etc.
        """
        vaga = VagaService.obter_vaga(vaga_id)
        
        # Conta por status (fallback para schema legado)
        try:
            candidaturas = CandidatoVaga.query.filter_by(vaga_id=vaga_id).all()
        except Exception:
            db.session.rollback()
            candidaturas = []
        
        contagem_status = {}
        contagem_etapa = {}
        
        for candidatura in candidaturas:
            # Por status
            status_key = candidatura.status.value if candidatura.status else 'DESCONHECIDO'
            contagem_status[status_key] = contagem_status.get(status_key, 0) + 1
            
            # Por etapa
            etapa_key = candidatura.etapa_atual_nome or 'Sem Etapa'
            contagem_etapa[etapa_key] = contagem_etapa.get(etapa_key, 0) + 1
        
        # Contratados
        contratados = len([
            cv for cv in candidaturas 
            if cv.status.value == 'CONTRATADO'
        ])
        
        return {
            'vaga': vaga.to_dict(),
            'total_candidatos': len(candidaturas),
            'contagem_status': contagem_status,
            'contagem_etapa': contagem_etapa,
            'contratados': contratados,
            'taxa_conversao': (contratados / len(candidaturas) * 100) if candidaturas else 0,
        }

    @staticmethod
    def criar_vaga(dados, empresa_id):
        """Cria uma nova vaga."""
        titulo = dados.get('titulo')
        if not titulo:
            raise ValueError('Campo titulo e obrigatorio')

        codigo = dados.get('codigo')
        if isinstance(codigo, str):
            codigo = codigo.strip() or None
        if not codigo:
            codigo = VagaService._gerar_codigo(empresa_id)

        if Vaga.query.filter_by(empresa_id=empresa_id, codigo=codigo).first():
            raise ValueError('Codigo de vaga ja existe para esta empresa')

        data_publicacao = VagaService._parse_datetime(dados.get('data_publicacao'), 'data_publicacao')
        data_fechamento = VagaService._parse_datetime(dados.get('data_fechamento'), 'data_fechamento')
        estado = VagaService._normalize_estado_uf(dados.get('estado'))

        vaga = Vaga(
            titulo=titulo,
            codigo=codigo,
            descricao=dados.get('descricao'),
            area_atuacao=dados.get('area_atuacao') or dados.get('area'),
            tipo_vaga=VagaService._enum_or_default(
                TipoVagaEnum,
                dados.get('tipo_vaga'),
                default_value=TipoVagaEnum.EXTERNA,
                field_name='tipo_vaga',
            ),
            nivel_escolaridade=VagaService._enum_or_default(
                NivelEscolaridadeEnum,
                dados.get('nivel_escolaridade'),
                default_value=None,
                field_name='nivel_escolaridade',
            ),
            cursos_relevantes=dados.get('cursos_relevantes'),
            anos_experiencia=VagaService._int_or_none(dados.get('anos_experiencia')),
            experiencias_relevantes=dados.get('experiencias_relevantes'),
            regime_trabalho=VagaService._enum_or_default(
                RegimeTrabalhoEnum,
                dados.get('regime_trabalho'),
                default_value=RegimeTrabalhoEnum.PRESENCIAL,
                field_name='regime_trabalho',
            ),
            endereco=dados.get('endereco'),
            cidade=dados.get('cidade'),
            estado=estado,
            pais=dados.get('pais') or 'Brasil',
            tipo_contrato=VagaService._enum_or_default(
                TipoContratoEnum,
                dados.get('tipo_contrato'),
                default_value=TipoContratoEnum.CLT,
                field_name='tipo_contrato',
            ),
            jornada_trabalho=VagaService._enum_or_default(
                JornadaTrabalhoEnum,
                dados.get('jornada_trabalho'),
                default_value=JornadaTrabalhoEnum.INTEGRAL,
                field_name='jornada_trabalho',
            ),
            horario_inicio=dados.get('horario_inicio'),
            horario_fim=dados.get('horario_fim'),
            salario_minimo=dados.get('salario_minimo'),
            salario_maximo=dados.get('salario_maximo'),
            margem_comissao=dados.get('margem_comissao'),
            beneficios=dados.get('beneficios'),
            responsabilidades=dados.get('responsabilidades'),
            requisitos=dados.get('requisitos'),
            idiomas=dados.get('idiomas'),
            soft_skills=dados.get('soft_skills'),
            fluxo_etapas_id=VagaService._int_or_none(dados.get('fluxo_etapas_id')),
            empresa_id=empresa_id,
            empresa_filial_id=VagaService._int_or_none(dados.get('empresa_filial_id')),
            status=VagaService._enum_or_default(
                StatusVagaEnum,
                dados.get('status'),
                default_value=StatusVagaEnum.EM_ANDAMENTO,
                field_name='status',
            ),
            data_publicacao=data_publicacao or datetime.utcnow(),
            data_fechamento=data_fechamento,
            justificativa_abertura=dados.get('justificativa_abertura'),
            empresa_confidencial=bool(dados.get('empresa_confidencial', False)),
            logo_vaga_url=dados.get('logo_vaga_url'),
            vagas_disponiveis=VagaService._int_or_none(dados.get('vagas_disponiveis')) or 1,
            justificativa_fechamento=dados.get('justificativa_fechamento'),
        )
        
        db.session.add(vaga)
        db.session.flush()
        VagaService._atualizar_setores(vaga.id, dados)
        VagaService._atualizar_tags(vaga, dados, empresa_id)
        db.session.commit()
        return vaga

    @staticmethod
    def atualizar_vaga(vaga_id, dados, empresa_id):
        """Atualiza uma vaga."""
        vaga = VagaService.obter_vaga(vaga_id, empresa_id)

        campos_diretos = [
            'titulo', 'codigo', 'descricao', 'area_atuacao', 'cursos_relevantes',
            'experiencias_relevantes', 'endereco', 'cidade', 'pais',
            'horario_inicio', 'horario_fim', 'salario_minimo', 'salario_maximo',
            'margem_comissao', 'beneficios', 'responsabilidades', 'requisitos',
            'idiomas', 'soft_skills', 'justificativa_abertura', 'justificativa_fechamento',
            'logo_vaga_url', 'vagas_disponiveis',
        ]

        for campo in campos_diretos:
            if campo in dados:
                setattr(vaga, campo, dados.get(campo))

        if 'area' in dados and 'area_atuacao' not in dados:
            vaga.area_atuacao = dados.get('area')

        if 'anos_experiencia' in dados:
            vaga.anos_experiencia = VagaService._int_or_none(dados.get('anos_experiencia'))

        if 'empresa_filial_id' in dados:
            vaga.empresa_filial_id = VagaService._int_or_none(dados.get('empresa_filial_id'))

        if 'empresa_id' in dados:
            vaga.empresa_id = VagaService._int_or_none(dados.get('empresa_id'))

        if 'fluxo_etapas_id' in dados:
            vaga.fluxo_etapas_id = VagaService._int_or_none(dados.get('fluxo_etapas_id'))

        if 'empresa_confidencial' in dados:
            vaga.empresa_confidencial = bool(dados.get('empresa_confidencial'))

        if 'estado' in dados:
            vaga.estado = VagaService._normalize_estado_uf(dados.get('estado'))

        if 'tipo_vaga' in dados:
            vaga.tipo_vaga = VagaService._enum_or_default(
                TipoVagaEnum,
                dados.get('tipo_vaga'),
                default_value=vaga.tipo_vaga,
                field_name='tipo_vaga',
            )

        if 'regime_trabalho' in dados:
            vaga.regime_trabalho = VagaService._enum_or_default(
                RegimeTrabalhoEnum,
                dados.get('regime_trabalho'),
                default_value=vaga.regime_trabalho,
                field_name='regime_trabalho',
            )

        if 'tipo_contrato' in dados:
            vaga.tipo_contrato = VagaService._enum_or_default(
                TipoContratoEnum,
                dados.get('tipo_contrato'),
                default_value=vaga.tipo_contrato,
                field_name='tipo_contrato',
            )

        if 'jornada_trabalho' in dados:
            vaga.jornada_trabalho = VagaService._enum_or_default(
                JornadaTrabalhoEnum,
                dados.get('jornada_trabalho'),
                default_value=vaga.jornada_trabalho,
                field_name='jornada_trabalho',
            )

        if 'nivel_escolaridade' in dados:
            vaga.nivel_escolaridade = VagaService._enum_or_default(
                NivelEscolaridadeEnum,
                dados.get('nivel_escolaridade'),
                default_value=None,
                field_name='nivel_escolaridade',
            )

        if 'status' in dados:
            novo_status = VagaService._enum_or_default(
                StatusVagaEnum,
                dados.get('status'),
                default_value=vaga.status,
                field_name='status',
            )
            # Exige justificativa ao encerrar manualmente
            STATUSES_FECHAMENTO = {
                StatusVagaEnum.CONCLUIDA,
                StatusVagaEnum.CANCELADA,
                StatusVagaEnum.PAUSADA,
            }
            if novo_status in STATUSES_FECHAMENTO and novo_status != vaga.status:
                justificativa = dados.get('justificativa_fechamento') or vaga.justificativa_fechamento
                if not justificativa or not str(justificativa).strip():
                    raise ValueError(
                        'justificativa_fechamento é obrigatória ao encerrar ou pausar uma vaga.'
                    )
                vaga.justificativa_fechamento = justificativa
                if not vaga.data_fechamento:
                    vaga.data_fechamento = datetime.utcnow()
            vaga.status = novo_status

        if 'data_publicacao' in dados:
            vaga.data_publicacao = VagaService._parse_datetime(dados.get('data_publicacao'), 'data_publicacao')

        if 'data_fechamento' in dados:
            vaga.data_fechamento = VagaService._parse_datetime(dados.get('data_fechamento'), 'data_fechamento')

        VagaService._atualizar_setores(vaga.id, dados)
        VagaService._atualizar_tags(vaga, dados, empresa_id)
        
        vaga.data_atualizacao = datetime.utcnow()
        db.session.commit()
        return vaga

    @staticmethod
    def deletar_vaga(vaga_id, empresa_id):
        """Deleta uma vaga."""
        vaga = VagaService.obter_vaga(vaga_id, empresa_id)
        
        # Verificar se há candidatos vinculados
        candidatos_vinculados = CandidatoVaga.query.filter_by(vaga_id=vaga_id).count()
        if candidatos_vinculados > 0 and vaga.status != StatusVagaEnum.CONCLUIDA:
            raise ValueError('Não é possível excluir uma vaga com candidatos vinculados a menos que seu status seja CONCLUIDA.')
        
        # Nota: CandidatoVaga terão cascade delete, Candidato serão preservados
        db.session.delete(vaga)
        db.session.commit()
