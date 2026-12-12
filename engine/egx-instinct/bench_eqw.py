import csv, json
rows=list(csv.DictReader(open('prices-eaa362b7.csv')))
cal=sorted({r['date'] for r in rows})
idx={d:i for i,d in enumerate(cal)}
close={}
for r in rows:
    close.setdefault(r['ticker'],{})[r['date']]=float(r['close'])
elig={}
for r in csv.DictReader(open('elig3.csv')):
    if r['eligible']=='TRUE': elig.setdefault(r['date'],set()).add(r['ticker'])
# daily equal-weight return of eligible names present on both sessions
ret={}
for i in range(1,len(cal)):
    d,p=cal[i],cal[i-1]
    s=elig.get(d,set())
    tot=0.0;n=0
    for t in s:
        c=close.get(t)
        if not c: continue
        a=c.get(d); b=c.get(p)
        if a is None or b is None or b<=0: continue
        tot+=a/b-1;n+=1
    ret[d]=tot/n if n else 0.0
# year-end equity
eq=1.0; ye={}
for d in cal:
    eq*=(1+ret.get(d,0.0))
    ye[d[:4]]=eq
for a,b in [(2019,2021),(2022,2023),(2024,2026),(2019,2026)]:
    base=ye[str(a-1)]; end=ye[str(b)]
    print(a,b,round((end/base-1)*100,1))
json.dump({y:ye[y] for y in ye},open('eqw.json','w'))
