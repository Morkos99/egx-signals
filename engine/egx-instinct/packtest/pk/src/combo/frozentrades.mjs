import fs from 'fs';
import { loadUniverse, tradesFor, getState } from './measure.mjs';
const ctx = await loadUniverse({floor:false});
const COMBOS=['bayes_int+smctl+trendmagic','blackflag+dcmid+radarT+rtx','dcmid+emax_50_200+radarS+rtx','dcmid+obvfc+rtx+volob','btm+scalp','ema73050200+rtx+smctl+trendmagic','ats+pac+volob','apex+smctl+trendmagic','ats+frama+obvfc','ats+bayes_int+blackflag+frama'];
const WANT=new Set(['KWIN','EBSC','AIHC','OCPH','NARE','IBCT']);
for(const c of COMBOS){
  const keys=c.split('+');
  const S=keys.map(k=>getState(ctx,k));
  for(let si=0;si<ctx.stocks.length;si++){
    const st=ctx.stocks[si];
    if(!WANT.has(st.t)) continue;
    const A=S.map(a=>a[si]);
    const n=st.n;
    const allAt=j=>{for(const s of A) if(s[j]!==1) return 0; return 1;};
    const nxB=new Int32Array(n).fill(-1);
    for(let j=n-1;j>=0;j--) nxB[j]= allAt(j)!==1 ? j : (j+1<n? nxB[j+1] : -1);
    const i0=Math.max(1,st.i0), start=Math.max(1,i0-1);
    let prev = start-1>=0? allAt(start-1):0;
    for(let ii=start; ii<n-2; ii++){
      const cur=allAt(ii);
      if(cur===1 && prev!==1){
        const e=ii+1;
        const a=nxB[e];
        if(a>=0 && a+1<n && st.bad[a+1]) console.log(c, st.t, 'entry', st.date[e], 'flip', st.date[a], 'exitBar', st.date[a+1]);
      }
      prev=cur;
    }
  }
}
