// ats_volrise: the ats vol leg as its own key, computed by the same code path as the ats port (ports/ats_legs.mjs).
import { legs } from './ats_legs.mjs';
export function state(b) { return legs(b).vol; }
