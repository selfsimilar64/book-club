"""Builds db/seed.sql from data/books.json. Run: python db/make_seed.py"""
import json, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
books = json.load(open(os.path.join(root, "data", "books.json"), encoding="utf-8"))

def q(v):
    if v is None: return "NULL"
    if isinstance(v, (int, float)): return str(v)
    return "'" + str(v).replace("'", "''") + "'"

rows = []
for b in books:
    rows.append("INSERT OR REPLACE INTO books (n,title,author,year,picker,genres,people,blurb,pages,edge,status,cover,updated) VALUES (" + ",".join([
        q(b["n"]), q(b["title"]), q(b.get("author", "")), q(b.get("year")), q(b.get("picker", "")),
        q(json.dumps(b.get("genres", []), ensure_ascii=False)), q(json.dumps(b.get("people", []), ensure_ascii=False)),
        q(b.get("blurb", "")), q(b.get("pages")), q(b.get("edge")), q(b.get("status", "read")),
        q(f"covers/{b['n']}.jpg"), "0"]) + ");")

rotation = {"order": [{"name": "Matt"}, {"name": "Turab"}, {"name": "Walter"}, {"name": "Kate", "joined": 23}], "passes": []}
rows.append("INSERT OR REPLACE INTO kv (k,v) VALUES ('rotation'," + q(json.dumps(rotation)) + ");")
open(os.path.join(root, "db", "seed.sql"), "w", encoding="utf-8").write("\n".join(rows) + "\n")
print(f"wrote {len(books)} books")
