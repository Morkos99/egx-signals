#!/usr/bin/env python3
"""Fetch longer pre-history for the short-history EGX100 constituents (item 78).

Source: Yahoo Finance chart API (SYMBOL.CA, daily, events=div,split).
For every ticker of the 33 in pally_v4_config.json -> long_history.short_tickers
that has Yahoo rows before the ticker's first date in prices-eaa362b7.csv.gz:
  - close = Yahoo adjclose * (our first close / Yahoo adjclose at our first date)
  - volume = Yahoo volume * (Yahoo raw close / Yahoo adjclose)
    so close * volume equals our-scale raw turnover
  - open/high/low = close (the strategy uses close and volume only)
Rows from CUTOFF (2014-01-01) up to the day before our first date are written to
yahoo_longhist_33.csv.gz. Existing prices are never changed.
"""
import csv
import datetime
import gzip
import json
import os
import time
import urllib.request
from collections import defaultdict

E = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(E))
CFG = json.load(open(os.path.join(E, 'pally_v4_config.json'), encoding='utf-8'))
TICKERS = CFG['long_history']['short_tickers']
CUTOFF = '2014-01-01'
OUT = os.path.join(E, CFG['long_history']['file'])
P1 = 1262304000  # 2010-01-01
P2 = 1798761600  # 2027-01-01


def our_first_dates():
    first = {}
    first_close = {}
    p = os.path.join(E, 'prices-eaa362b7.csv')
    opener = open
    if not os.path.exists(p):
        p += '.gz'
        opener = gzip.open
    with opener(p, 'rt', encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            t, d = r['ticker'], r['date']
            if t not in first or d < first[t]:
                first[t] = d
                first_close[t] = float(r['close'])
    return first, first_close


def yahoo_rows(t):
    u = (f'https://query1.finance.yahoo.com/v8/finance/chart/{t}.CA'
         f'?period1={P1}&period2={P2}&interval=1d&events=div%2Csplit')
    for attempt in range(3):
        try:
            req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
            data = json.load(urllib.request.urlopen(req, timeout=30))
            break
        except Exception:
            if attempt == 2:
                return None
            time.sleep(2)
    res = data['chart']['result'][0]
    q = res['indicators']['quote'][0]
    adj = res['indicators'].get('adjclose', [{}])[0].get('adjclose')
    rows = []
    for i, x in enumerate(res['timestamp']):
        c = q['close'][i]
        v = q['volume'][i]
        a = adj[i] if adj else None
        if c is None or v is None or a is None:
            continue
        d = datetime.datetime.fromtimestamp(x, datetime.UTC).strftime('%Y-%m-%d')
        rows.append((d, c, v, a))
    return rows


def main():
    first, first_close = our_first_dates()
    out = []
    summary = {}
    for t in TICKERS:
        f = first.get(t)
        if not f:
            summary[t] = {'status': 'not_in_prices'}
            continue
        rows = yahoo_rows(t)
        if not rows:
            summary[t] = {'status': 'no_yahoo_data'}
            continue
        by = {r[0]: r for r in rows}
        pre = [r for r in rows if CUTOFF <= r[0] < f]
        if not pre:
            summary[t] = {'status': 'no_earlier_history', 'yahoo_first': rows[0][0], 'first_our': f}
            continue
        if f not in by:
            summary[t] = {'status': 'no_overlap'}
            continue
        join = by[f]
        factor = first_close[t] / join[3]
        for d, rc, vol, ac in pre:
            close = ac * factor
            v = vol * (rc / ac)
            out.append((d, t, close, close, close, close, v))
        summary[t] = {'status': 'extended', 'added': len(pre), 'first_added': pre[0][0],
                      'last_added': pre[-1][0], 'first_our': f, 'yahoo_first': rows[0][0]}
        time.sleep(0.4)
    out.sort(key=lambda x: (x[1], x[0]))
    with gzip.open(OUT, 'wt', encoding='utf-8', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['date', 'ticker', 'open', 'high', 'low', 'close', 'volume'])
        for d, t, o, h, l, c, v in out:
            w.writerow([d, t, f'{o:.6f}', f'{h:.6f}', f'{l:.6f}', f'{c:.6f}', f'{int(round(v))}'])
    print('wrote', OUT, 'rows', len(out))
    for t in TICKERS:
        print(t, summary[t])
    json.dump(summary, open(os.path.join(E, 'yahoo_longhist_33_source.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
