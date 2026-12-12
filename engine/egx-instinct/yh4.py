import json,urllib.request,csv,datetime,statistics,collections
px=collections.defaultdict(dict)
for row in csv.DictReader(open('prices-eaa362b7.csv')):
    px[row['ticker']][row['date']]=float(row['close'])
p1=int(datetime.datetime(2025,1,1).timestamp()); p2=int(datetime.datetime(2026,12,9).timestamp())
ok=0; bad=[]; noy=0
for t in sorted(px):
    try:
        u=f"https://query1.finance.yahoo.com/v8/finance/chart/{t}.CA?period1={p1}&period2={p2}&interval=1d"
        req=urllib.request.Request(u, headers={'User-Agent':'Mozilla/5.0'})
        d=json.load(urllib.request.urlopen(req,timeout=15))
        r=d['chart']['result'][0]
        ts=r['timestamp']; cl=r['indicators']['quote'][0]['close']
        rows=[(datetime.datetime.utcfromtimestamp(x).strftime('%Y-%m-%d'),v) for x,v in zip(ts,cl) if v]
        pairs=[(v,px[t][dd]) for dd,v in rows if dd in px[t]]
        if len(pairs)<30: noy+=1; continue
        rr=[a/b for a,b in pairs]
        med=statistics.median(rr); spread=max(rr)-min(rr)
        if abs(med-1)<0.02 and spread<0.15: ok+=1
        else: bad.append((t,round(med,3),round(spread,3),len(pairs)))
    except Exception as e:
        noy+=1
print('match clean:',ok,'mismatch:',len(bad),'no data:',noy)
for b in bad: print('  ',b)
