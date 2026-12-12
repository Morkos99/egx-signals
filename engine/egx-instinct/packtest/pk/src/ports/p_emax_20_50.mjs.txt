// EMA 20/50 cross — the owner 1:10 PM. Bullish while EMA 20 is above EMA 50.
import { cross } from './p_emax.mjs';
export function state(b) { return cross(b, 20, 50); }
