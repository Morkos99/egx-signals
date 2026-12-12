import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for (const l of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=l.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse({floor:false});
for (const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const GK=[['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G05','btm+scalp'],['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic']];
const w=[+process.argv[2],+process.argv[3]];
function prep(mode){
  const all=[];
  for (const [gn,key] of GK){
    const keys=key.split('+');
    let tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
    tr=tr.map(t=>({...t}));
    if (mode==='buy20'||mode==='buy10'){
      const lim = mode==='buy20'?0.195:0.095;
      tr=tr.filter(t=>{const st=ctx.stocks[t.si];const c=st.c[t.e],pc=st.c[t.e-1];return !((c/pc-1)>=lim);});
    }
    if (mode==='exitlock'){
      for(const t of tr){const st=ctx.stocks[t.si];let x=t.x;while(x<st.n-1&&st.bars[x][2]===st.bars[x][3])x++;t.x=x;}
    }
    all.push([gn,tr]);
  }
  return all;
}
for (const mode of ['base','buy20','buy10','exitlock']){
  const out=[];
  for (const [gn,tr] of prep(mode)){
    const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true});
    const m=metrics(ctx,sim,w);
    out.push([gn,+m.cum.toFixed(1),m.trades,+(m.mdd||0).toFixed(1)]);
  }
  console.log(mode,JSON.stringify(out));
}
