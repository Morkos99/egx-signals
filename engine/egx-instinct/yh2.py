import json,urllib.request,csv,datetime
def get(sym,p1,p2):
    u=f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1={p1}&period2={p2}&interval=1d&events=div%2Csplit"
    req=urllib.request.Request(u, headers={'User-Agent':'Mozilla/5.0'})
    d=json.load(urllib.request.urlopen(req,timeout=30))
    r=d['chart']['result'][0]
    ts=r['timestamp']; c=r['indicators']['quote'][0]['close']
    o={datetime.datetime.utcfromtimestamp(t).strftime('%Y-%m-%d'):v for t,v in zip(ts,c) if v}
    return o, r.get('events',{})
px={}
for row in csv.DictReader(open('prices-eaa362b7.csv')):
    px[(row['ticker'],row['date'])]=float(row['close'])
p1=int(datetime.datetime(2022,1,1).timestamp()); p2=int(datetime.datetime(2026,12,9).timestamp())
y,ev=get('COMI.CA',p1,p2)
prev=None
for d in sorted(y):
    f=px.get(('COMI',d))
    if not f: continue
    r=y[d]/f
    if prev is None or abs(r-prev)>0.02:
        print('ratio change',d,'yahoo',round(y[d],3),'file',f,'ratio',round(r,4))
        prev=r
print('events',{k:list(v.values())[:3] for k,v in ev.items()})
