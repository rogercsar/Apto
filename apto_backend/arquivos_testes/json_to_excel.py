import json
import csv

# Caminhos dos arquivos
json_path = 'formulario_import_multipla.json'
csv_path = 'formulario_import_completo.csv'

with open(json_path, encoding='utf-8') as f:
    data = json.load(f)

perguntas = data.get('perguntas', [])

# Cabeçalho do CSV
header = ['Ordem', 'Texto', 'Sigla', 'Tipo', 'Obrigatoria', 'Formula', 'Opcoes']

with open(csv_path, 'w', newline='', encoding='utf-8') as csvfile:
    writer = csv.writer(csvfile)
    writer.writerow(header)
    for p in perguntas:
        opcoes = ','.join(p.get('opcoes', [])) if p.get('opcoes') else ''
        writer.writerow([
            p.get('ordem', ''),
            p.get('texto', ''),
            p.get('sigla', ''),
            p.get('tipo', ''),
            str(p.get('obrigatoria', '')),
            p.get('formula', ''),
            opcoes
        ])
print(f'Arquivo CSV gerado: {csv_path}')
