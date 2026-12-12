#!/usr/bin/env python3
"""تحديث egx100.json تلقائيًا من موقع البورصة المصرية (Index Since Inception للـEGX100).
يقرأ الصفحة الرسمية، يستخرج (تاريخ، قيمة)، يضيف الجديد فقط، ويتأكد إن القيمة الجديدة معقولة.
لو الصفحة مش متاحة أو القيمة مش منطقية: يطبع تحذير ويخرج بكود 1 من غير ما يلمس الملف.
"""
import re, html, json, sys, os, subprocess

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'docs', 'egx100.json')
URL = "https://www.egx.com.eg/en/indexdata.aspx?nav=4&type=5"

def fetch(url):
    r = subprocess.run(['curl','-s','--max-time','60','-H','User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
                        '-H','Accept-Language: en-US,en;q=0.9', url], capture_output=True, text=True)
    return r.stdout or ''

def parse(doc):
    rows = re.findall(r'<tr[^>]*>(.*?)</tr>', doc, re.S | re.I)
    out = {}
    for r in rows:
        cells = [html.unescape(re.sub('<[^>]+>', '', c)).replace('\t', ' ').strip()
                 for c in re.findall(r'<td[^>]*>(.*?)</td>', r, re.S | re.I)]
        cells = [c for c in cells if c]
        if len(cells) < 2:
            continue
        m = re.fullmatch(r'(\d{2})/(\d{2})/(\d{4})', cells[0])
        if not m:
            continue
        try:
            v = float(cells[1].replace(',', ''))
        except ValueError:
            continue
        out[f"{m.group(3)}-{m.group(2)}-{m.group(1)}"] = v
    return out

def main():
    old = json.load(open(OUT)) if os.path.exists(OUT) else []
    have = {d: v for d, v in old}
    last_date = old[-1][0] if old else None
    last_val = old[-1][1] if old else None
    doc = fetch(URL)
    if len(doc) < 5000:
        print(f"WARN: صفحة البورصة مش راجعة ({len(doc)} بايت) — egx100.json زي ما هو")
        return 1
    new = parse(doc)
    if not new:
        print("WARN: مفيش صفوف اتقريت من صفحة البورصة — egx100.json زي ما هو")
        return 1
    added = []
    for d, v in sorted(new.items()):
        if last_date and d <= last_date:
            continue
        if last_val and not (0.75 * last_val <= v <= 1.25 * last_val):
            print(f"WARN: القيمة {v} في {d} بعيدة عن آخر قيمة {last_val} بأكتر من 25% — مرفوضة")
            return 1
        have[d] = v
        last_val = v
        last_date = d
        added.append((d, v))
    if not added:
        print(f"egx100.json: مفيش جديد (آخر تاريخ {old[-1][0] if old else '—'})")
        return 0
    data = sorted(have.items())
    json.dump([[d, v] for d, v in data], open(OUT, 'w'), separators=(',', ':'))
    print(f"egx100.json: +{len(added)} جلسة، آخرها {added[-1][0]} = {added[-1][1]} (الإجمالي {len(data)})")
    return 0

if __name__ == '__main__':
    sys.exit(main())
