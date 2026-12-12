import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for (const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){
  const p=line.trim().split(',');
  if(p[5]!=='TRUE') continue;
  if(!sets.has(p[0])) sets.set(p[0],new Set());
  sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({floor:false});
for (const st of ctx.stocks){
  const bad=new Uint8Array(st.n);
  for(let i=0;i<st.n;i++){const b=st.bars[i]; if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1;}
  st.bad=bad;
}
const G={'G01':'dcmid+emax_50_200+radarS+rtx','G02':'blackflag+dcmid+radarT+rtx','G03':'dcmid+obvfc+rtx+volob'};
const P=[[2019,2021],[2022,2023],[2024,2026]];
for(const [id,c] of Object.entries(G)){
  const keys=c.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05});
  const idx=new Map();
  for(let i=0;i<sim.cal.length;i++) idx.set(sim.cal[i],i);
  const out=[];
  for(const w of P){
    const m=metrics(ctx,sim,w);
    let sum=0,n=0;
    for(const t of sim.closed){
      const y=+t.entryDate.slice(0,4);
      if(y<w[0]||y>w[1]) continue;
      const g=idx.get(t.entryDate);
      if(g==null) continue;
      sum+=t.outlay/sim.eq[g]; n++;
    }
    out.push({w:w.join('-'),n,avgPos:+(100*sum/Math.max(1,n)).toFixed(2),exposure:+(100*(m.exposure??0)).toFixed(1),cum:+m.cum.toFixed(1)});
  }
  console.log(id,JSON.stringify(out));
}
