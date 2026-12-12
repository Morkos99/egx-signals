import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for (const l of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=l.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse({floor:false});
const G=ctx.stocks;
function bar(si,i){const st=G[si],b=st.bars[i];return {o:b[1],h:b[2],l:b[3],c:b[4],v:b[5],d:st.date[i]};}
const G_KEYS=[['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G04','bayes_int+smctl+trendmagic'],['G05','btm+scalp'],['G06','ema73050200+rtx+smctl+trendmagic'],['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic'],['G09','ats+frama+obvfc'],['G10','ats+bayes_int+blackflag+frama']];
let tot=0, lockIn=0, limIn=0, lockOut=0, totOut=0;
for (const [gn,key] of G_KEYS){
  const keys=key.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  let li=0, lm=0, lo=0, n=0, no=0;
  for (const t of tr){ if(t.si>=G.length) continue; const eY=+G[t.si].date[t.e].slice(0,4); if(eY<2024) continue;
    const b=bar(t.si,t.e); n++;
    const lock = b.h===b.l;
    if (lock) { li++; if(li<=3) console.log(gn,'locked entry',G[t.si].t,b.d,'O',b.o,'H',b.h,'L',b.l,'C',b.c,'V',b.v); }
    // limit-up day: close at high and up >18% vs prev
    const pb=bar(t.si,t.e-1); const up=(b.c/pb.c-1)*100;
    if (up>=18) lm++;
    const xb=bar(t.si,t.x); if (xb.h===xb.l){lo++;} no++;
  }
  tot+=n; lockIn+=li; limIn+=lm; lockOut+=lo; totOut+=no;
  console.log(gn,'entries',n,'locked',li,'up>=18%',lm,'locked exits',lo,'/',no);
}
console.log('ALL entries',tot,'locked',lockIn,'limitup',limIn,'locked exits',lockOut,'/',totOut);
