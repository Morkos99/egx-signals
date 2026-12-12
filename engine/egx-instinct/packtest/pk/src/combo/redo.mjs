import { loadUniverse, tradesFor, simulate, metrics, benchmarkRow } from './measure.mjs';
const ctx = await loadUniverse();
const run=(keys)=>{const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});if(!tr.length)return null;const s=simulate(ctx,tr,{});const a=metrics(ctx,s,[2017,2022]),b=metrics(ctx,s,[2023,2026]);return{a,b};};
const f=r=>`train ${r.a.cum.toFixed(0)}% n=${r.a.trades} dd=${r.a.dd.toFixed(0)} | test ${r.b.cum.toFixed(0)}% n=${r.b.trades} dd=${r.b.dd.toFixed(0)}`;
const bm=benchmarkRow(ctx,[2023,2026]); console.log('index 2023-2026', bm.cum.toFixed(1)+'%');
console.log('core', f(run(['brk','dcmid','rtx'])));
console.log('8key', f(run(['brk','dcmid','emax_50_200','ltm','obbrk','radarS','rtx','volob'])));
