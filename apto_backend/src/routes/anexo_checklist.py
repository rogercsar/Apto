from flask import Blueprint, request, jsonify, send_file, current_app
from src.models import db
from src.models.anexo_checklist import AnexoChecklist
from src.models.checklist_diario import ChecklistDiario
from src.models.usuario import Usuario, TipoUsuarioEnum
from src.utils.auth_utils import requer_autenticacao, obter_usuario_do_token
from werkzeug.utils import secure_filename
import os
from datetime import datetime

anexo_checklist_bp = Blueprint('anexo_checklist', __name__)

# Configurações de upload
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'uploads', 'anexos')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'mp4', 'avi', 'mov', 'mp3', 'wav', 'zip', 'rar', 'txt'}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB

# Criar pasta de uploads se não existir
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@anexo_checklist_bp.route('/anexos-checklist', methods=['POST'])
@requer_autenticacao
def upload_anexo(usuario):
    """Upload de arquivo anexo para checklist"""
    try:
        if not usuario:
            return jsonify({'erro': 'Usuário não encontrado'}), 404
        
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
        checklist_id = request.form.get('checklist_id')
        descricao = request.form.get('descricao', '')
        
        if not checklist_id:
            return jsonify({'erro': 'ID do checklist é obrigatório'}), 400
        
        # Verificar se o checklist existe
        checklist = ChecklistDiario.query.get(checklist_id)
        if not checklist:
            return jsonify({'erro': 'Checklist não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if usuario.empresa_id and checklist.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar este checklist'}), 403
        
        # Gerar nome único para o arquivo
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        nome_seguro = secure_filename(arquivo.filename)
        nome_unico = f"{timestamp}_{nome_seguro}"
        
        # Criar subpasta por checklist para organização
        pasta_checklist = os.path.join(UPLOAD_FOLDER, str(checklist_id))
        os.makedirs(pasta_checklist, exist_ok=True)
        
        caminho_completo = os.path.join(pasta_checklist, nome_unico)
        
        # Salvar arquivo
        arquivo.save(caminho_completo)
        
        # Criar registro no banco
        anexo = AnexoChecklist(
            checklist_id=checklist_id,
            nome_arquivo=arquivo.filename,
            tipo_arquivo=arquivo.content_type,
            tamanho_bytes=tamanho,
            caminho_arquivo=caminho_completo,
            descricao=descricao,
            empresa_id=usuario.empresa_id
        )
        
        db.session.add(anexo)
        db.session.commit()
        
        return jsonify(anexo.to_dict()), 201
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.error(f"Erro ao fazer upload de anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_checklist_bp.route('/anexos-checklist/<int:anexo_id>', methods=['GET'])
@requer_autenticacao
def get_anexo(usuario, anexo_id):
    """Obter informações de um anexo específico"""
    try:
        
        anexo = AnexoChecklist.query.get(anexo_id)
        
        if not anexo:
            return jsonify({'erro': 'Anexo não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if usuario.empresa_id and anexo.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar este anexo'}), 403
        
        return jsonify(anexo.to_dict()), 200
        
    except Exception as e:
        current_app.logger.error(f"Erro ao obter anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_checklist_bp.route('/anexos-checklist/<int:anexo_id>/download', methods=['GET'])
@requer_autenticacao
def download_anexo(usuario, anexo_id):
    """Download de arquivo anexo"""
    try:
        
        anexo = AnexoChecklist.query.get(anexo_id)
        
        if not anexo:
            return jsonify({'erro': 'Anexo não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if usuario.empresa_id and anexo.empresa_id != usuario.empresa_id:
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
        current_app.logger.error(f"Erro ao fazer download de anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_checklist_bp.route('/anexos-checklist/<int:anexo_id>', methods=['DELETE'])
@requer_autenticacao
def delete_anexo(usuario, anexo_id):
    """Deletar anexo"""
    try:
        
        anexo = AnexoChecklist.query.get(anexo_id)
        
        if not anexo:
            return jsonify({'erro': 'Anexo não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if usuario.empresa_id and anexo.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para deletar este anexo'}), 403
        
        # Deletar arquivo físico
        if os.path.exists(anexo.caminho_arquivo):
            os.remove(anexo.caminho_arquivo)
        
        # Deletar registro do banco
        db.session.delete(anexo)
        db.session.commit()
        
        return jsonify({'mensagem': 'Anexo deletado com sucesso'}), 200
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.error(f"Erro ao deletar anexo: {str(e)}")
        return jsonify({'erro': str(e)}), 500

@anexo_checklist_bp.route('/checklists-diarios/<int:checklist_id>/anexos', methods=['GET'])
@requer_autenticacao
def list_anexos_checklist(usuario, checklist_id):
    """Listar todos os anexos de um checklist"""
    try:
        
        # Verificar se checklist existe
        checklist = ChecklistDiario.query.get(checklist_id)
        if not checklist:
            return jsonify({'erro': 'Checklist não encontrado'}), 404
        
        # Verificar permissão multitenancy
        if usuario.empresa_id and checklist.empresa_id != usuario.empresa_id:
            return jsonify({'erro': 'Sem permissão para acessar este checklist'}), 403
        
        # Buscar anexos
        query = AnexoChecklist.query.filter_by(checklist_id=checklist_id)
        
        if usuario.empresa_id:
            query = query.filter_by(empresa_id=usuario.empresa_id)
        
        anexos = query.order_by(AnexoChecklist.criado_em.desc()).all()
        
        return jsonify([anexo.to_dict() for anexo in anexos]), 200
        
    except Exception as e:
        current_app.logger.error(f"Erro ao listar anexos: {str(e)}")
        return jsonify({'erro': str(e)}), 500
