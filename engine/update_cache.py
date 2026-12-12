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
    for r in csv.DictReader(open(prices_path, newline='')):
        d = r['date']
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
    open(bin_path, 'wb').write(bytes(out))
    m['meta']['lastBar'] = max(t['dates'][-1] for t in m['tickers'] if t['dates'])
    json.dump(m, open(meta_path, 'w'))
    print('cache +%d bars, last %s' % (added, m['meta']['lastBar']))
    return 0


if __name__ == '__main__':
    sys.exit(main())
