from flask import Blueprint, request, jsonify, send_file, current_app
from src.models import db
from src.models.anexo_tarefa import AnexoTarefa
from src.models.tarefa import Tarefa
from src.models.usuario import Usuario, TipoUsuarioEnum
from src.utils.auth_utils import obter_usuario_do_token
from werkzeug.utils import secure_filename
import os
from datetime import datetime
import traceback

anexo_tarefa_bp = Blueprint('anexo_tarefa', __name__)

# Configurações de upload
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'uploads', 'tarefas')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'mp4', 'avi', 'mov', 'mp3', 'wav', 'zip', 'rar', 'txt'}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB

# Criar pasta de uploads se não existir
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@anexo_tarefa_bp.route('/anexos-tarefas', methods=['POST'])
def upload_anexo_tarefa():
    """Upload de arquivo anexo para tarefa"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Verificar se tem arquivo
        if 'arquivo' not in request.files:
            return jsonify({'erro': 'Nenhum arquivo foi enviado'}), 400
        
        arquivo = request.files['arquivo']
        
        if arquivo.filename == '':
            return jsonify({'erro': 'Nenhum arquivo foi selecionado'}), 400
        
        if not allowed_file(arquivo.filename):
            return jsonify({'erro': 'Tipo de arquivo não permitido'}), 400
        
        # Verificar tamanho
        arquivo.seek(0, os.SEEK_END)
        tamanho = arquivo.tell()
        arquivo.seek(0)
        
        if tamanho > MAX_FILE_SIZE:
            return jsonify({'erro': f'Arquivo muito grande. Máximo permitido: 50MB'}), 400
        
        # Obter dados do formulário
        tarefa_id = request.form.get('tarefa_id')
        descricao = request.form.get('descricao', '')
        
        if not tarefa_id:
            return jsonify({'erro': 'ID da tarefa é obrigatório'}), 400
        
        # Verificar se tarefa existe
        tarefa = Tarefa.query.get(tarefa_id)
        if not tarefa:
            return jsonify({'erro': 'Tarefa não encontrada'}), 404
        
        # Verificar permissão multitenancy
        if tarefa.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        # Verificar permissão: apenas profissional criador ou responsável podem adicionar anexos
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if tarefa.profissional_id != usuario.id:
                return jsonify({'erro': 'Apenas o criador da tarefa pode adicionar anexos'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if usuario.paciente_id != tarefa.paciente_id:
                return jsonify({'erro': 'Você não é responsável por este paciente'}), 403
        
        # Gerar nome único para o arquivo
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        nome_seguro = secure_filename(arquivo.filename)
        nome_unico = f"{timestamp}_{nome_seguro}"
        
        # Criar subpasta por tarefa para organização
        pasta_tarefa = os.path.join(UPLOAD_FOLDER, str(tarefa_id))
        os.makedirs(pasta_tarefa, exist_ok=True)
        
        caminho_completo = os.path.join(pasta_tarefa, nome_unico)
        
        # Salvar arquivo
        arquivo.save(caminho_completo)
        
        # Criar registro no banco
        anexo = AnexoTarefa(
            tarefa_id=tarefa_id,
            nome_arquivo=arquivo.filename,
            tipo_arquivo=arquivo.content_type,
            tamanho_bytes=tamanho,
            caminho_arquivo=caminho_completo,
            descricao=descricao,
            criado_por_id=usuario.id,
            empresa_id=usuario.empresa_id
        )
        
        db.session.add(anexo)
        db.session.commit()
        
        print(f"[ANEXOS TAREFAS] Usuário {usuario.id} fez upload de anexo para tarefa {tarefa_id}")
        return jsonify(anexo.to_dict()), 201
        
    except Exception as e:
        db.session.rollback()
        print(f"[ANEXOS TAREFAS] Erro ao fazer upload de anexo: {str(e)}")
        traceback.print_exc()
        current_app.logger.error(f"Erro ao fazer upload de anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_tarefa_bp.route('/anexos-tarefas/<int:anexo_id>', methods=['GET'])
def get_anexo_tarefa(anexo_id):
    """Obter informações de um anexo específico"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        anexo = AnexoTarefa.query.get(anexo_id)
        
        if not anexo:
            return jsonify({'erro': 'Anexo não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if anexo.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar este anexo'}), 403
        
        return jsonify(anexo.to_dict()), 200
        
    except Exception as e:
        print(f"[ANEXOS TAREFAS] Erro ao obter anexo: {str(e)}")
        traceback.print_exc()
        current_app.logger.error(f"Erro ao obter anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_tarefa_bp.route('/anexos-tarefas/<int:anexo_id>/download', methods=['GET'])
def download_anexo_tarefa(anexo_id):
    """Download de arquivo anexo"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        anexo = AnexoTarefa.query.get(anexo_id)
        
        if not anexo:
            return jsonify({'erro': 'Anexo não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if anexo.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar este anexo'}), 403
        
        # Verificar se arquivo existe
        if not os.path.exists(anexo.caminho_arquivo):
            return jsonify({'erro': 'Arquivo não encontrado no servidor'}), 404
        
        return send_file(
            anexo.caminho_arquivo,
            as_attachment=True,
            download_name=anexo.nome_arquivo,
            mimetype=anexo.tipo_arquivo
        )
        
    except Exception as e:
        print(f"[ANEXOS TAREFAS] Erro ao fazer download de anexo: {str(e)}")
        traceback.print_exc()
        current_app.logger.error(f"Erro ao fazer download de anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_tarefa_bp.route('/anexos-tarefas/<int:anexo_id>', methods=['DELETE'])
def delete_anexo_tarefa(anexo_id):
    """Deletar anexo (apenas quem fez upload ou profissional criador da tarefa)"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        anexo = AnexoTarefa.query.get(anexo_id)
        
        if not anexo:
            return jsonify({'erro': 'Anexo não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if anexo.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para deletar este anexo'}), 403
        
        # Verificar permissão: quem fez upload ou profissional criador
        if usuario.id != anexo.criado_por_id:
            # Se não é quem fez upload, precisa ser o profissional criador da tarefa
            if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
                if anexo.tarefa.profissional_id != usuario.id:
                    return jsonify({'erro': 'Sem permissão para deletar este anexo'}), 403
            else:
                return jsonify({'erro': 'Sem permissão para deletar este anexo'}), 403
        
        # Deletar arquivo físico
        if os.path.exists(anexo.caminho_arquivo):
            os.remove(anexo.caminho_arquivo)
        
        # Deletar registro do banco
        db.session.delete(anexo)
        db.session.commit()
        
        print(f"[ANEXOS TAREFAS] Usuário {usuario.id} deletou anexo {anexo_id}")
        return jsonify({'mensagem': 'Anexo deletado com sucesso'}), 200
        
    except Exception as e:
        db.session.rollback()
        print(f"[ANEXOS TAREFAS] Erro ao deletar anexo: {str(e)}")
        traceback.print_exc()
        current_app.logger.error(f"Erro ao deletar anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_tarefa_bp.route('/tarefas/<int:tarefa_id>/anexos', methods=['GET'])
def list_anexos_tarefa(tarefa_id):
    """Listar todos os anexos de uma tarefa"""
    try:
        usuario = obter_usuario_do_token()
        if not usuario:
            return jsonify({'erro': 'Não autenticado'}), 401
        
        # Verificar se tarefa existe
        tarefa = Tarefa.query.get(tarefa_id)
        if not tarefa:
            return jsonify({'erro': 'Tarefa não encontrada'}), 404
        
        # Verificar permissão multitenancy
        if tarefa.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        # Verificar acesso à tarefa
        if usuario.tipo_usuario == TipoUsuarioEnum.PROFISSIONAL:
            if tarefa.profissional_id != usuario.id:
                return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        elif usuario.tipo_usuario == TipoUsuarioEnum.RESPONSAVEL:
            if usuario.paciente_id != tarefa.paciente_id:
                return jsonify({'erro': 'Sem permissão para acessar esta tarefa'}), 403
        
        # Buscar anexos
        anexos = AnexoTarefa.query.filter_by(tarefa_id=tarefa_id).order_by(
            AnexoTarefa.criado_em.desc()
        ).all()
        
        return jsonify([anexo.to_dict() for anexo in anexos]), 200
        
    except Exception as e:
        print(f"[ANEXOS TAREFAS] Erro ao listar anexos: {str(e)}")
        traceback.print_exc()
        current_app.logger.error(f"Erro ao listar anexos: {str(e)}")
        return jsonify({'erro': str(e)}), 500
