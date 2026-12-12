import csv, collections, datetime, statistics
rows=list(csv.DictReader(open('prices-eaa362b7.csv')))
bad_hl=bad_oc=zero_vol_chg=0
days=collections.Counter()
tick_off=0; tick_tot=0
per=collections.defaultdict(list)
for r in rows:
    try:
        o,h,l,c,v=float(r['open']),float(r['high']),float(r['low']),float(r['close']),float(r['volume'])
    except: continue
    per[r['ticker']].append((r['date'],o,h,l,c,v))
    d=datetime.date.fromisoformat(r['date']); days[d.weekday()]+=1
    if h<l or c>h*1.001 or c<l*0.999 or o>h*1.001 or o<l*0.999: bad_hl+=1
print('OHLC inconsistent rows:',bad_hl)
print('weekday counts (Mon=0..Sun=6):',dict(sorted(days.items())))

# tick size: EGX quotes in piasters -> price should be multiple of 0.01
mis=0; tot=0
for r in rows[:200000]:
    try: c=float(r['close'])
    except: continue
    tot+=1
    if abs(round(c,2)-c)>0.0005: mis+=1
print('close not multiple of 0.01: %d of %d (%.1f%%)'%(mis,tot,100*mis/tot))

# stale runs: same close for many consecutive days
stale=[]
for t,rs in per.items():
    rs.sort(); run=1; mv=0
    for i in range(1,len(rs)):
        if rs[i][4]==rs[i-1][4]: run+=1
        else:
            if run>=15: mv+=1
            run=1
    if run>=15: mv+=1
    if mv: stale.append((t,mv))
print('tickers with >=15-day flat price runs:',len(stale),'of',len(per))

# zero volume but price moved
zv=0
for t,rs in per.items():
    for i in range(1,len(rs)):
        if rs[i][5]==0 and rs[i][4]!=rs[i-1][4]: zv+=1
print('days with zero volume but new price:',zv)
