import pandas as pd
import os
import sys
import json
import re
from datetime import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Adiciona o diretório raiz ao path para importar os módulos
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Configuração direta do banco de dados sem depender do Flask
DATABASE_URI = 'sqlite:///instance/app.db'  # Ajuste conforme necessário
engine = create_engine(DATABASE_URI)
Session = sessionmaker(bind=engine)
session = Session()

# Importa os modelos diretamente
from src.models.formulario import Formulario
from src.models.pergunta import Pergunta, TipoPerguntaEnum

def extrair_faixa_etaria(texto):
    """Extrai a faixa etária do texto (ex: '1-3 meses')"""
    if not texto or not isinstance(texto, str):
        return None, None
    match = re.search(r'(\d+)[-\s]*(\d+)\s*(?:meses|m)', texto, re.IGNORECASE)
    if match:
        return int(match.group(1)), int(match.group(2))
    return None, None

def importar_denver_checklist(arquivo_excel):
    """Importa o checklist Denver do arquivo Excel"""
    print(f"Importando checklist Denver do arquivo: {arquivo_excel}")
    
    # Verifica se o arquivo existe
    if not os.path.isfile(arquivo_excel):
        print(f"Arquivo não encontrado: {arquivo_excel}")
        return False
    
    try:
        # Obtém as abas do arquivo Excel
        xls = pd.ExcelFile(arquivo_excel)
        
        # Lista todas as abas disponíveis
        print(f"Abas disponíveis no Excel: {xls.sheet_names}")
        
        # Para cada aba, cria um formulário
        for sheet_name in xls.sheet_names:
            if sheet_name.lower() in ['sheet1', 'plan1', 'página1']:
                continue  # Pula abas padrão vazias
                
            print(f"Processando aba: {sheet_name}")
            df = pd.read_excel(arquivo_excel, sheet_name=sheet_name)
            
            # Remove linhas e colunas completamente vazias
            df = df.dropna(how='all').dropna(axis=1, how='all')
            
            if df.empty:
                print(f"Aba {sheet_name} está vazia. Pulando.")
                continue
            
            # Identifica a área do desenvolvimento (comunicação, motor, etc.)
            area = sheet_name
            if isinstance(df.iloc[0, 0], str) and len(df.iloc[0, 0]) > 3:
                area = df.iloc[0, 0]
            
            # Extrai a faixa etária do título ou nome da aba
            idade_min, idade_max = None, None
            for i in range(min(5, len(df))):
                if isinstance(df.iloc[i, 0], str):
                    idade_min, idade_max = extrair_faixa_etaria(df.iloc[i, 0])
                    if idade_min and idade_max:
                        break
            
            if not idade_min:
                idade_min, idade_max = extrair_faixa_etaria(sheet_name)
            
            if not idade_min:
                idade_min, idade_max = 0, 72  # Padrão se não encontrar
            
            # Cria o formulário
            nome_formulario = f"Denver - {area} ({idade_min}-{idade_max} meses)"
            formulario = Formulario(
                nome=nome_formulario,
                descricao=f"Checklist Denver para avaliação de {area} para crianças de {idade_min} a {idade_max} meses",
                categoria="denver"
            )
            
            session.add(formulario)
            session.flush()  # Obtém o ID do formulário
            
            print(f"Formulário criado: {formulario.nome} (ID: {formulario.id})")
            
            # Adiciona uma pergunta de índice geral para esta área
            pergunta_indice = Pergunta(
                texto=f"Índice de desenvolvimento - {area} ({idade_min}-{idade_max} meses)",
                tipo=TipoPerguntaEnum.FORMULA,
                obrigatoria=True,
                ordem=0,  # Coloca no topo do formulário
                formulario_id=formulario.id,
                formula="""
                SUM(
                    CASE 
                        WHEN RESPOSTA = 'S' THEN 2
                        WHEN RESPOSTA = 'P' THEN 1
                        WHEN RESPOSTA = 'N' THEN 0
                        ELSE 0
                    END
                ) / (COUNT(RESPOSTA) * 2) * 100
                """
            )
            session.add(pergunta_indice)
            print(f"Pergunta índice criada: {pergunta_indice.texto}")
            
            # Processa as linhas para criar perguntas
            ordem = 1
            for i in range(len(df)):
                row = df.iloc[i]
                
                # Pula linhas de cabeçalho ou vazias
                if pd.isna(row.iloc[0]) or (isinstance(row.iloc[0], str) and len(row.iloc[0].strip()) < 3):
                    continue
                
                # Usa a primeira coluna como texto da pergunta
                texto_pergunta = str(row.iloc[0]).strip()
                
                # Verifica se é uma pergunta válida
                if len(texto_pergunta) < 3 or texto_pergunta.lower() in ['nome', 'idade', 'data', 'área']:
                    continue
                
                # Determina o tipo de pergunta com base no conteúdo
                # Por padrão, todas as perguntas do checklist Denver são do tipo MULTIPLA com opções S, P, N
                tipo_pergunta = TipoPerguntaEnum.MULTIPLA
                
                # Se contém palavras como "quantos" ou "número", pode ser numérica
                if any(palavra in texto_pergunta.lower() for palavra in ['quantos', 'número', 'quantidade', 'total']):
                    tipo_pergunta = TipoPerguntaEnum.NUMERO
                
                # Verifica se é uma pergunta índice (que deve ser do tipo FORMULA)
                eh_pergunta_indice = any(palavra in texto_pergunta.lower() for palavra in ['índice', 'indice', 'percentual', 'média', 'media', 'taxa', 'score', 'pontuação'])
                
                # Cria a pergunta
                if eh_pergunta_indice:
                    # Para perguntas índice, usamos o tipo FORMULA
                    tipo_pergunta = TipoPerguntaEnum.FORMULA
                    # Fórmula que converte S=2, P=1, N=0 e calcula percentual
                    pergunta_formula = """
                    SUM(
                        CASE 
                            WHEN RESPOSTA = 'S' THEN 2
                            WHEN RESPOSTA = 'P' THEN 1
                            WHEN RESPOSTA = 'N' THEN 0
                            ELSE 0
                        END
                    ) / (COUNT(RESPOSTA) * 2) * 100
                    """
                    
                    pergunta = Pergunta(
                        texto=texto_pergunta,
                        tipo=tipo_pergunta,
                        obrigatoria=True,
                        ordem=ordem,
                        formulario_id=formulario.id,
                        formula=pergunta_formula
                    )
                elif tipo_pergunta == TipoPerguntaEnum.MULTIPLA:
                    # Para perguntas MULTIPLA, adicionamos as opções S, P, N
                    opcoes = json.dumps(["S", "P", "N"])
                    pergunta = Pergunta(
                        texto=texto_pergunta,
                        tipo=tipo_pergunta,
                        obrigatoria=True,
                        ordem=ordem,
                        formulario_id=formulario.id,
                        formula=opcoes  # Usamos o campo formula para armazenar as opções
                    )
                else:
                    pergunta = Pergunta(
                        texto=texto_pergunta,
                        tipo=tipo_pergunta,
                        obrigatoria=True,
                        ordem=ordem,
                        formulario_id=formulario.id
                    )
                
                session.add(pergunta)
                ordem += 1
                
            print(f"Criadas {ordem-1} perguntas para o formulário {formulario.nome}")
        
        # Commit das alterações
        session.commit()
        print("Importação concluída com sucesso!")
        return True
        
    except Exception as e:
        session.rollback()
        print(f"Erro ao importar checklist Denver: {str(e)}")
        raise

if __name__ == "__main__":
    # Verifica se foi passado o caminho do arquivo Excel
    if len(sys.argv) > 1:
        arquivo_excel = sys.argv[1]
    else:
        # Usa um arquivo padrão se não for especificado
        arquivo_excel = "data/denver_checklist.xlsx"
    
    # Importa o checklist Denver
    importar_denver_checklist(arquivo_excel)