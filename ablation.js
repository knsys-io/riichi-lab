// Offline sensitivity analysis. Run with node ablation.js. Keep all search,
// value, danger and finalist terms fixed and vary only the final fitted margin.
const M=require('./engine'),D=require('./decision'),H=require('./heldout');

function relief(lead,other){
  const a=lead.plan,b=other.plan,f=a.future,g=b.future;
  const edge=(a.adjustment||0)-(b.adjustment||0),gap=a.rating-b.rating;
  if(gap<0||gap>=edge||gap>=1||!f||!g||lead.shanten<=0||other.shanten!==lead.shanten||
     lead.furiten||other.furiten||a.dead||b.dead||a.reshape||b.reshape||
     other.danger>lead.danger||b.cost>a.cost||b.kept<a.kept||b.lost>a.lost||
     g.points<f.points||g.after<f.after||g.advancePairs<f.advancePairs||
     g.twicePairs<f.twicePairs||other.ukeire<lead.ukeire)return 0;
  // Do not undo a flexible continuation or a more accessible scoring route.
  const routes=p=>Math.max(0,...p.goals.filter(x=>x.steps<=lead.shanten).map(x=>x.han));
  if(a.flexibility?.bonus||routes(a)>routes(b))return 0;
  const shape=other.ukeire>=lead.ukeire+4&&g.twicePairs>f.twicePairs;
  const payment=f.points>0&&g.points>=1.2*f.points;
  return shape||payment?Math.min(1,edge/2):0;
}

function quiet(s){
  const t=D.table(s);
  return t.remaining>=12&&!t.pressure&&!s.final&&!s.own.length&&!s.rivers?.length&&
    !s.opponents.some(o=>o.river.length||o.passed?.length||o.melds?.length);
}
function compare(s,rows){
  const baseline=M.rank(rows,'Balanced',false)[0];
  if(!quiet(s))
    return {baseline,half:baseline,bounded:baseline};
  const pick=change=>{
    const candidates=rows.map(r=>({...r,plan:{...r.plan,rating:r.plan.rating+change(r)}}));
    const best=M.rank(candidates,'Balanced',false)[0];
    return rows.find(r=>r.tile===best.tile);
  };
  return {baseline,half:pick(r=>-(r.plan.adjustment||0)/2),bounded:pick(r=>relief(baseline,r))};
}

// Different seed and defense-only stream. Never open the reserved 500-hand
// benchmark. Count safety against the declaring player's river independently.
function threats(count=100){
  const report={hands:0,checked:0,changed:0,safe:0,available:0,protect:0,chase:0};
  for(const {state:s,split} of H.generate(0xdef314,{defense:count})){
    if(split!=='development')continue;
    report.hands++;
    const river=s.opponents[2].river.map(M.base);
    if(s.hand.some(t=>river.includes(M.base(t))))report.available++;
    for(const context of [{final:false},{scores:[30000,27000,22000,20000]},{scores:[20000,27000,22000,30000]}]){
      const position={...s,...context};
      const {baseline,half,bounded}=compare(position,D.evaluate(position));
      report.checked++;
      if(half!==baseline||bounded!==baseline)report.changed++;
      if(river.includes(M.base(baseline.tile))){
        report.safe++;
        if(baseline.plan.protect)report.protect++;
        if(baseline.plan.chase)report.chase++;
      }
    }
  }
  return report;
}

function audit(){
  const W=require('node:vm').runInNewContext(require('node:fs').readFileSync('wwyd.js','utf8')+'\nWWYD',
    {M,Decision:D,PuzzleBank:require('./puzzles'),CommunityBank:require('./community'),seats:[0,1,2],river:()=>({river:[]})});
  const {development}=H.partition();
  const stats=()=>({source:0,validation:0,dev:0,mjg:0,strict:0,changed:0,gains:0,losses:0,ep:[]});
  const runs={baseline:stats(),half:stats(),bounded:stats()};
  let boundedCandidates=0;
  const totals={source:0,validation:0,dev:0,mjg:0};
  H.banks.forEach((bank,j)=>bank.forEach((q,i)=>{
    if(!H.eligible(q))return;
    const {s,opts,answers}=W.solve(q),picks=compare(s,opts);
    if(quiet(s))
      boundedCandidates+=Number(opts.some(r=>relief(picks.baseline,r)>0));
    const reference=M.rank(opts,'Balanced',false).find(r=>answers.includes(r.tile));
    const keys=['source'];
    if((j===2||j===3)&&!H.fitting(j,i))keys.push('validation');
    if(development.has(j+':'+i))keys.push('dev');
    if(j===4)keys.push('mjg');
    for(const k of keys)totals[k]++;
    const original=answers.includes(picks.baseline.tile);
    for(const [name,r] of Object.entries(picks)){
      const out=runs[name],hit=answers.includes(r.tile);
      if(original!==hit)out[hit?'gains':'losses']++;
      if(picks.baseline.tile!==r.tile)out.changed++;
      if(hit){for(const k of keys)out[k]++;}
      else if(H.classify(r,reference)==='strictSubset')out.strict++;
      if(q.ep)out.ep.push(H.outcome(q.ep,M.code(r.tile)));
    }
  }));
  console.log('Denominators',totals,'positions with bounded relief',boundedCandidates);
  for(const [name,{ep,...metrics}] of Object.entries(runs))
    console.log(name,metrics,'paired Epsilon Prism',H.paired(runs.baseline.ep,ep));
  console.log('Defense checks',threats());
}
module.exports={compare,relief,threats};
if(require.main===module)audit();
