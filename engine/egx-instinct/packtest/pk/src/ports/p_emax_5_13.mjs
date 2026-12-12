// EMA 5/13 cross — the owner 1:10 PM. Bullish while EMA 5 is above EMA 13.
import { cross } from './p_emax.mjs';
export function state(b) { return cross(b, 5, 13); }
