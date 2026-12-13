"""Reads the Ciqual food composition table (ANSES, Licence Ouverte) from ../.cache/ciqual/xml.

Shared by build_foods.py. Run alone to search it:  python scripts/ciqual.py chicken roast
"""
import os
import re
import sys
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(REPO, ".cache", "ciqual")
XML = os.path.join(CACHE, "xml")
ZIP = "XML_2020_07_07.zip"
# The official file; ciqual.anses.fr is sometimes down, so the Internet Archive's copy of the same file is
# the fallback. Swap in the 2025 edition (doi:10.57745/RDMHWY) once it can be downloaded.
URLS = [
    "https://ciqual.anses.fr/cms/sites/default/files/inline-files/" + ZIP,
    "https://web.archive.org/web/20260223153123id_/https://ciqual.anses.fr/cms/sites/default/files/inline-files/" + ZIP,
]

# Ciqual constituent codes -> our keys
CONST = {"328": "kcal", "25000": "p", "31000": "c", "40000": "f", "34100": "fib", "32000": "sug", "10004": "salt"}


def ensure():
    if os.path.exists(os.path.join(XML, "alim_2020_07_07.xml")):
        return
    os.makedirs(XML, exist_ok=True)
    path = os.path.join(CACHE, ZIP)
    for url in URLS:
        try:
            urllib.request.urlretrieve(url, path)
            zipfile.ZipFile(path).extractall(XML)
            return
        except Exception as e:  # noqa: BLE001 - try the next source
            print(f"  {url}: {e}", file=sys.stderr)
    sys.exit("Ciqual: could not download the table")


def _read(name):
    return open(os.path.join(XML, name), "rb").read().decode("cp1252")


def _num(s):
    s = s.strip().replace(",", ".")
    if not s or s == "-":
        return None
    if s.lower() == "traces":
        return 0.0
    s = s.lstrip("<").strip()
    try:
        return float(s)
    except ValueError:
        return None


def load():
    """{code: {"fr", "en", "grp", "kcal", "p", "c", "f", "fib", "sug", "salt"}}"""
    ensure()
    foods = {}
    for m in re.finditer(r"<ALIM>(.*?)</ALIM>", _read("alim_2020_07_07.xml"), re.S):
        b = m.group(1)
        g = lambda tag: (re.search(rf"<{tag}>(.*?)</{tag}>", b, re.S) or [None, ""])[1].strip()  # noqa: E731
        foods[g("alim_code")] = {"fr": g("alim_nom_fr"), "en": g("alim_nom_eng"), "grp": g("alim_ssgrp_code")}
    for m in re.finditer(r"<alim_code>\s*(\d+)\s*</alim_code>\s*<const_code>\s*(\d+)\s*</const_code>\s*<teneur>(.*?)</teneur>",
                         _read("compo_2020_07_07.xml")):
        code, const, val = m.groups()
        key = CONST.get(const)
        if key and code in foods:
            foods[code][key] = _num(val)
    return foods


if __name__ == "__main__":
    words = [w.lower() for w in sys.argv[1:]]
    for code, f in load().items():
        hay = f"{f['fr']} {f['en']}".lower()
        if all(w in hay for w in words):
            print(code, "|", f["fr"], "|", f["en"], "|", f.get("kcal"), "kcal p", f.get("p"), "c", f.get("c"), "f", f.get("f"))
