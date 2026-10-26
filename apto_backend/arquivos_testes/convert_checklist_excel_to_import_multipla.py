import openpyxl
import json

# Configurações do modelo
NOME_FORM = "Checklist Nível 1"
DESCRICAO_FORM = "Checklist Denver Nível 1"
CATEGORIA_FORM = "avaliacao"
OPCOES_PADRAO = ["Não Adquirido", "Parcial", "Adquirido"]

# Carregar o Excel
wb = openpyxl.load_workbook(r'c:/DEV/Projeto_skillset/backend/Checklist.xlsx')
ws = wb['Nível 1']

data = [[cell.value for cell in row] for row in ws.iter_rows()]

perguntas = []
blocos = []
ordem = 1
sigla_count = 1
bloco_atual = None
primeira_sigla_bloco = None
ultima_sigla_bloco = None
bloco_ordem_inicio = None

for row in data:
    # Ignorar linhas totalmente vazias
    if all(x is None for x in row):
        continue
    # Detectar início de bloco/categoria
    if row[0] and isinstance(row[0], str) and row[1] is None:
        # Se já havia perguntas no bloco anterior, salva info para percentual
        if bloco_atual and primeira_sigla_bloco and ultima_sigla_bloco:
            blocos.append({
                'nome': bloco_atual,
                'primeira_sigla': primeira_sigla_bloco,
                'ultima_sigla': ultima_sigla_bloco,
                'ordem': bloco_ordem_inicio
            })
        bloco_atual = row[0].strip()
        primeira_sigla_bloco = None
        ultima_sigla_bloco = None
        bloco_ordem_inicio = ordem
        continue
    # Pergunta normal
    if row[0] and row[1]:
        sigla = f"P{sigla_count}"
        if not primeira_sigla_bloco:
            primeira_sigla_bloco = sigla
        ultima_sigla_bloco = sigla
        perguntas.append({
            'texto': row[1].strip(),
            'tipo': 'MULTIPLA',
            'obrigatoria': True,
            'ordem': ordem,
            'sigla': sigla,
            'opcoes': OPCOES_PADRAO.copy(),
            'formula': ''
        })
        ordem += 1
        sigla_count += 1

# Adicionar percentual de cada bloco
for bloco in blocos:
    perguntas.append({
        'texto': f"Percentual - {bloco['nome']}",
        'tipo': 'PERCENTUAL',
        'obrigatoria': False,
        'ordem': ordem,
        'sigla': f"PERC_{bloco['nome'].replace(' ', '_').upper()[:12]}",
        'opcoes': [],
        'formula': f"PERCENTUAL({bloco['primeira_sigla']}:{bloco['ultima_sigla']})"
    })
    ordem += 1

# Montar estrutura final
formulario = {
    'nome': NOME_FORM,
    'descricao': DESCRICAO_FORM,
    'categoria': CATEGORIA_FORM,
    'perguntas': perguntas
}

# Salvar como JSON
with open('formulario_import_multipla.json', 'w', encoding='utf-8') as f:
    json.dump(formulario, f, ensure_ascii=False, indent=2)

print('Arquivo formulario_import_multipla.json gerado com sucesso!')
