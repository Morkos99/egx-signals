"""اختبار بند 50 — أدلة ملاحظات الريفيو وإعادة تشغيل V2/V3."""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REPORT = os.path.join(ROOT, 'reports', 'instinct-review-notes.json')
MD = os.path.join(ROOT, 'reports', 'instinct-review-notes.md')


def load():
    with open(REPORT, encoding='utf-8') as f:
        return json.load(f)


def test_three_notes_confirmed_with_sources():
    r = load()
    for n in ('1', '2', '3'):
        assert r['notes'][n]['verdict'] == 'confirmed'
        assert r['notes'][n]['proof']
    n1 = r['notes']['1']
    assert any('الانزلاق 0.5%' in p['text'] and 'بدون عمولات' in p['text'] for p in n1['proof'])
    assert any('lib.mjs.txt' in p['source'] for p in n1['proof'])
    n2 = r['notes']['2']
    assert any('لم تُعِد محاكاة' in p['text'] or 'لم تعد محاكاة' in p['text'] or 'لم يُعِد محاكاة' in p['text'] for p in n2['proof'])
    # V2/V3 numeric equality proof.
    assert r['notes']['2']['proof'][2]['text'].count('= 0') >= 3


def test_v2_v3_counts_and_rerun():
    r = load()
    v = r['v2v3']
    assert v['sheets'] == ['V2', 'V3']
    assert v['identicalSets'] is True and v['identicalNumbersDToY'] is True
    assert v['rows'] == 130
    assert v['measured'] == 84
    assert v['unmeasured'] == 46
    assert v['unmeasuredByExit'] == {'psar': 16, 'amts15': 15, 'hold120': 15}
    assert v['measuredByExit'] == {'be15t15': 24, 'flipany': 15, 'flip2': 15, 'atr2': 15, 'atr3': 15}
    assert len(v['strategies']) == 130
    measured = [s for s in v['strategies'] if s['status'] == 'measured']
    unmeasured = [s for s in v['strategies'] if s['status'] == 'unmeasured']
    assert len(measured) == 84 and len(unmeasured) == 46
    for s in measured:
        assert s['engine'] and s['diff']
        for k in ('cum', 'cagr', 'dd', 'sharpe', 'trades', 'winRate', 'exposure'):
            assert k in s['engine']
    for s in unmeasured:
        assert s['engine'] is None and s['diff'] is None
        assert s['exit'] in ('psar', 'amts15', 'hold120')
    assert v['stats']['count'] == 84
    assert v['stats']['bestEngine']['key'] == 'zlema+loken+smc|be15t15'
    assert abs(v['stats']['bestEngine']['engine']['cum'] - 2489.9309) < 1e-6


def test_top_two_decomposition():
    r = load()
    top = r['notes']['3']['top2']
    assert len(top) == 2
    assert top[0]['key'] == 'rtx+atf+arrsi|flipany'
    assert top[0]['returnNoSlipPct'] == 32873.5
    assert top[0]['returnAfterSlipPct'] == 4247.4
    assert top[0]['trades'] == 2136
    assert top[0]['trades'] > 1000
    assert top[0]['avgTradeNoSlipPct'] < 5.0
    assert top[0]['worstTradePct'] < 0
    assert top[0]['cagrNoSlipPct'] < 100
    assert top[0]['simpleNoCompoundNoSlipPct'] < top[0]['returnNoSlipPct'] / 10
    assert top[1]['key'] == 'rtx+vdpm+arrsi|flipany'
    assert top[1]['returnNoSlipPct'] == 32029.9
    assert top[1]['trades'] == 2008


def test_markdown_sections_and_table():
    md = open(MD, encoding='utf-8').read()
    assert 'الملاحظة 1' in md and 'الملاحظة 2' in md and 'الملاحظة 3' in md
    assert 'متأكد ✅' in md
    assert 'rtx+atf+arrsi|flipany' in md
    assert 'rtx+vdpm+arrsi|flipany' in md
    assert 'zlema+loken+smc|be15t15' in md
    assert 'psar' in md and 'amts15' in md and 'hold120' in md
    assert md.count('\n| ') > 130
