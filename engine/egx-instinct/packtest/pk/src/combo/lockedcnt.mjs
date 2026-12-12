import { loadUniverse } from './measure.mjs';
const ctx=await loadUniverse();
for(const tk of ['MPCO','EPCO','RUBX','SMFR','CPCI']){
  const st=ctx.stocks.find(s=>s.t===tk); if(!st){console.log(tk,'absent');continue;}
  let locked=0,tot=0,after2024=0,after2024tot=0;
  for(let i=0;i<st.n;i++){ const b=st.bars[i]; const l=(b[2]===b[3]); tot++; if(l)locked++; if(st.date[i]>='2024-01-01'){after2024tot++; if(l)after2024++;} }
  console.log(tk,'locked',locked,'/',tot,(100*locked/tot).toFixed(0)+'%','| since2024',after2024,'/',after2024tot,(100*after2024/after2024tot).toFixed(0)+'%');
}
