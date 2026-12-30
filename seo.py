"""Search-engine groundwork for Obe strane.

The app itself is one page that draws everything in the browser, which search engines and link previews
cannot read. This module runs at the end of every collector run and writes, next to the app:

  vest/<id>/index.html   one real page per story (title, description, share image, outlets and their headlines)
  og/<id>.png            the share image for that story (also used by Viber, WhatsApp, X, Facebook ...)
  sitemap.xml, robots.txt, 404.html
  index.html             gets its canonical / share tags and a crawlable list of stories (between the markers)

Stories that have dropped out of the 36 h window are kept as frozen pages for KEEP_DAYS, so links that were
shared keep working and search engines do not meet dead ends.

The address of the site is the only thing that changes when the domain moves: site.json ("url"), or the
OBE_SITE_URL environment variable.
"""
import functools
import hashlib
import html
import io
import json
import os
import re
import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
SITE = HERE / "site"
ASSETS = HERE / "assets"
KEEP_DAYS = 5           # how long a story page stays online after the story left the front page
MIN_OUTLETS = 3         # a comparison needs at least three outlets to be worth a page
TZ = ZoneInfo("Europe/Belgrade")

LABEL = {"pro_government": "Opozicija", "critical": "Provladini", "public": "Javni servis",
         "mixed": "Između kategorija", "international": "Međunarodni"}
COLOR = {"pro_government": "#d0021b", "critical": "#0057b8", "public": "#6a4fb3", "mixed": "#9ba1aa", "international": "#007a87"}
FORMS = {"pro_government": ("opozicioni", "opoziciona", "opozicionih"), "critical": ("provladini", "provladina", "provladinih"),
         "public": ("javni servis", "javna servisa", "javnih servisa"), "mixed": ("mešoviti", "mešovita", "mešovitih"),
         "international": ("međunarodni", "međunarodna", "međunarodnih"), "medij": ("medij", "medija", "medija"),
         "ostali": ("ostali", "ostala", "ostalih")}
MONTHS = ["januara", "februara", "marta", "aprila", "maja", "juna", "jula", "avgusta", "septembra", "oktobra", "novembra", "decembra"]
LATM = dict(zip("абвгдђежзијклљмнњопрстћуфхцчџш",
                ["a", "b", "v", "g", "d", "đ", "e", "ž", "z", "i", "j", "k", "l", "lj", "m", "n", "nj", "o", "p", "r", "s", "t", "ć",
                 "u", "f", "h", "c", "č", "dž", "š"]))


# ---------------------------------------------------------------- small helpers

def site_url():
    u = os.environ.get("OBE_SITE_URL")
    if not u:
        u = json.loads((HERE / "site.json").read_text(encoding="utf-8"))["url"]
    return u.rstrip("/") + "/"


def e(s):
    return html.escape(str(s or ""), quote=True)


def latin(t):
    """Cyrillic to Latin, the same way the app does it for headlines."""
    if not re.search("[Ѐ-ӿ]", t or ""):
        return t or ""
    out = []
    for i, ch in enumerate(t):
        lo = ch.lower()
        m = LATM.get(lo)
        if m is None:
            out.append(ch)
        elif ch == lo:
            out.append(m)
        else:
            nxt_up = i + 1 < len(t) and t[i + 1] != t[i + 1].lower()
            prv_up = i > 0 and t[i - 1] != t[i - 1].lower()
            out.append(m.upper() if nxt_up or prv_up else m[0].upper() + m[1:])
    return "".join(out)


def form(n, k):
    f = FORMS[k]
    d, h = n % 10, n % 100
    return f[0] if n == 1 or (d == 1 and h != 11) else f[1] if 2 <= d <= 4 and not 12 <= h <= 14 else f[2]


def relabel(t):
    """Old AI texts may still say 'režimski' (the camp now called Opozicija). Since Dec 16 the AI writes 'opozicioni' and
    'provladini' itself, so those are left as they are (turning 'provladini' into 'opozicioni' here is what put
    'Opozicioni mediji' in the Provladini paragraphs of the e-mail and the story pages)."""
    t = (t or "").replace("REŽIMSKI", "OPOZICIJA")
    return re.sub(r"\b([Rr])ežimsk(i|a|e|ih|im|og|om|u)\b", lambda m: ("O" if m.group(1) == "R" else "o") + "pozicion" + m.group(2), t)


def clip(t, n):
    t = re.sub(r"\s+", " ", t or "").strip()
    return t if len(t) <= n else t[:t.rfind(" ", 0, n - 1) if " " in t[:n - 1] else n - 1].rstrip(" ,;:–-") + "…"


def when(iso):
    d = datetime.fromisoformat(iso).astimezone(TZ)
    return f"{d.day}. {MONTHS[d.month - 1]} {d.year}. u {d:%H:%M}"


def stamp(name):
    """Short fingerprint of a site file, so a changed app.css / app.js is fetched again."""
    p = SITE / name
    return hashlib.md5(p.read_bytes()).hexdigest()[:8] if p.exists() else "0"


# ---------------------------------------------------------------- what we keep about a story

def coverage(rec):
    """(opozicioni, provladini, ostali, all) counts and the one-sentence reading of the split (the app's own wording)."""
    sp, n = rec["split"], rec["n"]
    p, c = sp.get("pro_government", 0), sp.get("critical", 0)
    o = n - p - c
    rest = " i ".join(f"{sp[k]} {form(sp[k], k)}" for k in ("public", "mixed", "international") if sp.get(k))
    if p and c:
        lead = "Vest je ravnomerno pokrivena" if abs(p - c) <= 1 else "Vest više prate opozicioni mediji" if p > c else "Vest više prate provladini mediji"
    else:
        lead = "Vest prati samo jedna strana"
    sentence = f"{lead}: {p} {form(p, 'pro_government')} i {c} {form(c, 'critical')} {form(c or p, 'medij')}" + (f", uz {rest}" if rest else "") + "."
    return p, c, o, n, sentence


def snapshot(s, names):
    ai = s.get("ai") or {}
    items = [{"s": i["source"], "name": names.get(i["source"], {}).get("name", i["source"]),
              "camp": names.get(i["source"], {}).get("camp", "mixed"), "t": i["title"], "u": i["url"], "p": i["published"]}
             for i in s["items"]]
    first = min(items, key=lambda i: i["p"]) if items else None
    return {"id": s["id"], "headline": latin(s["headline"]), "section": s.get("section") or "Vesti",
            "summary": clip(s.get("summary", ""), 220), "razlika": relabel(ai.get("razlika", "")),
            "split": dict(s["split"]), "n": s["sources"], "blind": s.get("blindspot") or "",
            "first": s["first"], "last": s["last"], "broke": first["name"] if first else "", "broke_at": first["p"] if first else s["first"],
            "items": items}


def keep(con, data):
    """Remember today's stories, forget the old ones. Returns [(record, live)], newest first."""
    con.execute("CREATE TABLE IF NOT EXISTS story_pages(id TEXT PRIMARY KEY, first_seen TEXT, last_seen TEXT, body TEXT)")
    names = {x["id"]: x for x in data["sources"]}
    now = datetime.now(timezone.utc).isoformat()
    live = set()
    for s in data["stories"]:
        if s["sources"] < MIN_OUTLETS:
            continue
        live.add(s["id"])
        con.execute("INSERT INTO story_pages VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen, body=excluded.body",
                    (s["id"], now, now, json.dumps(snapshot(s, names), ensure_ascii=False)))
    cut = (datetime.now(timezone.utc) - timedelta(days=KEEP_DAYS)).isoformat()
    con.execute("DELETE FROM story_pages WHERE last_seen < ?", (cut,))
    con.commit()
    rows = con.execute("SELECT id, last_seen, body FROM story_pages ORDER BY last_seen DESC").fetchall()
    return [(json.loads(b), i in live, ls) for i, ls, b in rows]



# ---------------------------------------------------------------- story art (same rules as site/app.js)

_L = r"[^\W\d_]"
PEOPLE = [("makron", r"Makron"), ("mali", r"Siniš\w*\s+Mal\w*"), ("cvijic", r"Vuk\w*\s+Cvijić\w*|Cvijić"), ("si", r"\bSi\s+(?:Đinping|Džinping|Điping)" + _L + "*"), ("merc", r"\bMerc(?:a|u|om)?(?!" + _L + ")"),
          ("zelenski", r"Zelensk"), ("djokovic", r"\bĐokovi[ćc]\w*|\bDjokovi[ćc]\w*"), ("lajen", r"\b(?:Lajen|Leyen)\w*"), ("kos", r"\bMart(?:a|e|u|om)\s+Kos\w*"), ("putin", r"Putin"), ("tramp", r"Tramp"), ("igor-dodik", r"\bIgor\w*\s+Dodik\w*"), ("dodik", r"Dodik"), ("vucevic", r"Vučević"),
          ("bakic", r"Jov" + _L + r"*\s+Baki[ćc]"), ("jovanovic", r"Miloš" + _L + r"*\s+Jovanovi[ćc]"), ("brnabic", r"Brnabi[ćc]"), ("sapic", r"Šapić"), ("radoicic", r"Radoi[čc]i[ćc]"),
          ("djukanovic", r"Vladimir" + _L + r"*\s+Đukanovi[ćc]"), ("radic", r"Aleksand" + _L + r"*\s+Radi[ćc]"), ("saicic", r"Radomir" + _L + r"*\s+Sai[čc]i[ćc]|\bSaičić"),
          ("karic", r"Bogoljub" + _L + r"*\s+Kari[ćc]"), ("nestorovic", r"Nestorovi[ćc]"), ("pavlovic", r"Brank" + _L + r"*\s+Pavlovi[ćc]"),
          ("vucicevic", r"Vučićević", 1), ("cupic", r"Čupić"), ("vucic", r"Vučić(?!ević)", 1), ("dacic", r"\bDa[čc]i[ćc]"), ("aleksic", r"Miroslav" + _L + r"*\s+Aleksi[ćc]"), ("jovanov", r"Milenk" + _L + r"*\s+Jovanov(?!i)|\bJovanov(?:a|u|om)?(?!" + _L + ")"), ("mihajlovic", r"Zoran" + _L + r"*\s+Mihajlovi[ćc]"), ("gasic-j", r"Jugoslav" + _L + r"*\s+Ga[šs]i[ćc]"), ("soskic", r"Dejan" + _L + r"*\s+Šoški[ćc]|\bŠoški[ćc]"), ("sarovic", r"Nemanj" + _L + r"*\s+Šarovi[ćc]|\bŠarovi[ćc]")]
TOPICS = [("eksplozija", r"baric|prva iskra|eksplozij|eksplodir"), ("hapsenje", r"uhapsen|uhapsi|hapsenj|pritvor|zadrzan|privedeni|privodjen|pusten\w*\s+(?:da se brane\s+)?(?:sa\s+)?slobod|na slobodu|sa slobode|lisen\w*\s+slobod|istrazn\w*\s+zatvor|\bzatvor(?:a|u|om|i)?\b|osudjen|robij"), ("nbs", r"narodn\w* bank\w* srbij|referentn\w* kamatn\w* stop"), ("rem", r"\brem(?:a|u|om|e|i)?\b|regulatorn\w* tel\w* za elektronsk|elektronsk\w* medij"),
          ("nadstresnica", r"nadstresnic|kanop"), ("voz", r"\bvoz(?:a|u|om|e|i|ovi|ova|ovima)?\b|srbijavoz|zeleznic|zeleznick|\bprug(?:a|e|u|om)\b"), ("skola", r"\bskol|ucenic|nastavnik|prosvet|\bdjak|vrtic"), ("zdravstvo", r"bolnic|klinick\w* centar|\blekar|zdravstv|hitn\w* pomoc|dom\w* zdravlja"), ("vlast", r"gradonacelnik|\bopstin|gradsk\w* uprav|gradsk\w* vlast|javn\w* preduzec|skupstin\w* grada"), ("deda-mraz", r"deda mraz|djed mraz|novogodisnj\w*\s+(?:poklon|paketic)|paketic|\bpoklon|santa klaus"), ("nova-godina", r"nov(?:a|e|u|oj|om)\s+godin|novogodisnj|\bjelk|silvest|vatromet"), ("bozic", r"bozic|badnj|\bcesnic"), ("slavska", r"slavsk|krsn\w*\s+slav|slav\w*\s+kolac|posn\w*\s+(?:pita|kuglic|recept)"), ("crkva", r"crkv|patrijarh|\bsvet(?:i|og|om|a|e|u)\s+\w+|krsn\w*\s+slav|slavsk|nikoljdan|djurdjevdan|bozic|uskrs|vaskrs|manastir|svestenik|\bspc\b|vladik|bogosluz|vernik|mitropolit|eparhij"), ("litijum", r"litijum|rio tinto|jadar"), ("kosovo", r"kosov|pristin|kurti|kfor"),
          ("kina", r"\bkin[aeiu]\b|kinesk|peking"), ("sad", r"tramp|trump|vasington|bela kuc|ameri[ck]"),
          ("rusija-ukrajina", r"ukrajin|rusij|rusk|moskv|kijev"), ("eu", r"evropsk\w* unij|\beu\b|brisel|evropsk\w* komisij"),
          ("energetika", r"naftn|gazprom|\bstruj[aeiu]?\b|energet|\beps\b"), ("protesti", r"protest|studenti u blokadi|blokad|\bzbor|plenum"),
          ("izbori", r"izbori|izbora|izborn|izbore|glasanj|birac|kampanj|kandidat"), ("skupstina", r"skupstin|parlament|poslanic"),
          ("pravosudje", r"tuzilast|tuzilac|sudij|presud|optuznic"), ("mediji", r"medij|novinar|televizij|tabloid|\bn1\b|nova s\b"),
          ("region", r"\bregion|zapadn\w* balkan|hrvatsk|bosn|crnogor|slovenij|makedon|sarajev|zagreb|podgoric|skoplj|republik\w* srpsk")]
HOLI = {"deda-mraz", "nova-godina", "bozic", "slavska"}
TOPIC_N = {"eksplozija": 3, "hapsenje": 3, "nbs": 2}   # pictures per topic (eksplozija.webp, eksplozija-2.webp ...); keep equal to TOPIC_N in app.js
ART_N = {"politika": 3, "ekonomija": 3, "hronika": 3}      # pictures per section (drustvo.webp, drustvo-2.webp ...); keep equal to ART_N in app.js
SECTION_ART = {"Politika": "politika", "Društvo": "drustvo", "Hronika": "hronika", "Ekonomija": "ekonomija", "Svet": "svet",
               "Region": "region", "Kultura": "kultura"}


def _plain(s):
    import unicodedata
    s = unicodedata.normalize("NFD", (s or "").lower())
    return "".join(c for c in s if not unicodedata.combining(c)).replace("đ", "dj")


def art_for(rec):
    """Path of the illustration the site shows for this story: person portrait, else topic art, else section art."""
    h, img = rec["headline"], SITE / "img"
    best = None; hit = set()
    _p = _plain(h)
    if re.search(r"Tramp|Trump", h) and "kub" in _p and re.search(r"napad|udar|vojn|bombard|raket|izvel|agresij|invazij", _p):
        return img / "teme" / "trump-kuba.webp"         # same rule as app.js personArt
    for k, pat, *n in PEOPLE:
        m = re.search(pat, h)
        if m:
            hit.add(k)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), k, n[0] if n else 0)
    if best and {"lajen", "kos"} <= hit:
        return img / "lica" / "lajen-kos.webp"          # both named in the headline: the two portraits side by side
    if best:
        v = f"-{1 + (int(str(rec['id'])[-1], 16) if str(rec['id'])[-1] in '0123456789abcdefABCDEF' else 0) % best[2]}" if best[2] else ""
        return img / "lica" / f"{best[1]}{v}.webp"
    p = _plain(h)
    for k, pat in TOPICS:
        hit = re.search(pat, p) or (k == "sad" and re.search(r"\bSAD\b", h)) or (k == "energetika" and re.search(r"\bNIS\b", h)) or (k == "nbs" and re.search(r"\bNBS\b", h))
        if hit and k == "region":
            continue                                    # old red-style art retired until redrawn: use the section picture
        if hit and not (k == "hapsenje" and rec.get("section") not in ("Hronika", "Društvo", "Politika")) and not (k == "pravosudje" and rec.get("section") not in ("Politika", "Društvo")) and not (k == "eksplozija" and rec.get("section") not in ("Hronika", "Društvo")) and not (k == "skola" and re.search(r"gori|pogodjen|udar|napad|raket|dron|ubij|ubic|pretio|pretnj|poginu|mrtv|uhapsen|policij|nasilj|tuc", p)) and not (k in HOLI and (rec.get("section") not in ("Društvo", "Kultura", "Ekonomija", "Svet", "Region", "Vesti") or re.search(r"gori|pogodjen|udar|napad|raket|dron|plamen|pozar|haker|uhapsen|preminul|poginu|umr|mrtv|ubijen|policij|policajc|protest|strajk", p))) and not (k == "crkva" and (rec.get("section") not in ("Politika", "Društvo") or re.search(r"gori|pogodjen|udar|napad|raket|dron|plamen|pozar|haker|uhapsen|preminul|poginu|umr|mrtv|ubijen|bulevar|\bpark", p))):
            n = TOPIC_N.get(k, 1)
            h = 7                                       # same hash as app.js, so the card matches the site
            for c in str(rec.get("id", "")):
                h = (h * 31 + ord(c)) & 0xFFFFFFFF
            h %= n
            if k == "hapsenje":                         # same rule as app.js: release / arrest / general
                h = 0 if re.search(r"pusten|slobod|oslobod", p) else 1 if re.search(r"uhapsen|uhapsi|hapsenj|privede|privodj|zadrzan", p) else 2
            return img / "teme" / f"{k}{'-' + str(h + 1) if h else ''}.webp"
    k = SECTION_ART.get(rec.get("section"), "vesti")
    n = ART_N.get(k, 1)
    h = 7                                               # same hash as app.js ART_V, so the card matches the site
    for c in str(rec.get("id", "")):
        h = (h * 31 + ord(c)) & 0xFFFFFFFF
    h %= n
    return img / "sekcije" / f"{k}{'-' + str(h + 1) if h else ''}.webp"


# ---------------------------------------------------------------- share image (1200 x 630)

CARD_VERSION = "3"        # bump when the card design changes so cached cards are redrawn


@functools.lru_cache(maxsize=None)
def _font(name, size):
    from PIL import ImageFont
    return ImageFont.truetype(str(ASSETS / "fonts" / f"SourceSans3-{name}.ttf"), size)


@functools.lru_cache(maxsize=64)
def _panel(path, w, h):
    """The right-hand illustration of a share card, cropped once per image (there are ~45 images and hundreds of cards)."""
    from PIL import Image
    a = Image.open(path).convert("RGB")
    a = a.resize((round(a.width * h / a.height), h), Image.LANCZOS)
    left = max(0, min(a.width - w, round(a.width * 0.5 - w / 2)))
    return a.crop((left, 0, left + w, h))


def _wrap(draw, text, font, maxw):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + ([cur] if cur else [])


def card(headline, split=None, n=0, blind="", sub="", host="", counts=True, art=None):
    """The picture that shows when a story link is shared: headline and the opozicioni | ostali | provladini bar."""
    from PIL import Image, ImageDraw
    W, H, X = 1200, 630, 64
    img = Image.new("RGB", (W, H), "#141a22")
    TW = W - 2 * X                          # width available for text
    if art and Path(art).exists():          # illustration panel on the right, same art as on the site
        PW = 380
        img.paste(_panel(str(art), PW, H), (W - PW, 0))
        TW = W - PW - X - 40
    d = ImageDraw.Draw(img)
    logo = Image.open(ASSETS / "logo-card.png").convert("RGBA")
    logo = logo.resize((round(logo.width * 46 / logo.height), 46), Image.LANCZOS)
    img.paste(logo, (X, 48), logo)
    top = 138
    if blind:
        f = _font("Bold", 26)
        t = "Slepa tačka"
        d.rounded_rectangle((X, top, X + d.textlength(t, font=f) + 32, top + 44), radius=6, fill="#f5b800")
        d.text((X + 16, top + 6), t, font=f, fill="#121212")
        who = "opozicioni" if blind == "pro_government" else "provladini"
        d.text((X + d.textlength(t, font=f) + 52, top + 7), f"nijedan {who} medij nije objavio ovu vest", font=_font("Regular", 26), fill="#cfd6df")
        top += 68
    bottom = 440 if split else 520
    room = bottom - top
    for size in range(78, 36, -2):
        f = _font("Bold", size)
        lines = _wrap(d, headline, f, TW)
        if len(lines) * size * 1.13 <= room and len(lines) <= 5:
            break
    else:
        lines = lines[:max(1, int(room // (size * 1.13)))]
        lines[-1] = clip(lines[-1] + "…", 60)
    y = top
    for ln in lines:
        d.text((X, y), ln, font=f, fill="#ffffff")
        y += size * 1.13
    if split:
        p, c = split.get("pro_government", 0), split.get("critical", 0)
        o = max(0, n - p - c)
        segs = [(p, COLOR["pro_government"]), (o, COLOR["mixed"]), (c, COLOR["critical"])]
        segs = [s for s in segs if s[0]]
        gap, bw, by = 4, TW, 468
        usable = bw - gap * (len(segs) - 1)
        x = X
        for i, (k, col) in enumerate(segs):
            w = round(usable * k / max(1, n)) if i < len(segs) - 1 else X + bw - x
            d.rounded_rectangle((x, by, x + w - 1, by + 30), radius=5, fill=col)
            x += w + gap
        f = _font("Regular", 30 if TW > 800 else 25)
        x, ty = X, by + 52
        for k, col, label in () if not counts else ((p, COLOR["pro_government"], form(p, "pro_government")), (o, COLOR["mixed"], form(o, "ostali")),
                              (c, COLOR["critical"], form(c, "critical"))):
            if not k:
                continue
            d.ellipse((x, ty + 11, x + 18, ty + 29), fill=col)
            t = f"{k} {label}"
            d.text((x + 28, ty), t, font=f, fill="#ffffff")
            x += 28 + d.textlength(t, font=f) + (36 if TW > 800 else 22)
        t = f"{n} {form(n, 'medij')}" if counts else ""
        if TW > 800:
            d.text((X + TW - d.textlength(t, font=_font("Bold", 30)), ty), t, font=_font("Bold", 30), fill="#cfd6df")
        elif t:
            d.text((X, ty + 40), t, font=_font("Bold", 25), fill="#cfd6df")
    if sub:
        f = _font("Regular", 32)
        yy = top + len(lines) * size * 1.13 + 18
        for ln in _wrap(d, sub, f, TW)[:4]:
            d.text((X, yy), ln, font=f, fill="#cfd6df")
            yy += 42
    if host:
        f = _font("Regular", 22)
        d.text((X if TW < W - 2 * X else W - X - d.textlength(host, font=f), H - 44), host, font=f, fill="#7d8896")
    buf = io.BytesIO()
    img.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(buf, "PNG", optimize=True)
    return buf.getvalue()


# ---------------------------------------------------------------- weekly election card ("Nedelja u medijima")

MON = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"]
RACE_INK = ["#2b2b2b", "#2f7d5b", "#8a5a3c", "#6b5b95", "#a14d6a", "#5f7a1f", "#4f6d7a"]   # same as the election page (IZ_INK)


def _clanak(n):
    return "članak" if n % 10 == 1 and n % 100 != 11 else "članka" if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else "članaka"


def _face(cid, w, h):
    """Candidate portrait (site/img/lica/<id>.webp) cropped to w x h, or None if there is none."""
    from PIL import Image
    f = SITE / "img" / "lica" / f"{cid}.webp"
    if not f.exists():
        return None
    im = Image.open(f).convert("RGB")
    sc = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * sc), round(im.height * sc)), Image.LANCZOS)
    left = (im.width - w) // 2
    top = min(max(0, round(im.height * 0.42 - h / 2)), im.height - h)
    return im.crop((left, top, left + w, top + h))


def week_card(election, tall=True, host=""):
    """Weekly share image: each announced candidate's share of mentions over the last 7 days, split by outlet group.
    tall = 1080x1350 (Instagram, Threads); otherwise 1200x630 (X, Facebook link preview)."""
    from PIL import Image, ImageDraw
    cands = election.get("candidates") or []
    days = (election.get("days") or [])[-7:]
    if not cands or not days:
        return None
    camps = ("pro_government", "public", "mixed", "critical", "international")
    rows = []
    for c in cands:
        if c.get("status") == "withdrawn":                                   # out of the race: not in the weekly share
            continue
        by = {k: sum(((d["c"].get(c["id"]) or {}).get(k) or [0, 0])[1] for d in days) for k in camps}
        rows.append((c["short"], c["name"], sum(by.values()), by, c["id"]))
    grand = sum(r[2] for r in rows)
    rows.sort(key=lambda r: -r[2])
    ids = [r[4] for r in rows]
    CARD_INK = ["#d5dae1"] + RACE_INK[1:]                                  # first tint is near-black on the site; on the dark card it would vanish
    ink = {c["id"]: CARD_INK[k % 7] for k, c in enumerate(cands)}      # colour follows the candidate, as on the site
    d0, d1 = days[0]["d"], days[-1]["d"]
    rng = lambda iso: f"{int(iso[8:10])}. {MON[int(iso[5:7]) - 1]}"
    W, H = (1080, 1350) if tall else (1200, 630)
    X = 64 if tall else 56
    img = Image.new("RGB", (W, H), "#141a22")
    d = ImageDraw.Draw(img)
    logo = Image.open(ASSETS / "logo-card.png").convert("RGBA")
    lh = 46 if tall else 38
    logo = logo.resize((round(logo.width * lh / logo.height), lh), Image.LANCZOS)
    img.paste(logo, (X, 52 if tall else 36), logo)
    ty = 150 if tall else 90
    d.text((X, ty), "Nedelja u medijima", font=_font("Bold", 84 if tall else 62), fill="#ffffff")
    d.text((X, ty + (104 if tall else 74)), f"Ko o kome piše u predsedničkoj trci · {rng(d0)} – {rng(d1)}", font=_font("Regular", 33 if tall else 27), fill="#cfd6df")
    bw = W - 2 * X
    y = ty + (200 if tall else 130)
    # share of all mentions
    bh = 64 if tall else 44
    x = X
    gap = 3
    live = [r for r in rows if r[2]]
    usable = bw - gap * max(0, len(live) - 1)
    for i, (short, _, n, _, _c) in enumerate(live):
        w = round(usable * n / max(1, grand)) if i < len(live) - 1 else X + bw - x
        col = ink[_c]
        d.rounded_rectangle((x, y, x + w - 1, y + bh), radius=6, fill=col)
        t = f"{round(n / max(1, grand) * 100)}%"
        f = _font("Bold", 30 if tall else 24)
        if d.textlength(t, font=f) < w - 12:
            d.text((x + (w - d.textlength(t, font=f)) / 2, y + (bh - 30) / 2 - 3), t, font=f, fill="#141a22" if col in (CARD_INK[0], CARD_INK[2], CARD_INK[4], CARD_INK[5]) else "#ffffff")
        x += w + gap
    d.text((X, y + bh + 12), "udeo u svim pominjanjima kandidata", font=_font("Regular", 24 if tall else 20), fill="#8a95a5")
    y += bh + (70 if tall else 50)
    # one row per candidate
    mx = max([r[2] for r in rows] + [1])
    room = (H - 140 - y) if tall else (H - 60 - y)
    rh = min(200 if tall else 78, room // max(1, len(rows)))
    for ri, (short, name, n, by, _cid) in enumerate(rows):
        tight = (not tall) and rh < 70                # six candidates on the wide card: smaller rows so bars never run into the next name
        fn_ = _font("Bold", 44 if tall else (23 if tight else 30))
        tw, th = (132, 88) if tall else ((44, 29) if tight else (60, 40))
        face = _face(ids[ri], tw, th)
        if face:
            img.paste(face, (X, y + (6 if tall else 2)))
        off = (tw + 20) if face else 0
        dot = 22 if tall else (11 if tight else 14)   # same tint as this candidate's piece of the share bar above
        if n:
            d.ellipse((X + off, y + (16 if tall else (5 if tight else 9)), X + off + dot, y + (16 if tall else (5 if tight else 9)) + dot), fill=ink[_cid])
        d.text((X + off + dot + 14, y), name, font=fn_, fill="#ffffff")
        t = f"{n} {_clanak(n)}"
        fr = _font("Regular", 34 if tall else (19 if tight else 24))
        d.text((X + bw - d.textlength(t, font=fr), y + (6 if tall else (1 if tight else 3))), t, font=fr, fill="#cfd6df")
        by_y = y + ((100 if face else 64) if tall else (29 if tight else (44 if face else 40)))
        bt = 28 if tall else (8 if tight else 16)
        full = round(bw * n / mx)
        xx = X
        parts = [(by[k], COLOR[k]) for k in camps if by[k]]
        tot = sum(v for v, _ in parts) or 1
        for j, (v, col) in enumerate(parts):
            w = round(full * v / tot) if j < len(parts) - 1 else X + full - xx
            d.rectangle((xx, by_y, xx + max(1, w) - 1, by_y + bt), fill=col)
            xx += w
        if tall and rh >= 170:
            f = _font("Regular", 26)
            lab = "  ·  ".join(f"{by[k]} {FORMS[k][2] if k in ('pro_government', 'critical') else FORMS[k][2]}" for k in ("pro_government", "critical") if by[k])
            rest = sum(by[k] for k in ("public", "mixed", "international"))
            if rest:
                lab += ("  ·  " if lab else "") + f"{rest} ostalih"
            d.text((X, by_y + 40), lab, font=f, fill="#8a95a5")
        y += rh
    # legend + footer
    fy = H - (96 if tall else 40)
    if tall:
        d.text((X, fy), "Broj članaka koji u naslovu ili uvodu pominju kandidata. Grupe medija kao na obestrane.rs.", font=_font("Regular", 24), fill="#8a95a5")
        d.text((X, fy + 38), f"{host}/izbori/", font=_font("Bold", 28), fill="#cfd6df")
    else:
        t = f"{host}/izbori/"
        d.text((W - X - d.textlength(t, font=_font("Bold", 24)), H - 52), t, font=_font("Bold", 24), fill="#cfd6df")
    buf = io.BytesIO()
    img.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(buf, "PNG", optimize=True)
    return buf.getvalue()


# ---------------------------------------------------------------- pages

def head_shared():
    """Icon and font links, copied from the app's index.html so every page looks the same."""
    t = (SITE / "index.html").read_text(encoding="utf-8")
    # v2.css too: the app draws its home and section rows inside whatever page it was opened from, so every page needs both stylesheets
    return "\n".join(re.findall(r'^<(?:link (?:rel="icon"|rel="manifest"|rel="apple-touch-icon"|rel="preconnect"|href="https://fonts|rel="stylesheet" href="v2\.css)|meta name="theme-color")[^\n]*$', t, re.M))


def ldjson(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace("</", "<\\/") + "</script>"


def describe(rec):
    p, c, o, n, _ = coverage(rec)
    counts = f"{n} medija: {p} {form(p, 'pro_government')} i {c} {form(c, 'critical')}."
    if rec["razlika"]:          # lead with what differs between the two sides; counts only if there is room
        main = clip(rec["razlika"], 158)
        return clip(f"{main} {counts}", 158) if len(main) + len(counts) < 150 else main
    return clip(f"{counts} {rec['summary']}".strip(), 158)


def page_title(rec):
    return clip(rec["headline"], 62 - len(" | Obe strane")) + " | Obe strane"


def story_html(rec, live, site, v):
    url = f"{site}vest/{rec['id']}/"
    img = f"{site}og/{rec['id']}.png" if (SITE / "og" / f"{rec['id']}.png").exists() else f"{site}og/default.png"
    desc = describe(rec)
    p, c, o, n, sentence = coverage(rec)
    cols = {}
    for it in sorted(rec["items"], key=lambda i: i["p"]):
        cols.setdefault("pro_government" if it["camp"] == "pro_government" else "critical" if it["camp"] == "critical" else "other", []).append(it)

    def col(key, title, color):
        items = cols.get(key, [])
        if not items:
            who = {"pro_government": "opozicioni", "critical": "provladini"}.get(key)
            return (f'<section class="st-col" style="--c:{color}"><h2>{title} · 0</h2><p class="st-none">Nijedan {who} medij nije objavio ovu vest.</p></section>' if who else "")
        lis = "".join(f'<li><a href="{e(i["u"])}" target="_blank" rel="noopener nofollow">{e(i["t"])}</a>'
                      f'<small>{e(i["name"])} · {e(when(i["p"]))}</small></li>' for i in items)
        return f'<section class="st-col" style="--c:{color}"><h2>{title} · {len(items)}</h2><ul>{lis}</ul></section>'

    def seg(k, col_):
        return f'<i style="flex:{k};background:{col_}"></i>' if k else ""

    key = "".join(f'<span style="--c:{col_}">{k} {form(k, kk)}</span>' for k, col_, kk in
                  ((p, COLOR["pro_government"], "pro_government"), (o, COLOR["mixed"], "ostali"), (c, COLOR["critical"], "critical")) if k)
    blind = ""
    if rec["blind"]:
        who = "opozicioni" if rec["blind"] == "pro_government" else "provladini"
        blind = f'<p class="st-blind"><b>Slepa tačka.</b> Nijedan {who} medij nije objavio ovu vest.</p>'
    diff = f'<p class="st-diff"><b>Glavna razlika.</b> {e(rec["razlika"])}</p>' if rec["razlika"] else ""
    note = ""
    if not live:
        note = (f'<p class="st-note">Ovo je sačuvan prikaz vesti iz {e(when(rec["last"]))}. Poslednje vesti i novi naslovi: '
                f'<a href="./">Obe strane</a>.</p>')
    body = f'''<div class="wrap st">
<header class="st-top"><a href="./"><img src="logo.svg" alt="Obe strane" width="174" height="40"></a>
<nav aria-label="Glavni meni"><a href="./">Naslovna</a><a href="./#/slepe-tacke">Slepe tačke</a><a href="./#/izvori">Izvori</a><a href="./#/o-nama">O nama</a></nav></header>
<article>
<p class="st-crumb"><a href="./">Naslovna</a> › {e(rec["section"])}</p>
<h1>{e(rec["headline"])}</h1>
<p class="st-meta">Prvi je objavio {e(rec["broke"])} · {e(when(rec["broke_at"]))} · ukupno {n} {form(n, "medij")}</p>
<p class="st-lead">{e(sentence)}</p>
<div class="st-bar" role="img" aria-label="{e(sentence)}">{seg(p, COLOR["pro_government"])}{seg(o, COLOR["mixed"])}{seg(c, COLOR["critical"])}</div>
<p class="st-key">{key}</p>
{blind}{diff}
<h2 class="st-h">Kako su naslovili</h2>
<div class="st-cols">{col("pro_government", "Opozicija", COLOR["pro_government"])}{col("critical", "Provladini", COLOR["critical"])}{col("other", "Ostali", COLOR["mixed"])}</div>
{note}
</article>
<div class="st-foot">Obe strane uporedo prikazuje kako različiti mediji prenose istu vest. Naslovi pripadaju izdanjima koja su ih objavila;
ovde ih samo poredimo i vodimo ka originalu. <a href="metodologija/">Kako razvrstavamo medije</a></div>
</div>'''
    ld = ldjson({"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": rec["headline"], "description": desc, "inLanguage": "sr-Latn",
         "datePublished": rec["first"], "dateModified": rec["last"], "primaryImageOfPage": {"@type": "ImageObject", "url": img},
         "isPartOf": {"@type": "WebSite", "name": "Obe strane", "url": site}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Naslovna", "item": site},
            {"@type": "ListItem", "position": 2, "name": rec["headline"], "item": url}]}]})
    app = f'''<div id="app">{body}</div>
<script>window.__ROUTE = "vest/{rec["id"]}";</script>
<script>document.write('<script src="data.js?t=' + Math.floor(Date.now() / 60000) + '"><\\/script>');</script>
<script src="app.js?v={v["js"]}"></script>''' if live else f'<div id="app">{body}</div>'
    return f'''<!DOCTYPE html>
<html lang="sr">
<head>
<meta charset="utf-8">
<base href="../../">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(page_title(rec))}</title>
<meta name="description" content="{e(desc)}">
{"" if live else '<meta name="robots" content="noindex, follow">'}
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Obe strane">
<meta property="og:locale" content="sr_RS">
<meta property="og:title" content="{e(rec["headline"])}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:published_time" content="{e(rec["first"])}">
<meta property="article:modified_time" content="{e(rec["last"])}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(rec["headline"])}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{img}">
{head_shared()}
<link rel="stylesheet" href="app.css?v={v["css"]}">
<script src="analytics.js?v={v["an"]}"></script>
{ld}
</head>
<body>
{app}
</body>
</html>
'''




METHOD_UPDATED = "19. decembra 2026."

CAMP_ORDER = [
    ("pro_government", "Opozicija", "var(--pg)", True,
     "Mediji koji su tokom 14 godina vladavine SNS-a dosledno zastupali tadašnju vlast. Posle izbora 25. oktobra 2026. su u opoziciji."),
    ("critical", "Provladini", "var(--cr)", True,
     "Mediji koji su tokom vladavine SNS-a bili opozicioni ili kritički prema vlasti, a sada su okrenuti aktuelnoj vlasti."),
    ("public", "Javni servis", "var(--pub)", False,
     "Javni medijski servisi, finansirani iz takse i budžeta."),
    ("mixed", "Između kategorija", "var(--mix)", False,
     "Mediji koji se ne uklapaju dosledno ni u jednu grupu: uređivački hibridni, poslovni ili specijalizovani."),
    ("international", "Međunarodni", "var(--intl)", False,
     "Strani mediji koji na srpskom izveštavaju o Srbiji i regionu."),
]
CAMP_NAME = {k: n for k, n, *_ in CAMP_ORDER}
CAMP_COLOR = {k: c for k, _, c, *_ in CAMP_ORDER}

METH_CSS = """
.mt{max-width:880px}
.mt h2{scroll-margin-top:20px}
.mt .mt-idx{display:flex;flex-wrap:wrap;gap:8px;margin:22px 0 8px;padding:0!important;list-style:none}
.mt .mt-idx li{margin:0;padding:0}
.mt .mt-idx li::before{content:none}
.mt-idx a{display:inline-flex;gap:8px;align-items:center;padding:7px 13px;border:1px solid var(--rule);border-radius:999px;font:600 14px/1 var(--sans);color:var(--ink);text-decoration:none;background:#fff}
.mt-idx a:hover{border-color:var(--ink)}
.mt-idx b{font:700 11px/1 var(--sans);color:var(--ink3)}
.mt-sec{border-top:1px solid var(--rule);margin-top:44px;padding-top:2px}
.mt-no{display:inline-block;min-width:36px;font:800 15px/1 var(--sans);color:var(--ink3);vertical-align:middle;margin-right:6px}
.mt-sec>h2{margin-top:26px}
.mt-scale{display:flex;height:14px;border-radius:7px;overflow:hidden;margin:22px 0 6px}
.mt-scale span{display:block}
.mt-scale-lg{display:flex;justify-content:space-between;font:600 13px/1.3 var(--sans);color:var(--ink3)}
.mt-camps{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin:22px 0}
.mt-camp{border:1px solid var(--rule);border-radius:8px;padding:16px 18px 14px;border-top:5px solid var(--c);background:#fff}
.mt-camp.side{grid-column:span 1}
.mt-camp h3{margin:0 0 4px;font:800 20px/1.2 var(--sans);display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.mt-camp h3 small{font:600 13px/1 var(--sans);color:var(--ink3)}
.mt-camp .tag{display:inline-block;font:700 11px/1 var(--sans);letter-spacing:.06em;text-transform:uppercase;padding:4px 7px;border-radius:4px;margin-bottom:8px;background:var(--soft);color:var(--ink2)}
.mt-camp .tag.on{background:var(--c);color:#fff}
.mt-camp p{font-size:16px;line-height:1.45;margin:0 0 12px}
.mt-logos{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.mt-logos img{height:26px;width:auto;max-width:84px;object-fit:contain;padding:4px 6px;border:1px solid var(--rule);border-radius:5px;background:#fff}
.mt-logos em{font:600 13px/1 var(--sans);color:var(--ink3);font-style:normal}
.mt-time{display:grid;grid-template-columns:1fr 40px 1fr;align-items:center;gap:6px;margin:18px 0;padding:18px;background:var(--soft);border-radius:8px}
.mt-time div{font:15px/1.4 var(--sans)}
.mt-time div b{display:block;font:700 12px/1 var(--sans);letter-spacing:.06em;text-transform:uppercase;color:var(--ink3);margin-bottom:6px}
.mt-time i{font-style:normal;text-align:center;font-size:24px;color:var(--ink3)}
.mt-pill{display:inline-block;padding:3px 8px;border-radius:4px;color:#fff;font:700 13px/1.2 var(--sans);background:var(--c)}
.mt-ex{border:1px solid var(--rule);border-radius:10px;padding:18px 20px;margin:20px 0;background:#fff}
.mt-ex .lab{font:700 11px/1 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--ink3);margin-bottom:10px;display:flex;gap:8px;align-items:center}
.mt-ex .lab .live{width:8px;height:8px;border-radius:50%;background:#1a9b4b}
.mt-ex h4{font:800 21px/1.25 var(--sans);margin:0 0 14px}
.mt-ex h4 a{color:inherit;text-decoration:none}
.mt-bar{display:flex;height:30px;border-radius:5px;overflow:hidden;font:700 13px/30px var(--sans);color:#fff}
.mt-bar span{text-align:center;white-space:nowrap;overflow:hidden;min-width:0}
.mt-ann{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}
.mt-ann div{font:14px/1.4 var(--sans);color:var(--ink2);padding-left:10px;border-left:3px solid var(--rule)}
.mt-ann b{display:block;font:800 20px/1.2 var(--sans);color:var(--ink)}
.mt-rules{display:grid;grid-template-columns:1.1fr 1fr;gap:18px;align-items:start;margin:20px 0}
.mt-rule{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--rule);font:16px/1.4 var(--sans)}
.mt-rule:last-child{border-bottom:0}
.mt-rule b.n{flex:none;width:30px;height:30px;border-radius:50%;background:var(--ink);color:var(--sig);display:grid;place-items:center;font:800 14px/1 var(--sans)}
.mt-rule code{font:700 15px/1 ui-monospace,Menlo,monospace;background:var(--soft);padding:2px 6px;border-radius:4px}
.mt-blind{background:#141a22;color:#fff;border-radius:10px;padding:18px 20px}
.mt-blind .stamp{display:inline-block;background:var(--sig);color:#141a22;font:800 12px/1 var(--sans);letter-spacing:.08em;text-transform:uppercase;padding:6px 9px;border-radius:4px;margin-bottom:12px}
.mt-blind h4{font:800 19px/1.3 var(--sans);margin:0 0 14px}
.mt-blind h4 a{color:#fff;text-decoration:none}
.mt-blind .row{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid #2a333f;font:600 15px/1.2 var(--sans)}
.mt-blind .row b{font:800 22px/1 var(--sans)}
.mt-blind .row.zero b{color:var(--sig)}
.mt-blind .sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:8px;background:var(--c)}
.mt-flow{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:22px 0;counter-reset:f}
.mt-flow div{position:relative;padding:16px 16px 16px 0;border-top:4px solid var(--ink);font:15px/1.4 var(--sans);color:var(--ink2)}
.mt-flow div:not(:last-child){margin-right:14px}
.mt-flow div b{display:block;font:800 17px/1.2 var(--sans);color:var(--ink);margin:10px 0 6px}
.mt-flow div::before{counter-increment:f;content:"0" counter(f);font:800 13px/1 var(--sans);color:var(--ink3)}
.mt-flow div strong{display:block;font:800 26px/1 var(--sans);color:var(--ink);margin-top:10px}
.mt-own{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:20px 0}
.mt-own dl{margin:0;border:1px solid var(--rule);border-radius:10px;padding:16px 18px;background:#fff}
.mt-own dt{font:700 11px/1 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--ink3);margin-top:12px}
.mt-own dt:first-child{margin-top:0}
.mt-own dd{margin:5px 0 0;font:15px/1.45 var(--sans)}
.mt-own dd a{font-size:13px}
.mt-not{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:20px 0}
.mt-not div{padding:16px;border-radius:8px;background:var(--soft);font:15px/1.4 var(--sans);color:var(--ink2)}
.mt-not div b{display:block;font:800 16px/1.25 var(--sans);color:var(--ink);margin-bottom:6px}
.mt-not div b::before{content:"✕ ";color:var(--pg)}
.mt-call{display:flex;gap:18px;align-items:center;justify-content:space-between;background:var(--sig);border-radius:10px;padding:20px 22px;margin:20px 0}
.mt-call p{margin:0;font:600 17px/1.4 var(--sans);color:#141a22}
.mt-call a.btn{flex:none;background:#141a22;color:#fff;padding:11px 16px;border-radius:6px;font:700 15px/1 var(--sans);text-decoration:none}
@media (max-width:720px){
 .mt-camps,.mt-rules,.mt-own,.mt-not{grid-template-columns:1fr}
 .mt-flow{grid-template-columns:1fr 1fr;row-gap:18px}
 .mt-ann{grid-template-columns:1fr}
 .mt-time{grid-template-columns:1fr;text-align:left}
 .mt-time i{display:none}
 .mt-call{flex-direction:column;align-items:flex-start}
}
"""


def _logos(sources, camp, n=8):
    xs = [s for s in sources if s.get("camp") == camp and not s.get("paused")]
    out = "".join(f'<img src="logos/{e(s["id"])}.svg" alt="{e(s["name"])}" title="{e(s["name"])}" loading="lazy">' for s in xs[:n])
    if len(xs) > n:
        out += f"<em>+{len(xs) - n}</em>"
    return out


def _bar(split, n):
    segs = []
    for k, name, col, *_ in CAMP_ORDER:
        c = split.get(k, 0)
        if c:
            pct = 100 * c / n
            lab = f"{round(pct)}%" if pct >= 9 else ""
            segs.append(f'<span style="width:{pct:.2f}%;background:{col}" title="{e(name)}: {c}">{lab}</span>')
    return f'<div class="mt-bar">{"".join(segs)}</div>'


def _hm(iso):
    try:
        return datetime.fromisoformat(iso).astimezone(ZoneInfo("Europe/Belgrade")).strftime("%H:%M")
    except Exception:
        return ""


def _examples(data):
    stories = (data or {}).get("stories") or []
    names = {s["id"]: s["name"] for s in (data or {}).get("sources") or []}
    both = [s for s in stories if s.get("split", {}).get("pro_government", 0) >= 2 and s.get("split", {}).get("critical", 0) >= 2]
    cov = max(both, key=lambda s: s.get("sources", 0), default=None)
    blinds = [s for s in stories if s.get("blindspot")]
    bl = max(blinds, key=lambda s: s.get("sources", 0), default=None)
    return cov, bl, names


def methodology_html(site, v, n_outlets, ai_model, data=None):
    url = f"{site}metodologija/"
    desc = "Kako Obe strane razvrstavaju medije, mere pokrivenost, pronalaze slepe tačke i grupišu vesti, i kako možete da osporite oznaku ili podatak."
    sources = [s for s in (data or {}).get("sources") or [] if not s.get("paused")]
    count = {k: sum(1 for s in sources if s.get("camp") == k) for k, *_ in CAMP_ORDER}
    total = sum(count.values()) or n_outlets
    cov, bl, names = _examples(data)

    # ---- 1. labels
    scale = "".join(f'<span style="flex:{count[k] or 1};background:{c}"></span>' for k, _, c, *_ in CAMP_ORDER)
    cards = ""
    for k, name, col, side, txt in CAMP_ORDER:
        tag = '<span class="tag on">Strana u poređenju</span>' if side else '<span class="tag">Prikazuje se, ne računa se u strane</span>'
        cards += (f'<div class="mt-camp" style="--c:{col}">{tag}<h3>{e(name)}<small>{count[k]} medija</small></h3>'
                  f'<p>{e(txt)}</p><div class="mt-logos">{_logos(sources, k)}</div></div>')

    # ---- 2. coverage example
    if cov:
        n = cov["sources"]
        first = min(cov["items"], key=lambda a: a["published"]) if cov.get("items") else None
        fn = f'{e(names.get(first["source"], first["source"]))}, {_hm(first["published"])}' if first else "—"
        legend = " · ".join(f'<span class="mt-pill" style="--c:{CAMP_COLOR[k]}">{e(CAMP_NAME[k])} {cov["split"][k]}</span>'
                            for k, *_ in CAMP_ORDER if cov["split"].get(k))
        cov_html = f'''<div class="mt-ex"><div class="lab"><span class="live"></span>Živi primer sa sajta</div>
<h4><a href="vest/{e(cov["id"])}/">{e(cov["headline"])}</a></h4>
{_bar(cov["split"], n)}
<p style="margin:10px 0 0;font-size:14px;line-height:2">{legend}</p>
<div class="mt-ann"><div><b>{n} medija</b>objavilo je ovu priču. Svaki medij se broji jednom.</div>
<div><b>{cov["split"].get("pro_government",0)} : {cov["split"].get("critical",0)}</b>Opozicija prema provladinim medijima.</div>
<div><b>Prvi</b>{fn}</div></div></div>'''
    else:
        cov_html = ""

    # ---- 3. blindspot example
    if bl:
        miss = bl["blindspot"]
        other = "critical" if miss == "pro_government" else "pro_government"
        rows = "".join(
            f'<div class="row{" zero" if k == miss else ""}"><span><span class="sw" style="--c:{CAMP_COLOR[k]}"></span>{e(CAMP_NAME[k])}</span><b>{bl["split"].get(k, 0)}</b></div>'
            for k in (other, miss))
        rest = bl["sources"] - bl["split"].get(other, 0) - bl["split"].get(miss, 0)
        if rest:
            rows += f'<div class="row"><span><span class="sw" style="--c:var(--mix)"></span>Ostali</span><b>{rest}</b></div>'
        bl_html = f'''<div class="mt-blind"><span class="stamp">Slepa tačka · živi primer</span>
<h4><a href="vest/{e(bl["id"])}/">{e(bl["headline"])}</a></h4>{rows}</div>'''
    else:
        bl_html = ""

    # ---- 4. ownership example
    own = next((s for s in sources if s.get("public_money") and s.get("owner")), None) or next((s for s in sources if s.get("owner")), None)
    n_own = sum(1 for s in sources if s.get("owner"))
    n_money = sum(1 for s in sources if s.get("public_money"))
    if own:
        money = (f'<dt>Javni novac</dt><dd>{e(own["public_money"])}'
                 + (f' <a href="{e(own["public_money_src"])}" target="_blank" rel="noopener">izvor</a>' if own.get("public_money_src") else "")
                 + "</dd>") if own.get("public_money") else ""
        own_html = f'''<dl><dt>Medij</dt><dd><b>{e(own["name"])}</b> · <span class="mt-pill" style="--c:{CAMP_COLOR.get(own["camp"], "var(--mix)")}">{e(CAMP_NAME.get(own["camp"], ""))}</span></dd>
<dt>Vlasnik</dt><dd>{e(own["owner"])}''' + (f' <a href="{e(own["owner_src"])}" target="_blank" rel="noopener">izvor</a>' if own.get("owner_src") else "") + f'''</dd>{money}</dl>'''
    else:
        own_html = ""

    idx = [("oznake", "Oznake medija"), ("pokrivenost", "Pokrivenost"), ("slepe-tacke", "Slepe tačke"), ("vlasnistvo", "Vlasništvo"),
           ("kako-radimo", "Od članka do priče"), ("ai", "AI sažeci"), ("ne-radimo", "Šta ne radimo"), ("osporavanje", "Osporavanje")]
    idx_html = "".join(f'<li><a href="metodologija/#{a}"><b>{i+1:02d}</b>{t}</a></li>' for i, (a, t) in enumerate(idx))

    body = f'''<style>{METH_CSS}</style><div class="wrap st"><header class="st-top"><a href="./"><img src="logo.svg" alt="Obe strane" width="174" height="40"></a>
<nav aria-label="Glavni meni"><a href="./">Naslovna</a><a href="./#/slepe-tacke">Slepe tačke</a><a href="./#/izvori">Izvori</a><a href="./#/o-nama">O nama</a></nav></header>
<article class="prose mt">
<h1>Metodologija</h1>
<p class="dek" style="font-size:21px">Pratimo {total} srpskih medija i stavljamo njihove naslove o istoj vesti jedne pored drugih. Ovde objašnjavamo kako delimo medije na strane, kako merimo pokrivenost i kada vest proglašavamo slepom tačkom.</p>
<ul class="mt-idx">{idx_html}</ul>

<section class="mt-sec"><h2 id="oznake"><span class="mt-no">01</span>Oznake medija</h2>
<p>Svaki medij ima jednu oznaku. Oznake se zasnivaju na javnim analizama medijske scene (CRTA, BIRN Media Ownership Monitor, Raskrikavanje) i na podacima o vlasništvu. Oznaka važi za medij kao celinu, ne za pojedinačni članak. To su procene koje proveravamo, a ne presude.</p>
<div class="mt-scale" aria-hidden="true">{scale}</div>
<div class="mt-scale-lg"><span>{total} medija koje pratimo</span><span>širina = broj medija u grupi</span></div>
<div class="mt-camps">{cards}</div>
<p>„Obe strane“ su <b>Opozicija</b> i <b>Provladini</b>. Javni servis, mediji između kategorija i međunarodni mediji prikazuju se uz svaku priču, ali se ne računaju ni na jednu stranu.</p>
<h3>Zašto su bivši provladini mediji sada „Opozicija“</h3>
<div class="mt-time"><div><b>Do 25. oktobra 2026.</b>Mediji poput Informera, Pinka i Novosti zastupali su vlast SNS-a. Zvali smo ih „provladini“, pa „režimski“.</div><i>→</i>
<div><b>Posle izbora</b>Ista grupa medija sada je uz opoziciju: <span class="mt-pill" style="--c:var(--pg)">Opozicija</span>. Bivši kritički mediji su <span class="mt-pill" style="--c:var(--cr)">Provladini</span>.</div></div>
<p>Oznaka opisuje uređivački pravac medija, a ne svaki njihov tekst. Redovno je preispitujemo. Oznaka, vlasnik i izvor podatka za svaki medij su na stranici <a href="./#/izvori">Izvori</a>.</p>
</section>

<section class="mt-sec"><h2 id="pokrivenost"><span class="mt-no">02</span>Pokrivenost</h2>
<p>Traka ispod svake priče pokazuje koliko je medija iz koje grupe objavilo vest. Brojimo medije, a ne članke: medij koji je objavio pet tekstova o istoj vesti računa se jednom. Zato traka pokazuje ko je o vesti uopšte pisao, a ne ko je pisao najviše.</p>
{cov_html}
</section>

<section class="mt-sec"><h2 id="slepe-tacke"><span class="mt-no">03</span>Slepe tačke</h2>
<p>Slepa tačka je vest koju je objavila samo jedna strana. Pravilo je jednostavno i isto za obe strane:</p>
<div class="mt-rules"><div>
<div class="mt-rule"><b class="n">1</b><span>Vest je objavilo <code>≥ 3</code> medija ukupno.</span></div>
<div class="mt-rule"><b class="n">2</b><span>Sa jedne strane ju je objavilo <code>≥ 2</code> medija.</span></div>
<div class="mt-rule"><b class="n">3</b><span>Sa druge strane: <code>0</code> medija.</span></div>
<div class="mt-rule"><b class="n">4</b><span>Mediji druge strane su u to vreme bili praćeni i objavljivali druge vesti. Tako kvar u prikupljanju ne izgleda kao prećutkivanje.</span></div>
</div>{bl_html}</div>
<p>Slepa tačka ne znači da je vest tačna ili važna, niti da ju je druga strana namerno prećutala. Znači samo da je čitalac te strane verovatno nije video. Sve trenutne slepe tačke su na stranici <a href="./#/slepe-tacke">Slepe tačke</a>.</p>
</section>

<section class="mt-sec"><h2 id="vlasnistvo"><span class="mt-no">04</span>Vlasništvo i javni novac</h2>
<p>Za {n_own} od {total} medija navodimo vlasnika, a za {n_money} i podatak o novcu iz javnih budžeta. Podatke uzimamo iz javnih izvora (State Media Monitor, CRTA, BIRN, Raskrikavanje) i uz svaki stavljamo link ka izvoru. Ne pišemo ništa što ne možemo da potkrepimo izvorom. Poslednja provera: novembar 2026.</p>
<div class="mt-own">{own_html}<div><p style="margin-top:0">Ovako izgleda zapis za svaki medij na stranici <a href="./#/izvori">Izvori</a>. Ako vlasnik nije poznat ili nije javan, to i piše.</p><p>Vlasništvo je odvojeno od oznake: dva medija istog vlasnika mogu imati različite oznake ako različito uređuju.</p></div></div>
</section>

<section class="mt-sec"><h2 id="kako-radimo"><span class="mt-no">05</span>Od članka do priče</h2>
<div class="mt-flow">
<div><b>Prikupljanje</b>Više puta dnevno čitamo RSS i naslovne strane. Čuvamo naslov, uvod, vreme i link. Sport i zabavu preskačemo.<strong>{n_outlets}</strong></div>
<div><b>Grupisanje</b>Program poredi reči u naslovima i uvodima, na ćirilici i latinici, i spaja članke o istom događaju objavljene u razmaku do 30 sati.<strong>30 h</strong></div>
<div><b>Prikaz</b>Priča se prikazuje kad je objave najmanje dva medija; za posebnu stranicu priče tražimo tri. Naslov priče je onaj najsličniji svim ostalima, iz bilo kog tabora.<strong>≥ 2</strong></div>
<div><b>Redosled</b>Priča je viša što je više medija prati i što je svežija: težina se prepolovi za svakih osam sati bez novog članka.<strong>8 h</strong></div>
</div>
</section>

<section class="mt-sec"><h2 id="ai"><span class="mt-no">06</span>AI sažeci</h2>
<p>Za najveće priče AI model ({e(ai_model)}) piše kratak neutralan sažetak i opis toga šta koja strana naglašava. Model dobija samo naslove i uvode članaka, uz uputstvo da ne ocenjuje ko je u pravu i da ne dodaje činjenice. Svaki takav tekst je označen i može da sadrži greške, pa je za tačan sadržaj uvek merodavan izvorni članak.</p>
</section>

<section class="mt-sec"><h2 id="ne-radimo"><span class="mt-no">07</span>Šta ne radimo</h2>
<div class="mt-not">
<div><b>Ne ocenjujemo tačnost</b>Ne dajemo medijima ocenu pouzdanosti i ne proveravamo činjenice. Za to postoje Raskrikavanje, Istinomer i FakeNews Tragač.</div>
<div><b>Ne kažemo ko je u pravu</b>Pokazujemo kako se ista vest prenosi. Zaključak je vaš.</div>
<div><b>Ne prenosimo članke</b>Prikazujemo naslov, kratak uvod, medij i link. Tekst i fotografije pripadaju medijima.</div>
</div>
<h3 id="ogranicenja">Ograničenja</h3>
<ul>
<li>Program grupiše vesti po rečima, pa ponekad spoji dve različite vesti ili razdvoji istu.</li>
<li>Neki mediji blokiraju automatsko čitanje. Te blokade ne zaobilazimo: takve medije pauziramo dok ne dobijemo RSS ili dozvolu redakcije.</li>
<li>Manji mediji objavljuju malo vesti, pa se ređe pojavljuju u pričama.</li>
<li>Oznake su grube: medij unutar grupe može o pojedinoj temi pisati drugačije od ostalih.</li>
</ul>
</section>

<section class="mt-sec"><h2 id="osporavanje"><span class="mt-no">08</span>Kako osporiti oznaku ili podatak</h2>
<div class="mt-call"><p>Mislite da je neki medij pogrešno svrstan, ili da je podatak o vlasniku netačan? Pošaljite nam izvor.</p><a class="btn" href="mailto:info@obestrane.rs">info@obestrane.rs</a></div>
<p>Možete i da otvorite prijavu na <a href="https://github.com/SrdjanKn/obe-strane/issues" target="_blank" rel="noopener">GitHubu</a>. Navedite medij i, ako možete, izvor koji pokazuje drugačije. Svaku primedbu čitamo; ako dokaz stoji, menjamo oznaku ili podatak i upisujemo izmenu na stranici <a href="./#/ispravke">Ispravke</a>. Sve izmene spiska medija vide se i u javnoj istoriji koda.</p>
</section>

<section class="mt-sec"><h2 id="merenje">Merenje posećenosti</h2>
<p>Da bismo videli koje se vesti i rubrike čitaju, koristimo Google Analytics, ali tek ako to prihvatite u poruci pri dnu stranice. Beležimo koju stranicu ste otvorili, otprilike odakle dolazite (država i uređaj) i koliko dugo ostajete. Ne beležimo ime, e-adresu ni sadržaj pretrage, a reklame i praćenje radi oglašavanja su isključeni. Podatke obrađuje Google. Ako odbijete, ništa se ne šalje. Izbor možete da promenite bilo kada: <button type="button" data-consent-open style="font:inherit;padding:2px 10px;border:1px solid currentColor;border-radius:4px;background:none;color:inherit;cursor:pointer">Promeni izbor</button></p>
<h2 id="brifing-posta">Jutarnji brifing e-poštom</h2>
<p>Ako se prijavite za brifing, vašu e-adresu čuva servis <a href="https://buttondown.com/" target="_blank" rel="noopener">Buttondown</a> i koristimo je samo da vam jednom dnevno pošaljemo brifing. Ne prodajemo je i ne delimo. Odjava je jednim klikom u dnu svake poruke, a adresu možete da obrišete i tako što nam pišete na <a href="mailto:info@obestrane.rs">info@obestrane.rs</a>.</p>
<h2 id="projekat">O projektu</h2>
<p>Projekat je nezavisan, neprofitan i u fazi prototipa. Kod je javan na <a href="https://github.com/SrdjanKn/obe-strane" target="_blank" rel="noopener">GitHubu</a>, pa svako može da proveri kako radi. Tekst poslednji put izmenjen: {METHOD_UPDATED}</p>
</section>
</article></div>'''

    ld = ldjson({"@context": "https://schema.org", "@type": "WebPage", "@id": url, "url": url, "name": "Metodologija", "description": desc,
                 "inLanguage": "sr-Latn", "isPartOf": {"@type": "WebSite", "name": "Obe strane", "url": site}})
    return f'''<!DOCTYPE html>
<html lang="sr">
<head>
<meta charset="utf-8">
<base href="../">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Metodologija: kako razvrstavamo medije i grupišemo vesti | Obe strane</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Obe strane">
<meta property="og:locale" content="sr_RS">
<meta property="og:title" content="Metodologija | Obe strane">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{site}og/default.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Metodologija | Obe strane">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{site}og/default.png">
{head_shared()}
<link rel="stylesheet" href="app.css?v={v["css"]}">
<script src="analytics.js?v={v["an"]}"></script>
{ld}
</head>
<body>
<div id="app">{body}</div>
</body>
</html>
'''


# ---------------------------------------------------------------- front page, sitemap, robots

def between(text, tag, new):
    """Replace what sits between <!--tag--> and <!--/tag--> (so running this twice changes nothing)."""
    return re.sub(rf"(<!--{tag}-->).*?(<!--/{tag}-->)", lambda m: m.group(1) + new + m.group(2), text, flags=re.S)


def stamp_index(site, recs, v):
    p = SITE / "index.html"
    t = p.read_text(encoding="utf-8")
    desc = "Ista vest, dve strane. Uporedite kako je prenose opozicioni i provladini mediji – i šta jedna strana prećuti."
    img = f"{site}og/default.png"
    head = f'''
<link rel="canonical" href="{site}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Obe strane">
<meta property="og:locale" content="sr_RS">
<meta property="og:title" content="Obe strane — ista vest, dve strane">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{site}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Obe strane — ista vest, dve strane">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{img}">
{ldjson({"@context": "https://schema.org", "@type": "WebSite", "name": "Obe strane", "url": site, "inLanguage": "sr-Latn",
         "description": desc})}
'''
    t = between(t, "seo", head)
    lis = "".join(f'<li><a href="vest/{r["id"]}/">{e(r["headline"])}</a></li>' for r, live, _ in recs if live)[:60000]
    nos = (f'<noscript><main style="max-width:760px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif">'
           f'<h1>Obe strane — ista vest, dve strane</h1><p>{e(desc)}</p><ul>{lis}</ul></main></noscript>')
    t = between(t, "nos", nos)
    t = re.sub(r"app\.css\?v=\w+", f"app.css?v={v['css']}", t)
    t = re.sub(r"app\.js\?v=\w+", f"app.js?v={v['js']}", t)
    t = re.sub(r"analytics\.js\?v=\w+", f"analytics.js?v={v['an']}", t)
    p.write_text(t, encoding="utf-8")


def sitemap(site, recs, topics=None):
    today = f"{datetime.now(timezone.utc):%Y-%m-%d}"
    urls = [f"<url><loc>{site}</loc><lastmod>{today}</lastmod></url>", f"<url><loc>{site}metodologija/</loc><lastmod>{today}</lastmod></url>", f"<url><loc>{site}izbori/</loc><lastmod>{today}</lastmod></url>"]
    urls += [f"<url><loc>{site}{k}/</loc><lastmod>{today}</lastmod></url>" for k in TOOLS if k not in ("ton",)]
    urls += [f"<url><loc>{site}rubrika/{plain_slug(x)}/</loc><lastmod>{today}</lastmod></url>" for x in SECTIONS]
    urls += [f"<url><loc>{site}tema/{t['slug']}/</loc><lastmod>{today}</lastmod></url>" for t in (topics or [])]
    urls += [f"<url><loc>{site}vest/{r['id']}/</loc><lastmod>{ls[:10]}</lastmod></url>" for r, live, ls in recs if live]
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(urls) + "\n</urlset>\n")


def not_found(site, v):
    return f'''<!DOCTYPE html>
<html lang="sr"><head><meta charset="utf-8"><base href="{site}"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Stranica nije pronađena | Obe strane</title>
{head_shared()}
<link rel="stylesheet" href="app.css?v={v["css"]}">
<script src="analytics.js?v={v["an"]}"></script></head>
<body><div class="wrap st"><header class="st-top"><a href="./"><img src="logo.svg" alt="Obe strane" width="174" height="40"></a></header>
<h1>Ova stranica ne postoji</h1><p class="st-lead">Vest je možda stara, ili je adresa pogrešna. Najnovije vesti su na <a href="./">naslovnoj</a>.</p></div></body></html>
'''


# ---------------------------------------------------------------- entry point

def route_html(site, v, path, route, title, desc, img=None):
    """A real address for a page of the app (/izbori/, /tema/<slug>/, /rubrika/<slug>/ ...): its own title, description and share card;
    the app draws the page from data.js, starting from `route`."""
    depth = len(path.strip("/").split("/"))
    url, img = f"{site}{path}", img or f"{site}og/default.png"
    return f'''<!DOCTYPE html>
<html lang="sr">
<head>
<meta charset="utf-8">
<base href="{"../" * depth}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Obe strane">
<meta property="og:locale" content="sr_RS">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{img}">
{head_shared()}
<link rel="stylesheet" href="app.css?v={v["css"]}">
<script src="analytics.js?v={v["an"]}"></script>
</head>
<body>
<div id="app"><div class="wrap"><h1>{e(title.rsplit(" – ", 1)[0])}</h1><p>{e(desc)}</p><noscript><p>Za prikaz podataka potreban je JavaScript.</p></noscript></div></div>
<script>window.__ROUTE = {json.dumps(route, ensure_ascii=False)};</script>
<script>document.write('<script src="data.js?t=' + Math.floor(Date.now() / 60000) + '"><\\/script>');</script>
<script src="app.js?v={v["js"]}"></script>
</body>
</html>
'''


SECTIONS = ["Politika", "Društvo", "Hronika", "Ekonomija", "Svet", "Region", "Kultura"]
TOOLS = {
    "slepe-tacke": ("Slepe tačke: šta je objavila samo jedna strana", "Vesti koje je objavila samo jedna strana, dok je druga prećutala. Opozicioni i provladini mediji, uporedo."),
    "brifing": ("Jutarnji brifing", "Najvažnije vesti dana i kako su ih preneli opozicioni i provladini mediji."),
    "izvori": ("Izvori: koje medije pratimo", "Svi mediji koje Obe strane prati, kako su razvrstani i na osnovu čega."),
    "najrazlicitije": ("Ista vest, različiti naslovi", "Vesti koje su opozicioni i provladini mediji naslovili najrazličitije."),
    "reci": ("Reči koje biraju", "Koje reči u naslovima češće biraju opozicioni, a koje provladini mediji."),
    "ton": ("Kako se menja ton", "Kako se ton naslova menja kroz vreme, po grupama medija."),
}


def plain_slug(t):
    t = latin(t).lower().replace("đ", "dj")
    t = "".join(c for c in __import__("unicodedata").normalize("NFD", t) if not __import__("unicodedata").combining(c))
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def route_pages(site, v, data):
    """All pages of the app that have a clean address: [(path, html)]."""
    out = []
    izb = ("Izbori 2026: ko o kome piše – Obe strane",
           "Predsednički izbori 27. decembra 2026. Svakog dana brojimo koliko mediji pišu o kojem kandidatu, koje strane to rade i šta kandidati kažu. Bez anketa, bez prognoza.")
    out.append(("izbori/", "izbori", izb[0], izb[1], f"{site}og/izbori-nedelja-x.png"))
    for k, (t, d) in TOOLS.items():
        out.append((f"{k}/", k, f"{t} – Obe strane", d, None))
    for sec in SECTIONS:
        out.append((f"rubrika/{plain_slug(sec)}/", f"rubrika/{sec}", f"{sec} – Obe strane", f"{sec}: vesti koje je preneo bar jedan opozicioni i jedan provladini medij, uporedo.", None))
    for t in data.get("topics") or []:
        out.append((f"tema/{t['slug']}/", f"tema/{t['slug']}", f"{t['name']} – Obe strane", f"{t['name']}: kako o toj temi pišu opozicioni i provladini mediji. {t['stories']} priča.", None))
    return [(p, route_html(site, v, p, r, ti, de, im)) for p, r, ti, de, im in out]


def build(con, data):
    site = site_url()
    v = {"css": stamp("app.css"), "js": stamp("app.js"), "an": stamp("analytics.js")}
    recs = keep(con, data)
    shutil.rmtree(SITE / "vest", ignore_errors=True)
    (SITE / "vest").mkdir(parents=True)
    (SITE / "og").mkdir(parents=True, exist_ok=True)      # kept between runs (Actions cache): old stories never change, so their cards are reused
    ver = SITE / "og" / ".card-version"
    if not ver.exists() or ver.read_text() != CARD_VERSION:   # the card design changed: draw everything again
        for f in (SITE / "og").glob("*.png"):
            f.unlink()
        ver.write_text(CARD_VERSION)
    # Size budget: GitHub Pages refuses sites above 1 GB, and ~16k stories x 180 KB cards had grown the site to 2.8 GB.
    # Only live stories get a full card with artwork (~180 KB). Stories seen in the last two days get a plain card (~15 KB).
    # Older stories have no card of their own and use og/default.png.
    keep_ids = {rec["id"] for rec, _, _ in recs}
    for f in (SITE / "og").glob("*.png"):
        if f.stem not in ("default", "izbori-nedelja", "izbori-nedelja-x") and f.stem not in keep_ids:
            f.unlink()
    host = re.sub(r"^https?://", "", site).rstrip("/")
    recent = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
    for rec, live, last_seen in recs:
        d = SITE / "vest" / rec["id"]
        d.mkdir()
        cardf = SITE / "og" / f"{rec['id']}.png"
        if live:
            cardf.write_bytes(card(rec["headline"], rec["split"], rec["n"], rec["blind"], host=host, art=art_for(rec)))
        elif last_seen >= recent:
            if not cardf.exists() or cardf.stat().st_size > 60_000:     # an old card with artwork is redrawn small
                cardf.write_bytes(card(rec["headline"], rec["split"], rec["n"], rec["blind"], host=host, art=None))
        elif cardf.exists():
            cardf.unlink()
        (d / "index.html").write_text(story_html(rec, live, site, v), encoding="utf-8")
    (SITE / "og" / "default.png").write_bytes((ASSETS / "og-default.png").read_bytes())   # static branded card, designed by hand
    for name, tall in (("izbori-nedelja", True), ("izbori-nedelja-x", False)):   # weekly election card, redrawn on every build
        try:
            png = week_card(data.get("election") or {}, tall, host)
            if png:
                (SITE / "og" / f"{name}.png").write_bytes(png)
        except Exception as ex:
            print("  week card not drawn:", ex)
    stamp_index(site, recs, v)
    for d_ in ("tema", "rubrika"):
        shutil.rmtree(SITE / d_, ignore_errors=True)
    for path, htm in route_pages(site, v, data):
        f = SITE / path / "index.html"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(htm, encoding="utf-8")
    (SITE / "metodologija").mkdir(exist_ok=True)
    n_out = sum(1 for x in data["sources"] if not x.get("paused"))
    (SITE / "metodologija" / "index.html").write_text(methodology_html(site, v, n_out, data.get("ai_model") or "Claude", data), encoding="utf-8")
    (SITE / "sitemap.xml").write_text(sitemap(site, recs, data.get("topics")), encoding="utf-8")
    (SITE / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {site}sitemap.xml\n", encoding="utf-8")
    (SITE / "404.html").write_text(not_found(site, v), encoding="utf-8")
    print(f"SEO: {len(recs)} story pages ({sum(1 for _, l, _ in recs if l)} live), share images, sitemap, robots  [{site}]")
