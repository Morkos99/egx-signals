#!/usr/bin/env python3
"""اختبارات بند 85 — المقارنة الأوتوماتيك بين أراب فاينانس والبورصة الرسمية."""
import importlib.util
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('crosscheck', os.path.join(HERE, 'crosscheck.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def _snap(rows, source='arabfinance', ok=True, error=None, date='2026-12-20', universe=2):
    return {'source': source, 'ok': ok, 'error': error, 'date': date,
            'universe': universe, 'rows': rows}


def _write(tmp_path, name, obj):
    p = tmp_path / name
    p.write_text(json.dumps(obj), encoding='utf-8')
    return str(p)


def _run(tmp_path, af, egx, min_official=None):
    afp = _write(tmp_path, 'af.json', af)
    egxp = _write(tmp_path, 'egx.json', egx)
    rp = str(tmp_path / 'crosscheck_report.txt')
    ok, report, res = m.run_crosscheck(afp, egxp, rp, min_official=min_official)
    assert (tmp_path / 'crosscheck_report.txt').read_text(encoding='utf-8').strip() == report
    return ok, report, res


def test_identical_sources_pass(tmp_path):
    rows = [
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.5},
        {'ticker': 'HRHO', 'close': 20.10, 'prev': 20.00},
    ]
    af = _snap(rows)
    egx = _snap(rows, source='egx_official')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is True
    assert res['shared_count'] == 2
    assert res['close_match'] == 2 and res['prev_match'] == 2
    assert res['diffs'] == []
    assert 'مطابق في الإغلاق: 2/2' in report
    assert 'مطابق في الإغلاق السابق: 2/2' in report
    assert 'قائمة الفروق: (فاضية)' in report
    assert 'النتيجة: PASS' in report


def test_one_ticker_close_diff_fails(tmp_path):
    af = _snap([
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.5},
        {'ticker': 'HRHO', 'close': 20.10, 'prev': 20.00},
    ])
    egx = _snap([
        {'ticker': 'COMI', 'close': 126.50, 'prev': 125.5},
        {'ticker': 'HRHO', 'close': 20.10, 'prev': 20.00},
    ], source='egx_official')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert len(res['diffs']) == 1
    assert res['diffs'][0]['ticker'] == 'COMI'
    assert 'COMI' in report
    assert '126.49' in report and '126.5' in report
    assert 'النتيجة: FAIL' in report


def test_one_ticker_prev_close_diff_fails(tmp_path):
    af = _snap([
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.5},
        {'ticker': 'HRHO', 'close': 20.10, 'prev': 20.00},
    ])
    egx = _snap([
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.6},
        {'ticker': 'HRHO', 'close': 20.10, 'prev': 20.00},
    ], source='egx_official')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert len(res['diffs']) == 1
    assert 'الإغلاق السابق' in report
    assert 'COMI' in report


def test_official_empty_fails(tmp_path):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}])
    egx = _snap([], source='egx_official')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert 'فاضي' in report
    assert 'النتيجة: FAIL' in report


def test_official_failed_fails(tmp_path):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}])
    egx = _snap([], source='egx_official', ok=False, error='timeout')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert 'المصدر الرسمي فشل' in report and 'timeout' in report


def test_official_below_half_universe_fails(tmp_path):
    af = _snap([{'ticker': 'T%02d' % i, 'close': 10.0, 'prev': 9.5} for i in range(10)],
               universe=10)
    egx = _snap([{'ticker': 'T%02d' % i, 'close': 10.0, 'prev': 9.5} for i in range(4)],
                source='egx_official', universe=10)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert 'أقل من نصف' in report
    assert res['min_official'] == 5
    assert res['rel_min'] == 10
    assert res['required_official'] == 10


def test_official_below_95pct_of_af_fails(tmp_path):
    # الحد المطلق (نصف الكون) مش هو المشكلة هنا؛ المشكلة إن الرسمي 94% من أراب فاينانس.
    af_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(100)]
    egx_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(94)]
    af = _snap(af_rows, universe=150)
    egx = _snap(egx_rows, source='egx_official', universe=150)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert res['rel_min'] == 95
    assert res['min_official'] == 75
    assert res['required_official'] == 95
    assert '95%' in report and '94.0%' in report
    assert 'أقل من المطلوب 95' in report


def test_official_exactly_95pct_of_af_passes(tmp_path):
    af_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(100)]
    egx_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(95)]
    af = _snap(af_rows, universe=150)
    egx = _snap(egx_rows, source='egx_official', universe=150)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is True
    assert res['required_official'] == 95
    assert 'النتيجة: PASS' in report


def test_official_below_half_universe_even_at_95pct_fails(tmp_path):
    # 95% نسبيا مطلوبة، بس الحد الأدنى المطلق (نصف الكون) برضه لازم يتحقق.
    af_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(10)]
    egx_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(10)]
    af = _snap(af_rows, universe=40)
    egx = _snap(egx_rows, source='egx_official', universe=40)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert res['min_official'] == 20
    assert res['rel_min'] == 10
    assert res['required_official'] == 20
    assert 'أقل من المطلوب 20' in report


def test_summary_written_on_pass(tmp_path, monkeypatch):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}])
    egx = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}], source='egx_official')
    afp = _write(tmp_path, 'af.json', af)
    egxp = _write(tmp_path, 'egx.json', egx)
    rp = str(tmp_path / 'report.txt')
    summary = tmp_path / 'summary.md'
    monkeypatch.setenv('GITHUB_STEP_SUMMARY', str(summary))
    rc = m.main([afp, egxp, rp])
    assert rc == 0
    text = summary.read_text(encoding='utf-8')
    assert 'مقارنة المصدرين (بند 85)' in text
    assert 'مطابق في الإغلاق: 1/1' in text
    assert 'النتيجة: PASS' in text


def test_last_trade_diff_does_not_fail(tmp_path):
    af = _snap([
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.5, 'lastTrade': 127.00, 'lastChange': 1.0},
    ])
    egx = _snap([
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.5, 'lastTrade': 126.00, 'lastChange': 9.9},
    ], source='egx_official')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is True
    assert res['diffs'] == []


def test_not_shared_counted_not_failing(tmp_path):
    af = _snap([
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.5},
        {'ticker': 'AFONLY', 'close': 5.0, 'prev': 4.9},
    ])
    egx = _snap([
        {'ticker': 'COMI', 'close': 126.49, 'prev': 125.5},
        {'ticker': 'EGXONLY', 'close': 7.0, 'prev': 6.9},
    ], source='egx_official')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is True
    assert res['shared_count'] == 1
    assert res['af_only'] == ['AFONLY']
    assert res['egx_only'] == ['EGXONLY']
    assert 'مشتركة لأ: 2' in report
    assert 'AFONLY' in report and 'EGXONLY' in report
