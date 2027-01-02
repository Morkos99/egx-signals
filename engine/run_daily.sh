#!/bin/sh
# خط التشغيل اليومي الوحيد: أسعار أراب فاينانس ← الدمج في التاريخ ← المؤشرات
# ← كل الحسابات ← ملفات docs/ (النشر = commit) ← المحفظة الورقية من نفس التشغيل.
# المسارات: EGX_WORK (الافتراضي /mnt/archil/buffy/work — شوف engine/setup_paths.sh).
# EGX_FORCE=1: يعيد الحساب على نفس البيانات لو مفيش جلسة جديدة (للتحقق بس، مش بيضيف صفوف).
set -e
R=$(cd "$(dirname "$0")/.." && pwd)
W=${EGX_WORK:-/mnt/archil/buffy/work}
E=$W/egx-instinct
C=$E/packtest/pk/src/combo
export EGX_WORK="$W"
# بند 141: افتراضي النشر بأراب فاينانس لو البورصة الرسمية متأخرة (wait = انتظر الرسمي).
export OFFICIAL_LAG_POLICY="${OFFICIAL_LAG_POLICY:-af_only}"

# 0) البيانات مخزّنة gz في الريبو — بتتفك هنا وقت التشغيل
if [ ! -f "$E/prices-eaa362b7.csv" ]; then
  gzip -dc "$E/prices-eaa362b7.csv.gz" > "$E/prices-eaa362b7.csv"
  echo "prices unpacked: $(wc -l < "$E/prices-eaa362b7.csv") rows"
fi
if [ ! -f "$E/elig3.csv" ]; then
  gzip -dc "$E/elig3.csv.gz" > "$E/elig3.csv"
  echo "elig3 unpacked: $(wc -l < "$E/elig3.csv") rows"
fi

# 1) جلب اليوم — 3 محاولات بفاصل 120 ثانية. لو كلهم فشلوا: فولباك من manual-prices/
# ولو الـfetch قال SKIP (الجلسة اللي عند المصدر مسجلة عندنا خلاص) بنوقف المحاولات على طول.
# بند 85: بعد كل سحب ناجح بنقارن أراب فاينانس مع البورصة الرسمية (engine/crosscheck.py).
# أي فرق في إغلاق أو إغلاق سابق لسهم مشترك = وقف فوري (كود 1) بدون retry ولا فولباك ولا نشر.
# EGX_BACKFILL=1: استدراك — الدمج اتعمل من live/days قبل التشغيل، فنتخطى السحب/الفولباك.
cd "$E/live"
DAY=""
NEWFILE=""
DONE=0
LAST_FAIL=""
if [ "${EGX_BACKFILL:-0}" = "1" ]; then
  echo "BACKFILL: تخطي السحب — الدمج اتعمل من live/days قبل التشغيل"
  DONE=1
else
i=1
while [ "$i" -le 3 ]; do
  TMPOUT="/tmp/fetch_day.out.$$"
  RC=0
  node fetch_day.mjs > "$TMPOUT" 2>&1 || RC=$?
  OUT=$(cat "$TMPOUT" | tee /dev/stderr | tail -20)
  rm -f "$TMPOUT"
  echo "$OUT"
  # WAIT: جلسة النهاردة لسه مقفلتش أو وقت السوق المفتوح. نتخطى من غير crosscheck/نشر
  # بكود 42 عشان daily.yml يعرف إن ده تخطي مؤقت مش فشل، والتشغيل الجاي يحاول تاني.
  # الجلسات القديمة اللي لسه مش منشورة (استدراك) بتعدي البوابة وتتنشر.
  WAIT_MSG=$(printf '%s\n' "$OUT" | sed -n 's/^WAIT: //p' | head -1)
  if [ "$RC" -eq 0 ] && [ -n "$WAIT_MSG" ]; then
    echo "WAIT_SKIP: الجلسة لسه مش جاهزة — مفيش أسعار ناقصة هتتنشر؛ التشغيل الجاي هيحاول تاني"
    if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
      {
        echo '### تخطي مؤقت — استنى إغلاق المزاد'
        echo "$WAIT_MSG"
        echo 'مفيش أسعار ناقصة اتنشرت في التشغيل ده. التشغيل الجاي هيحاول تاني.'
      } >> "$GITHUB_STEP_SUMMARY"
    fi
    exit 42
  fi
  if [ "$RC" -eq 0 ]; then
    if CC=$(python3 "$R/engine/crosscheck.py" "$E/live/sources/arabfinance.json" "$E/live/sources/egx_official.json" "$R/engine/crosscheck_report.txt" 2>&1); then
      printf '%s\n' "$CC"
    else
      printf '%s\n' "$CC"
      echo "CROSSCHECK FAIL: المصدرين مش متفقين — التشغيل وقف، مفيش commit ولا publish"
      exit 1
    fi
  else
    echo "FETCH ERROR: fetch_day.mjs خرج بكود $RC"
  fi
  DAY=$(echo "$OUT" | sed -n 's/^session \([0-9-]*\):.*/\1/p' | head -1)
  if [ -n "$DAY" ] && [ -f "$E/live/days/$DAY.csv" ]; then
    NEWFILE=$E/live/days/$DAY.csv
    echo "session file: $NEWFILE (attempt $i/3)"
    break
  fi
  if LAST_FAIL=$(printf '%s\n' "$OUT" | python3 "$R/engine/session_state.py" "$E/prices-eaa362b7.csv" "$(date +%F)" "$(date +%a)"); then
    echo "$LAST_FAIL"
    DONE=1
    break
  fi
  if [ "$i" -lt 3 ]; then
    echo "FETCH RETRY: محاولة $i من 3 مجابتش جلسة جديدة — انتظار 120 ثانية"
    sleep 120
  fi
  i=$((i+1))
done

# الفولباك بيشتغل بس لو مفيش جلسة جديدة.
MANUAL=""
if [ -z "$NEWFILE" ] && [ "${EGX_BACKFILL:-0}" != "1" ]; then
  MANUAL=$(ls -1 "$R"/manual-prices/*.csv 2>/dev/null | sort || true)
  if [ -n "$MANUAL" ]; then
    echo "FALLBACK: السحب مش جاب جلسة جديدة — بستخدم ملفات manual-prices/"
  fi
fi
fi

# بند 12: تحديث إجراءات الشركات من الإفصاحات الرسمية قبل الدمج.
# أي فشل في القراءة/الشبكة لا يوقف التشغيل اليومي؛ نكمل بملف الإجراءات القديم.
if [ -n "$NEWFILE" ] || [ -n "$MANUAL" ]; then
  # روابط المصادر الرسمية على egx.com.eg: فهرس إفصاحات الشركات (آخر 40 يوم) + صفحات إفصاح حقوق ELEC
  CA_FROM=$(python3 -c "from datetime import date,timedelta;print((date.today()-timedelta(days=40)).strftime('%d/%m/%Y'))")
  CA_TO=$(date +%d/%m/%Y)
  python3 "$R/engine/corporate_actions.py" update \
    --store "$R/engine/corporate_actions.json" \
    --prices "$E/prices-eaa362b7.csv" \
    --index-url "https://www.egx.com.eg/ar/NewsSearch.aspx?com=&word=&from=$CA_FROM&to=$CA_TO&isin=&sec_id=20" \
    --index-url "https://www.egx.com.eg/en/NewsSearch.aspx?com=&word=&from=$CA_FROM&to=$CA_TO&isin=&sec_id=20" \
    --page-url "https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=299629" \
    --page-url "https://www.egx.com.eg/en/NewsDetails.aspx?NewsID=299629" \
    || echo "WARN: تحديث إجراءات الشركات فشل — نكمل بملف الإجراءات القديم"
fi

export EGX_CORP_ACTIONS="$R/engine/corporate_actions.json"

if [ -n "$NEWFILE" ]; then
  # 2) ضم الجلسة للأسعار — مع حارس التقسيم وحقوق الاكتتاب
  python3 "$R/engine/merge_prices.py" "$NEWFILE" "$E/prices-eaa362b7.csv"
  # 2.5) تطبيق الإجراءات المؤكدة على التاريخ والكاش (المبدئي لا يتطبق)
  python3 "$R/engine/apply_corporate_actions.py" \
    --store "$R/engine/corporate_actions.json" \
    --prices "$E/prices-eaa362b7.csv" --cache-dir "$C"
  python3 "$R/engine/update_cache.py" "$E/prices-eaa362b7.csv"
  python3 "$R/engine/day_report.py" "$NEWFILE"
  python3 "$R/engine/corporate_actions.py" report \
    --store "$R/engine/corporate_actions.json" \
    --prices "$E/prices-eaa362b7.csv" --session "$(awk -F, 'NR>1 && $1>m {m=$1} END{print m}' "$E/prices-eaa362b7.csv")" || true
elif [ -n "$MANUAL" ]; then
  for f in $MANUAL; do
    echo "FALLBACK file: $f"
    python3 "$R/engine/merge_prices.py" "$f" "$E/prices-eaa362b7.csv"
  done
  python3 "$R/engine/apply_corporate_actions.py" \
    --store "$R/engine/corporate_actions.json" \
    --prices "$E/prices-eaa362b7.csv" --cache-dir "$C"
  python3 "$R/engine/update_cache.py" "$E/prices-eaa362b7.csv"
  python3 "$R/engine/corporate_actions.py" report \
    --store "$R/engine/corporate_actions.json" \
    --prices "$E/prices-eaa362b7.csv" || true
elif [ "${EGX_FORCE:-0}" = "1" ]; then
  echo "FORCE: إعادة حساب على نفس البيانات من غير جلسة جديدة"
elif [ "$DONE" = "1" ]; then
  # الجلسة متسجلة خلاص. بس لو الصفحة المنشورة مش على آخر جلسة أو مش من النسخة الحالية
  # من المحفظة الورقية، بنعيد الحساب والنشر من غير ما نستنى جلسة جديدة.
  STALE=1
  if [ -f "$W/egx-dashboard/docs/portfolio.json" ] && [ -f "$W/egx-dashboard/docs/data.json" ]; then
    CHECK=$(python3 - "$W/egx-dashboard/docs" "$E/prices-eaa362b7.csv" <<'PY'
import json, sys
D, P = sys.argv[1], sys.argv[2]
try:
    pf = json.load(open(D + '/portfolio.json'))
    dj = json.load(open(D + '/data.json'))
except Exception:
    print('stale'); sys.exit()
last = ''
with open(P, newline='') as fh:
    next(fh, None)
    for line in fh:
        d = line.split(',', 1)[0]
        if d > last: last = d
ok = (pf.get('schema') == 2 and pf.get('last_update') == last and dj.get('u') == last)
print('fresh' if ok else 'stale')
PY
)
    if [ "$CHECK" = "fresh" ]; then STALE=0; fi
  fi
  if [ "$STALE" = "0" ]; then
    echo "مفيش جلسة جديدة — الجلسة متسجلة والصفحة على آخر جلسة"
    exit 0
  fi
  echo "STALE: الجلسة متسجلة بس الصفحة مش على آخر جلسة — إعادة الحساب والنشر"
else
  if [ -n "$LAST_FAIL" ]; then echo "$LAST_FAIL"; fi
  echo "الأسعار مش متاحة — ارفع CSV في manual-prices/"
  exit 1
fi

# جلسة التشغيل = آخر تاريخ في الأسعار. كل ملف منشور لازم يطابقها.
EGX_SESSION=$(awk -F, 'NR>1 && $1>m {m=$1} END{print m}' "$E/prices-eaa362b7.csv")
export EGX_SESSION
echo "SESSION $EGX_SESSION"

# 3) المؤشرات
cd "$C"
node build_states.mjs --max 200
node rebuild_lnl.mjs
node chk_sizes.mjs

# 4) الحسابات وصفحات الموقع
node report_data.mjs >/dev/null
ARM=h node report_data3.mjs >/dev/null && ARM=p node report_data3.mjs >/dev/null
node -e "const fs=require('fs');const R='${E}/report/';const a=JSON.parse(fs.readFileSync(R+'trades.json'));const h=JSON.parse(fs.readFileSync(R+'trades_h.json'));const p=JSON.parse(fs.readFileSync(R+'trades_p.json'));const o={...a,...h,...p};fs.writeFileSync(R+'trades_all.json',JSON.stringify(o));console.log('all',Object.keys(o).length)"
node yearly.mjs >/dev/null
ARM=h node yearly3.mjs >/dev/null && ARM=p node yearly3.mjs >/dev/null
node -e "const fs=require('fs');const R='${E}/report/';const o=[...JSON.parse(fs.readFileSync(R+'yearly.json')),...JSON.parse(fs.readFileSync(R+'yearly_h.json')),...JSON.parse(fs.readFileSync(R+'yearly_p.json'))];fs.writeFileSync(R+'yearly_all.json',JSON.stringify(o))"

# 4.42) المسار 49: نفس مفاتيح G01k + ترتيب + فرامل + 12 مركز + سقف وزن 20% (نفس دوال measure.mjs)
node mk_49.mjs >/dev/null
node mk_np3_plus.mjs >/dev/null
python3 "$R/engine/egx-dashboard/merge_49.py" >/dev/null

# إشارات اللايف والورقي: كون = كل الأسهم اللي عندها بيانات سعر، والاستبعاد الوحيد سيولة أقل من 250 ألف
node live_signals.mjs >/dev/null
ARM=h node live_signals3.mjs >/dev/null && ARM=p node live_signals3.mjs >/dev/null
node -e "const fs=require('fs');const D='${W}/egx-dashboard/docs/live/';const o={...JSON.parse(fs.readFileSync(D+'signals.json')),...JSON.parse(fs.readFileSync(D+'signals_h.json')),...JSON.parse(fs.readFileSync(D+'signals_p.json'))};fs.writeFileSync(D+'signals.json',JSON.stringify(o));console.log('signals',Object.keys(o).length)"

cd "$W/egx-dashboard"
python3 update_egx100.py || echo "WARN: تحديث EGX100 فشل — egx100.json زي ما هو"
python3 make_data.py >/dev/null
cp "$E/report/yearly_all.json" "$W/egx-dashboard/docs/yearly.json"
python3 - <<'PY'
import json, os
W = os.environ['EGX_WORK']
D = W + '/egx-dashboard/docs'
raw = json.load(open(W + '/egx-instinct/report/trades.json'))
for n, g in raw.items():
    if ' ' in n: continue
    t=[[x['ticker'],x['entry'],x.get('exit') or '',x['entryPx'],x.get('exitPx'),x.get('shares'),x.get('outlay'),x.get('proceeds'),x.get('pnl'),round(x['pct'],2),x.get('sessions') or 0,1 if x.get('open') else 0] for x in g.get('trades',[])]
    json.dump({'n':n,'r':g.get('rules',''),'k':g.get('keys',[]),'t':t},open(D+'/tr/'+n+'.json','w'),ensure_ascii=False,separators=(',',':'))
sig=json.load(open(D+'/live/signals.json'))
for n,v in sig.items():
    json.dump(v,open(D+'/live/g/'+n+'.json','w'),ensure_ascii=False,separators=(',',':'))
print('tr + live/g written')
PY

# منحنيات كل الاستراتيجيات للتابين الجديدين
python3 - <<'PY2'
import json, os
W = os.environ['EGX_WORK']
D = W + '/egx-dashboard/docs'
# منحنى الباك تست لكل مجموعة (نفس تشغيل report_data) — مش من الإشارات الحية
c=json.load(open(W+'/egx-instinct/report/curves.json'))
# منحنى G49 بيتكتب هنا كمان: merge_49.py أضافه قبل البلوك ده، وإعادة الكتابة دي كانت بتمسحه.
c49=W+'/egx-instinct/report/curves_49.json'
if os.path.exists(c49):
    c.update(json.load(open(c49)))
json.dump(c,open(D+'/curves.json','w'),separators=(',',':'))
print('curves written')
_d=json.load(open(D+'/data.json'))
_out={}
for g in _d['g']:
    pp=g['p']; key='2017-2026' if '2017-2026' in pp else list(pp)[-1]; q=pp[key]
    _out[g['n']]={'tr':q.get('trades'),'wr':q.get('winRate'),'best':q.get('bestPct'),'worst':q.get('worstPct'),'dd':abs(q.get('dd') or 0),'cum':q.get('cum'),'pk':key,'notop3':q.get('cumWithoutTop3'),'exp':q.get('exposure')}
json.dump(_out,open(D+'/summary.json','w'),separators=(',',':'))
print('summary written')
PY2

# 4.4) المسار المحمي: فرامل السوق (EGX100 تحت متوسطه 200 جلسة لمدة 5 جلسات)
cd "$C" && node mk_prot.mjs >/dev/null && node mk_prof.mjs >/dev/null

# 4.45) منحنيات وملفات صفقات المسارات الجديدة
python3 - <<'PYC'
import json, os
W = os.environ['EGX_WORK']
E = W + '/egx-instinct'; D = W + '/egx-dashboard/docs'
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

# 4.5) المحفظة الورقية — نفس تشغيل الإشارات، بداية الحساب من start في docs/portfolio.json
cd "$C" && node paper_portfolio.mjs

# 4.6) المسار 50 — Pally v4 الشهري (كون 275 مع فلتر السيولة) — مستقل، بيضيف G50 من غير ما يلمس 48/49
python3 "$R/engine/egx-instinct/pally_v4.py" >/dev/null
python3 "$R/engine/egx-dashboard/merge_50.py" >/dev/null
python3 "$R/engine/egx-dashboard/merge_51.py" >/dev/null

# 4.65) تدقيق مستقل للمحفظة الورقية قبل النشر — أي مجموعة فيها تكرار أو فوق الحد أو كاش مش متسق توقف التشغيل
# المخرج لازم يظهر في اللوج دايمًا عشان سبب الفشل يبان.
if AUDIT_OUT=$(python3 "$R/engine/audit_paper.py" 2>&1); then
  printf '%s\n' "$AUDIT_OUT"
else
  printf '%s\n' "$AUDIT_OUT"
  echo "AUDIT FAIL: audit_paper.py لقى مشاكل — التشغيل وقف قبل النشر"
  exit 1
fi

# 4.7) بند 30ل — الـ29 مسار جديد (F01–F29) ونسخهم الأربعة، جنب الباقي من غير استبدال
python3 "$R/engine/merge_np3.py"
python3 "$R/engine/merge_np3_plus.py" >/dev/null
# بند 142: جدول سنة بسنة لكل المجموعات اللي في data.json (يحافظ على صفوف الحساب الكامل ويشتق الباقي من curves/tr)
python3 "$R/engine/yearly_all.py"

# 5) إعادة ضغط البيانات — الريبو بيخزّن gz بس
gzip -9 -c "$E/prices-eaa362b7.csv" > "$E/prices-eaa362b7.csv.gz"
gzip -9 -c "$E/elig3.csv" > "$E/elig3.csv.gz"
# 5.5) نشر أسعار إغلاق آخر جلسة للموقع — المراجع المستقل بيقارنها بالمصدر الخام
python3 "$R/engine/publish_prices.py"
echo "READY ${DAY:-manual/force} — session $EGX_SESSION — prices rows: $(wc -l < "$E/prices-eaa362b7.csv")"
