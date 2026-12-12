import { loadUniverse, tradesFor, simulate, metrics, benchmarkRow } from './measure.mjs';
const ctx = await loadUniverse();
console.log('stocks', ctx.stocks.length);
const keys=['rtx','brk','dcmid'];
const t=Date.now();
const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
const s=simulate(ctx,tr,{});const a=metrics(ctx,s,[2017,2022]),b=metrics(ctx,s,[2023,2026]);
console.log('one run ms', Date.now()-t, a.cum.toFixed(0), b.cum.toFixed(0));
console.log('bench', benchmarkRow(ctx,[2017,2022]).cum.toFixed(0), benchmarkRow(ctx,[2023,2026]).cum.toFixed(0));
