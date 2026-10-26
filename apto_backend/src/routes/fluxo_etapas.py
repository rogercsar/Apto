"""
Rotas para Fluxo de Etapas do Processo Seletivo (doc.txt seção 4).
CRUD de fluxos reutilizáveis e vinculação com vagas.
"""

from flask import Blueprint, request, jsonify
from functools import wraps
from datetime import datetime
from src.models import (
    db, FluxoEtapas, EtapaFluxoModelo, EtapaProcesso, Vaga,
    TipoEtapaEnum, Usuario, TipoUsuarioEnum, UsuarioEmpresaAcesso
)
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token

fluxo_etapas_bp = Blueprint('fluxo_etapas', __name__)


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
    
    from src.services.access_control_service import access_control_service
    # Se foi fornecido empresa_id_param, validar acesso
    if empresa_id_param:
        if access_control_service.can_access_empresa(usuario, empresa_id_param):
            return empresa_id_param

    scope = access_control_service.get_user_scope(usuario)
    if not scope.get('all_empresas') and scope.get('empresa_ids'):
        if usuario.empresa_id and usuario.empresa_id in scope['empresa_ids']:
            return usuario.empresa_id
        return scope['empresa_ids'][0]

    return usuario.empresa_id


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
            return jsonify({'erro': 'Acesso negado.'}), 403
        return f(*args, **kwargs)
    return decorated_function


# ========================
# CRUD de Fluxos de Etapas
# ========================

@requer_autenticacao
@fluxo_etapas_bp.route('/fluxos-etapas', methods=['GET'])
def listar_fluxos():
    """
    Lista todos os fluxos de etapas da empresa.
    Filtros: status, unidade_id
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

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
                return jsonify({'fluxos': [], 'total': 0}), 200

            if empresa_id_param and empresa_id_param in allowed_ids:
                descendentes = access_control_service.obter_descendentes_empresa(empresa_id_param)
                empresa_ids = [eid for eid in descendentes if eid in allowed_ids]
                if not empresa_ids:
                    empresa_ids = [empresa_id_param]
            else:
                empresa_ids = list(allowed_ids)

        query = FluxoEtapas.query.filter(FluxoEtapas.empresa_id.in_(empresa_ids))

        status = request.args.get('status')
        if status:
            query = query.filter_by(status=status)

        empresa_filial_id = request.args.get('empresa_filial_id', type=int)
        if empresa_filial_id:
            query = query.filter_by(empresa_filial_id=empresa_filial_id)

        fluxos = query.order_by(FluxoEtapas.data_criacao.desc()).all()

        return jsonify({
            'fluxos': [f.to_dict() for f in fluxos],
            'total': len(fluxos)
        }), 200

    except Exception as e:
        print(f"[FLUXO] Erro em listar_fluxos: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao listar fluxos: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@fluxo_etapas_bp.route('/fluxos-etapas', methods=['POST'])
def criar_fluxo():
    """
    Cria um novo fluxo de etapas (doc.txt 4.1).
    Body: { nome, descricao, unidade_id, etapas: [{tipo_etapa, titulo, descricao, ordem, responsavel_tipo, duracao_estimada}] }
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
        if not dados.get('nome'):
            return jsonify({'erro': 'Nome do fluxo é obrigatório'}), 400

        fluxo = FluxoEtapas(
            nome=dados['nome'],
            descricao=dados.get('descricao'),
            status=dados.get('status', 'ATIVO'),
            empresa_id=empresa_id,
            empresa_filial_id=dados.get('empresa_filial_id'),
            criado_por=usuario.id,
        )
        db.session.add(fluxo)
        db.session.flush()  # Para obter o ID

        # Criar etapas do fluxo
        etapas = dados.get('etapas', [])
        for idx, etapa_data in enumerate(etapas):
            tipo_etapa_str = etapa_data.get('tipo_etapa', 'PERSONALIZADA')
            try:
                tipo_etapa = TipoEtapaEnum(tipo_etapa_str)
            except ValueError:
                tipo_etapa = TipoEtapaEnum.PERSONALIZADA

            etapa = EtapaFluxoModelo(
                fluxo_id=fluxo.id,
                tipo_etapa=tipo_etapa,
                ordem=etapa_data.get('ordem', idx + 1),
                titulo=etapa_data.get('titulo', f'Etapa {idx + 1}'),
                descricao=etapa_data.get('descricao'),
                responsavel_tipo=etapa_data.get('responsavel_tipo'),
                duracao_estimada=etapa_data.get('duracao_estimada'),
                sub_etapas=etapa_data.get('sub_etapas') if isinstance(etapa_data.get('sub_etapas'), str) else None,
            )
            
            # Se sub_etapas vier como objeto/lista, converter para JSON
            if etapa_data.get('sub_etapas') and not isinstance(etapa_data.get('sub_etapas'), str):
                import json
                etapa.sub_etapas = json.dumps(etapa_data.get('sub_etapas'))

            db.session.add(etapa)

        db.session.commit()

        return jsonify({
            'mensagem': 'Fluxo criado com sucesso',
            'fluxo': fluxo.to_dict()
        }), 201

    except Exception as e:
        db.session.rollback()
        print(f"[FLUXO] Erro em criar_fluxo: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'erro': f'Erro ao criar fluxo: {str(e)}'}), 500


@requer_autenticacao
@requer_autenticacao
@fluxo_etapas_bp.route('/fluxos-etapas/<int:fluxo_id>', methods=['GET'])
def obter_fluxo(fluxo_id):
    """Obtém um fluxo de etapas por ID respeitando empresa_id do contexto"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
 
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        fluxo = FluxoEtapas.query.filter(
            FluxoEtapas.id == fluxo_id,
            FluxoEtapas.empresa_id.in_(empresa_ids)
        ).first()

        if not fluxo:
            return jsonify({'erro': 'Fluxo não encontrado'}), 404

        return jsonify(fluxo.to_dict()), 200

    except Exception as e:
        return jsonify({'erro': f'Erro ao obter fluxo: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@fluxo_etapas_bp.route('/fluxos-etapas/<int:fluxo_id>', methods=['PUT'])
def atualizar_fluxo(fluxo_id):
    """
    Atualiza um fluxo de etapas e suas etapas.
    Permite adicionar, remover e reordenar etapas.
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        dados = request.json
        empresa_id = _obter_empresa_do_contexto(usuario, dados)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
 
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        fluxo = FluxoEtapas.query.filter(
            FluxoEtapas.id == fluxo_id,
            FluxoEtapas.empresa_id.in_(empresa_ids)
        ).first()

        if not fluxo:
            return jsonify({'erro': 'Fluxo não encontrado'}), 404

        # Atualizar campos do fluxo
        if 'nome' in dados:
            fluxo.nome = dados['nome']
        if 'descricao' in dados:
            fluxo.descricao = dados['descricao']
        if 'status' in dados:
            fluxo.status = dados['status']
        if 'empresa_filial_id' in dados:
            fluxo.empresa_filial_id = dados['empresa_filial_id']

        # Se etapas foram enviadas, substituir todas
        if 'etapas' in dados:
            # Remover etapas antigas
            EtapaFluxoModelo.query.filter_by(fluxo_id=fluxo.id).delete()

            # Criar novas etapas
            for idx, etapa_data in enumerate(dados['etapas']):
                tipo_etapa_str = etapa_data.get('tipo_etapa', 'PERSONALIZADA')
                try:
                    tipo_etapa = TipoEtapaEnum(tipo_etapa_str)
                except ValueError:
                    tipo_etapa = TipoEtapaEnum.PERSONALIZADA

                etapa = EtapaFluxoModelo(
                    fluxo_id=fluxo.id,
                    tipo_etapa=tipo_etapa,
                    ordem=etapa_data.get('ordem', idx + 1),
                    titulo=etapa_data.get('titulo', f'Etapa {idx + 1}'),
                    descricao=etapa_data.get('descricao'),
                    responsavel_tipo=etapa_data.get('responsavel_tipo'),
                    duracao_estimada=etapa_data.get('duracao_estimada'),
                    sub_etapas=etapa_data.get('sub_etapas') if isinstance(etapa_data.get('sub_etapas'), str) else None,
                )
                
                # Se sub_etapas vier como objeto/lista, converter para JSON
                if etapa_data.get('sub_etapas') and not isinstance(etapa_data.get('sub_etapas'), str):
                    import json
                    etapa.sub_etapas = json.dumps(etapa_data.get('sub_etapas'))

                db.session.add(etapa)

        db.session.commit()

        return jsonify({
            'mensagem': 'Fluxo atualizado com sucesso',
            'fluxo': fluxo.to_dict()
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao atualizar fluxo: {str(e)}'}), 500


@requer_autenticacao
@apenas_admin_ou_analista
@fluxo_etapas_bp.route('/fluxos-etapas/<int:fluxo_id>', methods=['DELETE'])
def deletar_fluxo(fluxo_id):
    """Deleta um fluxo de etapas respeitando empresa_id do contexto"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Usuário não identificado'}), 401

        empresa_id = _obter_empresa_do_contexto(usuario)
        if not empresa_id:
            return jsonify({'erro': 'Empresa não identificada'}), 401
 
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
        fluxo = FluxoEtapas.query.filter(
            FluxoEtapas.id == fluxo_id,
            FluxoEtapas.empresa_id.in_(empresa_ids)
        ).first()

        if not fluxo:
            return jsonify({'erro': 'Fluxo não encontrado'}), 404

        # Verificar se há vagas vinculadas
        vagas_vinculadas = Vaga.query.filter_by(fluxo_etapas_id=fluxo_id).count()
        if vagas_vinculadas > 0:
            return jsonify({
                'erro': f'Não é possível excluir. Existem {vagas_vinculadas} vaga(s) vinculada(s) a este fluxo.'
            }), 409

        db.session.delete(fluxo)
        db.session.commit()

        return jsonify({'mensagem': 'Fluxo excluído com sucesso'}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao excluir fluxo: {str(e)}'}), 500


# ========================
# Vincular Fluxo à Vaga
# ========================

@requer_autenticacao
@apenas_admin_ou_analista
@fluxo_etapas_bp.route('/fluxos-etapas/<int:fluxo_id>/vincular-vaga/<int:vaga_id>', methods=['POST'])
def vincular_fluxo_vaga(fluxo_id, vaga_id):
    """
    Vincula um fluxo de etapas a uma vaga (doc.txt 4.3).
    Copia as etapas do fluxo modelo para as etapas do processo da vaga.
    """
    try:
        usuario = obter_usuario_do_token()
        empresa_id = _obter_empresa_do_contexto(usuario)
        if not usuario or not empresa_id:
            return jsonify({'erro': 'Usuário não identificado ou sem empresa'}), 401
 
        from src.services.access_control_service import access_control_service
        empresa_ids = access_control_service.obter_descendentes_empresa(empresa_id)
 
        fluxo = FluxoEtapas.query.filter(
            FluxoEtapas.id == fluxo_id,
            FluxoEtapas.empresa_id.in_(empresa_ids)
        ).first()
 
        if not fluxo:
            return jsonify({'erro': 'Fluxo não encontrado'}), 404
 
        vaga = Vaga.query.filter(
            Vaga.id == vaga_id,
            db.or_(
                Vaga.empresa_id.in_(empresa_ids),
                Vaga.empresa_filial_id.in_(empresa_ids)
            )
        ).first()

        if not vaga:
            return jsonify({'erro': 'Vaga não encontrada'}), 404

        # Remover etapas existentes da vaga (se houver)
        EtapaProcesso.query.filter_by(vaga_id=vaga_id).delete()

        # Copiar etapas do fluxo modelo para a vaga
        for etapa_modelo in fluxo.etapas:
            etapa_vaga = EtapaProcesso(
                vaga_id=vaga_id,
                tipo_etapa=etapa_modelo.tipo_etapa,
                ordem=etapa_modelo.ordem,
                titulo=etapa_modelo.titulo,
                descricao=etapa_modelo.descricao,
                duracao_estimada=etapa_modelo.duracao_estimada,
                sub_etapas=etapa_modelo.sub_etapas,
                fluxo_origem_id=fluxo_id,
                empresa_id=usuario.empresa_id,
            )
            db.session.add(etapa_vaga)

        # Vincular fluxo à vaga
        vaga.fluxo_etapas_id = fluxo_id

        db.session.commit()

        return jsonify({
            'mensagem': f'Fluxo "{fluxo.nome}" vinculado à vaga "{vaga.titulo}" com sucesso',
            'etapas_criadas': len(fluxo.etapas)
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao vincular fluxo: {str(e)}'}), 500
