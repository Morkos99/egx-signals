#!/usr/bin/env python3
"""يكتب بصمة صغيرة بعد تشغيل كامل: عدد المجموعات وأرقام أول مجموعة.
مش بيلمس أي ملف منشور. بيساعد نتأكد إن الحسابات عملت فعلًا.
"""
import json, os

d = json.load(open('docs/data.json', encoding='utf-8'))
g = d['g'][0]
key = '2017-2026' if '2017-2026' in g['p'] else list(g['p'])[-1]
st = {
    'run_id': os.environ.get('GITHUB_RUN_ID'),
    'groups': len(d['g']),
    'first': g['n'],
    'cum': g['p'][key]['cum'],
    'trades': g['p'][key]['trades'],
    'trades_all_keys': len(json.load(open('engine/egx-instinct/report/trades_all.json', encoding='utf-8'))),
}
json.dump(st, open('engine/last_run.json', 'w', encoding='utf-8'), ensure_ascii=False)
print(st)
