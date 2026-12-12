#!/bin/sh
# خط التشغيل اليومي بالترتيب: أسعار أراب فاينانس ← الدمج في التاريخ ← المؤشرات
# ← كل الحسابات ← ملفات docs/ (النشر = commit، مفيش pomf هنا).
# المسارات المطلقة تحت /mnt/archil/buffy/work — شوف engine/setup_paths.sh.
# EGX_FORCE=1: يعيد الحساب على نفس البيانات لو مفيش جلسة جديدة (للتحقق بس، مش بيضيف صفوف).
set -e
W=${EGX_WORK:-/mnt/archil/buffy/work}
E=$W/egx-instinct
C=$E/packtest/pk/src/combo

# 0) البيانات مخزّنة gz في الريبو — بتتفك هنا وقت التشغيل
if [ ! -f "$E/prices-eaa362b7.csv" ]; then
  gzip -dc "$E/prices-eaa362b7.csv.gz" > "$E/prices-eaa362b7.csv"
  echo "prices unpacked: $(wc -l < "$E/prices-eaa362b7.csv") rows"
fi
if [ ! -f "$E/elig3.csv" ]; then
  gzip -dc "$E/elig3.csv.gz" > "$E/elig3.csv"
  echo "elig3 unpacked: $(wc -l < "$E/elig3.csv") rows"
fi

cd $E/live
OUT=$(node fetch_day.mjs 2>&1 | tee /dev/stderr | tail -20)
echo "$OUT"
DAY=$(echo "$OUT" | sed -n 's/^session \([0-9-]*\):.*/\1/p' | head -1)

if [ -z "$DAY" ]; then
  if [ "${EGX_FORCE:-0}" != "1" ]; then echo "مفيش جلسة جديدة النهاردة"; exit 0; fi
  echo "FORCE: إعادة حساب على نفس البيانات من غير جلسة جديدة"
else
FILE=$E/live/days/$DAY.csv
[ -f "$FILE" ] || { echo "مفيش ملف $FILE"; exit 1; }

# 1) ضم الجلسة الجديدة للأسعار — مع حارس التقسيم وحقوق الاكتتاب
python3 - "$DAY" "$FILE" <<'PY'
import csv,sys
day,f=sys.argv[1],sys.argv[2]
p='/mnt/archil/buffy/work/egx-instinct/prices-eaa362b7.csv'
rows=list(csv.DictReader(open(p)))
have=set(r['ticker'] for r in rows if r['date']==day)
prev={}
for r in rows:
    if r['date']<day: prev[r['ticker']]=float(r['close'])
snap={}
for r in csv.DictReader(open(f)):
    snap[r['ticker']]=r
skip=[]; add=[]
for t,r in snap.items():
    if t in have: continue
    bad=False
    pv=prev.get(t)
    if pv and pv>0 and abs(float(r['close'])/pv-1)>=0.35: bad=True
    if 'FLAG' in str(r.get('status','')): bad=True
    if bad: skip.append(t); continue
    add.append({'date':day,'ticker':t,'open':r['open'],'high':r['high'],'low':r['low'],'close':r['close'],'volume':r['volume']})
with open(p,'a',newline='') as fh:
    w=csv.DictWriter(fh,fieldnames=['date','ticker','open','high','low','close','volume'])
    for r in add: w.writerow(r)
print('prices +',len(add),'rows for',day)
if skip:
    open('/mnt/archil/buffy/work/egx-instinct/live/skipped_'+day+'.txt','w').write('\n'.join(sorted(skip)))
    print('SPLIT-ALERT: excluded from',day,':',','.join(sorted(skip)))
PY

# 2) دفع الجلسة للكاش وتحديث المؤشرات
python3 - "$DAY" <<'PY'
import json,csv,struct,sys
day=sys.argv[1]
C='/mnt/archil/buffy/work/egx-instinct/packtest/pk/src/combo'
prices={}
for r in csv.DictReader(open('/mnt/archil/buffy/work/egx-instinct/prices-eaa362b7.csv')):
    if r['date']==day:
        prices.setdefault(r['ticker'],[]).append([float(r['open']),float(r['high']),float(r['low']),float(r['close']),float(r['volume'])])
m=json.load(open(C+'/bars_cache.json'))
buf=open(C+'/bars_cache.bin','rb').read()
out=bytearray(); off=0; added=0
for t in m['tickers']:
    n=len(t['dates']); out+=buf[off:off+n*40]; off+=n*40
    if t['dates'][-1]<day and t['t'] in prices:
        out+=struct.pack('<5d',*prices[t['t']][0]); t['dates'].append(day); added+=1
json.dump(m,open(C+'/bars_cache.json','w'))
open(C+'/bars_cache.bin','wb').write(bytes(out))
m['meta']['lastBar']=max(t['dates'][-1] for t in m['tickers'])
print('cache +',added,'bars, last',m['meta']['lastBar'])
PY
fi

cd $C
node build_states.mjs --max 200
node rebuild_lnl.mjs
node chk_sizes.mjs

# 3) الحسابات وصفحات الموقع
node report_data.mjs >/dev/null
ARM=h node report_data3.mjs >/dev/null && ARM=p node report_data3.mjs >/dev/null
node -e "const fs=require('fs');const R='${E}/report/';const a=JSON.parse(fs.readFileSync(R+'trades.json'));const h=JSON.parse(fs.readFileSync(R+'trades_h.json'));const p=JSON.parse(fs.readFileSync(R+'trades_p.json'));const o={...a,...h,...p};fs.writeFileSync(R+'trades_all.json',JSON.stringify(o));console.log('all',Object.keys(o).length)"
node yearly.mjs >/dev/null
ARM=h node packtest/pk/src/combo/yearly3.mjs >/dev/null && ARM=p node packtest/pk/src/combo/yearly3.mjs >/dev/null
node -e "const fs=require('fs');const R='${E}/report/';const o=[...JSON.parse(fs.readFileSync(R+'yearly.json')),...JSON.parse(fs.readFileSync(R+'yearly_h.json')),...JSON.parse(fs.readFileSync(R+'yearly_p.json'))];fs.writeFileSync(R+'yearly_all.json',JSON.stringify(o))"
node live_signals.mjs >/dev/null
cd $C && ARM=h node live_signals3.mjs >/dev/null && ARM=p node live_signals3.mjs >/dev/null
node -e "const fs=require('fs');const D='${W}/egx-dashboard/docs/live/';const o={...JSON.parse(fs.readFileSync(D+'signals.json')),...JSON.parse(fs.readFileSync(D+'signals_h.json')),...JSON.parse(fs.readFileSync(D+'signals_p.json'))};fs.writeFileSync(D+'signals.json',JSON.stringify(o));console.log('signals',Object.keys(o).length)"
cd $W/egx-dashboard
python3 make_data.py >/dev/null
cp $E/report/yearly_all.json docs/yearly.json
python3 - <<'PY'
import json
raw=json.load(open('/mnt/archil/buffy/work/egx-instinct/report/trades.json'))
for n,g in raw.items():
    if ' ' in n: continue
    t=[[x['ticker'],x['entry'],x.get('exit') or '',x['entryPx'],x.get('exitPx'),x.get('shares'),x.get('outlay'),x.get('proceeds'),x.get('pnl'),round(x['pct'],2),x.get('sessions') or 0,1 if x.get('open') else 0] for x in g.get('trades',[])]
    json.dump({'n':n,'r':g.get('rules',''),'k':g.get('keys',[]),'t':t},open('/mnt/archil/buffy/work/egx-dashboard/docs/tr/'+n+'.json','w'),ensure_ascii=False,separators=(',',':'))
sig=json.load(open('/mnt/archil/buffy/work/egx-dashboard/docs/live/signals.json'))
for n,v in sig.items():
    json.dump(v,open('/mnt/archil/buffy/work/egx-dashboard/docs/live/g/'+n+'.json','w'),ensure_ascii=False,separators=(',',':'))
print('tr + live/g written')
PY

# منحنيات كل الاستراتيجيات للتابين الجديدين
python3 - <<'PY2'
import json
G=['G01','G02','G03','G04','G05','G06','G07','G08','G09','G10','G11','G11b','G01k','G06k','G09k','G10k']
D='/mnt/archil/buffy/work/egx-dashboard/docs'
c={g:json.load(open(D+'/live/g/'+g+'.json')).get('eq',[]) for g in G}
json.dump(c,open(D+'/curves.json','w'),separators=(',',':'))
print('curves written')
# ملخص لكل استراتيجية للتاب الجديد
import json as _j
D='/mnt/archil/buffy/work/egx-dashboard/docs'
_d=_j.load(open(D+'/data.json'))
_out={}
for g in _d['g']:
    pp=g['p']; key='2017-2026' if '2017-2026' in pp else list(pp)[-1]; q=pp[key]
    _out[g['n']]={'tr':q.get('trades'),'wr':q.get('winRate'),'best':q.get('bestPct'),'worst':q.get('worstPct'),'dd':q.get('dd'),'cum':q.get('cum'),'pk':key}
_j.dump(_out,open(D+'/summary.json','w'),separators=(',',':'))
print('summary written')
PY2

# 3.4) المسار المحمي: فرامل السوق (EGX100 تحت متوسطه 200 جلسة لمدة 5 جلسات)
cd $C && node mk_prot.mjs >/dev/null && node mk_prof.mjs >/dev/null

# 3.45) منحنيات وملفات صفقات المسارات الجديدة
python3 - <<'PYC'
import json
E='/mnt/archil/buffy/work/egx-instinct'
D='/mnt/archil/buffy/work/egx-dashboard/docs'
c=json.load(open(D+'/curves.json'))
for a in ('h','p'):
    c.update(json.load(open(E+'/report/curves_'+a+'.json')))
json.dump(c,open(D+'/curves.json','w'),separators=(',',':'))
raw=json.load(open(E+'/report/trades_all.json'))
for n,g in raw.items():
    if ' ' not in n: continue
    t=[[x['ticker'],x['entry'],x.get('exit') or '',x['entryPx'],x.get('exitPx'),x.get('shares'),x.get('outlay'),x.get('proceeds'),x.get('pnl'),round(x['pct'],2),x.get('sessions') or 0,1 if x.get('open') else 0] for x in g.get('trades',[])]
    json.dump({'n':n,'r':g.get('rules',''),'k':g.get('keys',[]),'t':t},open(D+'/tr/'+n+'.json','w'),ensure_ascii=False,separators=(',',':'))
print('arm curves + tr written')
PYC

# 3.5) المحفظة الورقية اليومية
cd $W/egx-dashboard && python3 paper_update.py

# 4) إعادة ضغط البيانات — الريبو بيخزّن gz بس
gzip -9 -c "$E/prices-eaa362b7.csv" > "$E/prices-eaa362b7.csv.gz"
gzip -9 -c "$E/elig3.csv" > "$E/elig3.csv.gz"
echo "READY ${DAY:-force} — prices rows: $(wc -l < "$E/prices-eaa362b7.csv")"
