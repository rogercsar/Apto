from flask import Blueprint, request, jsonify
from src.models import db
from src.models.empresa import Empresa
from src.models.usuario import Usuario, TipoUsuarioEnum
from src.utils.importar_templates import importar_templates_empresa
import jwt
import os
from datetime import datetime, timedelta
import re

registro_publico_bp = Blueprint('registro_publico', __name__)

JWT_SECRET = os.environ.get('JWT_SECRET', 'sua-chave-secreta-super-segura')

def validar_email(email):
    """Valida formato de email"""
    padrao = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(padrao, email) is not None

def validar_senha(senha):
    """Valida força da senha - mínimo 6 caracteres"""
    return len(senha) >= 6

@registro_publico_bp.route('/registro-publico', methods=['POST'])
def registrar_empresa():
    """
    Endpoint público para registro de nova empresa e usuário admin.
    Não requer autenticação.
    """
    try:
        dados = request.get_json()
        
        # Validar dados obrigatórios
        campos_obrigatorios = ['nome_empresa', 'email_empresa', 'nome_admin', 'email_admin', 'senha_admin']
        for campo in campos_obrigatorios:
            if not dados.get(campo):
                return jsonify({'erro': f'Campo {campo} é obrigatório'}), 400
        
        # Validar email
        if not validar_email(dados['email_empresa']):
            return jsonify({'erro': 'Email da empresa inválido'}), 400
        
        if not validar_email(dados['email_admin']):
            return jsonify({'erro': 'Email do administrador inválido'}), 400
        
        # Validar senha
        if not validar_senha(dados['senha_admin']):
            return jsonify({'erro': 'A senha deve ter no mínimo 6 caracteres'}), 400
        
        # Verificar se empresa já existe
        empresa_existente = Empresa.query.filter(
            (Empresa.nome == dados['nome_empresa']) | 
            (Empresa.email == dados['email_empresa'])
        ).first()
        
        if empresa_existente:
            return jsonify({'erro': 'Empresa com este nome ou email já existe'}), 400
        
        # Verificar se usuário já existe
        usuario_existente = Usuario.query.filter_by(email=dados['email_admin']).first()
        if usuario_existente:
            return jsonify({'erro': 'Já existe um usuário com este email'}), 400
        
        # Criar empresa
        nova_empresa = Empresa(
            nome=dados['nome_empresa'],
            email=dados['email_empresa'],
            telefone=dados.get('telefone_empresa'),
            cnpj=dados.get('cnpj'),
            endereco=dados.get('endereco'),
            cidade=dados.get('cidade'),
            estado=dados.get('estado'),
            cep=dados.get('cep'),
            responsavel=dados['nome_admin'],
            status='ATIVA',
            plano=dados.get('plano', 'BASICO'),
            data_criacao=datetime.utcnow(),
            data_atualizacao=datetime.utcnow()
        )
        
        db.session.add(nova_empresa)
        db.session.flush()  # Para obter o ID da empresa
        
        # Criar usuário admin
        novo_admin = Usuario(
            email=dados['email_admin'],
            nome=dados['nome_admin'],
            tipo_usuario=TipoUsuarioEnum.ADMIN,
            ativo=True,
            empresa_id=nova_empresa.id,
            profissional_id=None,
            paciente_id=None
        )
        
        novo_admin.set_senha(dados['senha_admin'])
        
        db.session.add(novo_admin)
        db.session.commit()
        
        # 🎯 IMPORTAR TEMPLATES AUTOMATICAMENTE
        print(f"\n{'='*60}")
        print(f"📋 Iniciando importação de templates para empresa {nova_empresa.id} ({nova_empresa.nome})...")
        print(f"{'='*60}\n")
        
        try:
            resultado_templates = importar_templates_empresa(nova_empresa.id)
            
            if resultado_templates['sucesso']:
                print(f"\n✅ SUCCESS: {resultado_templates['total_importados']} templates importados!")
                for template in resultado_templates.get('templates_importados', []):
                    print(f"   ✓ {template['formulario']} ({template['perguntas']} perguntas)")
            else:
                print(f"\n⚠️ WARNING: Erro na importação de templates")
                print(f"   Erro: {resultado_templates.get('erro')}")
                
            if resultado_templates.get('erros'):
                print(f"\n❌ Erros encontrados:")
                for erro in resultado_templates['erros']:
                    print(f"   - {erro['arquivo']}: {erro['erro']}")
                    
        except Exception as e:
            print(f"\n❌ EXCEPTION na importação de templates: {str(e)}")
            import traceback
            traceback.print_exc()
            resultado_templates = {'sucesso': False, 'erro': str(e), 'total_importados': 0}
        
        print(f"\n{'='*60}\n")
        
        # Gerar token JWT para login automático
        payload = {
            'user_id': novo_admin.id,
            'email': novo_admin.email,
            'tipo_usuario': novo_admin.tipo_usuario.value,
            'empresa_id': nova_empresa.id,
            'exp': datetime.utcnow() + timedelta(days=7)
        }
        
        token = jwt.encode(payload, JWT_SECRET, algorithm='HS256')
        
        return jsonify({
            'mensagem': 'Empresa e administrador criados com sucesso!',
            'empresa': nova_empresa.to_dict(),
            'usuario': novo_admin.to_dict(),
            'token': token,
            'templates_importados': resultado_templates.get('total_importados', 0),
            'templates_info': resultado_templates
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao registrar empresa: {str(e)}'}), 500

@registro_publico_bp.route('/verificar-disponibilidade', methods=['POST'])
def verificar_disponibilidade():
    """
    Verifica se email ou nome da empresa já existem.
    Endpoint público para validação em tempo real no formulário.
    """
    try:
        dados = request.get_json()
        
        resultado = {
            'email_empresa_disponivel': True,
            'nome_empresa_disponivel': True,
            'email_admin_disponivel': True
        }
        
        if dados.get('email_empresa'):
            empresa_email = Empresa.query.filter_by(email=dados['email_empresa']).first()
            resultado['email_empresa_disponivel'] = empresa_email is None
        
        if dados.get('nome_empresa'):
            empresa_nome = Empresa.query.filter_by(nome=dados['nome_empresa']).first()
            resultado['nome_empresa_disponivel'] = empresa_nome is None
        
        if dados.get('email_admin'):
            usuario_email = Usuario.query.filter_by(email=dados['email_admin']).first()
            resultado['email_admin_disponivel'] = usuario_email is None
        
        return jsonify(resultado), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500
