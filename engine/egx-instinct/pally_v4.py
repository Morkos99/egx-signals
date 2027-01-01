#!/usr/bin/env python3
"""Pally v4 monthly strategy on the EGX engine data.

Rules live in pally_v4_config.json. This script is standalone: it does not change
the 48 published backtest paths or path 49. It writes:
  report/pally_v4.json, report/pally_v4.md
  report/trades_50.json, curves_50.json, yearly_50.json, live_50.json
  report/pally_v4_paper.json (G50 paper group, starting at paper_start)
"""
import bisect
import csv
import gzip
import json
import math
import os
import time
from collections import defaultdict
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(ROOT, 'engine', 'egx-instinct')
R = os.path.join(E, 'report')
DOCS = os.path.join(ROOT, 'docs')
CFG_PATH = os.path.join(E, 'pally_v4_config.json')
CFG = json.load(open(CFG_PATH, encoding='utf-8'))
START = CFG['dates']['start']
END = CFG['dates'].get('end') or 'latest'
# Paper start is read from docs/portfolio.json (written by paper_portfolio.mjs); never hardcoded.
_portfolio_path = os.path.join(DOCS, 'portfolio.json')
PAPER_START = None
if os.path.exists(_portfolio_path):
    try:
        PAPER_START = json.load(open(_portfolio_path, encoding='utf-8')).get('start')
    except Exception:
        PAPER_START = None
if not PAPER_START:
    raise SystemExit('portfolio.json: start date is missing')
START_SIGNAL = CFG['dates']['start_signal_month']
CAPITAL = 100000.0


def load_universe(path):
    with open(path, encoding='utf-8') as f:
        return [x.strip() for x in f.read().split() if x.strip()]


WATCH = load_universe(os.path.join(E, CFG['universe']['watchlist_file']))
EGX100 = load_universe(os.path.join(E, CFG['universe']['egx100_file']))

# ---------------------------------------------------------------- prices
rows = []
p = os.path.join(E, 'prices-eaa362b7.csv')
if not os.path.exists(p):
    p = p + '.gz'
opener = gzip.open if p.endswith('.gz') else open
with opener(p, 'rt', encoding='utf-8-sig', newline='') as fh:
    for r in csv.DictReader(fh):
        try:
            c = float(r['close'])
            v = float(r['volume'])
            if c > 0:
                rows.append((r['date'], r['ticker'], r['open'], r['high'], r['low'], c, v))
        except (ValueError, KeyError):
            continue

if END == 'latest':
    END = max(r[0] for r in rows)

ADJ_LIMIT = 0.30


def make_series(rows_in):
    raw_in = defaultdict(list)
    for d, t, o, h, l, c, v in rows_in:
        raw_in[t].append((d, float(o), float(h), float(l), c, v))
    for t in raw_in:
        raw_in[t].sort()
    S_out = {}
    corp = 0
    for t, arr in raw_in.items():
        dates = [x[0] for x in arr]
        raw_c = [x[4] for x in arr]
        c = list(raw_c)
        volumes = [x[5] for x in arr]
        for i in range(1, len(c)):
            if c[i - 1] > 0 and abs(c[i] / c[i - 1] - 1) > ADJ_LIMIT:
                fac = c[i] / c[i - 1]
                for j in range(i):
                    c[j] *= fac
                corp += 1
        pref = [0.0]
        for x in c:
            pref.append(pref[-1] + x)
        S_out[t] = {'dates': dates, 'idx': {d: i for i, d in enumerate(dates)},
                    'c': c, 'pref': pref, 'v': volumes, 'raw_c': raw_c}
    return S_out, corp


S, corp_events = make_series(rows)
raw = defaultdict(list)
for d, t, o, h, l, c, v in rows:
    raw[t].append((d, c)) 

cal = sorted({r[0] for r in rows if r[0] >= '2012-01-01'})
cal_pos = {d: i for i, d in enumerate(cal)}
month_dates = defaultdict(list)
for d in cal:
    month_dates[d[:7]].append(d)
months = sorted(month_dates)

# EGX100 daily level: bench file has pre-2017 for the 200-day average; docs has the latest sessions.
idx_map = {}
bench_p = os.path.join(E, 'packtest', 'pk', 'src', 'backup', 'bench', 'egx100_daily.csv')
with open(bench_p, encoding='utf-8') as f:
    for line in f:
        q = line.strip().split(',')
        if len(q) == 2 and q[0]:
            try:
                idx_map[q[0]] = float(q[1])
            except ValueError:
                pass
docs100 = os.path.join(DOCS, 'egx100.json')
if os.path.exists(docs100):
    for d, v in json.load(open(docs100, encoding='utf-8')):
        idx_map[str(d)] = float(v)
idx_dates = sorted(idx_map)
idx_vals = [idx_map[d] for d in idx_dates]
idx_sma = {}
s200 = 0.0
for i, v in enumerate(idx_vals):
    s200 += v
    if i >= 200:
        s200 -= idx_vals[i - 200]
    if i >= 199:
        idx_sma[idx_dates[i]] = s200 / 200


def idx_at(d):
    p = bisect.bisect_right(idx_dates, d) - 1
    if p < 0:
        return None, None, None
    dd = idx_dates[p]
    return dd, idx_vals[p], idx_sma.get(dd)


def sma(st, i, k):
    if i + 1 < k:
        return None
    return (st['pref'][i + 1] - st['pref'][i + 1 - k]) / k


# ---------------------------------------------------------------- signals
def build_signals(universe, liq_filter, SER=None):
    SER = SER or S
    u = [t for t in universe if t in SER]
    out = {}
    stats = {'months': 0, 'avg_eligible': 0, 'avg_selected': 0, 'regime_open_months': 0}
    counts_elig = []
    counts_sel = []
    rr = CFG['rules']
    uv = CFG['universe']
    for mi, m in enumerate(months):
        if m < START_SIGNAL:
            continue
        sig_date = month_dates[m][-1]
        if sig_date > END:
            break
        if mi + 1 >= len(months):
            break
        nm = months[mi + 1]
        exec_date = month_dates[nm][0]
        if exec_date > END:
            continue
        sig_ci = cal_pos[sig_date]
        last10 = cal[max(0, sig_ci - 9):sig_ci + 1]
        cands = []
        for t in u:
            st = SER[t]
            ii = st['idx'].get(sig_date)
            if ii is None or st['v'][ii] <= 0:
                continue
            c = st['c']
            if ii < max(rr['momentum_lookback_sessions'], rr['trend_slow_sma'] - 1,
                         rr['volatility_window_sessions']):
                continue
            traded10 = 0
            for d in last10:
                j = st['idx'].get(d)
                if j is not None and st['v'][j] > 0:
                    traded10 += 1
            if traded10 < uv['traded_min_sessions_last10']:
                continue
            s50 = sma(st, ii, rr['trend_fast_sma'])
            s200 = sma(st, ii, rr['trend_slow_sma'])
            if s50 is None or s200 is None or not (s50 > s200):
                continue
            base_i = ii - rr['momentum_lookback_sessions']
            skip_i = ii - rr['momentum_skip_sessions']
            if base_i < 0 or skip_i < 0 or c[base_i] <= 0:
                continue
            mom = c[skip_i] / c[base_i] - 1
            w = rr['volatility_window_sessions']
            if ii - w < 0:
                continue
            rets = []
            for j in range(ii - w + 1, ii + 1):
                prev = c[j - 1]
                if prev > 0:
                    rets.append(c[j] / prev - 1)
            if len(rets) < 2:
                continue
            mean = sum(rets) / len(rets)
            ddof = rr.get('volatility_ddof', 1)
            var = sum((x - mean) ** 2 for x in rets) / max(1, len(rets) - ddof)
            vol = math.sqrt(var) * math.sqrt(rr['volatility_annualization_sessions'])
            if not (vol > 0):
                continue
            if liq_filter:
                win = uv['liquidity_window_sessions']
                if ii + 1 < win or ii + 1 < uv['min_history_sessions']:
                    continue
                adv = sum(st['raw_c'][j] * st['v'][j] for j in range(ii - win + 1, ii + 1)) / win
                if adv < uv['liquidity_min_avg_traded_value_egp']:
                    continue
            cands.append((mom, t, vol))
        cands.sort(key=lambda x: (-x[0], x[1]))
        sel = cands[:rr['top_n']]
        idate, ival, isma = idx_at(sig_date)
        regime_ok = bool(idate is not None and isma is not None and ival > isma)
        if not regime_ok or not sel:
            weights = {}
        else:
            inv = {t: 1.0 / v for _, t, v in sel}
            tot = sum(inv.values())
            cap = rr['weight_cap']
            weights = {t: min(cap, inv[t] / tot) for t in inv}
        out[exec_date] = {'signal_date': sig_date, 'weights': weights,
                          'selected': [t for _, t, _ in sel], 'regime': regime_ok,
                          'eligible': len(cands)}
        counts_elig.append(len(cands))
        counts_sel.append(len(sel))
        stats['months'] += 1
        if regime_ok:
            stats['regime_open_months'] += 1
    if counts_elig:
        stats['avg_eligible'] = round(sum(counts_elig) / len(counts_elig), 1)
        stats['avg_selected'] = round(sum(counts_sel) / len(counts_sel), 1)
    return out, stats


def tick(px):
    if px >= 2:
        return round(px / 0.01) * 0.01
    return round(px / 0.001) * 0.001


def price_on(st, d):
    p = bisect.bisect_right(st['dates'], d) - 1
    if p < 0:
        return None
    return st['c'][p]


def simulate(signals, universe, mode, start_date, end_date, track_episodes=True, SER=None):
    """Monthly portfolio simulation.
    mode='ours': 0.18% + 2 EGP, 0.5% slippage, tick grid, whole shares.
    mode='pally': 0.605% per side, fractional shares, no flat fee or tick.
    """
    SER = SER or S
    rr = CFG['rules']
    costs = CFG['costs']
    fee_pct = costs['commission_pct'] if mode == 'ours' else 0.00605
    flat = costs['commission_flat_egp'] if mode == 'ours' else 0.0
    slip = costs['slippage_pct'] if mode == 'ours' else 0.0
    whole = mode == 'ours' and costs.get('whole_shares', True)
    dates = [d for d in cal if start_date <= d <= end_date]
    cash = CAPITAL
    shares = {}
    active_ep = {}
    episodes = []
    daily = []
    total_traded = 0.0
    total_orders = 0

    def close_episode(t, d, px, forced=False):
        ep = active_ep.pop(t, None)
        if not ep:
            return
        if whole:
            mark_px = px
            notional = ep['shares'] * mark_px
            fee = notional * fee_pct + flat if not forced else 0.0
            ep['sold_proceeds'] += notional - fee
            proceeds = notional - fee
        else:
            proceeds = ep['shares'] * px
            ep['sold_proceeds'] += proceeds
        ep['exitDate'] = d
        ep['exitPx'] = px
        ep['open'] = 1 if forced else 0
        ep['proceeds'] = ep['sold_proceeds']
        ep['pnl'] = ep['sold_proceeds'] - ep['buy_cost']
        ep['pct'] = (ep['pnl'] / ep['buy_cost'] * 100) if ep['buy_cost'] > 0 else 0.0
        if ep.get('entryDate'):
            ep['sessions'] = cal_pos.get(d, 0) - cal_pos.get(ep['entryDate'], 0)
        if track_episodes:
            episodes.append(ep)

    for d in dates:
        traded_today = 0.0
        orders_today = 0
        if d in signals and d >= start_date:
            weights = signals[d]['weights']
            # mark current portfolio at this close
            cur_val = {}
            eq = cash
            for t, q in shares.items():
                px = price_on(SER[t], d)
                if px is None:
                    px = 0.0
                v = q * px
                cur_val[t] = v
                eq += v
            if mode == 'pally':
                old_val = {t: cur_val.get(t, 0.0) for t in set(cur_val) | set(weights)}
                # iterate cost once
                tv = {t: eq * w for t, w in weights.items()}
                turnover = sum(abs(tv.get(t, 0.0) - cur_val.get(t, 0.0))
                               for t in set(tv) | set(cur_val))
                cost = turnover * fee_pct
                neweq = eq - cost
                tv = {t: neweq * w for t, w in weights.items()}
                turnover = sum(abs(tv.get(t, 0.0) - cur_val.get(t, 0.0))
                               for t in set(tv) | set(cur_val))
                # episodes: close names that left, open names that entered
                for t in list(shares):
                    if t not in weights:
                        close_episode(t, d, price_on(SER[t], d) or 0.0)
                for t, w in weights.items():
                    px = price_on(SER[t], d)
                    if w > 0 and px and t not in active_ep:
                        notional = neweq * w
                        active_ep[t] = {'ticker': t, 'entryDate': d,
                                        'entryPx': round(px, 4), 'buy_cost': notional,
                                        'sold_proceeds': 0.0, 'shares': notional / px,
                                        'sold_any': False}
                new_shares = {}
                for t, v in tv.items():
                    px = price_on(SER[t], d)
                    if px and v > 0:
                        new_shares[t] = v / px
                shares = new_shares
                cash = neweq - sum(tv.values())
                traded_today += turnover
                orders_today += sum(1 for t in set(tv) | set(cur_val)
                                    if abs(tv.get(t, 0.0) - cur_val.get(t, 0.0)) > 1e-6)
            else:
                # target shares from equity before fees; buys are scaled to available cash
                target_val = {t: eq * w for t, w in weights.items()}
                target_qty = {}
                for t, v in target_val.items():
                    px = price_on(SER[t], d)
                    if px and px > 0 and v > 0:
                        target_qty[t] = int(math.floor(v / px))
                # sells first
                for t in list(shares):
                    curq = shares[t]
                    px = price_on(SER[t], d)
                    if px is None or px <= 0:
                        continue
                    tq = target_qty.get(t, 0)
                    if curq > tq:
                        qsell = curq - tq
                        sell_px = tick(px * (1 - slip))
                        notional = qsell * sell_px
                        fee = notional * fee_pct + flat
                        cash += notional - fee
                        traded_today += notional
                        orders_today += 1
                        ep = active_ep.get(t)
                        if ep:
                            ep['sold_proceeds'] += notional - fee
                            ep['exitPx'] = sell_px
                            ep['shares'] -= qsell
                            ep['sold_any'] = True
                        if qsell == curq:
                            shares.pop(t, None)
                            if ep:
                                close_episode(t, d, sell_px)
                        else:
                            shares[t] = curq - qsell
                # buys
                buys = []
                for t, tq in target_qty.items():
                    curq = shares.get(t, 0)
                    if tq > curq:
                        px = price_on(SER[t], d)
                        if px and px > 0:
                            buy_px = tick(px * (1 + slip))
                            buys.append((t, tq - curq, buy_px))
                if buys:
                    tot_notional = sum(q * px for _, q, px in buys)
                    nbuy = len(buys)
                    tot_all = tot_notional * (1 + fee_pct) + flat * nbuy
                    scale = 1.0
                    if tot_all > cash and tot_notional > 0:
                        scale = max(0.0, (cash - flat * nbuy) / (tot_notional * (1 + fee_pct)))
                    for t, q, buy_px in buys:
                        q2 = int(math.floor(q * scale))
                        if q2 <= 0:
                            continue
                        notional = q2 * buy_px
                        fee = notional * fee_pct + flat
                        if notional + fee > cash + 1e-6:
                            q2 = int(math.floor((cash - flat) / (buy_px * (1 + fee_pct))))
                            if q2 <= 0:
                                continue
                            notional = q2 * buy_px
                            fee = notional * fee_pct + flat
                        cash -= notional + fee
                        traded_today += notional
                        orders_today += 1
                        if t not in active_ep:
                            active_ep[t] = {'ticker': t, 'entryDate': d,
                                            'entryPx': round(buy_px, 4),
                                            'buy_cost': 0.0, 'sold_proceeds': 0.0,
                                            'shares': 0.0, 'sold_any': False}
                        ep = active_ep[t]
                        ep['buy_cost'] += notional + fee
                        ep['shares'] += q2
                        shares[t] = shares.get(t, 0) + q2
        total_traded += traded_today
        total_orders += orders_today
        inv = 0.0
        nstocks = 0
        for t, q in shares.items():
            px = price_on(SER[t], d)
            if px is not None:
                inv += q * px
                if q > 0:
                    nstocks += 1
        eq_d = cash + inv
        daily.append({'date': d, 'eq': eq_d, 'inv': inv, 'cash': cash,
                      'n': nstocks, 'traded': traded_today, 'orders': orders_today})
    # mark open episodes at final close (net of exit cost like the engine's open trades)
    last_d = dates[-1]
    for t in list(active_ep):
        px = price_on(SER[t], last_d) or 0.0
        if mode == 'ours':
            mark_px = tick(px * (1 - slip))
            notional = active_ep[t]['shares'] * mark_px
            fee = notional * fee_pct + flat
            active_ep[t]['exitPx'] = mark_px
            active_ep[t]['sold_proceeds'] += notional - fee
            active_ep[t]['exitDate'] = last_d
            active_ep[t]['open'] = 1
            active_ep[t]['proceeds'] = active_ep[t]['sold_proceeds']
            active_ep[t]['pnl'] = active_ep[t]['sold_proceeds'] - active_ep[t]['buy_cost']
            active_ep[t]['pct'] = (active_ep[t]['pnl'] / active_ep[t]['buy_cost'] * 100) if active_ep[t]['buy_cost'] > 0 else 0.0
            active_ep[t]['sessions'] = cal_pos.get(last_d, 0) - cal_pos.get(active_ep[t]['entryDate'], 0)
            if track_episodes:
                episodes.append(active_ep[t])
        else:
            close_episode(t, last_d, px, forced=True)
    open_final = {t: {'ticker': t, 'shares': ep['shares'], 'entryDate': ep['entryDate'],
                      'entryPx': ep['entryPx'], 'buy_cost': ep['buy_cost'],
                      'lastPx': round(price_on(SER[t], last_d) or 0.0, 4)}
                  for t, ep in active_ep.items()}
    return {'daily': daily, 'episodes': episodes, 'traded': total_traded,
            'orders': total_orders, 'open_final': open_final,
            'last_cash': cash, 'last_shares': shares}


def metrics(sim, start_date, end_date, base_equity=CAPITAL, episodes=None, traded=None):
    daily = [x for x in sim['daily'] if start_date <= x['date'] <= end_date]
    if not daily:
        return None
    episodes = sim['episodes'] if episodes is None else episodes
    eqs = [x['eq'] for x in daily]
    last = eqs[-1]
    cum = (last / base_equity - 1) * 100
    d0 = date.fromisoformat(daily[0]['date'])
    d1 = date.fromisoformat(daily[-1]['date'])
    days = max(1, (d1 - d0).days)
    cagr = ((last / base_equity) ** (365.25 / days) - 1) * 100 if last > 0 else -100
    peak = base_equity
    dd = 0.0
    for x in eqs:
        if x > peak:
            peak = x
        dd = max(dd, (peak - x) / peak)
    # daily returns (include the move from base_equity to first daily close)
    rs = []
    prev = base_equity
    for x in eqs:
        if prev > 0:
            rs.append(x / prev - 1)
        prev = x
    mean = sum(rs) / len(rs) if rs else 0.0
    if len(rs) > 1:
        var = sum((r - mean) ** 2 for r in rs) / (len(rs) - 1)
        sd = math.sqrt(var)
    else:
        sd = 0.0
    sharpe = mean / sd * math.sqrt(252) if sd > 0 else 0.0
    exp = sum((x['inv'] / x['eq'] * 100) for x in daily if x['eq'] > 0) / len(daily)
    avg_n = sum(x['n'] for x in daily) / len(daily)
    avg_eq = sum(eqs) / len(eqs)
    traded_sum = sum(x['traded'] for x in daily) if traded is None else traded
    years = days / 365.25
    turnover = (traded_sum / avg_eq / years) if avg_eq > 0 and years > 0 else 0.0
    eps = [e for e in episodes if start_date <= e.get('exitDate', '') <= end_date]
    wins = sum(1 for e in eps if e.get('pct', 0) > 0)
    pcts = [e.get('pct', 0.0) for e in eps]
    session_vals = [e.get('sessions', 0) for e in eps]
    if session_vals:
        sv = sorted(session_vals)
        med = sv[len(sv) // 2] if len(sv) % 2 else (sv[len(sv) // 2 - 1] + sv[len(sv) // 2]) / 2
        med = round(med, 1)
    else:
        med = 0
    return {
        'start': daily[0]['date'], 'end': daily[-1]['date'], 'days': days,
        'cum': round(cum, 2), 'cagr': round(cagr, 2), 'dd': round(dd * 100, 2),
        'sharpe': round(sharpe, 2), 'trades': len(eps),
        'winRate': round((wins / len(eps) * 100) if eps else 0.0, 1),
        'meanPct': round(sum(pcts) / len(pcts), 2) if pcts else 0.0,
        'bestPct': round(max(pcts), 2) if pcts else 0.0,
        'worstPct': round(min(pcts), 2) if pcts else 0.0,
        'avgStocks': round(avg_n, 2), 'exposure': round(exp, 2),
        'turnover': round(turnover, 2), 'orders': sum(x['orders'] for x in daily),
        'lastEquity': round(last, 0), 'geo': round(cagr, 2),
        'medianSessions': med, 'avgEquity': round(avg_eq, 0),
    }


def yearly_stats(sim, start_year=2017, end_year=2026):
    out = []
    daily = sim['daily']
    eq_by_year = defaultdict(list)
    for x in daily:
        eq_by_year[int(x['date'][:4])].append(x)
    base = CAPITAL
    for y in range(start_year, end_year + 1):
        xs = eq_by_year.get(y)
        if not xs:
            continue
        opening = base
        closing = xs[-1]['eq']
        ret = (closing / opening - 1) * 100 if opening > 0 else 0.0
        peak = opening
        dd = 0.0
        for x in xs:
            if x['eq'] > peak:
                peak = x['eq']
            dd = max(dd, (peak - x['eq']) / peak)
        eps = [e for e in sim['episodes'] if e.get('exitDate', '')[:4] == str(y)]
        wins = sum(1 for e in eps if e.get('pct', 0) > 0)
        pcts = [e.get('pct', 0.0) for e in eps]
        out.append({
            'y': y, 'ret': round(ret, 2), 'eq': round(closing, 0), 'open': round(opening, 0),
            'n': len(eps), 'win': round((wins / len(eps) * 100) if eps else 0.0, 1),
            'dd': round(dd * 100, 2),
            'best': round(max(pcts), 2) if pcts else 0.0,
            'worst': round(min(pcts), 2) if pcts else 0.0,
        })
        base = closing
    return out


# ---------------------------------------------------------------- benchmark metrics
def benchmark_stats():
    pts = [[d, idx_map[d]] for d in idx_dates if START <= d <= '2026-12-16']
    base = pts[0][1]
    last = pts[-1][1]
    eq = [CAPITAL * v / base for _, v in pts]
    rs = []
    prev = eq[0]
    for x in eq[1:]:
        rs.append(x / prev - 1)
        prev = x
    mean = sum(rs) / len(rs) if rs else 0
    sd = math.sqrt(sum((r - mean) ** 2 for r in rs) / (len(rs) - 1)) if len(rs) > 1 else 0
    peak = base
    dd = 0.0
    for v in [x[1] for x in pts]:
        if v > peak:
            peak = v
        dd = max(dd, (peak - v) / peak)
    d0 = date.fromisoformat(pts[0][0])
    d1 = date.fromisoformat(pts[-1][0])
    days = max(1, (d1 - d0).days)
    cagr = ((last / base) ** (365.25 / days) - 1) * 100
    yearly = {}
    for y in range(2017, 2027):
        ys = [v for d, v in idx_map.items() if d[:4] == str(y)]
        if not ys:
            continue
        # base = previous year's last close (same basis as the official yearly file)
        prevs = [(d, v) for d, v in idx_map.items() if d[:4] == str(y - 1)]
        if y == 2017 and prevs:
            opening = max(prevs)[1]
        elif y == 2017:
            opening = base
        else:
            opening = max([(d, v) for d, v in idx_map.items() if d[:4] == str(y - 1)])[1]
        # use last available date in year
        last_d = max(d for d in idx_map if d[:4] == str(y))
        yearly[str(y)] = round((idx_map[last_d] / opening - 1) * 100, 2)
    return {
        'start': pts[0][0], 'end': pts[-1][0], 'startLevel': base, 'endLevel': last,
        'cum': round((last / base - 1) * 100, 2), 'cagr': round(cagr, 2),
        'dd': round(dd * 100, 2), 'sharpe': round(mean / sd * math.sqrt(252), 2) if sd > 0 else 0,
        'yearly': yearly,
        'note': 'EGX100 daily closes from docs/egx100.json (ends 2026-12-16); yearly returns use prior-year last close like the official yearly table.'
    }


def existing_comparisons():
    out = {}
    try:
        data = json.load(open(os.path.join(DOCS, 'data.json'), encoding='utf-8'))
        yearly = {x['n']: {str(y['y']): y['ret'] for y in x.get('years', [])}
                  for x in json.load(open(os.path.join(DOCS, 'yearly.json'), encoding='utf-8'))}
        for name in ('G01', 'G49'):
            g = next((x for x in data.get('g', []) if x['n'] == name), None)
            if not g:
                continue
            per = g.get('p', {})
            q = per.get('2017-2026') or (list(per.values())[-1] if per else {})
            out[name] = {
                'cum': q.get('cum'), 'dd': q.get('dd'), 'cagr': q.get('geo'),
                'trades': q.get('trades'), 'winRate': q.get('winRate'),
                'exposure': q.get('exposure'), 'yearly': yearly.get(name, {})
            }
    except Exception as e:  # noqa: BLE001
        out['error'] = str(e)
    return out


# ---------------------------------------------------------------- long-history data (item 78)
lh_cfg = CFG.get('long_history')
extra_rows = []
S_ext = S
corp_ext = corp_events
if lh_cfg:
    extra_p = os.path.join(E, lh_cfg['file'])
    if os.path.exists(extra_p):
        op_ex = gzip.open if extra_p.endswith('.gz') else open
        with op_ex(extra_p, 'rt', encoding='utf-8-sig', newline='') as fh:
            for r in csv.DictReader(fh):
                try:
                    c = float(r['close'])
                    v = float(r['volume'])
                    if c > 0:
                        extra_rows.append((r['date'], r['ticker'], r['open'], r['high'], r['low'], c, v))
                except (ValueError, KeyError):
                    continue
        S_ext, corp_ext = make_series(rows + extra_rows)

# ---------------------------------------------------------------- run
t0 = time.time()
signals_cache = {}
scenario_results = {}
g51_signals = None
g51_sim = None
for name, sc in CFG['scenarios'].items():
    uni = WATCH if sc['universe'] == 'watchlist_275' else EGX100
    use_lh = bool(sc.get('long_history'))
    ser = S_ext if use_lh else S
    key = (sc['universe'], bool(sc['liquidity_filter']), use_lh)
    if key not in signals_cache:
        signals_cache[key] = build_signals(uni, bool(sc['liquidity_filter']), ser)
    signals, sig_stats = signals_cache[key]
    sim = simulate(signals, uni, 'ours' if sc['cost_model'] == 'ours' else 'pally',
                   START, END, track_episodes=True, SER=ser)
    full = metrics(sim, START, END, CAPITAL, sim['episodes'])
    y2026 = metrics(sim, '2026-01-01', END, CAPITAL, sim['episodes'])
    # 2026 base should be 2025 last equity
    eq2025 = [x['eq'] for x in sim['daily'] if x['date'] < '2026-01-01']
    if eq2025:
        y2026 = metrics(sim, '2026-01-01', END, eq2025[-1], sim['episodes'])
    yearly = yearly_stats(sim)
    scenario_results[name] = {
        'label': sc['label'], 'universe': sc['universe'],
        'liquidity_filter': bool(sc['liquidity_filter']), 'cost_model': sc['cost_model'],
        'signals': sig_stats, 'full': full, 'y2026': y2026, 'yearly': yearly,
        'yearly_map': {str(x['y']): x['ret'] for x in yearly},
        'orders': sim['orders'],
    }
    if name == 'G50':
        g50_signals, g50_sig_stats = signals, sig_stats
        g50_sim = sim
    if name == 'G51':
        g51_signals, g51_sig_stats = signals, sig_stats
        g51_sim = sim

bench = benchmark_stats()
refs = existing_comparisons()

# ---------------------------------------------------------------- long history check (item 78)
longhist = None
if lh_cfg and os.path.exists(os.path.join(E, lh_cfg['file'])):
        sig_ext, stats_ext = build_signals(WATCH, True, S_ext)
        sim_ext = simulate(sig_ext, WATCH, 'ours', START, END, True, S_ext)
        full_ext = metrics(sim_ext, START, END, CAPITAL, sim_ext['episodes'])
        y2026_ext = metrics(sim_ext, '2026-01-01', END, CAPITAL, sim_ext['episodes'])
        eq2025_ext = [x['eq'] for x in sim_ext['daily'] if x['date'] < '2026-01-01']
        if eq2025_ext:
            y2026_ext = metrics(sim_ext, '2026-01-01', END, eq2025_ext[-1], sim_ext['episodes'])
        yearly_ext = yearly_stats(sim_ext)
        added = defaultdict(lambda: {'sessions': 0, 'first': '9999-12-31', 'last': ''})
        for d, t, *_ in extra_rows:
            a = added[t]
            a['sessions'] += 1
            if d < a['first']:
                a['first'] = d
            if d > a['last']:
                a['last'] = d
        short_set = list(lh_cfg.get('short_tickers', []))
        extended = []
        not_extended = []
        for t in short_set:
            if t in added:
                extended.append({'ticker': t, 'added_sessions': added[t]['sessions'],
                                 'first_added': added[t]['first'], 'last_added': added[t]['last'],
                                 'first_our': S[t]['dates'][0],
                                 'added_since_2017': sum(1 for d, tt, *_ in extra_rows
                                                         if tt == t and d >= '2017-01-01')})
            else:
                not_extended.append(t)
        base_full = scenario_results['G50']['full']
        longhist = {
            'file': lh_cfg['file'], 'source': lh_cfg['source'],
            'tickers_33': short_set,
            'extra_rows': len(extra_rows),
            'tickers_extended': extended,
            'tickers_not_extended': not_extended,
            'no_yahoo_data_tickers': list(lh_cfg.get('no_yahoo_data_tickers', [])),
            'no_longer_yahoo_tickers': list(lh_cfg.get('no_longer_yahoo_tickers', [])),
            'corp_events_added': corp_ext - corp_events,
            'G50_longhist': {
                'label': 'G50 بتاريخ أطول (Yahoo للـ33)، بفلتر السيولة',
                'signals': stats_ext, 'full': full_ext, 'y2026': y2026_ext,
                'yearly': yearly_ext,
                'yearly_map': {str(x['y']): x['ret'] for x in yearly_ext},
            },
            'comparison': {
                'baseline': {k: base_full[k] for k in ('cum', 'cagr', 'dd', 'sharpe', 'trades', 'avgStocks', 'exposure')},
                'longhist': {k: full_ext[k] for k in ('cum', 'cagr', 'dd', 'sharpe', 'trades', 'avgStocks', 'exposure')},
                'delta': {k: round(full_ext[k] - base_full[k], 2) for k in ('cum', 'cagr', 'dd', 'sharpe', 'trades')},
                'baseline_2026': scenario_results['G50']['y2026']['cum'],
                'longhist_2026': y2026_ext['cum'],
            },
        }

# G50 docs-compatible outputs
def fmt_period(sim, y0, y1, base_year=None):
    sd = f'{y0}-01-01'
    ed = f'{y1}-12-31'
    base_eq = CAPITAL
    if y0 > 2017:
        prev = [x['eq'] for x in sim['daily'] if x['date'] < sd]
        if prev:
            base_eq = prev[-1]
    m = metrics(sim, sd, END if y1 == 2026 else ed, base_eq, sim['episodes'])
    return {
        'cum': round(m['cum'], 1), 'dd': round(m['dd'], 1), 'trades': m['trades'],
        'winRate': round(m['winRate'], 1), 'meanPct': round(m['meanPct'], 2),
        'bestPct': round(m['bestPct'], 2), 'worstPct': round(m['worstPct'], 2),
        'geo': round(m['cagr'], 1), 'exposure': round(m['exposure'], 0),
        'lastEquity': int(round(m['lastEquity'])), 'medianSessions': m['medianSessions'],
    }

periods = {}
for label, a, b in [('2017-2018', 2017, 2018), ('2019-2023', 2019, 2023),
                    ('2024-2026', 2024, 2026), ('2017-2026', 2017, 2026)]:
    periods[label] = fmt_period(g50_sim, a, b)

trade_rows = []
for e in g50_sim['episodes']:
    # outlay is total buy cost including fees; proceeds net of fees
    trade_rows.append({
        'ticker': e['ticker'], 'entry': e['entryDate'], 'exit': e.get('exitDate') or '',
        'entryPx': round(e['entryPx'], 4), 'exitPx': round(e.get('exitPx', 0.0), 4),
        'shares': int(round(e.get('shares', 0))), 'outlay': int(round(e['buy_cost'])),
        'proceeds': int(round(e.get('sold_proceeds', 0.0))),
        'pnl': int(round(e.get('pnl', 0.0))), 'pct': round(e.get('pct', 0.0), 2),
        'sessions': int(e.get('sessions', 0)), 'open': int(e.get('open', 0)),
    })
# align full-period trade count with rows
periods['2017-2026']['trades'] = len(trade_rows)

curves_pts = []
pts = []
for i, x in enumerate(g50_sim['daily']):
    if i % 5 == 0:
        pts.append([x['date'], int(round(x['eq']))])
if pts and pts[-1][0] != g50_sim['daily'][-1]['date']:
    pts.append([g50_sim['daily'][-1]['date'], int(round(g50_sim['daily'][-1]['eq']))])
curves_50 = {'G50': pts}

yearly_50 = [{'n': 'G50', 'years': yearly_stats(g50_sim)}]
RULES = ('الدخول: آخر جلسة الشهر — SMA50 > SMA200، أفضل 30 في زخم 12-1 (إغلاق قبل 21 ÷ إغلاق قبل 252 − 1) | '
         'الأوزان: معكوس تقلب 60 جلسة مع سقف 10% للسهم والباقي كاش | الريجيم: EGX100 > SMA200 وإلا كاش 100% | '
         'التنفيذ: إغلاق أول جلسة الشهر التالي | السيولة: متوسط 60 جلسة ≥ 250 ألف | مفيش ستوبات')
trades_50 = {'G50': {'base': 'Pally v4', 'arm': '50', 'keys': [], 'rules': RULES,
                     'periods': periods, 'trades': trade_rows}}

# live signals for G50 (monthly episodes like the other paths)
sig = []
for e in g50_sim['episodes']:
    sig.append([e['entryDate'], e['ticker'], 1, '', round(e['entryPx'], 4),
                round(e.get('pct', 0.0), 2), e.get('exitDate')])
sig.sort(key=lambda x: (x[0], x[1]), reverse=True)
eq_live = []
for i, x in enumerate(g50_sim['daily']):
    if i % 5 == 0 or i == len(g50_sim['daily']) - 1:
        eq_live.append([x['date'], int(round(x['eq']))])
live_50 = {'G50': {'n': 'G50', 'why': {'monthly': 'مراجعة شهرية'},
                   'sig': sig, 'eq': eq_live}}

# G50 paper group from PAPER_START (read from docs/portfolio.json). A fresh account starts flat
# with 100,000 cash and only takes monthly signals dated on or after its first session; a signal
# from before the start is never seeded into it.
# Only monthly rebalances whose signal session is on or after the paper start are traded.
# That keeps the first session of the new account flat at 100,000 with no pre-start signal.
paper_signals = {k: v for k, v in g50_signals.items()
                 if k >= PAPER_START and (v.get('signal_date') or k) >= PAPER_START}
paper_sim = simulate(paper_signals, WATCH, 'ours', PAPER_START, END, track_episodes=True)
paper_daily = paper_sim['daily']
if not paper_daily:
    raise SystemExit('pally_v4: no sessions between paper start %s and %s' % (PAPER_START, END))
last_day = paper_daily[-1]['date']
pos = []
for t, ep in paper_sim['open_final'].items():
    last_px = ep['lastPx']
    sessions = cal_pos.get(last_day, 0) - cal_pos.get(ep['entryDate'], 0)
    pos.append({
        'ticker': t, 'entryDate': ep['entryDate'], 'entryPx': round(ep['entryPx'], 4),
        'shares': ep['shares'], 'cost': int(round(ep['buy_cost'])),
        'lastPx': round(last_px, 4),
        'pnl': int(round(ep['shares'] * last_px - ep['buy_cost'])),
        'pct': round((last_px / ep['entryPx'] - 1) * 100, 2) if ep['entryPx'] else 0,
        'sessions': sessions,
        'days': max(0, (date.fromisoformat(last_day) - date.fromisoformat(ep['entryDate'])).days),
    })
closed = []
for e in paper_sim['episodes']:
    if e.get('open'):
        continue
    closed.append({
        'ticker': e['ticker'], 'entryDate': e['entryDate'], 'exitDate': e['exitDate'],
        'entryPx': round(e['entryPx'], 4), 'exitPx': round(e.get('exitPx', 0.0), 4),
        'shares': int(round(e.get('shares', 0))), 'pct': round(e.get('pct', 0.0), 2),
        'pnl': int(round(e.get('pnl', 0.0))), 'reason': 'rebalance',
        'sessions': int(e.get('sessions', 0)),
    })
accepted = []
entered_by_day = defaultdict(list)
exited_by_day = defaultdict(list)
for e in paper_sim['episodes']:
    if e.get('open'):
        continue
    exited_by_day[e['exitDate']].append(e['ticker'])
# entries that happened during paper period: reconstruct from episode entryDate (only if >= paper start)
seen_accepted = set()
for e in paper_sim['episodes']:
    if e['entryDate'] >= PAPER_START:
        entered_by_day[e['entryDate']].append(e['ticker'])
        key = (e['entryDate'], e['ticker'])
        if key not in seen_accepted:
            seen_accepted.add(key)
            accepted.append([e['entryDate'], e['ticker'], round(e['entryPx'], 4), []])
accepted.sort(key=lambda x: (x[0], x[1]))
eq_p = []
log_p = []
for x in paper_daily:
    eq_p.append([x['date'], int(round(x['eq']))])
    log_p.append([x['date'], int(round(x['eq'])), int(round(x['cash'])),
                  entered_by_day.get(x['date'], []), exited_by_day.get(x['date'], [])])
last_eq = int(round(paper_daily[-1]['eq']))
last_cash = int(round(paper_sim['last_cash']))
paper_group = {
    'n': 'G50', 'arm': 'base', 'keys': [], 'cash': last_cash,
    'equity': last_eq, 'ret': round((last_eq / CAPITAL - 1) * 100, 2),
    'pos': pos, 'closed': closed, 'accepted': accepted, 'ignored': [],
    'eq': eq_p, 'log': log_p, 'vsBench': None, 'lastDay': last_day,
    'strategy': 'pally_v4', 'rules': RULES,
}

# G51 docs-compatible outputs (EGX100 101 + liquidity filter + long history; no paper)
g51_periods = {}
for label, a, b in [('2017-2018', 2017, 2018), ('2019-2023', 2019, 2023),
                    ('2024-2026', 2024, 2026), ('2017-2026', 2017, 2026)]:
    g51_periods[label] = fmt_period(g51_sim, a, b)
g51_trade_rows = []
for e in g51_sim['episodes']:
    g51_trade_rows.append({
        'ticker': e['ticker'], 'entry': e['entryDate'], 'exit': e.get('exitDate') or '',
        'entryPx': round(e['entryPx'], 4), 'exitPx': round(e.get('exitPx', 0.0), 4),
        'shares': int(round(e.get('shares', 0))), 'outlay': int(round(e['buy_cost'])),
        'proceeds': int(round(e.get('sold_proceeds', 0.0))),
        'pnl': int(round(e.get('pnl', 0.0))), 'pct': round(e.get('pct', 0.0), 2),
        'sessions': int(e.get('sessions', 0)), 'open': int(e.get('open', 0)),
    })
g51_periods['2017-2026']['trades'] = len(g51_trade_rows)

pts51 = []
for i, x in enumerate(g51_sim['daily']):
    if i % 5 == 0:
        pts51.append([x['date'], int(round(x['eq']))])
if pts51 and pts51[-1][0] != g51_sim['daily'][-1]['date']:
    pts51.append([g51_sim['daily'][-1]['date'], int(round(g51_sim['daily'][-1]['eq']))])
curves_51 = {'G51': pts51}

yearly_51 = [{'n': 'G51', 'years': yearly_stats(g51_sim)}]
RULES51 = RULES + ' | الكون: مكونات EGX100 الـ101 بتاريخ أطول'
trades_51 = {'G51': {'base': 'Pally v4', 'arm': '51', 'keys': [], 'rules': RULES51,
                     'periods': g51_periods, 'trades': g51_trade_rows}}

sig51 = []
for e in g51_sim['episodes']:
    sig51.append([e['entryDate'], e['ticker'], 1, '', round(e['entryPx'], 4),
                  round(e.get('pct', 0.0), 2), e.get('exitDate')])
sig51.sort(key=lambda x: (x[0], x[1]), reverse=True)
eq_live51 = []
for i, x in enumerate(g51_sim['daily']):
    if i % 5 == 0 or i == len(g51_sim['daily']) - 1:
        eq_live51.append([x['date'], int(round(x['eq']))])
live_51 = {'G51': {'n': 'G51', 'why': {'monthly': 'مراجعة شهرية'},
                   'sig': sig51, 'eq': eq_live51}}

# report payload
report = {
    'strategy': 'Pally v4',
    'config': CFG,
    'corporate_action_adjustments': corp_events,
    'benchmark': bench,
    'reference_existing': refs,
    'scenarios': scenario_results,
    'pally_reference': CFG['pally_reference'],
    'data_notes': {
        'egx100_constituents_file': 'egx100_constituents_101.txt',
        'prices_rows': len(rows), 'price_tickers': len(raw),
        'start': START, 'end': END, 'end_note': 'strategy ends at last price session 2026-12-17; EGX100 ends 2026-12-16',
        'history_note': 'Some EGX100 constituents have shorter history in our price file than Pally Yahoo data; see README/report. Long-history check for the 33 short ones is in long_history.',
    },
    'long_history': longhist,
    'generated_seconds': round(time.time() - t0, 2),
}
os.makedirs(R, exist_ok=True)
json.dump(report, open(os.path.join(R, 'pally_v4.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(trades_50, open(os.path.join(R, 'trades_50.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(curves_50, open(os.path.join(R, 'curves_50.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(yearly_50, open(os.path.join(R, 'yearly_50.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(live_50, open(os.path.join(R, 'live_50.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(paper_group, open(os.path.join(R, 'pally_v4_paper.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(trades_51, open(os.path.join(R, 'trades_51.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(curves_51, open(os.path.join(R, 'curves_51.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(yearly_51, open(os.path.join(R, 'yearly_51.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
json.dump(live_51, open(os.path.join(R, 'live_51.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))

# markdown report
lines = []
lines.append('# Pally v4 على داتا المحرك\n')
lines.append(f"الفترة: {START} إلى {END} (المؤشر حتى 2026-12-16). تكاليفنا: 0.18% + 2 جنيه + 0.5% انزلاق + Tick.\n")
lines.append('## ملخص السيناريوهات\n')
lines.append('| السيناريو | العائد الكلي 2017-2026 | CAGR | MaxDD | Sharpe | عدد الصفقات | متوسط الأسهم | التعرض | التدوير السنوي | 2026 |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n')
for n, s in scenario_results.items():
    f, y = s['full'], s['y2026']
    lines.append(f"| {s['label']} | {f['cum']:.1f}% | {f['cagr']:.2f}% | {f['dd']:.2f}% | {f['sharpe']:.2f} | {f['trades']} | {f['avgStocks']:.1f} | {f['exposure']:.1f}% | {f['turnover']:.2f}x | {y['cum']:.1f}% |\n")
lines.append(f"\nEGX100: العائد الكلي {bench['cum']:.1f}%، CAGR {bench['cagr']:.2f}%، MaxDD {bench['dd']:.2f}%، Sharpe {bench['sharpe']:.2f}.\n")
g51r = scenario_results.get('G51')
if g51r:
    g51f, g51y = g51r['full'], g51r['y2026']
    lines.append(f"\n### بند 79 — G51 (مكونات EGX100 الـ101 بفلتر السيولة وبتاريخ أطول من Yahoo)\n")
    lines.append(f"العائد الكلي 2017-2026: {g51f['cum']:.2f}%، CAGR {g51f['cagr']:.2f}%، MaxDD {g51f['dd']:.2f}%، Sharpe {g51f['sharpe']:.2f}، عدد الصفقات {g51f['trades']}، التعرض {g51f['exposure']:.2f}%، متوسط الأسهم {g51f['avgStocks']:.2f}، 2026: {g51y['cum']:.2f}%.\n")
lines.append('\n## سنة سنة\n')
years = [str(y) for y in range(2017, 2027)]
lines.append('| السنة | ' + ' | '.join(scenario_results.keys()) + ' | EGX100 |\n|---|' + '---:|' * (len(scenario_results) + 1) + '\n')
for y in years:
    row = [scenario_results[n]['yearly_map'].get(y) for n in scenario_results]
    lines.append(f"| {y} | " + ' | '.join((f'{v:.2f}%' if v is not None else '-') for v in row) + f" | {bench['yearly'].get(y, '-')}% |\n")
lines.append('\n## مقارنة مع G01 والمسار 49 (الأرقام المنشورة)\n')
for k, v in refs.items():
    if k.startswith('G'):
        lines.append(f"- {k}: عائد {v.get('cum')}%، MaxDD {v.get('dd')}%، CAGR {v.get('cagr')}%، صفقات {v.get('trades')}، تعرض {v.get('exposure')}%\n")
lines.append(f"\n## Pally المعلن (EGX100 91 سهم بتكاليفه)\n+2997%، CAGR 41.19%، MaxDD -28.34%.\n")
lines.append(f"\nملاحظة: السيناريو EGX100 بتكاليف Pally أعطى {scenario_results['SEGX100_pallycost']['full']['cum']:.1f}%، CAGR {scenario_results['SEGX100_pallycost']['full']['cagr']:.2f}%، MaxDD {scenario_results['SEGX100_pallycost']['full']['dd']:.2f}%.\n")
lines.append(f"\nتعديلات الإجراءات الرأسمالية (حركة يومية > 30%): {corp_events} حدث.\n")
if longhist:
    lf = longhist['G50_longhist']['full']
    lc = longhist['comparison']
    lines.append('\n## بند 78 — تاريخ أطول للـ33 سهم EGX100 القصيرة (Yahoo Finance)\n')
    lines.append(f"المصدر: {longhist['source']}. الملف `{longhist['file']}`: {longhist['extra_rows']} جلسة إضافية قبل أول تاريخ عندنا لـ{longhist['tickers_extended'] and len(longhist['tickers_extended'])} سهم (الأسعار معدّلة للتوزيعات والإجراءات بـadjclose ومتقاسة على سلسلتنا عند أول جلسة عندنا).\n")
    lines.append('| السيناريو | العائد الكلي 2017-2026 | CAGR | MaxDD | Sharpe | عدد الصفقات | 2026 |\n|---|---:|---:|---:|---:|---:|---:|\n')
    b = lc['baseline']
    lines.append(f"| G50 الأصلي (2017 → 2026-12-17) | {b['cum']:.2f}% | {b['cagr']:.2f}% | {b['dd']:.2f}% | {b['sharpe']:.2f} | {b['trades']} | {lc['baseline_2026']:.2f}% |\n")
    lines.append(f"| G50 بتاريخ أطول (بعد بند 78) | {lf['cum']:.2f}% | {lf['cagr']:.2f}% | {lf['dd']:.2f}% | {lf['sharpe']:.2f} | {lf['trades']} | {lc['longhist_2026']:.2f}% |\n")
    lines.append(f"\nالفرق: العائد {lc['delta']['cum']:+.2f} نقطة، CAGR {lc['delta']['cagr']:+.2f} نقطة، MaxDD {lc['delta']['dd']:+.2f} نقطة (موجب = هبوط أكبر)، Sharpe {lc['delta']['sharpe']:+.2f}، الصفقات {lc['delta']['trades']:+d}.\n")
    lines.append('\n### الأسهم اللي اتضاف لها تاريخ أطول (' + str(len(longhist['tickers_extended'])) + ')\n')
    for x in longhist['tickers_extended']:
        lines.append(f"- {x['ticker']}: +{x['added_sessions']} جلسة ({x['first_added']} → {x['last_added']}) قبل أول تاريخ عندنا {x['first_our']}؛ منها {x['added_since_2017']} جلسة من 2017.\n")
    lines.append('\n### الأسهم اللي لسه مفيش لها تاريخ أطول (' + str(len(longhist['tickers_not_extended'])) + ')\n')
    lines.append('- مفيش عند Yahoo بيانات خالص (' + str(len(longhist['no_yahoo_data_tickers'])) + '): ' + ', '.join(longhist['no_yahoo_data_tickers']) + '.\n')
    lines.append('- Yahoo عنده بيانات بس مش أطول من عندنا (' + str(len(longhist['no_longer_yahoo_tickers'])) + '): ' + ', '.join(longhist['no_longer_yahoo_tickers']) + '.\n')
    lines.append('\nملاحظة: الأرقام المنشورة لـG50 على الموقع (المسار 50) ما اتغيرتش؛ ده قياس إضافي ببيانات أطول للمقارنة.\n')
    lines.append('\nسنة سنة (G50 الأصلي مقابل G50 بتاريخ أطول):\n')
    lines.append('| السنة | G50 الأصلي | G50 بتاريخ أطول |\n|---|---:|---:|\n')
    base_map = scenario_results['G50']['yearly_map']
    for y in years:
        lines.append(f"| {y} | {base_map.get(y, 0):.2f}% | {longhist['G50_longhist']['yearly_map'].get(y, 0):.2f}% |\n")
open(os.path.join(R, 'pally_v4.md'), 'w', encoding='utf-8').write(''.join(lines))
print('Pally v4 done in %.1fs | scenarios: %s | corp events: %d' % (
    time.time() - t0, ', '.join(scenario_results), corp_events))
for n, s in scenario_results.items():
    f = s['full']
    print('  %-18s cum %.1f%% cagr %.2f%% dd %.2f%% sharpe %.2f trades %d 2026 %.1f%%' % (
        n, f['cum'], f['cagr'], f['dd'], f['sharpe'], f['trades'], s['y2026']['cum']))
print('  benchmark EGX100 cum %.1f%% cagr %.2f%% dd %.2f%%' % (bench['cum'], bench['cagr'], bench['dd']))
if longhist:
    lf = longhist['G50_longhist']['full']
    print('  longhist G50 cum %.2f%% cagr %.2f%% dd %.2f%% sharpe %.2f trades %d 2026 %.2f%%' % (
        lf['cum'], lf['cagr'], lf['dd'], lf['sharpe'], lf['trades'], longhist['G50_longhist']['y2026']['cum']))
