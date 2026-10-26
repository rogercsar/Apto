"""
Rotas para gerenciamento de Vagas (Applicant Tracking System - ATS)
Refatorado com Service Layer + DTOs (Marshmallow)
"""

from flask import Blueprint, request, jsonify
from functools import wraps
from marshmallow import ValidationError

from src.models import db, Vaga, Empresa, TipoUsuarioEnum
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token
from src.services import VagaService
from src.schemas import VagaSchema, VagaCreateSchema, VagaUpdateSchema, KanbanSchema, DashboardVagaSchema

vaga_bp = Blueprint('vaga', __name__)


def usuario_tem_escopo_unidade(usuario):
    """Perfis ATS vinculados a unidade operam no escopo da própria unidade."""
    if not usuario or not getattr(usuario, 'unidade_id', None):
        return False
    return usuario.tipo_usuario in [
        TipoUsuarioEnum.ADMINISTRADOR_ATS,
        TipoUsuarioEnum.ANALISTA,
        TipoUsuarioEnum.DECISOR,
        TipoUsuarioEnum.CONVIDADO,
    ]


def validar_acesso_unidade_usuario(usuario, unidade_id_alvo):
    """Valida se o usuário pode atuar sobre a unidade informada."""
    if not usuario_tem_escopo_unidade(usuario):
        return True

    try:
        unidade_id_alvo = int(unidade_id_alvo) if unidade_id_alvo is not None else None
    except (TypeError, ValueError):
        return False

    # Usuário de unidade só pode manipular dados da própria unidade.
    return unidade_id_alvo == usuario.unidade_id

def normalizar_estado_uf(value):
    """Normaliza estado para UF (2 letras) quando possivel."""
    if value is None:
        return None
    if not isinstance(value, str):
        return value

    estado = value.strip().upper()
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

    return uf_por_nome.get(estado, estado)

def apenas_admin_ou_analista(f):
    """Decorator para permitir apenas ADMIN, ANALISTA ou DECISOR"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario or usuario.tipo_usuario not in [
            TipoUsuarioEnum.ADMIN, 
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR
        ]:
            return jsonify({'erro': 'Acesso negado. Apenas ADMIN ou ANALISTA podem acessar.'}), 403
        return f(*args, **kwargs)
    return decorated_function

@requer_autenticacao
@vaga_bp.route('/vagas', methods=['GET'])
def listar_vagas():
    """
    Lista todas as vagas da empresa
    Filtros opcionais: status, area, titulo
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        # Base query
        query = Vaga.query.filter_by(empresa_id=usuario.empresa_id)

        if usuario_tem_escopo_unidade(usuario):
            query = query.filter_by(unidade_id=usuario.unidade_id)
        
        # Filtros
        status = request.args.get('status')
        if status:
            query = query.filter_by(status=status)
        
        area = request.args.get('area')
        if area:
            query = query.filter_by(area_atuacao=area)
        
        titulo = request.args.get('titulo')
        if titulo:
            query = query.filter(Vaga.titulo.ilike(f'%{titulo}%'))
        
        unidade_id = request.args.get('unidade_id')
        if unidade_id:
            unidade_id_int = int(unidade_id)
            if not validar_acesso_unidade_usuario(usuario, unidade_id_int):
                return jsonify({'erro': 'Acesso negado para consultar outra unidade'}), 403
            query = query.filter_by(unidade_id=unidade_id_int)
        
        tipo_vaga = request.args.get('tipo_vaga')
        if tipo_vaga:
            query = query.filter_by(tipo_vaga=tipo_vaga)
        
        vagas = query.all()
        
        return jsonify({
            'vagas': [v.to_dict() for v in vagas],
            'total': len(vagas)
        }), 200
    
    except Exception as e:
        print(f"[VAGA] Erro em listar_vagas: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar vagas: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@vaga_bp.route('/vagas', methods=['POST'])
def criar_vaga():
    """
    Cria uma nova vaga
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        dados = request.json or {}
        
        
        # Validações
        if not dados.get('titulo') or not dados.get('codigo'):
            return jsonify({'erro': 'Título e código são obrigatórios'}), 400
        
        # Verificar se código já existe
        vaga_existente = Vaga.query.filter_by(
            codigo=dados['codigo'],
            empresa_id=usuario.empresa_id
        ).first()
        
        if vaga_existente:
            return jsonify({'erro': 'Código de vaga já existe'}), 400

        def parse_iso_datetime(value):
            if not value or not isinstance(value, str):
                return None
            try:
                parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
            except ValueError:
                try:
                    parsed = datetime.strptime(value, '%Y-%m-%d')
                except ValueError:
                    return None

            # Normaliza para datetime sem timezone (UTC) para colunas DateTime sem tz.
            if parsed.tzinfo is not None:
                parsed = parsed.astimezone(timezone.utc).replace(tzinfo=None)
            return parsed

        data_publicacao = parse_iso_datetime(dados.get('data_publicacao'))
        data_fechamento = parse_iso_datetime(dados.get('data_fechamento'))

        estado_normalizado = normalizar_estado_uf(dados.get('estado'))
        if estado_normalizado and len(estado_normalizado) != 2:
            return jsonify({'erro': 'Campo estado deve conter a UF com 2 caracteres (ex: SP).'}), 400

        unidade_id = dados.get('unidade_id')
        if usuario_tem_escopo_unidade(usuario):
            if unidade_id is None:
                unidade_id = usuario.unidade_id
            elif not validar_acesso_unidade_usuario(usuario, unidade_id):
                return jsonify({'erro': 'Acesso negado para criar vaga em outra unidade'}), 403

        # Criar nova vaga
        nova_vaga = Vaga(
            titulo=dados.get('titulo'),
            codigo=dados.get('codigo'),
            descricao=dados.get('descricao'),
            area_atuacao=dados.get('area_atuacao'),
            tipo_vaga=dados.get('tipo_vaga', 'EXTERNA'),
            regime_trabalho=dados.get('regime_trabalho', 'PRESENCIAL'),
            tipo_contrato=dados.get('tipo_contrato', 'CLT'),
            jornada_trabalho=dados.get('jornada_trabalho', 'INTEGRAL'),
            empresa_id=usuario.empresa_id,
            criado_por=usuario.id,
            # Campos de requisitos (Step 3 e 4)
            nivel_escolaridade=dados.get('nivel_escolaridade'),
            cursos_relevantes=dados.get('cursos_relevantes'),
            anos_experiencia=dados.get('anos_experiencia'),
            experiencias_relevantes=dados.get('experiencias_relevantes'),
            # Campos de localização (Step 5)
            endereco=dados.get('endereco'),
            cidade=dados.get('cidade'),
            estado=estado_normalizado,
            pais=dados.get('pais', 'Brasil'),
            # Campos de contratação (Step 6)
            horario_inicio=dados.get('horario_inicio'),
            horario_fim=dados.get('horario_fim'),
            # Campos de remuneração (Step 8)
            unidade_id=unidade_id,
            salario_minimo=dados.get('salario_minimo'),
            salario_maximo=dados.get('salario_maximo'),
            margem_comissao=dados.get('margem_comissao'),
            beneficios=dados.get('beneficios'),
            # Campos de descrição (Step 2)
            responsabilidades=dados.get('responsabilidades'),
            requisitos=dados.get('requisitos'),
            # Campos de skills (Step 11 e 12)
            idiomas=dados.get('idiomas'),
            soft_skills=dados.get('soft_skills'),
            # Fluxo de etapas (Step 7)
            fluxo_etapas_id=dados.get('fluxo_etapas_id'),
            # Metadados (Step 13)
            data_publicacao=data_publicacao or datetime.utcnow(),
            data_fechamento=data_fechamento,
            justificativa_abertura=dados.get('justificativa_abertura'),
            empresa_confidencial=dados.get('empresa_confidencial', False),
            # Logo (Step 14)
            logo_vaga_url=dados.get('logo_vaga_url'),
        )
        
        db.session.add(nova_vaga)
        db.session.flush()

        setores_payload = dados.get('setores') if isinstance(dados.get('setores'), list) else None
        if setores_payload:
            for setor_item in setores_payload:
                setor_nome = setor_item.get('setor_nome') if isinstance(setor_item, dict) else setor_item
                if isinstance(setor_nome, str) and setor_nome.strip():
                    db.session.add(SetorVaga(vaga_id=nova_vaga.id, setor_nome=setor_nome.strip()))
        else:
            setor_nome = dados.get('setor')
            if isinstance(setor_nome, str) and setor_nome.strip():
                db.session.add(SetorVaga(vaga_id=nova_vaga.id, setor_nome=setor_nome.strip()))

        db.session.commit()
        
        return jsonify({
            'mensagem': 'Vaga criada com sucesso',
            'vaga': nova_vaga.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[VAGA] Erro em criar_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar vaga: {str(e)}'}), 500


@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['GET'])
def obter_vaga(vaga_id):
    """
    Obtém detalhes de uma vaga específica
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        vaga = Vaga.query.filter_by(
            id=vaga_id,
            empresa_id=usuario.empresa_id
        ).first()
        
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        if usuario_tem_escopo_unidade(usuario) and not validar_acesso_unidade_usuario(usuario, vaga.unidade_id):
            return jsonify({'erro': 'Acesso negado para vaga de outra unidade'}), 403
        
        return jsonify(vaga.to_dict_completo()), 200
    
    except Exception as e:
        print(f"[VAGA] Erro em obter_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao obter vaga: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['PUT'])
def atualizar_vaga(vaga_id):
    """
    Atualiza uma vaga existente
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        vaga = Vaga.query.filter_by(
            id=vaga_id,
            empresa_id=usuario.empresa_id
        ).first()
        
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        if usuario_tem_escopo_unidade(usuario) and not validar_acesso_unidade_usuario(usuario, vaga.unidade_id):
            return jsonify({'erro': 'Acesso negado para vaga de outra unidade'}), 403
        
        dados = request.json or {}

        def parse_iso_datetime(value):
            if not value or not isinstance(value, str):
                return None
            try:
                parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
            except ValueError:
                try:
                    parsed = datetime.strptime(value, '%Y-%m-%d')
                except ValueError:
                    return None

            if parsed.tzinfo is not None:
                parsed = parsed.astimezone(timezone.utc).replace(tzinfo=None)
            return parsed

        if 'data_publicacao' in dados:
            parsed_data_publicacao = parse_iso_datetime(dados.get('data_publicacao'))
            if parsed_data_publicacao is not None:
                dados['data_publicacao'] = parsed_data_publicacao

        if 'data_fechamento' in dados:
            parsed_data_fechamento = parse_iso_datetime(dados.get('data_fechamento'))
            if parsed_data_fechamento is not None:
                dados['data_fechamento'] = parsed_data_fechamento

        if 'estado' in dados:
            estado_normalizado = normalizar_estado_uf(dados.get('estado'))
            if estado_normalizado and len(estado_normalizado) != 2:
                return jsonify({'erro': 'Campo estado deve conter a UF com 2 caracteres (ex: SP).'}), 400
            dados['estado'] = estado_normalizado

        if 'unidade_id' in dados and usuario_tem_escopo_unidade(usuario):
            if not validar_acesso_unidade_usuario(usuario, dados.get('unidade_id')):
                return jsonify({'erro': 'Acesso negado para mover vaga para outra unidade'}), 403
        
        # Atualizar campos
        campos_editaveis = [
            'titulo', 'descricao', 'area_atuacao', 'regime_trabalho',
            'tipo_contrato', 'jornada_trabalho', 'salario_minimo',
            'salario_maximo', 'status', 'beneficios', 'tipo_vaga',
            'unidade_id', 'cursos_relevantes', 'margem_comissao',
            'responsabilidades', 'requisitos', 'idiomas', 'soft_skills',
            'fluxo_etapas_id', 'nivel_escolaridade', 'anos_experiencia',
            'experiencias_relevantes', 'endereco', 'cidade', 'estado', 'pais',
            'horario_inicio', 'horario_fim', 'data_publicacao', 'data_fechamento',
            'justificativa_abertura', 'empresa_confidencial', 'logo_vaga_url',
        ]
        for campo in campos_editaveis:
            if campo in dados:
                setattr(vaga, campo, dados[campo])

        if 'setor' in dados or 'setores' in dados:
            SetorVaga.query.filter_by(vaga_id=vaga.id).delete()

            setores_payload = dados.get('setores') if isinstance(dados.get('setores'), list) else None
            if setores_payload:
                for setor_item in setores_payload:
                    setor_nome = setor_item.get('setor_nome') if isinstance(setor_item, dict) else setor_item
                    if isinstance(setor_nome, str) and setor_nome.strip():
                        db.session.add(SetorVaga(vaga_id=vaga.id, setor_nome=setor_nome.strip()))
            else:
                setor_nome = dados.get('setor')
                if isinstance(setor_nome, str) and setor_nome.strip():
                    db.session.add(SetorVaga(vaga_id=vaga.id, setor_nome=setor_nome.strip()))
        
        vaga.data_atualizacao = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Vaga atualizada com sucesso',
            'vaga': vaga.to_dict()
        }), 200
    
    except Exception as e:
        db.session.rollback()
        print(f"[VAGA] Erro em atualizar_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao atualizar vaga: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['DELETE'])
def deletar_vaga(vaga_id):
    """
    Deleta uma vaga (soft delete - apenas muda status)
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        vaga = Vaga.query.filter_by(
            id=vaga_id,
            empresa_id=usuario.empresa_id
        ).first()
        
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        if usuario_tem_escopo_unidade(usuario) and not validar_acesso_unidade_usuario(usuario, vaga.unidade_id):
            return jsonify({'erro': 'Acesso negado para vaga de outra unidade'}), 403
        
        vaga.status = 'CANCELADA'
        vaga.data_atualizacao = datetime.utcnow()
        db.session.commit()
        
        return jsonify({'mensagem': 'Vaga cancelada com sucesso'}), 200
    
    except Exception as e:
        db.session.rollback()
        print(f"[VAGA] Erro em deletar_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao cancelar vaga: {str(e)}'}), 500


@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>/candidatos', methods=['GET'])
def listar_candidatos_vaga(vaga_id):
    """
    Lista todos os candidatos de uma vaga
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        vaga = Vaga.query.filter_by(
            id=vaga_id,
            empresa_id=usuario.empresa_id
        ).first()
        
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404
        
        # Filtros opcionais
        status = request.args.get('status')
        query = CandidatoVaga.query.join(Candidato, Candidato.id == CandidatoVaga.candidato_id).filter(
            CandidatoVaga.vaga_id == vaga_id,
            Candidato.empresa_id == usuario.empresa_id,
        )
        
        if status:
            try:
                query = query.filter(CandidatoVaga.status == StatusCandidatoEnum(status))
            except ValueError:
                return jsonify({'erro': 'Status inválido'}), 400
        
        candidaturas = query.order_by(CandidatoVaga.data_inscricao.desc()).all()
        
        return jsonify({
            'candidatos': [c.to_card_dict() for c in candidaturas],
            'total': len(candidaturas)
        }), 200
    
    except Exception as e:
        print(f"[VAGA] Erro em listar_candidatos_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar candidatos: {str(e)}'}), 500


@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>/dashboard', methods=['GET'])
def dashboard_vaga(vaga_id):
    """
    Retorna dados do dashboard da vaga (métricas e indicadores)
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        vaga = Vaga.query.filter_by(
            id=vaga_id,
            empresa_id=usuario.empresa_id
        ).first()
        
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404
        
        candidaturas = CandidatoVaga.query.filter_by(vaga_id=vaga_id).all()

        # Contar candidatos por status
        total_candidatos = len(candidaturas)
        
        contagem_por_status = {}
        for candidatura in candidaturas:
            status = candidatura.status.value if candidatura.status else 'INSCRITO'
            contagem_por_status[status] = contagem_por_status.get(status, 0) + 1
        
        dashboard_data = {
            'vaga_id': vaga_id,
            'titulo': vaga.titulo,
            'codigo': vaga.codigo,
            'status': vaga.status.value if vaga.status else None,
            'total_candidatos': total_candidatos,
            'candidatos_por_status': contagem_por_status,
            'data_publicacao': vaga.data_publicacao.isoformat() if vaga.data_publicacao else None,
            'visualizacoes': vaga.total_visualizacoes or 0,
            'contratacoes': len([c for c in candidaturas if c.status == StatusCandidatoEnum.CONTRATADO])
        }
        
        return jsonify(dashboard_data), 200
    
    except Exception as e:
        print(f"[VAGA] Erro em dashboard_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao gerar dashboard: {str(e)}'}), 500


@requer_autenticacao
@vaga_bp.route('/vagas/<int:vaga_id>/kanban', methods=['GET'])
def obter_kanban_vaga(vaga_id):
    """Retorna colunas e cards do kanban de uma vaga com base no fluxo de etapas."""
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401

        vaga = Vaga.query.filter_by(id=vaga_id, empresa_id=usuario.empresa_id).first()
        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        etapas = EtapaProcesso.query.filter_by(vaga_id=vaga_id).order_by(EtapaProcesso.ordem.asc()).all()
        candidaturas = CandidatoVaga.query.join(Candidato, Candidato.id == CandidatoVaga.candidato_id).filter(
            CandidatoVaga.vaga_id == vaga_id,
            Candidato.empresa_id == usuario.empresa_id,
        ).order_by(CandidatoVaga.data_inscricao.desc()).all()

        cards_por_etapa = {}
        cards_sem_etapa = []
        for candidatura in candidaturas:
            card = candidatura.to_card_dict()
            if candidatura.etapa_atual_id:
                cards_por_etapa.setdefault(candidatura.etapa_atual_id, []).append(card)
            else:
                cards_sem_etapa.append(card)

        colunas = []
        if cards_sem_etapa or not etapas:
            colunas.append({
                'id': None,
                'ordem': 0,
                'titulo': 'Inscrição',
                'tipo_etapa': None,
                'cards': cards_sem_etapa,
                'total': len(cards_sem_etapa),
            })

        for etapa in etapas:
            cards = cards_por_etapa.get(etapa.id, [])
            colunas.append({
                'id': etapa.id,
                'ordem': etapa.ordem,
                'titulo': etapa.titulo,
                'tipo_etapa': etapa.tipo_etapa.value if etapa.tipo_etapa else None,
                'cards': cards,
                'total': len(cards),
            })

        return jsonify({
            'vaga': {
                'id': vaga.id,
                'titulo': vaga.titulo,
                'codigo': vaga.codigo,
            },
            'colunas': colunas,
            'total_candidaturas': len(candidaturas),
        }), 200

    except Exception as e:
        print(f"[VAGA] Erro em obter_kanban_vaga: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao carregar kanban: {str(e)}'}), 500
