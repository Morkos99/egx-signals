#!/usr/bin/env python3
"""اختبارات بند 85 — المقارنة الأوتوماتيك بين أراب فاينانس والبورصة الرسمية."""
import importlib.util
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('crosscheck', os.path.join(HERE, 'crosscheck.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def _snap(rows, source='arabfinance', ok=True, error=None, date='2026-12-20', universe=2, session_date=None):
    rows = [dict(r, date=r.get('date', date)) for r in rows]
    return {'source': source, 'ok': ok, 'error': error, 'date': date,
            'session_date': session_date or date, 'universe': universe, 'rows': rows}


def _write(tmp_path, name, obj):
    p = tmp_path / name
    p.write_text(json.dumps(obj), encoding='utf-8')
    return str(p)


def _run(tmp_path, af, egx, min_official=None, lag_policy=None):
    afp = _write(tmp_path, 'af.json', af)
    egxp = _write(tmp_path, 'egx.json', egx)
    rp = str(tmp_path / 'crosscheck_report.txt')
    ok, report, res = m.run_crosscheck(afp, egxp, rp, min_official=min_official, lag_policy=lag_policy)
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
    assert 'الفيد الرسمي ناقص' in report
    assert 'النتيجة: FAIL' in report


def test_official_failed_fails(tmp_path):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}])
    egx = _snap([], source='egx_official', ok=False, error='timeout')
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert 'الفيد الرسمي ناقص/فشل' in report and 'timeout' in report


def test_official_below_half_universe_fails(tmp_path):
    af = _snap([{'ticker': 'T%02d' % i, 'close': 10.0, 'prev': 9.5} for i in range(10)],
               universe=10)
    egx = _snap([{'ticker': 'T%02d' % i, 'close': 10.0, 'prev': 9.5} for i in range(4)],
                source='egx_official', universe=10)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert 'نصف الكون 5' in report
    assert res['min_official'] == 5
    assert res['rel_min'] == 9
    assert res['required_official'] == 9
    assert 'الفيد الرسمي ناقص' in report


def test_official_89pct_of_traded_fails(tmp_path):
    # 89% أقل من 90%: الفيد الرسمي ناقص، مش فروق أسعار.
    af_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(100)]
    egx_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(89)]
    af = _snap(af_rows, universe=2)
    egx = _snap(egx_rows, source='egx_official', universe=2)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert res['rel_min'] == 90
    assert res['min_official'] == 1
    assert res['required_official'] == 90
    assert res['ratio'] == 89.0
    assert '89.0%' in report and '90%' in report
    assert 'الفيد الرسمي ناقص' in report
    assert 'مش فروق أسعار' in report
    assert res['diffs'] == []


def test_official_90pct_of_traded_passes(tmp_path):
    af_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(100)]
    egx_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(90)]
    af = _snap(af_rows, universe=2)
    egx = _snap(egx_rows, source='egx_official', universe=2)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is True
    assert res['required_official'] == 90
    assert res['ratio'] == 90.0
    assert '90.0%' in report
    assert 'النتيجة: PASS' in report


def test_stale_af_rows_excluded_from_count(tmp_path):
    # 50 صف قديم في أراب فاينانس لازم يتستبعدوا من الحساب؛ العدد المتداول النهاردة 100 بس.
    today_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5, 'date': '2026-12-20'}
                  for i in range(100)]
    stale_rows = [{'ticker': 'S%03d' % i, 'close': 7.0, 'prev': 7.0, 'date': '2026-11-01'}
                  for i in range(50)]
    egx_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5, 'date': '2026-12-20'}
                for i in range(90)]
    af = _snap(today_rows + stale_rows, date='2026-12-20', session_date='2026-12-20', universe=2)
    egx = _snap(egx_rows, source='egx_official', date='2026-12-20',
                session_date='2026-12-20', universe=2)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is True
    assert res['session_date'] == '2026-12-20'
    assert res['af_total_count'] == 150
    assert res['af_stale_count'] == 50
    assert res['af_count'] == 100
    assert res['required_official'] == 90
    assert res['ratio'] == 90.0
    assert 'مستبعدة بتاريخ قديم: 50' in report
    assert 'النتيجة: PASS' in report


def test_official_below_half_universe_even_at_90pct_fails(tmp_path):
    # 90% نسبيا مطلوبة، بس الحد الأدنى المطلق (نصف الكون) برضه لازم يتحقق.
    af_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(10)]
    egx_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5} for i in range(10)]
    af = _snap(af_rows, universe=40)
    egx = _snap(egx_rows, source='egx_official', universe=40)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert res['min_official'] == 20
    assert res['rel_min'] == 9
    assert res['required_official'] == 20
    assert 'الفيد الرسمي ناقص' in report
    assert 'المطلوب 20' in report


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


def test_stale_official_af_only_passes_with_warning(tmp_path):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}], date='2026-12-31',
               session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 120.0, 'prev': 120.0, 'date': '2026-12-30'}],
                source='egx_official', date='2026-12-30', session_date='2026-12-30', universe=2)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='af_only')
    assert ok is True
    assert res['fallback_used'] is True
    assert res['official_stale'] is True
    assert res['official_pending'] is True
    assert res['status'] == 'official_pending'
    assert res['lag_policy'] == 'af_only'
    assert res['warnings']
    assert res['diffs'] == []
    assert 'official_pending' in report
    assert 'الفيد الرسمي لسه' in report
    assert 'PASS مع تحذير (official_pending)' in report


def test_stale_official_wait_policy_fails(tmp_path):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}], date='2026-12-31',
               session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5, 'date': '2026-12-30'}],
                source='egx_official', date='2026-12-30', session_date='2026-12-30', universe=2)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='wait')
    assert ok is False
    assert res['official_pending'] is True
    assert res['fallback_used'] is False
    assert res['status'] == 'fail'
    assert 'official_pending' in report
    assert 'النتيجة: FAIL' in report


def test_default_policy_is_af_only(tmp_path, monkeypatch):
    monkeypatch.delenv('OFFICIAL_LAG_POLICY', raising=False)
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}], date='2026-12-31',
               session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 120.0, 'prev': 120.0, 'date': '2026-12-30'}],
                source='egx_official', date='2026-12-30', session_date='2026-12-30', universe=2)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is True
    assert res['lag_policy'] == 'af_only'
    assert res['status'] == 'official_pending'


def test_env_wait_policy_fails(tmp_path, monkeypatch):
    monkeypatch.setenv('OFFICIAL_LAG_POLICY', 'wait')
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}], date='2026-12-31',
               session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 120.0, 'prev': 120.0, 'date': '2026-12-30'}],
                source='egx_official', date='2026-12-30', session_date='2026-12-30', universe=2)
    ok, report, res = _run(tmp_path, af, egx)
    assert ok is False
    assert res['lag_policy'] == 'wait'


def test_official_lag_af_incomplete_fails(tmp_path):
    # الرسمي متأخر + أراب فاينانس ناقص (أقل من نصف الكون) = FAIL حتى مع af_only.
    af_rows = [{'ticker': 'T%02d' % i, 'close': 10.0, 'prev': 9.5} for i in range(4)]
    egx_rows = [{'ticker': 'T%02d' % i, 'close': 10.0, 'prev': 9.5, 'date': '2026-12-30'} for i in range(4)]
    af = _snap(af_rows, date='2026-12-31', session_date='2026-12-31', universe=10)
    egx = _snap(egx_rows, source='egx_official', date='2026-12-30',
                session_date='2026-12-30', universe=10)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='af_only')
    assert ok is False
    assert res['fallback_used'] is False
    assert res['status'] == 'fail'
    assert 'أراب فاينانس ناقص' in report
    assert 'النتيجة: FAIL' in report


def test_official_lag_af_failed_fails(tmp_path):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}], source='arabfinance',
               ok=False, error='timeout', date='2026-12-31', session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 120.0, 'prev': 120.0, 'date': '2026-12-30'}],
                source='egx_official', date='2026-12-30', session_date='2026-12-30', universe=2)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='af_only')
    assert ok is False
    assert res['status'] == 'fail'
    assert 'أراب فاينانس' in report
    assert 'النتيجة: FAIL' in report


def test_official_lag_af_empty_fails(tmp_path):
    af = _snap([], date='2026-12-31', session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 120.0, 'prev': 120.0, 'date': '2026-12-30'}],
                source='egx_official', date='2026-12-30', session_date='2026-12-30', universe=2)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='af_only')
    assert ok is False
    assert res['status'] == 'fail'
    assert 'النتيجة: FAIL' in report


def test_official_unavailable_fails_under_both_policies(tmp_path):
    for policy in ('wait', 'af_only'):
        af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}],
                   date='2026-12-31', session_date='2026-12-31', universe=2)
        egx = _snap([], source='egx_official', ok=False, error='timeout',
                    date='2026-12-31', session_date='2026-12-31', universe=2)
        ok, report, res = _run(tmp_path, af, egx, lag_policy=policy)
        assert ok is False
        assert res['fallback_used'] is False
        assert res['official_pending'] is False
        assert res['status'] == 'fail'
        assert 'الفيد الرسمي ناقص/فشل' in report
        assert 'النتيجة: FAIL' in report


def test_official_empty_fails_under_both_policies(tmp_path):
    for policy in ('wait', 'af_only'):
        af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}],
                   date='2026-12-31', session_date='2026-12-31', universe=2)
        egx = _snap([], source='egx_official', ok=True,
                    date='2026-12-31', session_date='2026-12-31', universe=2)
        ok, report, res = _run(tmp_path, af, egx, lag_policy=policy)
        assert ok is False
        assert res['fallback_used'] is False
        assert res['status'] == 'fail'
        assert 'الفيد الرسمي ناقص' in report
        assert 'النتيجة: FAIL' in report


def test_official_old_date_but_empty_rows_fails(tmp_path):
    # تاريخ قديم لكن مفيش صفوف رسمية صالحة = فاضي، مش official_pending.
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}],
               date='2026-12-31', session_date='2026-12-31', universe=2)
    egx = _snap([], source='egx_official', ok=True,
                date='2026-12-30', session_date='2026-12-30', universe=2)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='af_only')
    assert ok is False
    assert res['official_pending'] is False
    assert res['status'] == 'fail'
    assert 'رجع فاضي' in report


def test_same_session_price_diff_still_fails_with_af_only(tmp_path):
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}],
               date='2026-12-31', session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 126.50, 'prev': 125.5, 'date': '2026-12-31'}],
                source='egx_official', date='2026-12-31', session_date='2026-12-31', universe=2)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='af_only')
    assert ok is False
    assert res['fallback_used'] is False
    assert res['status'] == 'fail'
    assert 'FALL' in report or 'FAIL' in report


def test_official_stale_rows_excluded_from_count(tmp_path):
    # 10 صفوف رسمية قديمة لا تدخل في العدد ولا في الفروق؛ 90 صف بتاريخ الجلسة يعدّوا.
    af_rows = [{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5, 'date': '2026-12-31'} for i in range(100)]
    egx_rows = ([{'ticker': 'T%03d' % i, 'close': 10.0, 'prev': 9.5, 'date': '2026-12-31'} for i in range(90)]
                + [{'ticker': 'S%03d' % i, 'close': 99.0, 'prev': 98.0, 'date': '2026-12-30'} for i in range(10)])
    af = _snap(af_rows, date='2026-12-31', session_date='2026-12-31', universe=2)
    egx = _snap(egx_rows, source='egx_official', date='2026-12-31', session_date='2026-12-31', universe=2)
    ok, report, res = _run(tmp_path, af, egx, lag_policy='af_only')
    assert ok is True
    assert res['egx_count'] == 90
    assert res['egx_total_count'] == 100
    assert res['egx_stale_count'] == 10
    assert res['diffs'] == []
    assert 'مستبعد بتاريخ قديم: 10' in report
    assert 'النتيجة: PASS' in report


def test_main_default_af_only_writes_pending_warning_to_summary(tmp_path, monkeypatch):
    monkeypatch.delenv('OFFICIAL_LAG_POLICY', raising=False)
    af = _snap([{'ticker': 'COMI', 'close': 126.49, 'prev': 125.5}], date='2026-12-31',
               session_date='2026-12-31', universe=2)
    egx = _snap([{'ticker': 'COMI', 'close': 120.0, 'prev': 120.0, 'date': '2026-12-30'}],
                source='egx_official', date='2026-12-30', session_date='2026-12-30', universe=2)
    afp = _write(tmp_path, 'af.json', af)
    egxp = _write(tmp_path, 'egx.json', egx)
    rp = str(tmp_path / 'report.txt')
    summary = tmp_path / 'summary.md'
    monkeypatch.setenv('GITHUB_STEP_SUMMARY', str(summary))
    rc = m.main([afp, egxp, rp])
    assert rc == 0
    report = open(rp, encoding='utf-8').read()
    text = summary.read_text(encoding='utf-8')
    for out in (report, text):
        assert 'official_pending' in out
        assert 'تحذير' in out
        assert 'PASS' in out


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
