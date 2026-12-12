import json, os
SRC = "/mnt/archil/buffy/work/egx-instinct/report/trades_all.json"
OUT = "/mnt/archil/buffy/work/egx-dashboard/docs"
os.makedirs(OUT, exist_ok=True)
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
json.dump({"u": "2026-12-11", "g": groups}, open(os.path.join(OUT, "data.json"), "w"),
          ensure_ascii=False, separators=(",", ":"))
print("data.json", os.path.getsize(os.path.join(OUT, "data.json")))
