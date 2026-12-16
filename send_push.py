"""Web push via OneSignal: the morning briefing (08:00-10:59) and the blind spot of the day (16:00-18:59), Belgrade time.

  ONESIGNAL_APP_ID    OneSignal -> Settings -> Keys & IDs (GitHub variable or secret)
  ONESIGNAL_API_KEY   the REST API key from the same page (GitHub secret). Without both, nothing is sent.
  PUSH_SILENCE        optional "start/end" in Belgrade time, e.g. "2026-12-25T00:00/2026-12-27T20:00": no pushes inside it.

Each push carries an idempotency key built from the day and its kind, so the half-hourly runs send it once.
"""
import json, os, sys, urllib.error, urllib.request, uuid
from datetime import datetime
from send_briefing import SITE, load, belgrade_now, latin, clip

DEFAULT_SILENCE = "2026-12-25T00:00/2026-12-27T20:00"   # election silence; confirm the exact window with RIK


def silent(now):
    w = os.environ.get("PUSH_SILENCE", DEFAULT_SILENCE)
    if not w:
        return False
    a, b = (datetime.fromisoformat(x) for x in w.split("/"))
    return a <= now.replace(tzinfo=None) <= b


def send(app, key, tag, title, text, url, ident):
    body = {"app_id": app, "target_channel": "push", "headings": {"en": title}, "contents": {"en": text}, "url": url,
            "filters": [{"field": "tag", "key": tag, "relation": "=", "value": "1"}],
            "idempotency_key": str(uuid.uuid5(uuid.NAMESPACE_URL, "obestrane:" + ident))}
    req = urllib.request.Request("https://api.onesignal.com/notifications?c=push", method="POST", data=json.dumps(body).encode(),
                                 headers={"Authorization": f"Key {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print(f"OneSignal {ident}: HTTP {r.status} {r.read().decode()[:200]}")
    except urllib.error.HTTPError as ex:
        print(f"OneSignal refused {ident}: HTTP {ex.code} {ex.read().decode('utf-8', 'replace')[:400]}")
        return 1
    return 0


def main():
    app, key = os.environ.get("ONESIGNAL_APP_ID"), os.environ.get("ONESIGNAL_API_KEY")
    if not app or not key:
        print("ONESIGNAL_APP_ID / ONESIGNAL_API_KEY not set: no push."); return 0
    now = belgrade_now()
    if silent(now):
        print(f"Election silence ({now:%Y-%m-%d %H:%M}): no push."); return 0
    data, today = load(sys.argv[1] if len(sys.argv) > 1 else ("site/data.js" if os.path.exists("site/data.js") else SITE + "data.js")), now.date().isoformat()
    b = data.get("briefing") or {}
    if 8 <= now.hour <= 10 and b.get("day") == today and b.get("stories"):
        top = latin(b["stories"][0]["headline"])
        return send(app, key, "brifing", "Jutarnji brifing", clip(top, 110), SITE + "brifing/", f"brifing:{today}")
    if 16 <= now.hour <= 18:
        bs = [s for s in data.get("stories", []) if s.get("blindspot") and (s.get("first") or "")[:10] == today]
        if bs:
            s = max(bs, key=lambda x: x.get("sources", 0))
            side = "Opozicioni mediji" if s["blindspot"] == "pro_government" else "Provladini mediji"
            return send(app, key, "slepe", f"Slepa tačka: {side.lower()} ćute", clip(latin(s["headline"]), 110), SITE + f"vest/{s['id']}/", f"slepe:{today}")
    print(f"Nothing to push at {now:%H:%M}."); return 0


if __name__ == "__main__":
    sys.exit(main())
