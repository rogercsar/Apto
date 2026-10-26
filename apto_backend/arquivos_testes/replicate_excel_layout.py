import openpyxl
from openpyxl.utils import get_column_letter
from copy import copy
import os

# Caminhos dos arquivos
template_path = r'c:\DEV\Projeto_skillset\backend\formularios\xlsx\esdm.xlsx'
target_path = r'c:\DEV\Projeto_skillset\backend\formularios\xlsx\Checklist Early Start Denver Model - vazio.xlsx'
output_path = r'c:\DEV\Projeto_skillset\backend\formularios\xlsx\Checklist Early Start Denver Model - completo.xlsx'

def copy_cell_format(source_cell, target_cell):
    """Copia formatação de uma célula para outra"""
    if source_cell.has_style:
        target_cell.font = copy(source_cell.font)
        target_cell.border = copy(source_cell.border)
        target_cell.fill = copy(source_cell.fill)
        target_cell.number_format = copy(source_cell.number_format)
        target_cell.protection = copy(source_cell.protection)
        target_cell.alignment = copy(source_cell.alignment)

def replicate_layout():
    """Replica o layout do ESDM para o Checklist vazio"""
    
    # Abrir ambos os workbooks
    print("📂 Abrindo arquivos...")
    template_wb = openpyxl.load_workbook(template_path)
    target_wb = openpyxl.load_workbook(target_path)
    
    template_ws = template_wb['ESDM']  # Usar a aba ESDM do template
    
    # Para cada aba do target, aplicar o layout
    for sheet_name in target_wb.sheetnames:
        print(f"\n📋 Processando aba: {sheet_name}")
        target_ws = target_wb[sheet_name]
        
        # Copiar estilos e formato das colunas
        print(f"  � Copiando largura das colunas...")
        for col in template_ws.columns:
            col_letter = get_column_letter(col[0].column)
            if template_ws.column_dimensions[col_letter].width:
                target_ws.column_dimensions[col_letter].width = template_ws.column_dimensions[col_letter].width
        
        # Copiar linhas de cabeçalho e formatação (evitando merged cells)
        print(f"  🎨 Copiando formatação...")
        for row in template_ws.iter_rows(min_row=1, max_row=template_ws.max_row):
            for source_cell in row:
                try:
                    target_cell = target_ws.cell(row=source_cell.row, column=source_cell.column)
                    
                    # Copiar formatação
                    copy_cell_format(source_cell, target_cell)
                    
                    # Copiar valor APENAS se não for merged e não for dados
                    if source_cell.row <= 5:  # Cabeçalho
                        if not isinstance(target_cell, openpyxl.cell.cell.MergedCell):
                            target_cell.value = source_cell.value
                except Exception as e:
                    # Ignorar erros em merged cells
                    pass
        
        # Copiar altura das linhas
        print(f"  📏 Copiando altura das linhas...")
        for row in template_ws.row_dimensions:
            if template_ws.row_dimensions[row].height:
                target_ws.row_dimensions[row].height = template_ws.row_dimensions[row].height
        
        # Copiar merge de células
        print(f"  🔗 Copiando merged cells...")
        # Limpar merged cells antigos
        for merged_range in list(target_ws.merged_cells.ranges):
            target_ws.unmerge_cells(str(merged_range))
        
        # Adicionar merged cells do template
        for merged_range in template_ws.merged_cells.ranges:
            try:
                target_ws.merge_cells(str(merged_range))
            except:
                pass
    
    # Salvar arquivo completo
    print(f"\n💾 Salvando arquivo em: {output_path}")
    target_wb.save(output_path)
    print("✅ Concluído!")
    
    return output_path

if __name__ == "__main__":
    try:
        result = replicate_layout()
        print(f"\n✨ Arquivo criado com sucesso: {result}")
    except Exception as e:
        print(f"❌ Erro: {e}")
        import traceback
        traceback.print_exc()
