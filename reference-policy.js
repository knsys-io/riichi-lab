// Offline reference policy for closed, 14-tile positions. No Decision,
// learned weights, puzzle answers, or coach-generated candidate pruning.
const M=require('./engine'),S=require('./score');
const assert=require('node:assert/strict');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const without=(xs,t)=>{const h=xs.slice();h.splice(h.indexOf(t),1);return h;};
function compare(a,b){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
  return 0;
}
function best(rows){
  const top=rows.reduce((a,b)=>compare(a.key,b.key)>=0?a:b);
  return rows.filter(r=>compare(r.key,top.key)===0);
}
function label({category,state:s}){
  assert.equal(s.hand.length,14);
  assert.equal(s.melds.length,0);
  const left=Array(37).fill(0);
  for(const t of M.wall(s.aka))left[t]++;
  for(const t of [...s.hand,...s.own,...s.indicators,...s.extra,...s.opponents.flatMap(o=>o.river)])
    assert.ok(--left[t]>=0);
  assert.deepEqual(left,M.remaining(s));
  const pool=M.physical.filter(t=>left[t]),N=sum(left),pairs=N*(N-1);
  const dist=h=>M.distance(M.counts(h));
  const value=category==='value',defense=category==='defense';
  const threats=s.opponents.filter(o=>o.riichi);
  const protect=defense&&s.scores[0]>Math.max(...s.scores.slice(1));
  const dora=s.indicators.map(M.dora);
  const bonus=h=>sum(h.map(t=>Number(M.red(t))+dora.filter(x=>x===M.base(t)).length));
  const win=(h,x)=>{
    if(!value)return 0;
    const score=S.score({hand:h.concat(x),seat:s.seat,round:s.round,indicators:s.indicators,tsumo:true});
    assert.ok(score?.valid);
    return score.payment.total;
  };
  const candidates=[...new Set(s.hand)].map(tile=>{
    const hand=without(s.hand,tile),n=dist(hand);
    const safe=defense&&threats.length>0&&threats.every(o=>o.river.some(x=>M.base(x)===M.base(tile)));
    return {tile,hand,n,prefix:protect?[+safe,-n]:[-n,+safe]};
  });
  // Eliminate only lexicographically dominated prefixes. The chase policy
  // prioritizes distance, while the leader prioritizes known safe discards.
  const viable=best(candidates.map(c=>({...c,key:c.prefix})));
  const rows=viable.map(({tile,hand,n,prefix})=>{
    let progress=0,payment=0,first=0,mass=0;
    for(const x of pool){
      const drawn=hand.concat(x),d=dist(drawn);
      const ways=left[x]*(N-1);
      mass+=ways;
      if(d<n)first+=left[x];
      if(d===-1){
        progress+=ways;payment+=ways*win(hand,x);
        continue;
      }
      // Commit to one discard after x, before observing the second draw.
      let bestOuts=-1,bestPay=0;
      for(const z of new Set(drawn)){
        const kept=without(drawn,z),c=M.counts(kept);
        if(M.distance(c)!==d)continue;
        let outs=0,pay=0;
        for(const y of pool){
          const copies=left[y]-Number(x===y);
          if(!copies)continue;
          const k=M.base(y);c[k]++;
          const next=M.distance(c);c[k]--;
          if(next<d)outs+=copies;
          if(next===-1)pay+=copies*win(kept,y);
        }
        if(value&&pay!==bestPay?pay>bestPay:outs>bestOuts){
          bestOuts=outs;bestPay=pay;
        }
      }
      assert.ok(bestOuts>=0&&bestOuts<N);
      progress+=left[x]*((n-d)*(N-1)+bestOuts);
      payment+=left[x]*bestPay;
    }
    assert.equal(mass,pairs);
    assert.ok(progress>=first*(N-1)&&progress<=2*pairs);
    const key=prefix.concat(value?[payment,progress,bonus(hand),first]:[progress,first]);
    return {tile,key};
  });
  const winners=best(rows);
  return {answers:winners.map(r=>r.tile).sort(M.compare),key:winners[0].key,pairs};
}
module.exports={compare,best,label};
