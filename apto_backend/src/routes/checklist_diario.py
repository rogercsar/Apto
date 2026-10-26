from flask import Blueprint, request, jsonify
from datetime import datetime, date
from sqlalchemy.orm import joinedload
from src.models import db, ChecklistDiario, MetaTerapeutica, ChecklistResposta, Pergunta, TipoPerguntaEnum, PlanoTerapeutico, TipoUsuarioEnum
from src.utils.auth_utils import obter_usuario_do_token, obter_pacientes_autorizados

checklist_diario_bp = Blueprint('checklist_diario', __name__)

# --------------------------
# Listagens
# --------------------------
@checklist_diario_bp.route('/checklists-diarios/resumo', methods=['GET'])
def listar_checklists_resumo():
    """
    Endpoint otimizado para grid - retorna apenas dados essenciais sem respostas
    Muito mais rápido para listagem
    """
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Query otimizada - sem carregar respostas
        query = db.session.query(
            ChecklistDiario.id,
            ChecklistDiario.data,
            ChecklistDiario.nota,
            ChecklistDiario.observacao,
            ChecklistDiario.meta_id,
            ChecklistDiario.formulario_id,
            MetaTerapeutica.descricao.label('meta_descricao'),
            PlanoTerapeutico.paciente_id,
        ).join(MetaTerapeutica, ChecklistDiario.meta_id == MetaTerapeutica.id)\
         .join(PlanoTerapeutico, MetaTerapeutica.plano_id == PlanoTerapeutico.id)
        
        query = query.filter(ChecklistDiario.empresa_id == usuario.empresa_id)
        
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            pacientes_autorizados = obter_pacientes_autorizados(usuario)
            if not pacientes_autorizados:
                return jsonify([]), 200
            query = query.filter(PlanoTerapeutico.paciente_id.in_(pacientes_autorizados))
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            query = query.filter(PlanoTerapeutico.paciente_id == usuario.paciente_id)
        
        resultados = query.all()
        
        # Buscar nomes dos pacientes em uma única query
        paciente_ids = list(set([r.paciente_id for r in resultados]))
        from src.models import Paciente
        pacientes = {p.id: p.nome for p in Paciente.query.filter(Paciente.id.in_(paciente_ids)).all()}
        
        # Montar resposta otimizada
        checklists = []
        for r in resultados:
            checklists.append({
                'id': r.id,
                'data': r.data.isoformat() if r.data else None,
                'nota': r.nota,
                'observacao': r.observacao,
                'meta_id': r.meta_id,
                'meta_descricao': r.meta_descricao,
                'paciente_id': r.paciente_id,
                'paciente_nome': pacientes.get(r.paciente_id, 'N/A'),
                'formulario_id': r.formulario_id
            })
        
        print(f"[CHECKLIST RESUMO] Usuário {usuario.id} - Retornando {len(checklists)} registros (otimizado)")
        return jsonify(checklists), 200
        
    except Exception as e:
        print(f"[CHECKLIST RESUMO] Erro: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

@checklist_diario_bp.route('/checklists-diarios', methods=['GET'])
def listar_checklists():
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Filtrar por empresa e role do usuário
        # OTIMIZADO: eager loading das relações para evitar N+1 queries
        query = ChecklistDiario.query.options(
            joinedload(ChecklistDiario.meta).joinedload(MetaTerapeutica.plano),
            joinedload(ChecklistDiario.formulario),
            joinedload(ChecklistDiario.respostas)
        ).join(MetaTerapeutica).join(PlanoTerapeutico)
        
        # MULTITENANCY: Filtrar por empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            query = query.filter(ChecklistDiario.empresa_id == usuario.empresa_id)
        
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            # Profissional vê checklists de qualquer profissional, mas apenas dos pacientes que ele atende
            pacientes_autorizados = obter_pacientes_autorizados(usuario)
            if not pacientes_autorizados:
                return jsonify([]), 200
            query = query.filter(PlanoTerapeutico.paciente_id.in_(pacientes_autorizados))
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            # Responsável vê apenas checklists de metas dos planos do seu paciente
            query = query.filter(PlanoTerapeutico.paciente_id == usuario.paciente_id)
        
        checklists = query.all()
        print(f"[CHECKLIST] Usuário {usuario.id} (role={usuario.tipo_usuario.value}) - Retornando {len(checklists)} checklists (otimizado com eager loading)")
        return jsonify([c.to_dict() for c in checklists]), 200
    except Exception as e:
        print(f"[CHECKLIST] Erro em listar_checklists: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@checklist_diario_bp.route('/checklists-diarios/<int:checklist_id>', methods=['GET'])
def obter_checklist(checklist_id):
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # OTIMIZADO: eager loading para evitar N+1 queries ao acessar perguntas
        # MULTITENANCY: Filtrar por empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            checklist = ChecklistDiario.query.options(
                joinedload(ChecklistDiario.meta).joinedload(MetaTerapeutica.plano),
                joinedload(ChecklistDiario.formulario),
                joinedload(ChecklistDiario.respostas).joinedload(ChecklistResposta.pergunta)
            ).filter_by(id=checklist_id).first()
        else:
            checklist = ChecklistDiario.query.options(
                joinedload(ChecklistDiario.meta).joinedload(MetaTerapeutica.plano),
                joinedload(ChecklistDiario.formulario),
                joinedload(ChecklistDiario.respostas).joinedload(ChecklistResposta.pergunta)
            ).filter_by(id=checklist_id, empresa_id=usuario.empresa_id).first()
        
        if not checklist:
            return jsonify({'erro': 'Checklist não encontrado ou acesso negado'}), 404
        
        # Verificar permissão de acesso
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if not checklist.meta or not checklist.meta.plano or checklist.meta.plano.profissional_id != usuario.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if not checklist.meta or not checklist.meta.plano or checklist.meta.plano.paciente_id != usuario.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        # Retornar com perguntas completas (para edição)
        return jsonify(checklist.to_dict_com_perguntas()), 200
    except Exception as e:
        print(f"[CHECKLIST] Erro em obter_checklist: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@checklist_diario_bp.route('/checklists-diarios/meta/<int:meta_id>', methods=['GET'])
def listar_checklists_por_meta(meta_id):
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Verificar acesso à meta (MULTITENANCY)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            meta = MetaTerapeutica.query.filter_by(id=meta_id).first()
        else:
            meta = MetaTerapeutica.query.filter_by(id=meta_id, empresa_id=usuario.empresa_id).first()
        
        if not meta:
            return jsonify({'erro': 'Meta não encontrada'}), 404
        
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if not meta.plano or meta.plano.profissional_id != usuario.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if not meta.plano or meta.plano.paciente_id != usuario.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        # MULTITENANCY: Filtrar por empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            checklists = ChecklistDiario.query.filter_by(meta_id=meta_id).order_by(ChecklistDiario.data.desc()).all()
        else:
            checklists = ChecklistDiario.query.filter_by(
                meta_id=meta_id, 
                empresa_id=usuario.empresa_id
            ).order_by(ChecklistDiario.data.desc()).all()
        
        return jsonify([c.to_dict() for c in checklists]), 200
    except Exception as e:
        print(f"[CHECKLIST] Erro em listar_checklists_por_meta: {str(e)}")
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Criação de checklist
# --------------------------
@checklist_diario_bp.route('/checklists-diarios', methods=['POST'])
def criar_checklist():
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        dados = request.get_json()
        meta_id = dados.get('meta_id')
        nota = dados.get('nota')
        observacao = dados.get('observacao')
        respostas_dict = dados.get('respostas', {})  # {pergunta_id: resposta}

        # Validações
        if not meta_id:
            return jsonify({'erro': 'ID da meta é obrigatório'}), 400

        # MULTITENANCY: Buscar meta (SUPERADMIN pode acessar qualquer empresa)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            meta = MetaTerapeutica.query.filter_by(id=meta_id).first()
        else:
            meta = MetaTerapeutica.query.filter_by(id=meta_id, empresa_id=usuario.empresa_id).first()
        
        if not meta:
            return jsonify({'erro': 'Meta terapêutica não encontrada ou acesso negado'}), 404
        
        # Verificar permissão de acesso
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            # Profissional só pode criar registros para pacientes que ele atende
            pacientes_autorizados = obter_pacientes_autorizados(usuario)
            if not meta.plano or meta.plano.paciente_id not in pacientes_autorizados:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if not meta.plano or meta.plano.paciente_id != usuario.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403

        # Data
        data_checklist = date.today()
        if dados.get('data'):
            try:
                # Parse a data como string
                data_str = dados['data'].strip()
                data_checklist = datetime.strptime(data_str, '%Y-%m-%d').date()
            except ValueError as e:
                return jsonify({'erro': f'Formato de data inválido. Use YYYY-MM-DD. Recebido: {dados.get("data")}'}), 400

        # Identificar formulário selecionado (pode ser None para registros descritivos)
        formulario_id = dados.get('formulario_id')
        formulario = None
        if formulario_id:
            formulario = next((f for f in meta.formularios if f.id == int(formulario_id)), None)
            if not formulario:
                return jsonify({'erro': 'Formulário selecionado não encontrado na meta'}), 400

        # Se tem formulário, validar respostas obrigatórias
        if formulario:
            # Criar checklist temporário para validação
            checklist_temp = ChecklistDiario(meta_id=meta_id, data=data_checklist, nota=nota, observacao=observacao, empresa_id=usuario.empresa_id)
            checklist_temp.meta = meta
            
            # Validar respostas obrigatórias APENAS do formulário selecionado
            valido, mensagem = checklist_temp.validar_respostas(respostas_dict, formulario=formulario)
            if not valido:
                return jsonify({'erro': mensagem}), 400

        # Criar checklist com empresa_id
        descricao_sessao = dados.get('descricao_sessao', '')
        checklist = ChecklistDiario(
            meta_id=meta_id, 
            data=data_checklist, 
            nota=nota, 
            observacao=observacao, 
            descricao_sessao=descricao_sessao,
            empresa_id=usuario.empresa_id
        )
        db.session.add(checklist)
        db.session.flush()  # Garante que checklist.id está disponível

        # Salvar formulario_id no checklist (pode ser None)
        checklist.formulario_id = formulario.id if formulario else None

        perguntas_formulario = formulario.perguntas if formulario and hasattr(formulario, 'perguntas') else []
        # Montar dicionário auxiliar de respostas por sigla para cálculo
        respostas_por_sigla = {}
        for pergunta in perguntas_formulario:
            if not pergunta.sigla:
                continue
            resposta_valor = respostas_dict.get(str(pergunta.id), "")
            respostas_por_sigla[pergunta.sigla] = resposta_valor

        # Adicionar respostas apenas para perguntas do formulário selecionado
        for pergunta in perguntas_formulario:
            resposta_texto = respostas_dict.get(str(pergunta.id), "")
            resposta_obj = ChecklistResposta(
                checklist_id=checklist.id,
                pergunta_id=pergunta.id,
                resposta=resposta_texto
            )
            if pergunta.tipo.value == 'FORMULA' or pergunta.tipo.value == 'PERCENTUAL':
                resposta_calculada = resposta_obj.calcular_formula(respostas_por_sigla)
                resposta_obj.resposta_calculada = resposta_calculada
            db.session.add(resposta_obj)
            checklist.respostas.append(resposta_obj)

        db.session.commit()
        
        # DEBUG: Verificar o que foi salvo
        print(f"[DATA DEBUG] Após commit: checklist.data={checklist.data} (type={type(checklist.data)})")
        print(f"[DATA DEBUG] ID do checklist salvo: {checklist.id}")
        
        return jsonify(checklist.to_dict()), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Atualização de checklist
# --------------------------
@checklist_diario_bp.route('/checklists-diarios/<int:checklist_id>', methods=['PUT'])
def atualizar_checklist(checklist_id):
    try:
        import sys
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # MULTITENANCY: Buscar checklist (SUPERADMIN pode acessar qualquer empresa)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            checklist = ChecklistDiario.query.filter_by(id=checklist_id).first()
        else:
            checklist = ChecklistDiario.query.filter_by(id=checklist_id, empresa_id=usuario.empresa_id).first()
        
        if not checklist:
            return jsonify({'erro': 'Checklist não encontrado ou acesso negado'}), 404
        
        # Verificar permissão de acesso
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            # Profissional pode editar registros de qualquer profissional, desde que seja do mesmo paciente que ele atende
            pacientes_autorizados = obter_pacientes_autorizados(usuario)
            if not checklist.meta or not checklist.meta.plano or checklist.meta.plano.paciente_id not in pacientes_autorizados:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if not checklist.meta or not checklist.meta.plano or checklist.meta.plano.paciente_id != usuario.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        dados = request.get_json()
        payload_size = sys.getsizeof(str(dados))
        print(f"[UPDATE] Tamanho do payload recebido: {payload_size / 1024:.2f} KB")

        if 'meta_id' in dados:
            # MULTITENANCY: Buscar meta (SUPERADMIN pode acessar qualquer empresa)
            if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
                meta = MetaTerapeutica.query.filter_by(id=dados['meta_id']).first()
            else:
                meta = MetaTerapeutica.query.filter_by(id=dados['meta_id'], empresa_id=usuario.empresa_id).first()
            
            if not meta:
                return jsonify({'erro': 'Meta terapêutica não encontrada ou acesso negado'}), 404
            checklist.meta_id = meta.id

        if 'nota' in dados:
            checklist.nota = dados['nota']

        if 'observacao' in dados:
            checklist.observacao = dados['observacao']
        
        if 'descricao_sessao' in dados:
            checklist.descricao_sessao = dados['descricao_sessao']

        # Atualizar formulario_id
        if 'formulario_id' in dados:
            checklist.formulario_id = dados['formulario_id']

        # Atualizar respostas
        respostas_dict = dados.get('respostas', {})
        if respostas_dict:
            import time
            inicio_update = time.time()
            print(f"[UPDATE] Iniciando atualização de {len(respostas_dict)} respostas para checklist {checklist_id}")
            
            # Determinar formulário a validar (enviado ou o atual do checklist)
            formulario_id = dados.get('formulario_id') or checklist.formulario_id
            formulario = None
            if formulario_id and checklist.meta and checklist.meta.formularios:
                formulario = next((f for f in checklist.meta.formularios if f.id == int(formulario_id)), None)

            # Validar respostas obrigatórias APENAS do formulário determinado (se houver formulário)
            if formulario:
                inicio_validacao = time.time()
                valido, mensagem = checklist.validar_respostas(respostas_dict, formulario=formulario)
                print(f"[UPDATE] Validação levou {time.time() - inicio_validacao:.2f}s")
                if not valido:
                    return jsonify({'erro': mensagem}), 400

            # Se o formulário mudou, remover respostas antigas
            if formulario_id and checklist.formulario_id != int(formulario_id):
                # Limpar respostas antigas
                db.session.query(ChecklistResposta).filter_by(checklist_id=checklist.id).delete()
                checklist.respostas = []

            # Atualizar respostas existentes e marcar ids já processados
            respostas_existentes = {str(r.pergunta_id): r for r in checklist.respostas}
            perguntas_processadas = set()

            # Buscar apenas perguntas do formulário selecionado
            perguntas_formulario = []
            if formulario:
                perguntas_formulario = formulario.perguntas if hasattr(formulario, 'perguntas') else []
            
            print(f"[UPDATE] Processando {len(perguntas_formulario)} perguntas do formulário")
            
            # Construir dicionário de respostas por sigla para cálculos de fórmulas
            respostas_por_sigla = {}
            for pergunta in perguntas_formulario:
                if pergunta.sigla:
                    resposta_valor = respostas_dict.get(str(pergunta.id), "")
                    respostas_por_sigla[pergunta.sigla] = resposta_valor
            print(f"[UPDATE] respostas_por_sigla construído com {len(respostas_por_sigla)} entradas")

            inicio_loop = time.time()
            contador_formulas = 0
            for pergunta in perguntas_formulario:
                pergunta_id_str = str(pergunta.id)
                resposta_valor = respostas_dict.get(pergunta_id_str, "")
                if pergunta_id_str in respostas_existentes:
                    resposta = respostas_existentes[pergunta_id_str]
                    resposta.resposta = resposta_valor
                    # Garante que o relacionamento pergunta está carregado
                    if not resposta.pergunta:
                        from src.models.pergunta import Pergunta
                        resposta.pergunta = Pergunta.query.get(resposta.pergunta_id)
                    # Recalcular fórmula se for pergunta do tipo FORMULA ou PERCENTUAL
                    if resposta.pergunta and (resposta.pergunta.tipo.value == 'FORMULA' or resposta.pergunta.tipo.value == 'PERCENTUAL'):
                        resposta.resposta_calculada = resposta.calcular_formula(respostas_por_sigla)
                        contador_formulas += 1
                    perguntas_processadas.add(pergunta_id_str)
                else:
                    # Adicionar nova resposta se não existir
                    from src.models.checklist_respostas import ChecklistResposta
                    nova_resposta = ChecklistResposta(pergunta_id=pergunta.id, resposta=resposta_valor)
                    nova_resposta.pergunta = pergunta  # Garante relacionamento para cálculo
                    if pergunta.tipo.value == 'FORMULA' or pergunta.tipo.value == 'PERCENTUAL':
                        nova_resposta.resposta_calculada = nova_resposta.calcular_formula(respostas_por_sigla)
                        contador_formulas += 1
                    checklist.respostas.append(nova_resposta)
                    perguntas_processadas.add(pergunta_id_str)
            
            print(f"[UPDATE] Loop de respostas levou {time.time() - inicio_loop:.2f}s ({contador_formulas} fórmulas calculadas)")
            print(f"[UPDATE] Total do processamento: {time.time() - inicio_update:.2f}s")

        db.session.commit()
        return jsonify(checklist.to_dict()), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Deletar checklist
# --------------------------
@checklist_diario_bp.route('/checklists-diarios/<int:checklist_id>', methods=['DELETE'])
def deletar_checklist(checklist_id):
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # MULTITENANCY: Buscar checklist (SUPERADMIN pode acessar qualquer empresa)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            checklist = ChecklistDiario.query.filter_by(id=checklist_id).first()
        else:
            checklist = ChecklistDiario.query.filter_by(id=checklist_id, empresa_id=usuario.empresa_id).first()
        
        if not checklist:
            return jsonify({'erro': 'Checklist não encontrado ou acesso negado'}), 404
        
        # Verificar permissão de acesso
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            # Profissional pode deletar registros de qualquer profissional, desde que seja do mesmo paciente que ele atende
            pacientes_autorizados = obter_pacientes_autorizados(usuario)
            if not checklist.meta or not checklist.meta.plano or checklist.meta.plano.paciente_id not in pacientes_autorizados:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if not checklist.meta or not checklist.meta.plano or checklist.meta.plano.paciente_id != usuario.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        db.session.delete(checklist)
        db.session.commit()
        return jsonify({'mensagem': 'Checklist deletado com sucesso'}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Relatórios de fórmulas
# --------------------------
@checklist_diario_bp.route('/checklists-diarios/<int:checklist_id>/formulas', methods=['GET'])
def obter_formulas_checklist(checklist_id):
    """
    Obtém todas as fórmulas calculadas de um checklist específico
    ---
    tags:
      - Checklist Diário
    parameters:
      - name: checklist_id
        in: path
        type: integer
        required: true
        description: ID do checklist
    responses:
      200:
        description: Fórmulas calculadas do checklist
    """
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # MULTITENANCY: Buscar checklist (SUPERADMIN pode acessar qualquer empresa)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            checklist = ChecklistDiario.query.filter_by(id=checklist_id).first()
        else:
            checklist = ChecklistDiario.query.filter_by(id=checklist_id, empresa_id=usuario.empresa_id).first()
        
        if not checklist:
            return jsonify({'erro': 'Checklist não encontrado ou acesso negado'}), 404
        
        formulas_calculadas = []
        for resposta in checklist.respostas:
            if resposta.pergunta and resposta.pergunta.tipo == TipoPerguntaEnum.FORMULA:
                try:
                    valor_numerico = float(resposta.resposta_calculada) if resposta.resposta_calculada else None
                except (ValueError, TypeError):
                    valor_numerico = None
                
                formulas_calculadas.append({
                    'pergunta_id': resposta.pergunta_id,
                    'pergunta_texto': resposta.pergunta.texto,
                    'formula': resposta.pergunta.formula,
                    'resposta_original': resposta.resposta,
                    'valor_calculado': resposta.resposta_calculada,
                    'valor_numerico': valor_numerico,
                    'resposta_id': resposta.id
                })
        
        return jsonify({
            'checklist_id': checklist_id,
            'data': checklist.data.isoformat(),
            'meta_id': checklist.meta_id,
            'meta_descricao': checklist.meta.descricao if checklist.meta else None,
            'formulas_calculadas': formulas_calculadas,
            'total_formulas': len(formulas_calculadas)
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@checklist_diario_bp.route('/checklists-diarios/meta/<int:meta_id>/formulas', methods=['GET'])
def obter_formulas_meta(meta_id):
    """
    Obtém todas as fórmulas calculadas de uma meta específica
    ---
    tags:
      - Checklist Diário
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
        description: Fórmulas calculadas da meta
    """
    try:
        # Obter usuário autenticado
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        data_inicio = request.args.get('data_inicio')
        data_fim = request.args.get('data_fim')
        
        # MULTITENANCY: Buscar checklists da meta (SUPERADMIN pode acessar qualquer empresa)
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            query = ChecklistDiario.query.filter_by(meta_id=meta_id)
        else:
            query = ChecklistDiario.query.filter_by(meta_id=meta_id, empresa_id=usuario.empresa_id)
        
        if data_inicio:
            query = query.filter(ChecklistDiario.data >= datetime.strptime(data_inicio, '%Y-%m-%d').date())
        if data_fim:
            query = query.filter(ChecklistDiario.data <= datetime.strptime(data_fim, '%Y-%m-%d').date())
        
        checklists = query.order_by(ChecklistDiario.data).all()
        
        # Organizar fórmulas por pergunta
        formulas_por_pergunta = {}
        
        for checklist in checklists:
            for resposta in checklist.respostas:
                if resposta.pergunta and resposta.pergunta.tipo == TipoPerguntaEnum.FORMULA and resposta.resposta_calculada:
                    pergunta_id = resposta.pergunta_id
                    
                    if pergunta_id not in formulas_por_pergunta:
                        formulas_por_pergunta[pergunta_id] = {
                            'pergunta_id': pergunta_id,
                            'pergunta_texto': resposta.pergunta.texto,
                            'formula': resposta.pergunta.formula,
                            'valores': []
                        }
                    
                    try:
                        valor_numerico = float(resposta.resposta_calculada)
                    except (ValueError, TypeError):
                        valor_numerico = None
                    
                    formulas_por_pergunta[pergunta_id]['valores'].append({
                        'data': checklist.data.isoformat(),
                        'valor_calculado': resposta.resposta_calculada,
                        'valor_numerico': valor_numerico,
                        'checklist_id': checklist.id
                    })
        
        # Calcular estatísticas para cada fórmula
        for pergunta_id, dados in formulas_por_pergunta.items():
            valores_numericos = [v['valor_numerico'] for v in dados['valores'] if v['valor_numerico'] is not None]
            
            if valores_numericos:
                dados['estatisticas'] = {
                    'total_registros': len(valores_numericos),
                    'media': round(sum(valores_numericos) / len(valores_numericos), 2),
                    'maximo': max(valores_numericos),
                    'minimo': min(valores_numericos)
                }
            else:
                dados['estatisticas'] = {
                    'total_registros': 0,
                    'media': 0,
                    'maximo': 0,
                    'minimo': 0
                }
        
        return jsonify({
            'meta_id': meta_id,
            'meta_descricao': checklists[0].meta.descricao if checklists else None,
            'formulas_por_pergunta': list(formulas_por_pergunta.values()),
            'total_checklists': len(checklists),
            'total_formulas': len(formulas_por_pergunta)
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500
