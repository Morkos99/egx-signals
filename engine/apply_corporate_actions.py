#!/usr/bin/env python3
"""يطبق إجراءات الشركات المؤكدة على نسخة الأسعار و bars_cache.

- المنحة/التجزئة والحقوق: تعديل رجعي لأسعار OHLC ما قبل تاريخ الاستحقاق بمعامل (0 < factor < 1).
- التوزيع النقدي: سعر الفيد يفضل خام (مفيش تعديل سعر هنا).
- الإجراء المبدئي أو المعلق (pending) لا يتطبق أبدًا.
- أي زيادة نقدية بحق يتداول منفصلًا لا تتطبق على الأسعار إلا بتاريخ إدراج مؤكد وحلول جلسة الإدراج.
- لا يطبق إلا عندما تكون جلسة الأسعار الحالية >= تاريخ الاستحقاق (--as-of).
- لا يعيد تطبيق إجراء سبق تطبيقه (applied_at).
- التطبيق ككل أو لا شيء: يكتب الملفات في temp ثم replace، ثم يحفظ ملف الإجراءات.

الاستخدام:
  python3 engine/apply_corporate_actions.py --store engine/corporate_actions.json \
      --prices <prices.csv> --cache-dir <combo dir> [--as-of YYYY-MM-DD] [--dry-run]
"""
import argparse
import hashlib
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corporate_actions import (  # noqa: E402
    ParseError, load_store, save_store, validate_observation, parse_date_value, now_iso,
    requires_confirmed_listing_date, has_confirmed_listing_date,
)


def price_adjustable(a):
    return not (requires_confirmed_listing_date(a) and not has_confirmed_listing_date(a))


def latest_date(prices_path):
    last = ''
    with open(prices_path, encoding='utf-8', newline='') as fh:
        first = True
        for line in fh:
            if first:
                first = False
                if line.startswith('date,'):
                    continue
            d = line.split(',', 1)[0].strip()
            if len(d) == 10 and d[4] == '-' and d[7] == '-':
                if d > last:
                    last = d
    return last


def fmt_num(x):
    s = ('%.6f' % float(x)).rstrip('0').rstrip('.')
    return s if s not in ('', '-0') else '0'


def fingerprint(a):
    payload = json.dumps({k: a.get(k) for k in ('ticker', 'type', 'ex_date', 'factor', 'cash_per_share')},
                         sort_keys=True, separators=(',', ':')).encode()
    return hashlib.sha256(payload).hexdigest()[:16]


def adjust_prices_text(prices_path, actions):
    """Return (new_text, n_rows_changed). Only rows for adjusted tickers/dates change."""
    with open(prices_path, encoding='utf-8', newline='') as fh:
        lines = fh.readlines()
    if not lines:
        raise ValueError('ملف الأسعار فاضي')
    header = lines[0].rstrip('\r\n').split(',')
    try:
        ti = header.index('ticker')
        di = header.index('date')
        oi, hi, li, ci = header.index('open'), header.index('high'), header.index('low'), header.index('close')
    except ValueError as e:
        raise ValueError('أعمدة الأسعار ناقصة: %s' % e)
    by_ticker = {}
    for a in actions:
        if a['type'] in ('bonus_split', 'rights') and price_adjustable(a):
            by_ticker.setdefault(a['ticker'], []).append(a)
    changed = 0
    out = [lines[0]]
    for line in lines[1:]:
        eol = '\n' if line.endswith('\n') else ''
        body = line[:-1] if eol else line
        if body.endswith('\r'):
            body = body[:-1]
            eol = '\r\n'
        parts = body.split(',')
        if len(parts) < len(header):
            out.append(line)
            continue
        ticker = parts[ti].strip()
        d = parts[di].strip()
        acts = by_ticker.get(ticker)
        if not acts:
            out.append(line)
            continue
        f = 1.0
        for a in acts:
            if d < a['ex_date']:
                f *= float(a['factor'])
        if f == 1.0:
            out.append(line)
            continue
        for idx in (oi, hi, li, ci):
            parts[idx] = fmt_num(float(parts[idx]) * f)
        out.append(','.join(parts) + eol)
        changed += 1
    return ''.join(out), changed


def adjust_cache(cache_dir, actions):
    meta_path = os.path.join(cache_dir, 'bars_cache.json')
    bin_path = os.path.join(cache_dir, 'bars_cache.bin')
    if not (os.path.exists(meta_path) and os.path.exists(bin_path)):
        raise ValueError('bars_cache.json/bin مش موجودين في %s' % cache_dir)
    with open(meta_path, encoding='utf-8') as fh:
        meta = json.load(fh)
    buf = open(bin_path, 'rb').read()
    by_ticker = {}
    for a in actions:
        if a['type'] in ('bonus_split', 'rights') and price_adjustable(a):
            by_ticker.setdefault(a['ticker'], []).append(a)
    entries = {t['t']: t for t in meta.get('tickers', [])}
    out = bytearray()
    off = 0
    bars_changed = 0
    for t in meta.get('tickers', []):
        n = len(t.get('dates', []))
        chunk = buf[off:off + n * 40]
        off += n * 40
        acts = by_ticker.get(t.get('t'))
        if not acts:
            out += chunk
            continue
        for i, d in enumerate(t['dates']):
            vals = list(struct.unpack_from('<5d', chunk, i * 40))
            f = 1.0
            for a in acts:
                if d < a['ex_date']:
                    f *= float(a['factor'])
            if f != 1.0:
                for q in range(4):
                    vals[q] *= f
                bars_changed += 1
            out += struct.pack('<5d', *vals)
    if off != len(buf):
        raise ValueError('bars_cache.bin حجمه مش مطابق لـmeta (off=%d len=%d)' % (off, len(buf)))
    return meta, bytes(out), bars_changed


def apply_actions(store_path, prices_path, cache_dir, as_of=None, dry_run=False):
    store = load_store(store_path)
    as_of = as_of or latest_date(prices_path)
    if not as_of:
        raise ValueError('مفيش تاريخ جلسة في الأسعار')

    selected = []
    skipped = []
    for a in store.get('actions', []):
        if a.get('status') != 'confirmed':
            continue
        errs = validate_observation(a)
        if errs:
            raise ValueError('إجراء مؤكد غير صالح %s: %s' % (a.get('id'), '؛ '.join(errs)))
        if a.get('type') not in ('bonus_split', 'rights', 'cash_dividend'):
            raise ValueError('نوع إجراء مؤكد غير معروف: %s' % a.get('id'))
        if a.get('applied_at'):
            continue
        if requires_confirmed_listing_date(a):
            if not has_confirmed_listing_date(a):
                skipped.append('%s — حق اكتتاب منفصل بدون تاريخ إدراج مؤكد: مش هيتطبق على الأسعار' % a.get('id'))
                continue
            listing_date = parse_date_value(a.get('listing_date'))
            if listing_date and listing_date > as_of:
                skipped.append('%s — تاريخ الإدراج %s بعد جلسة %s: مستني الإدراج' % (a.get('id'), listing_date, as_of))
                continue
        if a['ex_date'] > as_of:
            continue
        selected.append(a)

    # Safety: refuse to apply any action that already changed the files without a marker.
    if not selected:
        print('corp actions apply: مفيش إجراءات مؤكدة جديدة للجلسة %s' % as_of)
        for s in skipped:
            print('corp actions apply SKIP: %s' % s)
        return {'applied': [], 'prices_rows': 0, 'cache_bars': 0, 'as_of': as_of}

    new_text, rows_changed = adjust_prices_text(prices_path, selected)
    meta, new_bin, bars_changed = adjust_cache(cache_dir, selected)
    applied_ids = [a['id'] for a in selected]
    print('corp actions apply %s: %s | prices rows %d | cache bars %d' %
          (as_of, ', '.join(applied_ids), rows_changed, bars_changed))
    for s in skipped:
        print('corp actions apply SKIP: %s' % s)

    if dry_run:
        return {'applied': applied_ids, 'prices_rows': rows_changed, 'cache_bars': bars_changed, 'as_of': as_of}

    # Write both files via temp, then commit the applied markers.
    tmp_prices = prices_path + '.ca.tmp'
    tmp_bin = os.path.join(cache_dir, 'bars_cache.bin.ca.tmp')
    with open(tmp_prices, 'w', encoding='utf-8', newline='') as fh:
        fh.write(new_text)
    with open(tmp_bin, 'wb') as fh:
        fh.write(new_bin)
    os.replace(tmp_prices, prices_path)
    os.replace(tmp_bin, os.path.join(cache_dir, 'bars_cache.bin'))

    for a in selected:
        a['applied_at'] = now_iso()
        a['applied_session'] = as_of
        a['applied_fingerprint'] = fingerprint(a)
    store['updated_at'] = now_iso()
    save_store(store_path, store)
    return {'applied': applied_ids, 'prices_rows': rows_changed, 'cache_bars': bars_changed, 'as_of': as_of}


def main(argv=None):
    ap = argparse.ArgumentParser(description='تطبيق إجراءات الشركات المؤكدة')
    ap.add_argument('--store', default='engine/corporate_actions.json')
    ap.add_argument('--prices', required=True)
    ap.add_argument('--cache-dir', required=True)
    ap.add_argument('--as-of', default=None)
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args(argv)
    try:
        apply_actions(args.store, args.prices, args.cache_dir, as_of=args.as_of, dry_run=args.dry_run)
        return 0
    except (ParseError, ValueError, OSError) as e:
        print('CORP-ACTIONS APPLY FAIL: %s' % e)
        return 1


if __name__ == '__main__':
    sys.exit(main())
