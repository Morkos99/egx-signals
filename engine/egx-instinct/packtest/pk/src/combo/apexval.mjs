// out-of-sample check 2017-2018: base exit vs apex-key exit
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2017,2018]];
function score(tr){return W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);return {cum:+m.cum.toFixed(0),dd:+m.dd.toFixed(0),n:m.trades};});}
for(const g of Object.keys(G)){
  const keys=G[g].split('+');
  const b=score(tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,sigExit:true}))[0];
  const a=score(tradesFor(ctx,{keys,exitKeys:['apex'],variant:7,rule:'all',limitUp:0.195}))[0];
  console.log(`${g} 2017-18 base ${b.cum}% dd${b.dd} n${b.n} | apex ${a.cum}% dd${a.dd} n${a.n}  ${a.cum>b.cum?'APEX WINS':'base wins'}`);
}
