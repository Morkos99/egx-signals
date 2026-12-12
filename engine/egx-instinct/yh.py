import json,urllib.request,csv,datetime
def get(sym, p1, p2):
    u=f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1={p1}&period2={p2}&interval=1d&events=div%2Csplit"
    req=urllib.request.Request(u, headers={'User-Agent':'Mozilla/5.0'})
    d=json.load(urllib.request.urlopen(req, timeout=30))
    r=d['chart']['result'][0]
    ts=r['timestamp']; c=r['indicators']['quote'][0]['close']
    out={datetime.datetime.utcfromtimestamp(t).strftime('%Y-%m-%d'):v for t,v in zip(ts,c) if v}
    return out, r.get('events',{})
p1=int(datetime.datetime(2023,1,1).timestamp()); p2=int(datetime.datetime(2025,1,1).timestamp())
px={}
for row in csv.DictReader(open('prices-eaa362b7.csv')):
    px[(row['ticker'],row['date'])]=float(row['close'])
for sym in ['COMI.CA','SWDY.CA','ETEL.CA']:
    try:
        y,ev=get(sym,p1,p2)
        t=sym.split('.')[0]
        pairs=[(d,v,px.get((t,d))) for d,v in y.items() if px.get((t,d))]
        diffs=[abs(v-f)/f for d,v,f in pairs]
        print(sym,'matched days',len(pairs),'median diff %.3f%%'%(100*sorted(diffs)[len(diffs)//2]) if diffs else 'no match')
        print('  splits',ev.get('splits'),'divs',len(ev.get('dividends',{})))
    except Exception as e:
        print(sym,'ERR',e)
