// #2 LuxAlgo Price Action Concepts - DERIVED from the p_smc port: verified same getCurrentStructure
// engine and same default swings length 50 as #41 SMC; swing trend bias via BOS/CHoCH level crosses.
// PAC extras (volume profiles, reversal bands, order blocks, equal H/L) are visual overlays, no state.
import { state as smc } from './p_smc.mjs';
export function state(bars, params) { return smc(bars, Object.assign({ len: 50 }, params || {})); }
