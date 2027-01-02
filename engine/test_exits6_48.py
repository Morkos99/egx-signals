"""اختبار تقرير بند 49 — 5 خروج متاحين على الـ48 مسار."""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REPORT = os.path.join(ROOT, 'reports', 'exits6-48.json')
MD = os.path.join(ROOT, 'reports', 'exits6-48.md')
FLIP48 = os.path.join(ROOT, 'reports', 'flipcount-48.json')

EXITS = ['written', 'flipany', 'flip2', 'be15t15', 'atr2', 'atr3']
METRICS = ['cum', 'cagr', 'dd', 'sharpe', 'trades', 'winRate', 'exposure']


def load():
    with open(REPORT, encoding='utf-8') as f:
        return json.load(f)


def test_rows_and_psar_not_measured():
    r = load()
    s = r['summary']
    assert s['paths'] == 48
    assert s['rows'] == 288
    assert len(r['rows']) == 288
    assert len(r['paths']) == 48
    assert s['exitsRequested'] == ['flipany', 'flip2', 'be15t15', 'atr2', 'atr3', 'psar']
    assert s['exitsMeasured'] == ['flipany', 'flip2', 'be15t15', 'atr2', 'atr3']
    assert s['exitsNotMeasured'] == ['psar']
    assert [x['key'] for x in r['notMeasured']] == ['psar']
    assert 'psar' not in s['exitAggregates']
    assert all(row['exit'] != 'psar' for row in r['rows'])
    # كل مسار له 6 صفوف: المكتوب + الخمسة المتاحين.
    by_path = {}
    for row in r['rows']:
        by_path.setdefault(row['path'], []).append(row['exit'])
    assert len(by_path) == 48
    for path, exits in by_path.items():
        assert sorted(exits) == sorted(EXITS), (path, exits)
    # psar مذكور بوضوح إنه غير مقاس في التقرير النصي.
    md = open(MD, encoding='utf-8').read()
    assert 'psar' in md and 'غير مقاس' in md


def test_metrics_complete_for_all_rows():
    r = load()
    for row in r['rows']:
        m = row['metrics']
        for k in METRICS:
            assert k in m, (row['path'], row['exit'], k)
            assert isinstance(m[k], (int, float))
        assert m['trades'] >= 0
        assert 0 <= m['winRate'] <= 100


def test_written_rows_match_flipcount_48():
    r = load()
    with open(FLIP48, encoding='utf-8') as f:
        old = json.load(f)
    old_written = {x['path']: x['metrics'] for x in old['rows'] if x['exitKind'] == 'written'}
    new_written = {x['path']: x['metrics'] for x in r['rows'] if x['exitKind'] == 'written'}
    assert len(old_written) == 48 and len(new_written) == 48
    assert set(old_written) == set(new_written)
    for path in old_written:
        for k in METRICS:
            assert new_written[path][k] == old_written[path][k], (path, k)


def test_summary_filled():
    r = load()
    s = r['summary']
    assert s['bestOverall']['path']
    assert s['bestOverall']['exit'] in EXITS
    assert s['bestPath']['path']
    assert s['bestPath']['exit'] in EXITS
    assert s['bestExitByMeanCum']['key'] in EXITS[1:]
    assert s['bestExitByMedianCum']['key'] in EXITS[1:]
    for k in EXITS[1:]:
        a = s['exitAggregates'][k]
        assert a['rows'] == 48
        assert a['improvedVsWritten'] + a['worsenedVsWritten'] + a['sameVsWritten'] == 48
