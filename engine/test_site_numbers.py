#!/usr/bin/env python3
"""Guard for numbers shown on the published site.

Checks that published stats/HTML come from the published data and do not regress to stale
hardcoded values (EGX100 yearly table, old paper date, drawdown sign, summary columns).
Exit code 0 = ok, 1 = problems.
"""
import bisect
import csv
import gzip
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'docs')
PRICES = os.path.join(ROOT, 'engine', 'egx-instinct', 'prices-eaa362b7.csv.gz')
problems = []


def bad(msg):
    problems.append(msg)


def load(rel):
    with open(os.path.join(D, rel), encoding='utf-8') as fh:
        return json.load(fh)


def tick(v):
    s = 0.01 if v >= 2 else 0.001
    return round(int(v / s + 0.5 + 1e-9) * s, 3)


def check_data_and_summary():
    data = load('data.json')
    summary = load('summary.json')
    yearly = load('yearly.json')
    curves = load('curves.json')

    for g in data['g']:
        n = g['n']
        for pk, q in g.get('p', {}).items():
            dd = q.get('dd')
            if dd is None or dd < 0:
                bad('data.json %s %s: dd=%r (must be a non-negative magnitude)' % (n, pk, dd))
        q = g['p'].get('2017-2026') or {}
        s = summary.get(n)
        if not s:
            bad('summary.json missing %s' % n)
        else:
            if abs((s.get('cum') or 0) - (q.get('cum') or 0)) > 0.01:
                bad('summary %s cum %r != data %r' % (n, s.get('cum'), q.get('cum')))
            if abs((s.get('dd') or 0) - abs(q.get('dd') or 0)) > 0.01:
                bad('summary %s dd %r != data %r' % (n, s.get('dd'), q.get('dd')))
            if s.get('tr') != q.get('trades'):
                bad('summary %s tr %r != data %r' % (n, s.get('tr'), q.get('trades')))
            if s.get('notop3') != q.get('cumWithoutTop3'):
                bad('summary %s notop3 missing or wrong' % n)
            if s.get('exp') != q.get('exposure'):
                bad('summary %s exp missing or wrong' % n)
        tf = load(os.path.join('tr', n + '.json'))
        if len(tf['t']) != q.get('trades'):
            bad('tr/%s rows %d != data trades %r' % (n, len(tf['t']), q.get('trades')))
        pts = curves.get(n)
        if pts:
            cum = (pts[-1][1] / 100000.0 - 1) * 100
            if abs(cum - (q.get('cum') or 0)) > 0.3:
                bad('curve %s cum %.2f != data %r' % (n, cum, q.get('cum')))

    for yg in yearly:
        for r in yg.get('years', []):
            if r.get('dd') is None or r['dd'] < 0:
                bad('yearly.json %s %s dd=%r' % (yg['n'], r.get('y'), r.get('dd')))

    # بند 142: كل مجموعة في data.json لها صف في yearly.json، ومجموع سنواتها يطابق العائد الكلي.
    yearly_by = {x['n']: x for x in yearly}
    curve_years = {n: sorted({d[:4] for d, _ in pts}) for n, pts in curves.items()}
    year_first, year_last = {}, {}
    for pts in curves.values():
        for d, _ in pts:
            y = d[:4]
            if y not in year_first or d < year_first[y]:
                year_first[y] = d
            if y not in year_last or d > year_last[y]:
                year_last[y] = d
    for g in data['g']:
        n = g['n']
        yg = yearly_by.get(n)
        if not yg or not yg.get('years'):
            bad('yearly.json missing group %s' % n)
            continue
        got = [str(r.get('y')) for r in yg['years']]
        if got != curve_years.get(n):
            bad('yearly.json %s years %r != curve years %r' % (n, got, curve_years.get(n)))
        comp = 1.0
        for r in yg['years']:
            if not isinstance(r.get('ret'), (int, float)):
                bad('yearly.json %s %s ret missing' % (n, r.get('y')))
                comp = None
                break
            comp *= 1 + r['ret'] / 100.0
        if comp is not None:
            total = (comp - 1) * 100
            cum = g['p']['2017-2026']['cum']
            if abs(total - cum) > max(1.0, abs(cum) * 0.005):
                bad('yearly.json %s compounded years %.2f != data cum %.2f' % (n, total, cum))
        first = yg['years'][0]
        if n in curves:
            fd = curves[n][0][0]
            fy = fd[:4]
            if year_first.get(fy) and fd > year_first[fy] and not first.get('partial'):
                bad('yearly.json %s first year %s must be marked partial' % (n, fy))
            ld = curves[n][-1][0]
            ly = ld[:4]
            if year_last.get(ly) and ld < year_last[ly] and not yg['years'][-1].get('partial'):
                bad('yearly.json %s last year %s must be marked partial' % (n, ly))
    for src in ('engine/np3/data.json', 'engine/np3/summary.json'):
        obj = json.load(open(os.path.join(ROOT, src), encoding='utf-8'))
        items = obj.get('g', []) if isinstance(obj, dict) and 'g' in obj else list(obj.values())
        for g in items:
            periods = g.get('p', {}).values() if isinstance(g, dict) and 'p' in g else [g]
            for q in periods:
                if isinstance(q, dict) and isinstance(q.get('dd'), (int, float)) and q['dd'] < 0:
                    bad('%s has negative dd %r' % (src, q['dd']))
                    break


def check_archive_against_prices():
    px = {}
    with gzip.open(PRICES, 'rt', encoding='utf-8') as fh:
        for row in csv.DictReader(fh):
            try:
                px.setdefault(row['ticker'], {})[row['date']] = float(row['close'])
            except (ValueError, KeyError):
                continue

    def price_on(ticker, day):
        ds = sorted(px[ticker])
        i = bisect.bisect_right(ds, day) - 1
        return px[ticker][ds[i]] if i >= 0 else None

    arch = load('archive/portfolio_2026-12.json')
    last = arch['last_update']
    for g in arch['groups']:
        mkt = sum(p.get('value', p['shares'] * p['lastPx']) for p in g.get('pos', []))
        if abs(g['cash'] + mkt - g['equity']) > max(2.0, abs(g['equity']) * 0.0001):
            bad('%s archive cash+positions != equity' % g['n'])
        for pos in g.get('pos', []):
            t, ed = pos['ticker'], pos['entryDate']
            raw = price_on(t, ed)
            if raw is None:
                bad('%s %s: no price on/before %s' % (g['n'], t, ed))
                continue
            ep = tick(raw * 1.005)
            if abs(ep - pos['entryPx']) > 0.011:
                bad('%s %s entryPx %r != tick(close*1.005)=%r' % (g['n'], t, pos['entryPx'], ep))
            lp = price_on(t, last)
            if lp is None or abs(lp - pos['lastPx']) > 1e-6:
                bad('%s %s lastPx %r != close %r on %s' % (g['n'], t, pos['lastPx'], lp, last))
            if g['n'] != 'G50':
                sh = pos['shares']
                cost = round(sh * ep * 1.0018 + 2)
                if abs(cost - pos['cost']) > 1:
                    bad('%s %s cost %r != %r' % (g['n'], t, pos['cost'], cost))
                val = round(sh * lp)
                if abs(val - pos['value']) > 1:
                    bad('%s %s value %r != %r' % (g['n'], t, pos['value'], val))
                if abs(round(val - cost) - pos['pnl']) > 1:
                    bad('%s %s pnl %r != %r' % (g['n'], t, pos['pnl'], round(val - cost)))
        for c in g.get('closed', []):
            t, ed, xd = c['ticker'], c['entryDate'], c['exitDate']
            ep = tick(price_on(t, ed) * 1.005)
            xp = tick(price_on(t, xd) * 0.995)
            if abs(ep - c['entryPx']) > 0.011 or abs(xp - c['exitPx']) > 0.011:
                bad('%s %s closed prices do not match tick(close +/- slip)' % (g['n'], t))
            sh = c['shares']
            out = sh * xp
            pnl = round(out - (out * 0.0018 + 2) - (sh * ep * 1.0018 + 2))
            if abs(pnl - c['pnl']) > 1:
                bad('%s %s closed pnl %r != %r' % (g['n'], t, c['pnl'], pnl))
            if abs(round((xp / ep - 1) * 100, 2) - c['pct']) > 0.02:
                bad('%s %s closed pct %r wrong' % (g['n'], t, c['pct']))


def check_site_sources():
    # No stale hardcoded dates or benchmark tables in page code.
    for name in os.listdir(D):
        if not (name.endswith('.html') or name.endswith('.js')):
            continue
        s = open(os.path.join(D, name), encoding='utf-8').read()
        for pat, why in [
            ('2026-12-13', 'old paper start date'),
            ('13 ديسمبر 2026', 'old paper start date in text'),
            (r'var\s+(EGX100|IDXR)\s*=\s*\{\s*2017\s*:', 'hardcoded EGX100 yearly table'),
        ]:
            if re.search(pat, s):
                bad('%s contains %s' % (name, why))

    idx = open(os.path.join(D, 'index.html'), encoding='utf-8').read()
    if 'egx100.json' not in idx or 'idxYearReturns' not in idx:
        bad('index.html must derive EGX100 yearly returns from egx100.json')
    if "lastSess').textContent=D.u" not in idx:
        bad('index.html lastSess must come from data.json u')
    if "g.p['2017-2026']" not in idx:
        bad('index.html drawdown column must use the full 2017-2026 period')

    pf = open(os.path.join(D, 'portfolio.html'), encoding='utf-8').read()
    if 'P.start' not in pf or '13 ديسمبر' in pf:
        bad('portfolio.html must show the start date from portfolio.json')
    if 'capital:start' not in pf:
        bad('portfolio.html chart capital must use startCash')

    sig = open(os.path.join(D, 'signals.html'), encoding='utf-8').read()
    if re.search(r"var GROUPS=\[\s*['\"]G01", sig) or 'live/signals.json' not in sig:
        bad('signals.html group list must come from live/signals.json')
    if 'x[0]===lastEq' not in sig:
        bad('signals.html last-session count must use the last eq session')

    cmp_html = open(os.path.join(D, 'compare.html'), encoding='utf-8').read()
    if 'YEARLY.forEach' not in cmp_html or 'var years={}' not in cmp_html:
        bad('compare.html year table must build from the full yearly.json')
    if 'Y.map(function(g)' not in idx:
        bad('index.html yearly selector must list every group in yearly.json')

    live = open(os.path.join(D, 'live.html'), encoding='utf-8').read()
    if 'egx100.json' not in live or 'idxYearReturns' not in live:
        bad('live.html must derive EGX100 comparison from egx100.json')
    if "found.equity" not in live or "p.shares" not in live:
        bad('live.html paper comparison must use portfolio equity/shares fields')

    my = open(os.path.join(D, 'mystrat.html'), encoding='utf-8').read()
    if "var G=['G01'" in my or 'live/signals.json' not in my:
        bad('mystrat.html group list must come from live/signals.json')

    # EGX100 yearly return from docs/egx100.json (2026 YTD must match the published index).
    e = load('egx100.json')
    by = {}
    for d, v in e:
        y = d[:4]
        if y not in by:
            by[y] = [d, v, d, v]
        else:
            by[y][2], by[y][3] = d, v
    last = by['2026'][3]
    prev = by['2025'][3]
    ret26 = (last / prev - 1) * 100
    if abs(ret26 - 29.93) > 0.05:
        bad('egx100.json 2026 return %.2f unexpected (source changed?)' % ret26)


def main():
    check_data_and_summary()
    check_archive_against_prices()
    check_site_sources()
    if problems:
        print('SITE NUMBERS FAILED (%d):' % len(problems))
        for p in problems[:50]:
            print('  - ' + p)
        return 1
    print('site numbers ok: data/summary/archive/pages sources consistent, no stale constants')
    return 0


if __name__ == '__main__':
    sys.exit(main())
