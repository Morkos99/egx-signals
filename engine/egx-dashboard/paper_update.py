#!/usr/bin/env python3
"""محفظة ورقية يومية: نفس قواعد المحرك، 100 ألف لكل مجموعة، 10 مراكز، من تاريخ البداية."""
import csv, json, os, sys

DOCS = '/mnt/archil/buffy/work/egx-dashboard/docs'
PRICES = '/mnt/archil/buffy/work/egx-instinct/prices-eaa362b7.csv'
GBASE = ['G01','G02','G03','G04','G05','G06','G07','G08','G09','G10','G11','G11b','G01k','G06k','G09k','G10k']
# مسارين لكل مجموعة: الأصلية (أقصى عائد) والمحمية (فرامل السوق)
GROUPS = GBASE + [b + '_h' for b in GBASE] + [b + '_p' for b in GBASE]

def label_of(g):
    if g.endswith('_h'): return g[:-2] + ' حماية'
    if g.endswith('_p'): return g[:-2] + ' ترتيب'
    return g

def tr_file(g):
    if g.endswith('_h') or g.endswith('_p'): return os.path.join(DOCS, 'tr', g[:-2] + g[-2:] + '.json')
    return os.path.join(DOCS, 'tr', g + '.json')

FEE_PCT, FEE_FLAT, SLOTS = 0.0018, 2.0, 10

def load_prices():
    px = {}
    for r in csv.DictReader(open(PRICES)):
        d = r['date']
        try: c = float(r['close'])
        except: continue
        px.setdefault(d, {})[r['ticker']] = c
    return px

def main():
    pfile = os.path.join(DOCS, 'portfolio.json')
    st = json.load(open(pfile))
    start = st.get('start')
    if not start:
        raise SystemExit('portfolio.json: start date is missing')
    cap = st.get('startCash') or 100000
    px = load_prices()
    days = sorted(px)
    if not days: return
    last_day = days[-1]
    byname = {g['n']: g for g in st['groups']}

    for g in GROUPS:
        tfile = tr_file(g)
        if not os.path.exists(tfile): continue
        trades = json.load(open(tfile))['t']
        acc = byname.get(label_of(g))
        if acc is None:
            acc = {'n': label_of(g), 'cash': cap, 'pos': [], 'closed': [], 'eq': []}
            st['groups'].append(acc); byname[label_of(g)] = acc
        acc.setdefault('pos', []); acc.setdefault('closed', []); acc.setdefault('eq', [])
        # مركز مفتوح من تشغيل سابق: كمل من آخر تواريخ
        pos = acc['pos']; closed = acc['closed']; cash = acc['cash']
        done_ids = set((c.get('ticker'), c.get('entryDate')) for c in closed)
        openids = set((p['ticker'], p['entryDate']) for p in pos)

        # أحداث يومية
        evs = {}
        for t in trades:
            tk, ed, xd = t[0], t[1], t[2]
            if not ed or ed < start: continue
            evs.setdefault(ed, {'E': [], 'X': []})['E'].append(t)
            if xd and xd >= start:
                evs.setdefault(xd, {'E': [], 'X': []})['X'].append(t)

        eqser = {d[0]: d[1] for d in acc['eq']}
        lastmarks = {}
        for day in days:
            if day < start: continue
            if day > last_day: break
            marks = px.get(day, {})
            for k in marks: lastmarks[k] = marks[k]
            ev = evs.get(day, {'E': [], 'X': []})
            for t in ev['X']:
                tk, ed, xpx = t[0], t[1], t[4]
                for p in list(pos):
                    if p['ticker'] == tk and p['entryDate'] == ed:
                        if xpx is None: continue
                        gross = p['shares'] * xpx
                        fee = gross * FEE_PCT + FEE_FLAT
                        cash += gross - fee
                        pnl = (gross - fee) - (p['shares'] * p['entryPx'] + p['shares'] * p['entryPx'] * FEE_PCT + FEE_FLAT)
                        closed.append({'ticker': tk, 'entryDate': ed, 'entryPx': round(p['entryPx'], 4),
                                       'exitDate': day, 'exitPx': round(xpx, 4), 'shares': p['shares'],
                                       'pnl': round(pnl, 0), 'pct': round(100 * (xpx / p['entryPx'] - 1), 2)})
                        pos.remove(p)
                        break
            for t in ev['E']:
                tk, ed, epx = t[0], t[1], t[3]
                if epx is None: continue
                if any(p['ticker'] == tk for p in pos): continue
                if len(pos) >= SLOTS: continue
                val = cash + sum(q['shares'] * lastmarks.get(q['ticker'], q['lastPx']) for q in pos)
                budget = min(cash * 0.98, val / SLOTS)
                shares = int(budget / (epx * (1 + FEE_PCT)))
                if shares <= 0: continue
                cost = shares * epx * (1 + FEE_PCT) + FEE_FLAT
                if cost > cash: continue
                cash -= cost
                pos.append({'ticker': tk, 'entryDate': ed, 'entryPx': round(epx, 4), 'shares': shares,
                            'lastPx': round(lastmarks.get(tk, epx), 4)})
            for p in pos:
                if p['ticker'] in lastmarks: p['lastPx'] = round(lastmarks[p['ticker']], 4)
            val = cash + sum(p['shares'] * lastmarks.get(p['ticker'], p['lastPx']) for p in pos)
            eqser[day] = round(val, 0)

        marks = px.get(last_day, {})
        val = cash + sum(p['shares'] * marks.get(p['ticker'], p['lastPx']) for p in pos)
        acc['cash'] = round(cash, 2)
        acc['eq'] = [[d, v] for d, v in sorted(eqser.items())]
        acc['lastDay'] = last_day
        acc['equity'] = round(val, 0)
        acc['ret'] = round(100 * (val / cap - 1), 2)
    st['last_update'] = last_day
    json.dump(st, open(pfile, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('paper updated to', last_day)

if __name__ == '__main__':
    main()
