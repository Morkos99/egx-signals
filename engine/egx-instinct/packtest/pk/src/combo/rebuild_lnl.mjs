import fs from 'fs';
import { loadUniverse } from './measure.mjs';
import { state as lnlState } from '../ports/p_lnl.mjs';
const ctx=await loadUniverse();
for(const k1 of [0.6,0.8,1.0,1.2,1.4]){
  const parts=[]; let bytes=0;
  for(const st of ctx.prepped){ const arr=lnlState(st.bars,{k1,k2:1.0}); parts.push(Buffer.from(arr.buffer,arr.byteOffset,arr.length)); bytes+=st.n; }
  fs.writeFileSync(`state_cache/lnl${Math.round(k1*100)}.bin`,Buffer.concat(parts));
  console.log('lnl'+Math.round(k1*100), bytes);
}
