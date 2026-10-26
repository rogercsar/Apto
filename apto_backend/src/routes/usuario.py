from flask import Blueprint, jsonify, request
from src.models.usuario import Usuario, TipoUsuarioEnum, db
from src.models.empresa import Empresa
from src.models import PerfilAcesso, UsuarioPerfil, UsuarioEmpresaAcesso
from src.utils.auth_utils import requer_autenticacao

usuario_bp = Blueprint('usuario', __name__)


def _normalizar_perfil_id(valor):
    """Normaliza perfil_id recebido da API."""
    if valor in (None, '', 0, '0'):
        return None

    try:
        return int(valor)
    except (TypeError, ValueError):
        return None


def _buscar_perfil_usuario(usuario_id):
    """Retorna o ultimo perfil de acesso vinculado ao usuario."""
    row = (
        db.session.query(
            UsuarioPerfil.perfil_id,
            PerfilAcesso.codigo,
            PerfilAcesso.nome,
        )
        .join(PerfilAcesso, PerfilAcesso.id == UsuarioPerfil.perfil_id)
        .filter(UsuarioPerfil.usuario_id == usuario_id)
        .order_by(UsuarioPerfil.id.desc())
        .first()
    )

    if not row:
        return None

    return {
        'perfil_id': row[0],
        'perfil_codigo': row[1],
        'perfil_nome': row[2],
    }


def _enriquecer_usuario_com_perfil(usuario):
    """Converte usuario para dict incluindo perfil de acesso vinculado."""
    payload = usuario.to_dict()
    perfil_info = _buscar_perfil_usuario(usuario.id)

    payload['perfil_id'] = perfil_info['perfil_id'] if perfil_info else None
    payload['perfil_codigo'] = perfil_info['perfil_codigo'] if perfil_info else None
    payload['perfil_nome'] = perfil_info['perfil_nome'] if perfil_info else None
    return payload


def _atualizar_vinculo_perfil(usuario_id, perfil_id):
    """Mantem apenas um perfil vinculado por usuario."""
    UsuarioPerfil.query.filter_by(usuario_id=usuario_id).delete()

    if perfil_id is not None:
        db.session.add(UsuarioPerfil(usuario_id=usuario_id, perfil_id=perfil_id))


@usuario_bp.route('/me', methods=['GET'])
@requer_autenticacao
def obter_usuario_atual(usuario):
    """
    Retorna informações do usuário autenticado com debug
    """
    try:
        usuario_payload = _enriquecer_usuario_com_perfil(usuario)
        return jsonify({
            'usuario': usuario_payload,
            'debug': {
                'id': usuario.id,
                'email': usuario.email,
                'tipo_usuario': usuario.tipo_usuario.value if usuario.tipo_usuario else None,
                'perfil_id': usuario_payload.get('perfil_id'),
                'perfil_codigo': usuario_payload.get('perfil_codigo'),
                # 'profissional_id': getattr(usuario, 'profissional_id', None),
                # 'paciente_id': getattr(usuario, 'paciente_id', None),
                'ativo': usuario.ativo
            }
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@usuario_bp.route('/usuarios', methods=['GET'])
@requer_autenticacao
def listar_usuarios(usuario):
    """
    Lista usuários (pode filtrar por q=name/email e empresa_id)
    - SUPERADMIN: vê todos de todas as empresas
    - ADMIN: vê todos da sua empresa
    - PROFISSIONAL: vê apenas a si mesmo
    - RESPONSAVEL: vê apenas a si mesmo
    """
    try:
        q = request.args.get('q')
        
        # Obter empresa_id do contexto (permite filtro via header ou query param)
        empresa_id_param = request.args.get('empresa_id', type=int) or request.headers.get('X-Empresa-Id', type=int)
        
        print(f"[DEBUG USUARIOS] Query params: {dict(request.args)}")
        print(f"[DEBUG USUARIOS] empresa_id_param: {empresa_id_param}")
        print(f"[DEBUG USUARIOS] Usuario: {usuario.email}, empresa_id: {usuario.empresa_id}, tipo: {usuario.tipo_usuario}")
        
        # Se fornecido empresa_id_param, validar acesso
        empresa_id = usuario.empresa_id
        if empresa_id_param:
            print(f"[DEBUG USUARIOS] Validando acesso do usuario {usuario.id} para empresas: {empresa_id_param}")
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario.id,
                empresa_id=empresa_id_param
            ).first()
            print(f"[DEBUG USUARIOS] Acesso encontrado: {acesso is not None}")
            if acesso:
                empresa_id = empresa_id_param
                print(f"[DEBUG USUARIOS] Filtrando por empresa_id: {empresa_id}")
        
        query = Usuario.query
        
        # MULTITENANCY: Filtrar por empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            query = query.filter(Usuario.empresa_id == empresa_id)
        elif empresa_id:
            # SUPERADMIN pode escolher qual empresa ver
            query = query.filter(Usuario.empresa_id == empresa_id)
        
        # Se não for ADMIN ou SUPERADMIN, só pode ver a si mesmo
        if usuario.tipo_usuario not in [TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.SUPERADMIN]:
            query = query.filter(Usuario.id == usuario.id)
        
        unidade_id = request.args.get('empresa_filial_id', type=int)
        if unidade_id:
            # Somente SUPERADMIN pode consultar filial fora da empresa.
            if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
                query = query.filter(Usuario.empresa_filial_id == unidade_id)
            else:
                query = query.filter(Usuario.empresa_filial_id == unidade_id)

        if q:
            like = f"%{q}%"
            query = query.filter((Usuario.nome.ilike(like)) | (Usuario.email.ilike(like)))
        usuarios = query.all()
        return jsonify([_enriquecer_usuario_com_perfil(u) for u in usuarios]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@usuario_bp.route('/usuarios/<int:usuario_id>', methods=['GET'])
@requer_autenticacao
def obter_usuario(usuario, usuario_id):
    try:
        u = Usuario.query.get_or_404(usuario_id)
        
        # MULTITENANCY: Verificar empresa (exceto SUPERADMIN)
        if usuario.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            if u.empresa_id != usuario.empresa_id:
                return jsonify({'erro': 'Acesso negado - usuário de outra empresa'}), 403
        
        # Se não for ADMIN ou SUPERADMIN, só pode ver a si mesmo
        if usuario.tipo_usuario not in [TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.SUPERADMIN]:
            if usuario.id != usuario_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        return jsonify(_enriquecer_usuario_com_perfil(u)), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@usuario_bp.route('/usuarios', methods=['POST'])
@requer_autenticacao
def criar_usuario(usuario_logado):
    """
    Cria um novo usuário
    """
    try:
        # Apenas SUPERADMIN e ADMIN podem criar usuários
        if usuario_logado.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode criar usuários'}), 403
        
        data = request.get_json() or {}
        
        # Validações
        if not data.get('email') or not data.get('nome') or not data.get('tipo_usuario') or not data.get('senha'):
            return jsonify({'erro': 'Email, nome, tipo_usuario e senha são obrigatórios'}), 400
        
        # Verifica se email já existe
        if Usuario.query.filter_by(email=data['email']).first():
            return jsonify({'erro': 'Email já cadastrado'}), 400
        
        # MULTITENANCY: Tenta obter empresa_id do body/header primeiro (para todos)
        empresa_id = data.get('empresa_id') or request.headers.get('X-Empresa-Id', type=int)
        
        # Fallback para empresa_id do usuário logado
        if not empresa_id:
            empresa_id = usuario_logado.empresa_id
        
        # Para ADMIN (não SUPERADMIN), validar que tem acesso à empresa
        if usuario_logado.tipo_usuario == TipoUsuarioEnum.ADMIN and empresa_id:
            acesso = UsuarioEmpresaAcesso.query.filter_by(
                usuario_id=usuario_logado.id,
                empresa_id=empresa_id
            ).first()
            if not acesso:
                return jsonify({'erro': 'Você não tem acesso a essa empresa'}), 403
        
        print(f"[DEBUG USUARIO] Usuario ID: {usuario_logado.id}, Email: {usuario_logado.email}, Tipo: {usuario_logado.tipo_usuario}, empresa_id: {usuario_logado.empresa_id}")
        
        if not empresa_id:
            return jsonify({
                'erro': 'Seu usuário não possui empresa_id associada. Entre em contato com o administrador para vincular seu usuário a uma empresa.',
                'debug': f'Usuario {usuario_logado.email} (ID: {usuario_logado.id}) não tem empresa_id'
            }), 400

        unidade_id = data.get('empresa_filial_id')
        if unidade_id is None and usuario_logado.empresa_filial_id and usuario_logado.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            unidade_id = usuario_logado.empresa_filial_id

        if unidade_id is not None:
            empresa_filial = Empresa.query.filter_by(id=unidade_id, empresa_pai_id=empresa_id).first()
            if not empresa_filial:
                return jsonify({'erro': 'Filial/Unidade não encontrada para a empresa informada'}), 404

        perfil_id = _normalizar_perfil_id(data.get('perfil_id'))
        if data.get('perfil_id') not in (None, '', 0, '0') and perfil_id is None:
            return jsonify({'erro': 'perfil_id inválido'}), 400

        if perfil_id is not None:
            perfil = PerfilAcesso.query.filter_by(id=perfil_id, ativo=True).first()
            if not perfil:
                return jsonify({'erro': 'Perfil de acesso não encontrado'}), 404
        
        usuario = Usuario(
            email=data['email'],
            nome=data['nome'],
            tipo_usuario=TipoUsuarioEnum(data['tipo_usuario']),
            empresa_id=empresa_id,
            empresa_filial_id=unidade_id,
            ativo=data.get('ativo', True)
        )
        usuario.set_senha(data['senha'])
        
        db.session.add(usuario)

        # Salva usuario e aplica vinculo de perfil no mesmo commit
        db.session.flush()
        _atualizar_vinculo_perfil(usuario.id, perfil_id)
        
        # Criar registro de acesso à empresa MATRIZ
        acesso_empresa = UsuarioEmpresaAcesso(
            usuario_id=usuario.id,
            empresa_id=empresa_id
        )
        db.session.add(acesso_empresa)
        
        # Se há filial/unidade, também criar acesso a ela
        if unidade_id:
            acesso_filial = UsuarioEmpresaAcesso(
                usuario_id=usuario.id,
                empresa_id=unidade_id
            )
            db.session.add(acesso_filial)

        db.session.commit()
        
        return jsonify({'ok': True, 'usuario': _enriquecer_usuario_com_perfil(usuario)}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@usuario_bp.route('/usuarios/<int:usuario_id>', methods=['PUT'])
@requer_autenticacao
def atualizar_usuario(usuario_logado, usuario_id):
    """
    Atualiza um usuário existente
    """
    try:
        usuario = Usuario.query.get_or_404(usuario_id)
        
        # MULTITENANCY: Verificar empresa
        if usuario_logado.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            # ADMIN pode atualizar usuários de empresas que ele tem acesso
            if usuario_logado.tipo_usuario == TipoUsuarioEnum.ADMIN:
                acesso = UsuarioEmpresaAcesso.query.filter_by(
                    usuario_id=usuario_logado.id,
                    empresa_id=usuario.empresa_id
                ).first()
                if not acesso:
                    return jsonify({'erro': 'Acesso negado - usuário de outra empresa'}), 403
            else:
                # Outros tipos de usuário só podem atualizar a si mesmo
                if usuario_logado.id != usuario_id:
                    return jsonify({'erro': 'Acesso negado'}), 403
        
        # Apenas SUPERADMIN e ADMIN podem atualizar usuários (ou o próprio usuário)
        if usuario_logado.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            if usuario_logado.id != usuario_id:
                return jsonify({'erro': 'Acesso negado'}), 403
        
        data = request.get_json() or {}
        
        if 'email' in data:
            # Verifica se novo email já existe em outro usuário
            existente = Usuario.query.filter_by(email=data['email']).first()
            if existente and existente.id != usuario_id:
                return jsonify({'erro': 'Email já cadastrado por outro usuário'}), 400
            usuario.email = data['email']
        
        if 'nome' in data:
            usuario.nome = data['nome']
        
        if 'tipo_usuario' in data:
            usuario.tipo_usuario = TipoUsuarioEnum(data['tipo_usuario'])

        if 'empresa_filial_id' in data:
            unidade_id = data.get('empresa_filial_id')
            if unidade_id is None:
                usuario.empresa_filial_id = None
            else:
                empresa_filial = Empresa.query.filter_by(id=unidade_id, empresa_pai_id=usuario.empresa_id).first()
                if not empresa_filial:
                    return jsonify({'erro': 'Filial/Unidade não encontrada para a empresa do usuário'}), 404
                usuario.empresa_filial_id = unidade_id
        
        if 'ativo' in data:
            usuario.ativo = data['ativo']
        
        if 'senha' in data and data['senha']:
            usuario.set_senha(data['senha'])

        if 'perfil_id' in data:
            perfil_id = _normalizar_perfil_id(data.get('perfil_id'))
            if data.get('perfil_id') not in (None, '', 0, '0') and perfil_id is None:
                return jsonify({'erro': 'perfil_id inválido'}), 400

            if perfil_id is not None:
                perfil = PerfilAcesso.query.filter_by(id=perfil_id, ativo=True).first()
                if not perfil:
                    return jsonify({'erro': 'Perfil de acesso não encontrado'}), 404

            _atualizar_vinculo_perfil(usuario.id, perfil_id)
        
        db.session.commit()
        return jsonify({'ok': True, 'usuario': _enriquecer_usuario_com_perfil(usuario)}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@usuario_bp.route('/usuarios/<int:usuario_id>', methods=['DELETE'])
@requer_autenticacao
def deletar_usuario(usuario_logado, usuario_id):
    """
    Deleta um usuário
    """
    try:
        # Apenas SUPERADMIN e ADMIN podem deletar usuários
        if usuario_logado.tipo_usuario not in [TipoUsuarioEnum.SUPERADMIN, TipoUsuarioEnum.ADMIN]:
            return jsonify({'erro': 'Acesso negado - apenas ADMIN pode deletar usuários'}), 403
        
        usuario = Usuario.query.get_or_404(usuario_id)
        
        # MULTITENANCY: Verificar empresa
        if usuario_logado.tipo_usuario != TipoUsuarioEnum.SUPERADMIN:
            # ADMIN pode deletar usuários de empresas que ele tem acesso
            if usuario_logado.tipo_usuario == TipoUsuarioEnum.ADMIN:
                acesso = UsuarioEmpresaAcesso.query.filter_by(
                    usuario_id=usuario_logado.id,
                    empresa_id=usuario.empresa_id
                ).first()
                if not acesso:
                    return jsonify({'erro': 'Acesso negado - usuário de outra empresa'}), 403
        
        # Não pode deletar a si mesmo
        if usuario_logado.id == usuario_id:
            return jsonify({'erro': 'Você não pode deletar sua própria conta'}), 400
        
        print(f"[DEBUG DELETE USUARIO] Deletando usuario_id: {usuario_id}, usuario_logado: {usuario_logado.id}")
        
        # Limpar registros de perfil vinculados ao usuário (foreign key constraint)
        UsuarioPerfil.query.filter_by(usuario_id=usuario_id).delete()
        print(f"[DEBUG DELETE USUARIO] Registros de perfil deletados para usuario_id: {usuario_id}")
        
        # Limpar registros de acesso à empresa (foreign key constraint)
        UsuarioEmpresaAcesso.query.filter_by(usuario_id=usuario_id).delete()
        print(f"[DEBUG DELETE USUARIO] Registros de acesso deletados para usuario_id: {usuario_id}")
        
        # Agora deletar o usuário
        db.session.delete(usuario)
        db.session.commit()
        print(f"[DEBUG DELETE USUARIO] Success: usuario_id {usuario_id} deletado")
        return jsonify({'ok': True}), 200
    except Exception as e:
        print(f"[DEBUG DELETE USUARIO] Erro ao deletar: {str(e)}")
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500


@usuario_bp.route('/usuarios/<int:usuario_id>/assign-paciente/<int:paciente_id>', methods=['PUT'])
def assign_paciente(usuario_id, paciente_id):
    """
    Atribui o paciente ao usuário (responsável).
    Limpa qualquer outro usuário que estivesse vinculado ao mesmo paciente.
    """
    try:
        usuario = Usuario.query.get_or_404(usuario_id)
        # limpar qualquer usuário que esteja vinculado a esse paciente
        existente = Usuario.query.filter_by(paciente_id=paciente_id).first()
        if existente and existente.id != usuario.id:
            existente.paciente_id = None

        usuario.paciente_id = paciente_id
        db.session.commit()
        return jsonify({'ok': True, 'usuario': usuario.to_dict()}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500
