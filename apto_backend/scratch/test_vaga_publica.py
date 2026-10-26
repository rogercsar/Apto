from app import app
from src.models import db, Vaga

def main():
    with app.app_context():
        # Find a vacancy to get its code
        vaga = Vaga.query.first()
        if not vaga:
            print("Nenhuma vaga encontrada no banco de dados para testar.")
            return
        
        print(f"Testando com a vaga: {vaga.titulo} (codigo: {vaga.codigo})")
        
        with app.test_client() as client:
            response = client.get(f'/api/vaga/codigo/{vaga.codigo}')
            print(f"Status da resposta: {response.status_code}")
            
            if response.status_code == 200:
                data = response.get_json()
                print("Chaves no resultado:")
                print(list(data.keys()))
                
                if 'candidatos' in data:
                    print("❌ ERRO: A chave 'candidatos' ainda está presente no retorno!")
                else:
                    print("✅ SUCESSO: A chave 'candidatos' foi removida do retorno!")
            else:
                print(f"Erro ao chamar endpoint: {response.get_data(as_text=True)}")

if __name__ == '__main__':
    main()
