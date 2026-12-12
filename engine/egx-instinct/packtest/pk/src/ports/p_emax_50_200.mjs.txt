// EMA 50/200 cross — the owner 1:10 PM. Bullish while EMA 50 is above EMA 200.
import { cross } from './p_emax.mjs';
export function state(b) { return cross(b, 50, 200); }
