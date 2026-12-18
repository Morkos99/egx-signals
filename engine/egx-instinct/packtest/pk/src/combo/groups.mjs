// groups.mjs — the ONE definition of the 48 published groups and of the live/paper universe.
// Both live_signals.mjs / live_signals3.mjs (signals) and paper_portfolio.mjs (paper account) read this file,
// so the signals on the page and the paper positions can never come from two different rule sets.
//
// Live/paper universe (owner, 13 Dec 2026): every stock that has price data, and the ONLY exclusion is
// weak liquidity: average traded value (close x volume) over the last 60 sessions below 250,000 EGP
// (window 60 sessions, owner 14 Dec 2026; it was 250). No eligibility window, no ratio limit and no
// other cap removes a name. The backtest keeps its own universe (elig3) and its own 250-session window.
export const LIQUIDITY_FLOOR_EGP = 250000;
export const LIQUIDITY_WINDOW_SESSIONS = 60;
export const PAPER_START = '2026-12-13';
export const CAPITAL = 100000;
export const FEE_PCT = 0.0018;
export const FEE_FLAT = 2;
export const SLOTS = 10;

export const G = {
  G01: ['dcmid', 'emax_50_200', 'radarS', 'rtx'],
  G02: ['blackflag', 'dcmid', 'radarT', 'rtx'],
  G03: ['dcmid', 'obvfc', 'rtx', 'volob'],
  G04: ['bayes_int', 'smctl', 'trendmagic'],
  G05: ['btm', 'scalp'],
  G06: ['ema73050200', 'rtx', 'smctl', 'trendmagic'],
  G07: ['ats', 'pac', 'volob'],
  G08: ['apex', 'smctl', 'trendmagic'],
  G09: ['ats', 'frama', 'obvfc'],
  G10: ['ats', 'bayes_int', 'blackflag', 'frama'],
  G11: ['lnl', 'mso'],
  G11b: ['lnl80', 'mso'],
};
// keys-only twins: exit on the keys alone, no trailing stop
export const K = { ...G, G01k: G.G01, G06k: G.G06, G09k: G.G09, G10k: G.G10 };

// Why a signal did not become a position. The page shows the label, never a raw code.
export const WHY = {
  slot: 'مفيش مركز فاضي',
  cash: 'مفيش كاش',
  dup: 'السهم متملك أصلاً',
  same: 'السهم عنده مركز مش رابح',
  market: 'الحارس مقفول للشراء',
  univ: 'برة الكون',
  liq: 'سيولة قليلة',
  liqfloor: 'سيولة أقل من 250 ألف (متوسط 60 جلسة)',
  brake: 'حماية التراجع',
};

// Mark repaired / zero-volume bars, exactly as every live script did before.
export function markBad(ctx) {
  for (const st of ctx.stocks) {
    const bad = new Uint8Array(st.n);
    for (let i = 0; i < st.n; i++) {
      const b = st.bars[i];
      if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1;
      if (st.bad && st.bad[i]) bad[i] = 1;
    }
    st.bad = bad;
  }
  return ctx;
}

// The live/paper universe: all names with price data, including recently listed or suspended names
// with less than the 200-bar indicator warmup (owner, 18 Dec 2026: 275-stock watchlist). The liquidity
// floor is applied per signal by simulate({liqFloorEgp}), so a thin name is still counted and named
// instead of silently vanishing. The backtest keeps its own universe and never passes allowShort.
export async function loadLiveUniverse(loadUniverse) {
  const ctx = await loadUniverse({ floorEgp: 0, allowShort: true });
  return markBad(ctx);
}

export function armSim(arm, extra = {}) {
  const base = {
    slots: SLOTS, wholeShares: true, feePct: FEE_PCT, feeFlat: FEE_FLAT,
    liqCap: 0.05, liqFloorEgp: LIQUIDITY_FLOOR_EGP, advWin: LIQUIDITY_WINDOW_SESSIONS,
  };
  if (arm === 'h') return { ...base, brake: { ma: 200, need: 5, buf: 0.02 }, ...extra };
  if (arm === 'p') return { ...base, slots: 12, rank: 'prof', ...extra };
  return { ...base, ...extra };
}

export const SUFFIX = { base: '', h: ' حماية', p: ' ترتيب' };

// One spec per published group: 16 base + 16 حماية + 16 ترتيب = 48, plus path 49.
export function groupSpecs() {
  const out = [];
  for (const base of Object.keys(K)) {
    const keys = K[base];
    const kMode = base.endsWith('k');
    // allowLastEntry: the live sheet and the paper account must see a signal from the newest session,
    // so that entry is filled on the newest close and held open. The backtest never passes this flag.
    const trade = { keys, exitKeys: keys, limitUp: 0.195, variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25, allowLastEntry: true };
    for (const arm of ['base', 'h', 'p']) {
      out.push({ name: base + SUFFIX[arm], base, arm, trade, sim: armSim(arm) });
    }
  }
  // Path 49 (owner, 13 Dec 2026): keys and exits of G01k, ranked by expected gain ('prof'), 12 slots,
  // EGX100 brake (no new buys below the 200-session average for 5 sessions), max 20% weight per position.
  // Same live/paper universe and money model as the other groups (armSim('h') supplies the brake and costs).
  out.push({
    name: 'G49', base: 'G01k', arm: 'base',
    trade: { keys: K.G01k, exitKeys: K.G01k, limitUp: 0.195, variant: 7, rule: 'any', trailPct: 0.25, allowLastEntry: true },
    sim: { ...armSim('h'), slots: 12, rank: 'prof', maxWeight: 0.20, sizeDiv: 12 },
  });
  return out;
}
