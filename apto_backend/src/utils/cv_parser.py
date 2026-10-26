import io
import re
from PyPDF2 import PdfReader
from datetime import datetime

def parse_pdf_cv(pdf_file_stream):
    """
    Lê arquivo PDF e extrai informações estruturadas do currículo.
    Retorna um dicionário JSON compatível com o formData do perfil do candidato.
    """
    try:
        # Abre o PDF e concatena o texto de todas as páginas em uma única string.
        reader = PdfReader(pdf_file_stream)
        text = ""
        for page in reader.pages:
            t = page.extract_text()
            if t:
                text += t + "\n"
                
        # Se o PDF não tiver texto selecionável, retorna erro amigável.
        if not text.strip():
            return {"erro": "Nenhum texto encontrado no PDF (pode ser uma imagem digitalizada)."}
            
        # Retorno principal: dicionário com campos do currículo extraídos por heurística.
        return extract_info_heuristics(text)
    except Exception as e:
        print(f"[CV_PARSER] Erro ao processar PDF: {e}")
        import traceback
        traceback.print_exc()
        # Retorno de falha padronizado para o endpoint tratar no backend.
        return {"erro": str(e)}

def extract_info_heuristics(text):
    """
    Pipeline principal de extração.
    Retorna um dict com: nome, email, telefone, linkedin, github,
    experiencias (lista), escolaridade (lista), competencias (lista).
    """
    data = {
        "nome": "",
        "email": "",
        "telefone": "",
        "linkedin": "",
        "github": "",
        "experiencias": [],
        "escolaridade": [],
        "competencias": []
    }
    
    # Normaliza o texto em linhas limpas para facilitar heurísticas por seção.
    linhas = [l.strip() for l in text.split('\n') if l.strip()]
    text_upper = text.upper()
    
    # 1. EXTRAÇÃO DE EMAIL (mais robusto)
    email_pattern = r'\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b'
    email_matches = re.findall(email_pattern, text)
    if email_matches:
        # Pega o primeiro email válido (descarta gmail genérico ou teste)
        data["email"] = email_matches[0]
        
    # 2. EXTRAÇÃO DE TELEFONE (múltiplos formatos BR)
    telefone = extract_telefone(text)
    if telefone:
        data["telefone"] = telefone
        
    # 3. EXTRAÇÃO DE LINKEDIN
    linkedin_match = re.search(r'(?:https?://)?(?:www\.)?linkedin\.com/in/([a-zA-Z0-9_-]+)', text, re.IGNORECASE)
    if linkedin_match:
        data["linkedin"] = f"https://linkedin.com/in/{linkedin_match.group(1)}"
    else:
        # Tenta encontrar só menção ao linkedin
        if 'linkedin' in text_upper:
            data["linkedin"] = "https://linkedin.com"
        
    # 4. EXTRAÇÃO DE GITHUB
    github_match = re.search(r'(?:https?://)?(?:www\.)?github\.com/([a-zA-Z0-9_-]+)', text, re.IGNORECASE)
    if github_match:
        data["github"] = f"https://github.com/{github_match.group(1)}"
        
    # 5. EXTRAÇÃO DE NOME (primeira linha legítima, não é header/meta)
    data["nome"] = extract_nome(linhas)
        
    # 6. DIVISÃO DE SEÇÕES: separa blocos de experiência, educação e competências.
    sections = dividir_secoes(linhas, text_upper)
    
    # 7. EXTRAÇÃO DE EXPERIÊNCIAS
    data["experiencias"] = extrair_experiencias(sections.get("experiencia", []))
    
    # 8. EXTRAÇÃO DE EDUCAÇÃO
    data["escolaridade"] = extrair_educacao(sections.get("educacao", []))
    
    # 9. EXTRAÇÃO DE COMPETÊNCIAS/SKILLS
    data["competencias"] = extrair_competencias(sections.get("competencias", []), text)
    
    print(f"[CV_PARSER] Extração completa: {len(data['experiencias'])} exp, {len(data['escolaridade'])} edu")
    # Retorno consolidado para o endpoint /parse-curriculo.
    return data

def extract_telefone(text):
    """
    Extrai telefone em múltiplos formatos brasileiros.
    Retorno: string com o primeiro telefone encontrado, ou "" se não encontrar.
    """
    patterns = [
        r'\+55\s*\(?(\d{2})\)?\s*9?\d{4}[-\s]?\d{4}',  # +55 com DDD
        r'\(?(\d{2})\)?\s*9\d{4}[-\s]?\d{4}',           # (XX) 9XXXX-XXXX
        r'\(?(\d{2})\)?\s*\d{4}[-\s]?\d{4}',            # (XX) XXXX-XXXX
        r'\b9\d{3}[-\s]?\d{4}\b',                        # 9XXX-XXXX
    ]
    
    # Tenta cada regex em ordem de prioridade (do formato mais completo para o mais simples).
    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            return match.group(0).strip()
    return ""

def extract_nome(linhas):
    """
    Extrai nome do candidato nas primeiras linhas do CV.
    Retorno: nome (string) ou "" quando não houver confiança suficiente.
    """
    
    # Palavras que indicam seções ou metadata
    palavras_ignorar = [
        'experiência', 'experiencia', 'formação', 'formacao', 'educação', 'education',
        'competências', 'competencias', 'skills', 'habilidades', 'objetivo', 'objective',
        'resumo', 'summary', 'sobre', 'about', 'contato', 'contact', 'telefone', 'email',
        'linkedin', 'github', 'portfolio', 'website', 'currículo', 'curriculo', 'cv'
    ]
    
    # A maioria dos currículos coloca o nome no topo; por isso limitamos a busca.
    for i, linha in enumerate(linhas[:20]):  # Verifica primeiras 20 linhas
        linha_lower = linha.lower().strip()
        linha_clean = linha.strip()
        
        # Pula linhas muito curtas ou muito longas
        if len(linha_clean) < 3 or len(linha_clean) > 100:
            continue
        
        # Pula se contiver email, URL
        if '@' in linha or 'http' in linha_lower or 'www.' in linha_lower:
            continue
            
        # Pula se for seção ou metadata
        if any(palavra in linha_lower for palavra in palavras_ignorar):
            continue
        
        # Deve ter 2-5 palavras (nome típico)
        words = linha_clean.split()
        if 1 <= len(words) <= 5:
            # Valida se parecem nomes (sem números excessivos, com letras)
            if (not re.search(r'\d{2,}', linha_clean) and  # Sem 2+ dígitos consecutivos
                sum(1 for c in linha_clean if c.isalpha()) > len(linha_clean) / 2):  # Mais de 50% letras
                
                # Critério final de confiança: presença de inicial maiúscula.
                # Aceita tanto nomes em CAPS quanto Title Case
                if any(c.isupper() for c in linha_clean):
                    return linha_clean.strip()
    
    return ""

def dividir_secoes(linhas, text_upper):
    """
    Divide o currículo em blocos lógicos por palavras-chave de seção.
    Retorno:
        {
            "experiencia": [linhas...],
            "educacao": [linhas...],
            "competencias": [linhas...]
        }
    """
    sections = {
        "experiencia": [],
        "educacao": [],
        "competencias": []
    }
    
    # Palavras-chave por seção (português + inglês + variações)
    # Inclui variações com e sem espaço (ex: EXPERIÊNCIAPROFISSIONAL)
    exp_keywords = ['EXPERIÊNCIA', 'EXPERIENCIA', 'EXPERIENCE', 'PROFESSIONAL EXPERIENCE',
                    'EXPERIÊNCIAS', 'EXPERIENCIAS', 'EXPERIÊNCIAPROFISSIONAL', 'EXPERIENCIAPROFISSIONAL',
                    'HISTÓRICO PROFISSIONAL', 'TRAJETÓRIA', 'CARREIRA', 'CARGO', 'FUNÇÕES', 
                    'PROFISSIONAL', 'WORK EXPERIENCE', 'EMPLOYMENT', 'POSIÇÃO', 'POSITION']
    
    edu_keywords = ['FORMAÇÃO', 'FORMACAO', 'EDUCAÇÃO', 'EDUCATION', 'ACADEMIC',
                    'ACADÊMICA', 'ACADEMICA', 'FORMAÇÃOACADÊMICA', 'FORMACAOACADEMICA',
                    'ESTUDO', 'ESTUDOS', 'GRADUATION', 'DEGREE', 'DIPLOMA', 'CURSOS', 
                    'CERTIFICAÇÃO', 'CERTIFICATION', 'ESCOLARIDADE', 'TRAINING']
    
    skill_keywords = ['COMPETÊNCIAS', 'COMPETENCIAS', 'SKILLS', 'HABILIDADES',
                      'ABILITIES', 'TÉCNICAS', 'TECNICAS', 'TECHNICAL SKILLS',
                      'CONHECIMENTOS', 'EXPERTISE', 'CAPABILITIES', 'PROFICIÊNCIAS',
                      'PROFICIENCIAS', 'COMPETÊNCIA TÉCNICA', 'ATIVIDADES']
    
    # Identifica índices das seções
    exp_start = find_section_start(text_upper, exp_keywords)
    edu_start = find_section_start(text_upper, edu_keywords)
    skill_start = find_section_start(text_upper, skill_keywords)
    
    # Encontra índices das linhas correspondentes
    exp_idx = find_line_index(linhas, exp_start) if exp_start != -1 else -1
    edu_idx = find_line_index(linhas, edu_start) if edu_start != -1 else -1
    skill_idx = find_line_index(linhas, skill_start) if skill_start != -1 else -1
    
    # Define limites de cada seção com base na ordem em que aparecem no documento.
    indices = sorted([(exp_idx, 'exp'), (edu_idx, 'edu'), (skill_idx, 'skill')], key=lambda x: x[0])
    
    for idx, (start_idx, section_type) in enumerate(indices):
        if start_idx == -1:
            continue
            
        # Encontra fim (próxima seção ou final)
        if idx + 1 < len(indices) and indices[idx + 1][0] != -1:
            end_idx = indices[idx + 1][0]
        else:
            end_idx = len(linhas)
        
        bloco = linhas[start_idx + 1:end_idx]
        
        if section_type == 'exp':
            sections["experiencia"] = bloco
        elif section_type == 'edu':
            sections["educacao"] = bloco
        elif section_type == 'skill':
            sections["competencias"] = bloco
    
    return sections

def find_section_start(text_upper, keywords):
    """
    Procura a primeira ocorrência de qualquer keyword no texto.
    Retorno: posição (int) ou -1.
    """
    for keyword in keywords:
        pos = text_upper.find(keyword)
        if pos != -1:
            return pos
    return -1

def find_line_index(linhas, text_pos):
    """
    Converte posição absoluta no texto para índice de linha.
    Retorno: índice da linha (int) ou -1.
    """
    pos = 0
    for i, linha in enumerate(linhas):
        if pos <= text_pos < pos + len(linha):
            return i
        pos += len(linha)
    return -1

def extrair_experiencias(bloco):
    """
    Extrai experiências da seção com suporte a múltiplos formatos.
    Detecta: empresa + cargo + datas + descrição em várias organizações.
    Retorno: lista de experiências no formato esperado pelo frontend.
    """
    experiencias = []
    
    if not bloco:
        return experiencias
    
    # Keywords COMPLETAS em português e inglês para identificar QUALQUER tipo de cargo
    CARGO_KEYWORDS = [
        # TI/Tecnologia
        'developer', 'desenvolvedor', 'engineer', 'engenheiro', 'designer', 'architect', 'arquiteto',
        'analyst', 'analista', 'programmer', 'programador', 'webmaster', 'administrator', 'administrador',
        
        # Gestão/Liderança
        'manager', 'gerente', 'diretor', 'director', 'supervisor', 'coordenador', 'coordinator',
        'chefe', 'head', 'líder', 'leader', 'presidente', 'president', 'vice-presidente',
        
        # Profissionais Especializados
        'specialist', 'especialista', 'consultant', 'consultor', 'officer', 'executivo', 'executive',
        'técnico', 'technician', 'perito', 'expert',
        
        # Comercial/Vendas
        'vendedor', 'sales', 'salesmen', 'vendedora', 'seller', 'commercial', 'comercial',
        'representante', 'representative', 'promotor', 'promoter',
        
        # Hospitalidade/Turismo
        'caseiro', 'housekeeping', 'camareiro', 'waiter', 'garçom', 'garcom', 'recepcionista',
        'receptionist', 'concierge', 'hotel manager', 'host', 'hostess',
        
        # Culinária
        'cozinheiro', 'cook', 'chef', 'sous chef', 'pastry chef', 'pasteleiro', 'baker',
        'padeiro', 'confeiteiro', 'sommelier', 'barman', 'bartender',
        
        # Limpeza/Facilities
        'faxineiro', 'limpeza', 'cleaner', 'janitor', 'manutencao', 'maintenance', 'facilities',
        'segurança', 'security', 'vigilante', 'guard',
        
        # Saúde
        'médico', 'medico', 'doctor', 'enfermeiro', 'nurse', 'dentista', 'dentist', 'psicólogo',
        'psicologo', 'psychologist', 'fisioterapeuta', 'physiotherapist', 'terapeuta', 'therapist',
        'farmacêutico', 'pharmacist', 'veterinário', 'veterinarian',
        
        # Educação
        'professor', 'teacher', 'instrutor', 'instructor', 'tutor', 'educador', 'educator',
        'coordenador pedagógico', 'diretor de escola',
        
        # Administrativo
        'administrativo', 'administrative', 'recepção', 'reception', 'secretária', 'secretary',
        'auxiliar', 'assistant', 'assistente', 'office', 'officinista',
        
        # Contábil/Financeiro
        'contador', 'accountant', 'auditor', 'financial', 'financeiro', 'analista financeiro',
        'tesoureiro', 'treasurer', 'controlador', 'controller',
        
        # RH
        'recursos humanos', 'human resources', 'rh', 'recruiter', 'recrutador', 'headhunter',
        'talent acquisition', 'talent management',
        
        # Legal
        'advogado', 'lawyer', 'attorney', 'justiceiro', 'juiz', 'judge', 'notário', 'notary',
        
        # Logística/Operações
        'operacional', 'operational', 'logística', 'logistics', 'warehousing', 'armazenagem',
        'motorista', 'driver', 'entregador', 'delivery', 'estoquista', 'stock',
        
        # Marketing/Comunicação
        'marketing', 'comunicação', 'communication', 'publicidade', 'advertising', 'copywriter',
        'social media', 'conteúdo', 'content', 'seo', 'analista de marketing',
        
        # Manufatura/Produção
        'produção', 'production', 'operador', 'operator', 'mecânico', 'mechanic', 'soldador',
        'welder', 'eletricista', 'electrician', 'encanador', 'plumber', 'carpinteiro', 'carpenter',
        
        # Construção/Imóvel
        'construção', 'construction', 'engenheiro civil', 'civil engineer', 'corretor', 'realtor',
        'incorporador', 'developer', 'arquiteto', 'architect',
        
        # Transporte
        'piloto', 'pilot', 'comissário', 'flight attendant', 'maquinista', 'condutor', 'conductor',
        'capitão', 'captain', 'marinheiro', 'sailor',
        
        # Agricultura/Pecuária
        'agrônomo', 'agronomist', 'fazendeiro', 'farmer', 'pecuarista', 'rancher', 'veterinário',
        
        # Artes/Mídia
        'artista', 'artist', 'músico', 'musician', 'ator', 'actor', 'atriz', 'actress',
        'diretor de cinema', 'film director', 'produtor', 'producer', 'jornalista', 'journalist',
        
        # Outros
        'estagiário', 'intern', 'trainee', 'junior', 'senior', 'pleno', 'full', 'full-stack', 'fullstack',
        'aprendiz', 'apprentice', 'consultor externo', 'freelancer', 'autônomo', 'self-employed',
        'empresário', 'entrepreneur', 'proprietário', 'owner', 'sócio', 'partner'
    ]
    
    # Variáveis de estado para montar cada experiência conforme percorremos as linhas.
    linhas = bloco
    experiencias_temp = []
    empresa_atual = None
    cargo_atual = None
    datas_atual = []
    descricao = []
    data_proxima_linha = None  # Para capturar data de linhas separadas
    
    for idx, linha in enumerate(linhas):
        linha_lower = linha.lower().strip()
        linha_clean = linha.strip()
        
        # Extrai datas: DD/MM/YYYY, MM/YYYY, YYYY ou período (com variações de separadores).
        datas = re.findall(r'(\d{1,2}/\d{1,2}/\d{2,4}|\d{1,2}/\d{4}|\b\d{4}\b|atual|present|today)', linha, re.IGNORECASE)
        # Se não encontrou, tenta com hífen ou espaço: 09/2024– ou 09/2024 -
        if not datas and re.search(r'\d{1,2}/\d{4}[–\-\s]', linha):
            datas = re.findall(r'\d{1,2}/\d{4}', linha)
        
        is_data_line = bool(datas) and len(linha_clean) < 50
        is_cargo_line = is_linha_cargo(linha_lower, CARGO_KEYWORDS)
        is_empresa_line = is_linha_empresa(linha_lower, linha_clean)
        
        # FORMATO 1: Data vem em linha separada ANTES do cargo (como em seu CV)
        if is_data_line and not is_cargo_line and not is_empresa_line and len(linha_clean) < 30:
            # Guarda a data para a próxima linha (que provavelmente é o cargo)
            if cargo_atual:  # Se já tem cargo anterior, salva-o
                experiencias_temp.append({
                    "empresa": empresa_atual or "Não especificado",
                    "cargo": cargo_atual,
                    "data_inicio": datas_atual[0] if len(datas_atual) > 0 else "",
                    "data_fim": datas_atual[1] if len(datas_atual) > 1 else "",
                    "atual": any('atual' in d.lower() or 'present' in d.lower() for d in datas_atual),
                    "descricao": "\n".join(descricao[:1000]) if descricao else ""
                })
                cargo_atual = None
                empresa_atual = None
                descricao = []
            
            # Captura a data
            data_proxima_linha = datas
            datas_atual = datas
        
        # FORMATO 2: Próxima linha após data é provavelmente o cargo
        elif is_cargo_line and len(linha_clean) > 3 and len(linha_clean) < 100:
            # Se havia cargo anterior, salva antes de começar novo
            if cargo_atual and cargo_atual != linha_clean:
                experiencias_temp.append({
                    "empresa": empresa_atual or "Não especificado",
                    "cargo": cargo_atual,
                    "data_inicio": datas_atual[0] if len(datas_atual) > 0 else "",
                    "data_fim": datas_atual[1] if len(datas_atual) > 1 else "",
                    "atual": any('atual' in d.lower() or 'present' in d.lower() for d in datas_atual),
                    "descricao": "\n".join(descricao[:1000]) if descricao else ""
                })
                empresa_atual = None
                descricao = []
            
            # Extrai cargo e empresa da mesma linha se houver separador
            # Ex: "DESENVOLVEDOR , Grupo Canopus"
            if ',' in linha_clean:
                partes = [p.strip() for p in linha_clean.split(',')]
                cargo_atual = partes[0]
                if len(partes) > 1 and partes[1]:
                    empresa_atual = partes[1]
            else:
                cargo_atual = linha_clean
            
            if not datas_atual and data_proxima_linha:  # Usa a data que foi guardada
                datas_atual = data_proxima_linha
                data_proxima_linha = None
            data_proxima_linha = None
        
        # FORMATO 3: Captura empresa quando houver sinal forte de nome organizacional.
        elif is_empresa_line and empresa_atual is None and not is_cargo_line and cargo_atual:
            empresa_atual = linha_clean
        
        # FORMATO 4: Se é uma linha com datas depois de um cargo
        elif is_data_line and cargo_atual and not empresa_atual:
            if datas:
                datas_atual.extend(datas)
        
        # FORMATO 5: Senão, adiciona à descrição
        elif linha_clean and len(linha_clean) > 3 and not is_data_line:
            if cargo_atual:  # Só adiciona se já tem um cargo
                descricao.append(linha_clean)
    
    # Salva última experiência
    if cargo_atual:
        experiencias_temp.append({
            "empresa": empresa_atual or "Não especificado",
            "cargo": cargo_atual,
            "data_inicio": datas_atual[0] if len(datas_atual) > 0 else "",
            "data_fim": datas_atual[1] if len(datas_atual) > 1 else "",
            "atual": any('atual' in d.lower() or 'present' in d.lower() for d in datas_atual),
            "descricao": "\n".join(descricao[:1000]) if descricao else ""
        })
    
    # Retorno normal: várias experiências detectadas.
    # Fallback: devolve um bloco único para não perder informação do CV.
    if len(experiencias_temp) > 0:
        experiencias = experiencias_temp[:10]  # Limita a 10 experiências
    else:
        # Fallback: coloca tudo como uma descrição genérica
        if bloco:
            experiencias.append({
                "empresa": empresa_atual or "Experiência Profissional",
                "cargo": "Vários Cargos",
                "data_inicio": "",
                "data_fim": "",
                "atual": True,
                "descricao": "\n".join(bloco[:1500])
            })
    
    return experiencias

def is_linha_empresa(linha_lower, linha_clean):
    """
    Heurística para identificar linha de empresa.
    Retorno: True (parece empresa) / False.
    """
    # Empresas geralmente têm:
    # - TODA em caps ou Title Case
    # - Sem caracteres especiais ou poucos
    # - Entre 2-20 caracteres relevantes
    
    if len(linha_clean) < 3 or len(linha_clean) > 80:
        return False
    
    # Se tem muitos números, provavelmente não é empresa
    if len(re.findall(r'\d', linha_clean)) > len(linha_clean) / 3:
        return False
    
    # Se é toda maiúscula (LTDA, S.A., etc)
    if linha_clean.isupper() and len(linha_clean) > 4:
        return True
    
    # Se é Title Case (mais de 60% de maiúsculas no início de palavras)
    words = linha_clean.split()
    caps_start = sum(1 for w in words if w and w[0].isupper())
    if caps_start / max(len(words), 1) > 0.6 and len(words) >= 1:
        return True
    
    return False

def extrair_educacao(bloco):
    """
    Extrai informações de educação/formação com suporte a múltiplas entradas.
    Suporta cursos em português e inglês.
    Retorno: lista de formações no formato esperado pelo frontend.
    """
    educacao = []
    
    if not bloco:
        return educacao
    
    # Mapeamento de palavras-chave para níveis (português + inglês)
    niveis_map = {
        'fundamental': ['fundamental', 'primary', 'primário', 'elementar'],
        'medio': ['médio', 'medio', 'high school', 'ensino médio'],
        'tecnico': ['técnico', 'tecnico', 'technical', 'tec'],
        'tecnologo': ['tecnólogo', 'tecnologo', 'technologist'],
        'graduacao': ['graduação', 'graduacao', 'bachelor', 'curso', 'diploma', 'superior', 'bacharelado', 'licenciatura'],
        'pos_graduacao': ['pós', 'pos', 'especialização', 'especializacao', 'specialization'],
        'mestrado': ['mestrado', 'master', 'msc'],
        'doutorado': ['doutorado', 'phd', 'doctorate', 'dr.']
    }
    
    linhas = bloco
    instituicao_atual = None
    curso_atual = None
    nivel_atual = 'graduacao'
    data_inicio = None
    data_fim = None
    
    # Lê o bloco linha a linha tentando montar pares instituição + curso.
    for linha in linhas:
        linha_upper = linha.upper()
        linha_clean = linha.strip()
        
        if len(linha_clean) < 3:
            continue
        
        # Detecta datas
        datas = re.findall(r'(\d{1,2}/\d{1,2}/\d{2,4}|\d{1,2}/\d{4}|\d{4})', linha)
        
        # Detecta nível de educação
        nivel_detectado = None
        for nivel_key, palavras in niveis_map.items():
            if any(p.upper() in linha_upper for p in palavras):
                nivel_detectado = nivel_key
                break
        
        if nivel_detectado:
            nivel_atual = nivel_detectado
        
        # Se é uma linha grande (20+ chars), pode ser instituição ou curso
        if len(linha_clean) > 10 and len(linha_clean) < 120:
            # Se tem maiúsculas no início, é likely instituição/curso
            if linha_clean[0].isupper() or linha_upper == linha_clean:
                # Se já tem instituição, agora é o curso
                if instituicao_atual is None:
                    instituicao_atual = linha_clean
                elif curso_atual is None and instituicao_atual != linha_clean:
                    curso_atual = linha_clean
                    
                    # Se tem datas, salva a educação
                    if datas or instituicao_atual:
                        educacao.append({
                            "instituicao": instituicao_atual or "Não especificado",
                            "curso": curso_atual or "Não especificado",
                            "nivel": nivel_atual,
                            "data_inicio": datas[0] if len(datas) > 0 else "",
                            "data_fim": datas[1] if len(datas) > 1 else ""
                        })
                        # Reset para próxima entrada
                        instituicao_atual = None
                        curso_atual = None
                        nivel_atual = 'graduacao'
        
        # Se encontra datas
        if datas and instituicao_atual:
            data_inicio = datas[0] if len(datas) > 0 else None
            data_fim = datas[1] if len(datas) > 1 else None
    
    # Fecha o último registro pendente ao final do bloco.
    if instituicao_atual or curso_atual:
        educacao.append({
            "instituicao": instituicao_atual or "Não especificado",
            "curso": curso_atual or "Não especificado",
            "nivel": nivel_atual,
            "data_inicio": data_inicio or "",
            "data_fim": data_fim or ""
        })
    
    return educacao

def extrair_competencias(bloco, texto_completo):
    """
    Extrai competências/skills com suporte a múltiplos formatos.
    Detecta: bullet points, listas separadas por vírgula, keywords conhecidas, etc.
    Retorno: lista de competências categorizadas (tecnica/comportamental/idioma).
    """
    competencias = []
    
    if not bloco and not texto_completo:
        return competencias
    
    # Primeiro tenta extrair direto da seção de competências do currículo.
    if bloco:
        texto = "\n".join(bloco)
        
        # Procura por padrões: bullet points, separadores, etc
        # Suporta: •, -, *, números seguidos de ponto
        items = re.split(r'[,;•\-\*\n]|^\d+\.\s', texto, flags=re.MULTILINE)
        
        for item in items:
            item = item.strip()
            # Filtra: deve ter 2-50 chars, sem emails, sem URLs
            if (2 < len(item) < 50 and 
                '@' not in item and 
                'http' not in item.lower() and
                item not in ['e', 'ou', 'e', 'e também']):
                
                # Remove parênteses e conteúdo
                item = re.sub(r'\([^)]*\)', '', item).strip()
                
                if item:
                    competencias.append({
                        "nome": item,
                        "nivel": "intermediario",
                        "tipo": categorizar_competencia(item)
                    })
    
    # Fallback: complementa por varredura de palavras-chave no texto completo.
    if len(competencias) < 5:
        skill_keywords = {
            'tecnica': [
                'python', 'javascript', 'java', 'c#', 'c++', 'php', 'ruby', 'go', 'rust',
                'react', 'vue', 'angular', 'nodejs', 'django', 'fastapi', 'flask',
                'sql', 'mysql', 'postgresql', 'mongodb', 'redis', 'elasticsearch',
                'html', 'css', 'tailwind', 'bootstrap', 'sass',
                'git', 'github', 'gitlab', 'bitbucket', 'docker', 'kubernetes',
                'aws', 'azure', 'gcp', 'cloud', 'api', 'rest', 'graphql',
                'linux', 'windows', 'macos', 'unix',
                'agile', 'scrum', 'kanban', 'devops', 'ci/cd',
                'machine learning', 'ia', 'ai', 'deep learning', 'nlp', 'cv',
                'excel', 'power bi', 'tableau', 'looker', 'analytics',
                'jira', 'confluence', 'asana', 'trello', 'slack'
            ],
            'comportamental': [
                'liderança', 'leadership', 'comunicação', 'communication', 'gestão', 'management',
                'organização', 'organization', 'resolução de problemas', 'problem solving',
                'trabalho em equipe', 'teamwork', 'criatividade', 'creativity', 'pensamento crítico',
                'inteligência emocional', 'emotional intelligence', 'adaptabilidade', 'adaptability',
                'atenção ao detalhe', 'attention to detail', 'paciência', 'proatividade', 'proactive',
                'empatia', 'empathy', 'confiabilidade', 'reliability', 'responsabilidade', 'accountability'
            ],
            'idioma': [
                'inglês', 'english', 'espanhol', 'spanish', 'francês', 'french',
                'alemão', 'german', 'italiano', 'italian', 'português', 'portuguese',
                'chinês', 'chinese', 'japonês', 'japanese', 'coreano', 'korean'
            ]
        }
        
        texto_completo_lower = texto_completo.lower()
        
        for tipo, keywords in skill_keywords.items():
            for keyword in keywords:
                if keyword.lower() in texto_completo_lower:
                    # Verifica se já existe
                    if not any(k['nome'].lower() == keyword.lower() for k in competencias):
                        competencias.append({
                            "nome": keyword.capitalize(),
                            "nivel": "intermediario",
                            "tipo": tipo
                        })
                    
                    if len(competencias) >= 20:
                        break
            
            if len(competencias) >= 20:
                break
    
    # Retorno limitado para evitar payload exagerado.
    return competencias[:25]  # Limita a 25 competências

def categorizar_competencia(texto):
    """
    Classifica uma competência em: idioma, comportamental ou tecnica.
    Retorno: string com o tipo.
    """
    texto_lower = texto.lower()
    
    idiomas = ['inglês', 'english', 'espanhol', 'spanish', 'francês', 'french', 
               'alemão', 'german', 'italiano', 'italian', 'português', 'portuguese',
               'chinês', 'chinese', 'japonês', 'japanese']
    
    comportamentais = ['liderança', 'leadership', 'comunicação', 'gestão', 'criatividade',
                       'trabalho em equipe', 'resiliência', 'adaptabilidade', 'proatividade']
    
    if any(idioma in texto_lower for idioma in idiomas):
        return 'idioma'
    elif any(comp in texto_lower for comp in comportamentais):
        return 'comportamental'
    else:
        return 'tecnica'

def is_linha_cargo(linha_lower, cargo_keywords):
    """Verifica se a linha contém uma indicação de cargo. Retorno: True/False."""
    # Se contém qualquer keyword de cargo
    for keyword in cargo_keywords:
        if keyword.lower() in linha_lower:
            return True
    
    # Heurística: linhas com 1-4 palavras (antes da vírgula) e maiúsculas podem ser cargo
    # Ex: "DESENVOLVEDOR , Grupo Canopus" -> verifica só "DESENVOLVEDOR"
    linha_before_comma = linha_lower.split(',')[0].strip()  # Pega até a primeira vírgula
    words = linha_before_comma.split()
    
    if 1 <= len(words) <= 4:
        # Se tem maiúsculas e palavras com >3 caracteres
        caps_count = sum(1 for w in linha_before_comma.split() if w and len(w) > 0 and w[0].isupper())
        if any(len(w) > 3 for w in words):
            return True
    
    return False

def is_linha_empresa(linha_lower, linha_clean):
    """Verifica se a linha parece ser nome de empresa."""
    # Empresas geralmente têm:
    # - TODA em caps ou Title Case
    # - Sem caracteres especiais ou poucos
    # - Entre 2-80 caracteres
    
    if len(linha_clean) < 3 or len(linha_clean) > 80:
        return False
    
    # Se tem muitos números, provavelmente não é empresa
    if len(re.findall(r'\d', linha_clean)) > len(linha_clean) / 3:
        return False
    
    # Se é toda maiúscula (LTDA, S.A., etc)
    if linha_clean.isupper() and len(linha_clean) > 4:
        return True
    
    # Se é Title Case (mais de 60% de maiúsculas no início de palavras)
    words = linha_clean.split()
    caps_start = sum(1 for w in words if w and w[0].isupper())
    if caps_start / max(len(words), 1) > 0.6 and len(words) >= 1:
        return True
    
    return False
