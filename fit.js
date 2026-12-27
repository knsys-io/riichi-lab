const data=require('./tmp/features.json'),names=Object.keys(data.find(d=>d.rows.length).rows[0].x);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
for(const d of data)for(const row of d.rows)row.v=names.map(k=>row.x[k]);
function fit(set,lambda){
  let w=names.map(()=>0);
  for(let epoch=0;epoch<200;epoch++){
    const g=w.map(x=>-x*lambda);
    for(const {rows} of set){
      const s=rows.map(r=>dot(r.v,w)),best=Math.max(...s);
      const e=s.map(x=>Math.exp(x-best)),total=e.reduce((a,b)=>a+b,0);
      const n=rows.filter(r=>r.correct).length;
      rows.forEach((r,i)=>{
        const err=(r.correct?1/n:0)-e[i]/total;
        for(let j=0;j<w.length;j++)g[j]+=err*r.v[j];
      });
    }
    w=w.map((v,j)=>v+.45*g[j]/set.length);
  }
  return w.map(x=>Math.round(x*100)/100);
}
const used=data.filter(d=>d.train&&d.rows.length>1&&d.rows.some(r=>r.correct));
const w=fit(used,4);
console.log(used.length,JSON.stringify(Object.fromEntries(names.map((k,i)=>[k,w[i]]))));
for(const mix of [0,.25,.5,.75,1]){
const scores={};
for(const d of data){
 const name=d.train?'fit':d.group;
 const t=scores[name]??=[0,0];t[1]++;
 const score=r=>r.base*(1-mix)+mix*dot(r.v,w)*4;
 if(d.rows.slice().sort((a,b)=>score(b)-score(a))[0]?.correct)t[0]++;
}
console.log(mix,scores);
}
if(process.argv.includes('--save'))require('fs').writeFileSync('weights.js','const HandWeights='+JSON.stringify(Object.fromEntries(names.map((k,i)=>[k,w[i]])),null,2)+';\nif(typeof module!=="undefined")module.exports=HandWeights;\n');
