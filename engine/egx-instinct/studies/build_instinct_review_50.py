#!/usr/bin/env python3
"""بند 50 — ملاحظات الريفيو على أرقام إنستنكت: أدلة + إعادة تشغيل V2/V3 + تفكيك أعلى عائدين.

يقرأ all_versions (002).xlsx، يستخرج أدلة الملاحظات الثلاثة، يشغّل V2/V3 في محركنا بكامل
التكاليف عبر study_instinct_review_50.mjs، ويكتب reports/instinct-review-notes.{md,json}.
لا يلمس أي رقم منشور.
"""
import argparse
import collections
import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import tempfile
import zipfile
import xml.etree.ElementTree as ET

NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
OUT_JSON = os.path.join(ROOT, 'reports', 'instinct-review-notes.json')
OUT_MD = os.path.join(ROOT, 'reports', 'instinct-review-notes.md')
NODE_RUNNER = os.path.join(HERE, 'study_instinct_review_50.mjs')

AVAILABLE_EXITS = {'flipany', 'flip2', 'be15t15', 'atr2', 'atr3'}
MISSING_EXITS = {'psar', 'amts15', 'hold120'}
EXIT_REASONS = {
    'psar': 'مؤشر psar موجود، لكن مفيش خروج PSAR في المحرك؛ التعريف التنفيذي ناقص.',
    'amts15': 'مؤشر amts موجود، لكن مفيش خروج AMTS15 في المحرك؛ التعريف التنفيذي ناقص.',
    'hold120': 'مفيش خروج hold120 موثق في المحرك؛ التعريف التنفيذي ناقص.',
}
WINDOW_INSTINCT = ('2017-01-01', '2026-12-03')
WINDOW_ENGINE = ('2017-01-01', '2026-12-31')
INSTINCT_LIB_LINES = {
    '4-6': '//   cost       : cost model is a single switch (COST_MODEL below). cost_0.5pct_slippage_only = slippage 0.5% each side, zero fees (items 3, 4); cost_slip0.5_comm0.18_2egp = the same slippage plus 0.18% per side and a fixed EGP 2 per order (default).',
    '20-21': '// cost_0.5pct_slippage_only  : slippage 0.5% per side, zero fees. This is spec_v1 clauses 3 and 4 and the model behind every number published so far.',
    '29': "'cost_0.5pct_slippage_only': { slip: 0.005, comm: 0.0, feeEgp: 0, wholeShares: false },",
    '31': "'cost_slip0.5_comm0.18_2egp': { slip: 0.005, comm: 0.0018, feeEgp: 2, wholeShares: true },",
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def read_xlsx_numbered(path):
    z = zipfile.ZipFile(path)
    wb = z.read('xl/workbook.xml').decode('utf-8')
    rels = z.read('xl/_rels/workbook.xml.rels').decode('utf-8')
    relmap = dict(re.findall(r'Id="([^"]+)"[^>]*Target="([^"]+)"', rels))
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        root = ET.fromstring(z.read('xl/sharedStrings.xml'))
        for si in root.findall(NS + 'si'):
            ss.append(''.join(t.text or '' for t in si.iter(NS + 't')))
    out = {}
    for m in re.finditer(r'<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"', wb):
        name, rid = m.group(1), m.group(2)
        sp = relmap[rid]
        if not sp.startswith('xl/'):
            sp = 'xl/' + sp.lstrip('/')
        root = ET.fromstring(z.read(sp))
        rows = []
        for r in root.findall('.//' + NS + 'row'):
            vals = {}
            for c in r.findall(NS + 'c'):
                col = re.match(r'[A-Z]+', c.attrib['r']).group()
                t = c.attrib.get('t')
                v = c.find(NS + 'v')
                if v is None:
                    val = ''.join(x.text or '' for x in c.iter(NS + 't')) if t == 'inlineStr' else ''
                else:
                    val = v.text
                    if t == 's':
                        val = ss[int(v.text)]
                vals[col] = val
            rows.append((int(r.attrib.get('r', '0')), vals))
        out[name] = rows
    return out


def sheet_data(rows):
    hdr = next(n for n, v in rows if v.get('A', '').strip() == 'الاستراتيجية')
    return [(n, v) for n, v in rows if n > hdr and v.get('A', '').strip()]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--allversions', required=True)
    ap.add_argument('--engine-result', default=None)
    ap.add_argument('--run-engine', action='store_true', help='شغّل study_instinct_review_50.mjs لإنتاج نتيجة المحرك')
    args = ap.parse_args()

    sheets = read_xlsx_numbered(args.allversions)
    v1 = sheet_data(sheets['V1'])
    v2 = sheet_data(sheets['V2'])
    v3 = sheet_data(sheets['V3'])
    d1 = {v['A']: v for _, v in v1}
    d2 = {v['A']: v for _, v in v2}
    d3 = {v['A']: v for _, v in v3}
    numeric_cols = 'DEFGHIJKLMNOPQRSTUVWXY'
    diffs_v1_v2 = sum(1 for k in d1 for c in numeric_cols if d1[k].get(c, '') != d2[k].get(c, ''))
    diffs_v1_v3 = sum(1 for k in d1 for c in numeric_cols if d1[k].get(c, '') != d3[k].get(c, ''))
    diffs_v2_v3 = sum(1 for k in d2 for c in numeric_cols if d2[k].get(c, '') != d3[k].get(c, ''))
    v3_aa = sum(1 for _, v in v3 if v.get('AA', '').strip())
    book_intro = dict(sheets['النسخ']).get(2, {}).get('A', '')
    version_rows = {}
    for n, v in sheets['النسخ']:
        if v.get('B') in ('V0', 'V1', 'V2', 'V3'):
            version_rows[v['B']] = {'row': n, 'D': v.get('D', ''), 'E': v.get('E', ''), 'G': v.get('G', '')}
    v2_note = dict(sheets['V2']).get(2, {}).get('A', '')
    v3_note = dict(sheets['V3']).get(2, {}).get('A', '')

    # input for the engine: V2/V3 130 keys (identical sets/values)
    strategies_input = []
    for _, v in v2:
        k = v['A']
        comps, ex = k.split('|', 1)
        strategies_input.append({'key': k, 'components': comps.split('+'), 'exit': ex})

    tmpdir = tempfile.mkdtemp(prefix='instinct50_')
    engine_json_path = args.engine_result
    if args.run_engine or not engine_json_path:
        inp = os.path.join(tmpdir, 'input.json')
        engine_json_path = os.path.join(tmpdir, 'engine.json')
        with open(inp, 'w', encoding='utf-8') as f:
            json.dump({'strategies': strategies_input}, f, ensure_ascii=False)
        subprocess.run(['node', NODE_RUNNER, inp, engine_json_path], check=True, cwd=ROOT)
    with open(engine_json_path, encoding='utf-8') as f:
        eng = json.load(f)
    eres = eng['results']

    # full comparison rows (V2 and V3 have the same keys/numbers)
    rows = []
    for n, v in v2:
        key = v['A']
        comps, ex = key.split('|', 1)
        inst = {
            'noSlipPct': float(v['D']),
            'afterSlipPct': float(v['E']),
            'excessNoSlipPts': float(v['F']),
            'excessAfterSlipPts': float(v['G']),
            'ddPct': float(v['H']),
            'trades': int(float(v['I'])),
            'avgTradeAfterSlipPct': float(v['J']),
            'avgTradeNoSlipPct': float(v['K']),
            'winRatePct': float(v['M']),
            'profitFactor': float(v['N']),
            'worstTradePct': float(v['O']),
            'stabilityNote': v.get('Z', ''),
            'refusalModelReturnPct': float(v['AA']) if v.get('AA', '').strip() else None,
        }
        e = eres.get(key)
        if e and e['status'] == 'measured':
            em = e['engine']
            diff = {
                'returnPp': round(em['cum'] - inst['afterSlipPct'], 1),
                'winRatePp': round(em['winRate'] - inst['winRatePct'], 1),
                'trades': em['trades'] - inst['trades'],
            }
            rows.append({
                'key': key, 'components': comps.split('+'), 'exit': ex,
                'sheets': ['V1', 'V2', 'V3'],
                'status': 'measured',
                'instinct': inst,
                'engine': em,
                'diff': diff,
            })
        else:
            rows.append({
                'key': key, 'components': comps.split('+'), 'exit': ex,
                'sheets': ['V1', 'V2', 'V3'],
                'status': 'unmeasured',
                'reason': EXIT_REASONS.get(ex, 'خروج غير منفذ في المحرك.'),
                'missingExit': ex,
                'instinct': inst,
                'engine': None,
                'diff': None,
            })

    measured = [r for r in rows if r['status'] == 'measured']
    unmeasured = [r for r in rows if r['status'] == 'unmeasured']
    by_exit = collections.Counter(r['exit'] for r in measured)
    un_by_exit = collections.Counter(r['exit'] for r in unmeasured)

    def stats_for(rs):
        es = [r['engine']['cum'] for r in rs]
        ins = [r['instinct']['afterSlipPct'] for r in rs]
        diffs = [r['diff']['returnPp'] for r in rs]
        wins = [r['diff']['winRatePp'] for r in rs]
        trades_d = [r['diff']['trades'] for r in rs]
        srt = lambda a: sorted(a)
        median = lambda a: (srt(a)[len(a) // 2] if len(a) % 2 else (srt(a)[len(a) // 2 - 1] + srt(a)[len(a) // 2]) / 2) if a else None
        mean = lambda a: sum(a) / len(a) if a else None
        best = max(rs, key=lambda r: r['engine']['cum']) if rs else None
        return {
            'count': len(rs),
            'meanInstinctAfterSlipPct': round(mean(ins), 1) if rs else None,
            'medianInstinctAfterSlipPct': round(median(ins), 1) if rs else None,
            'meanEngineCumPct': round(mean(es), 1) if rs else None,
            'medianEngineCumPct': round(median(es), 1) if rs else None,
            'meanReturnDiffPp': round(mean(diffs), 1) if rs else None,
            'medianReturnDiffPp': round(median(diffs), 1) if rs else None,
            'minReturnDiffPp': round(min(diffs), 1) if rs else None,
            'maxReturnDiffPp': round(max(diffs), 1) if rs else None,
            'meanWinRateDiffPp': round(mean(wins), 1) if rs else None,
            'medianWinRateDiffPp': round(median(wins), 1) if rs else None,
            'meanTradesDiff': round(mean(trades_d), 1) if rs else None,
            'medianTradesDiff': round(median(trades_d), 1) if rs else None,
            'engineBetterCount': sum(1 for d in diffs if d > 0),
            'engineWorseCount': sum(1 for d in diffs if d < 0),
            'engineEqualCount': sum(1 for d in diffs if d == 0),
            'bestEngine': {'key': best['key'], 'exit': best['exit'], 'engine': best['engine'], 'instinctAfterSlipPct': best['instinct']['afterSlipPct']} if best else None,
        }

    stats = stats_for(measured)

    # top two returns by the workbook's headline D column (بدون انزلاق)
    top_sorted = sorted(v2, key=lambda x: -float(x[1]['D']))[:2]
    yrs = (dt.date.fromisoformat(WINDOW_INSTINCT[1]) - dt.date.fromisoformat(WINDOW_INSTINCT[0])).days / 365.25
    top2 = []
    for n, v in top_sorted:
        D = float(v['D']); E = float(v['E']); I = int(float(v['I'])); K = float(v['K']); J = float(v['J'])
        top2.append({
            'row': n,
            'key': v['A'],
            'window': list(WINDOW_INSTINCT),
            'years': round(yrs, 2),
            'returnNoSlipPct': D,
            'returnAfterSlipPct': E,
            'multipleNoSlip': round(1 + D / 100, 2),
            'multipleAfterSlip': round(1 + E / 100, 2),
            'cagrNoSlipPct': round(((1 + D / 100) ** (1 / yrs) - 1) * 100, 1),
            'cagrAfterSlipPct': round(((1 + E / 100) ** (1 / yrs) - 1) * 100, 1),
            'trades': I,
            'winRatePct': float(v['M']),
            'worstTradePct': float(v['O']),
            'avgTradeNoSlipPct': K,
            'avgTradeAfterSlipPct': J,
            'impliedEquityPerTradeNoSlipPct': round(((1 + D / 100) ** (1 / I) - 1) * 100, 3),
            # تقدير بسيط بدون تضاعف: وزن ثابت 10% من رأس المال الأصلي لكل صفقة، من متوسط الصفقة في الشيت
            'simpleNoCompoundNoSlipPct': round(I * K * 0.10, 1),
            'simpleNoCompoundAfterSlipPct': round(I * J * 0.10, 1),
            'ddPct': float(v['H']),
        })

    note1 = {
        'title': 'أرقام إنستنكت بانزلاق 0.5% بدون عمولات',
        'verdict': 'confirmed',
        'proof': [
            {'source': 'all_versions (002).xlsx', 'locator': 'ورقة النسخ، الخلية A2',
             'text': book_intro},
            {'source': 'all_versions (002).xlsx', 'locator': 'ورقة النسخ، صف V1 (صف 6) عمود E',
             'text': version_rows.get('V1', {}).get('E', '')},
            {'source': 'lib.mjs.txt (مرفق إنستنكت من رسالة Gmail 1a2798f31512b6bf)', 'locator': 'سطور 4-6 و20-21 و29 و31',
             'text': 'نموذج cost_0.5pct_slippage_only = انزلاق 0.5% لكل جانب وبدون عمولات (comm: 0.0, feeEgp: 0)؛ ونموذج cost_slip0.5_comm0.18_2egp هو اللي فيه 0.18% + 2 جنيه. التعليق بيقول نصاً إن slippage-only هو النموذج اللي ورا كل رقم منشور.'},
        ],
        'caveat': 'عمود العائد الرئيسي في all_versions اسمه «العائد بدون انزلاق» وهو اللي فيه 32,873.5% للصف الأول؛ العمود اللي بعد 0.5% انزلاق (وبرضه بدون عمولات) قيمته 4,247.4% لنفس الصف. يعني الرقم 32,873.5% أعلى حتى من انزلاق 0.5%.',
    }
    note2 = {
        'title': 'V2 و V3 أرقامهم مش معاد تشغيلها عندنا',
        'verdict': 'confirmed',
        'proof': [
            {'source': 'all_versions (002).xlsx', 'locator': 'ورقة V2، الخلية A2', 'text': v2_note},
            {'source': 'all_versions (002).xlsx', 'locator': 'ورقة V3، الخلية A2', 'text': v3_note},
            {'source': 'all_versions (002).xlsx', 'locator': 'مقارنة V1/V2/V3',
             'text': f'عدد المفاتيح في كل ورقة: V1={len(d1)}، V2={len(d2)}، V3={len(d3)}؛ كلهم 130 مفتاحاً بنفس المجموعة؛ فروق القيم الرقمية D:Y بين V1 وV2 = {diffs_v1_v2}، وبين V1 وV3 = {diffs_v1_v3}، وبين V2 وV3 = {diffs_v2_v3}. ورقة V3 فيها عمود AA إضافي (نموذج الرفض) من غير تغيير الأرقام الأساسية.'},
        ],
        'rerun': {
            'sheets': ['V2', 'V3'],
            'rowsPerSheet': 130,
            'measuredPerSheet': len(measured),
            'unmeasuredPerSheet': len(unmeasured),
            'unmeasuredByExit': dict(un_by_exit),
            'measuredByExit': dict(by_exit),
            'stats': stats,
        },
    }
    note3 = {
        'title': 'عوائد زي 32,873% جاية من التضاعف مش من صفقة واحدة',
        'verdict': 'confirmed',
        'proof': [
            {'source': 'all_versions (002).xlsx', 'locator': 'V2/V3، الصفوف 4-5 (أعلى عائدين بعمود «العائد بدون انزلاق»)',
             'text': 'الصف الأول rtx+atf+arrsi|flipany: العائد بدون انزلاق 32,873.5%، بعده 0.5% 4,247.4%، 2,136 صفقة، فوز 36.2%، متوسط الصفقة 3.0625% (بدون انزلاق) و2.0441% (بعد 0.5%)، أسوأ صفقة -23.1%. الصف الثاني rtx+vdpm+arrsi|flipany: 32,029.9% بدون انزلاق، 4,689.7% بعده 0.5%، 2,008 صفقة، فوز 36.7%، متوسط الصفقة 3.2210% (بدون انزلاق) و2.2019% (بعد 0.5%)، أسوأ صفقة -23.5%.'},
        ],
        'top2': top2,
        'explanation': 'مفيش صفقة واحدة قريبة من 32,873%: متوسط الصفقة 3.06% فقط وأسوأ صفقة -23.1%. الرقم الكبير ناتج من تراكم ~2,136 صفقة (~0.27% نمو على الحساب لكل صفقة في المتوسط)؛ CAGR المكافئ ~79% سنوياً على 9.92 سنة، ولو الثقل ثابت 10% من رأس المال الأصلي بدون إعادة استثمار الأرباح يكون المجموع البسيط ~654% (بدون انزلاق) أو ~437% (بعد 0.5%).',
    }

    report = {
        'study': 'بند 50 — ملاحظات الريفيو على أرقام إنستنكت',
        'generatedAt': dt.datetime.now(dt.timezone.utc).isoformat(),
        'sources': {
            'all_versions': {
                'file': os.path.basename(args.allversions),
                'sha256': sha256(args.allversions),
                'sheets': list(sheets.keys()),
            },
            'instinct_scripts': {
                'messageId': '1a2798f31512b6bf',
                'files': ['lib.mjs.txt', 'measure.mjs.txt', 'exit-setups-31.md.txt'],
                'lineEvidence': INSTINCT_LIB_LINES,
                'note': 'نسخ إنستنكت الأصلية من مرفقات رسالة Gmail؛ الريبو الحالي فيه محركنا وإعدادات الـ48/49، ومفيش نسخة من سكربتات إنستنكت القديمة في شجرة الملفات.',
            },
        },
        'notes': {'1': note1, '2': note2, '3': note3},
        'v2v3': {
            'sheets': ['V2', 'V3'],
            'identicalSets': set(d2) == set(d3),
            'identicalNumbersDToY': diffs_v2_v3 == 0,
            'rows': len(rows),
            'measured': len(measured),
            'unmeasured': len(unmeasured),
            'measuredByExit': dict(by_exit),
            'unmeasuredByExit': dict(un_by_exit),
            'windowInstinct': list(WINDOW_INSTINCT),
            'windowEngine': [WINDOW_ENGINE[0], eng.get('dataLastDate', WINDOW_ENGINE[1])],
            'universe': eng.get('universe'),
            'engineSettings': eng.get('settings'),
            'stats': stats,
            'strategies': rows,
        },
    }
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')

    # ---------- Markdown ----------
    f1 = lambda x: '—' if x is None else f'{x:,.1f}%'
    sgn = lambda x: '—' if x is None else f'{x:+,.1f}'
    L = []
    L.append('# بند 50 — ملاحظات الريفيو على أرقام إنستنكت')
    L.append('')
    L.append('**المصادر:** `all_versions (002).xlsx` (نسخ V0..V9 وS1..S5؛ 448 استراتيجية فريدة) + نسخ سكربتات إنستنكت المرفقة في رسالة Gmail `1a2798f31512b6bf` (`lib.mjs.txt`، `measure.mjs.txt`، `exit-setups-31.md.txt`). مفيش أي رقم منشور اتغير؛ التقرير ده للتحقق وإعادة التشغيل فقط.')
    L.append('')
    L.append('## الملاحظة 1 — أرقام إنستنكت كانت بانزلاق 0.5% بدون عمولات')
    L.append('')
    L.append('**الحكم: متأكد ✅**')
    L.append('')
    L.append(f"- `all_versions (002).xlsx` → ورقة `النسخ` → الخلية `A2`: «{book_intro}»")
    L.append(f"- `all_versions (002).xlsx` → ورقة `النسخ` → صف V1 (صف {version_rows.get('V1', {}).get('row')}) → عمود E: «{version_rows.get('V1', {}).get('E', '')}»")
    L.append('- `lib.mjs.txt` (مرفق إنستنكت) → سطور 4-6 و20-21 و29: نموذج `cost_0.5pct_slippage_only` = `{ slip: 0.005, comm: 0.0, feeEgp: 0, wholeShares: false }`؛ والتعليق بيقول إنه «the model behind every number published so far». النموذج اللي فيه 0.18% + 2 جنيه اسمه `cost_slip0.5_comm0.18_2egp` وهو منفصل.')
    L.append('- **شاهد رقمي:** الصف الأول `rtx+atf+arrsi|flipany`: عمود «العائد بدون انزلاق» = **32,873.5%**، وعمود «العائد بعد 0.5%» = **4,247.4%**، ومفيش عمود خصم عمولات. يعني الأرقام المنشورة كانت بدون عمولات؛ وزيادة على كده الرقم الرئيسي 32,873.5% نفسه قبل خصم الانزلاق.')
    L.append('')
    L.append('## الملاحظة 2 — V2 و V3 مش معاد تشغيلهم')
    L.append('')
    L.append('**الحكم: متأكد ✅**')
    L.append('')
    L.append(f"- `all_versions (002).xlsx` → ورقة `V2` → الخلية `A2`: «{v2_note}»")
    L.append(f"- `all_versions (002).xlsx` → ورقة `V3` → الخلية `A2`: «{v3_note}»")
    L.append(f"- **مقارنة بالأرقام:** الـ130 مفتاح موجودين في V1 وV2 وV3 بنفس المجموعة؛ عدد فروق القيم الرقمية D:Y بين V1 وV2 = **{diffs_v1_v2}**، وبين V1 وV3 = **{diffs_v1_v3}**، وبين V2 وV3 = **{diffs_v2_v3}**. يعني V2/V3 نسخوا أرقام V1 حرفياً ولم يعيدوا المحاكاة.")
    L.append('')
    L.append('**إعادة التشغيل في محركنا:** نفس الـ130 استراتيجية لكل ورقة (V2=V3 في المفاتيح والأرقام)، نفس الكون 275 بفلتر السيولة 250,000 جنيه متوسط 60 جلسة، تكاليف كاملة 0.18% + 2 جنيه لكل أمر + انزلاق 0.5%، شبكة التيك، أسهم كاملة، سقف 5% من ADV، إشارة على الإغلاق وتنفيذ على إغلاق الجلسة التالية، 10 مراكز (armSim base).')
    L.append('')
    L.append(f"- **المقاس:** {len(measured)} من 130 لكل ورقة (نتائج V2 وV3 متطابقة لأن المفاتيح والأرقام واحدة). **غير مقاس:** {len(unmeasured)} لكل ورقة: " + '، '.join(f'`{k}` {n}' for k, n in sorted(un_by_exit.items())) + ' — لأن الخروج نفسه مش له تعريف تنفيذي في المحرك، وممنوع اختراع تعريف.')
    L.append(f"- **الفترة:** إنستنكت 2017-01-01 ← 2026-12-03؛ محركنا 2017-01-01 ← {eng.get('dataLastDate')} (فرق نهاية الفترة داخل في المقارنة).")
    L.append(f"- **المتوسط على الـ{len(measured)} المقاسين:** إنستنكت (بعد 0.5% بدون عمولات) متوسط **{f1(stats['meanInstinctAfterSlipPct'])}** ووسيط **{f1(stats['medianInstinctAfterSlipPct'])}**؛ محركنا (تكاليف كاملة) متوسط **{f1(stats['meanEngineCumPct'])}** ووسيط **{f1(stats['medianEngineCumPct'])}**.")
    L.append(f"- **الفرق (محركنا − إنستنكت بعد 0.5%):** متوسط **{sgn(stats['meanReturnDiffPp'])}** نقطة مئوية، ووسيط **{sgn(stats['medianReturnDiffPp'])}**، وأقل فرق **{sgn(stats['minReturnDiffPp'])}**، وأكبر فرق **{sgn(stats['maxReturnDiffPp'])}**. محركنا أعلى في {stats['engineBetterCount']}، أقل في {stats['engineWorseCount']}، مساوي في {stats['engineEqualCount']}.")
    L.append(f"- **نسبة الفوز:** متوسط الفرق **{stats['meanWinRateDiffPp']:+.1f}** نقطة مئوية (وسيط **{stats['medianWinRateDiffPp']:+.1f}**). **عدد الصفقات:** متوسط الفرق **{stats['medianTradesDiff']:+.0f}** صفقة (وسيط).")
    best = stats['bestEngine']
    if best:
        L.append(f"- **أحسن صف للمحرك في الـ84:** `{best['key']}` — عائد محركنا {f1(best['engine']['cum'])} مقابل إنستنكت {f1(best['instinctAfterSlipPct'])}، CAGR {best['engine']['cagr']:.2f}%، أقصى هبوط {best['engine']['dd']:.1f}%، Sharpe {best['engine']['sharpe']:.2f}، {best['engine']['trades']} صفقة، فوز {best['engine']['winRate']:.1f}%، تعرض {best['engine']['exposure']:.0f}%.")
    L.append('')
    L.append('## الملاحظة 3 — 32,873% تضاعف مش صفقة واحدة')
    L.append('')
    L.append('**الحكم: متأكد ✅**')
    L.append('')
    L.append('| # | الاستراتيجية (V2/V3) | العائد بدون انزلاق D | العائد بعد 0.5% E | CAGR من D | CAGR من E | عدد الصفقات | متوسط الصفقة (بدون / بعد 0.5%) | نسبة الفوز | أسوأ صفقة | مجموع بسيط بدون تضاعف (بدون / بعد 0.5%) |')
    L.append('|---:|---|---:|---:|---:|---:|---:|---|---:|---:|---|')
    for i, t in enumerate(top2, 1):
        L.append(f"| {i} | `{t['key']}` | {t['returnNoSlipPct']:,.1f}% | {t['returnAfterSlipPct']:,.1f}% | {t['cagrNoSlipPct']:.1f}% | {t['cagrAfterSlipPct']:.1f}% | {t['trades']:,} | {t['avgTradeNoSlipPct']:.2f}% / {t['avgTradeAfterSlipPct']:.2f}% | {t['winRatePct']:.1f}% | {t['worstTradePct']:.1f}% | {t['simpleNoCompoundNoSlipPct']:,.1f}% / {t['simpleNoCompoundAfterSlipPct']:,.1f}% |")
    L.append('')
    L.append(f"- الفترة من {WINDOW_INSTINCT[0]} إلى {WINDOW_INSTINCT[1]} ≈ **{yrs:.2f} سنة**. الـ32,873.5% معناها مضاعف **{top2[0]['multipleNoSlip']:.2f}×** على الحساب، مش صفقة واحدة: متوسط الصفقة **{top2[0]['avgTradeNoSlipPct']:.2f}%** على المبلغ المستثمر (وبعد 0.5% **{top2[0]['avgTradeAfterSlipPct']:.2f}%**)، وأسوأ صفقة **{top2[0]['worstTradePct']:.1f}%**، والتضاعف حصل على **{top2[0]['trades']:,}** صفقة (≈ **{top2[0]['impliedEquityPerTradeNoSlipPct']:.3f}%** نمو على الحساب لكل صفقة في المتوسط).")
    L.append(f"- لو الثقل ثابت 10% من رأس المال الأصلي بدون إعادة استثمار الأرباح، مجموع عوائد الصفقات البسيط ≈ **{top2[0]['simpleNoCompoundNoSlipPct']:,.1f}%** بدون انزلاق أو **{top2[0]['simpleNoCompoundAfterSlipPct']:,.1f}%** بعد 0.5% — مش 32,873%. الرقم الكبير كله من التضاعف (compounding) عبر آلاف الصفقات.")
    L.append(f"- والرقم 32,873.5% أساساً من عمود «بدون انزلاق»؛ بعد خصم انزلاق 0.5% فقط (بدون عمولات) بيبقى **{top2[0]['returnAfterSlipPct']:,.1f}%**، ومع عمولاتنا الكاملة في محركنا النتيجة أقل من كده بكتير (شوف الجدول تحت).")
    L.append('')
    L.append('## جدول V2/V3 الكامل (130 استراتيجية)')
    L.append('')
    L.append('| # | الاستراتيجية | الخروج | إنستنكت بعد 0.5% بدون عمولات | محركنا بتكاليف كاملة | فرق العائد (نقطة) | فوز إنستنكت | فوزنا | فرق الفوز (نقطة) | صفقات إنستنكت | صفقاتنا | فرق الصفقات | الحالة |')
    L.append('|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|')
    for i, r in enumerate(sorted(rows, key=lambda x: -x['instinct']['afterSlipPct']), 1):
        ins = r['instinct']
        if r['status'] == 'measured':
            e = r['engine']; d = r['diff']
            L.append(f"| {i} | `{r['key']}` | `{r['exit']}` | {f1(ins['afterSlipPct'])} | {f1(e['cum'])} | {sgn(d['returnPp'])} | {ins['winRatePct']:.1f}% | {e['winRate']:.1f}% | {d['winRatePp']:+.1f} | {ins['trades']:,} | {e['trades']:,} | {d['trades']:+,} | مقاس |")
        else:
            L.append(f"| {i} | `{r['key']}` | `{r['exit']}` | {f1(ins['afterSlipPct'])} | — | — | {ins['winRatePct']:.1f}% | — | — | {ins['trades']:,} | — | — | غير مقاس: خروج `{r['exit']}` ناقص |")
    L.append('')
    with open(OUT_MD, 'w', encoding='utf-8') as f:
        f.write('\n'.join(L))
    print(f'wrote {OUT_JSON} | {OUT_MD} | rows {len(rows)} | measured {len(measured)} | unmeasured {len(unmeasured)}')
    print('stats', json.dumps(stats, ensure_ascii=False))


if __name__ == '__main__':
    main()
