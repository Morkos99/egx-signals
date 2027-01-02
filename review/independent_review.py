#!/usr/bin/env python3
"""Independent daily reviewer for egx-signals (بند 53).

This script deliberately shares no code with the site builders or the engine:
it fetches the published JSON files over HTTP and reads the raw repo sources
with its own parsers, then compares them number by number.

Checks:
  * every closing price in the latest session (published prices vs raw gz prices)
  * latest EGX100 value (published vs repo docs/egx100.json)
  * open positions count, cash and equity for every group in portfolio.json
  * entry price of every accepted signal in the latest session (published
    signals vs source signals, and vs an independent calculation from the raw
    close * 1.005 rounded to the market tick)

Writes review/report-<session>.json and review/report-<session>.md.
Exit code 0 = match, 1 = differences, 2 = could not run/fetch.
"""
import argparse
import csv
import datetime
import gzip
import json
import os
import sys
import time
import urllib.error
import urllib.request
from decimal import Decimal, ROUND_FLOOR

DEFAULT_BASE = 'https://morkos99.github.io/egx-signals'
FETCH_TRIES = int(os.environ.get('REVIEW_FETCH_TRIES', '5'))
FETCH_WAIT = float(os.environ.get('REVIEW_FETCH_WAIT', '8'))


def dec(value):
    if value is None:
        return None
    if isinstance(value, bool):
        return Decimal(int(value))
    return Decimal(str(value))


def same_number(a, b):
    try:
        return dec(a) == dec(b)
    except Exception:
        return a == b


def show(value):
    if value is None:
        return '—'
    return str(value)


class Reviewer:
    def __init__(self, repo_root, base_url):
        self.root = os.path.abspath(repo_root)
        self.base = base_url.rstrip('/')
        self.diffs = []
        self.counts = {
            'prices': 0,
            'egx100': 0,
            'portfolio_groups': 0,
            'open_positions': 0,
            'new_signals': 0,
        }

    def diff(self, kind, field, symbol, site, source, session=None, detail=None):
        item = {
            'kind': kind,
            'field': field,
            'symbol': symbol,
            'group': symbol if kind in ('portfolio', 'signals') else None,
            'ticker': symbol if kind in ('prices', 'portfolio', 'signals') else None,
            'session': session,
            'site': site,
            'source': source,
        }
        if detail:
            item['detail'] = detail
        self.diffs.append(item)

    # ---------------- published side (HTTP) ----------------
    def fetch_json(self, rel):
        url = '%s/%s?v=%d' % (self.base, rel, int(time.time() * 1000))
        last = None
        for attempt in range(1, FETCH_TRIES + 1):
            try:
                req = urllib.request.Request(
                    url,
                    headers={'Cache-Control': 'no-cache', 'Accept-Encoding': 'identity'},
                )
                with urllib.request.urlopen(req, timeout=60) as resp:
                    return json.loads(resp.read().decode('utf-8'))
            except Exception as exc:  # noqa: BLE001 - network/parse
                last = exc
                if attempt < FETCH_TRIES:
                    time.sleep(FETCH_WAIT)
        raise RuntimeError('could not fetch %s: %s' % (url, last))

    # ---------------- source side (raw files) ----------------
    def read_source_prices(self):
        path = os.path.join(self.root, 'engine', 'egx-instinct', 'prices-eaa362b7.csv.gz')
        last = ''
        rows = {}
        with gzip.open(path, 'rt', encoding='utf-8', newline='') as fh:
            reader = csv.DictReader(fh)
            for row in reader:
                day = (row.get('date') or '').strip()
                ticker = (row.get('ticker') or '').strip()
                raw = (row.get('close') or '').strip()
                if not day or not ticker or not raw:
                    continue
                if day > last:
                    last = day
                    rows = {}
                if day == last:
                    rows[ticker] = raw
        return last, rows

    def read_json(self, rel):
        with open(os.path.join(self.root, rel), encoding='utf-8') as fh:
            return json.load(fh)

    # ---------------- comparisons ----------------
    def compare_prices(self, session, source_prices, pub):
        self.counts['prices'] = len(set(source_prices) | set((pub or {}).get('prices') or {}))
        if not isinstance(pub, dict):
            self.diff('prices', 'file', 'PRICES', pub, 'object', session)
            return
        pub_session = pub.get('session')
        if pub_session != session:
            self.diff('prices', 'session', 'PRICES', pub_session, session, session)
        pub_prices = pub.get('prices') or {}
        for ticker in sorted(set(source_prices) | set(pub_prices)):
            site = pub_prices.get(ticker)
            source = source_prices.get(ticker)
            if ticker not in pub_prices:
                self.diff('prices', 'close', ticker, None, source, session, 'missing in published prices')
            elif ticker not in source_prices:
                self.diff('prices', 'close', ticker, site, None, session, 'extra in published prices')
            elif not same_number(site, source):
                self.diff('prices', 'close', ticker, site, source, session)

    def compare_egx100(self, session, source_list, pub_list):
        self.counts['egx100'] = 1
        if not isinstance(source_list, list) or not source_list:
            self.diff('egx100', 'file', 'EGX100', None, 'missing source rows', session)
            return
        if not isinstance(pub_list, list) or not pub_list:
            self.diff('egx100', 'file', 'EGX100', pub_list, 'rows', session)
            return
        src_last = source_list[-1]
        pub_last = pub_list[-1]
        if not isinstance(src_last, (list, tuple)) or len(src_last) < 2:
            self.diff('egx100', 'value', 'EGX100', None, 'bad source row', session)
            return
        src_date, src_value = src_last[0], src_last[1]
        if not isinstance(pub_last, (list, tuple)) or len(pub_last) < 2:
            self.diff('egx100', 'value', 'EGX100', 'bad published row', src_value, session)
            return
        pub_date, pub_value = pub_last[0], pub_last[1]
        if pub_date != src_date:
            self.diff('egx100', 'date', 'EGX100', pub_date, src_date, session)
        if not same_number(pub_value, src_value):
            self.diff('egx100', 'value', 'EGX100', pub_value, src_value, session)
        # Also confirm the published series has the source session's value.
        found = None
        for row in pub_list:
            if isinstance(row, (list, tuple)) and len(row) >= 2 and row[0] == src_date:
                found = row[1]
                break
        if found is None:
            self.diff('egx100', 'row', 'EGX100', None, src_value, session, 'session missing from published series')
        elif not same_number(found, src_value) and not same_number(pub_value, src_value):
            pass

    def compare_portfolio(self, session, source_pf, pub_pf, source_prices):
        src_map = {g.get('n'): g for g in (source_pf or {}).get('groups', [])}
        pub_map = {g.get('n'): g for g in (pub_pf or {}).get('groups', [])}
        self.counts['portfolio_groups'] = len(set(src_map) | set(pub_map))
        if (source_pf or {}).get('last_update') != (pub_pf or {}).get('last_update'):
            self.diff('portfolio', 'last_update', 'PORTFOLIO',
                      (pub_pf or {}).get('last_update'),
                      (source_pf or {}).get('last_update'), session)
        for name in sorted(set(src_map) | set(pub_map)):
            sg = src_map.get(name)
            pg = pub_map.get(name)
            if sg is None:
                self.diff('portfolio', 'group', name, 'present', None, session, 'extra group on site')
                continue
            if pg is None:
                self.diff('portfolio', 'group', name, None, 'present', session, 'missing group on site')
                continue
            src_pos = sg.get('pos') or []
            pub_pos = pg.get('pos') or []
            self.counts['open_positions'] += len(src_pos)
            for field, src_val, pub_val in (
                ('open_positions', len(src_pos), len(pub_pos)),
                ('cash', sg.get('cash'), pg.get('cash')),
                ('equity', sg.get('equity'), pg.get('equity')),
            ):
                if field in ('cash', 'equity'):
                    ok = same_number(pub_val, src_val)
                else:
                    ok = pub_val == src_val
                if not ok:
                    self.diff('portfolio', field, name, pub_val, src_val, session)
            # Every open position's last price must be the raw session close.
            pub_by_ticker = {p.get('ticker'): p for p in pub_pos}
            for pos in src_pos:
                ticker = pos.get('ticker')
                raw = source_prices.get(ticker)
                pub_pos_row = pub_by_ticker.get(ticker)
                site_px = None if pub_pos_row is None else pub_pos_row.get('lastPx')
                if pub_pos_row is None:
                    self.diff('portfolio', 'position', ticker, None,
                              pos.get('lastPx'), session, 'position %s missing on site' % name)
                elif raw is not None and not same_number(site_px, raw):
                    self.diff('portfolio', 'lastPx', ticker, site_px, raw, session,
                              'group %s lastPx vs raw close' % name)
            for pos in pub_pos:
                if pos.get('ticker') not in {p.get('ticker') for p in src_pos}:
                    self.diff('portfolio', 'position', pos.get('ticker'),
                              pos.get('lastPx'), None, session, 'extra position %s on site' % name)

    def new_signal_entries(self, signals):
        out = {}
        for group, value in (signals or {}).items():
            for row in (value or {}).get('sig', []):
                if not isinstance(row, (list, tuple)) or len(row) < 5:
                    continue
                if row[0] == self.session and row[2] == 1 and row[4] is not None:
                    out[(group, row[1])] = row[4]
        return out

    def expected_entry(self, close):
        step = Decimal('0.01') if dec(close) >= Decimal('2') else Decimal('0.001')
        value = dec(close) * Decimal('1.005')
        q = (value / step + Decimal('0.5')).to_integral_value(rounding=ROUND_FLOOR)
        return q * step

    def compare_signals(self, session, source_sig, pub_sig, source_prices):
        src_entries = self.new_signal_entries(source_sig)
        pub_entries = self.new_signal_entries(pub_sig)
        self.counts['new_signals'] = len(src_entries)
        for (group, ticker) in sorted(set(src_entries) | set(pub_entries)):
            src_val = src_entries.get((group, ticker))
            pub_val = pub_entries.get((group, ticker))
            symbol = '%s:%s' % (group, ticker)
            if (group, ticker) not in pub_entries:
                self.diff('signals', 'entryPx', symbol, None, src_val, session,
                          'new signal missing on site')
                continue
            if (group, ticker) not in src_entries:
                self.diff('signals', 'entryPx', symbol, pub_val, None, session,
                          'new signal extra on site')
                continue
            if not same_number(pub_val, src_val):
                self.diff('signals', 'entryPx', symbol, pub_val, src_val, session)
            # Independent check from the raw session close.
            close = source_prices.get(ticker)
            if close is not None:
                expected = self.expected_entry(close)
                if not same_number(pub_val, expected):
                    self.diff('signals', 'entryPx', symbol, pub_val, str(expected), session,
                              'published entry vs raw close*1.005 rounded to tick (close %s)' % close)

    def run(self):
        session, source_prices = self.read_source_prices()
        self.session = session
        if not session:
            raise RuntimeError('no session in raw price file')
        source_pf = self.read_json('docs/portfolio.json')
        source_egx = self.read_json('docs/egx100.json')
        source_sig = self.read_json('docs/live/signals.json')

        pub_prices = self.fetch_json('prices.json')
        pub_pf = self.fetch_json('portfolio.json')
        pub_egx = self.fetch_json('egx100.json')
        pub_sig = self.fetch_json('live/signals.json')

        self.compare_prices(session, source_prices, pub_prices)
        self.compare_egx100(session, source_egx, pub_egx)
        self.compare_portfolio(session, source_pf, pub_pf, source_prices)
        self.compare_signals(session, source_sig, pub_sig, source_prices)
        return session

    # ---------------- report ----------------
    def write_report(self, session, base, error=None):
        review_dir = os.path.join(self.root, 'review')
        os.makedirs(review_dir, exist_ok=True)
        generated = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
        status = 'error' if error else ('match' if not self.diffs else 'mismatch')
        payload = {
            'schema': 1,
            'session': session,
            'generated_at': generated,
            'published_base': base,
            'status': status,
            'counts': self.counts,
            'difference_count': len(self.diffs),
            'differences': self.diffs,
        }
        if error:
            payload['error'] = error
        jp = os.path.join(review_dir, 'report-%s.json' % session)
        mp = os.path.join(review_dir, 'report-%s.md' % session)
        with open(jp, 'w', encoding='utf-8') as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)
            fh.write('\n')

        if error:
            verdict = 'تعذر إكمال المراجعة'
            lines = [
                '# تقرير المراجع المستقل — جلسة %s' % session,
                '',
                '- النتيجة: **%s**' % verdict,
                '- وقت التقرير (UTC): %s' % generated,
                '- الموقع المنشور: %s' % base,
                '- الخطأ: `%s`' % error,
                '',
            ]
        elif not self.diffs:
            lines = [
                '# تقرير المراجع المستقل — جلسة %s' % session,
                '',
                '- النتيجة: **مطابق** — لا فروق بين الموقع المنشور وملفات المصدر.',
                '- وقت التقرير (UTC): %s' % generated,
                '- الموقع المنشور: %s' % base,
                '',
                '## الأرقام المفحوصة',
                '',
                '| البند | العدد |',
                '|---|---:|',
                '| أسعار إغلاق الأسهم | %d |' % self.counts['prices'],
                '| قيمة EGX100 | %d |' % self.counts['egx100'],
                '| مجموعات المحفظة | %d |' % self.counts['portfolio_groups'],
                '| المراكز المفتوحة | %d |' % self.counts['open_positions'],
                '| الإشارات الجديدة المقبولة | %d |' % self.counts['new_signals'],
                '',
                'الحالة: **مطابق** (0 فرق).',
                '',
            ]
        else:
            lines = [
                '# تقرير المراجع المستقل — جلسة %s' % session,
                '',
                '- النتيجة: **مختلف** — %d فرق بين الموقع المنشور وملفات المصدر.' % len(self.diffs),
                '- وقت التقرير (UTC): %s' % generated,
                '- الموقع المنشور: %s' % base,
                '',
                '## الأرقام المفحوصة',
                '',
                '| البند | العدد |',
                '|---|---:|',
                '| أسعار إغلاق الأسهم | %d |' % self.counts['prices'],
                '| قيمة EGX100 | %d |' % self.counts['egx100'],
                '| مجموعات المحفظة | %d |' % self.counts['portfolio_groups'],
                '| المراكز المفتوحة | %d |' % self.counts['open_positions'],
                '| الإشارات الجديدة المقبولة | %d |' % self.counts['new_signals'],
                '',
                '## الفروق',
                '',
                '| النوع | الرمز/المجموعة | الحقل | الموقع | المصدر | الجلسة | ملاحظة |',
                '|---|---|---|---:|---:|---|---|',
            ]
            for d in self.diffs:
                note = (d.get('detail') or '').replace('|', '/').replace('\n', ' ')
                lines.append('| %s | %s | %s | %s | %s | %s | %s |' % (
                    d['kind'], d['symbol'], d['field'], show(d['site']),
                    show(d['source']), d.get('session') or '', note))
            lines.append('')
        with open(mp, 'w', encoding='utf-8') as fh:
            fh.write('\n'.join(lines))
        return status, jp, mp


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--base-url', default=os.environ.get('REVIEW_BASE_URL', DEFAULT_BASE))
    ap.add_argument('--repo-root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    args = ap.parse_args(argv)

    r = Reviewer(args.repo_root, args.base_url)
    session = 'unknown'
    try:
        session = r.run() or session
    except Exception as exc:  # noqa: BLE001
        session = getattr(r, 'session', None) or session
        status, jp, mp = r.write_report(session, args.base_url, error=str(exc))
        print('INDEPENDENT REVIEW ERROR — session %s: %s' % (session, exc))
        print('report: %s' % jp)
        return 2

    status, jp, mp = r.write_report(session, args.base_url)
    if status == 'match':
        print('INDEPENDENT REVIEW OK — session %s | prices %d | groups %d | open positions %d | new signals %d | differences 0'
              % (session, r.counts['prices'], r.counts['portfolio_groups'],
                 r.counts['open_positions'], r.counts['new_signals']))
        print('report: %s' % jp)
        return 0
    print('INDEPENDENT REVIEW FAILED — session %s | differences %d' % (session, len(r.diffs)))
    for d in r.diffs[:50]:
        print('  %s %s %s: site=%s source=%s%s' % (
            d['kind'], d['symbol'], d['field'], show(d['site']), show(d['source']),
            ' (%s)' % d['detail'] if d.get('detail') else ''))
    if len(r.diffs) > 50:
        print('  ... and %d more (see report)' % (len(r.diffs) - 50))
    print('report: %s' % jp)
    return 1


if __name__ == '__main__':
    sys.exit(main())
