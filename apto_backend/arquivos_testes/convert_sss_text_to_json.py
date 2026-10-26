import re
import sys
import json
from pathlib import Path
from typing import List, Dict, Any, Tuple, Optional


NAO_ADQ_OPCOES = ["Não Adquirido", "Parcial", "Adquirido"]


def normalize_line(s: str) -> str:
    return s.strip().replace("\u00A0", " ")


def is_header_line(s: str) -> bool:
    s2 = s.lower()
    if not s2:
        return True
    # linhas para ignorar
    keywords = [
        "item", "mês/ano", "mes/ano", "total", "totais", "\"", "—", "- - -"
    ]
    return any(k in s2 for k in keywords)


def detect_category(line: str) -> bool:
    # Heurística: linhas sem número inicial e não 'NÍVEL' geralmente são categorias
    if re.match(r"^n[ií]vel\s*\d+", line, flags=re.IGNORECASE):
        return False
    if re.match(r"^\d+\s+", line):
        return False
    # Longas e com letras -> provavelmente título de seção
    words = line.split()
    return len(words) >= 1 and len(line) > 3


def parse_items(lines: List[str]) -> Dict[str, Any]:
    perguntas: List[Dict[str, Any]] = []
    ordem = 1
    current_category: Optional[str] = None
    current_level: Optional[str] = None
    # controle de grupos por categoria (apenas itens MULTIPLA)
    grupos: List[Dict[str, Any]] = []
    grupo_atual_nome: Optional[str] = None
    grupo_atual_inicio: Optional[int] = None

    # Campos iniciais opcionais
    perguntas.append({
        "texto": "Informante (pais/professor/auto)",
        "tipo": "TEXTO",
        "obrigatoria": False,
        "ordem": ordem,
        "sigla": f"P{ordem}",
        "formula": ""
    })
    ordem += 1
    perguntas.append({
        "texto": "Contexto (escola/lar/outros)",
        "tipo": "TEXTO",
        "obrigatoria": False,
        "ordem": ordem,
        "sigla": f"P{ordem}",
        "formula": ""
    })
    ordem += 1

    for raw in lines:
        line = normalize_line(raw)
        if not line:
            continue

        # Detectar nível
        m_level = re.match(r"^(N[ÍI]VEL)\s*(\d+)", line, flags=re.IGNORECASE)
        if m_level:
            current_level = m_level.group(2)
            continue

        # Ignorar headers
        if is_header_line(line):
            continue

        # Título de categoria
        if detect_category(line):
            # Finaliza grupo anterior, se houver
            if grupo_atual_nome and grupo_atual_inicio is not None:
                grupos.append({
                    "nome": grupo_atual_nome,
                    "inicio": grupo_atual_inicio,
                    "fim": ordem - 1,  # última pergunta adicionada
                })
            current_category = line
            grupo_atual_nome = current_category
            grupo_atual_inicio = None  # será definido no primeiro item da categoria
            continue

        # Itens: número + texto
        m_item = re.match(r"^(\d+)\s+(.+)$", line)
        if m_item:
            num = m_item.group(1)
            desc = m_item.group(2).strip()
            # montar texto completo com categoria/nivel (para clareza no formulário)
            prefix_parts: List[str] = []
            if current_category:
                prefix_parts.append(current_category)
            if current_level:
                prefix_parts.append(f"Nível {current_level}")
            prefix = " - ".join(prefix_parts)
            texto_full = f"{prefix} - {desc}" if prefix else desc

            perguntas.append({
                "texto": texto_full,
                "tipo": "MULTIPLA",
                "obrigatoria": True,
                "ordem": ordem,
                "sigla": f"P{ordem}",
                "opcoes": NAO_ADQ_OPCOES,
                "formula": ""
            })
            # definir início do grupo, se ainda não definido
            if grupo_atual_nome and grupo_atual_inicio is None:
                grupo_atual_inicio = ordem
            ordem += 1
            continue

        # Caso a linha seja algo que não se encaixa, ignore
        continue

    # Finaliza o último grupo, se ativo
    if grupo_atual_nome and grupo_atual_inicio is not None:
        grupos.append({
            "nome": grupo_atual_nome,
            "inicio": grupo_atual_inicio,
            "fim": ordem - 1,
        })

    # Adicionar perguntas de PERCENTUAL por grupo ao final, para não alterar a numeração dos itens
    def slugify(nome: str) -> str:
        # substitui separadores por underscore e remove caracteres não alfanuméricos/underscore
        s = nome.strip().upper()
        # normalização simples: trocar acentos comuns manualmente
        tr = str.maketrans({
            "Á": "A", "Â": "A", "Ã": "A", "À": "A", "Ä": "A",
            "É": "E", "Ê": "E", "È": "E", "Ë": "E",
            "Í": "I", "Î": "I", "Ì": "I", "Ï": "I",
            "Ó": "O", "Ô": "O", "Õ": "O", "Ò": "O", "Ö": "O",
            "Ú": "U", "Û": "U", "Ù": "U", "Ü": "U",
            "Ç": "C",
        })
        s = s.translate(tr)
        s = s.replace("/", "_").replace("-", "_").replace(" ", "_")
        s = re.sub(r"[^A-Z0-9_]", "", s)
        s = re.sub(r"_+", "_", s).strip("_")
        return s or "GRUPO"

    for grp in grupos:
        nome = grp["nome"]
        ini = grp["inicio"]
        fim = grp["fim"]
        if ini is None or fim is None or fim < ini:
            continue
        slug = slugify(nome)
        perguntas.append({
            "texto": f"Percentual - {nome}",
            "tipo": "PERCENTUAL",
            "obrigatoria": False,
            "ordem": ordem,
            "sigla": f"PERC_{slug}",
            "formula": f"PERCENTUAL(P{ini}:P{fim})"
        })
        ordem += 1

    return {
        "nome": "Social Skills Solutions",
        "descricao": "Checklist por áreas (SSS) convertido de texto para formulário",
        "categoria": "social",
        "perguntas": perguntas
    }


def main(argv: List[str]) -> int:
    if len(argv) < 2:
        print("Uso: python convert_sss_text_to_json.py <arquivo_txt_entrada> [saida_json]")
        return 2
    in_path = Path(argv[1])
    if not in_path.exists():
        print(f"Arquivo não encontrado: {in_path}")
        return 1

    out_path: Path
    if len(argv) > 2:
        out_path = Path(argv[2])
    else:
        # por padrão, salva em backend/formularios/protocolos/social_skills_solutions.json
        repo_root = Path(__file__).resolve().parents[1]
        out_path = repo_root / "backend" / "formularios" / "protocolos" / "social_skills_solutions.json"

    text = in_path.read_text(encoding="utf-8")
    lines = text.splitlines()
    data = parse_items(lines)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✔ JSON gerado: {out_path}")
    print(f"Perguntas: {len(data.get('perguntas', []))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
