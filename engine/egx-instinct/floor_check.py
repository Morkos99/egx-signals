import csv, collections
rows=collections.defaultdict(dict)
with open('prices-eaa362b7.csv') as f:
    r=csv.DictReader(f)
    for x in r:
        d=x['date']
        if d>'2016-12-29': continue
        if d<'2015-01-01': continue
        rows[x['ticker']][d]=(float(x['close']), float(x['volume'] or 0))
# trading calendar = all dates present
dates=sorted({d for t in rows for d in rows[t]})
end=dates[-1]
print("last date:", end, "sessions available:", len(dates))
cal=[d for d in dates if d<=end]
last250=cal[-250:]
print("window:", last250[0], "->", last250[-1])
n=0; n250=0
vals=[]
for t,dd in rows.items():
    to=sum(dd.get(d,(0,0))[0]*dd.get(d,(0,0))[1] for d in last250)
    vals.append((t,to))
    if to>=250000: n250+=1
print("tickers with data in window:", len([v for v in vals if v[1]>0]))
print("tickers >=250,000 EGP turnover:", n250)
print("tickers >=200,000:", len([v for v in vals if v[1]>=200000]))
print("tickers 200k-500k:", len([v for v in vals if 200000<=v[1]<=500000]))
