from . import db
from .pergunta import Pergunta
import re

class ChecklistResposta(db.Model):
    __tablename__ = "checklist_respostas"

    id = db.Column(db.Integer, primary_key=True)
    checklist_id = db.Column(db.Integer, db.ForeignKey('checklists_diarios.id'), nullable=False)
    pergunta_id = db.Column(db.Integer, db.ForeignKey('perguntas.id'), nullable=False)
    resposta = db.Column(db.Text, nullable=True)
    resposta_calculada = db.Column(db.Text, nullable=True)  # Para armazenar o resultado da fórmula

    checklist = db.relationship('ChecklistDiario', back_populates='respostas')
    pergunta = db.relationship('Pergunta', backref='checklist_respostas')

    def to_dict(self):
        return {
            'id': self.id,
            'checklist_id': self.checklist_id,
            'pergunta_id': self.pergunta_id,
            'resposta': self.resposta,
            'resposta_calculada': self.resposta_calculada,
            'pergunta': self.pergunta.to_dict() if self.pergunta else None,
            'sigla': self.pergunta.sigla if self.pergunta else None,
            'eh_formula': self.pergunta.tipo.value == 'FORMULA' if self.pergunta else False,
            'eh_percentual': self.pergunta.tipo.value == 'PERCENTUAL' if self.pergunta else False
        }
    
    def calcular_percentual(self, respostas_dict):
        """
        Calcula o percentual baseado na fórmula PERCENTUAL(SIGLA1:SIGLA_FIM)
        Ajuste dinâmico do denominador conforme padrão de opções:
        - ABA: cada pergunta vale 0..2 (máximo 2)
        - GMFM: cada pergunta vale 0..3 (máximo 3)
        Denominador = soma dos máximos individuais das perguntas do range.
        Resposta inexistente ou inválida conta como 0.
        """
        if not self.pergunta or self.pergunta.tipo.value != 'PERCENTUAL' or not self.pergunta.formula:
            return None
        try:
            formula = self.pergunta.formula.strip()
            # Espera formato: PERCENTUAL(SIGLA_INICIO:SIGLA_FIM)
            match = re.match(r'PERCENTUAL\(([^:]+):([^\)]+)\)', formula)
            if not match:
                print(f"Fórmula de percentual inválida: {formula}")
                return None
            sigla_inicio = match.group(1).strip()  # Remove espaços em branco
            sigla_fim = match.group(2).strip()  # Remove espaços em branco
            print(f"[PERCENTUAL DEBUG] Fórmula: {formula}")
            print(f"[PERCENTUAL DEBUG] Sigla início: '{sigla_inicio}'")
            print(f"[PERCENTUAL DEBUG] Sigla fim: '{sigla_fim}'")
            # Buscar perguntas do mesmo formulário ordenadas por ordem
            perguntas_formulario = []
            if self.pergunta and self.pergunta.formulario_id:
                from src.models.pergunta import Pergunta
                perguntas_formulario = Pergunta.query.filter_by(formulario_id=self.pergunta.formulario_id).order_by(Pergunta.ordem).all()
            # Montar lista de siglas (remover espaços em branco)
            siglas = [p.sigla.strip() if p.sigla else '' for p in perguntas_formulario]
            print(f"[PERCENTUAL DEBUG] Total de perguntas no formulário: {len(siglas)}")
            print(f"[PERCENTUAL DEBUG] Siglas carregadas: {siglas[:10]}...")  # Primeiras 10
            try:
                idx_inicio = siglas.index(sigla_inicio)
                idx_fim = siglas.index(sigla_fim)
                print(f"[PERCENTUAL DEBUG] Índices encontrados: início={idx_inicio}, fim={idx_fim}")
            except ValueError as e:
                print(f"[PERCENTUAL ERROR] Sigla não encontrada!")
                print(f"[PERCENTUAL ERROR] Procurando: '{sigla_inicio}' ou '{sigla_fim}'")
                print(f"[PERCENTUAL ERROR] Siglas disponíveis: {siglas}")
                print(f"[PERCENTUAL ERROR] Erro: {str(e)}")
                return None
            if idx_inicio > idx_fim:
                print(f"Range inválido: {sigla_inicio} > {sigla_fim}")
                return None
            
            # Função auxiliar para descobrir máximo por pergunta
            import json, unicodedata
            def normalizar(txt):
                if not isinstance(txt, str):
                    return ''
                t = txt.strip().lower()
                t = ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn')
                return t
            PADRAO_ABA = [normalizar(s) for s in ['Não Adquirido','Parcial','Adquirido']]
            PADRAO_GMFM = [normalizar(s) for s in ['Não Inicia','Inicia','Completa Parcialmente','Completa']]

            def max_por_pergunta(pergunta):
                opcoes_norm = []
                if getattr(pergunta, 'opcoes', None):
                    try:
                        lista = json.loads(pergunta.opcoes) if isinstance(pergunta.opcoes, str) else pergunta.opcoes
                        if isinstance(lista, list):
                            opcoes_norm = [normalizar(x) for x in lista if isinstance(x, str)]
                    except Exception:
                        opcoes_norm = []
                if opcoes_norm == PADRAO_GMFM:
                    return 3
                if opcoes_norm == PADRAO_ABA:
                    return 2
                # Heurística: se 4 opções tentar tratar como escala 0..3, se 3 como 0..2
                if len(opcoes_norm) == 4:
                    return 3
                if len(opcoes_norm) == 3:
                    return 2
                return 2  # fallback conservador

            soma_respostas = 0
            soma_maximos = 0
            for pergunta_base in perguntas_formulario[idx_inicio:idx_fim+1]:
                sigla = pergunta_base.sigla
                resposta_texto = respostas_dict.get(sigla, None)
                valor_numerico = self._converter_resposta_para_valor(resposta_texto)
                if valor_numerico is None:
                    valor_numerico = 0
                max_val = max_por_pergunta(pergunta_base)
                soma_respostas += valor_numerico
                soma_maximos += max_val
                print(f"[DEBUG] Pergunta sigla {sigla}: '{resposta_texto}' -> {valor_numerico} (max {max_val})")
            percentual = (soma_respostas / soma_maximos) * 100 if soma_maximos > 0 else 0.0
            print(f"[DEBUG] Cálculo: {soma_respostas}/{soma_maximos} * 100 = {percentual:.2f}%")
            print(f"[DEBUG] === FIM CÁLCULO PERCENTUAL PARA PERGUNTA {self.pergunta_id} ===\n")
            return f"{percentual:.2f}"
        except Exception as e:
            print(f"Erro ao calcular percentual: {e}")
            return None
    
    def _converter_resposta_para_valor(self, resposta_texto):
        """
        Converte resposta textual ou numérica para valor numérico.
        Padrão ABA: Não Adquirido(0), Parcial(1), Adquirido(2)
        Padrão GMFM: Não Inicia(0), Inicia(1), Completa Parcialmente(2), Completa(3)
        Aceita também números diretos dentro dos ranges (0..2 ou 0..3).
        Remove acentos e ignora diferenças de maiúsculas.
        """
        if resposta_texto is None:
            return None

        # Se já for número, retorna direto
        if isinstance(resposta_texto, (int, float)):
            try:
                valor = int(resposta_texto)
                if valor in (0, 1, 2, 3):
                    return valor
            except Exception:
                pass

        # Se for string numérica
        if isinstance(resposta_texto, str) and resposta_texto.isdigit():
            valor = int(resposta_texto)
            if valor in (0, 1, 2, 3):
                return valor

        # Se for string textual
        import unicodedata
        resposta_limpa = str(resposta_texto).strip().lower()
        # Remover acentos
        resposta_limpa = ''.join(
            c for c in unicodedata.normalize('NFD', resposta_limpa)
            if unicodedata.category(c) != 'Mn'
        )
        # Aceitar masculino e feminino
        mapeamento = {
            # ABA
            'nao adquirido': 0,
            'nao adquirida': 0,
            'parcial': 1,
            'adquirido': 2,
            'adquirida': 2,
            # GMFM
            'nao inicia': 0,
            'inicia': 1,
            'completa parcialmente': 2,
            'completa parcial': 2,  # tolerância pequena
            'completa': 3
        }
        return mapeamento.get(resposta_limpa)

    def calcular_formula(self, respostas_dict):
        """
        Calcula a fórmula da pergunta usando as respostas fornecidas
        respostas_dict: dict com {pergunta_id: resposta} ou {sigla: resposta}
        """
        print(f"=== CALCULAR FORMULA (AVANÇADA) ===")
        print(f"Pergunta ID: {self.pergunta_id}")
        print(f"Tipo: {self.pergunta.tipo.value if self.pergunta else 'None'}")
        print(f"Fórmula original: {self.pergunta.formula if self.pergunta else 'None'}")

        # Verificar se a pergunta está carregada
        if not self.pergunta:
            print("❌ Pergunta não carregada! Tentando carregar...")
            from src.models.pergunta import Pergunta
            self.pergunta = Pergunta.query.get(self.pergunta_id)
            print(f"Pergunta carregada: {self.pergunta}")

        if not self.pergunta or not self.pergunta.formula:
            print("❌ Pergunta ou fórmula não encontrada")
            return None

        # Montar dicionário auxiliar de respostas por sigla se necessário
        respostas_por_sigla = None
        if self.pergunta.formulario_id and respostas_dict:
            # Verifica se as chaves são IDs (tudo dígito)
            if all(str(k).isdigit() for k in respostas_dict.keys()):
                from src.models.pergunta import Pergunta
                perguntas_formulario = Pergunta.query.filter_by(formulario_id=self.pergunta.formulario_id).all()
                respostas_por_sigla = {}
                for p in perguntas_formulario:
                    valor = respostas_dict.get(str(p.id), "")
                    if p.sigla:
                        # Remover espaços em branco das siglas
                        respostas_por_sigla[p.sigla.strip()] = valor
        if respostas_por_sigla is None:
            respostas_por_sigla = respostas_dict

        # Se for tipo PERCENTUAL, usar método específico
        if self.pergunta.tipo.value == 'PERCENTUAL':
            resultado = self.calcular_percentual(respostas_por_sigla)
            return resultado

        # Apenas processar se for FORMULA
        if self.pergunta.tipo.value != 'FORMULA':
            return None

        import re
        siglas_ordenadas = []
        perguntas_formulario = []
        if self.pergunta.formulario_id:
            try:
                from src.models.pergunta import Pergunta
                perguntas_formulario = Pergunta.query.filter_by(formulario_id=self.pergunta.formulario_id).order_by(Pergunta.ordem).all()
                # Remover espaços em branco das siglas
                siglas_ordenadas = [p.sigla.strip() if p.sigla else '' for p in perguntas_formulario if p.sigla]
            except Exception as e:
                # Sem contexto de app: fallback - usar chaves de respostas_por_sigla se padrão Pn
                print(f"[WARN] Não foi possível consultar perguntas do formulário: {e}. Usando fallback.")
                siglas_detectadas = sorted([k for k in respostas_por_sigla.keys() if re.match(r'^P\d+$', k)], key=lambda x: int(x[1:]))
                siglas_ordenadas = siglas_detectadas

        # Pré-calcular máximo possível por sigla (ABA =2, GMFM =3)
        import json, unicodedata
        def _normalizar(txt):
            if not isinstance(txt, str):
                return ''
            t = txt.strip().lower()
            t = ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn')
            return t
        PADRO_ABA = [_normalizar(s) for s in ['Não Adquirido','Parcial','Adquirido']]
        PADRO_GMFM = [_normalizar(s) for s in ['Não Inicia','Inicia','Completa Parcialmente','Completa']]

        max_por_sigla = {}
        for pergunta_base in perguntas_formulario:
            if not getattr(pergunta_base, 'sigla', None):
                continue
            opcoes_norm = []
            raw_opcoes = getattr(pergunta_base, 'opcoes', None)
            if raw_opcoes:
                try:
                    lista = json.loads(raw_opcoes) if isinstance(raw_opcoes, str) else raw_opcoes
                    if isinstance(lista, list):
                        opcoes_norm = [_normalizar(x) for x in lista if isinstance(x, str)]
                except Exception:
                    opcoes_norm = []
            if opcoes_norm == PADRO_GMFM:
                max_por_sigla[pergunta_base.sigla] = 3
            elif opcoes_norm == PADRO_ABA:
                max_por_sigla[pergunta_base.sigla] = 2
            else:
                # Heurísticas básicas
                if len(opcoes_norm) == 4:
                    max_por_sigla[pergunta_base.sigla] = 3
                elif len(opcoes_norm) == 3:
                    max_por_sigla[pergunta_base.sigla] = 2
                else:
                    max_por_sigla[pergunta_base.sigla] = 2

        # Construir mapa sigla -> valor numérico
        def valor_da_sigla(sigla):
            if not sigla:
                return 0.0
            bruto = respostas_por_sigla.get(sigla, '')
            # Tentar número direto
            try:
                if isinstance(bruto, (int, float)):
                    return float(bruto)
                if isinstance(bruto, str):
                    return float(bruto.replace(',', '.'))
            except Exception:
                pass
            # Tentar converter usando mapeamento (ABA etc.)
            v = self._converter_resposta_para_valor(bruto)
            if v is not None:
                return float(v)
            return 0.0

        formula_original = self.pergunta.formula.strip()
        working = formula_original

        import math, re

        # Funções suportadas: SOMA, MEDIA, MULTIPLICAR, DIV, SUBTRAIR, PERCENTUAL
        FUNCOES = {"SOMA", "MEDIA", "MULTIPLICAR", "DIV", "SUBTRAIR", "PERCENTUAL"}

        def extrair_valores_argumento(arg_str):
            arg_str = arg_str.strip()
            valores = []
            if ':' in arg_str:  # Range P1:P17
                inicio, fim = [s.strip() for s in arg_str.split(':', 1)]
                if inicio in siglas_ordenadas and fim in siglas_ordenadas:
                    i1 = siglas_ordenadas.index(inicio)
                    i2 = siglas_ordenadas.index(fim)
                    if i1 <= i2:
                        for s in siglas_ordenadas[i1:i2+1]:
                            valores.append(valor_da_sigla(s))
            else:
                partes = [p.strip() for p in re.split(r'[;,]', arg_str) if p.strip()]
                for part in partes:
                    # Pode ser sigla ou número literal
                    if part in siglas_ordenadas:
                        valores.append(valor_da_sigla(part))
                    else:
                        try:
                            valores.append(float(part.replace(',', '.')))
                        except Exception:
                            valores.append(0.0)
            return valores

        def calcular_funcao(nome, args_str):
            vals = extrair_valores_argumento(args_str)
            if not vals:
                return 0.0
            if nome == 'SOMA':
                return sum(vals)
            if nome == 'MEDIA':
                # média ignorando valores None já transformados em 0; considerar zeros
                return sum(vals)/len(vals) if vals else 0.0
            if nome == 'MULTIPLICAR':
                prod = 1.0
                for v in vals:
                    prod *= v
                return prod
            if nome == 'DIV':
                if len(vals) < 2:
                    return 0.0
                denom = vals[1] if vals[1] != 0 else 0
                return (vals[0]/denom) if denom != 0 else 0.0
            if nome == 'SUBTRAIR':
                if len(vals) < 2:
                    return 0.0
                return vals[0] - vals[1]
            if nome == 'PERCENTUAL':
                # Recalcular usando siglas reais para obter denominador dinâmico
                siglas_alvo = []
                raw = args_str.strip()
                if ':' in raw:
                    inicio, fim = [s.strip() for s in raw.split(':', 1)]
                    if inicio in siglas_ordenadas and fim in siglas_ordenadas:
                        i1 = siglas_ordenadas.index(inicio)
                        i2 = siglas_ordenadas.index(fim)
                        if i1 <= i2:
                            siglas_alvo = siglas_ordenadas[i1:i2+1]
                else:
                    partes = [p.strip() for p in re.split(r'[;,]', raw) if p.strip()]
                    for part in partes:
                        if part in siglas_ordenadas:
                            siglas_alvo.append(part)
                if not siglas_alvo:
                    return 0.0
                soma = 0.0
                max_total = 0.0
                for s in siglas_alvo:
                    soma += valor_da_sigla(s)
                    max_total += max_por_sigla.get(s, 2)
                return (soma / max_total) * 100 if max_total > 0 else 0.0
            return 0.0

        # Substituir chamadas de funções por seus valores
        def substituir_funcoes(expr):
            pattern = re.compile(r'(SOMA|MEDIA|MULTIPLICAR|DIV|SUBTRAIR|PERCENTUAL)\(([^()]+)\)')
            # Repetir até não haver mais funções
            safety_counter = 0
            while True:
                safety_counter += 1
                if safety_counter > 50:
                    print("Limite de substituições excedido, possível loop")
                    break
                m = pattern.search(expr)
                if not m:
                    break
                nome = m.group(1)
                args_str = m.group(2)
                valor = calcular_funcao(nome, args_str)
                expr = expr[:m.start()] + str(valor) + expr[m.end():]
            return expr

        working = substituir_funcoes(working)
        print(f"Expressão após funções: {working}")

        # Permitir substituição direta de siglas remanescentes (caso estejam em expressão aritmética)
        for sig in siglas_ordenadas:
            if sig in working:
                working = re.sub(rf'\b{sig}\b', str(valor_da_sigla(sig)), working)

        print(f"Expressão final para avaliação: {working}")

        # Validar caracteres permitidos (números, operadores, ponto, espaços, parênteses)
        if not re.fullmatch(r'[0-9+\-*/().\s]+', working):
            print("❌ Expressão contém caracteres inválidos")
            return None
        try:
            resultado = eval(working, {"__builtins__": {}})
            # Formatação: se for número inteiro exibir sem decimal, senão 2 casas
            if isinstance(resultado, (int, float)):
                if abs(resultado - int(resultado)) < 1e-9:
                    return str(int(resultado))
                return f"{resultado:.2f}"
            return str(resultado)
        except Exception as e:
            print(f"Erro ao avaliar expressão: {e}")
            return None