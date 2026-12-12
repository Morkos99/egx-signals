// ats_ema2155200: the ats trend leg as its own key, computed by the same code path as the ats port (ports/ats_legs.mjs).
import { legs } from './ats_legs.mjs';
export function state(b) { return legs(b).trend; }
