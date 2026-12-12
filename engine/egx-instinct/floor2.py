import csv, collections
rows=collections.defaultdict(dict)
with open('prices-eaa362b7.csv') as f:
    for x in csv.DictReader(f):
        d=x['date']
        if '2015-01-01'<=d<='2016-12-29':
            rows[x['ticker']][d]=(float(x['close']), float(x['volume'] or 0))
dates=sorted({d for t in rows for d in rows[t]})
last250=dates[-250:]
tot={}
for t,dd in rows.items():
    s=sum(dd.get(d,(0,0))[0]*dd.get(d,(0,0))[1] for d in last250)
    tot[t]=s/250.0   # mean per session
for th in (200000,250000,500000):
    print("mean/session >=",th, len([t for t,v in tot.items() if v>=th]))
print("mean 200k-500k:", len([t for t,v in tot.items() if 200000<=v<500000]))
top=sorted(tot.items(), key=lambda kv:-kv[1])[:5]
print(top)
