import csv, collections
rows=collections.defaultdict(dict); nonint=0; tot=0
with open('prices-eaa362b7.csv') as f:
    for x in csv.DictReader(f):
        d=x['date']; v=x['volume']
        tot+=1
        try:
            fv=float(v)
            if fv!=int(fv): nonint+=1
        except: pass
        if '2015-12-01'<=d<='2016-12-29':
            rows[x['ticker']][d]=(float(x['close']), float(v or 0))
print("volume rows:", tot, "non-integer:", nonint)
dates=sorted({d for t in rows for d in rows[t] if d<='2016-12-29'})
w=[d for d in dates if d>='2015-12-30']
print("sessions in window:", len(w), w[0], w[-1])
a=b=0; near=[]
for t,dd in rows.items():
    m=sum(dd.get(d,(0,0))[0]*dd.get(d,(0,0))[1] for d in w)/len(w)
    if m>=250000: a+=1
    if 200000<=m<500000: near.append((t,round(m)))
    if 200000<=m<=300000: b+=1
print(">=250k:",a,"between 200-500k:",len(near),"200-300k:",b)
print(sorted(near,key=lambda x:x[1])[:8])
