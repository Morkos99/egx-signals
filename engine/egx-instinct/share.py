import csv, collections
rows=collections.defaultdict(dict)
with open('prices-eaa362b7.csv') as f:
    for x in csv.DictReader(f):
        d=x['date']
        if '2015-12-30'<=d<='2016-12-29':
            rows[x['ticker']][d]=(float(x['close']), float(x['volume'] or 0))
dates=sorted({d for t in rows for d in rows[t]})
m={t: sum(dd.get(d,(0,0))[0]*dd.get(d,(0,0))[1] for d in dates)/len(dates) for t,dd in rows.items()}
T=sum(m.values())
print("tickers:",len(m),"market avg turnover/session:", round(T))
print("250k as share:", round(250000/T*100,3),"%")
for sh in (0.0005,0.001,0.002,0.003):
    print("share >=",sh, len([t for t,v in m.items() if v/T>=sh]))
