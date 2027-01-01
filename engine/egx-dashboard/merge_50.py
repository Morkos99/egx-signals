#!/usr/bin/env python3
"""Add Pally v4 path 50 (G50) to published files without touching G01..G49 numbers.

Reads report/{trades_50,curves_50,yearly_50,live_50}.json and report/pally_v4_paper.json.
Adds G50 to docs/data.json, curves.json, tr/G50.json, yearly.json, summary.json,
live/signals.json, live/g/G50.json and appends G50 to portfolio.json (existing 49 groups
are kept in the same order and unchanged).
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(ROOT, 'engine', 'egx-instinct')
R = os.path.join(E, 'report')
D = os.path.join(ROOT, 'docs')
NAME = 'G50'


def load(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def save(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def main():
    t50 = load(os.path.join(R, 'trades_50.json'), {})
    if NAME not in t50:
        print('G50: no trades_50.json — run pally_v4.py first')
        return 1
    g = t50[NAME]
    q = g['periods']['2017-2026']

    # trades_all.json + yearly_all.json (for next runs / other tools)
    all_t = load(os.path.join(R, 'trades_all.json'), {})
    if isinstance(all_t, dict):
        all_t[NAME] = g
        save(os.path.join(R, 'trades_all.json'), all_t)
    y50 = load(os.path.join(R, 'yearly_50.json'), [])
    # Only add/update G50 in the published yearly file; keep every existing group row byte-identical.
    all_y = load(os.path.join(D, 'yearly.json'), [])
    all_y = [x for x in all_y if x.get('n') != NAME] + y50
    save(os.path.join(D, 'yearly.json'), all_y)

    # curves.json
    c = load(os.path.join(D, 'curves.json'), {})
    c.update(load(os.path.join(R, 'curves_50.json'), {}))
    save(os.path.join(D, 'curves.json'), c)

    # tr/G50.json
    rows = []
    for t in g.get('trades', []):
        rows.append([t['ticker'], t['entry'], t.get('exit') or '', t['entryPx'],
                     t.get('exitPx'), t.get('shares'), t.get('outlay'), t.get('proceeds'),
                     t.get('pnl'), round(t['pct'], 2), t.get('sessions') or 0,
                     1 if t.get('open') else 0])
    save(os.path.join(D, 'tr', NAME + '.json'),
         {'n': NAME, 'r': g.get('rules', ''), 'k': g.get('keys', []), 't': rows})

    # data.json row (keep all existing rows untouched)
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

    # summary.json
    sp = os.path.join(D, 'summary.json')
    summ = load(sp, {})
    summ[NAME] = {'tr': q.get('trades'), 'wr': q.get('winRate'), 'best': q.get('bestPct'),
                  'worst': q.get('worstPct'), 'dd': abs(q.get('dd') or 0), 'cum': q.get('cum'),
                  'pk': '2017-2026', 'notop3': q.get('cumWithoutTop3'), 'exp': q.get('exposure')}
    save(sp, summ)

    # live signals + live/g/G50.json
    l50 = load(os.path.join(R, 'live_50.json'), {})
    if NAME in l50:
        sig_p = os.path.join(D, 'live', 'signals.json')
        sig = load(sig_p, {})
        sig[NAME] = l50[NAME]
        save(sig_p, sig)
        save(os.path.join(D, 'live', 'g', NAME + '.json'), l50[NAME])

    # portfolio.json: append G50, preserve all existing groups exactly
    paper_group = load(os.path.join(R, 'pally_v4_paper.json'), None)
    pp = os.path.join(D, 'portfolio.json')
    p = load(pp, None)
    if p and paper_group:
        bench_ret = p.get('benchRet') or 0
        paper_group['vsBench'] = round((paper_group.get('ret', 0) - bench_ret), 2)
        old = [x for x in p.get('groups', []) if x.get('n') != NAME]
        p['groups'] = old + [paper_group]
        save(pp, p)

    print('G50 merged:', q.get('cum'), q.get('dd'), q.get('trades'))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
