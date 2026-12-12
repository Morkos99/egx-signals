import fs from 'fs'; import path from 'path';
import { loadBarsCached } from './data_cache.mjs';
import { prepStock } from './lib.mjs';
const { tickers } = await loadBarsCached();
const stocks=[]; for (const t of tickers){ const st=prepStock(t.bars); if(!(st.i0<st.n-2)) continue; stocks.push(st);}
const NEED=stocks.reduce((a,st)=>a+st.n,0);
const C=path.join(import.meta.dirname,'state_cache');
const bad=fs.readdirSync(C).filter(f=>fs.statSync(path.join(C,f)).size!==NEED);
console.log('stocks',stocks.length,'NEED',NEED,'files',fs.readdirSync(C).length,'bad',bad.length, bad.slice(0,20).join(' '));
