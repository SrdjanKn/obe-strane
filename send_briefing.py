#!/usr/bin/env python3
"""Send the morning briefing by e-mail through Buttondown.

Reads the live site data (the same briefing the site shows at #/brifing), builds one e-mail and posts it to Buttondown.
  BUTTONDOWN_API_KEY   Buttondown -> Settings -> API (GitHub secret). Without it the script only writes a preview.
  BRIEFING_STATUS      "draft" (default: Buttondown keeps it, nothing is sent) or "about_to_send" (sends to everyone)
  BRIEFING_PAUSE       optional "start/end" in Belgrade time: no e-mail inside it (default below). Set it to "" to turn the pause off.
  python3 send_briefing.py --file site/data.js --preview out.html     # local test, nothing is sent
The site freezes the day's briefing at its first update after 07:00 and that update needs up to ~30 min to build and publish, so this
runs every 30 min between 08:00 and 10:59 Belgrade time: it sends once, as soon as today's briefing is live, and skips when Buttondown
already has today's e-mail (anything that is not a draft). --force skips the time and day checks."""
import argparse, json, os, re, sys, urllib.request
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from seo import e, latin, relabel, clip, form                      # same text helpers the site pages use
from collector import belgrade_now

SITE = os.environ.get("SITE_URL", "https://www.obestrane.rs/").rstrip("/") + "/"
MONTHS = ["januar", "februar", "mart", "april", "maj", "jun", "jul", "avgust", "septembar", "oktobar", "novembar", "decembar"]
PAUSE = "2026-12-25T00:00/2026-12-28T00:00"   # election weekend: no briefing Sat Dec 26 or Sun Dec 27, sending again Mon Dec 28
# One-off editor's note shown above the stories on the given briefing day only (HTML, written by hand). Empty dict = no note.
NOTE = {
    "2026-12-28": (
        '<p style="margin:0 0 12px;font-size:17px;line-height:1.5;color:#121212"><b>Radomir Saičić je izabran za predsednika Srbije u prvom krugu.</b> '
        'Prema preliminarnim rezultatima Republičke izborne komisije, na osnovu 50,39 odsto obrađenih biračkih mesta, Saičić je osvojio 82,75 odsto glasova, '
        'Ivica Dačić 9,68 odsto, a Bogoljub Karić 4,65 odsto. Do 18 časova glasalo je 30,17 odsto upisanih birača.</p>'
        '<p style="margin:0 0 24px;font-size:16px;line-height:1.5;color:#121212">Izbornu noć su obe strane pratile kroz čestitke novom predsedniku. '
        'Opozicioni mediji su više pisali o čestitkama iz Republike Srpske i Crne Gore i o Saičićevoj biografiji, a provladini o njegovim programskim porukama '
        'i o malom broju kandidata. Izjave Ane Brnabić, Zorane Mihajlović i Vladimira Vuletića da mala izlaznost slabi rezultat preneli su samo opozicioni mediji.</p>'),
}
DAYS = ["ponedeljak", "utorak", "sreda", "četvrtak", "petak", "subota", "nedelja"]


def load(src):
    raw = Path(src).read_text(encoding="utf-8") if not src.startswith("http") else \
        urllib.request.urlopen(urllib.request.Request(src, headers={"User-Agent": "obe-strane-briefing"}), timeout=30).read().decode("utf-8")
    return json.loads(re.sub(r"^window\.NEWS_DATA\s*=\s*|;\s*$", "", raw.strip()))


def link(s, live_ids):
    return f"{SITE}vest/{s['id']}/" if s["id"] in live_ids and s["sources"] >= 3 else f"{SITE}#/brifing"


FONT = "'Source Sans 3','Source Sans Pro',Helvetica,Arial,sans-serif"      # the site's own font; mail apps without web fonts fall back to Helvetica/Arial
META = "Inter,Helvetica,Arial,sans-serif"


def image_url(s):
    """Same illustration the site shows for the story (portrait, topic or section art), as a JPEG made for e-mail."""
    from seo import art_for
    p = art_for({"headline": latin(s["headline"]), "section": s.get("section") or "Vesti", "id": s["id"]})
    name = f"{p.parent.name}-{p.stem}.jpg"
    if not (Path(__file__).parent / "site" / "img" / "mail" / name).exists():    # no e-mail copy yet (run make_mail_images.py): no picture
        return None
    return f"{SITE}img/mail/{name}"


def story_html(s, n, live_ids, blind=False):
    ai = s.get("ai") or {}
    head = latin(s["headline"])
    lead = relabel(latin(ai.get("ukratko") or s.get("summary") or ""))
    sides = ""
    for key, label, color in (("provladini", "Opozicioni mediji", "#c40d22"), ("kriticki", "Provladini mediji", "#0b5bb5")):
        if ai.get(key):
            sides += f'<p style="margin:6px 0;font-size:15px;line-height:1.5"><b style="color:{color}">{label}:</b> {e(relabel(latin(ai[key])))}</p>'
    if not sides:                                           # no AI text: show the outlets' own first headlines
        for key, label, color in (("pg", "Opozicioni mediji", "#c40d22"), ("cr", "Provladini mediji", "#0b5bb5")):
            if s.get(key):
                sides += f'<p style="margin:6px 0;font-size:15px;line-height:1.5"><b style="color:{color}">{label}:</b> „{e(latin(s[key]["title"]))}“</p>'
    split = s.get("split", {})
    p, c, tot = split.get("pro_government", 0), split.get("critical", 0), s.get("sources", 0)
    cov = f'{tot} {form(tot, "medij")} · {p} {form(p, "pro_government")} · {c} {form(c, "critical")}'
    href = link(s, live_ids)
    src = image_url(s)
    pic = (f'<a href="{href}"><img src="{src}" width="600" alt="" style="display:block;border:0;width:100%;max-width:600px;height:auto;'
           f'border-radius:6px;margin:0 0 12px"></a>') if src else ""     # one picture on top, full width: no side-by-side table (broke on phones)
    return (f'<div style="margin:0 0 28px;padding-bottom:24px;border-bottom:1px solid #ddd">{pic}'
            f'<div style="font-family:{META};font-size:12px;color:#666;margin:0 0 6px">{n}. {e(s.get("section", ""))} · {cov}</div>'
            f'<h2 style="margin:0 0 10px;font-family:{FONT};font-size:{"25" if n == 1 else "22"}px;line-height:1.22;font-weight:700;color:#121212">'
            f'<span style="color:#121212;text-decoration:none">{e(head)}</span></h2>'
            f'<p style="margin:0 0 10px;font-size:16px;line-height:1.5;color:#121212">{e(clip(lead, 300))}</p>{sides}'
            f'<p style="margin:10px 0 0;font-family:{META};font-size:13px"><a href="{href}" style="color:#444;text-decoration:underline">Uporedi izvore</a></p></div>')


def build(data):
    b = data.get("briefing")
    if not b:
        return None, None, None
    live_ids = {s["id"] for s in data.get("stories", [])}
    d = datetime.fromisoformat(b["day"])
    date = f'{DAYS[d.weekday()]}, {d.day}. {MONTHS[d.month - 1]}'
    stories, blinds = b.get("stories", []), b.get("blindspots", [])
    body = "".join(story_html(s, i + 1, live_ids) for i, s in enumerate(stories))
    if blinds:
        body += (f'<h2 style="margin:30px 0 6px;font-family:{FONT};font-size:24px;color:#b36b00">Prećutano</h2>'
                 f'<p style="margin:0 0 16px;font-size:14px;color:#666">Vesti koje je objavila samo jedna strana.</p>')
        body += "".join(story_html(s, len(stories) + i + 1, live_ids, True) for i, s in enumerate(blinds))
    html_ = (f'<style>@import url("https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&family=Inter:wght@500&display=swap");</style>'
             f'<div style="font-family:{FONT};color:#121212;max-width:600px;margin:0 auto">'
             f'<p style="margin:0 0 2px;font-family:{META};font-size:13px;color:#666">Jutarnji brifing · {e(date)}</p>'
             f'<h1 style="margin:0 0 22px;font-family:{FONT};font-size:34px;line-height:1.1;font-weight:700;letter-spacing:-.01em">Obe strane u 5 minuta</h1>{NOTE.get(b["day"], "")}{body}'
             f'<p style="font-family:{META};font-size:12px;color:#777;line-height:1.5">Ilustracije: Obe strane. Sažetke i opise uokviravanja piše AI model na osnovu naslova i uvoda članaka i mogu da sadrže greške. '
             f'<a href="{SITE}metodologija/" style="color:#777">Kako radimo</a>. Vesti tokom dana: <a href="{SITE}" style="color:#777">obestrane.rs</a>.</p></div>')
    top = latin(stories[0]["headline"]) if stories else "Vesti dana"
    return f"Obe strane, {date}: {clip(top, 70)}", html_, b["day"]


def paused(now):
    w = os.environ.get("BRIEFING_PAUSE", PAUSE)
    if not w:
        return False
    a, b = (datetime.fromisoformat(x) for x in w.split("/"))
    return a <= now.replace(tzinfo=None) < b


def already_sent(key, subject):
    """True when Buttondown already holds a non-draft e-mail with this subject (so a later cron run does not send it twice)."""
    try:
        req = urllib.request.Request("https://api.buttondown.com/v1/emails", headers={"Authorization": f"Token {key}", "User-Agent": "obe-strane-briefing", "X-Buttondown-Live-Dangerously": "true"})
        with urllib.request.urlopen(req, timeout=30) as r:
            items = json.load(r).get("results", [])
        return any(i.get("subject") == subject and i.get("status") != "draft" for i in items)
    except Exception as ex:                                 # cannot tell: send anyway (a missed briefing is worse than a rare duplicate)
        print(f"Could not check for an earlier send ({ex}); continuing.")
        return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default=SITE + "data.js")
    ap.add_argument("--preview")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    now = belgrade_now()
    if not a.force and not a.preview and paused(now):
        print(f"Paused ({now:%Y-%m-%d %H:%M} Belgrade): no briefing until {os.environ.get('BRIEFING_PAUSE', PAUSE).split('/')[1]}."); return 0
    subject, body, day = build(load(a.file))
    if not subject:
        print("No briefing in the data; nothing to send."); return 0
    if not a.force and (not 8 <= now.hour <= 10 or day != now.date().isoformat()):
        print(f"Skipping: Belgrade time {now:%Y-%m-%d %H:%M}, briefing day {day}."); return 0
    if a.preview:
        Path(a.preview).write_text(f"<!doctype html><meta charset=utf-8><title>{e(subject)}</title>{body}", encoding="utf-8")
        print(f"Preview written: {a.preview}\nSubject: {subject}")
    key = os.environ.get("BUTTONDOWN_API_KEY")
    if not key:
        print("BUTTONDOWN_API_KEY is not set: not sent."); return 0
    status = os.environ.get("BRIEFING_STATUS", "draft")
    if status != "draft" and not a.force and already_sent(key, subject):
        print(f"Already sent today: {subject}"); return 0
    req = urllib.request.Request("https://api.buttondown.com/v1/emails", method="POST",
                                 data=json.dumps({"subject": subject, "body": body, "status": status}).encode(),
                                 headers={"Authorization": f"Token {key}", "Content-Type": "application/json", "User-Agent": "obe-strane-briefing", "X-Buttondown-Live-Dangerously": "true"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            print(f"Buttondown: HTTP {r.status}, status={status}, subject={subject}")
    except urllib.error.HTTPError as ex:
        print(f"Buttondown refused the email: HTTP {ex.code} (status={status}): {ex.read().decode('utf-8', 'replace')[:800]}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
