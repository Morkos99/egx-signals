#!/usr/bin/env python3
"""تحديث egx100.json تلقائيًا من موقع البورصة المصرية (Index Since Inception للـEGX100).

الصفحة الرسمية محمية بـF5، فبنفتحها بـPlaywright (Chromium) في GitHub Actions.
لو الصفحة المحمية فشلت، بنستخدم مصدر بديل: Mubasher (قيمة EGX100 EWI مع تاريخها).
القواعد زي ما هي: نضيف الجلسات الجديدة بس، نرفض أي حركة أكبر من 25%،
ترتيب تصاعدي، ومنع التكرار. لو كل المصادر فشلت: تحذير وخروج بكود 1 من غير ما نلمس الملف.
"""
import re, html, json, sys, os, subprocess, time

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'docs', 'egx100.json')
URL = "https://www.egx.com.eg/en/indexdata.aspx?nav=4&type=5"
MUBASHER_URL = "https://english.mubasher.info/api/v1/tadawuly/marketIndex/EGX"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36"


def fetch(url):
    r = subprocess.run(['curl', '-s', '--max-time', '60', '-H', 'User-Agent: ' + UA,
                        '-H', 'Accept-Language: en-US,en;q=0.9', url], capture_output=True, text=True)
    return r.stdout or ''


def fetch_playwright(url):
    """افتح الصفحة المحمية بـF5 في متصفح حقيقي واستنى جدول البيانات يظهر."""
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:  # noqa: BLE001
        print(f"WARN: Playwright مش متاح ({e}) — هجرّب curl")
        return ''
    doc = ''
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=['--no-sandbox'])
            ctx = browser.new_context(user_agent=UA, locale='en-US',
                                      viewport={'width': 1366, 'height': 900})
            page = ctx.new_page()
            try:
                page.goto(url, wait_until='domcontentloaded', timeout=90000)
            except Exception as e:  # noqa: BLE001 — الصفحة ممكن تكمل تحميل بعد timeout
                print(f"WARN: Playwright goto ({e})")
            # F5 challenge + الـpostback/redirect ممكن ياخدوا ثواني. نستنى لحد ما صفوف بتواريخ تظهر.
            # page.content() ممكن يرمي استثناء لو الصفحة بتتنقل، فبنحاول تاني من غير ما نلغي المحاولة.
            deadline = time.time() + 60
            while time.time() < deadline:
                try:
                    doc = page.content()
                    if parse(doc):
                        break
                except Exception:  # noqa: BLE001
                    pass
                try:
                    page.wait_for_timeout(2000)
                except Exception:  # noqa: BLE001
                    time.sleep(2)
            browser.close()
    except Exception as e:  # noqa: BLE001
        print(f"WARN: Playwright فشل ({e})")
    return doc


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


def parse_mubasher(doc):
    """المصدر البديل: Mubasher snapshot لمؤشر EGX100 EWI (تاريخ + قيمة)."""
    try:
        data = json.loads(doc)
    except Exception:  # noqa: BLE001
        return {}
    out = {}
    for item in (data.get('data') or {}).get('indices', []):
        if item.get('code') != 'EGX100 EWI':
            continue
        d = str(item.get('priceDate') or '')[:10]
        try:
            v = float(item.get('value'))
        except (TypeError, ValueError):
            continue
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', d) or not (v > 0):
            continue
        out[d] = v
    return out


def merge_new(old, new):
    """نفس قواعد التحديث: الجديد بس + رفض الحركة >25% + ترتيب ومنع تكرار.

    يرجّع (القائمة الجديدة، المضافة، سبب الرفض أو None).
    """
    have = {d: v for d, v in old}
    last_date = old[-1][0] if old else None
    last_val = old[-1][1] if old else None
    added = []
    for d, v in sorted(new.items()):
        if last_date and d <= last_date:
            continue
        if d in have:
            continue
        if last_val and not (0.75 * last_val <= v <= 1.25 * last_val):
            return old, added, f"القيمة {v} في {d} بعيدة عن آخر قيمة {last_val} بأكتر من 25% — مرفوضة"
        have[d] = v
        last_val = v
        last_date = d
        added.append((d, v))
    return sorted(have.items()), added, None


def get_new(official_ok, official_doc, fallback_doc=None):
    """يجرّب المصدر الرسمي، ولو فشل يستخدم المصدر البديل."""
    if official_ok:
        new = parse(official_doc)
        if new:
            return new, 'official'
    doc = official_doc if fallback_doc is None else fallback_doc
    new = parse_mubasher(doc)
    if new:
        return new, 'mubasher'
    return {}, 'none'


def main():
    old = json.load(open(OUT)) if os.path.exists(OUT) else []

    # 1) الصفحة الرسمية: curl الأول (سريع)، وبعدها Playwright لو محمية/فاضية.
    doc = fetch(URL)
    source = 'official'
    if len(doc) < 5000 or not parse(doc):
        pw = fetch_playwright(URL)
        if pw and parse(pw):
            doc = pw
        else:
            if len(doc) >= 5000:
                print(f"WARN: صفحة البورصة ({len(doc)} بايت) مفيهاش صفوف مقروءة")
            else:
                print(f"WARN: صفحة البورصة مش راجعة ({len(doc)} بايت)")

    new = parse(doc) if len(doc) >= 5000 else {}

    # 2) المصدر البديل (Mubasher) لو الرسمي فشل.
    if not new:
        d2 = fetch(MUBASHER_URL)
        new = parse_mubasher(d2)
        if new:
            source = 'mubasher'
            print(f"FALLBACK: المصدر البديل Mubasher رجّع {len(new)} تاريخ (آخرها {max(new)})")
        else:
            print("WARN: المصدر البديل Mubasher فشل كمان — egx100.json زي ما هو")
            return 1
    else:
        print(f"source: official ({len(new)} تاريخ في الصفحة)")

    data, added, rejected = merge_new(old, new)
    if rejected:
        print(f"WARN: {rejected}")
        return 1
    if not added:
        print(f"egx100.json: مفيش جديد (آخر تاريخ {old[-1][0] if old else '—'})")
        return 0
    json.dump([[d, v] for d, v in data], open(OUT, 'w'), separators=(',', ':'))
    print(f"egx100.json: +{len(added)} جلسة ({source})، آخرها {added[-1][0]} = {added[-1][1]} (الإجمالي {len(data)})")
    return 0


if __name__ == '__main__':
    sys.exit(main())
