"""Builds the food list the app ships with (offline search for the food log).

Run from mobile/:   python scripts/build_foods.py

Reads
  ../.cache/ciqual/xml/            Ciqual food composition table, ANSES (Licence Ouverte), downloaded if missing
  content/dishes.json              home dishes as recipes of Ciqual ingredients (msemen, tagine...)
  content/portions.json            portions and other names for common Ciqual foods
Writes
  src/data/generated/foods.json    {"foods": [[id, en, fr, kcal, protein, carbs, fat, fibre], ...],
                                    "extra": {id: {"aka": str, "portions": [[en, fr, g], ...]}}}
                                    per 100 g; ids "d:<dish>" and "c:<Ciqual code>"
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ciqual  # noqa: E402

MOBILE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(MOBILE, "content")
OUT = os.path.join(MOBILE, "src", "data", "generated", "foods.json")
KEYS = ["kcal", "p", "c", "f", "fib"]
# Baby foods and withdrawn entries only clutter the search.
SKIP = re.compile(r"b[ée]b[ée]|infantile|nourrisson|ARCHIVE|lait de suite|lait 1er [aâ]ge", re.I)


def per100(food):
    """kcal, protein, carbs, fat, fibre per 100 g. Missing values count as 0; missing kcal is computed
    from the macros (4 / 4 / 9, fibre 2), the EU regulation factors Ciqual itself uses."""
    v = {k: food.get(k) or 0.0 for k in KEYS}
    if not food.get("kcal"):
        v["kcal"] = 4 * v["p"] + 4 * v["c"] + 9 * v["f"] + 2 * v["fib"]
    return v


def main():
    table = ciqual.load()
    dishes = json.load(open(os.path.join(CONTENT, "dishes.json"), encoding="utf-8"))["dishes"]
    portions = json.load(open(os.path.join(CONTENT, "portions.json"), encoding="utf-8"))["foods"]

    computed = {}
    rows = []
    extra = {}
    for d in dishes:
        total = {k: 0.0 for k in KEYS}
        weight = 0.0
        for ing, g in d["ingredients"]:
            weight += g
            if ing == "water":
                continue
            if ing.startswith("d:"):
                src = computed.get(ing[2:]) or sys.exit(f"dishes.json: {d['id']} uses {ing} before it is defined")
            else:
                src = per100(table.get(ing) or sys.exit(f"dishes.json: {d['id']}: unknown Ciqual code {ing}"))
            for k in KEYS:
                total[k] += src[k] * g / 100
        weight = d.get("cooked", weight)
        v = {k: total[k] * 100 / weight for k in KEYS}
        computed[d["id"]] = v
        fid = "d:" + d["id"]
        rows.append([fid, d["en"], d["fr"], *[round(v[k], 0 if k == "kcal" else 1) for k in KEYS]])
        extra[fid] = {"aka": d.get("aka", ""), "portions": [[p["en"], p["fr"], p["g"]] for p in d.get("portions", [])]}
        print(f"  {d['id']:<16} {v['kcal']:5.0f} kcal  P {v['p']:4.1f}  C {v['c']:4.1f}  F {v['f']:4.1f} per 100 g")

    for code, f in sorted(table.items(), key=lambda x: int(x[0])):
        if SKIP.search(f["fr"]) or SKIP.search(f["en"]) or not f["fr"]:
            continue
        v = per100(f)
        if v["kcal"] == 0 and v["p"] == 0 and v["c"] == 0 and v["f"] == 0:
            continue  # no data at all
        p = portions.get(code, {})
        fid = "c:" + code
        rows.append([fid, p.get("en") or f["en"] or f["fr"], p.get("fr") or f["fr"],
                     *[round(v[k], 0 if k == "kcal" else 1) for k in KEYS]])
        if p:
            extra[fid] = {"aka": p.get("aka", ""), "portions": [[x["en"], x["fr"], x["g"]] for x in p.get("portions", [])]}
    for code in portions:
        if "c:" + code not in extra:
            sys.exit(f"portions.json: {code} is not in Ciqual (or was skipped)")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump({"foods": rows, "extra": extra}, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(rows)} foods ({len(dishes)} dishes), {os.path.getsize(OUT) // 1024} KB")


if __name__ == "__main__":
    main()
