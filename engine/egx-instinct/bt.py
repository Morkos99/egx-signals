import csv, math, sys
from collections import defaultdict

PX = 'prices-eaa362b7.csv'
START = '2017-01-02'
COST = 0.005
MAXPOS = 10
SLOT = 0.10
LIQ_MIN = 1_000_000
CAP = 0.05
STOP = 0.15

def load():
    rows = list(csv.DictReader(open(PX)))
    data = defaultdict(dict); dates=set()
    for r in rows:
        if r['date'] < START: continue
        try:
            data[r['ticker']][r['date']] = (float(r['open']), float(r['high']), float(r['low']), float(r['close']), float(r['volume']))
            dates.add(r['date'])
        except ValueError: pass
    dates = sorted(dates)
    idx = {d:i for i,d in enumerate(dates)}
    S = {}
    for t,m in data.items():
        o=[None]*len(dates); c=[None]*len(dates); v=[None]*len(dates); l=[None]*len(dates)
        for d,(oo,hh,ll,cc,vv) in m.items():
            i=idx[d]; c[i]=cc; o[i]=oo; v[i]=vv; l[i]=ll
        S[t]=(o,c,v,l)
    return S, dates

def sma(a,i,n):
    if i+1<n: return None
    s=0.0
    for k in range(i-n+1,i+1):
        if a[k] is None: return None
        s+=a[k]
    return s/n

def run(system):
    S, dates = load()
    cash=100000.0; pos={}; eq=[]; trades=[]; last_month=None; cands=[]
    for i,d in enumerate(dates):
        if i<260: eq.append(cash); continue
        for t in list(pos):
            o,c,v,l = S[t]; px=o[i]
            if px is None: continue
            yc=c[i-1]
            if yc is None: continue
            hit = px <= pos[t][1]*(1-STOP); rule=False
            if system=='s1':
                s50=sma(c,i-1,50); lo20=min([x for x in l[i-20:i] if x] or [0])
                rule=(s50 is not None and yc<s50) or (lo20>0 and yc<lo20)
            elif system=='s2':
                s50=sma(c,i-1,50); s200=sma(c,i-1,200)
                rule= s50 is not None and s200 is not None and s50<s200
            if hit or rule:
                sh,ep=pos.pop(t); cash += sh*px*(1-COST)
                trades.append((t,d,px,ep,(px*(1-COST))/(ep*(1+COST))-1))
        if system in ('s1','s2'):
            cands=[]
            for t,(o,c,v,l) in S.items():
                if t in pos: continue
                if o[i] is None or c[i-1] is None: continue
                s200=sma(c,i-1,200)
                if s200 is None or c[i-1]<s200: continue
                hi=max([x for x in c[i-101:i] if x is not None] or [0])
                if not hi or c[i-1]<hi: continue
                if system=='s2':
                    s50=sma(c,i-1,50)
                    if s50 is None or s50<s200: continue
                tr=[v[k]*c[k] for k in range(i-20,i) if v[k] and c[k]]
                if len(tr)<15: continue
                liq=sum(tr)/len(tr)
                if liq<LIQ_MIN: continue
                mom=c[i-1]/c[i-21]-1 if c[i-21] else 0
                cands.append((mom,liq,t))
            cands.sort(reverse=True)
        else:
            mon=d[:7]
            if mon!=last_month:
                last_month=mon; cands=[]
                for t,(o,c,v,l) in S.items():
                    if c[i-1] is None or c[i-127] is None: continue
                    tr=[v[k]*c[k] for k in range(i-20,i) if v[k] and c[k]]
                    if len(tr)<15: continue
                    liq=sum(tr)/len(tr)
                    if liq<LIQ_MIN: continue
                    cands.append((c[i-1]/c[i-127]-1,liq,t))
                cands.sort(reverse=True)
                keep={t for _,_,t in cands[:MAXPOS]}
                for t in list(pos):
                    if t not in keep:
                        px=S[t][0][i]
                        if px:
                            sh,ep=pos.pop(t); cash+=sh*px*(1-COST)
                            trades.append((t,d,px,ep,(px*(1-COST))/(ep*(1+COST))-1))
        for mom,liq,t in cands:
            if len(pos)>=MAXPOS: break
            o,c,v,l=S[t]; px=o[i]
            if not px or mom<=0: continue
            mtm=cash+sum(s*(S[x][1][i] or ep) for x,(s,ep) in pos.items())
            size=min(SLOT*mtm, CAP*((v[i]*px) if v[i] else 0))
            if size<1000 or size>cash: continue
            sh=size/px; cash-=sh*px*(1+COST); pos[t]=[sh,px]
        mtm=cash+sum(s*(S[t][1][i] or ep) for t,(s,ep) in pos.items())
        eq.append(mtm)
    yrs=len(eq)/252
    cg=(eq[-1]/eq[0])**(1/yrs)-1
    peak=-1e9; mdd=0
    for x in eq:
        peak=max(peak,x); mdd=max(mdd,1-x/peak)
    w=[t for t in trades if t[4]>0]
    print(f"{system}: x{eq[-1]/eq[0]:.2f}  CAGR {cg*100:.1f}%  DD {mdd*100:.0f}%  trades {len(trades)}  win {100*len(w)/max(len(trades),1):.0f}%  open {len(pos)}")
    return eq,trades

for s in ['s1','s2','s3']:
    run(s)
