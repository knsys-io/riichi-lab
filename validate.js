// Independent complete-hand oracle. No engine shanten tables or scorer.
const M=require('./engine'),D=require('./decision'),fs=require('node:fs');
function complete(hand){
  const c=Array(34).fill(0);
  for(const t of hand)c[t]++;
  if(c.filter(n=>n===2).length===7)return true;
  if(c.every((n,i)=>i>=27||i%9===0||i%9===8?n>0:n===0))return true;
  function solve(pair){
    const i=c.findIndex(Boolean);
    if(i<0)return pair;
    const run=i<27&&i%9<7&&c[i+1]&&c[i+2];
    const ways=[];
    if(!pair&&c[i]>=2)ways.push([i,i]);
    if(c[i]>=3)ways.push([i,i,i]);
    if(run)ways.push([i,i+1,i+2]);
    return ways.some(a=>{
      a.forEach(t=>c[t]--);const ok=solve(pair||a.length===2);a.forEach(t=>c[t]++);return ok;
    });
  }
  return solve(false);
}
let seed=0x4da6c;
const rand=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*n/4294967296);
const sorted=h=>h.slice().sort((a,b)=>a-b).join('.');
const known=new Set([...require('./community'),...require('./puzzles')].flat().filter(q=>q.h).map(q=>sorted(M.parse(q.h).map(M.base))));
const results={hands:0,choices:0,errors:[],balancedWidest:0,alternatives:[]};
while(results.hands<500){
  const p=rand(34),h=[p,p];
  for(let i=0;i<4;i++){
    const t=rand(34),s=9*rand(3)+rand(7);
    h.push(...(rand(4)?[s,s+1,s+2]:[t,t,t]));
  }
  h[rand(14)]=rand(34);
  if(h.some(t=>h.filter(x=>x===t).length>4)||known.has(sorted(h))||complete(h))continue;
  known.add(sorted(h));
  const state={hand:h,own:[],melds:[],extra:[],indicators:[],opponents:[1,2,3].map(()=>({river:[]}))};
  const rows=D.evaluate(state),score=new Map();
  for(const t of new Set(h)){
    const hand=h.slice();hand.splice(hand.indexOf(t),1);
    const valid=M.types.filter(x=>hand.filter(z=>z===x).length<4&&complete(hand.concat(x)));
    const copies=valid.reduce((n,x)=>n+4-h.filter(z=>z===x).length,0);
    score.set(t,copies);results.choices++;
    const r=rows.find(a=>a.tile===t);
    if(!r||(!r.shanten)!==!!valid.length||valid.length&&(copies!==r.ukeire||valid.includes(t)!==r.furiten||String(r.draws.map(x=>x.tile))!==String(valid.filter(x=>h.filter(z=>z===x).length<4))))results.errors.push({h,t,valid,copies});
  }
  results.hands++;
  const best=Math.max(...score.values());
  if(score.get(M.rank(rows,'Balanced',false)[0].tile)===best)results.balancedWidest++;
  else {const a=M.rank(rows,'Balanced',false)[0],b=M.rank(rows,'Efficiency',false)[0];results.alternatives.push({hand:h.map(M.code),reason:D.compare(a,b),waits:[a,b].map(r=>[r.ukeire,r.plan.wait?.points,r.plan.wait?.ron])});}
  if(score.get(M.rank(rows,'Efficiency',false)[0].tile)!==best)results.errors.push({h,best});
}
console.log(results.hands,results.choices,results.errors.length,results.balancedWidest);
fs.writeFileSync('validation.json',JSON.stringify(results,null,2));
if(results.errors.length)process.exitCode=1;
