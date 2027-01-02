"""Tests for the independent daily reviewer (بند 53)."""
import csv
import gzip
import http.server
import json
import os
import subprocess
import sys
import threading
from functools import partial

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCRIPT = os.path.join(ROOT, 'review', 'independent_review.py')


def _write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(',', ':'))


def _fixture(tmp_path):
    repo = tmp_path / 'repo'
    site = tmp_path / 'site'
    # Raw price source: older session + last session 2026-12-31.
    price_rows = [
        ('2026-12-30', 'AAA', '9.50'),
        ('2026-12-30', 'BBB', '0.480'),
        ('2026-12-31', 'AAA', '10.00'),
        ('2026-12-31', 'BBB', '0.500'),
    ]
    gz_path = repo / 'engine' / 'egx-instinct' / 'prices-eaa362b7.csv.gz'
    gz_path.parent.mkdir(parents=True)
    with gzip.open(gz_path, 'wt', encoding='utf-8', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['date', 'ticker', 'open', 'high', 'low', 'close', 'volume'])
        for d, t, c in price_rows:
            w.writerow([d, t, c, c, c, c, 1000])

    prices = {
        'schema': 1, 'session': '2026-12-31', 'count': 2,
        'prices': {'AAA': 10.0, 'BBB': 0.5},
        'source': 'engine/egx-instinct/prices-eaa362b7.csv.gz',
    }
    egx = [['2026-12-30', 100.0], ['2026-12-31', 101.5]]
    portfolio = {
        'schema': 2, 'start': '2027-01-01', 'startCash': 100000,
        'last_update': '2026-12-31',
        'groups': [
            {
                'n': 'G01', 'cash': 90000, 'equity': 100000,
                'pos': [{'ticker': 'AAA', 'entryPx': 10.05, 'shares': 1000,
                         'lastPx': 10.0, 'value': 10000}],
            },
            {'n': 'G02', 'cash': 100000, 'equity': 100000, 'pos': []},
        ],
    }
    signals = {
        'G01': {'n': 'G01', 'sig': [
            ['2026-12-31', 'AAA', 1, '', 10.05, -0.5, '2026-12-31'],
            ['2026-12-31', 'BBB', 1, '', 0.503, -0.5, '2026-12-31'],
            ['2026-12-31', 'AAA', 0, 'cash', None, None, None],
        ]},
        'G02': {'n': 'G02', 'sig': []},
    }
    for rel, obj in (
        ('docs/portfolio.json', portfolio),
        ('docs/egx100.json', egx),
        ('docs/live/signals.json', signals),
    ):
        _write_json(repo / rel, obj)
        _write_json(site / rel[len('docs/'):], obj)
    _write_json(site / 'prices.json', prices)
    return repo, site


class _Server:
    def __init__(self, directory):
        handler = partial(http.server.SimpleHTTPRequestHandler, directory=str(directory))
        self.httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.url = 'http://127.0.0.1:%d' % self.httpd.server_address[1]

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, *args):
        self.httpd.shutdown()
        self.httpd.server_close()


def _run(repo, site):
    env = dict(os.environ, REVIEW_FETCH_TRIES='1', REVIEW_FETCH_WAIT='0')
    with _Server(site) as srv:
        return subprocess.run(
            [sys.executable, SCRIPT, '--repo-root', str(repo), '--base-url', srv.url],
            cwd=str(repo), env=env, capture_output=True, text=True,
        )


def test_review_matches_site_and_source(tmp_path):
    repo, site = _fixture(tmp_path)
    res = _run(repo, site)
    assert res.returncode == 0, res.stdout + res.stderr
    report = json.loads((repo / 'review' / 'report-2026-12-31.json').read_text(encoding='utf-8'))
    assert report['status'] == 'match'
    assert report['differences'] == []
    assert report['counts'] == {
        'prices': 2, 'egx100': 1, 'portfolio_groups': 2,
        'open_positions': 1, 'new_signals': 2,
    }
    md = (repo / 'review' / 'report-2026-12-31.md').read_text(encoding='utf-8')
    assert 'مطابق' in md


def test_review_reports_every_mismatch_and_exits_nonzero(tmp_path):
    repo, site = _fixture(tmp_path)
    prices = json.loads((site / 'prices.json').read_text(encoding='utf-8'))
    prices['prices']['AAA'] = 10.1
    _write_json(site / 'prices.json', prices)

    egx = json.loads((site / 'egx100.json').read_text(encoding='utf-8'))
    egx[-1][1] = 102.0
    _write_json(site / 'egx100.json', egx)

    pf = json.loads((site / 'portfolio.json').read_text(encoding='utf-8'))
    pf['groups'][0]['cash'] = 89999
    pf['groups'][0]['pos'][0]['lastPx'] = 10.2
    _write_json(site / 'portfolio.json', pf)

    sig = json.loads((site / 'live' / 'signals.json').read_text(encoding='utf-8'))
    sig['G01']['sig'][0][4] = 10.06
    _write_json(site / 'live' / 'signals.json', sig)

    res = _run(repo, site)
    assert res.returncode == 1, res.stdout + res.stderr
    report = json.loads((repo / 'review' / 'report-2026-12-31.json').read_text(encoding='utf-8'))
    assert report['status'] == 'mismatch'
    found = {(d['kind'], d['symbol'], d['field']): d for d in report['differences']}
    for key in (
        ('prices', 'AAA', 'close'),
        ('egx100', 'EGX100', 'value'),
        ('portfolio', 'G01', 'cash'),
        ('portfolio', 'AAA', 'lastPx'),
        ('signals', 'G01:AAA', 'entryPx'),
    ):
        assert key in found, (key, report['differences'])
    for d in report['differences']:
        assert 'site' in d and 'source' in d
    md = (repo / 'review' / 'report-2026-12-31.md').read_text(encoding='utf-8')
    assert 'مختلف' in md
    assert '10.1' in md and '10.0' in md
