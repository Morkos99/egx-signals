import json
import os
import struct
import sys

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import corporate_actions as ca
import apply_corporate_actions as apply_ca
import merge_prices

FIX = os.path.join(HERE, 'test_fixtures', 'corporate_actions')
TICKERS = {'ADRI', 'ADIB', 'COMI', 'ORAS', 'EAST'}


def read_fixture(name):
    with open(os.path.join(FIX, name), encoding='utf-8') as fh:
        return fh.read()


def obs(name, url):
    return ca.parse_disclosure_html(read_fixture(name), url, tickers=TICKERS)


def test_parse_bonus_and_two_sources_confirmed(tmp_path):
    o1 = obs('adri_source1.html', 'https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=1001')
    o2 = obs('adri_source2.html', 'https://www.egx.com.eg/en/NewsDetails.aspx?NewsID=1001')
    assert o1['ticker'] == 'ADRI' and o1['type'] == 'bonus_split'
    assert o1['ex_date'] == '2026-12-21'
    assert o1['factor'] == 0.769231
    assert not ca.validate_observation(o1)
    store = {'schema': 1, 'actions': [], 'seen': []}
    changed, issues, prov = ca.merge_observations(store, [o1, o2])
    assert changed and not issues and not prov
    assert len(store['actions']) == 1
    a = store['actions'][0]
    assert a['status'] == 'confirmed'
    assert len(a['sources']) == 2
    assert a['applied_at'] is None


def test_parse_rights_factor_and_computed_ratio():
    o = obs('adib_source1.html', 'https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=2001')
    assert o['ticker'] == 'ADIB' and o['type'] == 'rights'
    assert o['factor'] == 0.870875
    assert not ca.validate_observation(o)

    east = obs('rights_ratio.html', 'https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=2002')
    assert east['type'] == 'rights'
    assert east['factor'] == pytest.approx(0.9, abs=1e-6)


def test_parse_bonus_ratio_and_single_source_is_provisional():
    o = obs('provisional.html', 'https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=3001')
    assert o['ticker'] == 'ORAS' and o['type'] == 'bonus_split'
    assert o['factor'] == pytest.approx(10 / 13, abs=1e-6)
    store = {'schema': 1, 'actions': [], 'seen': []}
    changed, issues, prov = ca.merge_observations(store, [o])
    assert changed and not issues
    assert store['actions'][0]['status'] == 'provisional'
    assert [a['ticker'] for a in prov] == ['ORAS']


def test_cash_dividend_needs_payment_date_and_value():
    o1 = obs('dividend_source1.html', 'https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=4001')
    o2 = obs('dividend_source2.html', 'https://www.egx.com.eg/en/NewsDetails.aspx?NewsID=4001')
    assert o1['type'] == 'cash_dividend' and o1['cash_per_share'] == 0.75
    assert o1['payment_date'] == '2026-12-30'
    assert not ca.validate_observation(o1)
    store = {'schema': 1, 'actions': [], 'seen': []}
    ca.merge_observations(store, [o1, o2])
    assert store['actions'][0]['status'] == 'confirmed'
    bad = dict(o1)
    bad['payment_date'] = None
    assert any('تاريخ الدفع' in e for e in ca.validate_observation(bad))


def test_validation_rejects_bad_factor_and_bad_date():
    good = obs('adri_source1.html', 'https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=1001')
    for f in (0, 1, 1.2, -0.5, None):
        bad = dict(good, factor=f)
        assert any('معامل' in e for e in ca.validate_observation(bad)), f
    bad = dict(good, ex_date='2026-13-40')
    assert any('تاريخ استحقاق' in e for e in ca.validate_observation(bad))


def test_conflicting_sources_are_rejected():
    html_a = '<meta name="ticker" content="ADRI"><p>منحة أسهم مجانية</p><p>تاريخ الاستحقاق: 2026-12-21</p><p>معامل التعديل: 0.7</p>'
    html_b = '<meta name="ticker" content="ADRI"><p>منحة أسهم مجانية</p><p>تاريخ الاستحقاق: 2026-12-21</p><p>معامل التعديل: 0.8</p>'
    a = ca.parse_disclosure_html(html_a, 'fixture://a', tickers=TICKERS)
    b = ca.parse_disclosure_html(html_b, 'fixture://b', tickers=TICKERS)
    store = {'schema': 1, 'actions': [], 'seen': []}
    changed, issues, prov = ca.merge_observations(store, [a, b])
    assert not changed and not store['actions']
    assert any('تعارض' in x for x in issues)


def test_update_from_fixtures_idempotent_and_failure_keeps_old_store(tmp_path):
    store_path = tmp_path / 'corporate_actions.json'
    prices = tmp_path / 'prices.csv'
    prices.write_text(
        'date,ticker,open,high,low,close,volume\n'
        '2026-12-18,ADRI,10,10,10,10,100\n'
        '2026-12-18,ADIB,20,20,20,20,100\n'
        '2026-12-18,COMI,50,50,50,50,100\n'
        '2026-12-18,ORAS,30,30,30,30,100\n'
        '2026-12-18,EAST,100,100,100,100,100\n', encoding='utf-8')
    args = lambda fixtures, strict=False: type('A', (), {
        'store': str(store_path), 'prices': str(prices), 'fixtures': fixtures,
        'index_url': None, 'page_url': None, 'max_pages': 25, 'aliases': None, 'strict': strict,
    })()
    assert ca.update_command(args(FIX)) == 0
    s1 = json.loads(store_path.read_text(encoding='utf-8'))
    ids1 = sorted(a['id'] for a in s1['actions'])
    assert ids1 == ['ADIB|rights|2026-12-21', 'ADRI|bonus_split|2026-12-21',
                    'COMI|cash_dividend|2026-12-21', 'EAST|rights|2026-12-21', 'ORAS|bonus_split|2026-12-28']
    status = {a['ticker']: a['status'] for a in s1['actions']}
    assert status == {'ADRI': 'confirmed', 'ADIB': 'confirmed', 'COMI': 'confirmed', 'EAST': 'provisional', 'ORAS': 'provisional'}
    # rerun: no duplicates and no changes
    before = store_path.read_text(encoding='utf-8')
    assert ca.update_command(args(FIX)) == 0
    s2 = json.loads(store_path.read_text(encoding='utf-8'))
    assert sorted(a['id'] for a in s2['actions']) == ids1
    assert ca.update_command(args(str(tmp_path / 'missing_fixtures'), strict=True)) == 1
    assert json.loads(store_path.read_text(encoding='utf-8')) == s2
    assert store_path.read_text(encoding='utf-8') == before


def make_prices(path):
    rows = [
        ('2026-12-18', 'ADRI', 10, 10, 10, 10, 100),
        ('2026-12-18', 'ADIB', 20, 20, 20, 20, 100),
        ('2026-12-18', 'COMI', 50, 50, 50, 50, 100),
        ('2026-12-18', 'ORAS', 30, 30, 30, 30, 100),
        ('2026-12-21', 'ADRI', 7.9, 8, 7.8, 7.8, 100),
        ('2026-12-21', 'ADIB', 17.5, 17.5, 17.4, 17.4, 100),
        ('2026-12-21', 'COMI', 49.25, 49.3, 49, 49.2, 100),
        ('2026-12-21', 'ORAS', 30, 30, 30, 30, 100),
        ('2026-12-22', 'ADRI', 7.8, 7.9, 7.7, 7.9, 100),
    ]
    with open(path, 'w', encoding='utf-8', newline='') as fh:
        fh.write('date,ticker,open,high,low,close,volume\n')
        for r in rows:
            fh.write(','.join(str(x) for x in r) + '\n')


def make_cache(cache_dir):
    os.makedirs(cache_dir, exist_ok=True)
    tickers = [
        {'t': 'ADRI', 'n': '', 'dates': ['2026-12-18', '2026-12-21', '2026-12-22'], 'flags': []},
        {'t': 'COMI', 'n': '', 'dates': ['2026-12-18', '2026-12-21'], 'flags': []},
    ]
    bins = bytearray()
    for vals in ([10, 10, 10, 10, 100], [7.9, 8, 7.8, 7.8, 100], [7.8, 7.9, 7.7, 7.9, 100],
                 [50, 50, 50, 50, 100], [49.25, 49.3, 49, 49.2, 100]):
        bins += struct.pack('<5d', *vals)
    with open(os.path.join(cache_dir, 'bars_cache.json'), 'w', encoding='utf-8') as fh:
        json.dump({'meta': {'lastBar': '2026-12-22'}, 'tickers': tickers}, fh)
    with open(os.path.join(cache_dir, 'bars_cache.bin'), 'wb') as fh:
        fh.write(bytes(bins))


def test_apply_confirmed_only_retroactive_once(tmp_path):
    prices = tmp_path / 'prices.csv'
    cache_dir = tmp_path / 'cache'
    make_prices(prices)
    make_cache(cache_dir)
    store_path = tmp_path / 'corporate_actions.json'
    actions = []
    for name, ticker, typ, factor, cash in [
        ('adri_source1.html', 'ADRI', 'bonus_split', 0.769231, None),
        ('adri_source2.html', 'ADRI', 'bonus_split', 0.769231, None),
        ('adib_source1.html', 'ADIB', 'rights', 0.870875, None),
        ('adib_source2.html', 'ADIB', 'rights', 0.870875, None),
        ('dividend_source1.html', 'COMI', 'cash_dividend', None, 0.75),
        ('dividend_source2.html', 'COMI', 'cash_dividend', None, 0.75),
    ]:
        o = obs(name, 'fixture://' + name)
        o['ticker'] = ticker
        o['type'] = typ
        o['factor'] = factor
        o['cash_per_share'] = cash
        actions.append(o)
    # provisional action with an earlier ex-date must never be applied
    prov = obs('provisional.html', 'fixture://prov-only')
    prov['ticker'] = 'ORAS'
    prov['ex_date'] = '2026-12-18'
    actions.append(prov)
    store = {'schema': 1, 'actions': [], 'seen': []}
    changed, issues, _ = ca.merge_observations(store, actions)
    assert changed and not issues
    ca.save_store(str(store_path), store)

    res = apply_ca.apply_actions(str(store_path), str(prices), str(cache_dir), as_of='2026-12-21')
    assert res['prices_rows'] == 2  # ADRI and ADIB on 12-18; COMI cash has no price change
    lines = prices.read_text(encoding='utf-8').splitlines()
    adri18 = [l for l in lines if l.startswith('2026-12-18,ADRI,')][0].split(',')
    adri21 = [l for l in lines if l.startswith('2026-12-21,ADRI,')][0].split(',')
    oras18 = [l for l in lines if l.startswith('2026-12-18,ORAS,')][0].split(',')
    assert float(adri18[5]) == pytest.approx(10 * 0.769231, abs=1e-4)
    assert float(adri21[5]) == 7.8  # ex-date itself is not adjusted
    assert float(oras18[5]) == 30.0  # provisional not applied

    meta = json.loads((cache_dir / 'bars_cache.json').read_text(encoding='utf-8'))
    buf = (cache_dir / 'bars_cache.bin').read_bytes()
    # first ADRI bar (12-18) adjusted, second (12-21) unchanged
    assert struct.unpack_from('<5d', buf, 0)[3] == pytest.approx(10 * 0.769231, abs=1e-4)
    assert struct.unpack_from('<5d', buf, 40)[3] == 7.8

    s = json.loads(store_path.read_text(encoding='utf-8'))
    applied = {a['ticker']: bool(a['applied_at']) for a in s['actions'] if a['status'] == 'confirmed'}
    assert applied == {'ADRI': True, 'ADIB': True, 'COMI': True}
    prov = [a for a in s['actions'] if a['status'] == 'provisional'][0]
    assert prov['applied_at'] is None

    # second run must not apply twice
    before = prices.read_text(encoding='utf-8')
    res2 = apply_ca.apply_actions(str(store_path), str(prices), str(cache_dir), as_of='2026-12-22')
    assert res2['applied'] == []
    assert prices.read_text(encoding='utf-8') == before


def test_dry_run_and_future_action_not_applied(tmp_path):
    prices = tmp_path / 'prices.csv'
    cache_dir = tmp_path / 'cache'
    make_prices(prices)
    make_cache(cache_dir)
    store_path = tmp_path / 'corporate_actions.json'
    o1 = obs('adri_source1.html', 'fixture://a')
    o2 = obs('adri_source2.html', 'fixture://b')
    store = {'schema': 1, 'actions': [], 'seen': []}
    ca.merge_observations(store, [o1, o2])
    ca.save_store(str(store_path), store)
    before = prices.read_text(encoding='utf-8')
    res = apply_ca.apply_actions(str(store_path), str(prices), str(cache_dir), as_of='2026-12-20', dry_run=True)
    assert res['applied'] == []
    assert prices.read_text(encoding='utf-8') == before


ELEC_FIX = os.path.join(HERE, 'test_fixtures', 'corporate_actions_elec')
ELEC_AR = 'https://www.egx.com.eg/ar/NewsDetails.aspx?NewsID=299629'
ELEC_EN = 'https://www.egx.com.eg/en/NewsDetails.aspx?NewsID=299629'


def test_parse_elec_official_rights_two_sources_confirmed():
    with open(os.path.join(ELEC_FIX, 'elec_ar.html'), encoding='utf-8') as fh:
        raw_ar = fh.read()
    with open(os.path.join(ELEC_FIX, 'elec_en.html'), encoding='utf-8') as fh:
        raw_en = fh.read()
    lookup = lambda t, ex: 1.56
    o1 = ca.parse_disclosure_html(raw_ar, ELEC_AR, tickers={'ELEC'}, price_lookup=lookup)
    o2 = ca.parse_disclosure_html(raw_en, ELEC_EN, tickers={'ELEC'}, price_lookup=lookup)
    for o in (o1, o2):
        assert o['ticker'] == 'ELEC' and o['type'] == 'rights'
        assert o['ex_date'] == '2026-12-30'
        assert o['factor'] == 0.568322
        assert not ca.validate_observation(o)
    store = {'schema': 1, 'actions': [], 'seen': []}
    changed, issues, prov = ca.merge_observations(store, [o1])
    assert changed and not issues and len(prov) == 1
    assert store['actions'][0]['status'] == 'provisional'
    store = {'schema': 1, 'actions': [], 'seen': []}
    changed, issues, prov = ca.merge_observations(store, [o1, o2])
    assert changed and not issues and not prov
    assert store['actions'][0]['status'] == 'confirmed'
    assert len(store['actions'][0]['sources']) == 2


def test_update_page_urls_fetches_pages_and_updates_store(tmp_path, monkeypatch):
    store_path = tmp_path / 'corporate_actions.json'
    prices = tmp_path / 'prices.csv'
    prices.write_text(
        'date,ticker,open,high,low,close,volume\n'
        '2026-12-28,ELEC,1.62,1.64,1.57,1.58,100\n'
        '2026-12-29,ELEC,1.58,1.58,1.53,1.56,100\n', encoding='utf-8')
    pages = {}
    for url, name in ((ELEC_AR, 'elec_ar.html'), (ELEC_EN, 'elec_en.html')):
        with open(os.path.join(ELEC_FIX, name), encoding='utf-8') as fh:
            pages[url] = fh.read()
    monkeypatch.setattr(ca, '_http_get', lambda url, timeout=20: pages[url])
    args = type('A', (), {
        'store': str(store_path), 'prices': str(prices), 'fixtures': None,
        'index_url': None, 'page_url': [ELEC_AR, ELEC_EN], 'max_pages': 25,
        'aliases': None, 'strict': False,
    })()
    assert ca.update_command(args) == 0
    s = json.loads(store_path.read_text(encoding='utf-8'))
    assert [a['id'] for a in s['actions']] == ['ELEC|rights|2026-12-30']
    a = s['actions'][0]
    assert a['status'] == 'confirmed' and a['factor'] == 0.568322
    assert len(a['sources']) == 2
    # after the action is applied, the retroactive adjustment must not change its factor on re-read
    a['applied_at'] = '2026-12-31T00:00:00+00:00'
    ca.save_store(str(store_path), s)
    prices.write_text(
        'date,ticker,open,high,low,close,volume\n'
        '2026-12-28,ELEC,0.9207,0.9320,0.8922,0.8979,100\n'
        '2026-12-29,ELEC,0.8979,0.8979,0.8695,0.8866,100\n', encoding='utf-8')
    before = store_path.read_text(encoding='utf-8')
    assert ca.update_command(args) == 0
    s2 = json.loads(store_path.read_text(encoding='utf-8'))
    assert s2['actions'][0]['factor'] == 0.568322
    assert len(s2['actions'][0]['sources']) == 2
    assert store_path.read_text(encoding='utf-8') == before


def test_apply_elec_rights_retroactive_before_ex_date(tmp_path):
    prices = tmp_path / 'prices.csv'
    cache_dir = tmp_path / 'cache'
    prices.write_text(
        'date,ticker,open,high,low,close,volume\n'
        '2026-12-28,ELEC,1.62,1.64,1.57,1.58,100\n'
        '2026-12-29,ELEC,1.58,1.58,1.53,1.56,100\n'
        '2026-12-30,ELEC,0.89,1.04,0.88,1.04,100\n', encoding='utf-8')
    os.makedirs(cache_dir, exist_ok=True)
    dates = ['2026-12-28', '2026-12-29', '2026-12-30']
    bins = bytearray()
    for vals in ([1.62, 1.64, 1.57, 1.58, 100], [1.58, 1.58, 1.53, 1.56, 100],
                 [0.89, 1.04, 0.88, 1.04, 100]):
        bins += struct.pack('<5d', *vals)
    with open(os.path.join(cache_dir, 'bars_cache.json'), 'w', encoding='utf-8') as fh:
        json.dump({'meta': {'lastBar': '2026-12-30'}, 'tickers': [
            {'t': 'ELEC', 'n': '', 'dates': dates, 'flags': []}]}, fh)
    with open(os.path.join(cache_dir, 'bars_cache.bin'), 'wb') as fh:
        fh.write(bytes(bins))
    store_path = tmp_path / 'corporate_actions.json'
    with open(os.path.join(ELEC_FIX, 'elec_ar.html'), encoding='utf-8') as fh:
        raw_ar = fh.read()
    with open(os.path.join(ELEC_FIX, 'elec_en.html'), encoding='utf-8') as fh:
        raw_en = fh.read()
    o1 = ca.parse_disclosure_html(raw_ar, ELEC_AR, tickers={'ELEC'}, price_lookup=lambda t, ex: 1.56)
    o2 = ca.parse_disclosure_html(raw_en, ELEC_EN, tickers={'ELEC'}, price_lookup=lambda t, ex: 1.56)
    store = {'schema': 1, 'actions': [], 'seen': []}
    ca.merge_observations(store, [o1, o2])
    ca.save_store(str(store_path), store)
    res = apply_ca.apply_actions(str(store_path), str(prices), str(cache_dir), as_of='2026-12-30')
    assert res['applied'] == ['ELEC|rights|2026-12-30']
    assert res['prices_rows'] == 2 and res['cache_bars'] == 2
    lines = prices.read_text(encoding='utf-8').splitlines()
    el28 = [l for l in lines if l.startswith('2026-12-28,ELEC,')][0].split(',')
    el29 = [l for l in lines if l.startswith('2026-12-29,ELEC,')][0].split(',')
    el30 = [l for l in lines if l.startswith('2026-12-30,ELEC,')][0].split(',')
    assert float(el28[5]) == pytest.approx(1.58 * 0.568322, abs=1e-4)
    assert float(el29[5]) == pytest.approx(1.56 * 0.568322, abs=1e-4)
    assert float(el30[5]) == 1.04
    buf = (cache_dir / 'bars_cache.bin').read_bytes()
    assert struct.unpack_from('<5d', buf, 0)[3] == pytest.approx(1.58 * 0.568322, abs=1e-4)
    assert struct.unpack_from('<5d', buf, 80)[3] == 1.04


def test_merge_prices_guard_documented_vs_unexplained(tmp_path, monkeypatch):
    prices = tmp_path / 'prices.csv'
    prices.write_text(
        'date,ticker,open,high,low,close,volume\n'
        '2026-12-18,ADRI,10,10,10,10,100\n'
        '2026-12-18,ADIB,10,10,10,10,100\n', encoding='utf-8')
    snap = tmp_path / 'snap.csv'
    snap.write_text(
        'date,ticker,open,high,low,close,volume,status\n'
        '2026-12-21,ADRI,7.9,8,7.8,7.8,100,ok\n'
        '2026-12-21,ADIB,7.5,7.6,7.4,7.5,100,ok\n', encoding='utf-8')
    store_path = tmp_path / 'corporate_actions.json'
    o1 = obs('adri_source1.html', 'fixture://a')
    o2 = obs('adri_source2.html', 'fixture://b')
    store = {'schema': 1, 'actions': [], 'seen': []}
    ca.merge_observations(store, [o1, o2])
    ca.save_store(str(store_path), store)
    monkeypatch.setattr(merge_prices, 'HERE', str(tmp_path))
    monkeypatch.setattr(merge_prices, 'FLAG_FILE', str(tmp_path / 'live' / 'close_no_auction.csv'))
    monkeypatch.setattr(merge_prices, 'CA_FILE', str(store_path))
    assert merge_prices.main([str(snap), str(prices)]) == 0
    text = prices.read_text(encoding='utf-8')
    assert '2026-12-21,ADRI,' in text
    assert '2026-12-21,ADIB,' not in text
    skipped = (tmp_path / 'live' / 'skipped_2026-12-21.txt').read_text(encoding='utf-8')
    assert 'ADIB' in skipped and 'ADRI' not in skipped


def test_aihc_pending_recorded_and_never_applied(tmp_path):
    store_path = os.path.join(HERE, 'corporate_actions.json')
    store = ca.load_store(store_path)
    matches = [a for a in store['actions'] if a.get('ticker') == 'AIHC']
    assert len(matches) == 1
    a = matches[0]
    assert a['status'] == 'pending'
    assert a['egm_date'] == '2026-12-19' and a['disclosure_date'] == '2026-12-20'
    assert a['factor'] is None and a['factor_status'] == 'not_calculated'
    assert a['reason'] == 'مواعيد الاكتتاب والإدراج غير معلنة'
    assert a['rights_tradable_separately'] is True and a['cash_rights'] is True
    assert a['listing_date'] is None and a['applied_at'] is None
    assert '299655' in a['source_url']
    assert any('299655' in s.get('url', '') for s in a.get('sources', []))
    assert not ca.validate_observation(a)
    assert ca.requires_confirmed_listing_date(a) is True
    assert all(x.get('ticker') != 'AIHC' for x in ca.load_confirmed_actions(store_path))

    tmp_store = tmp_path / 'corporate_actions.json'
    tmp_store.write_text(json.dumps(store, ensure_ascii=False), encoding='utf-8')
    prices = tmp_path / 'prices.csv'
    prices.write_text(
        'date,ticker,open,high,low,close,volume\n'
        '2026-12-18,AIHC,2,2,2,2,100\n'
        '2026-12-21,AIHC,0.5,0.52,0.49,0.5,100\n'
        '2026-12-22,AIHC,0.5,0.53,0.5,0.52,100\n', encoding='utf-8')
    cache_dir = tmp_path / 'cache'
    os.makedirs(cache_dir, exist_ok=True)
    bins = bytearray()
    for vals in ([2, 2, 2, 2, 100], [0.5, 0.52, 0.49, 0.5, 100], [0.5, 0.53, 0.5, 0.52, 100]):
        bins += struct.pack('<5d', *vals)
    with open(os.path.join(cache_dir, 'bars_cache.json'), 'w', encoding='utf-8') as fh:
        json.dump({'meta': {'lastBar': '2026-12-22'}, 'tickers': [
            {'t': 'AIHC', 'n': '', 'dates': ['2026-12-18', '2026-12-21', '2026-12-22'], 'flags': []}]}, fh)
    with open(os.path.join(cache_dir, 'bars_cache.bin'), 'wb') as fh:
        fh.write(bytes(bins))
    before_prices = prices.read_text(encoding='utf-8')
    before_bin = (cache_dir / 'bars_cache.bin').read_bytes()
    before_store = tmp_store.read_text(encoding='utf-8')
    res = apply_ca.apply_actions(str(tmp_store), str(prices), str(cache_dir), as_of='2026-12-31')
    assert res['applied'] == []
    assert prices.read_text(encoding='utf-8') == before_prices
    assert (cache_dir / 'bars_cache.bin').read_bytes() == before_bin
    assert tmp_store.read_text(encoding='utf-8') == before_store


def _write_aihc_guard_files(tmp_path):
    prices = tmp_path / 'prices.csv'
    prices.write_text(
        'date,ticker,open,high,low,close,volume\n'
        '2026-12-18,AIHC,2,2,2,2,100\n'
        '2026-12-21,AIHC,0.5,0.52,0.49,0.5,100\n'
        '2026-12-22,AIHC,0.5,0.53,0.5,0.52,100\n', encoding='utf-8')
    cache_dir = tmp_path / 'cache'
    os.makedirs(cache_dir, exist_ok=True)
    bins = bytearray()
    for vals in ([2, 2, 2, 2, 100], [0.5, 0.52, 0.49, 0.5, 100], [0.5, 0.53, 0.5, 0.52, 100]):
        bins += struct.pack('<5d', *vals)
    with open(os.path.join(cache_dir, 'bars_cache.json'), 'w', encoding='utf-8') as fh:
        json.dump({'meta': {'lastBar': '2026-12-22'}, 'tickers': [
            {'t': 'AIHC', 'n': '', 'dates': ['2026-12-18', '2026-12-21', '2026-12-22'], 'flags': []}]}, fh)
    with open(os.path.join(cache_dir, 'bars_cache.bin'), 'wb') as fh:
        fh.write(bytes(bins))
    return prices, cache_dir


def _write_aihc_rights_store(store_path, listing_date=None):
    action = {
        'id': 'AIHC|rights|2026-12-21',
        'ticker': 'AIHC', 'type': 'rights', 'ex_date': '2026-12-21',
        'egm_date': '2026-12-19', 'disclosure_date': '2026-12-20',
        'payment_date': None, 'factor': 0.5, 'cash_per_share': None,
        'status': 'confirmed', 'rights_tradable_separately': True, 'cash_rights': True,
        'listing_date': listing_date, 'listing_date_confirmed': bool(listing_date),
        'sources': [{'url': 'fixture://a'}, {'url': 'fixture://b'}],
        'disclosure_ids': [], 'raw_terms': '',
        'created_at': None, 'updated_at': None, 'confirmed_at': None,
        'applied_at': None, 'applied_session': None, 'applied_fingerprint': None,
    }
    ca.save_store(str(store_path), {'schema': 1, 'actions': [action], 'seen': []})


def test_separate_tradable_cash_rights_require_confirmed_listing_date(tmp_path):
    prices, cache_dir = _write_aihc_guard_files(tmp_path)
    store_path = tmp_path / 'corporate_actions.json'
    _write_aihc_rights_store(store_path, listing_date=None)
    assert all(a.get('ticker') != 'AIHC' for a in ca.load_confirmed_actions(str(store_path)))
    before_prices = prices.read_text(encoding='utf-8')
    before_bin = (cache_dir / 'bars_cache.bin').read_bytes()
    res = apply_ca.apply_actions(str(store_path), str(prices), str(cache_dir), as_of='2026-12-23')
    assert res['applied'] == []
    assert prices.read_text(encoding='utf-8') == before_prices
    assert (cache_dir / 'bars_cache.bin').read_bytes() == before_bin

    _write_aihc_rights_store(store_path, listing_date='2026-12-23')
    assert any(a.get('ticker') == 'AIHC' for a in ca.load_confirmed_actions(str(store_path)))
    # Confirmed listing date is still in the future for the 12-21 session: no price adjustment yet.
    res = apply_ca.apply_actions(str(store_path), str(prices), str(cache_dir), as_of='2026-12-21')
    assert res['applied'] == []
    assert prices.read_text(encoding='utf-8') == before_prices
    # On the confirmed listing date the action applies retroactively before ex-date only.
    res = apply_ca.apply_actions(str(store_path), str(prices), str(cache_dir), as_of='2026-12-23')
    assert res['applied'] == ['AIHC|rights|2026-12-21']
    assert res['prices_rows'] == 1 and res['cache_bars'] == 1
    lines = prices.read_text(encoding='utf-8').splitlines()
    pre = [l for l in lines if l.startswith('2026-12-18,AIHC,')][0].split(',')
    ex = [l for l in lines if l.startswith('2026-12-21,AIHC,')][0].split(',')
    assert float(pre[5]) == pytest.approx(2 * 0.5, abs=1e-6)
    assert float(ex[5]) == 0.5
    buf = (cache_dir / 'bars_cache.bin').read_bytes()
    assert struct.unpack_from('<5d', buf, 0)[3] == pytest.approx(1.0, abs=1e-6)
    assert struct.unpack_from('<5d', buf, 40)[3] == 0.5
