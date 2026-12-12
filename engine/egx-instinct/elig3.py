import csv

rows = list(csv.DictReader(open('prices-eaa362b7.csv')))
cal = sorted({r['date'] for r in rows})
idx = {d: i for i, d in enumerate(cal)}
N = len(cal)
tick = sorted({r['ticker'] for r in rows})
turn = {t: [0.0] * N for t in tick}
bars = {t: [0] * N for t in tick}
first = {}
for r in rows:
    t = r['ticker']; i = idx[r['date']]
    turn[t][i] += float(r['close']) * float(r['volume'])
    bars[t][i] = 1
    if t not in first or i < first[t]:
        first[t] = i

W = 250
FLOOR = 250000.0
out = open('elig3.csv', 'w', newline='')
w = csv.writer(out)
w.writerow(['date', 'ticker', 'adv250', 'nbar250', 'nsess_since_listing', 'eligible'])
for t in tick:
    a = turn[t]; b = bars[t]
    pre = [0.0] * (N + 1); preb = [0] * (N + 1)
    for i in range(N):
        pre[i + 1] = pre[i] + a[i]
        preb[i + 1] = preb[i] + b[i]
    for i in range(W - 1, N):
        adv = (pre[i + 1] - pre[i + 1 - W]) / W
        nb = preb[i + 1] - preb[i + 1 - W]
        hist = i - first[t] + 1
        ok = adv >= FLOOR and hist >= 250
        w.writerow([cal[i], t, round(adv, 2), nb, hist, 'TRUE' if ok else 'FALSE'])
out.close()

cnt = {}
for r in csv.DictReader(open('elig3.csv')):
    if r['eligible'] == 'TRUE':
        y = r['date'][:4]
        cnt[y] = cnt.get(y, 0) + 1
for y in sorted(cnt):
    print(y, cnt[y] // 1)
print('2019-01-02', sum(1 for r in csv.DictReader(open('elig3.csv')) if r['date'] == '2019-01-02' and r['eligible'] == 'TRUE'))
