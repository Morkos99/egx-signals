import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const OUT='/mnt/archil/buffy/work/egx-instinct/exit_sweep';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G11:'lnl+mso',G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2019,2023],[2024,2026]];
function score(tr){return W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);return {w:`${a}-${String(b).slice(2)}`,cum:+m.cum.toFixed(1),dd:+m.dd.toFixed(1),n:m.trades,win:+m.winRate.toFixed(0)};});}
const P=[0.20,0.25,0.30,0.35,0.40];
for(const g of Object.keys(G)){
  const keys=G[g].split('+'); const rows=[];
  const base=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,sigExit:true});
  rows.push({exit:'base: signal any',res:score(base)});
  for(const p of P){
    for(const close of [false,true]){
      const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:16,trailPct:p,closeTrail:close});
      rows.push({exit:`sig OR trail${Math.round(p*100)}% ${close?'close':'low'}`,res:score(tr)});
    }
  }
  fs.writeFileSync(`${OUT}/trail_${g}.json`,JSON.stringify({group:g,rows},null,1));
  console.log(`\n== ${g}`);
  for(const r of rows) console.log(r.exit.padEnd(24),r.res.map(x=>`${x.w} ${String(x.cum).padStart(6)}% dd${String(x.dd).padStart(4)} n${String(x.n).padStart(4)}`).join(' | '));
}
