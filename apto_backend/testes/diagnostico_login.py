"""
Diagnostico de performance do login.

Uso:
    python diagnostico_login.py
    python diagnostico_login.py --email admin@clinica.com
"""

from __future__ import annotations

import argparse
import json
import traceback

from sqlalchemy import text

from src.main import app, db


def section(title: str) -> None:
    print("\n" + "=" * 70)
    print(title)
    print("=" * 70)


def run() -> int:
    parser = argparse.ArgumentParser(description="Diagnostico de login")
    parser.add_argument(
        "--email",
        default="admin@clinica.com",
        help="Email para testar plano da query de login",
    )
    args = parser.parse_args()

    with app.app_context():
        section("1) HASH STATS")
        hash_stats = db.session.execute(
            text(
                """
                select
                    count(*) as total,
                    count(*) filter (where senha_hash like 'scrypt:%') as scrypt,
                    count(*) filter (where senha_hash like 'pbkdf2:%') as pbkdf2,
                    count(*) filter (
                        where senha_hash not like 'scrypt:%'
                          and senha_hash not like 'pbkdf2:%'
                    ) as outros
                from usuarios
                """
            )
        ).fetchone()
        print(json.dumps(dict(hash_stats._mapping), indent=2, ensure_ascii=True))

        section("2) EMAIL INDEXES (usuarios)")
        indexes = db.session.execute(
            text(
                """
                select
                    indexname,
                    indexdef
                from pg_indexes
                where schemaname = 'public'
                  and tablename = 'usuarios'
                order by indexname
                """
            )
        ).fetchall()
        for idx in indexes:
            row = dict(idx._mapping)
            if "email" in row["indexdef"]:
                print(f"- {row['indexname']}")
                print(f"  {row['indexdef']}")

        section("3) EXPLAIN ANALYZE (lookup por email)")
        plan = db.session.execute(
            text(
                """
                EXPLAIN (ANALYZE, BUFFERS)
                SELECT id, email
                FROM usuarios
                WHERE email = :email
                LIMIT 1
                """
            ),
            {"email": args.email},
        ).fetchall()
        for line in plan:
            print(line[0])

        section("4) USUARIO DE TESTE")
        user = db.session.execute(
            text(
                """
                select id, email, tipo_usuario::text as tipo_usuario, ativo, empresa_id, unidade_id
                from usuarios
                where email = :email
                limit 1
                """
            ),
            {"email": args.email},
        ).fetchone()

        if not user:
            print(f"Nenhum usuario encontrado para o email: {args.email}")
        else:
            print(json.dumps(dict(user._mapping), indent=2, ensure_ascii=True))

    return 0


def main() -> None:
    try:
        raise SystemExit(run())
    except Exception:
        section("ERRO")
        traceback.print_exc()
        raise SystemExit(1)


if __name__ == "__main__":
    main()
