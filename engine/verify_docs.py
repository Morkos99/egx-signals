#!/usr/bin/env python3
"""يفحص الحاجات المطلوب التأكد منها بعد كل تشغيل:
1) docs/data.json فيه 167 مجموعة (16 أصلية + 16 حماية + 16 ترتيب + المسار 49 + G50 + G51 + الـ29 مسار جديد × 4 نسخ).
2) عدد الصفقات في docs/tr/<group>.json = رقم الصفقات في جدول data.json.
3) آخر نقطة في كل منحنى في docs/curves.json = العائد في data.json.
4) data.json وportfolio.json متحدّثين على نفس جلسة الأسعار الأخيرة.
5) المحفظة الورقية: 166 مجموعة (50 القديمة + 29 مسار × 4)، وكل مركز/إشارة مقبولة في آخر جلسة موجود في إشارات اللايف
   بنفس السعر — يعني الصفحة والمحرك من نفس التشغيل.
ولو أي حاجة غلط، يخرج بكود 1 عشان الـworkflow يقف قبل النشر.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'docs')
WORK = os.environ.get('EGX_WORK', '/mnt/archil/buffy/work')
PRICES = os.path.join(WORK, 'egx-instinct', 'prices-eaa362b7.csv')
CURVE_TOL_PP = 0.3      # المنحنى مستدير للجنيه والعائد لـ0.1% — أقصى فرق في البيانات المنشورة 0.05
START = 100000

BASE = ['G01', 'G02', 'G03', 'G04', 'G05', 'G06', 'G07', 'G08', 'G09', 'G10', 'G11', 'G11b',
        'G01k', 'G06k', 'G09k', 'G10k']
ORIG = BASE + [b + ' حماية' for b in BASE] + [b + ' ترتيب' for b in BASE] + ['G49', 'G50', 'G51']
F = ['F%02d' % i for i in range(1, 30)]
NP3 = [f + s for f in F for s in ('', ' حماية', ' ترتيب', ' ترتيب 12 للفائزين')]
PLUS = ['F02 محسن', 'F22 محسن', 'F05 محسن', 'F03 محسن', 'F25 محسن', 'F20 محسن',
        'F10 محسن', 'F07 محسن', 'F12 محسن', 'F13 محسن', 'F16 محسن', 'F17 محسن',
        'F19 محسن', 'F21 محسن', 'F24 محسن', 'F26 محسن', 'F01 فلتر', 'F03 فلتر',
        'F05 فلتر', 'F21 خروج', 'G49 حماية 2']
# بند 30ل: الـ29 مسار × 4 نسخ (116) + 20 نسخة محسّنة + G49 حماية 2
WANT = ORIG + NP3 + PLUS
PAPER_WANT = [n for n in ORIG if n != 'G51'] + NP3


def last_session():
    last = ''
    with open(PRICES, newline='') as fh:
        next(fh, None)
        for line in fh:
            d = line.split(',', 1)[0]
            if d > last:
                last = d
    return last


def main():
    err = []
    data = json.load(open(os.path.join(D, 'data.json'), encoding='utf-8'))
    curves = json.load(open(os.path.join(D, 'curves.json'), encoding='utf-8'))
    groups = data['g']
    names = [g['n'] for g in groups]

    if len(groups) != len(WANT):
        err.append('data.json: %d مجموعة بدل %d' % (len(groups), len(WANT)))
    missing = [n for n in WANT if n not in names]
    extra = [n for n in names if n not in WANT]
    if missing:
        err.append('مجموعات ناقصة في data.json: %s' % ', '.join(missing))
    if extra:
        err.append('مجموعات زيادة في data.json: %s' % ', '.join(extra))

    for g in groups:
        n = g['n']
        per = g.get('p') or {}
        key = '2017-2026' if '2017-2026' in per else (list(per)[-1] if per else None)
        if key is None:
            err.append('%s: مفيش فترات في data.json' % n)
            continue
        q = per[key]
        tf = os.path.join(D, 'tr', n + '.json')
        if not os.path.exists(tf):
            err.append('%s: مفيش tr/%s.json' % (n, n))
            continue
        trades = json.load(open(tf, encoding='utf-8'))['t']
        if len(trades) != q.get('trades'):
            err.append('%s: tr فيه %d صفقة والجدول بيقول %s' % (n, len(trades), q.get('trades')))
        pts = curves.get(n)
        if not pts:
            err.append('%s: مفيش منحنى في curves.json' % n)
            continue
        ret = (pts[-1][1] / START - 1) * 100
        if abs(ret - q.get('cum', 0)) > CURVE_TOL_PP:
            err.append('%s: آخر منحنى %.2f%% والجدول %.2f%%' % (n, ret, q.get('cum', 0)))

    # 4) نفس الجلسة في كل ملف منشور
    sess = os.environ.get('EGX_SESSION') or (last_session() if os.path.exists(PRICES) else '')
    if sess:
        if data.get('u') != sess:
            err.append('data.json: التاريخ %s مش جلسة الأسعار %s' % (data.get('u'), sess))
        pfile = os.path.join(D, 'portfolio.json')
        if not os.path.exists(pfile):
            err.append('مفيش docs/portfolio.json')
        else:
            p = json.load(open(pfile, encoding='utf-8'))
            if p.get('last_update') != sess:
                err.append('portfolio.json: آخر تحديث %s مش جلسة الأسعار %s' % (p.get('last_update'), sess))
            pnames = [g.get('n') for g in p.get('groups', [])]
            if len(pnames) != len(PAPER_WANT):
                err.append('portfolio.json: %d مجموعة بدل %d' % (len(pnames), len(PAPER_WANT)))
            pmissing = [n for n in PAPER_WANT if n not in pnames]
            pextra = [n for n in pnames if n not in PAPER_WANT]
            if pmissing:
                err.append('portfolio.json: مجموعات ناقصة: %s' % ', '.join(pmissing))
            if pextra:
                err.append('portfolio.json: مجموعات زيادة: %s' % ', '.join(pextra))
            if 'G51' in pnames:
                err.append('portfolio.json: G51 مش المفروض يدخل التجربة الورقية')
            # 5) الإشارات المقبولة في آخر جلسة لازم تكون موجودة في إشارات اللايف من نفس التشغيل،
            #    والسعر يطابق لما اللايف كاتبها دخول. اللايف بيحسب حساب الباك تست من 2017،
            #    والورقي بيحسب حساب بيبدأ 13/12 بـ100 ألف، فسهم ممكن يبقى دخول في الورقي
            #    ومرفوض في اللايف بسبب مشترك (slot/cash/liqfloor). المهم إن الإشارة نفسها
            #    ظاهرة على الصفحة بنفس اليوم، ومش إن قرار الحسابين واحد.
            sig = json.load(open(os.path.join(D, 'live', 'signals.json'), encoding='utf-8'))
            for g in p.get('groups', []):
                rows = {(s[1], s[0]): s for s in sig.get(g['n'], {}).get('sig', [])}
                for a in g.get('accepted', []):
                    date, ticker, px = a[0], a[1], a[2]
                    if date != sess:
                        continue
                    row = rows.get((ticker, date))
                    if row is None:
                        err.append('%s: %s مقبول في %s ومش موجود في إشارات اللايف' % (g['n'], ticker, date))
                    elif row[2] == 1 and row[4] is not None and abs(float(row[4]) - float(px)) > 1e-9:
                        err.append('%s: %s سعر الورقي %s وسعر اللايف %s' % (g['n'], ticker, px, row[4]))

    if err:
        print('VERIFY FAILED (%d):' % len(err))
        for e in err:
            print('  - ' + e)
        return 1
    print('verify ok: %d groups, counts, curves, session %s and paper=live on the last session' % (len(groups), sess))
    return 0


if __name__ == '__main__':
    sys.exit(main())
