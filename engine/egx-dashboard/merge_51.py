#!/usr/bin/env python3
"""Add Pally v4 path 51 (G51) to published files without touching G01..G50 numbers.

G51 is Pally v4 on the 101 EGX100 constituents only, with the same liquidity
filter and costs as G50, using the item-78 Yahoo long history for short tickers.
Reads report/{trades_51,curves_51,yearly_51,live_51}.json.
Adds G51 to docs/data.json, curves.json, tr/G51.json, yearly.json, summary.json,
live/signals.json and live/g/G51.json. It does NOT touch portfolio.json (G51 is
not in the paper portfolio).
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(ROOT, 'engine', 'egx-instinct')
R = os.path.join(E, 'report')
D = os.path.join(ROOT, 'docs')
NAME = 'G51'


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
    t51 = load(os.path.join(R, 'trades_51.json'), {})
    if NAME not in t51:
        print('G51: no trades_51.json — run pally_v4.py first')
        return 1
    g = t51[NAME]
    q = g['periods']['2017-2026']

    # trades_all.json (for next runs / other tools)
    all_t = load(os.path.join(R, 'trades_all.json'), {})
    if isinstance(all_t, dict):
        all_t[NAME] = g
        save(os.path.join(R, 'trades_all.json'), all_t)

    # yearly.json: only add/update G51; keep every existing group row byte-identical.
    y51 = load(os.path.join(R, 'yearly_51.json'), [])
    all_y = load(os.path.join(D, 'yearly.json'), [])
    all_y = [x for x in all_y if x.get('n') != NAME] + y51
    save(os.path.join(D, 'yearly.json'), all_y)

    # curves.json
    c = load(os.path.join(D, 'curves.json'), {})
    c.update(load(os.path.join(R, 'curves_51.json'), {}))
    save(os.path.join(D, 'curves.json'), c)

    # tr/G51.json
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

    # live signals + live/g/G51.json
    l51 = load(os.path.join(R, 'live_51.json'), {})
    if NAME in l51:
        sig_p = os.path.join(D, 'live', 'signals.json')
        sig = load(sig_p, {})
        sig[NAME] = l51[NAME]
        save(sig_p, sig)
        save(os.path.join(D, 'live', 'g', NAME + '.json'), l51[NAME])

    print('G51 merged:', q.get('cum'), q.get('dd'), q.get('trades'))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
