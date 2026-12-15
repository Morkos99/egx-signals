#!/usr/bin/env python3
"""يضيف أي جلسة جديدة في prices-eaa362b7.csv إلى bars_cache.json/bin.

الاستخدام:  python3 update_cache.py <prices.csv>

نفس تنسيق الكاش: 5 أرقام لكل شريط (open, high, low, close, volume) بترتيب التواريخ.
ما بيلمسش أي شريط موجود. الزيادة بس.
"""
import csv
import json
import os
import struct
import sys

# Live/paper liquidity window (owner, 14 Dec 2026): the universe gate averages close x volume over
# the LAST 60 sessions, with a 250,000 EGP floor (see groups.mjs / measure.mjs). The cache stores the
# full history; this constant only reports which names still have a shorter history than one window.
LIQUIDITY_WINDOW_SESSIONS = 60


def main():
    if len(sys.argv) != 2:
        print('usage: update_cache.py <prices.csv>')
        return 2
    prices_path = sys.argv[1]
    here = os.path.dirname(os.path.abspath(__file__))
    C = os.path.join(here, 'egx-instinct', 'packtest', 'pk', 'src', 'combo')
    meta_path = os.path.join(C, 'bars_cache.json')
    bin_path = os.path.join(C, 'bars_cache.bin')

    m = json.load(open(meta_path))
    buf = open(bin_path, 'rb').read()
    last = m['meta'].get('lastBar') or ''

    dayprices = {}
    allhist = {}
    for r in csv.DictReader(open(prices_path, newline='')):
        d = r['date']
        allhist.setdefault(r['ticker'], {})[d] = [
            float(r['open']), float(r['high']), float(r['low']), float(r['close']), float(r['volume'])]
        if d <= last:
            continue
        dayprices.setdefault(d, {}).setdefault(r['ticker'], [
            float(r['open']), float(r['high']), float(r['low']), float(r['close']), float(r['volume'])])

    days = sorted(dayprices)
    out = bytearray()
    off = 0
    added = 0
    for t in m['tickers']:
        n = len(t['dates'])
        out += buf[off:off + n * 40]
        off += n * 40
        for d in days:
            if t['dates'] and t['dates'][-1] < d and t['t'] in dayprices[d]:
                out += struct.pack('<5d', *dayprices[d][t['t']])
                t['dates'].append(d)
                added += 1

    # A ticker that has price history but is not in the cache yet is ADDED, with its full series.
    # Live/paper universe rule (owner, 13 Dec 2026): every stock with price data belongs in the universe,
    # so a new listing (BINV and any later one) must not stay out just because the cache predates it.
    known = {t['t'] for t in m['tickers']}
    newt = 0
    for ticker in sorted(allhist):
        if ticker in known:
            continue
        hist = allhist[ticker]
        dates = sorted(hist)
        if len(dates) < 3:
            continue
        for d in dates:
            out += struct.pack('<5d', *hist[d])
        m['tickers'].append({'t': ticker, 'n': '', 'dates': dates, 'flags': []})
        added += len(dates)
        newt += 1

    open(bin_path, 'wb').write(bytes(out))
    m['meta']['lastBar'] = max(t['dates'][-1] for t in m['tickers'] if t['dates'])
    json.dump(m, open(meta_path, 'w'))
    short = [t['t'] for t in m['tickers'] if len(t['dates']) < LIQUIDITY_WINDOW_SESSIONS]
    print('cache +%d bars, %d new ticker(s), last %s' % (added, newt, m['meta']['lastBar']))
    print('liquidity window %d sessions: %d of %d ticker(s) shorter than that%s'
          % (LIQUIDITY_WINDOW_SESSIONS, len(short), len(m['tickers']),
             (': ' + ', '.join(short)) if short else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
