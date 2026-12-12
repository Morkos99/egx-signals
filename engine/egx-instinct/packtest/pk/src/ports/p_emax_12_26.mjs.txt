// EMA 12/26 cross — the owner 1:10 PM. Bullish while EMA 12 is above EMA 26.
import { cross } from './p_emax.mjs';
export function state(b) { return cross(b, 12, 26); }
