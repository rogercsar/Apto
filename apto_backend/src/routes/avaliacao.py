"""
Rotas para gerenciamento de Avaliações (Fit Cultural, DISC, Testes Técnicos)
"""

from flask import Blueprint, request, jsonify
from functools import wraps
from datetime import datetime
from src.models import db, Avaliacao, Candidato, RoteiroCultural, RoteiroBibliotecaTestes, Usuario, TipoUsuarioEnum, UsuarioEmpresaAcesso
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token

avaliacao_bp = Blueprint('avaliacao', __name__)


def _obter_empresa_do_contexto(usuario, dados=None):
    """
    Resolve empresa_id respeitando acesso do usuário a múltiplas empresas.
    Prioridade:
    1. dados['empresa_id'] (body JSON - para POST/PUT)
    2. query param empresa_id (para GET)
    3. header X-Empresa-Id
    4. Fallback: usuario.empresa_id
    """
    if not usuario:
        return None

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
        acesso = UsuarioEmpresaAcesso.query.filter_by(
            usuario_id=usuario.id,
            empresa_id=empresa_id_param
        ).first()
        
        if acesso:
            return empresa_id_param
        # Se não tem acesso ao empresa_id_param, continua para fallback
    
    # Fallback: usar empresa_id padrão do usuário
    return usuario.empresa_id


def apenas_admin_ou_avaliador(f):
    """Decorator para permitir ADMIN, ANALISTA ou DECISOR"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario or usuario.tipo_usuario not in [
            TipoUsuarioEnum.ADMIN, 
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.ANALISTA,
            TipoUsuarioEnum.DECISOR
        ]:
            return jsonify({'erro': 'Acesso negado.'}), 403
        return f(*args, **kwargs)
    return decorated_function

# ==================== AVALIAÇÕES ====================

@requer_autenticacao
@avaliacao_bp.route('/avaliacoes', methods=['GET'])
def listar_avaliacoes():
    """
    Lista todas as avaliações da empresa
    Filtros opcionais: candidato_id, tipo_avaliacao, status
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        query = Avaliacao.query.filter_by(empresa_id=empresa_id)
        
        # Filtros
        candidato_id = request.args.get('candidato_id')
        if candidato_id:
            query = query.filter_by(candidato_id=int(candidato_id))
        
        tipo_avaliacao = request.args.get('tipo_avaliacao')
        if tipo_avaliacao:
            query = query.filter_by(tipo_avaliacao=tipo_avaliacao)
        
        status = request.args.get('status')
        if status:
            query = query.filter_by(status=status)
        
        avaliacoes = query.all()
        
        return jsonify({
            'avaliacoes': [a.to_dict() for a in avaliacoes],
            'total': len(avaliacoes)
        }), 200
    
    except Exception as e:
        print(f"[AVALIACAO] Erro em listar_avaliacoes: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar avaliações: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_avaliador
@avaliacao_bp.route('/avaliacoes', methods=['POST'])
def criar_avaliacao():
    """
    Cria uma nova avaliação para um candidato
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401
        
        dados = request.json or {}
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
        
        dados = request.json
        
        # Validações
        if not dados.get('candidato_id') or not dados.get('tipo_avaliacao'):
            return jsonify({'erro': 'candidato_id e tipo_avaliacao são obrigatórios'}), 400
        
        # Verificar se candidato existe
        candidato = Candidato.query.filter_by(
            id=dados['candidato_id'],
            empresa_id=empresa_id
        ).first()
        
        if not candidato:
            return jsonify({'erro': 'Candidato não encontrado'}), 404
        
        # Criar nova avaliação
        nova_avaliacao = Avaliacao(
            candidato_id=dados.get('candidato_id'),
            tipo_avaliacao=dados.get('tipo_avaliacao'),
            status=dados.get('status', 'PENDENTE'),
            empresa_id=empresa_id,
            avaliador_id=usuario.id
        )
        
        db.session.add(nova_avaliacao)
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Avaliação criada com sucesso',
            'avaliacao': nova_avaliacao.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[AVALIACAO] Erro em criar_avaliacao: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar avaliação: {str(e)}'}), 500


@requer_autenticacao
@avaliacao_bp.route('/avaliacoes/<int:avaliacao_id>', methods=['GET'])
def obter_avaliacao(avaliacao_id):
    """
    Obtém detalhes de uma avaliação específica
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        avaliacao = Avaliacao.query.filter_by(
            id=avaliacao_id,
            empresa_id=usuario.empresa_id
        ).first()
        
        if not avaliacao:
            return jsonify({'erro': 'Avaliação não encontrada'}), 404
        
        return jsonify(avaliacao.to_dict()), 200
    
    except Exception as e:
        print(f"[AVALIACAO] Erro em obter_avaliacao: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao obter avaliação: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_avaliador
@avaliacao_bp.route('/avaliacoes/<int:avaliacao_id>', methods=['PUT'])
def atualizar_avaliacao(avaliacao_id):
    """
    Atualiza uma avaliação existente
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        avaliacao = Avaliacao.query.filter_by(
            id=avaliacao_id,
            empresa_id=usuario.empresa_id
        ).first()
        
        if not avaliacao:
            return jsonify({'erro': 'Avaliação não encontrada'}), 404
        
        dados = request.json
        
        # Atualizar campos
        for campo in ['score', 'resultado_texto', 'observacoes', 'status']:
            if campo in dados:
                setattr(avaliacao, campo, dados[campo])
        
        if dados.get('status') == 'CONCLUIDA':
            avaliacao.data_conclusao = datetime.utcnow()
        
        avaliacao.data_atualizacao = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Avaliação atualizada com sucesso',
            'avaliacao': avaliacao.to_dict()
        }), 200
    
    except Exception as e:
        db.session.rollback()
        print(f"[AVALIACAO] Erro em atualizar_avaliacao: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao atualizar avaliação: {str(e)}'}), 500


# ==================== ROTEIROS CULTURAIS ====================

@requer_autenticacao
@avaliacao_bp.route('/roteiros-culturais', methods=['GET'])
def listar_roteiros_culturais():
    """
    Lista todos os roteiros de fit cultural da empresa
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        roteiros = RoteiroCultural.query.filter_by(empresa_id=usuario.empresa_id).all()
        
        return jsonify({
            'roteiros': [r.to_dict() for r in roteiros],
            'total': len(roteiros)
        }), 200
    
    except Exception as e:
        print(f"[AVALIACAO] Erro em listar_roteiros_culturais: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar roteiros: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_avaliador
@avaliacao_bp.route('/roteiros-culturais', methods=['POST'])
def criar_roteiro_cultural():
    """
    Cria um novo roteiro de fit cultural
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        dados = request.json
        
        if not dados.get('nome') or not dados.get('perguntas'):
            return jsonify({'erro': 'Nome e perguntas são obrigatórios'}), 400
        
        novo_roteiro = RoteiroCultural(
            nome=dados.get('nome'),
            descricao=dados.get('descricao'),
            perguntas=dados.get('perguntas'),  # Esperado como JSON string
            empresa_id=usuario.empresa_id,
            criado_por=usuario.id
        )
        
        db.session.add(novo_roteiro)
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Roteiro criado com sucesso',
            'roteiro': novo_roteiro.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[AVALIACAO] Erro em criar_roteiro_cultural: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar roteiro: {str(e)}'}), 500


# ==================== BIBLIOTECA DE TESTES ====================

@requer_autenticacao
@avaliacao_bp.route('/biblioteca-testes', methods=['GET'])
def listar_testes():
    """
    Lista todos os testes disponíveis (globais + da empresa)
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        # Testes globais + testes da empresa
        query = RoteiroBibliotecaTestes.query.filter(
            (RoteiroBibliotecaTestes.empresa_id == None) | 
            (RoteiroBibliotecaTestes.empresa_id == usuario.empresa_id)
        )
        
        testes = query.all()
        
        return jsonify({
            'testes': [t.to_dict() for t in testes],
            'total': len(testes)
        }), 200
    
    except Exception as e:
        print(f"[AVALIACAO] Erro em listar_testes: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar testes: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_avaliador
@avaliacao_bp.route('/biblioteca-testes', methods=['POST'])
def criar_teste():
    """
    Cria um novo teste customizado para a empresa
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario or not usuario.empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
        
        dados = request.json
        
        if not dados.get('nome') or not dados.get('tipo_teste') or not dados.get('perguntas'):
            return jsonify({'erro': 'Nome, tipo_teste e perguntas são obrigatórios'}), 400
        
        novo_teste = RoteiroBibliotecaTestes(
            nome=dados.get('nome'),
            tipo_teste=dados.get('tipo_teste'),
            descricao=dados.get('descricao'),
            perguntas=dados.get('perguntas'),  # JSON string
            tempo_limite=dados.get('tempo_limite'),
            pontuacao_total=dados.get('pontuacao_total', 100),
            eh_customizada=True,
            empresa_id=usuario.empresa_id,
            criado_por=usuario.id
        )
        
        db.session.add(novo_teste)
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Teste criado com sucesso',
            'teste': novo_teste.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[AVALIACAO] Erro em criar_teste: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar teste: {str(e)}'}), 500
