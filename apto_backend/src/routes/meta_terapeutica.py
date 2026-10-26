from flask import Blueprint, request, jsonify
from datetime import datetime, date
from src.models import db, MetaTerapeutica, PlanoTerapeutico, StatusMetaEnum, Formulario, TipoUsuarioEnum, Paciente
from src.utils.auth_utils import requer_autenticacao

meta_terapeutica_bp = Blueprint('meta_terapeutica', __name__)

# -----------------------
# GETs
# -----------------------

@meta_terapeutica_bp.route('/metas-terapeuticas', methods=['GET'])
@requer_autenticacao
def listar_metas(usuario):
    try:
        query = MetaTerapeutica.query.join(PlanoTerapeutico).join(Paciente)
        
        # MULTITENANCY: Filtrar por empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            query = query.filter(Paciente.empresa_id == usuario.empresa_id)
        
        # PROFISSIONAL: só vê metas dos seus planos
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if not usuario.profissional_id:
                return jsonify([]), 200
            query = query.filter(PlanoTerapeutico.profissional_id == usuario.profissional_id)
        
        # RESPONSAVEL: só vê metas dos planos do seu filho
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if not usuario.paciente_id:
                return jsonify([]), 200
            query = query.filter(PlanoTerapeutico.paciente_id == usuario.paciente_id)
        
        metas = query.all()
        return jsonify([meta.to_dict() for meta in metas]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@meta_terapeutica_bp.route('/metas-terapeuticas/<int:meta_id>', methods=['GET'])
@requer_autenticacao
def obter_meta(usuario, meta_id):
    try:
        meta = MetaTerapeutica.query.get_or_404(meta_id)
        plano = meta.plano_terapeutico
        
        # MULTITENANCY: Verificar empresa através do plano (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - meta de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if plano.profissional_id != usuario.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if plano.paciente_id != usuario.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        return jsonify(meta.to_dict()), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@meta_terapeutica_bp.route('/metas-terapeuticas/plano/<int:plano_id>', methods=['GET'])
@requer_autenticacao
def listar_metas_por_plano(usuario, plano_id):
    try:
        # Buscar o plano para verificar empresa
        plano = PlanoTerapeutico.query.get_or_404(plano_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - plano de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != plano.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if usuario.paciente_id != plano.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        metas = MetaTerapeutica.query.filter_by(plano_id=plano_id).all()
        return jsonify([meta.to_dict() for meta in metas]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

# -----------------------
# POST
# -----------------------

@meta_terapeutica_bp.route('/metas-terapeuticas', methods=['POST'])
@requer_autenticacao
def criar_meta(usuario):
    try:
        dados = request.get_json()

        # Validações obrigatórias
        for campo in ['plano_id', 'descricao', 'data_inicio', 'data_previsao_termino']:
            if not dados.get(campo):
                return jsonify({'erro': f'{campo} é obrigatório'}), 400

        plano = PlanoTerapeutico.query.get(dados['plano_id'])
        if not plano:
            return jsonify({'erro': 'Plano terapêutico não encontrado'}), 404
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - plano de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != plano.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            return jsonify({'erro': 'Responsável não pode criar metas'}), 403

        # Datas
        try:
            data_inicio = datetime.strptime(dados['data_inicio'], '%Y-%m-%d').date()
            data_previsao_termino = datetime.strptime(dados['data_previsao_termino'], '%Y-%m-%d').date()
        except ValueError:
            return jsonify({'erro': 'Formato de data inválido. Use YYYY-MM-DD'}), 400

        if data_previsao_termino <= data_inicio:
            return jsonify({'erro': 'Data de término deve ser posterior à data de início'}), 400

        # Status
        status = StatusMetaEnum.EM_ANDAMENTO
        if dados.get('status'):
            try:
                status = StatusMetaEnum(dados['status'])
            except ValueError:
                return jsonify({'erro': 'Status inválido'}), 400

        # Obter empresa_id do paciente através do plano
        empresa_id = plano.paciente.empresa_id
        print(f"[DEBUG META] Usuario: {usuario.email}, Criando meta para plano empresa_id: {empresa_id}")
        
        if not empresa_id:
            return jsonify({'erro': 'Erro: Plano/Paciente sem empresa_id. Execute fix_empresa_id.py no backend.'}), 400
        
        # Criar meta
        meta = MetaTerapeutica(
            plano_id=dados['plano_id'],
            descricao=dados['descricao'],
            data_inicio=data_inicio,
            data_previsao_termino=data_previsao_termino,
            status=status,
            empresa_id=empresa_id
        )

        # Vincular múltiplos formulários existentes
        formulario_ids = dados.get('formularios', [])
        if formulario_ids:
            formularios = Formulario.query.filter(Formulario.id.in_(formulario_ids)).all()
            meta.formularios = formularios

        db.session.add(meta)
        db.session.commit()

        return jsonify(meta.to_dict()), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

# -----------------------
# PUT
# -----------------------

@meta_terapeutica_bp.route('/metas-terapeuticas/<int:meta_id>', methods=['PUT'])
@requer_autenticacao
def atualizar_meta(usuario, meta_id):
    try:
        meta = MetaTerapeutica.query.get_or_404(meta_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if meta.plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - meta de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != meta.plano.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            return jsonify({'erro': 'Responsável não pode atualizar metas'}), 403
        
        dados = request.get_json()
        
        if 'plano_id' in dados:
            plano = PlanoTerapeutico.query.get(dados['plano_id'])
            if not plano:
                return jsonify({'erro': 'Plano terapêutico não encontrado'}), 404
            meta.plano_id = dados['plano_id']

        if 'descricao' in dados:
            meta.descricao = dados['descricao']

        if 'data_inicio' in dados:
            try:
                meta.data_inicio = datetime.strptime(dados['data_inicio'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({'erro': 'Formato de data de início inválido'}), 400

        if 'data_previsao_termino' in dados:
            try:
                meta.data_previsao_termino = datetime.strptime(dados['data_previsao_termino'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({'erro': 'Formato de data de término inválido'}), 400

        if meta.data_previsao_termino <= meta.data_inicio:
            return jsonify({'erro': 'Data de término deve ser posterior à data de início'}), 400

        if 'status' in dados:
            try:
                meta.status = StatusMetaEnum(dados['status'])
            except ValueError:
                return jsonify({'erro': 'Status inválido'}), 400

        # Atualizar múltiplos formulários
        if 'formularios' in dados:
            formulario_ids = dados['formularios']
            formularios = Formulario.query.filter(Formulario.id.in_(formulario_ids)).all()
            meta.formularios = formularios

        db.session.commit()
        return jsonify(meta.to_dict()), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

# -----------------------
# DELETE
# -----------------------

@meta_terapeutica_bp.route('/metas-terapeuticas/<int:meta_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_meta(usuario, meta_id):
    try:
        meta = MetaTerapeutica.query.get_or_404(meta_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if meta.plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - meta de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != meta.plano.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            return jsonify({'erro': 'Responsável não pode deletar metas'}), 403
        db.session.delete(meta)
        db.session.commit()
        return jsonify({'mensagem': 'Meta terapêutica deletada com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

# -----------------------
# Concluir meta
# -----------------------

@meta_terapeutica_bp.route('/metas-terapeuticas/<int:meta_id>/concluir', methods=['PUT'])
@requer_autenticacao
def concluir_meta(usuario, meta_id):
    try:
        meta = MetaTerapeutica.query.get_or_404(meta_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if meta.plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - meta de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != meta.plano.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            return jsonify({'erro': 'Responsável não pode concluir metas'}), 403
        meta.status = StatusMetaEnum.CONCLUIDA
        db.session.commit()
        return jsonify(meta.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500
