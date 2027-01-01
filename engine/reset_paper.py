#!/usr/bin/env python3
"""Start a fresh paper account: archive the old docs/portfolio.json and write a flat, armed one.

The start date is the first price session on or after --cutoff (read from the price file, never
hardcoded). If no session exists yet, the cutoff is kept and paper_portfolio.mjs resolves the first
real session when it arrives. startCash is 100,000 EGP for every group; all positions, closed
trades, accepted/ignored signals, equity and log are cleared.
"""
import argparse
import csv
import gzip
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, 'docs')
PRICES = os.path.join(ROOT, 'engine', 'egx-instinct', 'prices-eaa362b7.csv')


def last_session_and_first_after(cutoff):
    p = PRICES if os.path.exists(PRICES) else PRICES + '.gz'
    opener = gzip.open if p.endswith('.gz') else open
    last = ''
    first = None
    with opener(p, 'rt', encoding='utf-8', newline='') as fh:
        for row in csv.DictReader(fh):
            d = (row.get('date') or '').strip()
            if not d:
                continue
            if d > last:
                last = d
            if d >= cutoff and (first is None or d < first):
                first = d
    return last, first


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cutoff', required=True, help='first date the new paper account may start on')
    ap.add_argument('--cash', type=float, default=100000)
    args = ap.parse_args()

    pfile = os.path.join(DOCS, 'portfolio.json')
    old = json.load(open(pfile, encoding='utf-8'))
    arch_dir = os.path.join(DOCS, 'archive')
    os.makedirs(arch_dir, exist_ok=True)
    arch_name = 'portfolio_%s.json' % (old.get('last_update') or old.get('start') or 'old')[:7]
    arch_path = os.path.join(arch_dir, arch_name)
    if not os.path.exists(arch_path):
        with open(arch_path, 'w', encoding='utf-8') as f:
            json.dump(old, f, ensure_ascii=False, separators=(',', ':'))

    last_price, first_2027 = last_session_and_first_after(args.cutoff)
    start = first_2027 or args.cutoff
    last_update = last_price or old.get('last_update')

    groups = []
    for g in old.get('groups', []):
        ng = {
            'n': g.get('n'), 'arm': g.get('arm'), 'keys': g.get('keys', []),
            'cash': args.cash, 'equity': args.cash, 'ret': 0,
            'pos': [], 'closed': [], 'accepted': [], 'ignored': [], 'eq': [], 'log': [],
            'vsBench': None, 'lastDay': last_update,
        }
        for k in ('strategy', 'rules'):
            if k in g:
                ng[k] = g[k]
        groups.append(ng)

    out = {
        'schema': 2,
        'start': start,
        'startCash': args.cash,
        'last_update': last_update,
        'note': 'محفظة ورقية جديدة — الحساب مبداش قبل أول جلسة في الأسعار بعد تاريخ البداية',
        'rules': old.get('rules', {}),
        'bench': [],
        'benchRet': 0,
        'groups': groups,
    }
    with open(pfile, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('archived ->', os.path.relpath(arch_path, ROOT))
    print('paper reset: start', start, '(cutoff %s, first session %s) | groups %d | last_update %s' %
          (args.cutoff, first_2027, len(groups), last_update))


if __name__ == '__main__':
    main()
