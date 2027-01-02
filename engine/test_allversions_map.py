"""اختبار خريطة all_versions (بند 52 — الجزء الأول)."""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REPORT = os.path.join(ROOT, 'reports', 'allversions-map.json')
MD = os.path.join(ROOT, 'reports', 'allversions-map.md')
PORTS = os.path.join(ROOT, 'engine', 'egx-instinct', 'packtest', 'pk', 'src', 'ports')


def load():
    with open(REPORT, encoding='utf-8') as f:
        return json.load(f)


def test_allversions_unique_count_and_rows():
    r = load()
    s = r['summary']
    assert s['uniqueStrategies'] == 448
    assert s['totalRowsWithKey'] == 1329
    assert len(r['strategies']) == 448
    assert len({st['key'] for st in r['strategies']}) == 448
    assert sum(x['rows_with_key'] for x in s['sheetRows']) == 1329
    assert s['versionSheets'] == ['V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9',
                                  'S1', 'S2', 'S3', 'S4', 'S5']


def test_readiness_and_missing_keys():
    r = load()
    s = r['summary']
    assert s['ready'] == 375
    assert s['missing'] == 73
    assert s['ready'] + s['missing'] == 448
    assert s['componentsPresent'] == 58
    assert s['componentsMissing'] == 0
    assert s['exitsImplemented'] == 5
    assert s['exitsMissing'] == 3
    assert s['missingByExit'] == {'psar': 43, 'amts15': 15, 'hold120': 15}
    assert sorted((m['type'], m['key'], m['strategies']) for m in s['missingKeys']) == [
        ('exit', 'amts15', 15), ('exit', 'hold120', 15), ('exit', 'psar', 43)
    ]
    ready = [st for st in r['strategies'] if st['ready']]
    missing = [st for st in r['strategies'] if not st['ready']]
    assert len(ready) == 375 and len(missing) == 73
    assert all(not st['missing'] and st['exit_implemented'] for st in ready)
    assert all(st['missing'] and not st['exit_implemented'] for st in missing)


def test_all_58_indicators_present_with_ports():
    r = load()
    inds = r['indicators']
    assert len(inds) == 58
    assert all(i['present'] for i in inds)
    assert all(i['engine_key'] == i['key'] for i in inds)
    for i in inds:
        assert os.path.exists(os.path.join(PORTS, f"p_{i['key']}.mjs"))
        assert i['port'] == f"engine/egx-instinct/packtest/pk/src/ports/p_{i['key']}.mjs"
    # 39 مؤشر من EGX-eligible-60 كلهم ضمن الـ58.
    assert sum(1 for i in inds if i['in_EGX_eligible_60']) == 39
    assert r['summary']['EGX60Components'] == 39
    assert r['summary']['EGX60ComponentsNotInAllVersions'] == []
    # Vanishingly useful sanity: frequencies sum to component occurrences.
    assert sum(i['strategies_in_all_versions'] for i in inds) == sum(
        len(st['components']) for st in r['strategies'])


def test_missing_exits_are_not_invented():
    r = load()
    for ex in ('psar', 'hold120', 'amts15'):
        e = r['exits'][ex]
        assert e['implemented'] is False
        assert e['engine_name'] is None
        assert e['note']
    for ex in ('flipany', 'flip2', 'be15t15', 'atr2', 'atr3'):
        e = r['exits'][ex]
        assert e['implemented'] is True
        assert e['engine_name']
    missing = {st['key']: st for st in r['strategies'] if not st['ready']}
    assert all(st['exit_engine'] is None for st in missing.values())
    assert all(st['missing'] == [f"exit:{st['exit']}"] for st in missing.values())
    assert sum(1 for st in missing.values() if st['exit'] == 'psar') == 43


def test_markdown_lists_all_strategies_and_summary():
    with open(MD, encoding='utf-8') as f:
        md = f.read()
    assert '448 استراتيجية فريدة' in md
    assert '**375 جاهزة للتشغيل عندنا فورًا**' in md
    assert '**73 ناقصة**' in md
    for ex, n in (('psar', 43), ('hold120', 15), ('amts15', 15)):
        assert f'`{ex}`' in md
    r = load()
    for st in r['strategies']:
        assert f"`{st['key']}`" in md
    assert md.count('\n| ') > 448
