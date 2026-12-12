import { loadUniverse, getState } from './packtest/pk/src/combo/measure.mjs';
const COMBOS = ['bayes_int+smctl+trendmagic','blackflag+dcmid+radarT+rtx','dcmid+emax_50_200+radarS+rtx','dcmid+obvfc+rtx+volob','btm+scalp','ema73050200+rtx+smctl+trendmagic','ats+pac+volob','apex+smctl+trendmagic','ats+frama+obvfc','ats+bayes_int+blackflag+frama','arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts'];
const ctx = await loadUniverse({ floor: false });
let T={sig:0,badEntry:0,badExit:0,kept:0};
for (const c of COMBOS) {
  const keys=c.split('+'); const S=keys.map(k=>getState(ctx,k));
  let sig=0,badEntry=0,badExit=0,kept=0;
  for (let si=0; si<ctx.stocks.length; si++){
    const st=ctx.stocks[si], n=st.n, bad=st.bad; const A=S.map(a=>a[si]);
    const allAt=j=>{for(const s of A) if(s[j]!==1) return 0; return 1;};
    const nxB=new Int32Array(n).fill(-1);
    for(let j=n-1;j>=0;j--) nxB[j]= allAt(j)!==1? j : (j+1<n? nxB[j+1] : -1);
    const i0=Math.max(1,st.i0); const start=Math.max(1,i0-1);
    let prev = start-1>=0? allAt(start-1):0;
    for(let ii=start; ii<n-2; ii++){
      const cur=allAt(ii);
      if(cur===1&&prev!==1){ sig++; const e=ii+1;
        if(bad[e]) badEntry++; else { const a=nxB[e]; const x=(a<0||a+1>=n)? n-1 : a+1; if(bad[x]) badExit++; else kept++; }
      }
      prev=cur;
    }
  }
  console.log(c, JSON.stringify({sig,badEntry,badExit,kept}));
  T.sig+=sig;T.badEntry+=badEntry;T.badExit+=badExit;T.kept+=kept;
}
console.log('TOTAL', JSON.stringify(T));
