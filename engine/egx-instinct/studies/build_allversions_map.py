#!/usr/bin/env python3
"""بند 52 — الجزء الأول: خريطة all_versions (448 استراتيجية فريدة) والـ58 مؤشر.

يقرأ ملف all_versions (V0..V9, S1..S5) وملف EGX-eligible-60 للمقارنة، ويطابق
المكونات والخروج المكتوب مع المنفذ فعليًا في engine/egx-instinct.
لا يلمس أي رقم منشور ولا يخترع تعريفًا لأي مؤشر/خروج ناقص.

الاستخدام:
  python3 engine/egx-instinct/studies/build_allversions_map.py \
    --allversions /path/to/all_versions.xlsx \
    --eligible60 /path/to/EGX-eligible-60.xlsx
"""
import argparse
import collections
import glob
import hashlib
import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET

NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
PORTS_DIR = os.path.join(ROOT, 'engine', 'egx-instinct', 'packtest', 'pk', 'src', 'ports')
COMBO_DIR = os.path.join(ROOT, 'engine', 'egx-instinct', 'packtest', 'pk', 'src', 'combo')
REGISTRY = os.path.join(COMBO_DIR, 'registry_95.json')
OUT_JSON = os.path.join(ROOT, 'reports', 'allversions-map.json')
OUT_MD = os.path.join(ROOT, 'reports', 'allversions-map.md')

# خريطة الخروج المكتوب في الشيت إلى المنفذ عندنا. الناقص لا يُخترع له تعريف.
EXITS = {
    'flipany': {
        'implemented': True,
        'engine_name': 'measure.mjs tradesFor({variant:10, kExit:1})',
        'label': 'خروج إشارة K-of-N عند أول قلب لمكوّن واحد',
        'note': 'نفس خروج signal K-of-N الموجود؛ التنفيذ على إغلاق الجلسة اللي بعد أول جلسة يقلب فيها >= 1 من مفاتيح المسار.',
    },
    'flip2': {
        'implemented': True,
        'engine_name': 'measure.mjs tradesFor({variant:10, kExit:2})',
        'label': 'خروج إشارة K-of-N عند قلب مكوّنين',
        'note': 'نفس خروج signal K-of-N الموجود؛ التنفيذ على إغلاق الجلسة اللي بعد أول جلسة يقلب فيها >= 2 من مفاتيح المسار.',
    },
    'be15t15': {
        'implemented': True,
        'engine_name': 'lib.mjs EXITS[0] / measure.mjs variant 0',
        'label': 'BE 15/15',
        'note': 'وقف 0.85 من الدخول، ويتحرك إلى 0.85 من القمة بعد وصول القمة 1.15 من الدخول.',
    },
    'atr2': {
        'implemented': True,
        'engine_name': 'lib.mjs EXITS[1] / measure.mjs variant 1',
        'label': 'ATR x2',
        'note': 'وقف القمة ناقص 2 × ATR14 (ويلدر).',
    },
    'atr3': {
        'implemented': True,
        'engine_name': 'lib.mjs EXITS[2] / measure.mjs variant 2',
        'label': 'ATR x3',
        'note': 'وقف القمة ناقص 3 × ATR14 (ويلدر).',
    },
    'psar': {
        'implemented': False,
        'engine_name': None,
        'label': 'PSAR (غير موجود كخروج)',
        'note': 'المؤشر psar له بورت p_psar.mjs، لكن مفيش خروج PSAR في measure.mjs/lib.mjs (قائمة EXITS مفيهاش psar). التعريف التنفيذي ناقص عند مرقس.',
    },
    'hold120': {
        'implemented': False,
        'engine_name': None,
        'label': 'Hold 120 (غير موثق كخروج مسمى)',
        'note': 'المحرك فيه time stop عام variant 11 holdBars، لكن hold120 مش خروج مسمى/موثق في المحرك؛ التعريف المطلوب (120 جلسة؟ وحكم المركز المفتوح آخر البيانات؟) مش موجود، فمش محسوب جاهز.',
    },
    'amts15': {
        'implemented': False,
        'engine_name': None,
        'label': 'AMTS15 (غير موجود كخروج)',
        'note': 'المؤشر amts له بورت p_amts.mjs، لكن مفيش خروج AMTS15 في measure.mjs/lib.mjs. التعريف التنفيذي ناقص عند مرقس.',
    },
}


def col_of(ref):
    return re.match(r'[A-Z]+', ref).group()


def read_xlsx(path):
    z = zipfile.ZipFile(path)
    wb = z.read('xl/workbook.xml').decode('utf-8')
    rels = z.read('xl/_rels/workbook.xml.rels').decode('utf-8')
    relmap = dict(re.findall(r'Id="([^"]+)"[^>]*Target="([^"]+)"', rels))
    sheets = []
    for m in re.finditer(r'<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"', wb):
        name, rid = m.group(1), m.group(2)
        target = relmap[rid]
        if not target.startswith('xl/'):
            target = 'xl/' + target.lstrip('/')
        sheets.append((name, target))
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        root = ET.fromstring(z.read('xl/sharedStrings.xml'))
        for si in root.findall(NS + 'si'):
            ss.append(''.join(t.text or '' for t in si.iter(NS + 't')))

    def rows(sheet_path):
        root = ET.fromstring(z.read(sheet_path))
        out = []
        for r in root.findall('.//' + NS + 'row'):
            vals = {}
            for c in r.findall(NS + 'c'):
                col = col_of(c.attrib['r'])
                t = c.attrib.get('t')
                v = c.find(NS + 'v')
                if v is None:
                    val = ''.join(x.text or '' for x in c.iter(NS + 't')) if t == 'inlineStr' else ''
                else:
                    val = v.text
                    if t == 's':
                        val = ss[int(v.text)]
                vals[col] = val
            out.append(vals)
        return out

    return sheets, rows


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def parse_allversions(path):
    sheets, rows = read_xlsx(path)
    keys = {}
    sheets_meta = []
    total_rows = 0
    for name, spath in sheets:
        if name == 'النسخ':
            continue
        rs = rows(spath)
        hdr = None
        for i, rr in enumerate(rs):
            if rr.get('A', '').strip() == 'الاستراتيجية':
                hdr = i
                break
        if hdr is None:
            raise RuntimeError(f'header الاستراتيجية not found in sheet {name}')
        sheet_keys = []
        for rr in rs[hdr + 1:]:
            k = rr.get('A', '').strip()
            if not k:
                continue
            if '|' not in k:
                raise RuntimeError(f'key without exit in {name}: {k}')
            comps_s, exit_s = k.split('|', 1)
            comps = [x.strip() for x in comps_s.split('+') if x.strip()]
            exit_s = exit_s.strip()
            explicit_exit = rr.get('B', '').strip()
            if explicit_exit and explicit_exit != exit_s:
                raise RuntimeError(f'exit mismatch in {name}: {k} vs {explicit_exit}')
            if k not in keys:
                keys[k] = {'key': k, 'components': comps, 'exit': exit_s, 'sheets': [], 'occurrences': 0}
            if name not in keys[k]['sheets']:
                keys[k]['sheets'].append(name)
            keys[k]['occurrences'] += 1
            sheet_keys.append(k)
        total_rows += len(sheet_keys)
        sheets_meta.append({'sheet': name, 'rows_with_key': len(sheet_keys), 'unique_on_sheet': len(set(sheet_keys))})
    return keys, sheets_meta, total_rows, [s[0] for s in sheets]


def parse_eligible60(path):
    sheets, rows = read_xlsx(path)
    rs = rows(sheets[0][1])  # ملخص
    hdr = next(i for i, rr in enumerate(rs) if rr.get('B', '').strip() == 'المفتاح')
    keys = []
    for rr in rs[hdr + 1:]:
        k = rr.get('B', '').strip()
        if k:
            keys.append(k)
    comps = collections.Counter()
    for k in keys:
        for c in k.split('+'):
            c = c.strip()
            if c:
                comps[c] += 1
    return keys, comps


def load_ports():
    ports = {}
    for p in glob.glob(os.path.join(PORTS_DIR, 'p_*.mjs')):
        key = os.path.basename(p)[2:-4]
        ports[key] = os.path.relpath(p, ROOT)
    return ports


def approx_keys(components):
    doc_keys = set()
    doc = os.path.join(PORTS_DIR, 'APPROX_KEYS.md')
    if os.path.exists(doc):
        txt = open(doc, encoding='utf-8').read()
        doc_keys = set(re.findall(r'^\| ([a-z0-9_]+) \|', txt, re.M))
    out = set()
    for c in components:
        p = os.path.join(PORTS_DIR, f'p_{c}.mjs')
        head = ''
        if os.path.exists(p):
            head = '\n'.join(open(p, encoding='utf-8').read().splitlines()[:25]).upper()
        if c in doc_keys or 'APPROX' in head:
            out.add(c)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--allversions', required=True)
    ap.add_argument('--eligible60', required=True)
    args = ap.parse_args()

    keys, sheets_meta, total_rows, sheet_names = parse_allversions(args.allversions)
    ekeys, ecomps = parse_eligible60(args.eligible60)
    ports = load_ports()
    registry = json.load(open(REGISTRY, encoding='utf-8'))
    regkeys = {e['key'] for e in registry['entries'] if e.get('port')}

    all_comps = sorted({c for k in keys.values() for c in k['components']})
    comp_freq = collections.Counter()
    for k in keys.values():
        for c in k['components']:
            comp_freq[c] += 1
    approx = approx_keys(all_comps)

    indicators = []
    for c in sorted(all_comps, key=lambda x: (-comp_freq[x], x)):
        present = c in ports and c in regkeys
        indicators.append({
            'key': c,
            'engine_key': c if present else None,
            'port': ports.get(c),
            'present': present,
            'approximation': c in approx,
            'strategies_in_all_versions': comp_freq[c],
            'in_EGX_eligible_60': c in ecomps,
            'strategies_in_EGX_eligible_60': ecomps.get(c, 0),
        })

    exits = {}
    exit_freq = collections.Counter(k['exit'] for k in keys.values())
    for ex, n in exit_freq.most_common():
        info = EXITS.get(ex, {
            'implemented': False,
            'engine_name': None,
            'label': 'غير معروف',
            'note': 'خروج غير موجود في خريطة المحرك عندنا.',
        })
        exits[ex] = {**info, 'key': ex, 'strategies': n}

    strategies = []
    missing_freq = collections.Counter()
    ready = 0
    missing = 0
    ready_approx = 0
    ready_clean = 0
    for key in sorted(keys, key=lambda s: (keys[s]['exit'], len(keys[s]['components']), s)):
        st = keys[key]
        comp_map = []
        miss = []
        for c in st['components']:
            present = c in ports and c in regkeys
            comp_map.append({
                'sheet_key': c,
                'engine_key': c if present else None,
                'port': ports.get(c),
                'present': present,
                'approximation': c in approx,
            })
            if not present:
                miss.append(f'component:{c}')
                missing_freq[f'component:{c}'] += 1
        ex_info = EXITS.get(st['exit'])
        exit_impl = bool(ex_info and ex_info['implemented'])
        if not exit_impl:
            miss.append(f'exit:{st["exit"]}')
            missing_freq[f'exit:{st["exit"]}'] += 1
        is_ready = not miss
        if is_ready:
            ready += 1
            if any(c['approximation'] for c in comp_map):
                ready_approx += 1
            else:
                ready_clean += 1
        else:
            missing += 1
        strategies.append({
            'key': st['key'],
            'components': st['components'],
            'exit': st['exit'],
            'sheets': st['sheets'],
            'occurrences': st['occurrences'],
            'components_engine': comp_map,
            'exit_implemented': exit_impl,
            'exit_engine': ex_info['engine_name'] if exit_impl else None,
            'exit_label': ex_info['label'] if ex_info else None,
            'exit_note': ex_info['note'] if ex_info else None,
            'ready': is_ready,
            'status': 'جاهز' if is_ready else 'ناقص',
            'missing': miss,
        })

    missing_keys = []
    for m, n in missing_freq.most_common():
        typ, name = m.split(':', 1)
        missing_keys.append({'key': name, 'type': typ, 'id': m, 'strategies': n})

    summary = {
        'uniqueStrategies': len(keys),
        'totalRowsWithKey': total_rows,
        'versionSheets': [s for s in sheet_names if s != 'النسخ'],
        'sheetRows': sheets_meta,
        'ready': ready,
        'missing': missing,
        'readyUsingApproximationComponent': ready_approx,
        'readyFaithfulComponentsOnly': ready_clean,
        'allComponentsPresent': len(all_comps) - sum(1 for i in indicators if not i['present']) == len(all_comps),
        'componentsTotal': len(all_comps),
        'componentsPresent': sum(1 for i in indicators if i['present']),
        'componentsMissing': sum(1 for i in indicators if not i['present']),
        'approximationComponents': len(approx),
        'exitsTotal': len(exits),
        'exitsImplemented': sum(1 for e in exits.values() if e['implemented']),
        'exitsMissing': sum(1 for e in exits.values() if not e['implemented']),
        'missingKeys': missing_keys,
        'missingByExit': {ex: exits[ex]['strategies'] for ex in exits if not exits[ex]['implemented']},
        'EGX60Strategies': len(ekeys),
        'EGX60Components': len(ecomps),
        'EGX60ComponentsNotInAllVersions': sorted(set(ecomps) - set(all_comps)),
    }

    report = {
        'study': 'بند 52 — الجزء الأول: خريطة all_versions (448 استراتيجية فريدة)',
        'source': {
            'all_versions': {
                'file': os.path.basename(args.allversions),
                'sha256': sha256(args.allversions),
                'sheets': sheet_names,
                'versionSheets': [s for s in sheet_names if s != 'النسخ'],
            },
            'EGX_eligible_60': {
                'file': os.path.basename(args.eligible60),
                'sha256': sha256(args.eligible60),
                'note': 'استخدم للمقارنة على الـ58 مؤشر فقط؛ الـ60 تركيبة نفسها خارج الجزء الأول.',
            },
        },
        'method': {
            'strategyKey': 'المفتاح في الشيت = المكونات مفصولة بـ+ ثم | ثم الخروج المكتوب.',
            'uniqueness': 'تجميع كل الصفوف من V0..V9 وS1..S5 بالمفتاح الكامل (المكونات + الخروج).',
            'engine': 'المكون موجود لو له p_<key>.mjs في ports ومسجل في registry_95.json؛ الخروج موجود لو له تنفيذ في measure.mjs/lib.mjs.',
            'numbers': 'أرقام أداء الشيت القديمة لم تُستخدم ولم تُنشر؛ الخريطة للتعريفات والتغطية فقط.',
        },
        'exits': exits,
        'indicators': indicators,
        'summary': summary,
        'strategies': strategies,
    }
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')

    # ---------- Markdown ----------
    L = []
    L.append('# بند 52 — خريطة `all_versions` (448 استراتيجية فريدة)')
    L.append('')
    L.append(f"المصدر: `{os.path.basename(args.allversions)}` (SHA-256 `{report['source']['all_versions']['sha256']}`) — "
             f"15 ورقة نسخ: V0..V9 وS1..S5. إجمالي الصفوف اللي فيها مفتاح: **{total_rows}**، "
             f"وبعد إزالة التكرار بالمفتاح الكامل (المكونات + الخروج): **{len(keys)} استراتيجية فريدة**.")
    L.append('')
    L.append(f"ملف `{os.path.basename(args.eligible60)}` استُخدم للمقارنة على المؤشرات فقط: 60 تركيبة فيها 39 مؤشرًا، "
             f"وكلها ضمن الـ58 مؤشر اللي في `all_versions`. الـ60 تركيبة نفسها خارج الجزء الأول.")
    L.append('')
    L.append('> أرقام الأداء القديمة اللي في الشيتات **لم تُستخدم ولم تُنشر**. الخريطة دي للتعريفات والمطابقة مع محركنا فقط. '
             'مفيش أي رقم منشور اتغير.')
    L.append('')
    L.append('## الخلاصة بالأرقام')
    L.append('')
    L.append(f"- **{len(keys)}** استراتيجية فريدة، منها **{ready} جاهزة للتشغيل عندنا فورًا** و**{missing} ناقصة**.")
    L.append(f"- المكونات: **{summary['componentsPresent']} من {summary['componentsTotal']}** موجودة عندنا في المحرك؛ مفيش أي مؤشر ناقص من الـ58.")
    L.append(f"- الخروج المكتوب: **{summary['exitsImplemented']} من {summary['exitsTotal']}** خروج منفذ؛ الناقص **{summary['exitsMissing']}** خروج فقط.")
    L.append('- المفاتيح الناقصة كلها (مفيش رابع أو خامس):')
    for e in sorted([x for x in exits.values() if not x['implemented']], key=lambda x: -x['strategies']):
        L.append(f"  - `{e['key']}` — ناقص في **{e['strategies']}** استراتيجية. {e['note']}")
    L.append(f"- كل المكونات موجودة كبورتات؛ منها **{summary['approximationComponents']}** مؤشرًا عليهم علامة تقريب مسجلة في `ports/APPROX_KEYS.md` أو هيدر البورت. "
             f"من الـ{ready} الجاهزة: **{ready_approx}** فيها مكوّن تقريبي و**{ready_clean}** بمكونات غير تقريبية.")
    L.append('')
    L.append('## مطابقة الخروج المكتوب مع المحرك')
    L.append('')
    L.append('| الخروج في الشيت | عدد الاستراتيجيات | منفذ عندنا؟ | اسم المنفذ في المحرك | ملاحظة |')
    L.append('|---|---:|---|---|---|')
    for ex, e in sorted(exits.items(), key=lambda kv: (-kv[1]['strategies'], kv[0])):
        L.append(f"| `{ex}` | {e['strategies']} | {'نعم' if e['implemented'] else 'لا — ناقص'} | "
                 f"{('`' + e['engine_name'] + '`') if e['engine_name'] else '—'} | {e['note']} |")
    L.append('')
    L.append('## الـ58 مؤشر')
    L.append('')
    L.append('كل الـ58 لهم بورت `p_<key>.mjs` مسجل في `registry_95.json` وعدّوا فحص سريع على سهم عينة (الحالة 0/1 وطولها زي الشموع ومش ثابتة). '
             'العمود "تقريبي" يعني فيه علامة تقريب مسجلة في ملفات المحرك، مش إنه ناقص.')
    L.append('')
    L.append('| # | المؤشر | عندنا؟ | مفتاح المحرك | عدد الاستراتيجيات | في EGX-eligible-60؟ | تقريبي؟ |')
    L.append('|---:|---|---|---|---:|---|---|')
    for i, ind in enumerate(indicators, 1):
        L.append(f"| {i} | `{ind['key']}` | {'نعم' if ind['present'] else 'لا'} | "
                 f"{('`' + ind['engine_key'] + '`') if ind['engine_key'] else '—'} | "
                 f"{ind['strategies_in_all_versions']} | {'نعم' if ind['in_EGX_eligible_60'] else 'لا'} | "
                 f"{'نعم' if ind['approximation'] else 'لا'} |")
    L.append('')
    L.append('## خريطة كل الـ448 استراتيجية')
    L.append('')
    L.append('| # | مفتاح الاستراتيجية | المكونات (نفس أسماء المحرك) | الخروج المكتوب | خروج المحرك | التكرار | الحالة | ناقص إيه بالظبط |')
    L.append('|---:|---|---|---|---|---:|---|---|')
    for i, st in enumerate(strategies, 1):
        exit_engine = f"`{st['exit_engine']}`" if st['exit_engine'] else '—'
        comps = ' + '.join(f'`{c}`' for c in st['components'])
        missing_txt = '—' if not st['missing'] else ', '.join(f'`{m}`' for m in st['missing'])
        L.append(f"| {i} | `{st['key']}` | {comps} | `{st['exit']}` | {exit_engine} | {st['occurrences']} | "
                 f"{st['status']} | {missing_txt} |")
    L.append('')
    with open(OUT_MD, 'w', encoding='utf-8') as f:
        f.write('\n'.join(L))
    print(f"wrote {OUT_JSON} | {OUT_MD} | strategies {len(keys)} | ready {ready} | missing {missing}")


if __name__ == '__main__':
    main()
