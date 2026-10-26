import os
import sys
import json
from import_denver_checklist import importar_denver_checklist
from src.models import db
from src.models.formulario import Formulario
from src.models.pergunta import Pergunta, TipoPerguntaEnum

def test_denver_import():
    """
    Testa a importação do checklist Denver
    """
    # Arquivo de teste
    arquivo_excel = "Checklist Early Start Denver Model - vazio.xlsx"
    
    # Verifica se o arquivo existe
    if not os.path.isfile(arquivo_excel):
        print(f"Arquivo não encontrado: {arquivo_excel}")
        return False
    
    # Conta formulários e perguntas antes da importação
    formularios_antes = db.session.query(Formulario).filter_by(categoria="denver").count()
    perguntas_antes = db.session.query(Pergunta).join(Formulario).filter(Formulario.categoria == "denver").count()
    
    print(f"Antes da importação: {formularios_antes} formulários e {perguntas_antes} perguntas")
    
    # Importa o checklist
    try:
        importar_denver_checklist(arquivo_excel)
        
        # Conta formulários e perguntas após a importação
        formularios_depois = db.session.query(Formulario).filter_by(categoria="denver").count()
        perguntas_depois = db.session.query(Pergunta).join(Formulario).filter(Formulario.categoria == "denver").count()
        
        print(f"Após a importação: {formularios_depois} formulários e {perguntas_depois} perguntas")
        
        # Verifica se foram criados novos formulários e perguntas
        formularios_criados = formularios_depois - formularios_antes
        perguntas_criadas = perguntas_depois - perguntas_antes
        
        print(f"Criados {formularios_criados} formulários e {perguntas_criadas} perguntas")
        
        # Lista os formulários criados
        if formularios_criados > 0:
            print("\nFormulários criados:")
            formularios = db.session.query(Formulario).filter_by(categoria="denver").order_by(Formulario.id.desc()).limit(formularios_criados).all()
            
            for formulario in formularios:
                print(f"ID: {formulario.id}, Nome: {formulario.nome}")
                
                # Conta perguntas por tipo
                multiplas = db.session.query(Pergunta).filter_by(
                    formulario_id=formulario.id, 
                    tipo=TipoPerguntaEnum.MULTIPLA
                ).count()
                
                formulas = db.session.query(Pergunta).filter_by(
                    formulario_id=formulario.id, 
                    tipo=TipoPerguntaEnum.FORMULA
                ).count()
                
                print(f"  Total: {multiplas} perguntas MULTIPLA e {formulas} perguntas FORMULA")
                
                # Verifica se existe pergunta de índice (deve ser a primeira, com ordem=0)
                pergunta_indice = db.session.query(Pergunta).filter_by(
                    formulario_id=formulario.id,
                    tipo=TipoPerguntaEnum.FORMULA,
                    ordem=0
                ).first()
                
                if pergunta_indice:
                    print(f"  Pergunta índice: {pergunta_indice.texto}")
                    print(f"  Fórmula: {pergunta_indice.formula[:50]}...")
                else:
                    print("  ERRO: Pergunta índice não encontrada!")
                
                # Lista algumas perguntas MULTIPLA para verificar as opções
                perguntas_multipla = db.session.query(Pergunta).filter_by(
                    formulario_id=formulario.id,
                    tipo=TipoPerguntaEnum.MULTIPLA
                ).limit(3).all()
                
                if perguntas_multipla:
                    print("  Exemplos de perguntas MULTIPLA:")
                    for pergunta in perguntas_multipla:
                        opcoes = "Sem opções"
                        if pergunta.formula:
                            try:
                                opcoes = json.loads(pergunta.formula)
                                opcoes = ", ".join(opcoes)
                            except:
                                opcoes = "Erro ao decodificar opções"
                        print(f"  - {pergunta.texto} (Opções: {opcoes})")
                
                print()
        
        return formularios_criados > 0 and perguntas_criadas > 0
        
    except Exception as e:
        print(f"Erro ao testar importação: {str(e)}")
        return False

if __name__ == "__main__":
    # Executa o teste
    resultado = test_denver_import()
    
    if resultado:
        print("Teste concluído com sucesso!")
    else:
        print("Teste falhou!")
        sys.exit(1)