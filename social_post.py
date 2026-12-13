#!/usr/bin/env python3
"""Daily Instagram drafts for Obe strane: picks the day's story, renders carousel + stories + reel (social.py),
publishes the files on the `social` branch (raw.githubusercontent.com URLs) and creates DRAFTS in Buffer. Nothing is published automatically.

One story goes to all three channels together: the Instagram carousel, a Facebook post and an X post carry the same story and the same wording.
PUBLISH_AT (HH:MM Belgrade time today, or a full ISO time) schedules those three for that exact moment; empty = drafts for all three.
Reel and stories always stay drafts. Nothing is put in Buffer's queue (its slots are days apart and the news goes stale).
TEXT_ONLY=1 creates only the Facebook and X posts (no rendering).

Env: BUFFER_ACCESS_TOKEN (secret), BUFFER_ORG_ID, BUFFER_IG_CHANNEL, SITE_URL (default https://www.obestrane.rs), GITHUB_REPOSITORY, GH_PUSH_TOKEN (the workflow's github.token)
     SOCIAL_DRY=1  render only
Election silence (same window as send_push.py): no candidate/result stories are drafted; set PUSH_SILENCE to change it.
"""
import datetime as dt, json, os, subprocess, sys, time, urllib.request, urllib.error, zoneinfo
from pathlib import Path

import send_push, social

ROOT = Path(__file__).parent
SITE_URL = os.environ.get("SITE_URL", "https://www.obestrane.rs").rstrip("/")
ORG = os.environ.get("BUFFER_ORG_ID", "6b17d28a406e0040aa43d163")
IG = os.environ.get("BUFFER_IG_CHANNEL", "6b1944e95ead0a865d6c404f")
TW = os.environ.get("BUFFER_X_CHANNEL", "6b17d7d25ead0a865d56d221")
FB = os.environ.get("BUFFER_FB_CHANNEL", "6b17d3b95ead0a865d568f55")
TOKEN = os.environ.get("BUFFER_ACCESS_TOKEN", "")
REPO = os.environ.get("GITHUB_REPOSITORY", "SrdjanKn/obe-strane")
ELECTION = ("izbori", "kandidat", "predsedni", "glasanj", "rik", "vučić", "karić", "nestorović", "šarović", "mihajlović", "pavlović")


def http(url, body=None, headers=None, method=None):
    h = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json", **(headers or {})}
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=h, method=method)
    try:
        with urllib.request.urlopen(r, timeout=90) as f:
            return f.status, json.loads(f.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, {"error": e.read().decode()[:400]}


def pick_story(d, silent):
    src = {s["id"]: s for s in d["sources"]}
    best = None
    for s in d["stories"]:
        sp = s["split"] if isinstance(s["split"], dict) else json.loads(s["split"])
        if sp.get("pro_government", 0) < 2 or sp.get("critical", 0) < 2:
            continue                      # the carousel needs both sides to quote
        if silent and any(k in s["headline"].lower() for k in ELECTION):
            continue
        k = (int(s["sources"]), s.get("blindspot") is None)
        if best is None or k > best[0]:
            best = (k, s)
    return best[1] if best else None


def upload(path, name):
    url = f"https://raw.githubusercontent.com/{REPO}/social/{path}"
    for _ in range(3):
        st, r = http("https://uploads.buffer.com/uploads/url", {"url": url, "metadata": {"name": name, "organizationId": ORG}}, {"Prefer": "wait=45"})
        if st in (200, 201):
            return r["id"]
        if st == 202:
            time.sleep(15); continue
        print("upload", name, st, r); time.sleep(5)
    raise RuntimeError(f"upload failed: {name}")


def gql(q):
    st, r = http("https://api.buffer.com", {"query": q})
    return r


FAILED = []


def when(publish_at, now):
    """PUBLISH_AT -> ISO time with Belgrade offset, or '' for drafts. A time that is not in the future is refused: nothing is ever parked for tomorrow."""
    v = (publish_at or "").strip()
    if not v:
        return ""
    t = dt.datetime.fromisoformat(v) if "T" in v else dt.datetime.combine(now.date(), dt.time.fromisoformat(v))
    t = t.replace(tzinfo=now.tzinfo) if t.tzinfo is None else t
    if t <= now + dt.timedelta(minutes=2):
        raise SystemExit(f"PUBLISH_AT {v} is not in the future (now {now:%H:%M}); nothing created")
    return t.isoformat(timespec="seconds")


def create(name, channel, text, meta="", assets=(), due=""):
    """One Buffer post. due empty = draft; otherwise scheduled for exactly that time (never 'addToQueue', which parks posts in far-off slots)."""
    a = ",".join(("{video:{id:%s}}" if v else "{image:{id:%s}}") % json.dumps(i) for i, v in assets)
    mode = f'mode: customScheduled, dueAt: "{due}"' if due else "mode: addToQueue, saveToDraft: true"
    q = f"""mutation {{ createPost(input: {{ text: {json.dumps(text)}, channelId: "{channel}", schedulingType: automatic, {mode},
      {f"assets: [{a}]," if a else ""} {f"metadata: {{ {meta} }}" if meta else ""} }}) {{
      __typename ... on PostActionSuccess {{ post {{ id }} }} ... on MutationError {{ message }} }} }}"""
    r = gql(q)
    print(name, "scheduled " + due if due else "draft", json.dumps(r)[:300])
    if "errors" in r or "MutationError" in json.dumps(r):
        FAILED.append(name)
    return r


def draft(text, assets, kind, due=""):
    share = "true" if kind in ("post", "reel") else "false"
    return create(kind, IG, text, f"instagram: {{ type: {kind}, shouldShareToFeed: {share} }}", assets, due)


def text_posts(s, sentence, due):
    """Facebook and X: the same story, the same neutral wording and the same time as the Instagram carousel."""
    url = f"{SITE_URL}/vest/{s['id']}/"
    fb = f"{s['headline']}\n\n{sentence}\n\nKako je vest preneo svaki medij, bez našeg tumačenja: {url}"
    head, tail = s["headline"], f"\n\n{sentence}\n\n{url}"
    cost = lambda h: len(h) + len(tail) - len(url) + 23          # X counts every link as 23 characters
    while cost(head) > 275 and len(head) > 40:
        head = head[:-8].rstrip() + "…"
    x = head + tail if cost(head) <= 280 else f"{head}\n\n{url}"
    create("facebook", FB, fb, f"facebook: {{ type: post, linkAttachment: {{ url: {json.dumps(url)} }} }}", due=due)
    create("x", TW, x, due=due)


def main():
    now = dt.datetime.now(zoneinfo.ZoneInfo("Europe/Belgrade"))
    silent = send_push.silent(now)
    if not os.environ.get("SOCIAL_LOCAL"):
      t = urllib.request.urlopen(urllib.request.Request(f"{SITE_URL}/data.js", headers={"User-Agent": "obestrane-social"}), timeout=60).read().decode()
      (ROOT / "site" / "data.js").write_text(t)
    d = social.load()
    sid = os.environ.get("STORY_ID", "").strip()
    s = next((x for x in d["stories"] if x["id"] == sid), None) if sid else pick_story(d, silent)
    if not s:
        print("no suitable story"); return 0
    due = when(os.environ.get("PUBLISH_AT", ""), now)
    today = f"{now:%Y-%m-%d}"
    if os.environ.get("TEXT_ONLY") and TOKEN:
        p, c, o, n, sentence = social.seo.coverage({**s, "split": s["split"] if isinstance(s["split"], dict) else json.loads(s["split"]), "n": int(s["sources"])})
        text_posts(s, sentence, due)
        return 1 if FAILED else 0
    out = ROOT / "social_out" / today
    social.build(s["id"], out, tag=os.environ.get("POST_TAG", ""))
    print("rendered", s["id"], s["headline"])
    if os.environ.get("SOCIAL_DRY") or not TOKEN:
        return 0
    # publish files on the 'social' branch
    w = ROOT / "social_branch"
    sh = lambda *a, cwd=w: subprocess.run(a, cwd=cwd, check=True)
    subprocess.run(["rm", "-rf", str(w)]); w.mkdir()
    sh("git", "init", "-q", "-b", "social"); sh("git", "config", "user.name", "obe-strane-bot"); sh("git", "config", "user.email", "bot@obestrane.rs")
    tok = os.environ["GH_PUSH_TOKEN"]
    sh("git", "remote", "add", "origin", f"https://x-access-token:{tok}@github.com/{REPO}.git")
    subprocess.run(["git", "fetch", "-q", "--depth=1", "origin", "social"], cwd=w)
    subprocess.run(["git", "checkout", "-q", "-B", "social", "FETCH_HEAD"], cwd=w, stderr=subprocess.DEVNULL)
    (w / today).mkdir(exist_ok=True)
    for f in out.iterdir():
        (w / today / f.name).write_bytes(f.read_bytes())
    sh("git", "add", "-A"); sh("git", "commit", "-q", "-m", f"social {today}: {s['id']}"); sh("git", "push", "-q", "origin", "social")
    time.sleep(20)
    p, c, o, n, sentence = social.seo.coverage({**s, "split": s["split"] if isinstance(s["split"], dict) else json.loads(s["split"]), "n": int(s["sources"])})
    cap = (f"{s['headline']}\n\n{sentence}\n\nUporedi kako je ovu vest preneo svaki medij na obestrane.rs (link u biografiji).\n\n"
           "#vesti #srbija #mediji #obestrane #medijskapismenost")
    files = sorted(f.name for f in out.iterdir() if f.suffix in (".png", ".mp4"))
    ids = {f: upload(f"{today}/{f}", f) for f in files}
    slides = [(ids[f], False) for f in files if f.startswith("slajd-")]
    draft(cap, slides, "post", due)
    text_posts(s, sentence, due)
    draft(cap, [(ids["reel.mp4"], True)], "reel")
    for f in files:
        if f in ("story-1.png", "story-2.png"):
            draft("", [(ids[f], False)], "story")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
