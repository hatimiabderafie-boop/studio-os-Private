"""Génère la migration de seed de la bibliothèque depuis reference/library_seed.json."""
import json, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
items = json.loads((root / "reference/library_seed.json").read_text(encoding="utf-8"))["items"]

def q(v):
    if v is None or v == "":
        return "null"
    return "'" + str(v).replace("'", "''") + "'"

rows = [
    f"  ({q(i['id'])}, {q(i['kind'])}, {q(i['title'])}, {q(i.get('status'))}, {q(i.get('body') or '')}, {q(i.get('link'))}, {n})"
    for n, i in enumerate(items, start=1)
]
sql = (
    "-- Seed de la bibliothèque (généré par scripts/gen_library_seed.py depuis reference/library_seed.json).\n"
    "-- Seule donnée pré-remplie autorisée (CLAUDE.md §2.7).\n"
    "insert into public.library (id, kind, titre, statut, body, lien, ordre) values\n"
    + ",\n".join(rows)
    + "\non conflict (id) do nothing;\n"
)
out = root / "supabase/migrations/20261210000002_library_seed.sql"
out.write_text(sql, encoding="utf-8")
print(f"{len(items)} éléments -> {out.relative_to(root)}")
