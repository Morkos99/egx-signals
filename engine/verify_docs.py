#!/usr/bin/env python3
"""يفحص الحاجات المطلوب التأكد منها بعد كل تشغيل:
1) docs/data.json فيه 48 مجموعة (16 أصلية + 16 حماية + 16 ترتيب).
2) عدد الصفقات في docs/tr/<group>.json = رقم الصفقات في جدول data.json.
3) آخر نقطة في كل منحنى في docs/curves.json = العائد في data.json.
ولو أي حاجة غلط، يخرج بكود 1 عشان الـworkflow يقف قبل النشر.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'docs')
CURVE_TOL_PP = 0.3      # المنحنى مستدير للجنيه والعائد لـ0.1% — أقصى فرق في البيانات المنشورة 0.05
START = 100000

BASE = ['G01', 'G02', 'G03', 'G04', 'G05', 'G06', 'G07', 'G08', 'G09', 'G10', 'G11', 'G11b',
        'G01k', 'G06k', 'G09k', 'G10k']
WANT = BASE + [b + ' حماية' for b in BASE] + [b + ' ترتيب' for b in BASE]


def main():
    err = []
    data = json.load(open(os.path.join(D, 'data.json'), encoding='utf-8'))
    curves = json.load(open(os.path.join(D, 'curves.json'), encoding='utf-8'))
    groups = data['g']
    names = [g['n'] for g in groups]

    if len(groups) != 48:
        err.append('data.json: %d مجموعة بدل 48' % len(groups))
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

    if err:
        print('VERIFY FAILED (%d):' % len(err))
        for e in err:
            print('  - ' + e)
        return 1
    print('verify ok: %d group, trade counts and curve ends match' % len(groups))
    return 0


if __name__ == '__main__':
    sys.exit(main())
