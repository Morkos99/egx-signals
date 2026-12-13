#!/usr/bin/env python3
"""يدمج المسار 49 (G49) في ملفات الموقع من غير ما يلمس أي صف من الـ48.

بيقرأ: engine/egx-instinct/report/{trades_49,curves_49,yearly_49}.json
وبيضيف G49 في: report/trades_all.json, report/yearly_all.json, docs/yearly.json,
docs/curves.json, docs/tr/G49.json, docs/data.json.

الإشارات الحية والمحفظة الورقية للمسار 49 مش هنا: live_signals.mjs و paper_portfolio.mjs
بياخدوهم من groups.mjs زي باقي المجموعات.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(ROOT, 'engine', 'egx-instinct')
R = os.path.join(E, 'report')
D = os.path.join(ROOT, 'docs')
NAME = 'G49'


def load(p, default):
    if not os.path.exists(p):
        return default
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def save(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def trade_rows(g):
    return [{'ticker': t['ticker'], 'entry': t['entry'], 'exit': t.get('exit') or '',
             'entryPx': t['entryPx'], 'exitPx': t.get('exitPx'),
             'shares': t.get('shares'), 'outlay': t.get('outlay'), 'proceeds': t.get('proceeds'),
             'pnl': t.get('pnl'), 'pct': t['pct'], 'sessions': t.get('sessions') or 0,
             'open': 1 if t.get('open') else 0}
            for t in g.get('trades', [])]


def main():
    t49 = load(os.path.join(R, 'trades_49.json'), {})
    if NAME not in t49:
        print('G49: مفيش trades_49.json — شغّل mk_49.mjs الأول')
        return 1
    g = t49[NAME]
    q = g['periods']['2017-2026']

    # 1) report/trades_all.json + report/yearly_all.json + docs/yearly.json
    all_t = load(os.path.join(R, 'trades_all.json'), {})
    all_t[NAME] = g
    save(os.path.join(R, 'trades_all.json'), all_t)

    y49 = load(os.path.join(R, 'yearly_49.json'), [])
    base_y = load(os.path.join(R, 'yearly_all.json'), None)
    if base_y is None:
        base_y = load(os.path.join(D, 'yearly.json'), [])
    all_y = [x for x in base_y if x.get('n') != NAME] + y49
    save(os.path.join(R, 'yearly_all.json'), all_y)
    save(os.path.join(D, 'yearly.json'), all_y)

    # 2) docs/curves.json
    c = load(os.path.join(D, 'curves.json'), {})
    c.update(load(os.path.join(R, 'curves_49.json'), {}))
    save(os.path.join(D, 'curves.json'), c)

    # 3) docs/tr/G49.json — نفس صيغة الملفات التانية
    rows = [[t['ticker'], t['entry'], t.get('exit') or '', t['entryPx'],
             None if t.get('open') else t.get('exitPx'), t.get('shares'),
             t.get('outlay'), t.get('proceeds'), t.get('pnl'),
             round(t['pct'], 2), t.get('sessions') or 0, 1 if t.get('open') else 0]
            for t in g.get('trades', [])]
    save(os.path.join(D, 'tr', NAME + '.json'), {'n': NAME, 'r': g.get('rules', ''), 'k': g['keys'], 't': rows})

    # 4) docs/data.json — نضيف صف G49 بس لو make_data.py لسه ما اشتغلش؛ الصفوف الباقية زي ما هي
    data_p = os.path.join(D, 'data.json')
    data = load(data_p, None)
    if data:
        ts = [[t['ticker'], t['entry'], t.get('exit') or '', t['entryPx'],
               None if t.get('open') else t.get('exitPx'), round(t['pct'], 2),
               t.get('sessions') or 0, 1 if t.get('open') else 0]
              for t in g.get('trades', [])]
        row = {'n': NAME, 'k': g['keys'], 'r': g['rules'], 'p': g['periods'], 't': ts}
        data['g'] = [x for x in data['g'] if x.get('n') != NAME] + [row]
        save(data_p, data)

    top = load(os.path.join(R, 'top_49.json'), {})
    print('G49 merged:', NAME, 'cum', q['cum'], 'dd', q['dd'], 'trades', q['trades'], top.get(NAME, {}))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
