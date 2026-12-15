import json, os
WORK = os.environ.get('EGX_WORK', '/mnt/archil/buffy/work')
SRC = os.path.join(WORK, 'egx-instinct', 'report', 'trades_all.json')
PRICES = os.path.join(WORK, 'egx-instinct', 'prices-eaa362b7.csv')
OUT = os.path.join(WORK, 'egx-dashboard', 'docs')
os.makedirs(OUT, exist_ok=True)


def last_session():
    """آخر جلسة في تاريخ الأسعار — التاريخ المكتوب في data.json لازم يكون هو نفسه."""
    last = ''
    with open(PRICES, newline='') as fh:
        next(fh, None)
        for line in fh:
            d = line.split(',', 1)[0]
            if d > last:
                last = d
    return last


raw = json.load(open(SRC))
groups = []
for name, g in raw.items():
    ts = []
    for t in g.get("trades", []):
        ts.append([t["ticker"], t["entry"], t.get("exit") or "", t["entryPx"],
                   t.get("exitPx") if not t.get("open") else None, round(t["pct"], 2),
                   t.get("sessions") or 0, 1 if t.get("open") else 0])
    groups.append({"n": name, "k": g.get("keys", []), "r": g.get("rules", ""),
                   "p": g.get("periods", {}), "t": ts})
u = os.environ.get('EGX_SESSION') or last_session()
json.dump({"u": u, "g": groups}, open(os.path.join(OUT, "data.json"), "w"),
          ensure_ascii=False, separators=(",", ":"))
print("data.json", os.path.getsize(os.path.join(OUT, "data.json")), "session", u)
