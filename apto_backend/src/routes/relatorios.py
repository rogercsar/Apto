from flask import Blueprint, request, jsonify
from datetime import datetime, date, timedelta
from sqlalchemy import func, and_
from src.models import db, Paciente, Profissional, PlanoTerapeutico, MetaTerapeutica, ChecklistDiario, StatusMetaEnum, ChecklistResposta, Pergunta, TipoPerguntaEnum
from src.utils.auth_utils import requer_autenticacao, verificar_acesso_paciente

relatorios_bp = Blueprint('relatorios', __name__)

@relatorios_bp.route('/relatorios/dashboard', methods=['GET'])
@requer_autenticacao
def obter_dados_dashboard(usuario):
    """
    Obtém dados estatísticos para o dashboard (com multitenancy)
    ---
    tags:
      - Relatórios
    responses:
      200:
        description: Retorna resumo geral e distribuições
        schema:
          type: object
          properties:
            resumo:
              type: object
              properties:
                total_pacientes: { type: integer }
                total_profissionais: { type: integer }
                total_metas_ativas: { type: integer }
                registros_hoje: { type: integer }
            distribuicao_diagnosticos:
              type: array
              items:
                type: object
                properties:
                  diagnostico: { type: string }
                  count: { type: integer }
            distribuicao_metas:
              type: array
              items:
                type: object
                properties:
                  status: { type: string }
                  count: { type: integer }
    """
    try:
        from src.models import TipoUsuarioEnum
        
        # MULTITENANCY: Filtrar por empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            total_pacientes = Paciente.query.count()
            total_profissionais = Profissional.query.count()
            total_metas_ativas = MetaTerapeutica.query.filter_by(status=StatusMetaEnum.EM_ANDAMENTO).count()
            hoje = date.today()
            registros_hoje = ChecklistDiario.query.filter_by(data=hoje).count()

            diagnosticos = db.session.query(
                Paciente.diagnostico,
                func.count(Paciente.id).label('count')
            ).group_by(Paciente.diagnostico).all()

            metas_status = db.session.query(
                MetaTerapeutica.status,
                func.count(MetaTerapeutica.id).label('count')
            ).group_by(MetaTerapeutica.status).all()
        else:
            # ADMIN, PROFISSIONAL, RESPONSAVEL - apenas dados da sua empresa
            empresa_id = usuario.empresa_id
            
            total_pacientes = Paciente.query.filter_by(empresa_id=empresa_id).count()
            total_profissionais = Profissional.query.filter_by(empresa_id=empresa_id).count()
            total_metas_ativas = MetaTerapeutica.query.filter_by(
                status=StatusMetaEnum.EM_ANDAMENTO,
                empresa_id=empresa_id
            ).count()
            
            hoje = date.today()
            registros_hoje = ChecklistDiario.query.filter_by(
                data=hoje,
                empresa_id=empresa_id
            ).count()

            diagnosticos = db.session.query(
                Paciente.diagnostico,
                func.count(Paciente.id).label('count')
            ).filter(Paciente.empresa_id == empresa_id).group_by(Paciente.diagnostico).all()

            metas_status = db.session.query(
                MetaTerapeutica.status,
                func.count(MetaTerapeutica.id).label('count')
            ).filter(MetaTerapeutica.empresa_id == empresa_id).group_by(MetaTerapeutica.status).all()

        distribuicao_diagnosticos = [{'diagnostico': diag.value, 'count': count} for diag, count in diagnosticos]
        distribuicao_metas = [{'status': status.value, 'count': count} for status, count in metas_status]

        return jsonify({
            'resumo': {
                'total_pacientes': total_pacientes,
                'total_profissionais': total_profissionais,
                'total_metas_ativas': total_metas_ativas,
                'registros_hoje': registros_hoje
            },
            'distribuicao_diagnosticos': distribuicao_diagnosticos,
            'distribuicao_metas': distribuicao_metas
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@relatorios_bp.route('/relatorios/evolucao-meta/<int:meta_id>', methods=['GET'])
def obter_evolucao_meta(meta_id):
    """
    Obtém evolução de uma meta específica
    ---
    tags:
      - Relatórios
    parameters:
      - name: meta_id
        in: path
        type: integer
        required: true
        description: ID da meta
      - name: data_inicio
        in: query
        type: string
        format: date
        description: Data inicial (YYYY-MM-DD)
      - name: data_fim
        in: query
        type: string
        format: date
        description: Data final (YYYY-MM-DD)
    responses:
      200:
        description: Evolução da meta
        schema:
          type: object
          properties:
            evolucao:
              type: array
              items:
                type: object
                properties:
                  data: { type: string }
                  nota: { type: integer }
                  observacao: { type: string }
            estatisticas:
              type: object
              properties:
                total_registros: { type: integer }
                nota_media: { type: number }
                nota_maxima: { type: integer }
                nota_minima: { type: integer }
                tendencia: { type: string }
    """
    try:
        data_inicio = request.args.get('data_inicio')
        data_fim = request.args.get('data_fim')

        query = ChecklistDiario.query.filter_by(meta_id=meta_id)

        if data_inicio:
            query = query.filter(ChecklistDiario.data >= datetime.strptime(data_inicio, '%Y-%m-%d').date())
        if data_fim:
            query = query.filter(ChecklistDiario.data <= datetime.strptime(data_fim, '%Y-%m-%d').date())

        registros = query.order_by(ChecklistDiario.data).all()
        
        # Incluir dados das fórmulas calculadas
        dados_evolucao = []
        for r in registros:
            dados_registro = {
                'data': r.data.isoformat(), 
                'nota': r.nota, 
                'observacao': r.observacao,
                'formulas_calculadas': []
            }
            
            # Buscar fórmulas calculadas deste checklist
            for resposta in r.respostas:
                if resposta.pergunta and resposta.pergunta.tipo == TipoPerguntaEnum.FORMULA and resposta.resposta_calculada:
                    try:
                        valor_numerico = float(resposta.resposta_calculada)
                    except (ValueError, TypeError):
                        valor_numerico = None
                    
                    dados_registro['formulas_calculadas'].append({
                        'pergunta_id': resposta.pergunta_id,
                        'pergunta_texto': resposta.pergunta.texto,
                        'formula': resposta.pergunta.formula,
                        'valor_calculado': resposta.resposta_calculada,
                        'valor_numerico': valor_numerico
                    })
            
            dados_evolucao.append(dados_registro)

        if registros:
            notas = [r.nota for r in registros]
            estatisticas = {
                'total_registros': len(registros),
                'nota_media': round(sum(notas) / len(notas), 2),
                'nota_maxima': max(notas),
                'nota_minima': min(notas),
                'tendencia': 'crescente' if notas[-1] > notas[0] else 'decrescente' if notas[-1] < notas[0] else 'estável'
            }
        else:
            estatisticas = {
                'total_registros': 0,
                'nota_media': 0,
                'nota_maxima': 0,
                'nota_minima': 0,
                'tendencia': 'sem_dados'
            }

        return jsonify({'evolucao': dados_evolucao, 'estatisticas': estatisticas}), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@relatorios_bp.route('/relatorios/paciente/<int:paciente_id>/faltas', methods=['GET'])
@requer_autenticacao
def obter_estatisticas_faltas_paciente(usuario, paciente_id):
    """
    Obtém estatísticas de faltas/presenças de um paciente
    ---
    tags:
      - Relatórios
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
        description: ID do paciente
      - name: data_inicio
        in: query
        type: string
        format: date
        description: Data inicial (YYYY-MM-DD)
      - name: data_fim
        in: query
        type: string
        format: date
        description: Data final (YYYY-MM-DD)
    responses:
      200:
        description: Estatísticas de faltas do paciente
        schema:
          type: object
          properties:
            total_agendamentos: { type: integer }
            presencas: { type: integer }
            faltas: { type: integer }
            nao_informado: { type: integer }
            taxa_presenca: { type: number }
            taxa_falta: { type: number }
            evolucao_mensal:
              type: array
              items:
                type: object
                properties:
                  mes: { type: string }
                  presencas: { type: integer }
                  faltas: { type: integer }
                  nao_informado: { type: integer }
                  total: { type: integer }
            por_profissional:
              type: array
              items:
                type: object
                properties:
                  profissional_id: { type: integer }
                  profissional_nome: { type: string }
                  presencas: { type: integer }
                  faltas: { type: integer }
                  total: { type: integer }
      403:
        description: Acesso negado
    """
    try:
        from src.models import Agenda
        
        # Verificar acesso
        if not verificar_acesso_paciente(usuario, paciente_id):
            return jsonify({'erro': 'Acesso negado'}), 403
        
        paciente = Paciente.query.get_or_404(paciente_id)
        
        # Filtros de data
        data_inicio = request.args.get('data_inicio')
        data_fim = request.args.get('data_fim')
        
        query = Agenda.query.filter_by(paciente_id=paciente_id)
        
        if data_inicio:
            query = query.filter(Agenda.data_hora >= datetime.strptime(data_inicio, '%Y-%m-%d'))
        if data_fim:
            data_fim_dt = datetime.strptime(data_fim, '%Y-%m-%d').replace(hour=23, minute=59, second=59)
            query = query.filter(Agenda.data_hora <= data_fim_dt)
        
        agendamentos = query.order_by(Agenda.data_hora).all()
        
        # Estatísticas gerais
        total_agendamentos = len(agendamentos)
        presencas = len([a for a in agendamentos if a.presente == True])
        faltas = len([a for a in agendamentos if a.presente == False])
        nao_informado = len([a for a in agendamentos if a.presente is None])
        
        taxa_presenca = round((presencas / total_agendamentos * 100), 2) if total_agendamentos > 0 else 0
        taxa_falta = round((faltas / total_agendamentos * 100), 2) if total_agendamentos > 0 else 0
        
        # Evolução mensal
        evolucao_mensal = {}
        for agenda in agendamentos:
            mes_key = agenda.data_hora.strftime('%Y-%m')
            mes_label = agenda.data_hora.strftime('%m/%Y')
            
            if mes_key not in evolucao_mensal:
                evolucao_mensal[mes_key] = {
                    'mes': mes_label,
                    'presencas': 0,
                    'faltas': 0,
                    'nao_informado': 0,
                    'total': 0
                }
            
            evolucao_mensal[mes_key]['total'] += 1
            if agenda.presente == True:
                evolucao_mensal[mes_key]['presencas'] += 1
            elif agenda.presente == False:
                evolucao_mensal[mes_key]['faltas'] += 1
            else:
                evolucao_mensal[mes_key]['nao_informado'] += 1
        
        evolucao_mensal_list = sorted(evolucao_mensal.values(), key=lambda x: x['mes'])
        
        # Por profissional
        por_profissional = {}
        for agenda in agendamentos:
            prof_id = agenda.profissional_id
            if prof_id not in por_profissional:
                por_profissional[prof_id] = {
                    'profissional_id': prof_id,
                    'profissional_nome': agenda.profissional.nome if agenda.profissional else 'N/A',
                    'presencas': 0,
                    'faltas': 0,
                    'total': 0
                }
            
            por_profissional[prof_id]['total'] += 1
            if agenda.presente == True:
                por_profissional[prof_id]['presencas'] += 1
            elif agenda.presente == False:
                por_profissional[prof_id]['faltas'] += 1
        
        por_profissional_list = list(por_profissional.values())
        
        return jsonify({
            'total_agendamentos': total_agendamentos,
            'presencas': presencas,
            'faltas': faltas,
            'nao_informado': nao_informado,
            'taxa_presenca': taxa_presenca,
            'taxa_falta': taxa_falta,
            'evolucao_mensal': evolucao_mensal_list,
            'por_profissional': por_profissional_list
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@relatorios_bp.route('/relatorios/paciente/<int:paciente_id>', methods=['GET'])
@requer_autenticacao
def obter_relatorio_paciente(usuario, paciente_id):
    """
    Obtém relatório completo de um paciente (com verificação de acesso)
    ---
    tags:
      - Relatórios
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
        description: ID do paciente
    responses:
      200:
        description: Relatório do paciente
      403:
        description: Acesso negado
    """
    try:
        # Verificar se usuário tem acesso a este paciente
        if not verificar_acesso_paciente(usuario, paciente_id):
            return jsonify({'erro': 'Acesso negado a este paciente'}), 403
        
        paciente = Paciente.query.get_or_404(paciente_id)
        planos = PlanoTerapeutico.query.filter_by(paciente_id=paciente_id).all()
        metas_ids = [meta.id for plano in planos for meta in plano.metas_terapeuticas]
        metas = MetaTerapeutica.query.filter(MetaTerapeutica.id.in_(metas_ids)).all() if metas_ids else []

        data_limite = date.today() - timedelta(days=30)
        registros_recentes = db.session.query(ChecklistDiario).join(MetaTerapeutica).join(PlanoTerapeutico).filter(
            PlanoTerapeutico.paciente_id == paciente_id,
            ChecklistDiario.data >= data_limite
        ).order_by(ChecklistDiario.data.desc()).all()
        
        print(f"[RELATORIO DEBUG] Query retornou {len(registros_recentes)} registros recentes")
        for r in registros_recentes:
            print(f"[RELATORIO DEBUG] ID: {r.id}, data from DB: {r.data} (type: {type(r.data).__name__})")

        total_metas = len(metas)
        metas_concluidas = len([m for m in metas if m.status == StatusMetaEnum.CONCLUIDA])
        metas_ativas = total_metas - metas_concluidas

        # Corrige erro de soma entre int e NoneType
        notas_recentes = [r.nota if r.nota is not None else 0 for r in registros_recentes]
        media_notas_recentes = round(sum(notas_recentes) / len(notas_recentes), 2) if notas_recentes else 0


        evolucao_por_meta = {}
        kpis_por_meta = {}
        # Buscar todas as perguntas do tipo PERCENTUAL/FORMULA dos formulários das metas do paciente
        perguntas_percentual = set()
        for meta in metas:
            for formulario in getattr(meta, 'formularios', []):
                for pergunta in getattr(formulario, 'perguntas', []):
                    if pergunta.tipo.value in ('PERCENTUAL', 'FORMULA'):
                        perguntas_percentual.add((pergunta.id, pergunta.texto))

        perguntas_percentual = sorted(perguntas_percentual, key=lambda x: x[0])  # ordenar por id

        # Novo: Agregar respostas_calculadas globais por data
        respostas_calculadas_globais = {}
        for meta in metas:
            registros_meta = [r for r in registros_recentes if r.meta_id == meta.id]
            if registros_meta:
                registros_detalhados = []
                kpis = {}
                for r in sorted(registros_meta, key=lambda x: x.data):
                    print(f"[RELATORIO DEBUG] Registro ID: {r.id}, data raw: {r.data} (type: {type(r.data)})")
                    registro_detalhado = {
                        'data': r.data.isoformat(), 
                        'nota': r.nota,
                        'formulas_calculadas': []
                    }
                    data_str = r.data.isoformat()
                    print(f"[RELATORIO DEBUG] data_str (isoformat): {data_str}")
                    if data_str not in respostas_calculadas_globais:
                        respostas_calculadas_globais[data_str] = {}
                    for pergunta_id, pergunta_texto in perguntas_percentual:
                        # Procurar resposta_calculada para essa pergunta e checklist
                        valor = None
                        formulario_id = None
                        formulario_nome = None
                        for resposta in r.respostas:
                            if resposta.pergunta_id == pergunta_id and resposta.resposta_calculada is not None:
                                try:
                                    valor = float(resposta.resposta_calculada)
                                except (ValueError, TypeError):
                                    valor = None
                                # Pega o id e nome do formulário da pergunta
                                if resposta.pergunta and hasattr(resposta.pergunta, 'formulario_id'):
                                    formulario_id = resposta.pergunta.formulario_id
                                if resposta.pergunta and hasattr(resposta.pergunta, 'formulario') and resposta.pergunta.formulario:
                                    formulario_nome = getattr(resposta.pergunta.formulario, 'nome', None)
                                break
                        # Só adiciona se valor não for None
                        if valor is not None:
                            respostas_calculadas_globais[data_str][pergunta_texto] = {
                                'valor': valor,
                                'formulario_id': formulario_id,
                                'formulario_nome': formulario_nome
                            }
                    # Preencher formulas_calculadas para compatibilidade com frontend antigo
                    for resposta in r.respostas:
                        if resposta.pergunta and resposta.resposta_calculada and resposta.pergunta.tipo.value in ('FORMULA', 'PERCENTUAL'):
                            try:
                                valor_numerico = float(resposta.resposta_calculada)
                            except (ValueError, TypeError):
                                valor_numerico = None
                            registro_detalhado['formulas_calculadas'].append({
                                'pergunta_id': resposta.pergunta_id,
                                'pergunta_texto': resposta.pergunta.texto,
                                'formula': resposta.pergunta.formula,
                                'valor_calculado': resposta.resposta_calculada,
                                'valor_numerico': valor_numerico
                            })
                            nome_kpi = resposta.pergunta.texto or f"Pergunta {resposta.pergunta_id}"
                            kpis[nome_kpi] = valor_numerico
                    registros_detalhados.append(registro_detalhado)
                evolucao_por_meta[meta.id] = {
                    'meta_descricao': meta.descricao,
                    'registros': registros_detalhados
                }
                kpis_por_meta[meta.id] = {
                    'meta_descricao': meta.descricao,
                    'kpis': kpis
                }

        # Converter para lista de objetos para facilitar o frontend
        respostas_calculadas_globais_list = []
        for data_str, indices in sorted(respostas_calculadas_globais.items()):
            respostas_calculadas_globais_list.append({
                'data': data_str,
                'indices': indices
            })

        return jsonify({
            'paciente': paciente.to_dict(),
            'resumo': {
                'total_planos': len(planos),
                'total_metas': total_metas,
                'metas_ativas': metas_ativas,
                'metas_concluidas': metas_concluidas,
                'registros_ultimos_30_dias': len(registros_recentes),
                'media_notas_recentes': media_notas_recentes
            },
            'evolucao_por_meta': evolucao_por_meta,
            'kpis_por_meta': kpis_por_meta,
            'respostas_calculadas_globais': respostas_calculadas_globais_list
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@relatorios_bp.route('/relatorios/profissional/<int:profissional_id>', methods=['GET'])
def obter_relatorio_profissional(profissional_id):
    """
    Obtém relatório de atividades de um profissional
    ---
    tags:
      - Relatórios
    parameters:
      - name: profissional_id
        in: path
        type: integer
        required: true
        description: ID do profissional
    responses:
      200:
        description: Relatório do profissional
    """
    try:
        profissional = Profissional.query.get_or_404(profissional_id)
        planos = PlanoTerapeutico.query.filter_by(profissional_id=profissional_id).all()
        pacientes_ids = [plano.paciente_id for plano in planos]
        pacientes = Paciente.query.filter(Paciente.id.in_(pacientes_ids)).all() if pacientes_ids else []

        metas_ids = [meta.id for plano in planos for meta in plano.metas_terapeuticas]
        metas = MetaTerapeutica.query.filter(MetaTerapeutica.id.in_(metas_ids)).all() if metas_ids else []

        distribuicao_diagnosticos = {}
        for paciente in pacientes:
            diag = paciente.diagnostico.value
            distribuicao_diagnosticos[diag] = distribuicao_diagnosticos.get(diag, 0) + 1

        total_metas = len(metas)
        metas_concluidas = len([m for m in metas if m.status == StatusMetaEnum.CONCLUIDA])

        return jsonify({
            'profissional': profissional.to_dict(),
            'resumo': {
                'total_pacientes': len(pacientes),
                'total_planos': len(planos),
                'total_metas': total_metas,
                'metas_concluidas': metas_concluidas,
                'taxa_conclusao': round((metas_concluidas / total_metas * 100), 2) if total_metas > 0 else 0
            },
            'distribuicao_diagnosticos': [{'diagnostico': diag, 'count': count} for diag, count in distribuicao_diagnosticos.items()]
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@relatorios_bp.route('/relatorios/periodo', methods=['GET'])
def obter_relatorio_periodo():
    """
    Obtém relatório de um período específico
    ---
    tags:
      - Relatórios
    parameters:
      - name: data_inicio
        in: query
        type: string
        format: date
        required: true
        description: Data inicial (YYYY-MM-DD)
      - name: data_fim
        in: query
        type: string
        format: date
        required: true
        description: Data final (YYYY-MM-DD)
    responses:
      200:
        description: Relatório do período
    """
    try:
        data_inicio = request.args.get('data_inicio')
        data_fim = request.args.get('data_fim')

        if not data_inicio or not data_fim:
            return jsonify({'erro': 'data_inicio e data_fim são obrigatórios'}), 400

        data_inicio_obj = datetime.strptime(data_inicio, '%Y-%m-%d').date()
        data_fim_obj = datetime.strptime(data_fim, '%Y-%m-%d').date()

        registros = ChecklistDiario.query.filter(
            and_(ChecklistDiario.data >= data_inicio_obj, ChecklistDiario.data <= data_fim_obj)
        ).all()

        registros_por_data = {}
        formulas_por_data = {}
        
        for r in registros:
            data_str = r.data.isoformat()
            registros_por_data.setdefault(data_str, []).append(r.nota)
            
            # Coletar fórmulas calculadas por data
            formulas_do_dia = []
            for resposta in r.respostas:
                if resposta.pergunta and resposta.pergunta.tipo == TipoPerguntaEnum.FORMULA and resposta.resposta_calculada:
                    try:
                        valor_numerico = float(resposta.resposta_calculada)
                    except (ValueError, TypeError):
                        valor_numerico = None
                    
                    formulas_do_dia.append({
                        'pergunta_id': resposta.pergunta_id,
                        'pergunta_texto': resposta.pergunta.texto,
                        'formula': resposta.pergunta.formula,
                        'valor_calculado': resposta.resposta_calculada,
                        'valor_numerico': valor_numerico
                    })
            
            if formulas_do_dia:
                formulas_por_data[data_str] = formulas_do_dia

        evolucao_diaria = []
        for d, notas in sorted(registros_por_data.items()):
            evolucao_dia = {
                'data': d, 
                'media_notas': round(sum(notas) / len(notas), 2), 
                'total_registros': len(notas),
                'formulas_calculadas': formulas_por_data.get(d, [])
            }
            evolucao_diaria.append(evolucao_dia)

        if registros:
            todas_notas = [r.nota for r in registros]
            estatisticas = {
                'total_registros': len(registros),
                'media_geral': round(sum(todas_notas) / len(todas_notas), 2),
                'nota_maxima': max(todas_notas),
                'nota_minima': min(todas_notas)
            }
        else:
            estatisticas = {'total_registros': 0, 'media_geral': 0, 'nota_maxima': 0, 'nota_minima': 0}

        return jsonify({
            'periodo': {'data_inicio': data_inicio, 'data_fim': data_fim},
            'evolucao_diaria': evolucao_diaria,
            'estatisticas': estatisticas
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@relatorios_bp.route('/relatorios/formulas/<int:meta_id>', methods=['GET'])
def obter_relatorio_formulas(meta_id):
    """
    Obtém relatório das fórmulas calculadas de uma meta específica
    ---
    tags:
      - Relatórios
    parameters:
      - name: meta_id
        in: path
        type: integer
        required: true
        description: ID da meta
      - name: data_inicio
        in: query
        type: string
        format: date
        description: Data inicial (YYYY-MM-DD)
      - name: data_fim
        in: query
        type: string
        format: date
        description: Data final (YYYY-MM-DD)
    responses:
      200:
        description: Relatório das fórmulas calculadas
        schema:
          type: object
          properties:
            meta_id: { type: integer }
            meta_descricao: { type: string }
            formulas_calculadas:
              type: array
              items:
                type: object
                properties:
                  pergunta_id: { type: integer }
                  pergunta_texto: { type: string }
                  formula: { type: string }
                  valores_calculados:
                    type: array
                    items:
                      type: object
                      properties:
                        data: { type: string }
                        valor_calculado: { type: string }
                        checklist_id: { type: integer }
            estatisticas_formulas:
              type: object
              properties:
                total_formulas: { type: integer }
                formulas_com_dados: { type: integer }
                media_por_formula:
                  type: array
                  items:
                    type: object
                    properties:
                      pergunta_id: { type: integer }
                      media_valor: { type: number }
    """
    try:
        data_inicio = request.args.get('data_inicio')
        data_fim = request.args.get('data_fim')

        # Buscar a meta
        meta = MetaTerapeutica.query.get_or_404(meta_id)
        
        # Buscar checklists da meta
        query = ChecklistDiario.query.filter_by(meta_id=meta_id)
        
        if data_inicio:
            query = query.filter(ChecklistDiario.data >= datetime.strptime(data_inicio, '%Y-%m-%d').date())
        if data_fim:
            query = query.filter(ChecklistDiario.data <= datetime.strptime(data_fim, '%Y-%m-%d').date())
        
        checklists = query.order_by(ChecklistDiario.data).all()
        
        # Buscar todas as perguntas do tipo FORMULA dos formulários da meta
        perguntas_formula = []
        for formulario in meta.formularios:
            perguntas_formula.extend([
                p for p in formulario.perguntas 
                if p.tipo == TipoPerguntaEnum.FORMULA
            ])
        
        # Organizar dados das fórmulas
        formulas_calculadas = []
        for pergunta in perguntas_formula:
            valores_calculados = []
            
            # Buscar respostas calculadas desta pergunta
            for checklist in checklists:
                resposta = next(
                    (r for r in checklist.respostas if r.pergunta_id == pergunta.id), 
                    None
                )
                
                if resposta and resposta.resposta_calculada:
                    try:
                        valor_numerico = float(resposta.resposta_calculada)
                        valores_calculados.append({
                            'data': checklist.data.isoformat(),
                            'valor_calculado': resposta.resposta_calculada,
                            'valor_numerico': valor_numerico,
                            'checklist_id': checklist.id
                        })
                    except (ValueError, TypeError):
                        valores_calculados.append({
                            'data': checklist.data.isoformat(),
                            'valor_calculado': resposta.resposta_calculada,
                            'valor_numerico': None,
                            'checklist_id': checklist.id
                        })
            
            formulas_calculadas.append({
                'pergunta_id': pergunta.id,
                'pergunta_texto': pergunta.texto,
                'formula': pergunta.formula,
                'valores_calculados': valores_calculados
            })
        
        # Calcular estatísticas das fórmulas
        estatisticas_formulas = {
            'total_formulas': len(perguntas_formula),
            'formulas_com_dados': len([f for f in formulas_calculadas if f['valores_calculados']]),
            'media_por_formula': []
        }
        
        for formula_data in formulas_calculadas:
            valores_numericos = [
                v['valor_numerico'] for v in formula_data['valores_calculados'] 
                if v['valor_numerico'] is not None
            ]
            
            if valores_numericos:
                media = round(sum(valores_numericos) / len(valores_numericos), 2)
                estatisticas_formulas['media_por_formula'].append({
                    'pergunta_id': formula_data['pergunta_id'],
                    'media_valor': media,
                    'total_registros': len(valores_numericos)
                })
        
        return jsonify({
            'meta_id': meta_id,
            'meta_descricao': meta.descricao,
            'formulas_calculadas': formulas_calculadas,
            'estatisticas_formulas': estatisticas_formulas
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@relatorios_bp.route('/relatorios/formulas/evolucao/<int:pergunta_id>', methods=['GET'])
def obter_evolucao_formula(pergunta_id):
    """
    Obtém evolução de uma fórmula específica ao longo do tempo
    ---
    tags:
      - Relatórios
    parameters:
      - name: pergunta_id
        in: path
        type: integer
        required: true
        description: ID da pergunta (fórmula)
      - name: data_inicio
        in: query
        type: string
        format: date
        description: Data inicial (YYYY-MM-DD)
      - name: data_fim
        in: query
        type: string
        format: date
        description: Data final (YYYY-MM-DD)
    responses:
      200:
        description: Evolução da fórmula
    """
    try:
        data_inicio = request.args.get('data_inicio')
        data_fim = request.args.get('data_fim')
        
        # Buscar a pergunta
        pergunta = Pergunta.query.get_or_404(pergunta_id)
        
        if pergunta.tipo != TipoPerguntaEnum.FORMULA:
            return jsonify({'erro': 'Pergunta não é do tipo fórmula'}), 400
        
        # Buscar respostas calculadas
        query = db.session.query(ChecklistResposta).join(ChecklistDiario).filter(
            ChecklistResposta.pergunta_id == pergunta_id,
            ChecklistResposta.resposta_calculada.isnot(None)
        )
        
        if data_inicio:
            query = query.filter(ChecklistDiario.data >= datetime.strptime(data_inicio, '%Y-%m-%d').date())
        if data_fim:
            query = query.filter(ChecklistDiario.data <= datetime.strptime(data_fim, '%Y-%m-%d').date())
        
        respostas = query.order_by(ChecklistDiario.data).all()
        
        # Organizar dados de evolução
        evolucao = []
        valores_numericos = []
        
        for resposta in respostas:
            try:
                valor_numerico = float(resposta.resposta_calculada)
                valores_numericos.append(valor_numerico)
            except (ValueError, TypeError):
                valor_numerico = None
            
            evolucao.append({
                'data': resposta.checklist.data.isoformat(),
                'valor_calculado': resposta.resposta_calculada,
                'valor_numerico': valor_numerico,
                'checklist_id': resposta.checklist_id,
                'meta_id': resposta.checklist.meta_id,
                'meta_descricao': resposta.checklist.meta.descricao if resposta.checklist.meta else None
            })
        
        # Calcular estatísticas
        estatisticas = {
            'total_registros': len(evolucao),
            'formula': pergunta.formula,
            'pergunta_texto': pergunta.texto
        }
        
        if valores_numericos:
            estatisticas.update({
                'media': round(sum(valores_numericos) / len(valores_numericos), 2),
                'maximo': max(valores_numericos),
                'minimo': min(valores_numericos),
                'tendencia': 'crescente' if len(valores_numericos) > 1 and valores_numericos[-1] > valores_numericos[0] else 'decrescente' if len(valores_numericos) > 1 and valores_numericos[-1] < valores_numericos[0] else 'estável'
            })
        else:
            estatisticas.update({
                'media': 0,
                'maximo': 0,
                'minimo': 0,
                'tendencia': 'sem_dados'
            })
        
        return jsonify({
            'pergunta': pergunta.to_dict(),
            'evolucao': evolucao,
            'estatisticas': estatisticas
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500
