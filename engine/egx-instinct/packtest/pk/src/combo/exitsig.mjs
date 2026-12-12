// Exit with indicators that are NOT the entry indicators, plus classic rules.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const OUT='/mnt/archil/buffy/work/egx-instinct/exit_sweep';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const CLASSIC=['sma20','sma50','sma100','sma200','ema21','rsi50','rsi40','macd','adx20'];
const PORTS=fs.readdirSync('state_cache').filter(f=>f.endsWith('.bin')).map(f=>f.slice(0,-4));
const W=[[2019,2023],[2024,2026]];
function score(tr){return W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);return {cum:+m.cum.toFixed(0),dd:+m.dd.toFixed(0),n:m.trades,win:+m.winRate.toFixed(0)};});}
for(const g of Object.keys(G)){
  const keys=G[g].split('+');
  const rows=[];
  const base=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,sigExit:true});
  rows.push({exit:'entry signal (base)',res:score(base)});
  for(const c of CLASSIC){ const tr=tradesFor(ctx,{keys,limitUp:0.195,variant:17,classic:c}); rows.push({exit:'rule: '+c,res:score(tr)}); }
  for(const p of PORTS){ if(keys.includes(p)) continue; const tr=tradesFor(ctx,{keys,exitKeys:[p],variant:7,rule:'all',limitUp:0.195}); rows.push({exit:'key: '+p,res:score(tr)}); }
  fs.writeFileSync(`${OUT}/sig_${g}.json`,JSON.stringify({group:g,rows},null,1));
  const best19=[...rows].sort((a,b)=>b.res[0].cum-a.res[0].cum).slice(0,3);
  const best24=[...rows].sort((a,b)=>b.res[1].cum-a.res[1].cum).slice(0,3);
  console.log(`\n== ${g}  base ${rows[0].res[0].cum}/${rows[0].res[0].dd} | ${rows[0].res[1].cum}/${rows[0].res[1].dd}`);
  console.log('  best 19-23:',best19.map(r=>`${r.exit} ${r.res[0].cum}% (24-26:${r.res[1].cum}%)`).join(' · '));
  console.log('  best 24-26:',best24.map(r=>`${r.exit} ${r.res[1].cum}% (19-23:${r.res[0].cum}%)`).join(' · '));
}
