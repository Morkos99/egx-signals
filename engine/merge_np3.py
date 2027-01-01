#!/usr/bin/env python3
"""بند 30ل: يدخل الـ29 مسار جديد (F01–F29) ونسخهم الأربعة في الموقع المنشور.

المصدر: engine/np3/{data,curves,summary}.json — ناتج فحص المؤشرات في egx-key-scanner
(فرع feature/indicator-screening، كوميت 9020cad). الملفات ثابتة (باك تست تاريخي) ومحفوظة
في الريبو، فالدمج بيتكرر كل يوم بنفس النتيجة.

بيضيف من غير ما يستبدل أي حاجة موجودة: الـ48 والـ49 وG50 وG51 زي ما هما.
لو المجموعة موجودة أصلاً بنفس الاسم، بتتحل مكانها بالنسخة الجديدة.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'engine', 'np3')
D = os.path.join(ROOT, 'docs')


def load(p):
    with open(p, encoding='utf-8') as fh:
        return json.load(fh)


def dump(obj, p):
    with open(p, 'w', encoding='utf-8') as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(',', ':'))


def main():
    src_data = load(os.path.join(SRC, 'data.json'))
    src_curves = load(os.path.join(SRC, 'curves.json'))
    src_summary = load(os.path.join(SRC, 'summary.json'))

    new_groups = src_data.get('g') or []
    # Drawdown is a magnitude everywhere else on the site; normalize a negative source value.
    for g in new_groups:
        for q in g.get('p', {}).values():
            if isinstance(q.get('dd'), (int, float)):
                q['dd'] = abs(q['dd'])
    for v in src_summary.values():
        if isinstance(v.get('dd'), (int, float)):
            v['dd'] = abs(v['dd'])
    names = [g['n'] for g in new_groups]
    if not names:
        print('merge_np3: مفيش مجموعات في المصدر', file=sys.stderr)
        return 1

    data = load(os.path.join(D, 'data.json'))
    curves = load(os.path.join(D, 'curves.json'))
    summary = load(os.path.join(D, 'summary.json'))

    keep = [g for g in data['g'] if g['n'] not in names]
    data['g'] = keep + new_groups

    for n in names:
        pts = src_curves.get(n)
        if not pts:
            print('merge_np3: %s مفيش منحنى في المصدر' % n, file=sys.stderr)
            return 1
        curves[n] = pts
    for n, v in src_summary.items():
        summary[n] = v

    dump(data, os.path.join(D, 'data.json'))
    dump(curves, os.path.join(D, 'curves.json'))
    dump(summary, os.path.join(D, 'summary.json'))
    print('np3 merged: %d مجموعة، الإجمالي %d' % (len(names), len(data['g'])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
