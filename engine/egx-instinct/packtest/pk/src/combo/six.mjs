import { loadUniverse, getState } from './measure.mjs';
const ctx = await loadUniverse({floor:false});
const COMBOS=['bayes_int+smctl+trendmagic','blackflag+dcmid+radarT+rtx','dcmid+emax_50_200+radarS+rtx','dcmid+obvfc+rtx+volob','btm+scalp','ema73050200+rtx+smctl+trendmagic','ats+pac+volob','apex+smctl+trendmagic','ats+frama+obvfc','ats+bayes_int+blackflag+frama'];
const WANT=['KWIN','EBSC','AIHC','OCPH','NARE','IBCT'];
const HIS={KWIN:'2024-06-13',EBSC:'2024-03-18',AIHC:'2025-08-05',OCPH:'2024-02-15',NARE:'2024-06-03',IBCT:'2024-04-01'};
for(const c of COMBOS){
  const keys=c.split('+');
  const S=keys.map(k=>getState(ctx,k));
  for(const tk of WANT){
    const si=ctx.stocks.findIndex(s=>s.t===tk); if(si<0) continue;
    const st=ctx.stocks[si], n=st.n, A=S.map(a=>a[si]);
    const allAt=j=>{for(const s of A) if(s[j]!==1) return 0; return 1;};
    const nxB=new Int32Array(n).fill(-1);
    for(let j=n-1;j>=0;j--) nxB[j]= allAt(j)!==1 ? j : (j+1<n? nxB[j+1] : -1);
    const i0=Math.max(1,st.i0), start=Math.max(1,i0-1);
    let prev = start-1>=0? allAt(start-1):0;
    for(let ii=start; ii<n-2; ii++){
      const cur=allAt(ii);
      if(cur===1 && prev!==1){
        const e=ii+1; const a=nxB[e];
        const ent=st.date[e];
        const exd = (a>=0&&a+1<n)? st.date[a+1] : 'open';
        if(ent>='2023-01-01' && ent<='2026-01-01'){
          const hit = exd===HIS[tk] || ent===HIS[tk] || exd.length&&Math.abs(Date.parse(exd)-Date.parse(HIS[tk]))<40*86400000;
          if(hit) console.log(tk,c,'entry',ent,'flip',a>=0?st.date[a]:'-','exit',exd,'frozenExit',(a>=0&&a+1<n)?!!st.bad[a+1]:'-','hisDate',HIS[tk]);
        }
      }
      prev=cur;
    }
  }
}
