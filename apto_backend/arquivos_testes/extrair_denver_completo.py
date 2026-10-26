import os
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

# Caminhos
# Caminhos relativos ao diretório deste arquivo
_ARQ_DIR = os.path.dirname(__file__)
_BACKEND_DIR = os.path.dirname(_ARQ_DIR)
_XLSX_DIR = os.path.join(_BACKEND_DIR, 'formularios', 'xlsx')

origem_path = os.path.join(_XLSX_DIR, 'Checklist Early Start Denver Model - vazio.xlsx')
output_path = os.path.join(_XLSX_DIR, 'ESDM_Denver_Completo.xlsx')

def _criar_planilha_esdm():
    novo_wb = openpyxl.Workbook()
    ws = novo_wb.active
    ws.title = "ESDM"

    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF", size=11)
    border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )
    center_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    left_alignment = Alignment(horizontal='left', vertical='center', wrap_text=True)

    headers = ['Ordem', 'Texto', 'Sigla', 'Tipo', 'Obrigatoria', 'Formula', 'Opcoes']
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col)
        cell.value = header
        cell.fill = header_fill
        cell.font = header_font
        cell.border = border
        cell.alignment = center_alignment

    ws.column_dimensions['A'].width = 8
    ws.column_dimensions['B'].width = 50
    ws.column_dimensions['C'].width = 12
    ws.column_dimensions['D'].width = 12
    ws.column_dimensions['E'].width = 12
    ws.column_dimensions['F'].width = 12
    ws.column_dimensions['G'].width = 30
    ws.column_dimensions['H'].width = 60

    return novo_wb, ws, border, center_alignment, left_alignment


def processar_nivel(origem_wb, nivel: int, output_dir: str) -> str:
    sheet_name = f'Nível {nivel}'
    print(f"\n📋 Processando: {sheet_name}")

    if sheet_name not in origem_wb.sheetnames:
        raise ValueError(f"Aba '{sheet_name}' não encontrada no arquivo de origem")

    ws_origem = origem_wb[sheet_name]
    novo_wb, ws_destino, border, center_alignment, left_alignment = _criar_planilha_esdm()

    linha_atual = 2
    contador_ordem = 1
    contador_sigla = 1

    # Extrair dados por categoria
    dados_grupo = {}
    categoria_atual = None
    for row_idx in range(2, ws_origem.max_row + 1):
        col_a = ws_origem.cell(row_idx, 1).value  # Competência
        col_b = ws_origem.cell(row_idx, 2).value  # Descrição/Nível

        if col_a and isinstance(col_a, str) and col_a.strip():
            categoria_atual = col_a.strip()
            dados_grupo[categoria_atual] = []

        if col_b and isinstance(col_b, str) and col_b.strip() and categoria_atual:
            dados_grupo[categoria_atual].append(col_b.strip())

    print(f"  ✅ {len(dados_grupo)} categorias encontradas")

    for categoria, perguntas in dados_grupo.items():
        if not perguntas:
            continue

        print(f"    - {categoria}: {len(perguntas)} perguntas")

        primeiro_indice_sigla_do_grupo = contador_sigla

        for pergunta in perguntas:
            sigla = f"P{contador_sigla}"
            contador_sigla += 1

            ws_destino.cell(row=linha_atual, column=1).value = contador_ordem
            ws_destino.cell(row=linha_atual, column=2).value = f"N{nivel} - {pergunta}"
            ws_destino.cell(row=linha_atual, column=3).value = sigla
            ws_destino.cell(row=linha_atual, column=4).value = 'MULTIPLA'
            ws_destino.cell(row=linha_atual, column=5).value = 'SIM'
            ws_destino.cell(row=linha_atual, column=6).value = ''
            ws_destino.cell(row=linha_atual, column=7).value = 'Não Adquirido,Parcial,Adquirido'

            for col in range(1, 8):
                cell = ws_destino.cell(row=linha_atual, column=col)
                cell.border = border
                cell.alignment = center_alignment if col in [1, 4, 5] else left_alignment

            linha_atual += 1
            contador_ordem += 1

        # Linha de percentual do grupo
        sigla_grupo = f"P{contador_sigla}"
        contador_sigla += 1

        ws_destino.cell(row=linha_atual, column=1).value = contador_ordem
        ws_destino.cell(row=linha_atual, column=2).value = f"N{nivel} - Percentual - {categoria}"
        ws_destino.cell(row=linha_atual, column=3).value = sigla_grupo
        ws_destino.cell(row=linha_atual, column=4).value = 'PERCENTUAL'
        ws_destino.cell(row=linha_atual, column=5).value = 'SIM'

        ultimo_indice_sigla_do_grupo = contador_sigla - 2  # último das perguntas
        formula_str = f"PERCENTUAL(P{primeiro_indice_sigla_do_grupo}:P{ultimo_indice_sigla_do_grupo})"
        ws_destino.cell(row=linha_atual, column=6).value = formula_str
        ws_destino.cell(row=linha_atual, column=7).value = ''

        for col in range(1, 8):
            cell = ws_destino.cell(row=linha_atual, column=col)
            cell.border = border
            cell.alignment = center_alignment if col in [1, 4, 5] else left_alignment

        linha_atual += 1
        contador_ordem += 1

    ws_destino.freeze_panes = 'A2'

    os.makedirs(output_dir, exist_ok=True)
    saida = os.path.join(output_dir, f"ESDM_Denver_N{nivel}.xlsx")

    print("\n💾 Salvando arquivo do nível...")
    novo_wb.save(saida)
    print(f"✅ Arquivo N{nivel} criado com sucesso! -> {saida}")
    return saida


def extrair_denver_dados():
    """Extrai dados do Denver e cria 4 arquivos (N1..N4)."""
    print("📂 Abrindo arquivo Denver...")
    origem_wb = openpyxl.load_workbook(origem_path)
    print(f"📋 Abas encontradas: {origem_wb.sheetnames}")

    resultados = []
    output_dir = _XLSX_DIR
    for nivel in [1, 2, 3, 4]:
        try:
            resultados.append(processar_nivel(origem_wb, nivel, output_dir))
        except Exception as e:
            print(f"❌ Erro ao processar N{nivel}: {e}")

    print("\n✨ Finalizado!")
    return resultados

if __name__ == "__main__":
    try:
        results = extrair_denver_dados()
        print("\nArquivos gerados:")
        for p in results:
            print(f" - {p}")
    except Exception as e:
        print(f"❌ Erro: {e}")
        import traceback
        traceback.print_exc()
