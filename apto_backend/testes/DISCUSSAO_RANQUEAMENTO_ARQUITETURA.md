# Análise: Problemas no Sistema de Ranqueamento Atual

## 🔴 PROBLEMA 1: Experiência Genérica (sem especialidade)

### Situação Atual
```python
_score_experiencia(candidato, vaga):
    """Apenas compara anos TOTAIS"""
    if candidato.anos_experiencia (5) >= vaga.anos_experiencia (3):
        return 100.0  # ✅ "Compatível"
```

### Cenários Problemáticos

**Cenário A: Dev Python vs Vaga Java**
```
Candidato: João
├─ 5 anos de experiência EM PYTHON
├─ Score de experiência: 100% ✅ ERRADO!
│
Vaga: Desenvolvedor Java
├─ Precisa: 3 anos com Java
├─ João nem sabe Java
└─ Resultado: Match ruim apesar de score alto ❌
```

**Cenário B: Dev generalista**
```
Candidato: Maria
├─ 1 ano Python
├─ 1 ano Java
├─ 1 ano JavaScript
├─ Total: 3 anos (não concentrado)
│
Vaga: Desenvolvedor Python Senior
├─ Precisa: 4 anos PROFUNDOS em Python
├─ Score: 75% (3 < 4)
└─ Resultado: Rejeitada apesar de conhecer Python ⚠️
```

---

## 🔴 PROBLEMA 2: Localização Rígida

### Situação Atual
```python
_score_localizacao(candidato, vaga):
    """Match exato estado/cidade = 100%"""
    if cand_estado == vaga_estado and cand_cidade == vaga_cidade:
        return 100.0
    if cand_estado != vaga_estado:
        return 20.0  # Muito severo!
```

### Cenários Problemáticos

**Cenário A: Relutância à Mudança**
```
Candidato: Pedro
├─ Localização: São Paulo (SP)
├─ Score Localização: 20% ❌
│
Vaga: Rio de Janeiro (RJ)
│   ├─ Tipo: Presencial
│   ├─ Salário: R$ 10.000
│
Pedro Pensamento:
├─ "Posso me mudar por 10k/mês" ← Score não captura isso!
└─ Resultado: Candidato rejeitado injustamente
```

**Cenário B: Flexibilidade de Modalidade**
```
Candidato: Ana
├─ Localização: Belo Horizonte (MG)
├─ Modalidade: Prefere Home Office
│
Vaga: São Paulo (SP)
├─ Modalidade: 100% Remoto
├─ Score Localização: 20% ❌ ERRADO!
└─ Ana está DISPONÍVEL e preferência BATE!
```

**Cenário C: Híbrido = Flexível**
```
Candidato: Carlos
├─ Localização: São Paulo (SP)
│
Vaga: São Paulo (SP)
├─ Modalidade: Presencial 3x por semana
├─ Score Modalidade: 30% (hibrido ≠ presencial)
└─ Carlos pagaria: 2-3x na semana = OK, mas score baixo ❌
```

---

## 🔴 PROBLEMA 3: Salário sem Flexibilidade

### Situação Atual
```python
_score_salario(candidato, vaga):
    """Faixa rígida - fora = penaliza muito"""
    if minimo <= pretensao <= maximo:
        return 100.0
    if pretensao > maximo:
        # Penaliza exponencialmente
        return max(0.0, 100 - (excesso/tolerancia)*100)
```

### Cenários Problemáticos

**Cenário A: Candidato levemente acima da faixa**
```
Candidato: Roberto
├─ Pretensão: R$ 8.500
│
Vaga Senior
├─ Faixa: R$ 8.000 - R$ 8.200
├─ Score Salário: ~30% ❌
│
Roberto: "Posso negociar para 8.200"
└─ Resultado: Rejeitado, mas disposição/margem não capturada
```

**Cenário B: Candidato muito bom, salário premium**
```
Candidato: Sofia (excelente)
├─ Pretensão: R$ 12.000
├─ Nota geral: 95/100
├─ Experiência: 8 anos
│
Vaga
├─ Faixa: R$ 8.000 - R$ 10.000
├─ Score Salário: 0% ❌
└─ Score geral: 45% (baixo por salário)
    
Resultado: Candidata rejeitada apesar de ser ótima fit
```

---

## 🔴 PROBLEMA 4: Sem Dados de Preferência do Candidato

### Informações que FALTAM

```
Candidato modelo atual NÃO CAPTURA:
│
├─ Disposição a se MUDAR para outra cidade
│  └─ "Posso me mudar para SP? SIM/NÃO/DEPENDE"
│
├─ Disposição a VIAJAR
│  └─ "Aceito viagens frequentes? SIM/NÃO"
│
├─ Flexibilidade SALARIAL
│  └─ "Previsão de salário realista? Negocia?"
│
├─ Áreas de EXPERTISE (categorias)
│  └─ "Sou especialista em: Python(4 anos), Java(1 ano)"
│
├─ Tipo de CONTRATAÇÃO que prefere
│  └─ "CLT / PJ / Freelancer / Cooperado"
│
├─ DISPONIBILIDADE
│  └─ "Posso começar em: 15/04, 01/05, etc"
│
├─ MODALIDADE PREFERÊNCIAS
│  └─ "Prefiro: Home, Híbrido, Presencial (por ordem)"
│
└─ ASPIRAÇÕES CRESCIMENTO
   └─ "Quero crescer em: Leadership, Técnica, Gestão"
```

---

## 💡 SOLUÇÃO PROPOSTA: 3 Caminhos Possíveis

### CAMINHO 1: Adicionar Camadas de Categorização (RECOMENDADO - Meio termo)

**Ideia**: Criar **tabelas de relacionamento** para especialidades e preferências

#### Novos Modelos
```python
# Tabelas de domínio
class TecnologiaArea(db.Model):
    """Categorias: Python, Java, React, Node.js, etc"""
    nome = "Python"
    categoria = "Linguagem"  # Linguagem, Framework, Tool, Banco Dados

class EspecialidadeCandidato(db.Model):
    """Candidato + Tecnologia + Anos + Nível"""
    candidato_id = 1
    tecnologia_id = 5  # Python
    anos_experiencia = 5
    nivel = "SENIOR"  # JUNIOR, PLENO, SENIOR, EXPERT
    data_ultimo_uso = 2026-01-15

class RequisitoVaga(db.Model):
    """Vaga + Tecnologia + Anos + Nível esperado"""
    vaga_id = 1
    tecnologia_id = 5  # Python
    anos_experiencia = 4
    nivel_minimo = "PLENO"
    obrigatoria = True  # Must-have vs Nice-to-have

class PreferenciaCandidato(db.Model):
    """Preferências do candidato"""
    candidato_id = 1
    modalidade_preferida = ["HOME_OFFICE", "HIBRIDO", "PRESENCIAL"]
    pode_se_mudar = True
    aceita_viagens = True
    tipos_contratacao = ["CLT", "PJ"]
    salario_negociavel = True
    data_disponibilidade = 2026-04-15
```

#### Novo Score
```python
def calcular_score_especializado(candidato, vaga):
    """
    Score por ESPECIALIDADE, não anos genéricos
    """
    criterios = {
        # Core Skills (obrigatórias)
        "habilidades_obrigatorias": {
            "peso": 40,
            "score": _score_requisitos_obrigatorios(candidato, vaga)
        },
        # Nice-to-have Skills
        "habilidades_bonus": {
            "peso": 15,
            "score": _score_requisitos_bonus(candidato, vaga)
        },
        # Localização + Modalidade + Flexibilidade
        "localizacao_modal": {
            "peso": 20,
            "score": _score_localizacao_flex(candidato, vaga)
        },
        # Salário
        "salario": {
            "peso": 15,
            "score": _score_salario_flex(candidato, vaga)
        },
        # Avaliações
        "avaliacoes": {
            "peso": 10,
            "score": _score_avaliacoes(candidato)
        }
    }
    
    return calcular_media_ponderada(criterios)

def _score_requisitos_obrigatorios(candidato, vaga):
    """
    Retorna score baseado em match REAL de especialidades
    
    Requisito: Python 4 anos, PLENO
    Candidato tem: Python 5 anos, SENIOR
    → Score: 100% ✅
    
    Candidato tem: Python 2 anos, JUNIOR
    → Score: 40% ⚠️ (tem experiência mas abaixo)
    
    Candidato NÃO tem: Python
    → Score: 0% ❌
    """
    pass

def _score_localizacao_flex(candidato, vaga):
    """
    Leva em conta PREFERÊNCIAS do candidato
    
    Candidato está SP, pode_se_mudar=true
    Vaga é RJ, salário bom
    → Score: 80% (flexível)
    
    Candidato está MG, pode_se_mudar=false
    Vaga é SP
    → Score: 20% (rígido)
    
    Candidato está BH, vaga remota
    → Score: 100% (não importa localização)
    """
    pass
```

---

### CAMINHO 2: Profile-Based Matching (ROBUSTO - Mais trabalho)

**Ideia**: Criar "Perfis de Candidato" e "Perfis de Vaga" categorizados

```
Perfil de Candidato = CATEGORIZAÇÃO COMPLETA

┌─────────────────────────────────────┐
│ Perfil: "Dev Python Backend"        │
├─────────────────────────────────────┤
│ Categoria Principal: Desenvolvimento │
│ Sub-categoria: Backend              │
│ Stack Primário: Python              │
│ Sub-stack: Django/FastAPI           │
│ Nivel: Senior                       │
│ Anos: 5                             │
│                                     │
│ Especialidades Secundárias:         │
│ ├─ AWS: Médio (2 anos)              │
│ ├─ Docker: Alto (3 anos)            │
│ └─ PostgreSQL: Alto (4 anos)        │
│                                     │
│ Localização:                        │
│ ├─ Atual: São Paulo                 │
│ ├─ Pode Se Mudar: Sim               │
│ ├─ Topografia Interesse: SP, MG, MS │
│                                     │
│ Modalidade:                         │
│ ├─ Preferência: Home Office 70%     │
│ ├─ Híbrido OK: 20%                  │
│ ├─ Presencial Aceita: 10%           │
│                                     │
│ Salário:                            │
│ ├─ Expectativa: R$ 12.000           │
│ ├─ Mínimo Negociável: R$ 10.500     │
│ ├─ Máximo Esperado: R$ 15.000       │
│                                     │
│ Contratação:                        │
│ ├─ CLT: Preferido                   │
│ ├─ PJ: Aceita                       │
│ └─ Freelancer: Não                  │
│                                     │
│ Pontos Extras:                      │
│ ├─ Avaliação Geral: 4.7/5           │
│ ├─ Fit Cultural: 85%                │
│ └─ Recomendação: Sim                │
└─────────────────────────────────────┘

Perfil de Vaga = CATEGORIZAÇÃO PARALELA

┌─────────────────────────────────────┐
│ Perfil: "Dev Python Backend Senior" │
├─────────────────────────────────────┤
│ Categoria Principal: Desenvolvimento │
│ Sub-categoria: Backend              │
│ Stack Primário: Python              │
│ Sub-stack: Django/FastAPI           │
│ Nivel Minimo: Mid (aceitaria Senior) │
│ Anos: 4                             │
│                                     │
│ Skills Obrigatórias:                │
│ ├─ Python: 4-5 anos, PLENO+         │
│ ├─ Django/FastAPI: 2+ anos          │
│ └─ Git: Básico                      │
│                                     │
│ Skills Desejáveis:                  │
│ ├─ AWS: 1+ anos                     │
│ ├─ Docker: 1+ anos                  │
│ └─ PostgreSQL: 1+ anos              │
│                                     │
│ Localização:                        │
│ ├─ Base: São Paulo                  │
│ ├─ Híbrido: 2-3x semana presencial  │
│                                     │
│ Modalidade:                         │
│ ├─ Home 70% + Presencial 30%        │
│                                     │
│ Salário:                            │
│ ├─ Faixa: R$ 10.000 - R$ 13.000     │
│ ├─ Flexibilidade: ±10% por sênior   │
│                                     │
│ Tipo Contratação:                   │
│ ├─ CLT: Primário                    │
│ ├─ PJ: Secundário                   │
│                                     │
│ Disponibilidade Vaga:               │
│ ├─ Início: Imediato                 │
│ ├─ Flexível: até 60 dias            │
│                                     │
│ Pontos Extras:                      │
│ ├─ Mentoria: Sim (Senior vai ensinar)│
│ ├─ Crescimento: Rápido              │
│ └─ Expectativa: Muito Alta          │
└─────────────────────────────────────┘
```

**Vantagem**: Matching muito mais preciso (tipo Linkedin)

---

### CAMINHO 3: Híbrido - Score com Flags de Incerteza

**Ideia**: Manter score atual MAS adicionar sinalizadores

```python
def calcular_score_com_flags(candidato, vaga):
    """
    Retorna score + lista de ADVERTÊNCIAS
    """
    return {
        "score_final": 78,
        "categoria_match": "BOM",  # EXCELENTE, BOM, ACEITÁVEL, RUIM
        
        # Detalhes
        "scores_detalhados": {
            "experiencia": 85,
            "localizacao": 60,
            "salario": 90,
            "modalidade": 100,
            "avaliacoes": 85
        },
        
        # 🚩 FLAGS DE ATENÇÃO
        "flags": [
            {
                "tipo": "FORA_ESPECIALIDADE",
                "severidade": "MEDIA",
                "mensagem": "Candidato tem 5 anos Python, mas vaga precisa Java 4 anos",
                "recomendacao": "Verificar disposição a aprender Java"
            },
            {
                "tipo": "LOCALIZAÇÃO_RÍGIDA",
                "severidade": "BAIXA",
                "mensagem": "Candidato em MG, vaga em SP. Score localização baixo (20%), mas pode_se_mudar=true",
                "recomendacao": "Entrar em contato para confirmar disposição"
            },
            {
                "tipo": "SALARIO_NEGOCIAVEL",
                "severidade": "BAIXA",
                "mensagem": "Candidato pedindo R$ 9.000, vaga oferta até R$ 8.500",
                "recomendacao": "Margem de negociação: R$ 500 de diferença"
            }
        ],
        
        # Sugestões de ação
        "recomendacoes": [
            "Agendar conversa exploratória - candidato promissor com ressalvas",
            "Informar sobre possibilidade de treinamento em Java",
            "Confirmar disponibilidade e data de início"
        ]
    }
```

**Vantagem**: Transparência total. Gestor vê por quê o score é o que é.

---

## 📊 Comparação dos 3 Caminhos

| Aspecto | Caminho 1 | Caminho 2 | Caminho 3 |
|---------|-----------|-----------|-----------|
| **Complexidade** | Média | Alta | Baixa |
| **Precisão** | 85% | 95% | 75% |
| **Tempo Implementação** | 1-2 semanas | 3-4 semanas | 2-3 dias |
| **Dados Necessários** | Especialidades | Perfis Completos | Preferências |
| **Flexibilidade** | Média | Alta | Alta |
| **Curva Aprendizado** | Normal | Íngreme | Suave |
| **Manutenção** | Média | Alta | Baixa |
| **Transparência** | Boa | Excelente | Excelente |

---

## ✅ Recomendação

**Eu sugiro CAMINHO 1 + CAMINHO 3 (Blend)**:

1. **Criar especialidades** (Caminho 1)
   - Tabelas: `Tecnologia`, `EspecialidadeCandidato`, `RequisitoVaga`
   - Score baseado em skills reais, não anos genéricos

2. **Adicionar flags informativos** (Caminho 3)
   - Se Python ≠ Java = flag
   - Se localização rígida mas pode_se_mudar = flag
   - Se salário negociável = flag

3. **Resultado**:
   - ✅ Matching preciso por especialidade
   - ✅ Transparência total ao gestor
   - ✅ Implementação moderada
   - ✅ Sem overthinking (não vira Linkedin)

---

## 🎯 Próximo Passo

**Antes de codificar, precisa responder:**

1. **Você quer rastrear ESPECIALIDADES** por candidato?
   - Sim: "Tenho 5 anos Python, 2 anos Java"
   - Não: Mantém apenas anos genéricos

2. **Que dados de PREFERÊNCIA** o candidato deve informar?
   - Localização flexível?
   - Modalidade preferred?
   - Tipos de contratação?
   - Disposição a se mudar/viajar?

3. **Gestor vai "FILTRAR" ou "ORDENA"**?
   - Score ≥ 75 mostra candidatos?
   - Ou mostra todos ordenado por score + flags?

4. **Quantas especialidades** pode ter um candidato?
   - Máximo 5? 10? Ilimitado?

5. **Sincronizar Skills** com Currículo?
   - Candidato preenche manual na plataforma?
   - Ou extrai de CV com IA?

O que você acha? Qual direção faz mais sentido pro seu caso?

