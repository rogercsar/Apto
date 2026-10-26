# Documentação: Tipo PERCENTUAL para Cálculo de Indicadores

## Visão Geral

Foi implementado um novo tipo de pergunta `PERCENTUAL` que permite calcular indicadores percentuais baseados em ranges de perguntas, seguindo a fórmula:

```
INDICADOR = (VALOR_OBTIDO / MAX_VALOR) × 100
```

Onde:
- `VALOR_OBTIDO` = Soma das respostas no range especificado
- `MAX_VALOR` = Número de perguntas × 2 (valor máximo possível)

## Mudanças Implementadas

### 1. Enum TipoPerguntaEnum
```python
class TipoPerguntaEnum(Enum):
    TEXTO = "TEXTO"
    NUMERO = "NUMERO"
    BOOLEANO = "BOOLEANO"
    MULTIPLA = "MULTIPLA"
    FORMULA = "FORMULA"
    PERCENTUAL = "PERCENTUAL"  # ← NOVO
```

### 2. Método calcular_percentual()
```python
def calcular_percentual(self, respostas_dict):
    """
    Calcula o percentual baseado na fórmula PERCENTUAL(P1:P15)
    Fórmula: (SOMA(respostas) / (N * 2)) * 100
    Onde N é o número de perguntas e cada pergunta pode valer 0, 1 ou 2
    """
```

### 3. Atualização do método calcular_formula()
```python
def calcular_formula(self, respostas_dict):
    # Se for tipo PERCENTUAL, usar método específico
    if self.pergunta.tipo.value == 'PERCENTUAL':
        return self.calcular_percentual(respostas_dict)
    
    # Se for tipo FORMULA, usar método original
    if self.pergunta.tipo.value != 'FORMULA':
        return None
    # ... resto do código original
```

### 4. Campo eh_percentual no to_dict()
```python
def to_dict(self):
    return {
        # ... outros campos
        'eh_percentual': self.pergunta.tipo.value == 'PERCENTUAL' if self.pergunta else False
    }
```

## Como Usar

### 1. Criando uma Pergunta de Percentual

```python
pergunta = Pergunta()
pergunta.tipo = TipoPerguntaEnum.PERCENTUAL
pergunta.formula = "PERCENTUAL(P1:P15)"  # Range de perguntas 1 a 15
pergunta.texto = "Indicador de Comunicação Receptiva"
```

### 2. Fórmula PERCENTUAL

A fórmula deve seguir o padrão: `PERCENTUAL(P{inicio}:P{fim})`

Exemplos válidos:
- `PERCENTUAL(P1:P15)` - Perguntas 1 a 15
- `PERCENTUAL(P10:P20)` - Perguntas 10 a 20
- `PERCENTUAL(P5:P5)` - Apenas pergunta 5

### 3. Valores das Respostas

Cada pergunta deve ter valores entre 0 e 2:
- `0` = Não adquirido
- `1` = Parcial
- `2` = Adquirido

### 4. Exemplo Prático

```python
# Respostas do exemplo: [1, 1, 2, 2, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 0]
respostas = {
    1: 1, 2: 1, 3: 2, 4: 2, 5: 0, 6: 0, 7: 0, 8: 0,
    9: 1, 10: 1, 11: 1, 12: 1, 13: 2, 14: 2, 15: 0
}

# Cálculo:
# Soma = 1+1+2+2+0+0+0+0+1+1+1+1+2+2+0 = 14
# N = 15 perguntas
# MAX_VALOR = 15 × 2 = 30
# INDICADOR = (14 / 30) × 100 = 46.67%
```

## Validações Implementadas

### 1. Validação da Fórmula
- Deve seguir o padrão `PERCENTUAL(P{inicio}:P{fim})`
- `inicio` deve ser menor ou igual a `fim`
- Apenas números são aceitos nos IDs das perguntas

### 2. Validação dos Valores
- Cada resposta deve estar entre 0 e 2
- Valores inválidos são ignorados com log de erro
- Se nenhuma pergunta válida for encontrada, retorna "0.0"

### 3. Tratamento de Erros
- Fórmulas inválidas retornam `None`
- Ranges inválidos (inicio > fim) retornam `None`
- Erros de conversão são logados e ignorados
- Exceções gerais são capturadas e logadas

## Casos de Uso

### 1. Indicadores por Domínio
```python
# Comunicação Receptiva (P1:P15)
pergunta_comunicacao = Pergunta()
pergunta_comunicacao.tipo = TipoPerguntaEnum.PERCENTUAL
pergunta_comunicacao.formula = "PERCENTUAL(P1:P15)"

# Comunicação Expressiva (P16:P30)
pergunta_expressiva = Pergunta()
pergunta_expressiva.tipo = TipoPerguntaEnum.PERCENTUAL
pergunta_expressiva.formula = "PERCENTUAL(P16:P30)"
```

### 2. Indicadores por Subdomínio
```python
# Vocabulário (P1:P5)
pergunta_vocabulario = Pergunta()
pergunta_vocabulario.tipo = TipoPerguntaEnum.PERCENTUAL
pergunta_vocabulario.formula = "PERCENTUAL(P1:P5)"

# Gramática (P6:P10)
pergunta_gramatica = Pergunta()
pergunta_gramatica.tipo = TipoPerguntaEnum.PERCENTUAL
pergunta_gramatica.formula = "PERCENTUAL(P6:P10)"
```

## Migração do Banco de Dados

Para usar o novo tipo `PERCENTUAL`, será necessário:

1. **Atualizar o enum no banco:**
```sql
ALTER TYPE tipoperguntaenum ADD VALUE 'PERCENTUAL';
```

2. **Criar perguntas de percentual:**
```python
# Exemplo de criação via código
pergunta = Pergunta(
    texto="Indicador de Comunicação Receptiva",
    tipo=TipoPerguntaEnum.PERCENTUAL,
    formula="PERCENTUAL(P1:P15)",
    formulario_id=1,
    ordem=100
)
```

## Testes

Execute o arquivo de exemplo para testar a funcionalidade:

```bash
python exemplo_uso_percentual.py
```

Este arquivo contém exemplos práticos de:
- Cálculo básico de percentual
- Diferentes ranges de perguntas
- Tratamento de erros
- Validações

## Considerações de Segurança

- O método `calcular_percentual()` não usa `eval()` como o método original
- Todas as validações são feitas antes do cálculo
- Valores são validados dentro do range 0-2
- Tratamento robusto de erros evita crashes

## Próximos Passos

1. **Migração do banco:** Atualizar o enum no PostgreSQL
2. **Testes:** Criar testes unitários para o novo tipo
3. **Frontend:** Atualizar interface para suportar o tipo PERCENTUAL
4. **Documentação da API:** Atualizar documentação das rotas
5. **Relatórios:** Implementar visualizações para indicadores percentuais
