#!/usr/bin/env python3
"""Publish last-session closing prices to the site as docs/prices.json.

This file is only the published snapshot of the raw price file. The independent
review reads it over HTTP and checks it against the raw source file with its own
parser; it does not import this script.
"""
import csv
import gzip
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'engine', 'egx-instinct', 'prices-eaa362b7.csv.gz')
OUT = os.path.join(ROOT, 'docs', 'prices.json')


def last_session_prices(path):
    opener = gzip.open if path.endswith('.gz') else open
    last = ''
    prices = {}
    with opener(path, 'rt', encoding='utf-8', newline='') as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            day = (row.get('date') or '').strip()
            ticker = (row.get('ticker') or '').strip()
            if not day or not ticker:
                continue
            if day > last:
                last = day
                prices = {}
            if day == last:
                raw = (row.get('close') or '').strip()
                if raw:
                    prices[ticker] = float(raw)
    return last, dict(sorted(prices.items()))


def main():
    if not os.path.exists(SRC):
        print('PUBLISH PRICES FAILED: missing %s' % SRC, file=sys.stderr)
        return 1
    session, prices = last_session_prices(SRC)
    if not session or not prices:
        print('PUBLISH PRICES FAILED: no prices in %s' % SRC, file=sys.stderr)
        return 1
    payload = {
        'schema': 1,
        'session': session,
        'count': len(prices),
        'prices': prices,
        'source': 'engine/egx-instinct/prices-eaa362b7.csv.gz',
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    tmp = OUT + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(',', ':'))
        fh.write('\n')
    os.replace(tmp, OUT)
    print('published prices: session %s | %d tickers -> docs/prices.json' % (session, len(prices)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
