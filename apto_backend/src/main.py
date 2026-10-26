import os
import sys
import io
import logging
from flask import Flask, send_from_directory, request, jsonify
from flask_cors import CORS
from flask_migrate import Migrate
from sqlalchemy import text

# ==================== CORRIGIR PATH PARA IMPORTS ====================
# ⚠️ IMPORTANTE: Fazer isso ANTES de importar qualquer coisa de 'src'
# Adiciona a pasta raiz do projeto ao sys.path
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.abspath(os.path.join(current_dir, ".."))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

# ==================== CONFIGURAÇÃO CENTRALIZADA ====================
# ⚠️ IMPORTANTE: Importar config ANTES de qualquer outro código
# config.py já faz load_dotenv() e valida as variáveis de ambiente
from src.config import config, CONFIG_NAME

# -------------------------
# Forçar UTF-8 no stdout/stderr
# -------------------------
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', line_buffering=True)
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', line_buffering=True)
from src.models import db
from src.models.auditoria import AuditoriaService
# from src.routes.user import user_bp
from src.routes.usuario import usuario_bp
from src.routes.auth import auth_bp
from src.routes.empresa import empresa_bp
from src.routes.usuario_acesso_routes import usuario_acesso_bp
# from src.routes.anexo_checklist import anexo_checklist_bp
# from src.routes.registro_publico import registro_publico_bp
# from src.routes.tarefa import tarefa_bp
# from src.routes.anexo_tarefa import anexo_tarefa_bp
# ATS Routes
from src.routes.vaga import vaga_bp
from src.routes.candidato import candidato_bp
from src.routes.candidato_auth import candidato_auth_bp
from src.routes.avaliacao import avaliacao_bp
from src.routes.etapa_processo import etapa_bp
from src.routes.dashboard_ats import dashboard_ats_bp
from src.routes.fluxo_etapas import fluxo_etapas_bp
from src.routes.carreiras import carreiras_bp
from src.routes.ranqueamento import ranqueamento_bp
from src.routes.acesso import acesso_bp
from src.routes.perfil_acesso import perfil_acesso_bp
from src.routes.tag import tag_bp
from src.routes.modelo_mensagem import modelo_mensagem_bp
from src.routes.whatsapp import whatsapp_bp
from src.routes.prova import prova_bp
from src.routes.email_routes import email_bp
from src.routes.ai import ai_bp

# ==================== SECURITY UTILITIES ====================
from src.utils.security import (
    limiter,
    log_security_event,
    ratelimit_handler
)
from src.utils.headers import register_security_headers
from src.utils.csrf import csrf, init_csrf, register_csrf_routes

# ==================== LOGGING ====================
# Configurar logging com base no ambiente
logging_level = logging.DEBUG if CONFIG_NAME == 'DEVELOPMENT' else logging.INFO
logging.basicConfig(
    level=logging_level,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# -------------------------
# Inicialização do Flask com Configuração Centralizada
# -------------------------
app = Flask(__name__, static_folder=os.path.join(current_dir, 'static'))
app.config.from_object(config)

# ✅ SECURITY: Aplicar configurações de segurança
limiter.init_app(app)
csrf = init_csrf(app)
register_security_headers(app)
register_csrf_routes(app)

# Configurações adicionais  
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50MB
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0
app.config['PROPAGATE_EXCEPTIONS'] = config.PROPAGATE_EXCEPTIONS

logger.info(f"✅ App config loaded from {CONFIG_NAME} environment")
logger.debug(f"DEBUG mode: {app.config.get('DEBUG', False)}")

# -------------------------
# ✅ Configuração CORS - Lista Explícita de Origens
# -------------------------
# CORS agora é configurado de forma segura com lista explícita de origens
# Nenhuma origem wildcard (*) é permitida
CORS(
    app,
    origins=config.CORS_ORIGINS,
    supports_credentials=False,  # ← NÃO enviar cookies entre domínios
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["Content-Type", "Authorization", "X-Requested-With", "Cache-Control", "Pragma", "X-Empresa-Id", "X-CSRFToken"],
    expose_headers=["Content-Type", "Authorization"],
    max_age=3600  # 1 hora
)
logger.info(f"✅ CORS origins: {config.CORS_ORIGINS}")

# ✅ SECURITY: Remover header @app.after_request que duplicava lógica CORS
# Flask-CORS já adiciona headers automaticamente

# ==================== ERROR HANDLERS ====================
# ✅ SECURITY: Handler para rate limit excedido (429 Too Many Requests)
@app.errorhandler(429)
def handle_rate_limit_exceeded(e):
    """Tratamento customizado para rate limit excedido"""
    return ratelimit_handler(e)

# -------------------------
# Configuração do banco PostgreSQL - ✅ SEGURA (SEM DEFAULTS)
# -------------------------
# ✅ SECURITY: Usar config centralizada que valida variáveis obrigatórias
app.config['SQLALCHEMY_DATABASE_URI'] = config.SQLALCHEMY_DATABASE_URI
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SQLALCHEMY_ENGINE_OPTIONS'] = config.SQLALCHEMY_ENGINE_OPTIONS

# Inicializa SQLAlchemy e Flask-Migrate
db.init_app(app)
migrate = Migrate(app, db)

# Inicializa o poller do WhatsApp em background
from src.services.whatsapp_service import whatsapp_poller
whatsapp_poller.init_app(app)

# -------------------------
# Swagger UI (via CDN, sem dependências quebradas)
# -------------------------
@app.route('/api/docs', methods=['GET'])
def swagger_ui():
    """Swagger UI - documentação interativa da API"""
    return """
<!DOCTYPE html>
<html>
<head>
  <title>Apto API - Documentação</title>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>
  SwaggerUIBundle({
    url: '/api/openapi.json',
    dom_id: '#swagger-ui',
    presets: [SwaggerUIBundle.presets.apis, SwaggerUIBundle.SwaggerUIStandalonePreset],
    layout: 'BaseLayout',
    deepLinking: true
  })
</script>
</body>
</html>""", 200, {'Content-Type': 'text/html'}


@app.route('/api/openapi.json', methods=['GET'])
def openapi_spec():
    """Retorna o spec OpenAPI 3.0 da API"""
    return jsonify({
        "openapi": "3.0.0",
        "info": {
            "title": "Apto RH - API",
            "description": "API do sistema Apto RH / ATS. Use /api/docs para a interface interativa.",
            "version": "1.0.0"
        },
        "servers": [{"url": "/api", "description": "Servidor principal"}],
        "components": {
            "securitySchemes": {
                "bearerAuth": {
                    "type": "http",
                    "scheme": "bearer",
                    "bearerFormat": "JWT"
                }
            }
        },
        "security": [{"bearerAuth": []}],
        "tags": [
            {"name": "Auth", "description": "Autenticação"},
            {"name": "Vagas", "description": "Gestão de vagas"},
            {"name": "Candidatos", "description": "Gestão de candidatos"},
            {"name": "Fluxos", "description": "Fluxos de etapas"},
            {"name": "Avaliações", "description": "Avaliações de candidatos"},
            {"name": "Dashboard", "description": "Dashboard ATS"}
        ]
    })

# -------------------------
# Handler para requisições OPTIONS (preflight CORS)
# -------------------------
@app.route('/api/<path:path>', methods=['OPTIONS'])
def handle_options(path):
    """Trata requisições OPTIONS para preflight CORS"""
    return '', 200

# -------------------------
# Registrar Blueprints ANTES das rotas catch-all
# -------------------------
blueprints = [
    candidato_auth_bp,  # Priority for candidate auth routes to avoid shadowing
    usuario_bp, auth_bp, empresa_bp, usuario_acesso_bp,
    # ATS Blueprints
    vaga_bp, candidato_bp, avaliacao_bp, etapa_bp,
    dashboard_ats_bp, fluxo_etapas_bp, carreiras_bp,
    ranqueamento_bp, acesso_bp, perfil_acesso_bp, tag_bp,
    modelo_mensagem_bp, whatsapp_bp, prova_bp, email_bp,
    ai_bp,
]

for bp in blueprints:
    if bp == carreiras_bp:
        app.register_blueprint(bp, url_prefix='/api/carreiras')
    else:
        app.register_blueprint(bp, url_prefix='/api')

# -------------------------
# Request Handlers
# -------------------------
@app.before_request
def before_request():
    """Log simples de entrada"""
    if request.path.startswith('/api/'):
        logger.info(f"➜ REQUISIÇÃO API: {request.method} {request.path}")

@app.after_request
def after_request(response):
    if request.path.startswith('/api/'):
        logger.info(f"DEBUG: after_request {request.method} {request.path} -> {response.status_code}")
    return response

# -------------------------
# Error Handlers para APIs
# -------------------------
@app.errorhandler(401)
def unauthorized(error):
    """Trata erro 401"""
    return jsonify({'erro': 'Não autenticado'}), 401

@app.errorhandler(403)
def forbidden(error):
    """Trata erro 403"""
    return jsonify({'erro': 'Acesso negado'}), 403

@app.errorhandler(404)
def not_found(error):
    """Trata erro 404"""
    # Se é uma requisição para /api, retorna JSON
    if request.path.startswith('/api/'):
        return jsonify({'erro': 'Rota não encontrada'}), 404
    
    # Senão, tenta servir o arquivo estático
    static_folder = app.static_folder
    path = request.path.lstrip('/')
    requested_path = os.path.join(static_folder, path)
    
    if path != "" and os.path.exists(requested_path):
        return send_from_directory(static_folder, path)
    
    index_path = os.path.join(static_folder, 'index.html')
    if os.path.exists(index_path):
        return send_from_directory(static_folder, 'index.html')
    
    return "index.html not found", 404

@app.errorhandler(500)
def internal_error(error):
    """Trata erro 500"""
    import traceback
    logger.error("❌ ERRO 500 DETECTADO:")
    logger.error(traceback.format_exc())
    return jsonify({'erro': 'Erro interno do servidor'}), 500

# -------------------------
# Criar tabelas e popular dados iniciais
# -------------------------
# DESABILITADO: db.create_all() interfere com as migrations do Alembic
# As tabelas são criadas/atualizadas por "flask db upgrade"
with app.app_context():
    try:
        from src.models.conversa_chat import ConversaChat, MensagemChat
        ConversaChat.__table__.create(db.engine, checkfirst=True)
        MensagemChat.__table__.create(db.engine, checkfirst=True)
        # Hot-add vaga_id column to conversas_chat
        db.session.execute(text("ALTER TABLE conversas_chat ADD COLUMN IF NOT EXISTS vaga_id INTEGER REFERENCES vagas(id);"))
        db.session.commit()
        logger.info("✅ Tabelas de chat e colunas verificadas/atualizadas com sucesso.")
    except Exception as e:
        logger.error(f"Erro ao verificar/criar tabelas de chat: {e}")

# -------------------------
# Health Check Endpoint
# -------------------------
@app.route('/health', methods=['GET'])
def health():
    """Endpoint de health check para Docker"""
    try:
        db.session.execute(text('SELECT 1'))
        return jsonify({
            "status": "healthy",
            "service": "apto-backend",
            "database": "connected"
        }), 200
    except Exception as e:
        return jsonify({
            "status": "unhealthy",
            "service": "apto-backend",
            "database": "disconnected",
            "error": str(e)
        }), 503

# -------------------------
# Rota de teste
# -------------------------
@app.route('/api/hello', methods=['GET'])
def hello():
    return {"mensagem": "Olá, mundo!"}

# -------------------------
# SEO: Endpoint Dinâmico de Sitemap XML com Slugs Amigáveis
# -------------------------
@app.route('/sitemap.xml', methods=['GET'])
@limiter.exempt
def sitemap_xml():
    """Gera sitemap.xml dinâmico contendo apenas vagas abertas e páginas públicas com slugs amigáveis."""
    try:
        from src.models import Vaga, StatusVagaEnum
        from src.utils.seo_prerender import gerar_slug_vaga
        from datetime import datetime

        base_url = "https://app.skillsetconsultoria.com.br"
        hoje = datetime.utcnow().strftime('%Y-%m-%d')

        urls = [
            f"<url><loc>{base_url}/vagas</loc><lastmod>{hoje}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>",
            f"<url><loc>{base_url}/para-empresas</loc><lastmod>{hoje}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>",
            f"<url><loc>{base_url}/sobre</loc><lastmod>{hoje}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>",
            f"<url><loc>{base_url}/carreira</loc><lastmod>{hoje}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>",
        ]

        # Apenas vagas ativas / EM_ANDAMENTO (remove links mortos do sitemap)
        vagas_ativas = Vaga.query.filter(
            Vaga.status == StatusVagaEnum.EM_ANDAMENTO
        ).order_by(Vaga.data_publicacao.desc()).all()

        for vaga in vagas_ativas:
            dt_mod = (vaga.data_publicacao or datetime.utcnow()).strftime('%Y-%m-%d')
            slug = gerar_slug_vaga(vaga)
            urls.append(
                f"<url><loc>{base_url}/vagas/{slug}</loc><lastmod>{dt_mod}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>"
            )

        xml_content = f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{''.join(urls)}
</urlset>"""

        return xml_content, 200, {'Content-Type': 'application/xml; charset=utf-8'}
    except Exception as e:
        logger.error(f"Erro ao gerar sitemap.xml: {e}")
        return "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"></urlset>", 200, {'Content-Type': 'application/xml'}

# -------------------------
# SEO: Endpoint Robots.txt
# -------------------------
@app.route('/robots.txt', methods=['GET'])
@limiter.exempt
def robots_txt():
    """Gera robots.txt liberando apenas a vitrine pública e bloqueando áreas restritas."""
    content = """User-agent: *
Allow: /vagas
Allow: /vagas/*
Allow: /para-empresas
Allow: /sobre
Allow: /carreira
Disallow: /admin/
Disallow: /dashboard/
Disallow: /login/
Disallow: /portal-candidato/
Disallow: /ats/
Disallow: /usuarios/
Disallow: /pacientes/
Disallow: /profissionais/
Disallow: /planos-terapeuticos/
Disallow: /metas-terapeuticas/
Disallow: /registro-diario/
Disallow: /Protocolo/
Disallow: /pergunta/
Disallow: /resposta/
Disallow: /tarefas/
Disallow: /relatorios/
Disallow: /empresas/

Sitemap: https://app.skillsetconsultoria.com.br/sitemap.xml
"""
    return content, 200, {'Content-Type': 'text/plain; charset=utf-8'}

# -------------------------
# Servir frontend (SPA) com Prerender para Bots/Crawlers - DEVE SER A ÚLTIMA ROTA
# -------------------------
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    static_folder = app.static_folder
    requested_path = os.path.join(static_folder, path)

    if path != "" and os.path.exists(requested_path):
        return send_from_directory(static_folder, path)

    # 🤖 SEO: Prerender para Bots de busca (Googlebot, Bing, redes sociais)
    user_agent = request.headers.get('User-Agent', '')
    from src.utils.seo_prerender import (
        is_bot,
        render_vaga_prerender_html,
        render_listagem_prerender_html,
        extrair_id_do_slug
    )

    is_crawler = is_bot(user_agent) or request.args.get('_prerender') == 'true'

    if is_crawler:
        clean_path = path.strip('/')
        if clean_path == 'vagas' or clean_path == '':
            try:
                from src.models import Vaga, StatusVagaEnum
                vagas_ativas = Vaga.query.filter(
                    Vaga.status == StatusVagaEnum.EM_ANDAMENTO
                ).order_by(Vaga.data_publicacao.desc()).limit(50).all()
                return render_listagem_prerender_html(vagas_ativas), 200, {'Content-Type': 'text/html; charset=utf-8'}
            except Exception as e:
                logger.error(f"[PRERENDER] Erro na listagem: {e}")

        elif clean_path.startswith('vagas/'):
            slug_ou_id = clean_path.replace('vagas/', '', 1).split('/')[0]
            vaga_id = extrair_id_do_slug(slug_ou_id)
            if vaga_id:
                try:
                    from src.models import Vaga
                    vaga = Vaga.query.get(vaga_id)
                    if vaga:
                        return render_vaga_prerender_html(vaga), 200, {'Content-Type': 'text/html; charset=utf-8'}
                except Exception as e:
                    logger.error(f"[PRERENDER] Erro ao renderizar vaga {vaga_id}: {e}")

    index_path = os.path.join(static_folder, 'index.html')
    if os.path.exists(index_path):
        return send_from_directory(static_folder, 'index.html')

    return "index.html not found", 404

# -------------------------
# Endpoint de exemplo PUT com logging de payload
# -------------------------
@app.route('/api/test-put/<int:id>', methods=['PUT'])
def test_put(id):
    try:
        data = request.json
        print(f"Payload recebido para update {id}: {data}")
        return jsonify({"status": "ok", "id": id, "payload": data})
    except Exception as e:
        print("Erro ao processar PUT:", e)
        return jsonify({"error": str(e)}), 500

# -------------------------
# Inicialização do Flask
# -------------------------
# NOTA: Quando estiver usando Waitress, NÃO chamar app.run()
# Waitress vai servir a aplicação diretamente com threading
if __name__ == '__main__':
    logger.info(f"✅ Iniciando Flask app em modo: {CONFIG_NAME}")
    logger.info(f"✅ Debug mode: {config.DEBUG}")
    logger.info(f"✅ Database: {config.SQLALCHEMY_DATABASE_URI[:50]}...")
    
    if CONFIG_NAME == 'DEVELOPMENT':
        logger.warning("⚠️  AVISO: Você está usando Flask dev server!")
        logger.warning("ℹ️  Para produção/testes, use: waitress-serve --threads=16 src.main:app")
        logger.warning("ℹ️  Nunca use debug=True em produção!")
    
    # threaded=True permite processar múltiplas requisições simultaneamente
    # debug é controlado via FLASK_ENV e config.DEBUG
    # ✅ SECURITY: debug=False por padrão (config.py valida via FLASK_ENV)
    debug_mode = config.DEBUG and CONFIG_NAME in ('DEVELOPMENT', 'TESTING')
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=debug_mode, threaded=True)
