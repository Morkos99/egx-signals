import json, os
SRC = "/mnt/archil/buffy/work/egx-instinct/report/trades.json"
raw = json.load(open(SRC))
out = []
for name, g in raw.items():
    ts = []
    for t in g.get("trades", [])[-8:]:
        ts.append([t["ticker"], t["entry"], t.get("exit") or "", t["entryPx"],
                   t.get("exitPx") if not t.get("open") else None, round(t["pct"], 2),
                   t.get("sessions") or 0, 1 if t.get("open") else 0])
    p = {}
    for k, s in g.get("periods", {}).items():
        p[k] = {kk: (round(v, 2) if isinstance(v, float) else v)
                for kk, v in s.items() if kk not in ("top3Pct", "meanPct", "bestPct", "worstPct", "geo", "exposure", "lastEquity")}
    out.append({"n": name, "k": g.get("keys", []), "r": g.get("rules", ""), "p": p, "t": ts})
d = {"u": "2026-12-11", "g": out}
txt = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
open("docs/data.json", "w").write(txt)
print(len(txt))
print(txt)
