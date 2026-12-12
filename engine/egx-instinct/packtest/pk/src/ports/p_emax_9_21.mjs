// EMA 9/21 cross — the owner 1:10 PM. Bullish while EMA 9 is above EMA 21.
import { cross } from './p_emax.mjs';
export function state(b) { return cross(b, 9, 21); }
