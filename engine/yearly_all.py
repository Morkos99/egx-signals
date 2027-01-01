#!/usr/bin/env python3
"""بند 142: يكمل docs/yearly.json لكل المجموعات اللي في docs/data.json.

الصفوف الـ51 الأساسية (G01..G11b + G01k..G10k ونسخ حماية/ترتيب + G49/G50/G51) بتيجي
من الحساب الكامل اليومي (yearly.mjs / yearly3.mjs / mk_49 / pally_v4) وبتفضل زي ما هي.
أي مجموعة تانية (F01–F29 ونسخهم، والمجموعات المحسّنة/الفلاتر/الخروج) بتتحسب من
نفس منحنيات curves.json وملفات tr/*.json المنشورة، بنفس قاعدة السنة:
  عائد السنة = (رأس المال آخر السنة ÷ رأس المال أولها) − 1 على الحساب المتصل.
  أول سنة تبدأ من 100,000. السنة اللي المجموعة ما بتغطيهاش كاملة بتاخد partial=true.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'docs')


def load(path):
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


def save(path, obj):
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(',', ':'))


def is_exact_group(name):
    return bool(re.match(r'^G(0[1-9]|1[01]b?)k?( حماية| ترتيب)?$', name)) or name in ('G49', 'G50', 'G51')


def group_years(name, curve, tr, year_first, year_last):
    by_year = {}
    for dt, eq in curve:
        y = int(dt[:4])
        by_year[y] = (dt, eq)  # آخر نقطة في السنة
    years = []
    prev_eq = None
    for y in sorted(by_year):
        dt, eq = by_year[y]
        opening = 100000 if prev_eq is None else prev_eq
        ret = round((eq / opening - 1) * 100, 2) if opening else 0.0
        rows = [t for t in tr if str(t[2])[:4] == str(y)]
        pcts = [t[9] for t in rows if isinstance(t[9], (int, float))]
        wins = sum(1 for p in pcts if p > 0)
        peak = opening
        dd = 0.0
        for d2, v2 in curve:
            if int(d2[:4]) != y:
                continue
            if v2 > peak:
                peak = v2
            if peak:
                dd = max(dd, (peak - v2) / peak * 100)
        rec = {
            'y': y,
            'ret': ret,
            'eq': int(round(eq)),
            'open': int(round(opening)),
            'n': len(rows),
            'win': round(100.0 * wins / len(rows), 1) if rows else 0.0,
            'dd': round(dd, 1),
            'best': round(max(pcts), 1) if pcts else 0.0,
            'worst': round(min(pcts), 1) if pcts else 0.0,
        }
        partial = False
        if y == min(by_year):
            first_dt = curve[0][0]
            if year_first.get(y) and first_dt > year_first[y]:
                partial = True
        if y == max(by_year):
            if year_last.get(y) and dt < year_last[y]:
                partial = True
        if partial:
            rec['partial'] = True
        years.append(rec)
        prev_eq = eq
    return years


def main():
    data = load(os.path.join(D, 'data.json'))
    curves = load(os.path.join(D, 'curves.json'))
    old = load(os.path.join(D, 'yearly.json'))
    old_by_name = {r['n']: r for r in old}

    groups = data['g']
    names = [g['n'] for g in groups]

    # أول/آخر تاريخ تداول في كل سنة على مستوى كل المجموعات (للتفريق بين سنة كاملة وسنة جزئية).
    year_first, year_last = {}, {}
    for pts in curves.values():
        for dt, _ in pts:
            y = int(dt[:4])
            if y not in year_first or dt < year_first[y]:
                year_first[y] = dt
            if y not in year_last or dt > year_last[y]:
                year_last[y] = dt

    out = []
    derived = 0
    for name in names:
        if is_exact_group(name) and name in old_by_name:
            out.append(old_by_name[name])
            continue
        if name not in curves:
            print('yearly_all: %s مفيش منحنى' % name, file=sys.stderr)
            return 1
        tr_path = os.path.join(D, 'tr', name + '.json')
        tr = load(tr_path).get('t', []) if os.path.exists(tr_path) else []
        yrs = group_years(name, curves[name], tr, year_first, year_last)
        if not yrs:
            print('yearly_all: %s مفيش سنوات' % name, file=sys.stderr)
            return 1
        out.append({'n': name, 'years': yrs})
        derived += 1

    save(os.path.join(D, 'yearly.json'), out)
    print('yearly_all: %d groups (%d exact kept, %d derived)' % (len(out), len(out) - derived, derived))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
