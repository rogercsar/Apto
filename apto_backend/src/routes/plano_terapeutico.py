from flask import Blueprint, request, jsonify
from datetime import datetime
from src.models import db, PlanoTerapeutico, Paciente, Profissional, TipoUsuarioEnum
from src.utils.auth_utils import requer_autenticacao

plano_terapeutico_bp = Blueprint('plano_terapeutico', __name__)

@plano_terapeutico_bp.route('/planos-terapeuticos', methods=['GET'])
@requer_autenticacao
def listar_planos(usuario):
    """Lista planos terapêuticos (filtrado por permissão)"""
    try:
        query = PlanoTerapeutico.query.join(Paciente)
        
        # MULTITENANCY: Filtrar por empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            query = query.filter(Paciente.empresa_id == usuario.empresa_id)
        
        # PROFISSIONAL: só vê seus planos
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if not usuario.profissional_id:
                return jsonify([]), 200
            query = query.filter(PlanoTerapeutico.profissional_id == usuario.profissional_id)
        
        # RESPONSAVEL: só vê planos do seu filho
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if not usuario.paciente_id:
                return jsonify([]), 200
            query = query.filter(PlanoTerapeutico.paciente_id == usuario.paciente_id)
        
        planos = query.all()
        return jsonify([plano.to_dict() for plano in planos]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@plano_terapeutico_bp.route('/planos-terapeuticos/<int:plano_id>', methods=['GET'])
@requer_autenticacao
def obter_plano(usuario, plano_id):
    """Obtém um plano terapêutico específico"""
    try:
        plano = PlanoTerapeutico.query.get_or_404(plano_id)
        
        # MULTITENANCY: Verificar empresa através do paciente (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - plano de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if plano.profissional_id != usuario.profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if plano.paciente_id != usuario.paciente_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        return jsonify(plano.to_dict()), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@plano_terapeutico_bp.route('/planos-terapeuticos/paciente/<int:paciente_id>', methods=['GET'])
@requer_autenticacao
def listar_planos_por_paciente(usuario, paciente_id):
    """Lista planos terapêuticos de um paciente específico"""
    try:
        # Verificar acesso ao paciente (já inclui verificação de empresa)
        if not verificar_acesso_paciente(usuario, paciente_id):
            return jsonify({'erro': 'Acesso negado ao paciente'}), 403
        
        planos = PlanoTerapeutico.query.filter_by(paciente_id=paciente_id).all()
        return jsonify([plano.to_dict() for plano in planos]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@plano_terapeutico_bp.route('/planos-terapeuticos/profissional/<int:profissional_id>', methods=['GET'])
@requer_autenticacao
def listar_planos_por_profissional(usuario, profissional_id):
    """Lista planos terapêuticos de um profissional específico"""
    try:
        # Buscar o profissional para verificar empresa
        profissional = Profissional.query.get_or_404(profissional_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if profissional.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - profissional de outra empresa'}), 403
        
        # PROFISSIONAL só pode ver seus próprios planos
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != profissional_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        planos = PlanoTerapeutico.query.filter_by(profissional_id=profissional_id).all()
        return jsonify([plano.to_dict() for plano in planos]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@plano_terapeutico_bp.route('/planos-terapeuticos', methods=['POST'])
@requer_autenticacao
def criar_plano(usuario):
    """Cria um novo plano terapêutico"""
    try:
        dados = request.get_json()
        
        # Validações
        if not dados.get('paciente_id'):
            return jsonify({'erro': 'ID do paciente é obrigatório'}), 400
        if not dados.get('profissional_id'):
            return jsonify({'erro': 'ID do profissional é obrigatório'}), 400
        if not dados.get('objetivo_geral'):
            return jsonify({'erro': 'Objetivo geral é obrigatório'}), 400
        
        # Verificar se paciente e profissional existem
        paciente = Paciente.query.get(dados['paciente_id'])
        if not paciente:
            return jsonify({'erro': 'Paciente não encontrado'}), 404
        
        profissional = Profissional.query.get(dados['profissional_id'])
        if not profissional:
            return jsonify({'erro': 'Profissional não encontrado'}), 404
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - paciente de outra empresa'}), 403
            if profissional.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - profissional de outra empresa'}), 403
        
        # Verificar permissão por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if usuario.profissional_id != dados['profissional_id']:
                return jsonify({'erro': 'Acesso negado - profissional só pode criar planos para si mesmo'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            return jsonify({'erro': 'Responsável não pode criar planos'}), 403
        
        # Processar data de criação
        data_criacao = None
        if dados.get('data_criacao'):
            try:
                data_criacao = datetime.strptime(dados['data_criacao'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({'erro': 'Formato de data inválido. Use YYYY-MM-DD'}), 400
        
        # MULTITENANCY: Usar empresa_id do paciente (já validado que é da mesma empresa do usuário)
        empresa_id = paciente.empresa_id
        
        print(f"[DEBUG PLANO] Usuario: {usuario.email} (empresa_id: {usuario.empresa_id}), Criando plano para paciente empresa_id: {empresa_id}")
        
        if not empresa_id:
            return jsonify({
                'erro': 'Erro: Paciente sem empresa_id. Entre em contato com o administrador.',
                'debug': f'Paciente {paciente.nome} (ID: {paciente.id}) não tem empresa_id'
            }), 400
        
        # Criar plano terapêutico
        plano = PlanoTerapeutico(
            paciente_id=dados['paciente_id'],
            profissional_id=dados['profissional_id'],
            objetivo_geral=dados['objetivo_geral'],
            data_criacao=data_criacao,
            empresa_id=empresa_id
        )
        
        db.session.add(plano)
        db.session.commit()
        
        return jsonify(plano.to_dict()), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@plano_terapeutico_bp.route('/planos-terapeuticos/<int:plano_id>', methods=['PUT'])
@requer_autenticacao
def atualizar_plano(usuario, plano_id):
    """Atualiza um plano terapêutico existente"""
    try:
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
            return jsonify({'erro': 'Responsável não pode atualizar planos'}), 403
        
        dados = request.get_json()
        
        # Verificar se paciente existe (se está sendo alterado)
        if 'paciente_id' in dados:
            paciente = Paciente.query.get(dados['paciente_id'])
            if not paciente:
                return jsonify({'erro': 'Paciente não encontrado'}), 404
            # Verificar empresa do novo paciente
            if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
                if paciente.empresa_id != usuario.empresa_id:
                    return jsonify({'erro': 'Acesso negado - paciente de outra empresa'}), 403
            plano.paciente_id = dados['paciente_id']
        
        # Verificar se profissional existe (se está sendo alterado)
        if 'profissional_id' in dados:
            profissional = Profissional.query.get(dados['profissional_id'])
            if not profissional:
                return jsonify({'erro': 'Profissional não encontrado'}), 404
            # Verificar empresa do novo profissional
            if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
                if profissional.empresa_id != usuario.empresa_id:
                    return jsonify({'erro': 'Acesso negado - profissional de outra empresa'}), 403
            plano.profissional_id = dados['profissional_id']
        
        # Atualizar outros campos se fornecidos
        if 'objetivo_geral' in dados:
            plano.objetivo_geral = dados['objetivo_geral']
        if 'data_criacao' in dados:
            try:
                plano.data_criacao = datetime.strptime(dados['data_criacao'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({'erro': 'Formato de data inválido. Use YYYY-MM-DD'}), 400
        
        db.session.commit()
        return jsonify(plano.to_dict()), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@plano_terapeutico_bp.route('/planos-terapeuticos/<int:plano_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_plano(usuario, plano_id):
    """Deleta um plano terapêutico"""
    try:
        plano = PlanoTerapeutico.query.get_or_404(plano_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if plano.paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - plano de outra empresa'}), 403
        
        # Apenas SUPERADMIN e ADMIN podem deletar planos
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode deletar planos'}), 403
        db.session.delete(plano)
        db.session.commit()
        return jsonify({'mensagem': 'Plano terapêutico deletado com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

