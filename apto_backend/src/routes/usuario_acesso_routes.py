from flask import Blueprint, jsonify, request, current_app, make_response
from src.services.access_control_service import access_control_service
from src.utils.auth_utils import requer_autenticacao
from src.models import db, Empresa, UsuarioEmpresaAcesso
from functools import wraps

usuario_acesso_bp = Blueprint('usuario_acesso', __name__, url_prefix='/usuario')


def _json_no_cache(payload, status_code=200):
    response = make_response(jsonify(payload), status_code)
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0, private'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '0'
    response.headers.pop('ETag', None)
    response.headers.pop('Last-Modified', None)
    return response

def _tipo_empresa_str(empresa):
    tipo = getattr(empresa, 'tipo', None)
    if tipo is None:
        return None
    return tipo.value if hasattr(tipo, 'value') else str(tipo)

@usuario_acesso_bp.route('/acessos/empresas', methods=['GET'])
@requer_autenticacao
def obter_acessos_empresas(usuario):
    """
    Retorna todas as empresas que o usuário tem acesso legítimo
    """
    try:
        current_app.logger.info(f'[USUARIO_ACESSO] ===== OBTER ACESSOS EMPRESAS =====')
        current_app.logger.info(f'[USUARIO_ACESSO] Usuário ID={usuario.id}, Tipo={usuario.tipo_usuario}, empresa_id={usuario.empresa_id}')
        
        scope = access_control_service.get_user_scope(usuario)
        
        if scope.get('all_empresas'):
            empresas_query = Empresa.query.all()
        elif scope.get('empresa_ids'):
            empresas_query = Empresa.query.filter(Empresa.id.in_(scope['empresa_ids'])).all()
        else:
            empresas_query = []
        
        empresas = []
        for empresa in empresas_query:
            empresas.append({
                'id': empresa.id,
                'nome': empresa.nome,
                'nome_fantasia': getattr(empresa, 'nome_fantasia', None),
                'cnpj': getattr(empresa, 'cnpj', None),
                'tipo': _tipo_empresa_str(empresa),
                'empresa_pai_id': getattr(empresa, 'empresa_pai_id', None)
            })

        current_app.logger.info(f'[USUARIO_ACESSO] Retornando {len(empresas)} empresas autorizadas')
        current_app.logger.info(f'[USUARIO_ACESSO] ===== FIM OBTER ACESSOS EMPRESAS =====')
        
        return _json_no_cache({'empresas': empresas, 'total': len(empresas)})
        
    except Exception as e:
        current_app.logger.error(f'[USUARIO_ACESSO] Erro ao obter acessos de empresas: {str(e)}')
        import traceback
        current_app.logger.error(traceback.format_exc())
        return jsonify({'erro': 'Erro ao buscar empresas'}), 500


@usuario_acesso_bp.route('/acessos/unidades', methods=['GET'])
@requer_autenticacao
def obter_acessos_unidades(usuario):
    """
    Retorna todas as filiais/unidades que o usuário tem acesso legítimo
    """
    try:
        current_app.logger.info(f'[USUARIO_ACESSO] Carregando unidades para usuário ID={usuario.id}')
        
        scope = access_control_service.get_user_scope(usuario)
        
        if scope.get('all_empresas'):
            unidades_query = Empresa.query.filter(Empresa.tipo.in_(['FILIAL', 'UNIDADE'])).all()
        elif scope.get('empresa_ids'):
            unidades_query = Empresa.query.filter(
                Empresa.id.in_(scope['empresa_ids']),
                Empresa.tipo.in_(['FILIAL', 'UNIDADE'])
            ).all()
        else:
            unidades_query = []
        
        unidades = []
        for empresa in unidades_query:
            tipo_empresa = _tipo_empresa_str(empresa)
            unidades.append({
                'id': empresa.id,
                'nome': empresa.nome,
                'tipo': tipo_empresa,
                'empresa_pai_id': empresa.empresa_pai_id
            })
        
        return _json_no_cache({'unidades': unidades, 'total': len(unidades)})
        
    except Exception as e:
        current_app.logger.error(f'[USUARIO_ACESSO] Erro ao obter acessos de unidades: {str(e)}')
        import traceback
        current_app.logger.error(traceback.format_exc())
        return jsonify({'erro': 'Erro ao buscar unidades'}), 500


@usuario_acesso_bp.route('/empresa-selecionada', methods=['GET'])
@requer_autenticacao
def obter_empresa_selecionada(usuario):
    """
    Retorna a empresa selecionada atualmente no frontend (via localStorage/session)
    """
    try:
        # A empresa selecionada vem como parâmetro de query
        empresa_id = request.args.get('empresa_id', type=int)
        
        if not empresa_id:
            return jsonify({'erro': 'empresa_id é obrigatório'}), 400
        
        # Validar se o usuário tem acesso
        if not access_control_service.can_access_empresa(usuario, empresa_id):
            return jsonify({'erro': 'Usuário não tem acesso a esta empresa'}), 403
        
        empresa = db.session.query(Empresa).filter_by(id=empresa_id).first()
        
        if not empresa:
            return jsonify({'erro': 'Empresa não encontrada'}), 404
        
        return jsonify({
            'id': empresa.id,
            'nome': empresa.nome,
            'cnpj': empresa.cnpj if hasattr(empresa, 'cnpj') else None
        })
        
    except Exception as e:
        current_app.logger.error(f'[USUARIO_ACESSO] Erro ao obter empresa selecionada: {str(e)}')
        import traceback
        current_app.logger.error(traceback.format_exc())
        return jsonify({'erro': 'Erro ao buscar empresa'}), 500
