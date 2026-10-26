# # -*- coding: utf-8 -*-
# import os
# import json
# import openpyxl
# from src.models import db, Formulario, Pergunta, TipoPerguntaEnum

# # Metadados dos templates (titulo, descricao, categoria)
# METADADOS_TEMPLATES = {
#     'Denver___N1': {
#         'nome': 'Denver II - Nível 1 (0-2 anos)',
#         'descricao': 'Avaliação do desenvolvimento infantil para crianças de 0 a 2 anos, abrangendo áreas de motricidade fina e grossa, linguagem e habilidades sociais.',
#         'categoria': 'avaliacao'
#     },
#     'Denver___N2': {
#         'nome': 'Denver II - Nível 2 (2-4 anos)',
#         'descricao': 'Avaliação do desenvolvimento infantil para crianças de 2 a 4 anos, focando em marcos do desenvolvimento motor, cognitivo e social.',
#         'categoria': 'avaliacao'
#     },
#     'Denver___N3': {
#         'nome': 'Denver II - Nível 3 (4-6 anos)',
#         'descricao': 'Avaliação do desenvolvimento infantil para crianças de 4 a 6 anos, avaliando habilidades motoras, linguagem e competências sociais.',
#         'categoria': 'avaliacao'
#     },
#     'Denver___N4': {
#         'nome': 'Denver II - Nível 4 (6+ anos)',
#         'descricao': 'Avaliação do desenvolvimento infantil para crianças acima de 6 anos, com foco em habilidades avançadas e independência funcional.',
#         'categoria': 'avaliacao'
#     },
#     'Socially_Savvy': {
#         'nome': 'Socially Savvy - Habilidades Sociais',
#         'descricao': 'Protocolo para avaliação de habilidades sociais e comunicação, incluindo interação social, comunicação verbal e não-verbal, e competências interpessoais.',
#         'categoria': 'avaliacao'
#     }
# }

# def importar_templates_empresa(empresa_id):
#     """
#     Importa automaticamente os templates de formulários para uma nova empresa.
    
#     Args:
#         empresa_id: ID da empresa que receberá os templates
        
#     Returns:
#         dict com resultado da importação
#     """
#     # Caminho: backend/src/utils -> backend/src -> backend -> raiz_projeto
#     templates_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), 'teamplates')
    
#     print(f"[TEMPLATES] Buscando templates em: {templates_dir}")
    
#     if not os.path.exists(templates_dir):
#         print(f"[ERRO] Diretorio de templates nao encontrado: {templates_dir}")
#         return {'sucesso': False, 'erro': f'Diretorio nao encontrado: {templates_dir}', 'total_importados': 0}
    
#     templates_importados = []
#     erros = []
    
#     # Listar todos os arquivos .xlsx no diretorio
#     try:
#         arquivos_templates = [f for f in os.listdir(templates_dir) if f.endswith('.xlsx') and not f.startswith('~')]
#     except Exception as e:
#         print(f"[ERRO] Erro ao listar diretorio: {str(e)}")
#         return {'sucesso': False, 'erro': f'Erro ao listar diretorio: {str(e)}', 'total_importados': 0}
    
#     print(f"[TEMPLATES] Encontrados {len(arquivos_templates)} templates para importar")
#     print(f"[TEMPLATES] Arquivos: {', '.join(arquivos_templates)}")
    
#     for arquivo in arquivos_templates:
#         try:
#             caminho_completo = os.path.join(templates_dir, arquivo)
#             resultado = importar_template_excel(caminho_completo, empresa_id)
            
#             if resultado['sucesso']:
#                 templates_importados.append({
#                     'arquivo': arquivo,
#                     'formulario': resultado['nome_formulario'],
#                     'perguntas': resultado['total_perguntas']
#                 })
#                 print(f"[SUCCESS] Template importado: {arquivo} ({resultado['total_perguntas']} perguntas)")
#             else:
#                 erros.append({
#                     'arquivo': arquivo,
#                     'erro': resultado.get('erro', 'Erro desconhecido')
#                 })
#                 print(f"[ERRO] Erro ao importar {arquivo}: {resultado.get('erro')}")
                
#         except Exception as e:
#             erros.append({
#                 'arquivo': arquivo,
#                 'erro': str(e)
#             })
#             print(f"[ERRO] Excecao ao importar {arquivo}: {str(e)}")
    
#     return {
#         'sucesso': len(templates_importados) > 0,
#         'templates_importados': templates_importados,
#         'total_importados': len(templates_importados),
#         'total_erros': len(erros),
#         'erros': erros
#     }

# def importar_template_excel(caminho_arquivo, empresa_id):
#     """
#     Importa um único arquivo Excel como formulário.
    
#     Args:
#         caminho_arquivo: Caminho completo do arquivo Excel
#         empresa_id: ID da empresa
        
#     Returns:
#         dict com resultado da importação
#     """
#     try:
#         # Extrair identificador do template do nome do arquivo
#         nome_arquivo = os.path.basename(caminho_arquivo)
#         # Remove extensão e data: "Denver___N1_2025-11-18.xlsx" -> "Denver___N1"
#         template_key = nome_arquivo.replace('.xlsx', '').rsplit('_', 3)[0] if '_2025' in nome_arquivo or '_2024' in nome_arquivo else nome_arquivo.replace('.xlsx', '')
        
#         # Buscar metadados do template
#         metadados = METADADOS_TEMPLATES.get(template_key, {
#             'nome': nome_arquivo.replace('.xlsx', '').replace('_', ' '),
#             'descricao': 'Protocolo de avaliação importado automaticamente',
#             'categoria': 'avaliacao'
#         })
        
#         # Abrir arquivo Excel
#         wb = openpyxl.load_workbook(caminho_arquivo, data_only=True)
#         ws = wb.active
        
#         # Criar formulário com metadados
#         formulario = Formulario(
#             nome=metadados['nome'],
#             descricao=metadados['descricao'],
#             categoria=metadados['categoria'],
#             empresa_id=empresa_id
#         )
        
#         db.session.add(formulario)
#         db.session.flush()
        
#         # Ler perguntas do Excel
#         perguntas_criadas = 0
        
#         # Pular primeira linha (cabeçalho)
#         for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
#             if not row[0] and not row[1]:  # Linha vazia
#                 continue
            
#             try:
#                 ordem = int(row[0]) if row[0] else perguntas_criadas + 1
#                 texto = str(row[1]) if row[1] else ''
#                 sigla = str(row[2]) if row[2] else None
#                 tipo_str = str(row[3]).upper() if row[3] else 'TEXTO'
#                 formula = str(row[4]) if row[4] and row[4] != '-' else None
#                 opcoes_str = str(row[5]) if row[5] and row[5] != '-' else None
                
#                 # Validar texto da pergunta
#                 if not texto or texto.strip() == '':
#                     continue
                
#                 # Mapear tipo
#                 tipo_map = {
#                     'TEXTO': TipoPerguntaEnum.TEXTO,
#                     'NUMERO': TipoPerguntaEnum.NUMERO,
#                     'NÚMERO': TipoPerguntaEnum.NUMERO,
#                     'BOOLEANO': TipoPerguntaEnum.BOOLEANO,
#                     'MULTIPLA': TipoPerguntaEnum.MULTIPLA,
#                     'MÚLTIPLA': TipoPerguntaEnum.MULTIPLA,
#                     'FORMULA': TipoPerguntaEnum.FORMULA,
#                     'FÓRMULA': TipoPerguntaEnum.FORMULA,
#                     'PERCENTUAL': TipoPerguntaEnum.PERCENTUAL
#                 }
                
#                 tipo = tipo_map.get(tipo_str, TipoPerguntaEnum.TEXTO)
                
#                 # Processar opções para múltipla escolha
#                 opcoes_json = None
                
#                 if tipo == TipoPerguntaEnum.MULTIPLA and opcoes_str:
#                     opcoes_lista = None
#                     if opcoes_str.upper() in ['PADRÃO', 'PADRAO', 'PADRONIZADO']:
#                         opcoes_lista = ['Não Adquirido', 'Parcial', 'Adquirido']
#                     else:
#                         # Parsear opções
#                         opcoes_lista = parse_opcoes(opcoes_str)
                    
#                     # Converter para JSON string
#                     if opcoes_lista:
#                         opcoes_json = json.dumps(opcoes_lista)
                
#                 # Criar pergunta
#                 pergunta = Pergunta(
#                     formulario_id=formulario.id,
#                     texto=texto,
#                     sigla=sigla,
#                     tipo=tipo,
#                     ordem=ordem,
#                     obrigatoria=True if tipo != TipoPerguntaEnum.FORMULA else False,
#                     formula=formula,
#                     opcoes=opcoes_json
#                 )
                
#                 db.session.add(pergunta)
#                 perguntas_criadas += 1
                
#             except Exception as e:
#                 print(f"⚠️ Erro na linha {row_idx}: {str(e)}")
#                 continue
        
#         db.session.commit()
        
#         return {
#             'sucesso': True,
#             'nome_formulario': metadados['nome'],
#             'total_perguntas': perguntas_criadas
#         }
        
#     except Exception as e:
#         db.session.rollback()
#         return {
#             'sucesso': False,
#             'erro': str(e)
#         }

# def parse_opcoes(opcoes_str):
#     """
#     Parseia string de opções em lista.
#     Suporta separadores: vírgula, ponto-e-vírgula, quebra de linha
#     """
#     if not opcoes_str or opcoes_str.strip() == '':
#         return []
    
#     # Tentar diferentes separadores
#     opcoes = []
    
#     # Tentar quebra de linha
#     if '\n' in opcoes_str:
#         opcoes = [opt.strip() for opt in opcoes_str.split('\n') if opt.strip()]
#     # Tentar ponto-e-vírgula
#     elif ';' in opcoes_str:
#         opcoes = [opt.strip() for opt in opcoes_str.split(';') if opt.strip()]
#     # Tentar vírgula
#     elif ',' in opcoes_str:
#         opcoes = [opt.strip() for opt in opcoes_str.split(',') if opt.strip()]
#     else:
#         # Se não tem separador, é uma única opção
#         opcoes = [opcoes_str.strip()]
    
#     return opcoes
