import csv

rows = list(csv.DictReader(open('prices-eaa362b7.csv')))
cal = sorted({r['date'] for r in rows})
idx = {d: i for i, d in enumerate(cal)}
N = len(cal)
tick = sorted({r['ticker'] for r in rows})
print('rows', len(rows), 'tickers', len(tick), 'sessions', N)

turn = {t: [0.0] * N for t in tick}
bars = {t: [0] * N for t in tick}
for r in rows:
    t = r['ticker']; i = idx[r['date']]
    turn[t][i] += float(r['close']) * float(r['volume'])
    bars[t][i] = 1

W = 250
FLOOR = 250000.0
out = open('elig2.csv', 'w', newline='')
w = csv.writer(out)
w.writerow(['date', 'ticker', 'adv250', 'nbar250', 'eligible'])
for t in tick:
    a = turn[t]
    pre = [0.0] * (N + 1)
    for i in range(N):
        pre[i + 1] = pre[i] + a[i]
    b = bars[t]
    preb = [0] * (N + 1)
    for i in range(N):
        preb[i + 1] = preb[i] + b[i]
    for i in range(W - 1, N):
        adv = (pre[i + 1] - pre[i + 1 - W]) / W
        nb = preb[i + 1] - preb[i + 1 - W]
        w.writerow([cal[i], t, round(adv, 2), nb, 'TRUE' if adv >= FLOOR else 'FALSE'])
out.close()

targets = ['2019-01-02', '2022-01-02', '2026-12-09']
cnt = {d: 0 for d in targets}
for t in tick:
    a = turn[t]
    for d in targets:
        i = idx.get(d)
        if i is None or i < W - 1:
            continue
        s = sum(a[i + 1 - W:i + 1]) / W
        if d == '2019-01-02' and t in ('CPCI','NARE','ROTO','SIPC','SMFR','UEFM','KWIN','KZPC'):
            print(t, round(s, 0))
        if s >= FLOOR:
            cnt[d] += 1
print(cnt)
