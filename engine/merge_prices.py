#!/usr/bin/env python3
"""يدمج ملف أسعار في prices-eaa362b7.csv.

الاستخدام:  python3 merge_prices.py <snapshot.csv> <prices.csv>

نفس قواعد الدمج القديمة بالحرف:
  - أي (ticker, date) موجود قبل كده يتجاهل.
  - صف يتحرك >= 35% عن آخر إغلاق قبله = تقسيم/خطأ، مرفوض ويتكتب في live/skipped_<day>.txt.
  - أي صف فيه FLAG في status (حقوق اكتتاب) مرفوض.
الأعمدة: date,ticker,open,high,low,close,volume (و status اختياري).
"""
import bisect
import csv
import os
import sys

COLS = ['date', 'ticker', 'open', 'high', 'low', 'close', 'volume']


def main():
    if len(sys.argv) != 3:
        print('usage: merge_prices.py <snapshot.csv> <prices.csv>')
        return 2
    snap_path, prices_path = sys.argv[1], sys.argv[2]

    rows = list(csv.DictReader(open(prices_path, newline='')))
    have = {(r['ticker'], r['date']) for r in rows}

    # آخر إغلاق قبل تاريخ معيّن، لكل سهم
    hist = {}
    for r in rows:
        hist.setdefault(r['ticker'], []).append((r['date'], float(r['close'])))
    for t in hist:
        hist[t].sort()
    keys = {t: [d for d, _ in v] for t, v in hist.items()}

    def prev_close(ticker, day):
        dates = keys.get(ticker)
        if not dates:
            return None
        i = bisect.bisect_left(dates, day)
        return hist[ticker][i - 1][1] if i > 0 else None

    snap = list(csv.DictReader(open(snap_path, newline='')))
    if snap:
        missing = [c for c in COLS if c not in snap[0]]
        if missing:
            print('خطأ: الملف ناقص أعمدة: %s' % ', '.join(missing))
            return 2
    if not snap:
        print('ملف الأسعار فاضي: 0 صف')
        return 0

    add, skipped = [], {}
    for r in snap:
        t, d = r['ticker'].strip(), r['date'].strip()
        if not t or not d:
            continue
        if (t, d) in have:
            continue
        try:
            close = float(r['close'])
        except ValueError:
            continue
        bad = False
        pv = prev_close(t, d)
        if pv and pv > 0 and abs(close / pv - 1) >= 0.35:
            bad = True
        if 'FLAG' in str(r.get('status', '')):
            bad = True
        if bad:
            skipped.setdefault(d, []).append(t)
            continue
        row = {'date': d, 'ticker': t}
        for c in COLS[2:]:
            row[c] = r[c]
        add.append(row)
        have.add((t, d))
        hist.setdefault(t, []).append((d, close))
        hist[t].sort()
        keys[t] = [x for x, _ in hist[t]]

    if add:
        add.sort(key=lambda x: (x['date'], x['ticker']))
        with open(prices_path, 'a', newline='') as fh:
            w = csv.DictWriter(fh, fieldnames=COLS)
            for r in add:
                w.writerow(r)

    days = sorted({r['date'] for r in add})
    print('prices +%d rows for %s' % (len(add), ', '.join(days) if days else '—'))
    for d, names in skipped.items():
        base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        p = os.path.join(base, 'egx-instinct', 'live', 'skipped_' + d + '.txt')
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'w').write('\n'.join(sorted(names)))
        print('SPLIT-ALERT: excluded from %s: %s' % (d, ','.join(sorted(names))))
    return 0


if __name__ == '__main__':
    sys.exit(main())
