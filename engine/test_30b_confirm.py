"""اختبار بند 103 — تأكيد قواعد الترتيب والخروج الجديدة على 12 مسار (30ب)."""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE = os.path.join(ROOT, 'reports', 'indicator-screening')
REPORT = os.path.join(BASE, 'study-30b-confirm.json')
MD = os.path.join(BASE, 'study-30b-confirm.md')
SEARCH_MD = os.path.join(BASE, 'study-30b-search.md')


def load():
    with open(REPORT, encoding='utf-8') as f:
        return json.load(f)


def test_old_work_not_found_and_regenerated():
    r = load()
    assert r['oldWork']['found'] is False
    reg = r['regeneration']
    assert reg['statesScanned'] == 65
    assert reg['qualifiedCount'] == 18
    assert reg['chosenCount'] == 12
    keys = [c['key'] for c in reg['chosen']]
    assert keys == ['zlema', 'mas15', 'stc', 'mts', 'dgt', 'adxdi', 'vfvg', 'amts', 'arrsi', 'utlr', 'rti', 'morkst']
    assert all(c['maxCoveragePct'] <= 13 for c in reg['chosen'])
    assert reg['chosen'][-1]['maxCoveragePct'] == 10.3
    assert len(reg['otherQualified']) == 6
    assert all(c['maxCoveragePct'] <= 13 for c in reg['otherQualified'])


def test_rows_and_metrics_complete():
    r = load()
    assert len(r['rows']) == 96
    assert len(r['paths']) == 12
    for p in r['paths']:
        assert len(p['rows']) == 8
        combos = {(x['ranking'], x['exit']) for x in p['rows']}
        assert combos == {(rk, ex) for rk in ('old', 'new') for ex in ('old', 'atr2', 'hold40', 'both')}
    for row in r['rows']:
        m = row['metrics']
        for k in ('cum', 'cagr', 'dd', 'sharpe', 'trades', 'winRate', 'exposure'):
            assert k in m and isinstance(m[k], (int, float))


def test_best_versions_and_summary():
    r = load()
    s = r['summary']
    assert s['paths'] == 12 and s['rankings'] == 2 and s['exits'] == 4 and s['rows'] == 96
    assert s['bestRankingByMeanCum'] == 'new'
    assert s['bestRankingByMeanSharpe'] == 'new'
    assert s['bestExitByMeanCum'] == 'old'
    assert s['bestExitByMeanSharpe'] == 'old'
    assert s['byRanking']['new']['meanCum'] == 128.9
    assert s['byRanking']['old']['meanCum'] == 61.1
    assert s['byRanking']['new']['meanSharpe'] == 0.2
    assert s['byRanking']['old']['meanSharpe'] == -0.14
    assert s['byExit']['old']['meanCum'] == 225.2
    assert s['byExit']['atr2']['meanCum'] == -24.2
    assert s['byExit']['hold40']['meanCum'] == 207.7
    assert s['byExit']['both']['meanCum'] == -28.8
    assert s['bestRow']['path'] == 'stc'
    assert s['bestRow']['ranking'] == 'old' and s['bestRow']['exit'] == 'hold40'
    assert s['bestRow']['metrics']['cum'] == 895.4
    assert 'bestRanking' in s['conclusion'] and 'bestExitWhy' in s['conclusion']


def test_markdown_reports():
    md = open(MD, encoding='utf-8').read()
    assert 'بند 103' in md
    assert 'study-30b-search.md' in md
    assert 'الترتيب القديم' in md and 'الترتيب الجديد' in md
    assert 'وقف ATR×2' in md and 'خروج 40 جلسة' in md
    assert '## الحكم وليه' in md
    assert md.count('\n| `') >= 96
    sm = open(SEARCH_MD, encoding='utf-8').read()
    assert 'إعادة توليد' in sm
    for key in ['zlema', 'stc', 'morkst']:
        assert key in sm
