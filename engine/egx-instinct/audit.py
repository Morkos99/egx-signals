import csv, statistics, collections
px={}
for r in csv.DictReader(open('prices-eaa362b7.csv')):
    try: px[(r['ticker'],r['date'])]=(float(r['open']),float(r['high']),float(r['low']),float(r['close']),float(r['volume']))
    except: pass
dates=collections.defaultdict(list)
for (t,d) in px: dates[t].append(d)

tr=list(csv.DictReader(open('trades_full.csv')))
miss_entry=miss_exit=0; out_entry=out_exit=0; outlay_bad=0; pnl_bad=0; n=0
ex=[]
for r in tr:
    t=r['ticker']; n+=1
    e=px.get((t,r['entry_date'])); x=px.get((t,r['exit_date']))
    if not e: miss_entry+=1; continue
    if not x: miss_exit+=1; continue
    ep=float(r['entry_px']); xp=float(r['exit_px'])
    if not (e[2]*0.97<=ep<=e[1]*1.03): out_entry+=1
    if not (x[2]*0.97<=xp<=x[1]*1.03): out_exit+=1
    sh=float(r['shares']); out=float(r['outlay_egp']); pr=float(r['proceeds_egp']); pnl=float(r['pnl_egp'])
    if abs(sh*ep-out)/max(out,1)>0.02: outlay_bad+=1
    if abs((pr-out)-pnl)>max(abs(pnl)*0.02,2): pnl_bad+=1
print('trades',n,'missing entry date',miss_entry,'missing exit date',miss_exit)
print('entry price outside day range',out_entry,'exit price outside day range',out_exit)
print('outlay != shares*price',outlay_bad,'pnl != proceeds-outlay',pnl_bad)

# check price of entry date is close of next bar after signal: can't know signal day; check ep/close ratio
ratios=[]
for r in tr[:3000]:
    e=px.get((r['ticker'],r['entry_date']))
    if e and e[3]: ratios.append(float(r['entry_px'])/e[3])
print('entry_px / close same day: median %.4f, p5 %.4f, p95 %.4f'%(statistics.median(ratios),sorted(ratios)[int(.05*len(ratios))],sorted(ratios)[int(.95*len(ratios))]))

# split-like drops
big=[]
for t,ds in dates.items():
    ds.sort(); c=[px[(t,d)][3] for d in ds]
    for i in range(1,len(c)):
        if c[i-1]>0 and c[i]/c[i-1] < 0.65:
            big.append((t,ds[i],round(c[i-1],2),round(c[i],2)))
print('one-day drops >35%:',len(big))
for b in big[:12]: print('  ',b)

# zero volume / flat prices
zero=sum(1 for v in px.values() if v[4]==0)
print('rows with zero volume',zero,'of',len(px))
