import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
import pandas as pd

# Caminhos
origem_path = r'c:\DEV\Projeto_skillset\backend\formularios\xlsx\Checklist Early Start Denver Model - vazio.xlsx'
output_path = r'c:\DEV\Projeto_skillset\backend\formularios\xlsx\ESDM_Completo_Uma_Aba.xlsx'

def extrair_e_reorganizar():
    """Extrai dados do arquivo original e reorganiza exatamente como esdm.xlsx"""
    
    print("📂 Abrindo arquivo original...")
    origem_wb = openpyxl.load_workbook(origem_path)
    
    print(f"📋 Abas encontradas: {origem_wb.sheetnames}")
    
    # Mapeamento de abas
    abas_origem = {
        'Nível 1': 'N1',
        'Nível 2': 'N2',
        'Nível 3': 'N3',
        'Nível 4': 'N4',
    }
    
    # Criar novo workbook COM UMA ÚNICA ABA
    novo_wb = openpyxl.Workbook()
    ws_destino = novo_wb.active
    ws_destino.title = "ESDM"
    
    # Estilos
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
    
    # Criar cabeçalho EXATAMENTE COMO EM ESDM.XLSX
    headers = ['Ordem', 'Texto', 'Sigla', 'Tipo', 'Obrigatoria', 'Formula', 'Opcoes']
    for col, header in enumerate(headers, 1):
        cell = ws_destino.cell(row=1, column=col)
        cell.value = header
        cell.fill = header_fill
        cell.font = header_font
        cell.border = border
        cell.alignment = center_alignment
    
    # Definir largura das colunas
    ws_destino.column_dimensions['A'].width = 8
    ws_destino.column_dimensions['B'].width = 45
    ws_destino.column_dimensions['C'].width = 12
    ws_destino.column_dimensions['D'].width = 12
    ws_destino.column_dimensions['E'].width = 14
    ws_destino.column_dimensions['F'].width = 25
    ws_destino.column_dimensions['G'].width = 60
    
    # Variável para controlar linha atual
    linha_atual = 2
    contador_global = 1
    contador_sigla = {}  # Para rastrear siglas por nível
    
    # Processar cada aba e adicionar tudo em sequência
    for aba_origem, nivel_sigla in abas_origem.items():
        print(f"\n📋 Processando: {aba_origem}")
        
        if aba_origem not in origem_wb.sheetnames:
            print(f"⚠️ Aba {aba_origem} não encontrada!")
            continue
        
        ws_origem = origem_wb[aba_origem]
        contador_sigla[nivel_sigla] = 1
        
        # Extrair dados da aba original
        print(f"  📊 Lendo dados...")
        dados = []
        
        for row in ws_origem.iter_rows(min_row=2, values_only=False):
            row_data = []
            
            # Extrair valores de todas as colunas
            for cell in row:
                if cell.value is not None:
                    row_data.append(cell.value)
                else:
                    row_data.append('')
            
            # Se tem dados, adiciona
            if any(row_data):
                dados.append(row_data)
        
        print(f"  ✅ {len(dados)} linhas extraídas")
        
        # Adicionar dados à aba única
        print(f"  📝 Adicionando dados...")
        for linha_dados in dados:
            
            # Gerar sigla única: P1, P2, P3... para cada nível
            sigla_unica = f"P{contador_sigla[nivel_sigla]}"
            contador_sigla[nivel_sigla] += 1
            
            # Ordem (sequencial global)
            ws_destino.cell(row=linha_atual, column=1).value = contador_global
            
            # Texto (coluna 2 do original)
            ws_destino.cell(row=linha_atual, column=2).value = linha_dados[1] if len(linha_dados) > 1 else ''
            
            # Sigla (gerada)
            ws_destino.cell(row=linha_atual, column=3).value = sigla_unica
            
            # Tipo (coluna 3 do original)
            ws_destino.cell(row=linha_atual, column=4).value = linha_dados[2] if len(linha_dados) > 2 else ''
            
            # Obrigatoria (coluna 4 do original)
            obrig_valor = linha_dados[3] if len(linha_dados) > 3 else ''
            if isinstance(obrig_valor, bool):
                obrig_valor = 'VERDADEIRO' if obrig_valor else 'FALSO'
            ws_destino.cell(row=linha_atual, column=5).value = obrig_valor
            
            # Formula (coluna 5 do original)
            ws_destino.cell(row=linha_atual, column=6).value = linha_dados[4] if len(linha_dados) > 4 else ''
            
            # Opcoes (coluna 6 do original)
            ws_destino.cell(row=linha_atual, column=7).value = linha_dados[5] if len(linha_dados) > 5 else ''
            
            # Aplicar formatação
            for col in range(1, 8):
                cell = ws_destino.cell(row=linha_atual, column=col)
                cell.border = border
                
                # Alinhamento
                if col in [1, 4, 5]:
                    cell.alignment = center_alignment
                else:
                    cell.alignment = left_alignment
            
            linha_atual += 1
            contador_global += 1
        
        print(f"  ✅ {len(dados)} perguntas do {aba_origem} adicionadas")
    
    # Congelar cabeçalho
    ws_destino.freeze_panes = 'A2'
    
    # Salvar
    print(f"\n💾 Salvando arquivo...")
    novo_wb.save(output_path)
    print("✅ Arquivo criado com sucesso!")
    print(f"📊 Total de {contador_global - 1} perguntas em uma única aba!")
    
    return output_path

if __name__ == "__main__":
    try:
        result = extrair_e_reorganizar()
        print(f"\n✨ Arquivo pronto: {result}")
    except Exception as e:
        print(f"❌ Erro: {e}")
        import traceback
        traceback.print_exc()
