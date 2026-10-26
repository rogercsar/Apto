import json
import sys
import os
from pathlib import Path
from typing import List, Dict, Any

from openpyxl import Workbook
from openpyxl.styles import Font, Alignment
from openpyxl.utils import get_column_letter


HEADER = ["Ordem", "Texto", "Sigla", "Tipo", "Obrigatoria", "Formula", "Opcoes"]


def json_to_rows(data: Dict[str, Any]) -> List[List[Any]]:
    rows: List[List[Any]] = []
    for p in data.get("perguntas", []):
        opcoes = ",".join(p.get("opcoes", [])) if p.get("opcoes") else ""
        rows.append([
            p.get("ordem", ""),
            p.get("texto", ""),
            p.get("sigla", ""),
            p.get("tipo", ""),
            bool(p.get("obrigatoria", False)),
            p.get("formula", ""),
            opcoes,
        ])
    return rows


def write_xlsx(rows: List[List[Any]], out_path: Path, sheet_name: str = "Formulario") -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_name

    # Header
    ws.append(HEADER)
    for cell in ws[1]:
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal="center")

    # Rows
    for r in rows:
        ws.append(r)

    # Adjust column widths
    for col_idx, header in enumerate(HEADER, start=1):
        max_len = len(str(header))
        for row in ws.iter_rows(min_row=2, min_col=col_idx, max_col=col_idx):
            v = row[0].value
            if v is None:
                continue
            max_len = max(max_len, len(str(v)))
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max_len + 4, 80)

    # Freeze header
    ws.freeze_panes = "A2"

    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(str(out_path))


def convert_file(json_file: Path, out_dir: Path) -> Path:
    with json_file.open(encoding="utf-8") as f:
        data = json.load(f)
    rows = json_to_rows(data)
    # Build filename from json base name
    out_file = out_dir / (json_file.stem + ".xlsx")
    raw_name = data.get("nome") or json_file.stem
    # Sanitize sheet name: remove invalid characters: : \ / ? * [ ]
    sanitized = "".join(ch if ch not in ":\\/?*[]" else " " for ch in raw_name)
    sheet_name = sanitized.strip()[:31] or json_file.stem[:31]  # Excel sheet name limit
    write_xlsx(rows, out_file, sheet_name=sheet_name)
    return out_file


def find_jsons(input_path: Path) -> List[Path]:
    if input_path.is_file():
        return [input_path]
    jsons = list(input_path.glob("*.json"))
    return jsons


def main(argv: List[str]) -> int:
    # Defaults
    repo_root = Path(__file__).resolve().parents[1]
    default_in_dir = repo_root / "backend" / "formularios" / "protocolos"
    default_out_dir = repo_root / "backend" / "formularios" / "xlsx"

    in_arg = argv[1] if len(argv) > 1 else str(default_in_dir)
    out_arg = argv[2] if len(argv) > 2 else str(default_out_dir)

    in_path = Path(in_arg)
    out_dir = Path(out_arg)

    if not in_path.exists():
        print(f"Entrada não encontrada: {in_path}")
        return 1

    json_files = find_jsons(in_path)
    if not json_files:
        print(f"Nenhum JSON encontrado em: {in_path}")
        return 0

    out_dir.mkdir(parents=True, exist_ok=True)

    produced: List[Path] = []
    for jf in json_files:
        try:
            out_file = convert_file(jf, out_dir)
            produced.append(out_file)
            print(f"✔ Gerado: {out_file}")
        except Exception as e:
            print(f"✖ Erro convertendo {jf}: {e}")

    print(f"Total gerado: {len(produced)} arquivo(s) .xlsx em {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
