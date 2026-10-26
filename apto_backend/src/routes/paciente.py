from flask import Blueprint, request, jsonify
from datetime import datetime
from sqlalchemy.orm import joinedload
from src.models import db, Paciente, DiagnosticoEnum, TipoUsuarioEnum
from src.utils.auth_utils import requer_autenticacao, verificar_acesso_paciente, obter_pacientes_autorizados

paciente_bp = Blueprint('paciente', __name__)

@paciente_bp.route('/pacientes', methods=['GET'])
@requer_autenticacao
def listar_pacientes(usuario):
    """
    Lista pacientes conforme permissões do usuário
    - ADMIN: todos os pacientes
    - PROFISSIONAL: apenas pacientes com vínculo ativo
    - RESPONSAVEL: apenas seu filho
    ---
    tags:
      - Pacientes
    responses:
      200:
        description: Lista de pacientes autorizados
        schema:
          type: array
          items:
            type: object
            properties:
              id:
                type: integer
              nome:
                type: string
              data_nascimento:
                type: string
              responsavel:
                type: string
              contato:
                type: string
              diagnostico:
                type: string
      401:
        description: Não autenticado
    """
    try:
        # Obter IDs de pacientes autorizados
        paciente_ids_autorizados = obter_pacientes_autorizados(usuario)
        
        if not paciente_ids_autorizados:
            return jsonify([]), 200
        
        # Buscar pacientes autorizados
        pacientes = Paciente.query.filter(
            Paciente.id.in_(paciente_ids_autorizados)
        ).options(joinedload(Paciente.responsavel_usuario)).all()
        
        return jsonify([paciente.to_dict() for paciente in pacientes]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@paciente_bp.route('/pacientes/<int:paciente_id>', methods=['GET'])
@requer_autenticacao
def obter_paciente(usuario, paciente_id):
    """
    Obtém um paciente específico (com verificação de acesso)
    ---
    tags:
      - Pacientes
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
        description: ID do paciente
    responses:
      200:
        description: Paciente encontrado
      403:
        description: Acesso negado
      404:
        description: Paciente não encontrado
    """
    try:
        # Verificar se usuário tem acesso a este paciente
        if not verificar_acesso_paciente(usuario, paciente_id):
            return jsonify({'erro': 'Acesso negado a este paciente'}), 403
        
        paciente = Paciente.query.options(joinedload(Paciente.responsavel_usuario)).get_or_404(paciente_id)
        return jsonify(paciente.to_dict()), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@paciente_bp.route('/pacientes', methods=['POST'])
@requer_autenticacao
def criar_paciente(usuario):
    """
    Cria um novo paciente
    ---
    tags:
      - Pacientes
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - nome
            - data_nascimento
            - responsavel
            - contato
            - diagnostico
          properties:
            nome:
              type: string
            data_nascimento:
              type: string
              format: date
            responsavel:
              type: string
            contato:
              type: string
            diagnostico:
              type: string
              enum: [AUTISMO, DOWNS, ADHD]  # ajuste conforme DiagnosticoEnum
    responses:
      201:
        description: Paciente criado com sucesso
      400:
        description: Erro de validação
    """
    try:
        # Apenas SUPERADMIN e ADMIN podem criar pacientes
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode criar pacientes'}), 403
        
        dados = request.get_json()
        
        if not dados.get('nome'):
            return jsonify({'erro': 'Nome é obrigatório'}), 400
        if not dados.get('data_nascimento'):
            return jsonify({'erro': 'Data de nascimento é obrigatória'}), 400
        if not dados.get('responsavel'):
            return jsonify({'erro': 'Responsável é obrigatório'}), 400
        if not dados.get('contato'):
            return jsonify({'erro': 'Contato é obrigatório'}), 400
        if not dados.get('diagnostico'):
            return jsonify({'erro': 'Diagnóstico é obrigatório'}), 400
        
        try:
            diagnostico = DiagnosticoEnum(dados['diagnostico'])
        except ValueError:
            return jsonify({'erro': 'Diagnóstico inválido'}), 400
        
        try:
            data_nascimento = datetime.strptime(dados['data_nascimento'], '%Y-%m-%d').date()
        except ValueError:
            return jsonify({'erro': 'Formato de data inválido. Use YYYY-MM-DD'}), 400
        
        # MULTITENANCY: Usar empresa_id do usuário logado (exceto SUPERADMIN que pode especificar)
        empresa_id = usuario.empresa_id
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN and dados.get('empresa_id'):
            empresa_id = dados['empresa_id']
        
        print(f"[DEBUG PACIENTE] Usuario ID: {usuario.id}, Email: {usuario.email}, Tipo: {usuario.tipo_usuario}, empresa_id: {usuario.empresa_id}")
        
        if not empresa_id:
            return jsonify({
                'erro': 'Seu usuário não possui empresa_id associada. Entre em contato com o administrador para vincular seu usuário a uma empresa.',
                'debug': f'Usuario {usuario.email} (ID: {usuario.id}) não tem empresa_id'
            }), 400
        
        paciente = Paciente(
            nome=dados['nome'],
            data_nascimento=data_nascimento,
            responsavel=dados['responsavel'],
            contato=dados['contato'],
            diagnostico=diagnostico,
            empresa_id=empresa_id
        )
        
        db.session.add(paciente)
        db.session.commit()
        
        return jsonify(paciente.to_dict()), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@paciente_bp.route('/pacientes/<int:paciente_id>', methods=['PUT'])
@requer_autenticacao
def atualizar_paciente(usuario, paciente_id):
    """
    Atualiza um paciente existente
    ---
    tags:
      - Pacientes
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            nome:
              type: string
            data_nascimento:
              type: string
              format: date
            responsavel:
              type: string
            contato:
              type: string
            diagnostico:
              type: string
              enum: [AUTISMO, DOWNS, ADHD]  # ajuste conforme DiagnosticoEnum
    responses:
      200:
        description: Paciente atualizado
      400:
        description: Erro de validação
      404:
        description: Paciente não encontrado
    """
    try:
        paciente = Paciente.query.get_or_404(paciente_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - paciente de outra empresa'}), 403
        
        # Verificar permissão (apenas ADMIN e SUPERADMIN podem atualizar)
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode atualizar pacientes'}), 403
        
        dados = request.get_json()
        
        if 'nome' in dados:
            paciente.nome = dados['nome']
        if 'data_nascimento' in dados:
            try:
                paciente.data_nascimento = datetime.strptime(dados['data_nascimento'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({'erro': 'Formato de data inválido. Use YYYY-MM-DD'}), 400
        if 'responsavel' in dados:
            paciente.responsavel = dados['responsavel']
        if 'contato' in dados:
            paciente.contato = dados['contato']
        if 'diagnostico' in dados:
            try:
                paciente.diagnostico = DiagnosticoEnum(dados['diagnostico'])
            except ValueError:
                return jsonify({'erro': 'Diagnóstico inválido'}), 400
        
        db.session.commit()
        return jsonify(paciente.to_dict()), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@paciente_bp.route('/pacientes/<int:paciente_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_paciente(usuario, paciente_id):
    """
    Deleta um paciente
    ---
    tags:
      - Pacientes
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
    responses:
      200:
        description: Paciente deletado com sucesso
      404:
        description: Paciente não encontrado
    """
    try:
        # Apenas SUPERADMIN e ADMIN podem deletar pacientes
        if usuario.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode deletar pacientes'}), 403
        
        paciente = Paciente.query.get_or_404(paciente_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if paciente.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - paciente de outra empresa'}), 403
        db.session.delete(paciente)
        db.session.commit()
        return jsonify({'mensagem': 'Paciente deletado com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@paciente_bp.route('/pacientes/<int:paciente_id>/metas-e-formularios', methods=['GET'])
@requer_autenticacao
def obter_metas_e_formularios_paciente(usuario, paciente_id):
    """
    Obtém as metas e formulários vinculados a um paciente específico
    ---
    tags:
      - Pacientes
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
        description: ID do paciente
    responses:
      200:
        description: Metas e formulários do paciente
        schema:
          type: object
          properties:
            paciente:
              type: object
            metas:
              type: array
              items:
                type: object
            formularios:
              type: array
              items:
                type: object
      404:
        description: Paciente não encontrado
      403:
        description: Acesso negado
    """
    try:
        from src.models import PlanoTerapeutico, MetaTerapeutica, Formulario
        
        # Verificar permissão de acesso ao paciente
        if not verificar_acesso_paciente(usuario, paciente_id):
            return jsonify({'erro': 'Acesso negado a este paciente'}), 403
        
        # Usar .first() em vez de .get_or_404() para evitar HTML 404 response
        paciente = Paciente.query.filter_by(id=paciente_id).first()
        if not paciente:
            return jsonify({'erro': 'Paciente não encontrado'}), 404
        
        # Buscar todas as metas do paciente através de seus planos terapêuticos
        metas = []
        formularios_dict = {}  # Para evitar duplicatas
        
        if paciente.planos_terapeuticos:
            for plano in paciente.planos_terapeuticos:
                if plano.metas_terapeuticas:
                    for meta in plano.metas_terapeuticas:
                        try:
                            meta_dict = meta.to_dict()
                            meta_dict['paciente_id'] = paciente_id
                            meta_dict['plano_id'] = plano.id
                            metas.append(meta_dict)
                            
                            # Adicionar formulários vinculados à meta ao dicionário
                            if meta.formularios:
                                for form in meta.formularios:
                                    formularios_dict[form.id] = form
                        except Exception as meta_error:
                            print(f"Erro ao processar meta {meta.id}: {str(meta_error)}")
                            continue
        
        # Converter dicionário de formulários para lista
        formularios = []
        for f in formularios_dict.values():
            try:
                formularios.append(f.to_dict())
            except Exception as form_error:
                print(f"Erro ao processar formulário {f.id}: {str(form_error)}")
                continue
        
        return jsonify({
            'paciente': paciente.to_dict(),
            'metas': metas,
            'formularios': formularios
        }), 200
    except Exception as e:
        import traceback
        error_msg = str(e)
        print(f"Erro na rota /metas-e-formularios: {error_msg}")
        print(traceback.format_exc())
        return jsonify({'erro': error_msg, 'type': type(e).__name__}), 500
