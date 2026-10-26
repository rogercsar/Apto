"""
Rotas para Dashboard Global do ATS (doc.txt seção 7).
Indicadores gerais, por vaga, por unidade e por equipe.
"""

import re
import unicodedata
from collections import defaultdict
from flask import Blueprint, request, jsonify
from functools import wraps
from datetime import datetime, timedelta
from sqlalchemy import func, case, extract
from sqlalchemy.orm import joinedload
from src.models import (
    db, Vaga, Candidato, EtapaProcesso, EtapaFluxoModelo, Entrevista,
    Usuario, Empresa, CandidatoVaga, TipoUsuarioEnum, StatusVagaEnum, StatusCandidatoEnum
)
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token

dashboard_ats_bp = Blueprint('dashboard_ats', __name__)


def normalizar_nome_etapa(nome):
    if not nome:
        return ""
    # Remover acentos e converter para minúsculas
    nome_norm = ''.join(
        c for c in unicodedata.normalize('NFD', nome)
        if unicodedata.category(c) != 'Mn'
    ).lower().strip()
    
    # Substituir caracteres não-alfanuméricos por espaço
    nome_norm = re.sub(r'[^\w\s]', ' ', nome_norm)
    # Substituir múltiplos espaços por um só
    nome_norm = re.sub(r'\s+', ' ', nome_norm).strip()
    
    # Remover artigos e preposições em português
    stopwords = {'de', 'do', 'da', 'dos', 'das', 'o', 'a', 'os', 'as', 'com', 'em', 'para', 'por', 'pela', 'pelo', 'pelas', 'pelos', 'e'}
    palavras = nome_norm.split()
    palavras_filtradas = [p for p in palavras if p not in stopwords]
    
    return ' '.join(palavras_filtradas)



def _parse_enum_filter(enum_class, raw_value):
    if not raw_value:
        return None
    try:
        return enum_class(raw_value)
    except Exception:
        return None


def apenas_ats_users(f):
    """Decorator para permitir apenas usuários ATS"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario or usuario.tipo_usuario not in [
            TipoUsuarioEnum.SUPERADMIN,
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR,
            TipoUsuarioEnum.CONVIDADO
        ]:
            return jsonify({'erro': 'Acesso negado.'}), 403
        return f(*args, **kwargs)
    return decorated_function


def usuario_tem_escopo_unidade(usuario):
    if not usuario or not getattr(usuario, 'empresa_filial_id', None):
        return False
    return usuario.tipo_usuario in [
        TipoUsuarioEnum.ADMINISTRADOR_ATS,
        TipoUsuarioEnum.ANALISTA,
        TipoUsuarioEnum.DECISOR,
        TipoUsuarioEnum.CONVIDADO,
    ]


@requer_autenticacao
@dashboard_ats_bp.route('/ats/dashboard', methods=['GET'])
def dashboard_geral():
    """
    Dashboard completo com indicadores em tempo real (doc.txt 7.1).
    Filtros: periodo, empresa_filial_id, responsavel_id, status, area, tipo_contrato
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        if usuario.tipo_usuario not in [
            TipoUsuarioEnum.SUPERADMIN,
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR,
            TipoUsuarioEnum.CONVIDADO,
        ]:
            return jsonify({'erro': 'Acesso negado. Perfil sem permissão para dashboard ATS.'}), 403

        from src.services.access_control_service import access_control_service
        scope = access_control_service.get_user_scope(usuario)
        
        empresa_id_param = request.args.get('empresa_id', type=int) or request.headers.get('X-Empresa-Id', type=int)
        
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN or scope.get('all_empresas'):
            if empresa_id_param and empresa_id_param > 0:
                empresa_id = empresa_id_param
                empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id_param)
            elif usuario.empresa_id:
                empresa_id = usuario.empresa_id
                empresa_ids = access_control_service.obter_descendentes_empresa(usuario.empresa_id)
            else:
                empresa_ids = [e.id for e in Empresa.query.all()]
                empresa_id = empresa_ids[0] if empresa_ids else 1
        else:
            allowed_ids = set(scope.get('empresa_ids', []))
            if not allowed_ids:
                return jsonify({'erro': 'Usuário sem empresas atribuídas'}), 403
            
            if empresa_id_param and empresa_id_param in allowed_ids:
                empresa_id = empresa_id_param
                descendentes = access_control_service.obter_descendentes_empresa(empresa_id_param)
                # Inclui a empresa selecionada e todas as descendentes (filhas, netas, etc.) QUE o usuário possui acesso
                empresa_ids = [eid for eid in descendentes if eid in allowed_ids]
                if not empresa_ids:
                    empresa_ids = [empresa_id_param]
            else:
                empresa_ids = list(allowed_ids)
                empresa_id = empresa_ids[0]

        # === Filtros ===
        empresa_filial_id = request.args.get('empresa_filial_id', type=int)
        responsavel_id = request.args.get('responsavel_id', type=int)
        if usuario_tem_escopo_unidade(usuario):
            if empresa_filial_id and empresa_filial_id != usuario.empresa_filial_id:
                return jsonify({'erro': 'Acesso negado para consultar outra filial'}), 403
            empresa_filial_id = usuario.empresa_filial_id

        status_filtro = request.args.get('status')
        area_filtro = request.args.get('area')
        tipo_contrato_filtro = request.args.get('tipo_contrato')
        estado_filtro = request.args.get('estado')
        cidade_filtro = request.args.get('cidade')

        status_enum = _parse_enum_filter(StatusVagaEnum, status_filtro)

        periodo = request.args.get('periodo', 'mes')
        data_inicio_str = request.args.get('data_inicio')
        data_fim_str = request.args.get('data_fim')

        agora = datetime.utcnow()
        if periodo == 'hoje':
            data_inicio = agora.replace(hour=0, minute=0, second=0, microsecond=0)
            data_fim = agora
        elif periodo == 'semana':
            data_inicio = agora - timedelta(days=agora.weekday())
            data_fim = agora
        elif periodo == 'trimestre':
            trimestre_mes = ((agora.month - 1) // 3) * 3 + 1
            data_inicio = agora.replace(month=trimestre_mes, day=1, hour=0, minute=0, second=0, microsecond=0)
            data_fim = agora
        elif periodo == 'ano':
            data_inicio = agora.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0)
            data_fim = agora
        elif periodo == 'personalizado' and data_inicio_str and data_fim_str:
            data_inicio = datetime.fromisoformat(data_inicio_str)
            data_fim = datetime.fromisoformat(data_fim_str)
        else:
            data_inicio = agora.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            data_fim = agora

        # === Queries base ===
        vagas_query = Vaga.query.filter(db.or_(Vaga.empresa_id.in_(empresa_ids), Vaga.empresa_filial_id.in_(empresa_ids)))

        if empresa_filial_id:
            vagas_query = vagas_query.filter(Vaga.empresa_filial_id == empresa_filial_id)
        if responsavel_id:
            vagas_query = vagas_query.filter(Vaga.criado_por == responsavel_id)
        if area_filtro:
            vagas_query = vagas_query.filter(Vaga.area_atuacao == area_filtro)
        if status_enum:
            vagas_query = vagas_query.filter(Vaga.status == status_enum)
        elif status_filtro:
            vagas_query = vagas_query.filter(Vaga.status == status_filtro)
        if tipo_contrato_filtro:
            try:
                vagas_query = vagas_query.filter(Vaga.tipo_contrato == Vaga.tipo_contrato.type.enum_class(tipo_contrato_filtro))
            except Exception:
                vagas_query = vagas_query.filter(Vaga.tipo_contrato == tipo_contrato_filtro)
        
        if estado_filtro:
            vagas_query = vagas_query.filter(Vaga.estado == estado_filtro)
        if city := cidade_filtro:
            vagas_query = vagas_query.filter(Vaga.cidade == city)

        # === 1. Buscar Vagas em Batch ===
        vagas = vagas_query.all()
        vagas_ids = [v.id for v in vagas]

        # === 2. Buscar TODAS as Candidaturas com Candidatos em 1 única Query Batch ===
        if vagas_ids:
            candidaturas_todas = CandidatoVaga.query.options(
                joinedload(CandidatoVaga.candidato)
            ).filter(CandidatoVaga.vaga_id.in_(vagas_ids)).all()
        else:
            candidaturas_todas = []

        # Indexar candidaturas por vaga_id em memória
        candidaturas_por_vaga = defaultdict(list)
        for cv in candidaturas_todas:
            candidaturas_por_vaga[cv.vaga_id].append(cv)

        # === 3. Buscar TODAS as Etapas (Fluxo e Processo) em Batch ===
        fluxo_ids = list({v.fluxo_etapas_id for v in vagas if v.fluxo_etapas_id})
        if fluxo_ids:
            etapas_fluxo_todas = EtapaFluxoModelo.query.filter(
                EtapaFluxoModelo.fluxo_id.in_(fluxo_ids)
            ).order_by(EtapaFluxoModelo.ordem.asc()).all()
        else:
            etapas_fluxo_todas = []

        if vagas_ids:
            etapas_processo_todas = EtapaProcesso.query.filter(
                EtapaProcesso.vaga_id.in_(vagas_ids)
            ).order_by(EtapaProcesso.ordem.asc()).all()
        else:
            etapas_processo_todas = []

        etapas_por_fluxo = defaultdict(list)
        for e in etapas_fluxo_todas:
            etapas_por_fluxo[e.fluxo_id].append(e)

        etapas_por_vaga = defaultdict(list)
        for e in etapas_processo_todas:
            etapas_por_vaga[e.vaga_id].append(e)

        # === 7.1 Indicadores Gerais (100% em memória) ===
        total_vagas_abertas = sum(v.vagas_disponiveis or 1 for v in vagas if v.status == StatusVagaEnum.EM_ANDAMENTO)
        total_vagas_concluidas = sum(
            v.vagas_disponiveis or 1 for v in vagas
            if v.status == StatusVagaEnum.CONCLUIDA and v.data_atualizacao and data_inicio <= v.data_atualizacao <= data_fim
        )
        total_vagas_pausadas_canceladas = sum(
            v.vagas_disponiveis or 1 for v in vagas
            if v.status in [StatusVagaEnum.PAUSADA, StatusVagaEnum.CANCELADA] and v.data_atualizacao and data_inicio <= v.data_atualizacao <= data_fim
        )

        candidaturas_periodo = [
            cv for cv in candidaturas_todas
            if cv.data_inscricao and data_inicio <= cv.data_inscricao <= data_fim
        ]
        total_candidatos = len(candidaturas_periodo)

        contratacoes_periodo = [
            cv for cv in candidaturas_periodo
            if cv.status == StatusCandidatoEnum.CONTRATADO
        ]
        total_contratacoes = len(contratacoes_periodo)

        taxa_conversao = round((total_contratacoes / total_candidatos * 100), 2) if total_candidatos > 0 else 0

        contratados = [cv for cv in candidaturas_todas if cv.status == StatusCandidatoEnum.CONTRATADO]
        tempos = [
            (c.candidato.data_contratacao - c.data_inscricao).days
            for c in contratados
            if c.candidato and c.candidato.data_contratacao and c.data_inscricao
        ]
        tempo_medio_contratacao = round(sum(tempos) / len(tempos), 1) if tempos else 0

        salarios_mid = []
        for vaga in vagas:
            if vaga.salario_minimo is not None and vaga.salario_maximo is not None:
                salarios_mid.append((vaga.salario_minimo + vaga.salario_maximo) / 2)
            elif vaga.salario_minimo is not None:
                salarios_mid.append(vaga.salario_minimo)
            elif vaga.salario_maximo is not None:
                salarios_mid.append(vaga.salario_maximo)
        custo_por_contratacao = round((sum(salarios_mid) / max(total_contratacoes, 1)), 2) if salarios_mid else 0

        # === 7.2 Funil de Recrutamento + distribuição por etapa (100% em memória) ===
        funil_counts_temp = {}
        etapa_counts_temp = {}
        etapa_ordem_global_temp = {}
        etapa_nomes_por_chave = {}

        for vaga in vagas:
            candidaturas_vaga = candidaturas_por_vaga.get(vaga.id, [])
            if not candidaturas_vaga:
                continue

            if vaga.fluxo_etapas_id:
                etapas_ordenadas = etapas_por_fluxo.get(vaga.fluxo_etapas_id, [])
            else:
                etapas_ordenadas = etapas_por_vaga.get(vaga.id, [])

            etapa_map = {}
            primeira_etapa_nome = None

            for indice, etapa in enumerate(etapas_ordenadas):
                etapa_nome = etapa.titulo or (etapa.tipo_etapa.value if hasattr(etapa, 'tipo_etapa') and etapa.tipo_etapa else 'Etapa')
                etapa_map[etapa.id] = etapa_nome
                if primeira_etapa_nome is None:
                    primeira_etapa_nome = etapa_nome
                
                norm_key = normalizar_nome_etapa(etapa_nome)
                if norm_key:
                    etapa_ordem = etapa.ordem if getattr(etapa, 'ordem', None) is not None else indice + 1
                    if norm_key not in etapa_ordem_global_temp:
                        etapa_ordem_global_temp[norm_key] = etapa_ordem
                    else:
                        etapa_ordem_global_temp[norm_key] = min(etapa_ordem_global_temp[norm_key], etapa_ordem)
                    
                    funil_counts_temp.setdefault(norm_key, 0)
                    etapa_counts_temp.setdefault(norm_key, 0)
                    etapa_nomes_por_chave.setdefault(norm_key, {}).setdefault(etapa_nome, 0)
                    etapa_nomes_por_chave[norm_key][etapa_nome] += 1

            for candidatura in candidaturas_vaga:
                etapa_nome = candidatura.etapa_atual_nome

                if not etapa_nome and candidatura.etapa_atual_id in etapa_map:
                    etapa_nome = etapa_map.get(candidatura.etapa_atual_id)

                etapa_nome = etapa_nome or primeira_etapa_nome or 'Sem Etapa Configurada'

                norm_key = normalizar_nome_etapa(etapa_nome)
                if not norm_key:
                    norm_key = 'sem etapa configurada'
                    etapa_nome = 'Sem Etapa Configurada'

                if norm_key not in etapa_ordem_global_temp:
                    etapa_ordem_global_temp[norm_key] = 999
                
                funil_counts_temp[norm_key] = funil_counts_temp.get(norm_key, 0) + 1
                etapa_counts_temp[norm_key] = etapa_counts_temp.get(norm_key, 0) + 1
                etapa_nomes_por_chave.setdefault(norm_key, {}).setdefault(etapa_nome, 0)
                etapa_nomes_por_chave[norm_key][etapa_nome] += 10

        # Resolve canonical display names using original name frequencies
        canonical_names = {}
        for norm_key, original_names in etapa_nomes_por_chave.items():
            best_name = max(original_names.keys(), key=lambda k: original_names[k])
            canonical_names[norm_key] = best_name

        if 'sem etapa configurada' not in canonical_names:
            canonical_names['sem etapa configurada'] = 'Sem Etapa Configurada'

        # Build counts and orders using canonical display names
        funil_counts = {}
        etapa_counts = {}
        etapa_ordem_global = {}

        for norm_key, count in funil_counts_temp.items():
            canon_name = canonical_names.get(norm_key, norm_key)
            funil_counts[canon_name] = count

        for norm_key, count in etapa_counts_temp.items():
            canon_name = canonical_names.get(norm_key, norm_key)
            etapa_counts[canon_name] = count

        for norm_key, ordem in etapa_ordem_global_temp.items():
            canon_name = canonical_names.get(norm_key, norm_key)
            etapa_ordem_global[canon_name] = ordem

        nomes_funil_ordenados = sorted(
            funil_counts.keys(),
            key=lambda nome: (etapa_ordem_global.get(nome, 999), nome)
        )

        funil = {
            nome: funil_counts.get(nome, 0)
            for nome in nomes_funil_ordenados
        }

        candidatos_por_etapa = [
            {'nome': nome, 'valor': etapa_counts.get(nome, 0)}
            for nome in nomes_funil_ordenados
        ]

        # === 7.3 Indicadores por Vaga (100% em memória) ===
        indicadores_vagas = []
        for vaga in vagas:
            candidaturas_vaga = candidaturas_por_vaga.get(vaga.id, [])
            total_cands_vaga = len(candidaturas_vaga)
            candidatos_vaga = [cv.candidato for cv in candidaturas_vaga if cv.candidato]
            pretensoes = [c.pretensao_salarial for c in candidatos_vaga if c and c.pretensao_salarial is not None]
            pretensao_media = round(sum(pretensoes) / len(pretensoes), 2) if pretensoes else 0
            cancelados = len([cv for cv in candidaturas_vaga if cv.status in [StatusCandidatoEnum.CANCELADO, StatusCandidatoEnum.REPROVADO]])
            taxa_abandono = round((cancelados / total_cands_vaga) * 100, 2) if total_cands_vaga > 0 else 0
            tempos_vaga = [
                (cv.candidato.data_contratacao - cv.data_inscricao).days
                for cv in candidaturas_vaga
                if cv.status == StatusCandidatoEnum.CONTRATADO and cv.candidato and cv.candidato.data_contratacao and cv.data_inscricao
            ]
            tempo_medio_vaga = round(sum(tempos_vaga) / len(tempos_vaga), 1) if tempos_vaga else 0
            salario_ofertado = (
                ((vaga.salario_minimo or 0) + (vaga.salario_maximo or 0)) / 2
                if (vaga.salario_minimo is not None or vaga.salario_maximo is not None)
                else 0
            )

            indicadores_vagas.append({
                'vaga_id': vaga.id,
                'id': vaga.id,
                'titulo': vaga.titulo,
                'codigo': vaga.codigo,
                'area_atuacao': vaga.area_atuacao,
                'status': vaga.status.value if vaga.status else None,
                'data_publicacao': vaga.data_publicacao.isoformat() if vaga.data_publicacao else None,
                'total_candidatos': total_cands_vaga,
                'visualizacoes': vaga.total_visualizacoes or 0,
                'taxa_abandono': taxa_abandono,
                'tempo_medio': tempo_medio_vaga,
                'salario_ofertado': salario_ofertado,
                'pretensao_media': pretensao_media,
                'tipo_contrato': vaga.tipo_contrato.value if vaga.tipo_contrato else None,
                'empresa_filial_id': vaga.empresa_filial_id,
            })

        # === 7.4 Indicadores por Empresa / Filial (100% em memória) ===
        empresas_escopo_unidades = Empresa.query.filter(Empresa.id.in_(empresa_ids)).all() if empresa_ids else []
        empresas_lookup = {
            empresa.id: empresa
            for empresa in empresas_escopo_unidades
            if empresa
        }

        vagas_unidades = vagas
        filiais_stats = {}

        for emp in empresas_escopo_unidades:
            tipo_emp = getattr(getattr(emp, 'tipo', None), 'value', None) or (str(emp.tipo) if emp.tipo else None)
            emp_pai = getattr(emp, 'empresa_pai_id', None)
            filiais_stats[emp.id] = {
                'nome': (emp.nome_fantasia or emp.nome or emp.razao_social or f'Empresa {emp.id}'),
                'tipo': tipo_emp,
                'empresa_pai_id': emp_pai,
                'is_filial': bool(emp_pai or tipo_emp in ['FILIAL', 'UNIDADE']),
                'abertas': 0,
                'concluidas': 0,
                'pausadas': 0,
                'candidatos': 0,
                'contratacoes': 0,
                'tempos': [],
            }

        for vaga in vagas_unidades:
            target_empresa_id = vaga.empresa_filial_id if vaga.empresa_filial_id in filiais_stats else vaga.empresa_id
            if target_empresa_id not in filiais_stats:
                empresa_vaga = empresas_lookup.get(target_empresa_id) or Empresa.query.get(target_empresa_id)
                tipo_empresa = getattr(getattr(empresa_vaga, 'tipo', None), 'value', None) if empresa_vaga else None
                empresa_pai_id = getattr(empresa_vaga, 'empresa_pai_id', None) if empresa_vaga else None
                filiais_stats[target_empresa_id] = {
                    'nome': (
                        (empresa_vaga.nome_fantasia or empresa_vaga.nome or empresa_vaga.razao_social)
                        if empresa_vaga else f'Empresa {target_empresa_id}'
                    ),
                    'tipo': tipo_empresa,
                    'empresa_pai_id': empresa_pai_id,
                    'is_filial': bool(empresa_pai_id or tipo_empresa in ['FILIAL', 'UNIDADE']),
                    'abertas': 0,
                    'concluidas': 0,
                    'pausadas': 0,
                    'candidatos': 0,
                    'contratacoes': 0,
                    'tempos': [],
                }

            if vaga.status == StatusVagaEnum.EM_ANDAMENTO:
                filiais_stats[target_empresa_id]['abertas'] += (vaga.vagas_disponiveis or 1)
            elif vaga.status == StatusVagaEnum.CONCLUIDA:
                filiais_stats[target_empresa_id]['concluidas'] += (vaga.vagas_disponiveis or 1)
            elif vaga.status in [StatusVagaEnum.PAUSADA, StatusVagaEnum.CANCELADA]:
                filiais_stats[target_empresa_id]['pausadas'] += (vaga.vagas_disponiveis or 1)

            candidaturas_vaga = candidaturas_por_vaga.get(vaga.id, [])
            filiais_stats[target_empresa_id]['candidatos'] += len(candidaturas_vaga)

            for candidatura in candidaturas_vaga:
                if candidatura.status == StatusCandidatoEnum.CONTRATADO:
                    filiais_stats[target_empresa_id]['contratacoes'] += 1
                    if candidatura.candidato and candidatura.candidato.data_contratacao and candidatura.data_inscricao:
                        filiais_stats[target_empresa_id]['tempos'].append((candidatura.candidato.data_contratacao - candidatura.data_inscricao).days)

        vagas_por_unidade = []
        ranking_unidades = []
        for empresa_unidade_id, stats in filiais_stats.items():
            tempo_filial = round(sum(stats['tempos']) / len(stats['tempos']), 1) if stats['tempos'] else 0
            eficiencia = round((stats['contratacoes'] / max(stats['candidatos'], 1)) * 100, 2)
            vagas_por_unidade.append({
                'empresa_id': empresa_unidade_id,
                'filial_id': empresa_unidade_id,
                'nome': stats['nome'],
                'tipo': stats['tipo'],
                'empresa_pai_id': stats['empresa_pai_id'],
                'is_filial': stats['is_filial'],
                'abertas': stats['abertas'],
                'concluidas': stats['concluidas'],
                'pausadas': stats['pausadas'],
                'candidatos': stats['candidatos'],
                'contratacoes': stats['contratacoes'],
                'tempo_medio_contratacao': tempo_filial,
            })
            ranking_unidades.append({
                'id': empresa_unidade_id,
                'empresa_id': empresa_unidade_id,
                'nome': stats['nome'],
                'tipo': stats['tipo'],
                'empresa_pai_id': stats['empresa_pai_id'],
                'is_filial': stats['is_filial'],
                'contratacoes': stats['contratacoes'],
                'eficiencia': eficiencia,
                'tempo_medio': tempo_filial,
                'rating': min(5, max(1, round(eficiencia / 20)))
            })

        ranking_unidades.sort(key=lambda x: (x['contratacoes'], x['eficiencia']), reverse=True)

        # === 7.5 Indicadores de Desempenho da Equipe (100% em memória) ===
        analistas = Usuario.query.filter(
            Usuario.empresa_id.in_(empresa_ids),
            Usuario.tipo_usuario.in_([TipoUsuarioEnum.ANALISTA, TipoUsuarioEnum.ADMINISTRADOR_ATS, TipoUsuarioEnum.DECISOR]),
            Usuario.ativo == True
        ).all()
        if empresa_filial_id:
            analistas = [a for a in analistas if a.empresa_filial_id == empresa_filial_id]

        entrevistas_por_analista = defaultdict(int)
        if empresa_ids:
            try:
                entrevistas_counts = db.session.query(
                    Entrevista.entrevistador_id, func.count(Entrevista.id)
                ).filter(
                    Entrevista.empresa_id.in_(empresa_ids)
                ).group_by(Entrevista.entrevistador_id).all()
                for aid, cnt in entrevistas_counts:
                    if aid:
                        entrevistas_por_analista[aid] = cnt
            except Exception:
                pass

        desempenho_equipe = []
        for analista in analistas:
            vagas_analista = [v for v in vagas if v.criado_por == analista.id]
            candidaturas_analista = []
            for v in vagas_analista:
                candidaturas_analista.extend(candidaturas_por_vaga.get(v.id, []))

            total_candidatos_analista = len(candidaturas_analista)
            triagens = len([cv for cv in candidaturas_analista if cv.status != StatusCandidatoEnum.INSCRITO])
            aprovados = len([cv for cv in candidaturas_analista if cv.status in [StatusCandidatoEnum.APROVADO, StatusCandidatoEnum.CONTRATADO]])
            taxa_aprovacao = round((aprovados / max(total_candidatos_analista, 1)) * 100, 2)
            tempos_resposta = [
                (cv.data_atualizacao - cv.data_inscricao).days
                for cv in candidaturas_analista
                if cv.data_atualizacao and cv.data_inscricao
            ]
            sla_resposta = round(sum(tempos_resposta) / len(tempos_resposta), 1) if tempos_resposta else 0
            entrevistas_analista = entrevistas_por_analista.get(analista.id, 0)

            desempenho_equipe.append({
                'analista_id': analista.id,
                'id': analista.id,
                'nome': analista.nome,
                'analista': analista.nome,
                'vagas_gerenciando': len(vagas_analista),
                'vagas': len(vagas_analista),
                'triagens': triagens,
                'entrevistas_realizadas': entrevistas_analista,
                'entrevistas': entrevistas_analista,
                'sla_resposta': sla_resposta,
                'taxa_aprovacao': taxa_aprovacao,
            })

        # === 7.6 Evolução mensal (100% em memória) ===
        evolucao_mensal = []
        inicio_janela = (agora.replace(day=1, hour=0, minute=0, second=0, microsecond=0) - timedelta(days=150)).replace(day=1)
        
        ultima_etapa_por_vaga = {}
        for vaga in vagas:
            if vaga.fluxo_etapas_id:
                etapas = etapas_por_fluxo.get(vaga.fluxo_etapas_id, [])
                ultima_etapa = etapas[-1] if etapas else None
            else:
                etapas = etapas_por_vaga.get(vaga.id, [])
                ultima_etapa = etapas[-1] if etapas else None
            
            if ultima_etapa:
                ultima_etapa_nome = ultima_etapa.titulo or (ultima_etapa.tipo_etapa.value if hasattr(ultima_etapa, 'tipo_etapa') and ultima_etapa.tipo_etapa else 'Etapa Final')
                ultima_etapa_por_vaga[vaga.id] = ultima_etapa_nome
        
        for i in range(6):
            mes_inicio = (inicio_janela + timedelta(days=32 * i)).replace(day=1)
            proximo_mes = (mes_inicio + timedelta(days=32)).replace(day=1)

            inscricoes = len([
                cv for cv in candidaturas_todas
                if cv.data_inscricao and mes_inicio <= cv.data_inscricao < proximo_mes
            ])
            
            contratacoes = 0
            for vaga_id, ultima_etapa_nome in ultima_etapa_por_vaga.items():
                for cv in candidaturas_por_vaga.get(vaga_id, []):
                    if cv.etapa_atual_nome == ultima_etapa_nome:
                        data_evento = cv.data_atualizacao or cv.data_inscricao
                        if data_evento and data_evento.year == mes_inicio.year and data_evento.month == mes_inicio.month:
                            contratacoes += 1

            evolucao_mensal.append({
                'mes': mes_inicio.strftime('%b/%y'),
                'inscricoes': inscricoes,
                'contratacoes': contratacoes,
            })

        # Heatmap de atividade (100% em memória)
        heatmap_bins = {}
        for candidatura in candidaturas_periodo:
            if not candidatura.data_inscricao:
                continue
            dt = candidatura.data_inscricao
            chave = f"{dt.weekday()}-{dt.hour}"
            heatmap_bins[chave] = heatmap_bins.get(chave, 0) + 1

        heatmap_atividade = [
            {
                'dia': int(chave.split('-')[0]),
                'hora': int(chave.split('-')[1]),
                'valor': valor,
            }
            for chave, valor in heatmap_bins.items()
        ]

        # === Opções reais para filtros ===
        unidades_query = Empresa.query.filter(
            Empresa.empresa_pai_id == empresa_id,
            Empresa.status == 'ATIVA'
        )
        if empresa_filial_id:
            unidades_query = unidades_query.filter(Empresa.id == empresa_filial_id)
        unidades_filtro = [
            {
                'id': unidade.id,
                'nome': unidade.nome_fantasia or unidade.razao_social or f'Unidade {unidade.id}'
            }
            for unidade in unidades_query.order_by(Empresa.nome_fantasia.asc()).all()
        ]

        responsaveis_query = Usuario.query.filter(
            Usuario.empresa_id.in_(empresa_ids),
            Usuario.ativo == True,
            Usuario.tipo_usuario.in_([
                TipoUsuarioEnum.ADMINISTRADOR_ATS,
                TipoUsuarioEnum.ANALISTA,
                TipoUsuarioEnum.DECISOR,
            ])
        )
        if empresa_filial_id:
            responsaveis_query = responsaveis_query.filter(Usuario.empresa_filial_id == empresa_filial_id)
        responsaveis_filtro = [
            {
                'id': user.id,
                'nome': user.nome,
                'tipo_usuario': user.tipo_usuario.value if user.tipo_usuario else None,
            }
            for user in responsaveis_query.order_by(Usuario.nome.asc()).all()
        ]

        tipos_contrato = sorted({
            (v.tipo_contrato.value if hasattr(v.tipo_contrato, 'value') else str(v.tipo_contrato))
            for v in vagas if v.tipo_contrato
        })
        areas = sorted({v.area_atuacao for v in vagas if v.area_atuacao})
        estados = sorted({v.estado for v in vagas if v.estado})
        cidades = sorted({v.cidade for v in vagas if v.cidade})

        return jsonify({
            'indicadores_gerais': {
                'total_vagas_abertas': total_vagas_abertas,
                'total_vagas_concluidas': total_vagas_concluidas,
                'total_vagas_pausadas_canceladas': total_vagas_pausadas_canceladas,
                'total_candidatos_inscritos': total_candidatos,
                'total_contratacoes': total_contratacoes,
                'taxa_conversao': taxa_conversao,
                'tempo_medio_contratacao': tempo_medio_contratacao,
                'custo_por_contratacao': custo_por_contratacao,
            },
            'funil_recrutamento': funil,
            'candidatos_por_etapa': candidatos_por_etapa,
            'indicadores_vagas': indicadores_vagas,
            'vagas_recentes': sorted(indicadores_vagas, key=lambda x: x.get('data_publicacao') or '', reverse=True)[:15],
            'indicadores_filiais': {
                k: {
                    'nome': v['nome'],
                    'abertas': v['abertas'],
                    'concluidas': v['concluidas'],
                    'pausadas': v['pausadas'],
                    'candidatos': v['candidatos'],
                    'contratacoes': v['contratacoes'],
                    'tempo_medio_contratacao': round(sum(v['tempos']) / len(v['tempos']), 1) if v['tempos'] else 0,
                }
                for k, v in filiais_stats.items()
            },
            'vagas_por_unidade': vagas_por_unidade,
            'ranking_unidades': ranking_unidades,
            'desempenho_equipe': desempenho_equipe,
            'evolucao_mensal': evolucao_mensal,
            'heatmap_atividade': heatmap_atividade,
            'filtros_disponiveis': {
                'unidades': unidades_filtro,
                'responsaveis': responsaveis_filtro,
                'areas': areas,
                'tipos_contrato': tipos_contrato,
                'estados': estados,
                'cidades': cidades,
            },
            'filtros': {
                'periodo': periodo,
                'data_inicio': data_inicio.isoformat(),
                'data_fim': data_fim.isoformat(),
                'empresa_filial_id': empresa_filial_id,
                'responsavel_id': responsavel_id,
                'status': status_filtro,
                'area': area_filtro,
                'tipo_contrato': tipo_contrato_filtro,
                'estado': estado_filtro,
                'cidade': cidade_filtro,
            }
        }), 200

    except Exception as e:
        print(f"[DASHBOARD_ATS] Erro: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao gerar dashboard: {str(e)}'}), 500


@requer_autenticacao
@dashboard_ats_bp.route('/ats/dashboard/exportar', methods=['GET'])
def exportar_dashboard():
    """
    Exporta dados do dashboard em formato JSON (base para Excel/CSV) - doc.txt 7.6
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        if usuario.tipo_usuario not in [
            TipoUsuarioEnum.SUPERADMIN,
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR,
            TipoUsuarioEnum.CONVIDADO,
        ]:
            return jsonify({'erro': 'Acesso negado. Perfil sem permissão para exportar dashboard ATS.'}), 403

        from src.services.access_control_service import access_control_service
        scope = access_control_service.get_user_scope(usuario)
        
        empresa_id_param = request.args.get('empresa_id', type=int) or request.headers.get('X-Empresa-Id', type=int)
        
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN or scope.get('all_empresas'):
            if empresa_id_param and empresa_id_param > 0:
                empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id_param)
            elif usuario.empresa_id:
                empresa_ids = access_control_service.obter_descendentes_empresa(usuario.empresa_id)
            else:
                empresa_ids = [e.id for e in Empresa.query.all()]
        else:
            allowed_ids = set(scope.get('empresa_ids', []))
            if not allowed_ids:
                return jsonify({'erro': 'Usuário sem empresas atribuídas'}), 403
            
            if empresa_id_param and empresa_id_param in allowed_ids:
                descendentes = access_control_service.obter_descendentes_empresa(empresa_id_param)
                empresa_ids = [eid for eid in descendentes if eid in allowed_ids]
                if not empresa_ids:
                    empresa_ids = [empresa_id_param]
            else:
                empresa_ids = list(allowed_ids)
        
        empresa_filial_id = request.args.get('empresa_filial_id', type=int)
        if usuario_tem_escopo_unidade(usuario):
            if empresa_filial_id and empresa_filial_id != usuario.empresa_filial_id:
                return jsonify({'erro': 'Acesso negado para exportar outra filial'}), 403
            empresa_filial_id = usuario.empresa_filial_id

        vagas_query = Vaga.query.filter(db.or_(Vaga.empresa_id.in_(empresa_ids), Vaga.empresa_filial_id.in_(empresa_ids)))
        candidatos_query = Candidato.query.filter(Candidato.empresa_id.in_(empresa_ids))

        if empresa_filial_id:
            vagas_query = vagas_query.filter_by(empresa_filial_id=empresa_filial_id)
            candidatos_query = candidatos_query.join(Vaga, Candidato.vaga_id == Vaga.id).filter(Vaga.empresa_filial_id == empresa_filial_id)

        vagas = vagas_query.all()
        candidatos = candidatos_query.all()
        
        dados_exportacao = {
            'vagas': [v.to_dict() for v in vagas],
            'candidatos': [c.to_dict_resumido() for c in candidatos],
            'gerado_em': datetime.utcnow().isoformat(),
        }
        
        return jsonify(dados_exportacao), 200

    except Exception as e:
        return jsonify({'erro': f'Erro ao exportar: {str(e)}'}), 500
