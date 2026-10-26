from flask import Blueprint, request, jsonify
from datetime import datetime
from sqlalchemy.orm import joinedload
from src.models import db, TipoUsuarioEnum
from src.models.tarefa import Tarefa, StatusTarefaEnum
from src.models.paciente import Paciente
from src.models.profissional import Profissional
from src.models.usuario import Usuario
from src.utils.auth_utils import obter_usuario_do_token
import traceback

tarefa_bp = Blueprint('tarefa', __name__)

# --------------------------
# Listagens
# --------------------------
@tarefa_bp.route('/tarefas', methods=['GET'])
def listar_tarefas():
    """
    Listar tarefas filtrando por paciente_id (query param) ou por usuário
    Profissionais veem suas tarefas criadas
    Responsáveis veem tarefas do seu paciente
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Filtro por paciente_id (opcional)
        paciente_id = request.args.get('paciente_id', type=int)
        status = request.args.get('status', type=str)
        apenas_pendentes = request.args.get('apenas_pendentes', 'false').lower() == 'true'
        
        # Query base
        query = Tarefa.query.options(
            joinedload(Tarefa.paciente),
            joinedload(Tarefa.profissional)
        )
        
        # MULTITENANCY
        query = query.filter(Tarefa.empresa_id == usuario.empresa_id)
        
        # Filtros por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            # Profissional vê apenas suas tarefas criadas
            query = query.filter(Tarefa.profissional_id == usuario.id)
        
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            # Responsável vê tarefas do paciente vinculado
            if usuario.paciente_id:
                query = query.filter(Tarefa.paciente_id == usuario.paciente_id)
            else:
                return jsonify({'erro': 'Responsável sem paciente vinculado'}), 400
        
        # Filtrar por paciente_id se informado
        if paciente_id:
            query = query.filter(Tarefa.paciente_id == paciente_id)
        
        # Filtrar por status
        if status:
            try:
                status_enum = StatusTarefaEnum[status.upper()]
                query = query.filter(Tarefa.status == status_enum)
            except KeyError:
                return jsonify({'erro': f'Status inválido: {status}'}), 400
        
        # Apenas pendentes
        if apenas_pendentes:
            query = query.filter(Tarefa.concluida == False)
        
        tarefas = query.order_by(Tarefa.data_criacao.desc()).all()
        
        print(f"[TAREFAS] Usuário {usuario.id} - Retornando {len(tarefas)} tarefas")
        return jsonify([tarefa.to_dict_completo() for tarefa in tarefas]), 200
    
    except Exception as e:
        print(f"[TAREFAS] Erro em listar_tarefas: {str(e)}")
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

@tarefa_bp.route('/tarefas/<int:tarefa_id>', methods=['GET'])
def obter_tarefa(tarefa_id):
    """Obter uma tarefa específica com todos os anexos"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        tarefa = Tarefa.query.options(
            joinedload(Tarefa.paciente),
            joinedload(Tarefa.profissional),
            joinedload(Tarefa.anexos)
        ).get(tarefa_id)
        
        if not tarefa:
            return jsonify({'erro': 'Tarefa não encontrada'}), 404
        
        # MULTITENANCY
        if tarefa.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        # Verificar permissão
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if tarefa.profissional_id != usuario.id:
                return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if usuario.paciente_id != tarefa.paciente_id:
                return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        return jsonify(tarefa.to_dict_completo()), 200
    
    except Exception as e:
        print(f"[TAREFAS] Erro em obter_tarefa: {str(e)}")
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

@tarefa_bp.route('/pacientes/<int:paciente_id>/tarefas', methods=['GET'])
def listar_tarefas_paciente(paciente_id):
    """Listar todas as tarefas de um paciente específico"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Verificar se paciente existe
        paciente = Paciente.query.get(paciente_id)
        if not paciente:
            return jsonify({'erro': 'Paciente não encontrado'}), 404
        
        # MULTITENANCY
        if paciente.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar este paciente'}), 403
        
        # Verificar acesso ao paciente
        if usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if usuario.paciente_id != paciente_id:
                return jsonify({'erro': 'Sem permissão para acessar este paciente'}), 403
        
        tarefas = Tarefa.query.filter_by(paciente_id=paciente_id).options(
            joinedload(Tarefa.profissional),
            joinedload(Tarefa.anexos)
        ).order_by(Tarefa.data_criacao.desc()).all()
        
        return jsonify([tarefa.to_dict_completo() for tarefa in tarefas]), 200
    
    except Exception as e:
        print(f"[TAREFAS] Erro em listar_tarefas_paciente: {str(e)}")
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Criação de tarefa
# --------------------------
@tarefa_bp.route('/tarefas', methods=['POST'])
def criar_tarefa():
    """Criar nova tarefa (apenas profissional)"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Apenas profissional pode criar tarefas
        if usuario.tipo_usuario != TipoUsuarioEnum.PROFISSIONAL:
            return jsonify({'erro': 'Apenas profissionais podem criar tarefas'}), 403
        
        dados = request.get_json()
        
        # Validações
        if not dados.get('paciente_id'):
            return jsonify({'erro': 'paciente_id é obrigatório'}), 400
        
        if not dados.get('titulo'):
            return jsonify({'erro': 'título é obrigatório'}), 400
        
        # Verificar se paciente existe e pertence à mesma empresa
        paciente = Paciente.query.get(dados['paciente_id'])
        if not paciente:
            return jsonify({'erro': 'Paciente não encontrado'}), 404
        
        if paciente.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Paciente não pertence à sua empresa'}), 403
        
        # Verificar vínculo entre profissional e paciente
        tem_vinculo = paciente.tem_vinculo_com_profissional(usuario.id)
        if not tem_vinculo:
            return jsonify({'erro': 'Você não está vinculado a este paciente'}), 403
        
        # Criar tarefa
        tarefa = Tarefa(
            paciente_id=dados['paciente_id'],
            profissional_id=usuario.id,
            titulo=dados['titulo'],
            descricao=dados.get('descricao'),
            instrucoes=dados.get('instrucoes'),
            empresa_id=usuario.empresa_id
        )
        
        # Data de vencimento (opcional)
        if dados.get('data_vencimento'):
            try:
                tarefa.data_vencimento = datetime.fromisoformat(dados['data_vencimento'])
            except:
                return jsonify({'erro': 'data_vencimento em formato inválido'}), 400
        
        db.session.add(tarefa)
        db.session.commit()
        
        print(f"[TAREFAS] Profissional {usuario.id} criou tarefa {tarefa.id} para paciente {dados['paciente_id']}")
        return jsonify(tarefa.to_dict_completo()), 201
    
    except Exception as e:
        db.session.rollback()
        print(f"[TAREFAS] Erro em criar_tarefa: {str(e)}")
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Atualização de tarefa
# --------------------------
@tarefa_bp.route('/tarefas/<int:tarefa_id>', methods=['PUT'])
def atualizar_tarefa(tarefa_id):
    """
    Atualizar tarefa
    - Profissional: pode editar titulo, descricao, instrucoes, status, data_vencimento
    - Responsável: pode marcar como concluída e adicionar descricao_conclusao
    """
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        tarefa = Tarefa.query.get(tarefa_id)
        if not tarefa:
            return jsonify({'erro': 'Tarefa não encontrada'}), 404
        
        # MULTITENANCY
        if tarefa.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        dados = request.get_json()
        
        # Permissões por tipo de usuário
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if tarefa.profissional_id != usuario.id:
                return jsonify({'erro': 'Você não é o criador desta tarefa'}), 403
            
            # Profissional pode atualizar esses campos
            if 'titulo' in dados:
                tarefa.titulo = dados['titulo']
            
            if 'descricao' in dados:
                tarefa.descricao = dados['descricao']
            
            if 'instrucoes' in dados:
                tarefa.instrucoes = dados['instrucoes']
            
            if 'status' in dados:
                try:
                    tarefa.status = StatusTarefaEnum[dados['status'].upper()]
                except KeyError:
                    return jsonify({'erro': f'Status inválido: {dados["status"]}'}), 400
            
            if 'data_vencimento' in dados:
                if dados['data_vencimento']:
                    try:
                        tarefa.data_vencimento = datetime.fromisoformat(dados['data_vencimento'])
                    except:
                        return jsonify({'erro': 'data_vencimento em formato inválido'}), 400
                else:
                    tarefa.data_vencimento = None
        
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if usuario.paciente_id != tarefa.paciente_id:
                return jsonify({'erro': 'Você não é responsável por este paciente'}), 403
            
            # Responsável pode marcar como concluída e adicionar descrição
            if 'concluida' in dados:
                tarefa.concluida = dados['concluida']
                
                if dados['concluida'] and not tarefa.data_conclusao:
                    tarefa.data_conclusao = datetime.utcnow()
                    tarefa.status = StatusTarefaEnum.CONCLUIDA
            
            if 'descricao_conclusao' in dados:
                tarefa.descricao_conclusao = dados['descricao_conclusao']
            
            if 'observacoes_responsavel' in dados:
                tarefa.observacoes_responsavel = dados['observacoes_responsavel']
        
        db.session.commit()
        
        print(f"[TAREFAS] Usuário {usuario.id} atualizou tarefa {tarefa_id}")
        return jsonify(tarefa.to_dict_completo()), 200
    
    except Exception as e:
        db.session.rollback()
        print(f"[TAREFAS] Erro em atualizar_tarefa: {str(e)}")
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Deletar tarefa
# --------------------------
@tarefa_bp.route('/tarefas/<int:tarefa_id>', methods=['DELETE'])
def deletar_tarefa(tarefa_id):
    """Deletar tarefa (apenas o criador - profissional)"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        tarefa = Tarefa.query.get(tarefa_id)
        if not tarefa:
            return jsonify({'erro': 'Tarefa não encontrada'}), 404
        
        # MULTITENANCY
        if tarefa.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        # Apenas o criador (profissional) pode deletar
        if usuario.tipo_usuario != TipoUsuarioEnum.PROFISSIONAL or tarefa.profissional_id != usuario.id:
            return jsonify({'erro': 'Apenas o criador pode deletar a tarefa'}), 403
        
        db.session.delete(tarefa)
        db.session.commit()
        
        print(f"[TAREFAS] Profissional {usuario.id} deletou tarefa {tarefa_id}")
        return jsonify({'mensagem': 'Tarefa deletada com sucesso'}), 200
    
    except Exception as e:
        db.session.rollback()
        print(f"[TAREFAS] Erro em deletar_tarefa: {str(e)}")
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500

# --------------------------
# Estatísticas/Dashboard
# --------------------------
@tarefa_bp.route('/tarefas/dashboard/resumo', methods=['GET'])
def obter_resumo_tarefas():
    """Obter resumo de tarefas para dashboard"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        query = Tarefa.query.filter(Tarefa.empresa_id == usuario.empresa_id)
        
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            query = query.filter(Tarefa.profissional_id == usuario.id)
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if usuario.paciente_id:
                query = query.filter(Tarefa.paciente_id == usuario.paciente_id)
            else:
                return jsonify({'resumo': {}}), 200
        
        tarefas = query.all()
        
        resumo = {
            'total': len(tarefas),
            'concluidas': len([t for t in tarefas if t.concluida]),
            'pendentes': len([t for t in tarefas if not t.concluida]),
            'atrasadas': len([t for t in tarefas if t.esta_atrasada()]),
            'percentual_conclusao': round((len([t for t in tarefas if t.concluida]) / len(tarefas) * 100) if tarefas else 0, 2)
        }
        
        return jsonify({'resumo': resumo}), 200
    
    except Exception as e:
        print(f"[TAREFAS] Erro em obter_resumo_tarefas: {str(e)}")
        traceback.print_exc()
        return jsonify({'erro': str(e)}), 500
