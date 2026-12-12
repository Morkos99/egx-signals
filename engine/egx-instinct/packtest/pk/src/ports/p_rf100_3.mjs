// rf100_3: Range Filter 100/3 direction, bullish while the filtered line points up.
// Source: src/backup/ind70/29.txt s1085-1089 (uprf := rfupward), the Range Filter mode the key name fixes.
// The source's entry event (rf_longCondition) is a fresh flip from short to long, which is exactly what the
// engine derives from a 0->1 change of this state, so the state is the filter direction itself.
import { rangeFilter } from './ind_core.mjs';
export function state(b) {
  const r = rangeFilter(b.map(x => x[4]), 100, 3), o = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = r.rf[i] === 1 ? 1 : 0;
  return o;
}
