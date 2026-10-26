import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

# Caminho do novo arquivo
output_path = r'c:\DEV\Projeto_skillset\backend\formularios\xlsx\ESDM_Estrutura_Correta.xlsx'

def criar_arquivo_esdm():
    """Cria arquivo ESDM com estrutura correta e separado por níveis"""
    
    wb = openpyxl.Workbook()
    wb.remove(wb.active)  # Remove a aba padrão
    
    # Dados das perguntas por nível
    perguntas_por_nivel = {
        'N1': [
            (1, 'Contexto da sessão (ambiente naturalístico)', 'P1', 'TEXTO', 'FALSO', '', ''),
            (2, 'Atenção conjunta (olhar compartilhado)', 'P2', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (3, 'Imitação motora', 'P3', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (4, 'Comunicação receptiva', 'P4', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (5, 'Comunicação expressiva', 'P5', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (6, 'Jogo social/brincadeira', 'P6', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (7, 'Cognitivo (solução de problemas)', 'P7', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (8, 'Motricidade fina/grossa', 'P8', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (9, 'Estratégias naturalísticas aplicadas', 'P9', 'MULTIPLA', 'FALSO', '', 'Modelagem,Encadeamento,Promptes naturais,Reforço diferencial'),
            (10, 'Resumo de progresso (livre)', 'P10', 'TEXTO', 'FALSO', '', ''),
            (11, 'Percentual - Índice Global ESDM', 'PERC_ESDM', 'PERCENTUAL', 'FALSO', 'PERCENTUAL(P2:P8)', ''),
        ],
        'N2': [
            (1, 'Contexto da sessão (ambiente naturalístico)', 'P1', 'TEXTO', 'FALSO', '', ''),
            (2, 'Atenção conjunta (olhar compartilhado)', 'P2', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (3, 'Imitação motora', 'P3', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (4, 'Comunicação receptiva', 'P4', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (5, 'Comunicação expressiva', 'P5', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (6, 'Jogo social/brincadeira', 'P6', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (7, 'Cognitivo (solução de problemas)', 'P7', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (8, 'Motricidade fina/grossa', 'P8', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (9, 'Estratégias naturalísticas aplicadas', 'P9', 'MULTIPLA', 'FALSO', '', 'Modelagem,Encadeamento,Promptes naturais,Reforço diferencial'),
            (10, 'Resumo de progresso (livre)', 'P10', 'TEXTO', 'FALSO', '', ''),
            (11, 'Percentual - Índice Global ESDM', 'PERC_ESDM', 'PERCENTUAL', 'FALSO', 'PERCENTUAL(P2:P8)', ''),
        ],
        'N3': [
            (1, 'Contexto da sessão (ambiente naturalístico)', 'P1', 'TEXTO', 'FALSO', '', ''),
            (2, 'Atenção conjunta (olhar compartilhado)', 'P2', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (3, 'Imitação motora', 'P3', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (4, 'Comunicação receptiva', 'P4', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (5, 'Comunicação expressiva', 'P5', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (6, 'Jogo social/brincadeira', 'P6', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (7, 'Cognitivo (solução de problemas)', 'P7', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (8, 'Motricidade fina/grossa', 'P8', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (9, 'Estratégias naturalísticas aplicadas', 'P9', 'MULTIPLA', 'FALSO', '', 'Modelagem,Encadeamento,Promptes naturais,Reforço diferencial'),
            (10, 'Resumo de progresso (livre)', 'P10', 'TEXTO', 'FALSO', '', ''),
            (11, 'Percentual - Índice Global ESDM', 'PERC_ESDM', 'PERCENTUAL', 'FALSO', 'PERCENTUAL(P2:P8)', ''),
        ],
        'N4': [
            (1, 'Contexto da sessão (ambiente naturalístico)', 'P1', 'TEXTO', 'FALSO', '', ''),
            (2, 'Atenção conjunta (olhar compartilhado)', 'P2', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (3, 'Imitação motora', 'P3', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (4, 'Comunicação receptiva', 'P4', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (5, 'Comunicação expressiva', 'P5', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (6, 'Jogo social/brincadeira', 'P6', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (7, 'Cognitivo (solução de problemas)', 'P7', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (8, 'Motricidade fina/grossa', 'P8', 'MULTIPLA', 'VERDADEIRO', '', 'Não Adquirido,Parcial,Adquirido'),
            (9, 'Estratégias naturalísticas aplicadas', 'P9', 'MULTIPLA', 'FALSO', '', 'Modelagem,Encadeamento,Promptes naturais,Reforço diferencial'),
            (10, 'Resumo de progresso (livre)', 'P10', 'TEXTO', 'FALSO', '', ''),
            (11, 'Percentual - Índice Global ESDM', 'PERC_ESDM', 'PERCENTUAL', 'FALSO', 'PERCENTUAL(P2:P8)', ''),
        ],
    }
    
    # Definir estilos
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
    
    # Criar abas para cada nível
    for nivel, perguntas in perguntas_por_nivel.items():
        print(f"📋 Criando aba {nivel}...")
        ws = wb.create_sheet(title=nivel)
        
        # Cabeçalho
        headers = ['Ordem', 'Texto', 'Sigla', 'Tipo', 'Obrigatoria', 'Formula', 'Opcoes']
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col)
            cell.value = header
            cell.fill = header_fill
            cell.font = header_font
            cell.border = border
            cell.alignment = center_alignment
        
        # Definir largura das colunas
        ws.column_dimensions['A'].width = 8   # Ordem
        ws.column_dimensions['B'].width = 45  # Texto
        ws.column_dimensions['C'].width = 12  # Sigla
        ws.column_dimensions['D'].width = 12  # Tipo
        ws.column_dimensions['E'].width = 14  # Obrigatoria
        ws.column_dimensions['F'].width = 25  # Formula
        ws.column_dimensions['G'].width = 60  # Opcoes
        
        # Dados
        for row_idx, (ordem, texto, sigla, tipo, obrig, formula, opcoes) in enumerate(perguntas, 2):
            ws.cell(row=row_idx, column=1).value = ordem
            ws.cell(row=row_idx, column=2).value = texto
            ws.cell(row=row_idx, column=3).value = sigla
            ws.cell(row=row_idx, column=4).value = tipo
            ws.cell(row=row_idx, column=5).value = obrig
            ws.cell(row=row_idx, column=6).value = formula
            ws.cell(row=row_idx, column=7).value = opcoes
            
            # Aplicar formatação
            for col in range(1, 8):
                cell = ws.cell(row=row_idx, column=col)
                cell.border = border
                if col in [1, 4, 5]:  # Colunas centralizadas
                    cell.alignment = center_alignment
                else:
                    cell.alignment = left_alignment
        
        # Congelar cabeçalho
        ws.freeze_panes = 'A2'
    
    # Salvar
    print(f"💾 Salvando em: {output_path}")
    wb.save(output_path)
    print("✅ Arquivo criado com sucesso!")
    
    return output_path

if __name__ == "__main__":
    try:
        result = criar_arquivo_esdm()
        print(f"\n✨ Arquivo pronto: {result}")
    except Exception as e:
        print(f"❌ Erro: {e}")
        import traceback
        traceback.print_exc()
