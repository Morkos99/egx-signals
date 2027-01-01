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

from corporate_actions import load_confirmed_actions, action_for_day, adjusted_reference

COLS = ['date', 'ticker', 'open', 'high', 'low', 'close', 'volume']
HERE = os.path.dirname(os.path.abspath(__file__))
FLAG_FILE = os.path.join(HERE, 'egx-instinct', 'live', 'close_no_auction.csv')
CA_FILE = os.environ.get('EGX_CORP_ACTIONS', os.path.join(HERE, 'corporate_actions.json'))


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if len(argv) != 2:
        print('usage: merge_prices.py <snapshot.csv> <prices.csv>')
        return 2
    snap_path, prices_path = argv[0], argv[1]

    rows = list(csv.DictReader(open(prices_path, newline='')))
    have = {(r['ticker'], r['date']) for r in rows}

    # Sidecar for the official-close / no-auction flag. It is data only; prices stay untouched.
    flag_rows = set()
    if os.path.exists(FLAG_FILE):
        for r in csv.DictReader(open(FLAG_FILE, newline='')):
            if r.get('flag') == 'close_no_auction' and r.get('ticker') and r.get('date'):
                flag_rows.add((r['date'], r['ticker']))
    flags_added = 0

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

    # بند 12: الإجراءات المؤكدة فقط بتفسر هبوط ما قبل تاريخ الاستحقاق؛ المبدئي لا يعفي من الحارس.
    corp_actions = load_confirmed_actions(CA_FILE)
    info_alerts = []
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
        try:
            close = float(r['close'])
            # A valid bar needs its full OHLC. A close-only row cannot form a candle.
            for c in COLS[2:]:
                float(r[c])
        except (KeyError, ValueError):
            continue
        bad = False
        pv = prev_close(t, d)
        ca = action_for_day(corp_actions, t, d)
        ref = adjusted_reference(pv, ca)
        if pv and pv > 0 and ref and ref > 0:
            move = close / ref - 1
            # >20% unexplained drop is excluded; a confirmed documented action explains it.
            if ca is None and (move <= -0.20 or move >= 0.35):
                bad = True
            open_px = float(r['open'])
            gap = open_px / ref - 1
            if abs(gap) >= 0.10:
                info_alerts.append('INFO-OPEN-FAR: %s %s افتتاح %.4f vs مرجع %.4f (%+.1f%%)%s' % (
                    d, t, open_px, ref, gap * 100, ' — إجراء موثق' if ca else ''))
            if ca is None and move <= -0.20:
                info_alerts.append('INFO-DROP20: %s %s هبوط %.1f%% بدون إجراء موثق — مستبعد' % (d, t, move * 100))
        elif pv and pv > 0 and abs(close / pv - 1) >= 0.35:
            bad = True
        status = str(r.get('status', ''))
        if 'FLAG' in status:
            bad = True
        if bad:
            skipped.setdefault(d, []).append(t)
            continue
        flag_list = [x.strip() for x in str(r.get('flags', '')).split(';') if x.strip()]
        if 'close_no_auction' in flag_list and (d, t) not in flag_rows:
            flag_rows.add((d, t))
            flags_added += 1
        if (t, d) in have:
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
        last_existing = max((r['date'] for r in rows), default='')
        if last_existing and add[0]['date'] <= last_existing:
            # A missed older session (backfill): insert in time order, not only append at the end.
            merged = rows + add
            merged.sort(key=lambda x: (x['date'], x['ticker']))
            tmp_path = prices_path + '.tmp'
            with open(tmp_path, 'w', newline='') as fh:
                w = csv.DictWriter(fh, fieldnames=COLS)
                w.writeheader()
                for r in merged:
                    w.writerow({c: r[c] for c in COLS})
            os.replace(tmp_path, prices_path)
        else:
            with open(prices_path, 'a', newline='') as fh:
                w = csv.DictWriter(fh, fieldnames=COLS)
                for r in add:
                    w.writerow(r)

    os.makedirs(os.path.dirname(FLAG_FILE), exist_ok=True)
    with open(FLAG_FILE, 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['date', 'ticker', 'flag'])
        for d, t in sorted(flag_rows):
            w.writerow([d, t, 'close_no_auction'])
    if flags_added:
        print('close_no_auction flags +%d, total %d' % (flags_added, len(flag_rows)))

    days = sorted({r['date'] for r in add})
    print('prices +%d rows for %s' % (len(add), ', '.join(days) if days else '—'))
    for d, names in skipped.items():
        p = os.path.join(os.path.dirname(FLAG_FILE), 'skipped_' + d + '.txt')
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'w').write('\n'.join(sorted(names)))
        print('SPLIT-ALERT: excluded from %s: %s' % (d, ','.join(sorted(names))))
    for line in info_alerts:
        print(line)
    return 0


if __name__ == '__main__':
    sys.exit(main())
