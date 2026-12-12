import json,urllib.request,csv,datetime,statistics,collections
px=collections.defaultdict(dict)
for row in csv.DictReader(open('prices-eaa362b7.csv')):
    px[row['ticker']][row['date']]=float(row['close'])
p1=int(datetime.datetime(2022,1,1).timestamp()); p2=int(datetime.datetime(2026,12,9).timestamp())
bad=[]
for t in sorted(px):
    try:
        u=f"https://query1.finance.yahoo.com/v8/finance/chart/{t}.CA?period1={p1}&period2={p2}&interval=1d"
        req=urllib.request.Request(u, headers={'User-Agent':'Mozilla/5.0'})
        d=json.load(urllib.request.urlopen(req,timeout=15)); r=d['chart']['result'][0]
        rows=[(datetime.datetime.utcfromtimestamp(x).strftime('%Y-%m-%d'),v) for x,v in zip(r['timestamp'],r['indicators']['quote'][0]['close']) if v]
        pr=[(v,px[t][dd]) for dd,v in rows if dd in px[t]]
        if len(pr)<50: continue
        rr=sorted(a/b for a,b in pr); med=statistics.median(rr)
        # count jumps in the ratio of >12%
        jumps=0
        for i in range(1,len(rr)):
            pass
        seq=[a/b for a,b in pr]
        jumps=sum(1 for i in range(1,len(seq)) if abs(seq[i]/seq[i-1]-1)>0.12)
        if abs(med-1)>0.02 or jumps>=1: bad.append((t,round(med,2),jumps,len(pr)))
    except Exception: pass
print('suspect tickers:',len(bad))
print(bad)
tr=list(csv.DictReader(open('trades_full.csv')))
sus={b[0] for b in bad}
n=sum(1 for r in tr if r['ticker'] in sus)
print('trades on suspect tickers:',n,'of',len(tr))
import collections as c
print(c.Counter(r['label'] for r in tr if r['ticker'] in sus).most_common(5))
