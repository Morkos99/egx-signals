#!/usr/bin/env python3
"""يدمج 21 مجموعة إضافية: 20 نسخة محسّنة + G49 حماية 2.

المصدر engine/egx-instinct/np3_plus/ — ينتجه mk_np3_plus.mjs من كود المحرك.
بيستبدل بالاسم فقط لو موجود، ومش بيلمس أي مجموعة تانية.
"""
import json
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'engine', 'egx-instinct', 'np3_plus')
D = os.path.join(ROOT, 'docs')
TR = os.path.join(D, 'tr')


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def save(p, obj):
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def main():
    src = load(os.path.join(SRC, 'data.json'))['g']
    curves = load(os.path.join(SRC, 'curves.json'))
    summary = load(os.path.join(SRC, 'summary.json'))
    names = [g['n'] for g in src]
    if not names:
        print('merge_np3_plus: مفيش مجموعات')
        return 1

    dp, cp, sp = (os.path.join(D, f) for f in ('data.json', 'curves.json', 'summary.json'))
    data, dc, ds = load(dp), load(cp), load(sp)
    data['g'] = [g for g in data['g'] if g['n'] not in names] + src
    for n in names:
        if n not in curves:
            print('merge_np3_plus: %s مفيش منحنى' % n)
            return 1
        dc[n] = curves[n]
        ds[n] = summary[n]
        s = os.path.join(SRC, 'tr', n + '.json')
        if not os.path.exists(s):
            print('merge_np3_plus: %s مفيش tr' % n)
            return 1
        shutil.copyfile(s, os.path.join(TR, n + '.json'))

    save(dp, data)
    save(cp, dc)
    save(sp, ds)
    print('np3_plus merged: %d | data %d | curves %d | summary %d'
          % (len(names), len(data['g']), len(dc), len(ds)))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
