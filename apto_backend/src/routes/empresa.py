"""
Rotas para gerenciamento de Empresas (Multi-Tenancy)
"""

import os
import uuid
import logging
import traceback
from flask import Blueprint, request, jsonify, send_from_directory
from functools import wraps
from werkzeug.utils import secure_filename
from sqlalchemy.exc import IntegrityError, OperationalError, DatabaseError
from src.models import db, Empresa, Usuario, TipoUsuarioEnum, TipoEmpresaEnum
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token
from src.services.access_control_service import access_control_service
from src.services.empresa_access_validator import (
    validar_email_disponivel,
    validar_cnpj_disponivel,
    validar_nome_disponivel,
    validar_campos_empresa_criacao,
    validar_campos_empresa_atualizacao,
)
# from src.utils.importar_templates import importar_templates_empresa

# Logger para registrar erros
logger = logging.getLogger(__name__)

empresa_bp = Blueprint('empresa', __name__)

# ============ TRATAMENTO CENTRALIZADO DE ERROS ============

def _tratar_erro_banco_dados(e, contexto="operação"):
    """
    Trata erros de banco de dados e retorna resposta padronizada.
    
    Args:
        e: Exceção capturada
        contexto: Descrição da operação que gerou o erro (ex: "criação de empresa")
    
    Returns:
        Tupla (dicionário com erro, status HTTP)
    """
    db.session.rollback()  # Garantir rollback da transação
    
    # Log do erro - NÃO expor detalhes do BD nos logs
    logger.warning(f"⚠️  Erro de banco de dados em {contexto}: {type(e).__name__}")
    # Stack trace apenas em DEBUG para não poluir os logs
    logger.debug(f"Detalhes técnicos: {str(e)}")
    logger.debug(traceback.format_exc())
    
    # Tratar tipos específicos de erro
    if isinstance(e, IntegrityError):
        # Erro de constraint (chave única, chave estrangeira, etc)
        erro_str = str(e).upper()
        
        if 'UNIQUE' in erro_str or '23505' in str(e):
            logger.warning(f"Tentativa de inserir dados duplicados em {contexto}")
            return {
                'erro': 'Dados duplicados. Um registro com esses dados já existe.',
                'tipo_erro': 'DUPLICADO'
            }, 409
        elif 'FOREIGN KEY' in erro_str or '23503' in str(e):
            logger.warning(f"Erro de referência (chave estrangeira) em {contexto}")
            return {
                'erro': 'Erro de referência. Verifique se a empresa pai existe.',
                'tipo_erro': 'REFERENCIA_INVALIDA'
            }, 400
        else:
            logger.warning(f"Erro de integridade geral em {contexto}")
            return {
                'erro': 'Dados inválidos. Verifique o preenchimento dos campos obrigatórios.',
                'tipo_erro': 'INTEGRIDADE'
            }, 400
    
    elif isinstance(e, OperationalError):
        # Erro de conexão ou estrutura de BD
        logger.critical(f"❌ Erro operacional crítico em {contexto} - Banco pode estar offline")
        return {
            'erro': 'Erro ao acessar banco de dados. Tente novamente em alguns momentos.',
            'tipo_erro': 'BANCO_DADOS_INDISPONIVEL'
        }, 503
    
    elif isinstance(e, DatabaseError):
        # Erro genérico de banco de dados
        logger.warning(f"Erro genérico de banco em {contexto}")
        return {
            'erro': 'Erro ao processar no banco de dados. Verifique os dados fornecidos.',
            'tipo_erro': 'BANCO_DADOS_ERRO'
        }, 400
    
    else:
        # Erro genérico
        logger.error(f"❌ Erro desconhecido em {contexto}: {type(e).__name__}")
        return {
            'erro': 'Erro ao processar a solicitação. Tente novamente.',
            'tipo_erro': 'ERRO_GENERICO'
        }, 500


def _obter_ip_cliente():
    """Obtém IP do cliente para logging"""
    return request.remote_addr or 'DESCONHECIDO'

UPLOAD_EMPRESA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    'uploads',
    'empresa_media',
)
ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp', 'svg'}
ALLOWED_IMAGE_MIMES = {'image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'}
MAX_LOGO_BYTES = 2 * 1024 * 1024
MAX_BANNER_BYTES = 5 * 1024 * 1024

PERMISSOES_EMPRESAS_VISUALIZAR = [
    'empresas.visualizar',
    'empresas.criar',
    'empresas.editar',
    'empresas.excluir',
]
PERMISSOES_EMPRESAS_CRIAR = [
    'empresas.criar',
]
PERMISSOES_UNIDADES_CRIAR = [
    'unidades.criar',
]
PERMISSOES_EMPRESAS_OU_UNIDADES_CRIAR = [
    'empresas.criar',
    'unidades.criar',
]
PERMISSOES_EMPRESAS_EDITAR = [
    'empresas.editar',
]
PERMISSOES_UNIDADES_EDITAR = [
    'unidades.editar',
]
PERMISSOES_EMPRESAS_OU_UNIDADES_EDITAR = [
    'empresas.editar',
    'unidades.editar',
]
PERMISSOES_EMPRESAS_EXCLUIR = [
    'empresas.excluir',
]
PERMISSOES_UNIDADES_EXCLUIR = [
    'unidades.excluir',
]
PERMISSOES_EMPRESAS_OU_UNIDADES_EXCLUIR = [
    'empresas.excluir',
    'unidades.excluir',
]


def _tem_permissao(usuario, permissoes):
    if not usuario or not getattr(usuario, 'ativo', False):
        return False
    return any(access_control_service.has_permission(usuario, codigo) for codigo in permissoes)


def usuario_pode_gerenciar_empresa(usuario):
    """Perfis autorizados para configurar identidade/perfis da empresa."""
    return usuario and usuario.tipo_usuario in [
        TipoUsuarioEnum.SUPERADMIN,
        TipoUsuarioEnum.ADMIN,
        TipoUsuarioEnum.ADMINISTRADOR_ATS,
    ]


def usuario_pode_consultar_usuarios_empresa(usuario):
    """Perfis ATS com acesso à listagem de usuários da empresa."""
    return usuario and usuario.tipo_usuario in [
        TipoUsuarioEnum.SUPERADMIN,
        TipoUsuarioEnum.ADMIN,
        TipoUsuarioEnum.ADMINISTRADOR_ATS,
        TipoUsuarioEnum.DECISOR,
    ]


def allowed_image_file(filename, mimetype):
    if not filename or '.' not in filename:
        return False
    ext = filename.rsplit('.', 1)[1].lower()
    return ext in ALLOWED_IMAGE_EXTENSIONS and mimetype in ALLOWED_IMAGE_MIMES


def build_empresa_media_url(empresa_id, filename):
    return f"/api/empresas/{empresa_id}/midia/{filename}"


def extract_filename_from_url(url):
    if not url:
        return None
    if '/midia/' not in url:
        return None
    return url.split('/midia/')[-1]

def apenas_admin(f):
    """Decorator para permitir apenas usuários ADMIN"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        usuario = obter_usuario_do_token()
        if not usuario or usuario.tipo_usuario != TipoUsuarioEnum.ADMIN:
            return jsonify({'erro': 'Acesso negado. Apenas ADMINs podem acessar.'}), 403
        return f(*args, **kwargs)
    return decorated_function


def _obter_ancestrais_recursivos(empresa_id, visited=None):
    """Retorna lista com a empresa e todos seus ancestrais até a raiz."""
    if not empresa_id:
        return []
    if visited is None:
        visited = set()
    if empresa_id in visited:
        return []
    visited.add(empresa_id)
    
    empresa = Empresa.query.get(empresa_id)
    if not empresa:
        return []
    
    resultado = [empresa]
    if empresa.empresa_pai_id:
        resultado.extend(_obter_ancestrais_recursivos(empresa.empresa_pai_id, visited))
    
    return resultado


def _obter_descendentes_recursivos(empresa_id, visited=None):
    """Retorna lista com todos os descendentes (filhas, netas, etc.) da empresa."""
    if not empresa_id:
        return []
    if visited is None:
        visited = set()
    if empresa_id in visited:
        return []
    visited.add(empresa_id)
    
    filhas = Empresa.query.filter_by(empresa_pai_id=empresa_id).all()
    resultado = []
    
    for filha in filhas:
        resultado.append(filha)
        resultado.extend(_obter_descendentes_recursivos(filha.id, visited))
    
    return resultado

@empresa_bp.route('/empresas', methods=['GET'])
def listar_empresas():
    """Lista empresas conforme o tipo de usuário.
    Parâmetros de filtro opcionais:
    - empresa_pai_id: retorna apenas filiais/unidades desta empresa
    - tipo: filtra por MATRIZ, FILIAL ou UNIDADE
    - nome: filtro por nome (partial match)
    - status: filtro por status
    """
    try:
        print(f"[EMPRESA] Rota GET /empresas chamada")
        
        # Verificar autenticação
        usuario = obter_usuario_do_token()
        if not usuario:
            print(f"[EMPRESA] Usuário não autenticado")
            return jsonify({'erro': 'Não autenticado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_EMPRESAS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403
        
        print(f"[EMPRESA] Usuário autenticado: ID={usuario.id}, Tipo={usuario.tipo_usuario}, Empresa={usuario.empresa_id}")
        
        # Parâmetros de filtro
        empresa_pai_id = request.args.get('empresa_pai_id', type=int)
        tipo_filtro = request.args.get('tipo')
        nome_filtro = request.args.get('nome')
        status_filtro = request.args.get('status')
        incluir_hierarquia_empresa = request.args.get('incluir_hierarquia_empresa', type=int)

        print(f"[EMPRESA GET] Query params: empresa_pai_id={empresa_pai_id}, tipo={tipo_filtro}, nome={nome_filtro}, status={status_filtro}, hierarquia={incluir_hierarquia_empresa}")

        # Obter os IDs das empresas às quais o usuário tem acesso (incluindo descendentes)
        from src.services.access_control_service import access_control_service
        scope = access_control_service.get_user_scope(usuario)
        
        if scope['all_empresas']:
            query = Empresa.query
        elif scope['empresa_ids']:
            query = Empresa.query.filter(Empresa.id.in_(scope['empresa_ids']))
        else:
            return jsonify({'empresas': [], 'total': 0}), 200

        # Se solicitar hierarquia de uma empresa específica, buscar APENAS a empresa + descendentes (sem ancestrais)
        if incluir_hierarquia_empresa:
            print(f"[EMPRESA GET] Buscando empresa + descendentes para empresa_id={incluir_hierarquia_empresa}")
            descendentes = _obter_descendentes_recursivos(incluir_hierarquia_empresa)
            
            # Incluir a empresa selecionada + todos seus descendentes (filhas, netas, etc.)
            ids_hierarquia = {incluir_hierarquia_empresa}  # Adicionar a própria empresa
            for emp in descendentes:
                ids_hierarquia.add(emp.id)
            
            print(f"[EMPRESA GET] Empresa + descendentes encontrados: {len(ids_hierarquia)} empresas")
            query = query.filter(Empresa.id.in_(ids_hierarquia))

        # Aplicar filtros opcionais
        if empresa_pai_id:
            print(f"[EMPRESA GET] Filtrando por empresa_pai_id={empresa_pai_id}")
            query = query.filter(Empresa.empresa_pai_id == empresa_pai_id)
        if tipo_filtro:
            try:
                query = query.filter(Empresa.tipo == TipoEmpresaEnum(tipo_filtro))
            except ValueError:
                pass
        if nome_filtro:
            query = query.filter(
                db.or_(
                    Empresa.nome.ilike(f'%{nome_filtro}%'),
                    Empresa.nome_fantasia.ilike(f'%{nome_filtro}%'),
                    Empresa.razao_social.ilike(f'%{nome_filtro}%'),
                )
            )
        if status_filtro:
            query = query.filter(Empresa.status == status_filtro)

        empresas = query.all()
        print(f"[EMPRESA] Retornando {len(empresas)} empresas (filtros: pai={empresa_pai_id}, tipo={tipo_filtro})")
        return jsonify({
            'empresas': [e.to_dict() for e in empresas],
            'total': len(empresas)
        }), 200
        
    except Exception as e:
        logger.warning(f"❌ Erro ao listar empresas por usuário {usuario.id if usuario else 'DESCONHECIDO'}")
        logger.debug(f"[EMPRESA LIST] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, "listagem de empresas")
        return jsonify(erro), status

@empresa_bp.route('/empresas/<int:empresa_id>', methods=['GET'])
def obter_empresa(empresa_id):
    """Obtém detalhes de uma empresa específica"""
    
    try:
        # Verificar autenticação
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401

        if not _tem_permissao(usuario, PERMISSOES_EMPRESAS_VISUALIZAR):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403
        
        empresa = Empresa.query.get(empresa_id)
        if not empresa:
            return jsonify({'erro': 'Empresa não encontrada'}), 404
        
        # Gestores podem ver qualquer empresa
        _pode_ver_qualquer = usuario.tipo_usuario in [
            TipoUsuarioEnum.SUPERADMIN,
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
        ]
        
        if not _pode_ver_qualquer:
            # Permitir visualização se:
            # (1) é sua empresa matriz, OU
            # (2) tem acesso via UsuarioEmpresaAcesso, OU
            # (3) para filiais: tem acesso à empresa PAI, OU
            # (4) é o criador
            tem_acesso_direto = usuario.empresa_id == empresa_id
            tem_acesso_controle = access_control_service.can_access_empresa(usuario, empresa_id)
            tem_acesso_pai = (
                empresa.empresa_pai_id and 
                access_control_service.can_access_empresa(usuario, empresa.empresa_pai_id)
            )
            eh_criador = empresa.criado_por == usuario.id
            
            if not (tem_acesso_direto or tem_acesso_controle or tem_acesso_pai or eh_criador):
                return jsonify({'erro': 'Acesso negado'}), 403
        
        logger.info(f"[EMPRESA GET] Empresa {empresa_id} recuperada por usuário {usuario.id}")
        return jsonify(empresa.to_dict_completo()), 200
    
    except Exception as e:
        logger.warning(f"❌ Erro ao obter empresa {empresa_id} por usuário {usuario.id if usuario else 'DESCONHECIDO'}")
        logger.debug(f"[EMPRESA GET] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, f"recuperação de empresa {empresa_id}")
        return jsonify(erro), status

@empresa_bp.route('/empresas', methods=['POST'])
def criar_empresa():
    """Cria uma nova empresa."""
    # Verificar autenticação
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401

    # Permitir criação com empresas.criar ou unidades.criar (para filiais/unidades)
    if not _tem_permissao(usuario, PERMISSOES_EMPRESAS_OU_UNIDADES_CRIAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403
    
    dados = request.get_json()
    
    # Validar campos obrigatórios
    if not dados.get('nome'):
        return jsonify({'erro': 'Campo "nome" é obrigatório'}), 400
    
    # Validar campos únicos ANTES de tentar criar
    sucesso, msg_erro = validar_campos_empresa_criacao(dados)
    if not sucesso:
        logger.info(f"[EMPRESA CREATE] Validação falhou para usuário {usuario.id}: {msg_erro}")
        return jsonify({'erro': msg_erro, 'tipo_erro': 'VALIDACAO_CAMPOS'}), 400
    
    try:
        empresa = Empresa(
            nome=dados['nome'],
            cnpj=dados.get('cnpj'),
            email=dados.get('email'),
            telefone=dados.get('telefone'),
            endereco=dados.get('endereco'),
            cidade=dados.get('cidade'),
            estado=dados.get('estado'),
            cep=dados.get('cep'),
            responsavel=dados.get('responsavel'),
            status=dados.get('status', 'ATIVA'),
            plano=dados.get('plano', 'BASICO'),
            # Novos campos (doc.txt)
            razao_social=dados.get('razao_social'),
            nome_fantasia=dados.get('nome_fantasia'),
            bairro=dados.get('bairro'),
            cargo_responsavel=dados.get('cargo_responsavel'),
            descricao=dados.get('descricao'),
            logo_url=dados.get('logo_url'),
            carreiras_url=dados.get('carreiras_url'),
            carreiras_descricao=dados.get('carreiras_descricao'),
            carreiras_banner_url=dados.get('carreiras_banner_url'),
        )

        # Tipo da empresa (usar tipo do body, ou padrão MATRIZ)
        tipo = dados.get('tipo') or 'MATRIZ'
        print(f"[EMPRESA CREATE] Tipo recebido: {tipo}")
        try:
            empresa.tipo = TipoEmpresaEnum(tipo)
        except (ValueError, KeyError):
            empresa.tipo = TipoEmpresaEnum.MATRIZ
        
        # Empresa pai: prioridade
        # 1. Se veio no body, usar
        # 2. Senão, usar header X-Empresa-Id (empresa selecionada no frontend)
        print(f"[EMPRESA CREATE] Processando empresa_pai_id...")
        
        empresa_pai_id = None
        
        # 1. Tentar pegar do body
        if 'empresa_pai_id' in dados:
            val = dados.get('empresa_pai_id')
            print(f"[EMPRESA CREATE] empresa_pai_id no body: {val} (type: {type(val).__name__})")
            
            if val is None or val == 0 or val == '':
                print(f"[EMPRESA CREATE] empresa_pai_id no body é vazio, tentando header...")
            elif isinstance(val, int) and val > 0:
                empresa_pai_id = val
                print(f"[EMPRESA CREATE] ✓ empresa_pai_id do body (int): {empresa_pai_id}")
            elif isinstance(val, str) and val.strip():
                try:
                    empresa_pai_id = int(val)
                    print(f"[EMPRESA CREATE] ✓ empresa_pai_id do body (convertido): {empresa_pai_id}")
                except (ValueError, TypeError):
                    print(f"[EMPRESA CREATE] Erro ao converter empresa_pai_id '{val}', tentando header...")
        
        # 2. Se não achou no body, tentar header
        if not empresa_pai_id:
            header_empresa_id = request.headers.get('X-Empresa-Id')
            print(f"[EMPRESA CREATE] X-Empresa-Id do header: {header_empresa_id} (type: {type(header_empresa_id).__name__})")
            
            if header_empresa_id:
                try:
                    empresa_pai_id = int(header_empresa_id)
                    print(f"[EMPRESA CREATE] ✓ empresa_pai_id do header: {empresa_pai_id}")
                except (ValueError, TypeError):
                    print(f"[EMPRESA CREATE] Erro ao converter header X-Empresa-Id '{header_empresa_id}'")
                    empresa_pai_id = None
            else:
                print(f"[EMPRESA CREATE] Nenhum X-Empresa-Id no header")
        
        if empresa_pai_id:
            empresa.empresa_pai_id = empresa_pai_id
            print(f"[EMPRESA CREATE] ✓ Empresa criada COM empresa_pai_id={empresa_pai_id}")
        else:
            print(f"[EMPRESA CREATE] ✗ Empresa criada SEM empresa_pai_id (NULL)")
        
        # Marcar quem criou a empresa
        empresa.criado_por = usuario.id
        
        # Debug: logar o objeto empresa antes de adicionar ao DB
        print(f"[EMPRESA CREATE] Objeto empresa antes de db.session.add:")
        print(f"  - nome: {empresa.nome}")
        print(f"  - razao_social: {empresa.razao_social}")
        print(f"  - cnpj: {empresa.cnpj}")
        print(f"  - tipo: {empresa.tipo} (value: {empresa.tipo.value if empresa.tipo else None})")
        print(f"  - criado_por: {empresa.criado_por}")
        
        db.session.add(empresa)
        print(f"[EMPRESA CREATE] Adicionado à sessão, commitando...")
        db.session.commit()
        print(f"[EMPRESA CREATE] Commit bem-sucedido! Empresa ID={empresa.id}")
        
        return jsonify({
            'mensagem': 'Empresa criada com sucesso',
            'empresa': empresa.to_dict()
        }), 201
    
    except Exception as e:
        db.session.rollback()
        logger.warning(f"❌ Erro ao criar empresa por usuário {usuario.id}")
        logger.debug(f"[EMPRESA CREATE] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, "criação de empresa")
        return jsonify(erro), status

@empresa_bp.route('/empresas/<int:empresa_id>', methods=['PUT'])
def atualizar_empresa(empresa_id):
    """Atualiza dados de uma empresa:
    - ADMIN: pode editar qualquer empresa
    - PROFISSIONAL/RESPONSAVEL: pode editar apenas sua própria empresa
    """
    # Verificar autenticação
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401

    # Permitir edição com empresas.editar ou unidades.editar (para filiais/unidades)
    if not _tem_permissao(usuario, PERMISSOES_EMPRESAS_OU_UNIDADES_EDITAR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403
    
    empresa = Empresa.query.get(empresa_id)
    if not empresa:
        return jsonify({'erro': 'Empresa não encontrada'}), 404
    
    # Gestores podem editar qualquer empresa
    _pode_editar_qualquer = usuario.tipo_usuario in [
        TipoUsuarioEnum.SUPERADMIN,
        TipoUsuarioEnum.ADMIN,
        TipoUsuarioEnum.ADMINISTRADOR_ATS,
    ]
    
    if not _pode_editar_qualquer:
        # Permitir edição se:
        # (1) user tem acesso à empresa, OU
        # (2) user é o criador, OU
        # (3) para filiais: user tem acesso à empresa PAI
        pode_acessar = access_control_service.can_access_empresa(usuario, empresa_id)
        eh_criador = empresa.criado_por == usuario.id
        pode_acessar_pai = (
            empresa.empresa_pai_id and 
            access_control_service.can_access_empresa(usuario, empresa.empresa_pai_id)
        )
        
        if not (pode_acessar or eh_criador or pode_acessar_pai):
            return jsonify({'erro': 'Acesso negado'}), 403
    
    dados = request.get_json()
    
    # Validar campos únicos ANTES de tentar atualizar
    sucesso, msg_erro = validar_campos_empresa_atualizacao(dados, empresa_id)
    if not sucesso:
        logger.info(f"[EMPRESA UPDATE] Validação falhou para empresa {empresa_id} por usuário {usuario.id}: {msg_erro}")
        return jsonify({'erro': msg_erro, 'tipo_erro': 'VALIDACAO_CAMPOS'}), 400
    
    # Atualizar campos
    if 'nome' in dados:
        empresa.nome = dados['nome']
    
    if 'cnpj' in dados:
        empresa.cnpj = dados['cnpj']
    if 'email' in dados:
        empresa.email = dados['email']
    if 'telefone' in dados:
        empresa.telefone = dados['telefone']
    if 'endereco' in dados:
        empresa.endereco = dados['endereco']
    if 'cidade' in dados:
        empresa.cidade = dados['cidade']
    if 'estado' in dados:
        empresa.estado = dados['estado']
    if 'cep' in dados:
        empresa.cep = dados['cep']
    if 'responsavel' in dados:
        empresa.responsavel = dados['responsavel']

    # Novos campos editáveis (doc.txt)
    campos_extras = [
        'razao_social', 'nome_fantasia', 'bairro', 'cargo_responsavel',
        'descricao', 'logo_url', 'carreiras_url', 'carreiras_descricao',
        'carreiras_banner_url',
    ]
    for campo in campos_extras:
        if campo in dados:
            setattr(empresa, campo, dados[campo])

    if 'tipo' in dados:
        try:
            empresa.tipo = TipoEmpresaEnum(dados['tipo'])
        except ValueError:
            pass
    
    if 'empresa_pai_id' in dados:
        val = dados.get('empresa_pai_id')
        print(f"[EMPRESA UPDATE] empresa_pai_id raw: {val} (type: {type(val).__name__})")
        
        # Se é None ou 0 ou string vazia, limpar
        if val is None or val == 0 or val == '':
            print(f"[EMPRESA UPDATE] Limpando empresa_pai_id (era {val})")
            empresa.empresa_pai_id = None
        # Se já é número inteiro positivo, usar direto
        elif isinstance(val, int) and val > 0:
            empresa.empresa_pai_id = val
            print(f"[EMPRESA UPDATE] ✓ Setando empresa_pai_id para int: {val}")
        # Se é string, tentar converter
        elif isinstance(val, str) and val.strip():
            try:
                empresa_pai_id_int = int(val)
                empresa.empresa_pai_id = empresa_pai_id_int
                print(f"[EMPRESA UPDATE] ✓ Convertendo e setando empresa_pai_id: {empresa_pai_id_int}")
            except (ValueError, TypeError) as e:
                print(f"[EMPRESA UPDATE] Erro ao converter empresa_pai_id '{val}': {e}")
                empresa.empresa_pai_id = None
        else:
            print(f"[EMPRESA UPDATE] empresa_pai_id tipo desconhecido/inválido: {val}")
            empresa.empresa_pai_id = None
    
    # Apenas ADMIN pode alterar status e plano
    if usuario.tipo_usuario == TipoUsuarioEnum.ADMIN:
        if 'status' in dados:
            empresa.status = dados['status']
        if 'plano' in dados:
            empresa.plano = dados['plano']
    
    try:
        db.session.commit()
        logger.info(f"[EMPRESA UPDATE] Empresa {empresa_id} atualizada com sucesso por usuário {usuario.id}")
        return jsonify({
            'mensagem': 'Empresa atualizada com sucesso',
            'empresa': empresa.to_dict()
        }), 200
    except Exception as e:
        db.session.rollback()
        logger.warning(f"❌ Erro ao atualizar empresa {empresa_id} por usuário {usuario.id}")
        logger.debug(f"[EMPRESA UPDATE] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, f"atualização de empresa {empresa_id}")
        return jsonify(erro), status

@empresa_bp.route('/empresas/<int:empresa_id>', methods=['DELETE'])
def deletar_empresa(empresa_id):
    """Deleta uma empresa com base em permissões ATS."""
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401

    # Permitir deleção com empresas.excluir ou unidades.excluir (para filiais/unidades)
    if not _tem_permissao(usuario, PERMISSOES_EMPRESAS_OU_UNIDADES_EXCLUIR):
        return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    empresa = Empresa.query.get(empresa_id)
    if not empresa:
        return jsonify({'erro': 'Empresa não encontrada'}), 404

    # Gestores podem deletar qualquer empresa
    _pode_deletar_qualquer = usuario.tipo_usuario in [
        TipoUsuarioEnum.SUPERADMIN,
        TipoUsuarioEnum.ADMIN,
        TipoUsuarioEnum.ADMINISTRADOR_ATS,
    ]

    if not _pode_deletar_qualquer:
        # Permitir deleção se:
        # (1) user tem acesso à empresa, OU
        # (2) user é o criador, OU
        # (3) para filiais: user tem acesso à empresa PAI
        pode_acessar = access_control_service.can_access_empresa(usuario, empresa_id)
        eh_criador = empresa.criado_por == usuario.id
        pode_acessar_pai = (
            empresa.empresa_pai_id and 
            access_control_service.can_access_empresa(usuario, empresa.empresa_pai_id)
        )
        
        if not (pode_acessar or eh_criador or pode_acessar_pai):
            return jsonify({'erro': 'Acesso negado - permissão insuficiente'}), 403

    try:
        # Verificar se há filhos dependentes
        filhos = Empresa.query.filter_by(empresa_pai_id=empresa_id).first()
        if filhos:
            logger.warning(f"[EMPRESA DELETE] Tentativa de deletar empresa {empresa_id} com filhos dependentes por usuário {usuario.id}")
            return jsonify({
                'erro': 'Esta empresa tem filiais/unidades dependentes. Delete os filhos primeiro.',
                'tipo_erro': 'EMPRESA_COM_DEPENDENTES'
            }), 409
        
        db.session.delete(empresa)
        db.session.commit()
        logger.info(f"[EMPRESA DELETE] Empresa {empresa_id} deletada com sucesso por usuário {usuario.id}")
        return jsonify({'mensagem': 'Empresa deletada com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        logger.warning(f"❌ Erro ao deletar empresa {empresa_id} por usuário {usuario.id}")
        logger.debug(f"[EMPRESA DELETE] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, f"deleção de empresa {empresa_id}")
        return jsonify(erro), status

@empresa_bp.route('/empresas/<int:empresa_id>/usuarios', methods=['GET'])
def listar_usuarios_empresa(empresa_id):
    """Lista todos os usuários de uma empresa"""
    
    try:
        # Verificar autenticação
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        if not usuario_pode_consultar_usuarios_empresa(usuario):
            return jsonify({'erro': 'Acesso negado. Perfil sem permissão para listar usuários'}), 403

        # SUPERADMIN pode ver qualquer empresa; demais apenas sua empresa
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN and usuario.empresa_id != empresa_id:
            return jsonify({'erro': 'Acesso negado'}), 403
        
        empresa = Empresa.query.get(empresa_id)
        if not empresa:
            return jsonify({'erro': 'Empresa não encontrada'}), 404
        
        empresa_filial_id = request.args.get('empresa_filial_id', type=int)
        query = Usuario.query.filter_by(empresa_id=empresa_id)
        if empresa_filial_id is not None:
            query = query.filter_by(empresa_filial_id=empresa_filial_id)

        usuarios = query.all()
        
        logger.info(f"[EMPRESA USUARIOS] {len(usuarios)} usuários listados da empresa {empresa_id} por usuário {usuario.id}")
        return jsonify({
            'usuarios': [u.to_dict() for u in usuarios],
            'total': len(usuarios)
        }), 200
    
    except Exception as e:
        logger.warning(f"❌ Erro ao listar usuários da empresa {empresa_id} por usuário {usuario.id}")
        logger.debug(f"[EMPRESA USUARIOS] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, f"listagem de usuários da empresa {empresa_id}")
        return jsonify(erro), status

@empresa_bp.route('/empresas/<int:empresa_id>/estatisticas', methods=['GET'])
def obter_estatisticas_empresa(empresa_id):
    """Obtém estatísticas da empresa (pacientes, profissionais, etc)"""
    
    try:
        # Verificar autenticação
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Perfis ATS/gestão podem consultar estatísticas
        if usuario.tipo_usuario not in [
            TipoUsuarioEnum.SUPERADMIN,
            TipoUsuarioEnum.ADMIN,
            TipoUsuarioEnum.ADMINISTRADOR_ATS,
            TipoUsuarioEnum.DECISOR,
            TipoUsuarioEnum.ANALISTA,
        ]:
            return jsonify({'erro': 'Acesso negado. Perfil sem permissão para estatísticas'}), 403

        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN and usuario.empresa_id != empresa_id:
            return jsonify({'erro': 'Acesso negado'}), 403
        
        empresa = Empresa.query.get(empresa_id)
        if not empresa:
            return jsonify({'erro': 'Empresa não encontrada'}), 404
        
        stats = {
            'empresa_id': empresa_id,
            'nome_empresa': empresa.nome,
            'usuarios': len(empresa.usuarios),
            # 'pacientes': len(empresa.pacientes),
            # 'profissionais': len(empresa.profissionais),
            # 'planos_terapeuticos': len(empresa.planos_terapeuticos),
            # 'agendamentos': len(empresa.agendamentos),
            # 'checklists_diarios': len(empresa.checklists_diarios)
        }
        
        logger.info(f"[EMPRESA STATS] Estatísticas da empresa {empresa_id} solicitadas por usuário {usuario.id}")
        return jsonify(stats), 200
    
    except Exception as e:
        logger.warning(f"❌ Erro ao obter estatísticas da empresa {empresa_id} por usuário {usuario.id}")
        logger.debug(f"[EMPRESA STATS] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, f"estatísticas da empresa {empresa_id}")
        return jsonify(erro), status


@empresa_bp.route('/empresas/<int:empresa_id>/upload-logo', methods=['POST'])
def upload_logo_empresa(empresa_id):
    """Upload de logo da empresa com validação de tipo e tamanho."""
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401

    if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN and usuario.empresa_id != empresa_id:
        return jsonify({'erro': 'Acesso negado'}), 403

    if not usuario_pode_gerenciar_empresa(usuario):
        return jsonify({'erro': 'Acesso negado. Perfil sem permissão para upload de logo.'}), 403

    empresa = Empresa.query.get(empresa_id)
    if not empresa:
        return jsonify({'erro': 'Empresa não encontrada'}), 404

    if 'arquivo' not in request.files:
        return jsonify({'erro': 'Nenhum arquivo enviado'}), 400

    arquivo = request.files['arquivo']
    if not arquivo or not arquivo.filename:
        return jsonify({'erro': 'Arquivo inválido'}), 400

    if not allowed_image_file(arquivo.filename, arquivo.mimetype):
        return jsonify({'erro': 'Tipo de arquivo não permitido. Use PNG, JPG, JPEG, WEBP ou SVG.'}), 400

    arquivo.seek(0, os.SEEK_END)
    tamanho = arquivo.tell()
    arquivo.seek(0)
    if tamanho > MAX_LOGO_BYTES:
        return jsonify({'erro': 'Arquivo excede o limite de 2MB para logo'}), 400

    nome_seguro = secure_filename(arquivo.filename)
    ext = nome_seguro.rsplit('.', 1)[1].lower()
    nome_final = f"logo_{uuid.uuid4().hex}.{ext}"

    pasta_empresa = os.path.join(UPLOAD_EMPRESA_DIR, str(empresa_id))
    os.makedirs(pasta_empresa, exist_ok=True)
    caminho_final = os.path.join(pasta_empresa, nome_final)
    arquivo.save(caminho_final)

    antigo = extract_filename_from_url(empresa.logo_url)
    if antigo:
        caminho_antigo = os.path.join(pasta_empresa, antigo)
        if os.path.exists(caminho_antigo):
            try:
                os.remove(caminho_antigo)
            except OSError:
                pass

    try:
        empresa.logo_url = build_empresa_media_url(empresa_id, nome_final)
        db.session.commit()
        logger.info(f"[UPLOAD LOGO] Logo enviado para empresa {empresa_id} por usuário {usuario.id}")
        
        return jsonify({
            'mensagem': 'Logo enviado com sucesso',
            'logo_url': empresa.logo_url,
            'empresa': empresa.to_dict(),
        }), 200
    except Exception as e:
        db.session.rollback()
        # Limpar arquivo que foi salvo
        try:
            if os.path.exists(caminho_final):
                os.remove(caminho_final)
        except OSError:
            pass
        
        logger.warning(f"❌ Erro ao salvar logo para empresa {empresa_id} por usuário {usuario.id}")
        logger.debug(f"[UPLOAD LOGO] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, "upload de logo")
        return jsonify(erro), status


@empresa_bp.route('/empresas/<int:empresa_id>/upload-banner-carreiras', methods=['POST'])
def upload_banner_carreiras(empresa_id):
    """Upload de banner de carreiras com validação de tipo e tamanho."""
    usuario = obter_usuario_do_token()
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401

    if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN and usuario.empresa_id != empresa_id:
        return jsonify({'erro': 'Acesso negado'}), 403

    if not usuario_pode_gerenciar_empresa(usuario):
        return jsonify({'erro': 'Acesso negado. Perfil sem permissão para upload de banner.'}), 403

    empresa = Empresa.query.get(empresa_id)
    if not empresa:
        return jsonify({'erro': 'Empresa não encontrada'}), 404

    if 'arquivo' not in request.files:
        return jsonify({'erro': 'Nenhum arquivo enviado'}), 400

    arquivo = request.files['arquivo']
    if not arquivo or not arquivo.filename:
        return jsonify({'erro': 'Arquivo inválido'}), 400

    if not allowed_image_file(arquivo.filename, arquivo.mimetype):
        return jsonify({'erro': 'Tipo de arquivo não permitido. Use PNG, JPG, JPEG, WEBP ou SVG.'}), 400

    arquivo.seek(0, os.SEEK_END)
    tamanho = arquivo.tell()
    arquivo.seek(0)
    if tamanho > MAX_BANNER_BYTES:
        return jsonify({'erro': 'Arquivo excede o limite de 5MB para banner'}), 400

    nome_seguro = secure_filename(arquivo.filename)
    ext = nome_seguro.rsplit('.', 1)[1].lower()
    nome_final = f"banner_{uuid.uuid4().hex}.{ext}"

    pasta_empresa = os.path.join(UPLOAD_EMPRESA_DIR, str(empresa_id))
    os.makedirs(pasta_empresa, exist_ok=True)
    caminho_final = os.path.join(pasta_empresa, nome_final)
    arquivo.save(caminho_final)

    antigo = extract_filename_from_url(empresa.carreiras_banner_url)
    if antigo:
        caminho_antigo = os.path.join(pasta_empresa, antigo)
        if os.path.exists(caminho_antigo):
            try:
                os.remove(caminho_antigo)
            except OSError:
                pass

    try:
        empresa.carreiras_banner_url = build_empresa_media_url(empresa_id, nome_final)
        db.session.commit()
        logger.info(f"[UPLOAD BANNER] Banner enviado para empresa {empresa_id} por usuário {usuario.id}")
        
        return jsonify({
            'mensagem': 'Banner enviado com sucesso',
            'carreiras_banner_url': empresa.carreiras_banner_url,
            'empresa': empresa.to_dict(),
        }), 200
    except Exception as e:
        db.session.rollback()
        # Limpar arquivo que foi salvo
        try:
            if os.path.exists(caminho_final):
                os.remove(caminho_final)
        except OSError:
            pass
        
        logger.warning(f"❌ Erro ao salvar banner para empresa {empresa_id} por usuário {usuario.id}")
        logger.debug(f"[UPLOAD BANNER] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        erro, status = _tratar_erro_banco_dados(e, "upload de banner")
        return jsonify(erro), status


@empresa_bp.route('/empresas/<int:empresa_id>/midia/<path:filename>', methods=['GET'])
def servir_midia_empresa(empresa_id, filename):
    """Serve mídias de empresa (logo/banner). Endpoint público para página de carreiras."""
    try:
        empresa = Empresa.query.get(empresa_id)
        if not empresa:
            return jsonify({'erro': 'Empresa não encontrada'}), 404

        nome_arquivo = os.path.basename(filename)
        if not nome_arquivo:
            return jsonify({'erro': 'Arquivo inválido'}), 400

        pasta_empresa = os.path.join(UPLOAD_EMPRESA_DIR, str(empresa_id))
        caminho_arquivo = os.path.join(pasta_empresa, nome_arquivo)
        if not os.path.exists(caminho_arquivo):
            return jsonify({'erro': 'Arquivo não encontrado'}), 404

        return send_from_directory(pasta_empresa, nome_arquivo)
    
    except Exception as e:
        logger.warning(f"❌ Erro ao servir mídia {filename} da empresa {empresa_id}")
        logger.debug(f"[EMPRESA MIDIA] Detalhes: {type(e).__name__}")
        logger.debug(traceback.format_exc())
        
        return jsonify({'erro': 'Erro ao servir arquivo'}), 500
