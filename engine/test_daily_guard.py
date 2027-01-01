#!/usr/bin/env python3
"""اختبارات حارس التشغيل اليومي: الوقت بعد الإغلاق، السوق المفتوح، ومنع التكرار."""
import gzip
import importlib.util
import os
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('daily_guard', os.path.join(HERE, 'daily_guard.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def _cairo(text):
    return datetime.strptime(text, '%Y-%m-%d %H:%M').replace(tzinfo=m.CAIRO)


def test_1745_unpublished_runs():
    go, reason = m.decide('schedule', _cairo('2026-12-23 17:45'), '2026-12-22')
    assert go is True
    assert 'لسه مش منشورة' in reason


def test_2300_unpublished_runs_even_after_2100():
    go, reason = m.decide('schedule', _cairo('2026-12-23 23:00'), '2026-12-22')
    assert go is True
    assert 'لسه مش منشورة' in reason


def test_1500_market_open_rejected():
    go, reason = m.decide('schedule', _cairo('2026-12-23 15:00'), '2026-12-22')
    assert go is False
    assert 'السوق لسه مفتوح' in reason or 'المزاد' in reason


def test_session_already_published_skips():
    go, reason = m.decide('schedule', _cairo('2026-12-23 17:45'), '2026-12-23')
    assert go is False
    assert 'منشورة خلاص' in reason


def test_weekend_skips_when_thursday_is_published():
    go, reason = m.decide('schedule', _cairo('2026-12-25 17:45'), '2026-12-24')
    assert go is False
    assert 'منشورة خلاص' in reason


def test_weekend_catch_up_runs_when_older_session_pending():
    go, reason = m.decide('schedule', _cairo('2026-12-25 10:00'), '2026-12-23')
    assert go is True
    assert 'استدراك' in reason


def test_friday_jan1_catch_up_for_dec31():
    # الجمعة 1/1/2027: أحدث جلسة متوقعة هي الخميس 31/12/2026 ولسه مش منشورة.
    go, reason = m.decide('schedule', _cairo('2027-01-01 17:00'), '2026-12-29')
    assert go is True
    assert '2026-12-31' in reason


def test_trading_day_before_close_blocks_catch_up():
    go, reason = m.decide('schedule', _cairo('2026-12-23 14:00'), '2026-12-22')
    assert go is False
    assert 'السوق لسه مفتوح' in reason or 'المزاد' in reason


def test_manual_dispatch_bypasses_guard():
    go, _ = m.decide('workflow_dispatch', _cairo('2026-12-23 15:00'), '2026-12-23')
    assert go is True


def test_latest_price_date_reads_gz(tmp_path):
    p = tmp_path / 'prices.csv.gz'
    with gzip.open(p, 'wt', encoding='utf-8', newline='') as fh:
        fh.write('date,ticker,open,high,low,close,volume\r\n')
        fh.write('2026-12-21,COMI,1,1,1,1,1\r\n')
        fh.write('2026-12-22,COMI,1,1,1,1,1\r\n')
    assert m.latest_price_date(str(p)) == '2026-12-22'


def test_cli_writes_go_output(tmp_path):
    p = tmp_path / 'prices.csv'
    p.write_text('date,ticker,open,high,low,close,volume\n2026-12-22,COMI,1,1,1,1,1\n', encoding='utf-8')
    out = tmp_path / 'out.txt'
    summary = tmp_path / 'summary.md'
    rc = m.main(['--event', 'schedule', '--now', '2026-12-23 23:00',
                 '--prices', str(p), '--github-output', str(out), '--summary', str(summary)])
    assert rc == 0
    assert 'go=yes' in out.read_text(encoding='utf-8')
    assert not summary.exists()
