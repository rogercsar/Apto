import re
import html
import unicodedata
from datetime import datetime

BOT_USER_AGENTS = [
    'googlebot',
    'bingbot',
    'slurp',
    'duckduckbot',
    'baiduspider',
    'yandexbot',
    'facebot',
    'facebookexternalhit',
    'twitterbot',
    'linkedinbot',
    'whatsapp',
    'telegrambot',
    'pinterest',
    'applebot',
    'bytespider',
]

def slugify(text):
    """Converte texto em slug amigável para URL (sem acentos, minúsculo, hífens)."""
    if not text:
        return ""
    text = str(text)
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode('utf-8')
    text = re.sub(r'[^\w\s-]', '', text).strip().lower()
    text = re.sub(r'[-\s]+', '-', text)
    return text

def gerar_slug_vaga(vaga_dict_ou_obj):
    """Gera slug no formato: titulo-cidade-uf-id"""
    if isinstance(vaga_dict_ou_obj, dict):
        v_id = vaga_dict_ou_obj.get('id', '')
        titulo = vaga_dict_ou_obj.get('titulo') or vaga_dict_ou_obj.get('title') or 'vaga'
        cidade = vaga_dict_ou_obj.get('cidade') or ''
        estado = vaga_dict_ou_obj.get('estado') or ''
    else:
        v_id = getattr(vaga_dict_ou_obj, 'id', '')
        titulo = getattr(vaga_dict_ou_obj, 'titulo', 'vaga')
        cidade = getattr(vaga_dict_ou_obj, 'cidade', '') or ''
        estado = getattr(vaga_dict_ou_obj, 'estado', '') or ''

    partes = [slugify(titulo)]
    if cidade:
        partes.append(slugify(cidade))
    if estado:
        partes.append(slugify(estado))
    if v_id:
        partes.append(str(v_id))
    
    return "-".join([p for p in partes if p])

def extrair_id_do_slug(slug_ou_id):
    """Extrai o ID numérico final do slug ou retorna o próprio ID."""
    if not slug_ou_id:
        return None
    s = str(slug_ou_id).strip()
    if s.isdigit():
        return int(s)
    # Tenta pegar o último segmento após hífen
    match = re.search(r'-(\d+)$', s)
    if match:
        return int(match.group(1))
    return None

def is_bot(user_agent):
    """Verifica se a requisição veio de um crawler de busca ou rede social."""
    if not user_agent:
        return False
    ua_lower = user_agent.lower()
    return any(bot in ua_lower for bot in BOT_USER_AGENTS)

def render_vaga_prerender_html(vaga, base_url="https://app.apto.com.br"):
    """Gera HTML estático semântico completo com Schema JobPosting para Googlebot."""
    titulo = html.escape(vaga.titulo or 'Vaga de Emprego')
    empresa_nome = 'Empresa Confidencial' if vaga.empresa_confidencial else (
        vaga.empresa_razao_social or (vaga.empresa.razao_social if vaga.empresa else 'Apto')
    )
    empresa_nome = html.escape(empresa_nome or 'Apto')
    
    cidade = html.escape(vaga.cidade or 'Cuiabá')
    estado = html.escape(vaga.estado or 'MT')
    regime = html.escape(vaga.regime_trabalho or 'Presencial')
    tipo_contrato = html.escape(vaga.tipo_contrato or 'Efetivo - CLT')
    jornada = html.escape(vaga.jornada_trabalho or 'Período Integral')
    
    dt_post = vaga.data_publicacao.strftime('%Y-%m-%d') if vaga.data_publicacao else datetime.utcnow().strftime('%Y-%m-%d')
    slug = gerar_slug_vaga(vaga)
    canonical_url = f"{base_url}/vagas/{slug}"
    
    descricao = vaga.descricao or ''
    responsabilidades = vaga.responsabilidades or ''
    requisitos = vaga.requisitos or ''
    beneficios = vaga.beneficios or ''
    
    # Resumo para meta description
    raw_desc = f"{titulo} em {cidade}/{estado}. {descricao[:150]}... Faça sua candidatura online pela Apto."
    clean_desc = html.escape(re.sub(r'\s+', ' ', raw_desc))
    
    salario_min = float(vaga.salario_minimo) if vaga.salario_minimo else None
    salario_max = float(vaga.salario_maximo) if vaga.salario_maximo else None
    
    # Schema JSON-LD JobPosting
    schema_salary = ""
    if salario_min or salario_max:
        if salario_min == salario_max or not salario_max:
            val_clause = f'"value": {salario_min}'
        else:
            val_clause = f'"minValue": {salario_min or 0}, "maxValue": {salario_max}'

        schema_salary = f""",
  "baseSalary": {{
    "@type": "MonetaryAmount",
    "currency": "BRL",
    "value": {{
      "@type": "QuantitativeValue",
      {val_clause},
      "unitText": "MONTH"
    }}
  }}"""

    clean_schema_desc = html.escape(descricao + ' ' + responsabilidades + ' ' + requisitos).replace('\n', ' ')

    schema_json = f"""{{
  "@context": "https://schema.org/",
  "@type": "JobPosting",
  "title": "{titulo}",
  "description": "{clean_schema_desc}",
  "identifier": {{
    "@type": "PropertyValue",
    "name": "{empresa_nome}",
    "value": "{vaga.codigo or vaga.id}"
  }},
  "datePosted": "{dt_post}",
  "validThrough": "2026-12-31T23:59:59Z",
  "employmentType": "{'FULL_TIME' if 'integral' in jornada.lower() or 'clt' in tipo_contrato.lower() else 'PART_TIME'}",
  "hiringOrganization": {{
    "@type": "Organization",
    "name": "{empresa_nome}",
    "sameAs": "{base_url}",
    "logo": "{base_url}/header_banner.png"
  }},
  "jobLocation": {{
    "@type": "Place",
    "address": {{
      "@type": "PostalAddress",
      "addressLocality": "{cidade}",
      "addressRegion": "{estado}",
      "addressCountry": "BR"
    }}
  }}{schema_salary}
}}"""

    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{titulo} em {cidade} - {estado} | Apto</title>
    <meta name="description" content="{clean_desc}">
    <link rel="canonical" href="{canonical_url}">
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
    <meta name="geo.region" content="BR-{estado}">
    <meta name="geo.placename" content="{cidade}">

    <!-- Open Graph -->
    <meta property="og:type" content="article">
    <meta property="og:title" content="{titulo} em {cidade} - {estado} | Apto">
    <meta property="og:description" content="{clean_desc}">
    <meta property="og:url" content="{canonical_url}">
    <meta property="og:site_name" content="Apto">

    <!-- Schema.org JobPosting -->
    <script type="application/ld+json">
    {schema_json}
    </script>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; max-width: 900px; margin: 0 auto; padding: 20px;">
    <header>
        <p><a href="/vagas" style="color: #5C7362; text-decoration: none;">&larr; Ver todas as vagas</a></p>
        <h1 style="color: #2D3A31; margin-bottom: 8px;">{titulo}</h1>
        <p style="color: #666; font-size: 1.1em; margin-top: 0;">
            <strong>Empresa:</strong> {empresa_nome} | 
            <strong>Localização:</strong> {cidade} - {estado} ({regime}) | 
            <strong>Regime:</strong> {tipo_contrato} - {jornada}
        </p>
    </header>
    
    <main>
        <section style="margin-top: 24px;">
            <h2>Descrição da Vaga</h2>
            <div style="white-space: pre-line;">{html.escape(descricao)}</div>
        </section>

        {f'<section style="margin-top: 24px;"><h2>Responsabilidades e Atribuições</h2><div style="white-space: pre-line;">{html.escape(responsabilidades)}</div></section>' if responsabilidades else ''}

        {f'<section style="margin-top: 24px;"><h2>Requisitos e Qualificações</h2><div style="white-space: pre-line;">{html.escape(requisitos)}</div></section>' if requisitos else ''}

        {f'<section style="margin-top: 24px;"><h2>Benefícios</h2><div style="white-space: pre-line;">{html.escape(str(beneficios))}</div></section>' if beneficios else ''}

        <div style="margin-top: 32px; padding: 20px; background: #F4E8E1; border-radius: 8px;">
            <h3>Interessado nesta vaga?</h3>
            <p>Faça sua candidatura diretamente pela plataforma Apto.</p>
            <p><a href="{canonical_url}" style="display: inline-block; background: #5C7362; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Candidatar-se para {titulo}</a></p>
        </div>
    </main>

    <footer style="margin-top: 40px; border-top: 1px solid #eee; padding-top: 20px; font-size: 0.9em; color: #777;">
        <p>© Apto Tecnologia — Recrutamento e Seleção.</p>
        <p><a href="/" style="color: #5C7362;">Sobre a Apto</a> | <a href="/vagas" style="color: #5C7362;">Mural de Vagas</a></p>
    </footer>
</body>
</html>"""

def render_listagem_prerender_html(vagas, base_url="https://app.apto.com.br"):
    """Gera HTML estático com ItemList para listagem de vagas quando acessado por bots."""
    items_json = []
    items_html = []
    
    for idx, v in enumerate(vagas[:50], 1):
        slug = gerar_slug_vaga(v)
        vaga_url = f"{base_url}/vagas/{slug}"
        titulo = html.escape(v.titulo or 'Vaga')
        cidade = html.escape(v.cidade or 'Cuiabá')
        estado = html.escape(v.estado or 'MT')
        
        items_json.append(f"""{{
      "@type": "ListItem",
      "position": {idx},
      "name": "{titulo}",
      "url": "{vaga_url}"
    }}""")
        
        items_html.append(f"""<li style="margin-bottom: 16px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="margin: 0 0 8px 0; font-size: 1.25em;"><a href="{vaga_url}" style="color: #5C7362; text-decoration: none;">{titulo}</a></h2>
        <p style="margin: 0; color: #64748b; font-size: 0.95em;">{cidade} - {estado} | {v.regime_trabalho or 'Presencial'} | {v.tipo_contrato or 'CLT'}</p>
      </li>""")

    schema_list = f"""{{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "name": "Vagas de Emprego Brasil e Paraguai",
  "itemListElement": [
    {', '.join(items_json)}
  ]
}}"""

    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Vagas de Emprego Brasil e Paraguai | Apto</title>
    <meta name="description" content="Confira todas as oportunidades de emprego abertas no Brasil e no Paraguai. Cadastre seu currículo gratuitamente na plataforma Apto.">
    <link rel="canonical" href="{base_url}/vagas">
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
    
    <script type="application/ld+json">
    {schema_list}
    </script>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; max-width: 900px; margin: 0 auto; padding: 20px;">
    <header>
        <h1 style="color: #2D3A31;">Vagas de Emprego Brasil e Paraguai — Apto</h1>
        <p style="color: #64748b;">Encontre as melhores oportunidades profissionais e candidate-se online.</p>
    </header>
    
    <main>
        <ul style="list-style: none; padding: 0;">
            {''.join(items_html)}
        </ul>
    </main>

    <footer style="margin-top: 40px; border-top: 1px solid #eee; padding-top: 20px; font-size: 0.9em; color: #777;">
        <p>© Apto Tecnologia — Especialistas em Recrutamento e Seleção.</p>
        <p><a href="/" style="color: #5C7362;">Sobre a Apto</a> | <a href="/para-empresas" style="color: #5C7362;">Para Empresas</a></p>
    </footer>
</body>
</html>"""
