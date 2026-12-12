import json,urllib.request,csv,datetime,statistics
def get(sym,p1,p2):
    u=f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1={p1}&period2={p2}&interval=1d"
    req=urllib.request.Request(u, headers={'User-Agent':'Mozilla/5.0'})
    d=json.load(urllib.request.urlopen(req,timeout=30))
    r=d['chart']['result'][0]
    ts=r['timestamp']
    adj=r['indicators']['adjclose'][0]['adjclose']
    cl=r['indicators']['quote'][0]['close']
    o={}
    for i,t in enumerate(ts):
        o[datetime.datetime.utcfromtimestamp(t).strftime('%Y-%m-%d')]=(cl[i],adj[i])
    return o
px={}
for row in csv.DictReader(open('prices-eaa362b7.csv')):
    px[(row['ticker'],row['date'])]=float(row['close'])
p1=int(datetime.datetime(2023,1,1).timestamp()); p2=int(datetime.datetime(2026,12,9).timestamp())
for sym in ['COMI.CA','SWDY.CA','ETEL.CA','HRHO.CA','EFIH.CA','TMGH.CA','EAST.CA','ABUK.CA']:
    try:
        y=get(sym,p1,p2); t=sym.split('.')[0]
        rows=[(v[0],v[1],px[(t,d)]) for d,v in y.items() if (t,d) in px and v[0] and v[1]]
        if not rows: print(sym,'no overlap', sum(1 for (tt,dd) in px if tt==t)); continue
        rc=[abs(a-f)/f for a,b,f in rows]; ra=[abs(b-f)/f for a,b,f in rows]
        print(f"{sym} n={len(rows)} vs close med {100*statistics.median(rc):.2f}%  vs adjclose med {100*statistics.median(ra):.2f}%")
    except Exception as e: print(sym,'ERR',e)
