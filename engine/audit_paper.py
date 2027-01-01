#!/usr/bin/env python3
"""Audit docs/portfolio.json without trusting the engine that wrote it.

Checks every group for:
  - slot limit (10 base/protected, 12 ranked/winners/G49)
  - duplicate tickers in open positions
  - cash + market value of open positions = equity
  - equity = last eq point = last log equity
  - cash = last log cash
  - ret = equity / startCash - 1
  - closed list = entries that are not open, accepted = open + closed
  - lastDay = file last_update (G50 is monthly and may lag; it is reported, not failed)
  - unique group names, valid arm, keys present

Usage: python3 engine/audit_paper.py [docs/portfolio.json]
Exit code 0 = no problems, 1 = problems found.
"""
import json
import os
import sys

DEFAULT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs', 'portfolio.json')


def slots_of(name):
    if name == 'G50':
        return 30
    if name == 'G49' or 'ترتيب' in name:
        return 12
    return 10


def audit(path):
    p = json.load(open(path, encoding='utf-8'))
    start_cash = p.get('startCash') or 100000
    last_update = p.get('last_update')
    # Armed but not started: the account start is after the last price session, so it must be flat.
    armed = bool(p.get('start') and last_update and p['start'] > last_update)
    problems = []
    names = set()

    def bad(g, msg):
        problems.append((g.get('n', '?'), msg))

    for g in p.get('groups', []):
        n = g.get('n', '?')
        if n in names:
            bad(g, 'اسم مكرر')
        names.add(n)
        for key in ('cash', 'equity', 'ret', 'pos', 'closed', 'accepted', 'ignored', 'eq', 'log', 'lastDay'):
            if key not in g:
                bad(g, 'ناقص %s' % key)
        if g.get('arm') not in ('base', 'h', 'p'):
            bad(g, 'arm غير معروف: %r' % g.get('arm'))
        if n != 'G50' and not g.get('keys'):
            bad(g, 'keys فاضية')

        if armed:
            if any(g.get(k) for k in ('pos', 'closed', 'accepted', 'ignored', 'eq', 'log')):
                bad(g, 'الحساب لسه مبداش وفيه بيانات قديمة')
            if abs((g.get('cash') or 0) - start_cash) > 0.01 or abs((g.get('equity') or 0) - start_cash) > 0.01:
                bad(g, 'الحساب لسه مبداش والكاش/حقوق الملكية مش %.0f' % start_cash)
            if (g.get('ret') or 0) != 0:
                bad(g, 'الحساب لسه مبداش والعائد مش صفر')
            continue

        pos = g.get('pos') or []
        closed = g.get('closed') or []
        accepted = g.get('accepted') or []
        eq = g.get('eq') or []
        log = g.get('log') or []
        slots = slots_of(n)
        if len(pos) > slots:
            bad(g, '%d مركز فوق الحد %d' % (len(pos), slots))
        tickers = [x.get('ticker') for x in pos]
        dups = sorted({t for t in tickers if tickers.count(t) > 1})
        if dups:
            bad(g, 'أسهم مكررة: %s' % ', '.join(dups))
        if len(set((x.get('ticker'), x.get('entryDate')) for x in pos)) != len(pos):
            bad(g, 'مركز مفتوح مكرر بنفس تاريخ الدخول')

        mkt = 0
        for x in pos:
            value = x.get('value')
            if value is None:
                value = x.get('shares', 0) * x.get('lastPx', x.get('entryPx', 0))
            mkt += value
            if not x.get('shares') or x.get('entryDate') is None or x.get('entryPx') is None:
                bad(g, 'مركز ناقص بيانات: %s' % x.get('ticker'))
        total = (g.get('cash') or 0) + mkt
        tol = max(2.0, abs(g.get('equity') or 0) * 0.0001)
        if abs(total - (g.get('equity') or 0)) > tol:
            bad(g, 'الكاش %.0f + قيمة المراكز %.0f = %.0f مش equity %.0f' %
                (g.get('cash') or 0, mkt, total, g.get('equity') or 0))

        if not eq:
            bad(g, 'eq فاضية')
        else:
            if abs(eq[-1][1] - (g.get('equity') or 0)) > tol:
                bad(g, 'آخر eq %.0f مش equity %.0f' % (eq[-1][1], g.get('equity') or 0))
            if eq[-1][0] != g.get('lastDay'):
                bad(g, 'آخر eq %s مش lastDay %s' % (eq[-1][0], g.get('lastDay')))
            if any(eq[i][0] >= eq[i + 1][0] for i in range(len(eq) - 1)):
                bad(g, 'تواريخ eq مش متزايدة')
        if not log:
            bad(g, 'log فاضية')
        else:
            if abs(log[-1][1] - (g.get('equity') or 0)) > tol:
                bad(g, 'آخر log equity %.0f مش equity %.0f' % (log[-1][1], g.get('equity') or 0))
            if abs(log[-1][2] - (g.get('cash') or 0)) > tol:
                bad(g, 'آخر log cash %.0f مش cash %.0f' % (log[-1][2], g.get('cash') or 0))
            if [x[0] for x in log] != [x[0] for x in eq]:
                bad(g, 'log وeq مش نفس التواريخ')
        if n != 'G50' and g.get('lastDay') != last_update:
            bad(g, 'lastDay %s مش آخر تحديث %s' % (g.get('lastDay'), last_update))

        want_ret = round(((g.get('equity') or 0) / start_cash - 1) * 100, 2)
        if abs(want_ret - (g.get('ret') or 0)) > 0.02:
            bad(g, 'ret %.2f مش %.2f' % (g.get('ret') or 0, want_ret))

        entered = set((x[0], x[1]) for x in accepted) if accepted and isinstance(accepted[0], list) else set()
        open_ids = set((x.get('entryDate'), x.get('ticker')) for x in pos)
        closed_ids = set((x.get('entryDate'), x.get('ticker')) for x in closed)
        if open_ids & closed_ids:
            bad(g, 'مركز في pos وclosed في نفس الوقت: %s' % sorted(open_ids & closed_ids)[:3])
        if entered and entered != open_ids | closed_ids:
            bad(g, 'accepted %d مش مطابق للمراكز+المقفول %d' % (len(entered), len(open_ids | closed_ids)))
        if len(closed_ids) != len(closed):
            bad(g, 'صفقات مقفولة مكررة')

    return p, problems


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT
    p, problems = audit(path)
    for n in dict.fromkeys(x[0] for x in problems):
        print(n)
        for gg, msg in problems:
            if gg == n:
                print('  - ' + msg)
    print('---')
    print('groups %d | with problems %d | problems %d | last_update %s' %
          (len(p.get('groups', [])), len(set(x[0] for x in problems)), len(problems), p.get('last_update')))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
