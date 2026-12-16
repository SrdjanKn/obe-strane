#!/usr/bin/env python3
"""Instagram posts for Obe strane: carousel (1080x1350), story (1080x1920) and reel (1080x1920 mp4).

    python3 social.py <story_id> [outdir]     render one story into outdir (default: social_out/<id>/)

Carousel slides (4:5, fills more of the feed than the old 1.9:1 cards):
    1 cover   full-bleed illustration, tags over it, headline under it, coverage bar
    2 opozicioni    outlet logo + its headline as a quote
    3 provladini  outlet logo + its headline as a quote
    4 pokrivenost the split in numbers + one sentence
    5 CTA
Story: one 9:16 frame.  Reel: 3 frames cross-faded with a slow zoom (ffmpeg), no audio.
"""
import os, base64, html, json, re, subprocess, sys
from pathlib import Path

import seo

ROOT = Path(__file__).parent
SITE = ROOT / "site"
RED, BLUE, YEL, INK, PAPER = "#D0021B", "#0057B8", "#F5B800", "#111111", "#EEEBE5"
FONT = ROOT / "assets" / "fonts"


def load():
    t = (SITE / "data.js").read_text()
    return json.loads(t[t.index("{"): t.rindex("}") + 1])

def data_uri(path):
    p = Path(str(path).split("?")[0])
    mime = {"svg": "image/svg+xml", "webp": "image/webp", "png": "image/png", "jpg": "image/jpeg"}[p.suffix[1:]]
    return f"data:{mime};base64," + base64.b64encode(p.read_bytes()).decode()


def font_uri(n):
    return "data:font/ttf;base64," + base64.b64encode((FONT / n).read_bytes()).decode()


CSS = f"""
@font-face{{font-family:SS;font-weight:700;src:url({font_uri('SourceSans3-Bold.ttf')})}}
@font-face{{font-family:SS;font-weight:400;src:url({font_uri('SourceSans3-Regular.ttf')})}}
*{{box-sizing:border-box;margin:0}}
body{{font-family:SS,'Source Sans 3',sans-serif;color:{INK};-webkit-font-smoothing:antialiased}}
.s{{position:relative;width:1080px;overflow:hidden;background:{INK};color:#fff}}
.f{{height:1350px}} .st{{height:1920px}}
.brand{{display:flex;align-items:center;gap:14px;font-weight:700;font-size:34px;letter-spacing:.2px}}
.brand i{{width:16px;height:16px;border-radius:50%;background:{YEL};display:block}}
.chips{{display:flex;gap:12px;flex-wrap:wrap}}
.chip{{background:#fff;color:{INK};font-weight:700;font-size:28px;padding:9px 20px;border-radius:8px}}
.chip.y{{background:{YEL}}}
.bar{{display:flex;height:34px;border-radius:6px;overflow:hidden;background:#444}}
.bar b{{display:block;height:100%}}
.lg{{display:flex;justify-content:space-between;font-weight:700;font-size:30px;margin-top:14px}}
.logo{{background:#fff;border-radius:14px;padding:0;display:flex;align-items:center;justify-content:center;overflow:hidden}}
.logo img{{display:block;width:100%;height:100%;object-fit:contain}}
"""


def bar(p, o, c, h=34):
    n = max(p + o + c, 1)
    return (f'<div class="bar" style="height:{h}px"><b style="width:{p/n*100:.1f}%;background:{RED}"></b>'
            f'<b style="width:{o/n*100:.1f}%;background:#d9d6cf"></b><b style="width:{c/n*100:.1f}%;background:{BLUE}"></b></div>')


def legend(p, o, c):
    n = max(p + o + c, 1)
    return (f'<div class="lg"><span style="color:#ff6b78">Opozicija {round(p/n*100)}%</span>'
            f'<span style="color:#cfcac0">Ostali {round(o/n*100)}%</span>'
            f'<span style="color:#6fb0ff">Provladini {round(c/n*100)}%</span></div>')


def cover(rec, art, tag, size="f"):
    p, c, o, n, _ = seo.coverage(rec)
    top = "58%" if size == "f" else "56%"
    L = len(rec["headline"])
    hs = (96 if L < 55 else 84 if L < 80 else 72) if size == "f" else 88
    chips = f'<span class="chip y">{html.escape(tag)}</span>' if tag else ""
    chips += f'<span class="chip">{html.escape(rec.get("section") or "Vesti")}</span><span class="chip">{n} izvora</span>'
    return f"""<div class="s {size}">
<img src="{data_uri(art)}" style="position:absolute;left:0;top:0;width:100%;height:{top};object-fit:cover">
<div style="position:absolute;left:0;top:0;right:0;height:200px;background:linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,0))"></div><div style="position:absolute;left:48px;top:44px" class="brand"><i></i>obe strane</div>
<div style="position:absolute;left:48px;top:calc({top} - 78px)" class="chips">{chips}</div>
<div style="position:absolute;left:0;right:0;top:{top};bottom:0;padding:40px 52px 44px;display:flex;flex-direction:column;justify-content:space-between">
 <div style="font-weight:700;font-size:{hs}px;line-height:1.04">{html.escape(rec['headline'])}</div>
 <div>{bar(p, o, c)}{legend(p, o, c)}</div>
</div></div>"""


def quote(rec, camp, item, src, label, color, size="f", note=""):
    logo = SITE / src["logo"].split("?")[0]
    L = len(item["title"])
    qs = 100 if L < 50 else 88 if L < 80 else 76 if L < 120 else 64
    return f"""<div class="s {size}" style="background:{PAPER};color:{INK}">
<div style="position:absolute;left:0;right:0;top:0;height:18px;background:{color}"></div>
<div style="position:absolute;left:56px;top:62px" class="brand"><i></i>obe strane</div>
<div style="position:absolute;left:56px;right:56px;top:170px">
 <div style="font-weight:700;font-size:44px;color:{color};padding-bottom:14px;border-bottom:5px solid {color}">{label}</div>
 <div style="display:flex;align-items:center;gap:26px;margin-top:44px">
  <div class="logo" style="width:150px;height:150px;box-shadow:0 0 0 3px #111 inset"><img src="{data_uri(logo)}"></div>
  <div style="font-weight:700;font-size:64px">{html.escape(src['name'])}</div></div>
 <div style="font-size:200px;line-height:.7;font-weight:700;color:{color};margin-top:56px;height:90px">“</div>
 <div style="font-weight:700;font-size:{qs}px;line-height:1.08;margin-top:10px">{html.escape(item['title'])}</div>
</div>
<div style="position:absolute;left:56px;right:56px;bottom:56px;font-size:32px;color:#555">{html.escape(note)}Naslov kako ga je objavio medij. Priča: {html.escape(rec['headline'])}</div>
</div>"""


def numbers(rec, size="f"):
    p, c, o, n, sentence = seo.coverage(rec)
    def big(v, lab, col):
        return f'<div style="flex:1"><div style="font-weight:700;font-size:190px;line-height:.9;color:{col}">{v}</div><div style="font-size:42px;font-weight:700;margin-top:6px">{lab}</div></div>'
    return f"""<div class="s {size}">
<div style="position:absolute;left:56px;top:62px" class="brand"><i></i>obe strane</div>
<div style="position:absolute;left:56px;right:56px;top:200px">
 <div style="font-weight:700;font-size:62px;line-height:1.05">Ko je ovo pokrio?</div>
 <div style="display:flex;gap:30px;margin-top:70px">{big(p, 'opozicionih medija', '#ff6b78')}{big(o, 'ostalih', '#d9d6cf')}{big(c, 'provladinih medija', '#6fb0ff')}</div>
 <div style="margin-top:80px">{bar(p, o, c, 54)}</div>
 <div style="font-size:48px;line-height:1.2;margin-top:70px;color:#e8e4da">{html.escape(sentence)}</div>
</div></div>"""


def cta(size="f"):
    return f"""<div class="s {size}" style="background:{YEL};color:{INK}">
<div style="position:absolute;left:56px;top:62px" class="brand"><i style="background:{INK}"></i>obe strane</div>
<div style="position:absolute;left:56px;right:56px;top:300px;font-weight:700;font-size:112px;line-height:1">Ista vest.<br>Dve strane.</div>
<div style="position:absolute;left:56px;right:56px;top:690px;font-size:52px;line-height:1.2">Uporedi kako je istu vest preneo svaki medij i šta je ko prećutao.</div>
<div style="position:absolute;left:56px;right:56px;bottom:90px;background:{INK};color:#fff;border-radius:16px;padding:34px 40px;font-weight:700;font-size:54px">obestrane.rs<div style="font-weight:400;font-size:36px;color:#cfcac0;margin-top:6px">Link je u biografiji</div></div>
</div>"""


def story_frame(rec, art):
    """9:16: art full-bleed, headline over a dark fade, coverage bar, 'celu priču' sticker area left free for Instagram's link sticker."""
    p, c, o, n, _ = seo.coverage(rec)
    return f"""<div class="s st">
<img src="{data_uri(art)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.45) 0,rgba(0,0,0,0) 22%,rgba(0,0,0,0) 38%,rgba(10,10,10,.92) 66%,#0a0a0a 100%)"></div>
<div style="position:absolute;left:56px;top:120px" class="brand"><i></i>obe strane</div>
<div style="position:absolute;left:56px;right:56px;top:1010px">
 <div class="chips" style="margin-bottom:28px"><span class="chip y">{html.escape(rec.get('section') or 'Vesti')}</span><span class="chip">{n} izvora</span></div>
 <div style="font-weight:700;font-size:92px;line-height:1.03">{html.escape(rec['headline'])}</div>
 <div style="margin-top:46px">{bar(p, o, c, 40)}{legend(p, o, c)}</div>
</div></div>"""


def story_quotes(rec, item_p, src_p, item_c, src_c):
    def row(label, color, item, src):
        return f"""<div style="margin-top:56px"><div style="font-weight:700;font-size:46px;color:{color}">{label}</div>
<div style="display:flex;gap:24px;align-items:flex-start;margin-top:20px"><div class="logo" style="width:110px;height:110px;flex:none"><img src="{data_uri(SITE / src['logo'])}"></div>
<div><div style="font-weight:700;font-size:40px;color:#aaa">{html.escape(src['name'])}</div><div style="font-weight:700;font-size:58px;line-height:1.08;margin-top:6px">“{html.escape(item['title'])}”</div></div></div></div>"""
    return f"""<div class="s st" style="background:#0a0a0a">
<div style="position:absolute;left:56px;top:120px" class="brand"><i></i>obe strane</div>
<div style="position:absolute;left:56px;right:56px;top:300px"><div style="font-weight:700;font-size:80px;line-height:1.04;color:{YEL}">Isti događaj, dva naslova</div>
{row('Opozicioni mediji', '#ff6b78', item_p, src_p)}{row('Provladini mediji', '#6fb0ff', item_c, src_c)}</div></div>"""


def pick(rec, sources, camp):
    """The outlet of this camp with a headline; prefers outlets with a logo file and the longest, most specific title."""
    best = None
    for it in rec["items"]:
        s = sources.get(it["source"])
        if not s or s["camp"] != camp or not (SITE / s["logo"].split("?")[0]).exists():
            continue
        title = it["title"]
        if title.isupper():
            title = title.capitalize()
        k = (len(title) < 140, len(title))
        if best is None or k > best[0]:
            best = (k, {**it, "title": title}, s)
    return (best[1], best[2]) if best else (None, None)


def render(htmls, outdir, names, height):
    from playwright.sync_api import sync_playwright
    outdir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page(viewport={"width": 1080, "height": height})
        for h, n in zip(htmls, names):
            pg.set_content(f"<style>{CSS}</style>{h}")
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(outdir / n), clip={"x": 0, "y": 0, "width": 1080, "height": height})
        b.close()


def reel(frames, out, secs=3.2):
    """Cross-faded slideshow with a slow push-in, 1080x1920, 30 fps, silent."""
    cmd = ["ffmpeg", "-y", "-loglevel", "error"]
    for f in frames:
        cmd += ["-loop", "1", "-t", str(secs + 0.6), "-i", str(f)]
    n = len(frames)
    parts, last = [], None
    for i in range(n):
        parts.append(f"[{i}:v]scale=1188:2112,zoompan=z='1+0.0009*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,setsar=1,format=yuv420p[v{i}]")
    last = "v0"
    for i in range(1, n):
        parts.append(f"[{last}][v{i}]xfade=transition=fade:duration=0.5:offset={i*secs-0.1:.2f}[x{i}]")
        last = f"x{i}"
    cmd += ["-filter_complex", ";".join(parts), "-map", f"[{last}]", "-t", str(n * secs), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)]
    subprocess.run(cmd, check=True)


def build(story_id, outdir=None, tag=""):
    d = load()
    src = {s["id"]: s for s in d["sources"]}
    rec = next(s for s in d["stories"] if s["id"] == story_id)
    rec = {**rec, "split": rec["split"] if isinstance(rec["split"], dict) else json.loads(rec["split"]), "n": int(rec["sources"])}
    art = Path(os.environ["ART_FILE"]) if os.environ.get("ART_FILE") else seo.art_for(rec)
    out = Path(outdir or ROOT / "social_out" / story_id)
    ip, sp = pick(rec, src, "pro_government")
    ic, sc = pick(rec, src, "critical")
    slides = [cover(rec, art, tag)]
    if ip: slides.append(quote(rec, "pro_government", ip, sp, "Iz opozicionih medija", RED))
    if ic: slides.append(quote(rec, "critical", ic, sc, "Iz provladinih medija", BLUE))
    slides += [numbers(rec), cta()]
    render(slides, out, [f"slajd-{i+1}.png" for i in range(len(slides))], 1350)
    st = [story_frame(rec, art)]
    if ip and ic: st.append(story_quotes(rec, ip, sp, ic, sc))
    st.append(cta("st"))
    render(st, out, [f"story-{i+1}.png" for i in range(len(st))], 1920)
    reel([out / f"story-{i+1}.png" for i in range(len(st))], out / "reel.mp4")
    return out


if __name__ == "__main__":
    print(build(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None, tag="Slepa tačka" if "--slepa" in sys.argv else ""))
