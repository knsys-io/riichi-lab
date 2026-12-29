'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const B=require('./defense-benchmark');
const M=require('./engine');
const H=require('./heldout');
const baseline=require('./defense-baselines.json');
const all=process.env.CHECK_ALL_DEFENSE_INPUTS==='1';
const inputs=all?'all':'dev';
const positions=B.generate(B.seed,inputs);
const group=category=>positions.filter(x=>x.category===category);
const dev=positions.filter(x=>x.split==='dev');
const reserved=positions.filter(x=>x.split==='reserved');
const visibleIn=(x,t)=>x.some(v=>M.base(v)===t);
const quiet={river:[],passed:[],riichi:true};

test('defensive positions have unique IDs and reproducible seeded inputs',()=>{
  assert.equal(positions.length,all?300:240);
  assert.equal(new Set(positions.map(p=>p.id)).size,positions.length);
  assert.equal(B.digest(B.generate(B.seed,inputs)),B.digest(positions));
});
test('alternate seeds change the sample and invalid seeds are rejected',()=>{
  assert.notEqual(B.digest(B.generate(42,inputs)),B.digest(positions));
  for(const n of [-1,2**32,0.5,'42'])assert.throws(()=>B.generate(n),/uint32/);
});
test('six strata each contain 40 development boards and isolate reserved inputs',()=>{
  assert.equal(B.categories.length,6);
  for(const k of B.categories){
    assert.equal(dev.filter(p=>p.category===k).length,40);
    assert.equal(reserved.filter(p=>p.category===k).length,all?10:0);
  }
});
test('canonical shapes do not cross splits or reuse the puzzle pool',()=>{
  const known=H.knownHands(),seen=new Map();
  for(const {state,split,category} of positions){
    const key=H.canonical(state.hand);
    assert.ok(!known.has(key));
    if(seen.has(key)){
      assert.equal(category,'placement');
      assert.equal(seen.get(key),split);
    }
    seen.set(key,split);
  }
  assert.equal(seen.size,all?275:220);
});
test('all physical tiles including red fives respect a single wall',()=>{
  let reds=0;
  for(const {state:s} of positions){
    const wall=M.wall(true);
    for(const t of [...s.hand,...s.rivers,...s.extra,...s.indicators]){
      const i=wall.indexOf(t);
      assert.notEqual(i,-1);
      wall.splice(i,1);
      if(M.red(t))reds++;
    }
    assert.equal(wall.length,s.remaining+13+39-s.extra.length);
  }
  assert.ok(reds>0);
});
test('public inputs have legal discard size, no win or hidden hands',()=>{
  for(const {state:s} of positions){
    assert.equal(s.hand.length,14);
    assert.ok(M.distance(M.counts(s.hand))>=0);
    assert.ok(s.opponents.every(o=>!o.hand&&!o.waits));
    assert.ok(!s.wall&&!s.dead);
  }
});
test('riichi sticks, scores and turn accounting balance',()=>{
  for(const {state:s} of positions){
    assert.equal(s.scores.reduce((n,x)=>n+x,0)+s.sticks*1000,100000);
    assert.equal(s.sticks,s.opponents.filter(o=>o.riichi).length);
    assert.equal(s.remaining+s.rivers.length,69);
    assert.deepEqual(s.opponents.map(o=>o.seat),[29,30,27]);
  }
});
test('only subsequent discards are marked as passed after riichi',()=>{
  for(const {state:s} of positions)s.opponents.forEach((o,i)=>{
    assert.deepEqual(o.passed,o.riichi?s.opponents.slice(i+1).map(x=>x.river.at(-1)):[]);
    if(o.riichi)assert.equal(o.melds.length,0);
  });
});
test('multiple threats include two and three riichi and a common safe tile',()=>{
  const counts=new Set();
  for(const {state:s} of group('multi')){
    const opponents=B.threats(s);
    counts.add(opponents.length);
    assert.ok(s.hand.some(t=>opponents.every(o=>B.safe(t,o))));
  }
  assert.deepEqual(counts,new Set([2,3]));
});
test('suspected flush shows two same-suit calls and avoids double counting',()=>{
  for(const {state:s} of group('flush')){
    const [o]=B.threats(s);
    assert.equal(o.riichi,false);
    assert.equal(o.melds.length,2);
    assert.ok(o.melds.every(M.validMeld));
    assert.deepEqual(s.extra,o.melds.flat());
    assert.equal(new Set(s.extra.map(t=>Math.floor(M.base(t)/9))).size,1);
    assert.ok(o.melds[0].includes(s.own[1])&&o.melds[1].includes(s.own[4]));
    assert.deepEqual(s.rivers,s.own.filter((_,i)=>i!==1&&i!==4).concat(s.opponents.flatMap(x=>x.river)));
  }
});
test('river probes distinguish genbutsu from suji',()=>{
  for(const {state:s,probe:p} of group('river')){
    const o=s.opponents[0];
    assert.equal(Math.abs(p.marker-p.t),3);
    assert.ok(B.safe(p.marker,o)&&B.safe(p.other,o)&&!B.safe(p.t,o));
    assert.ok(visibleIn(s.hand,p.t)&&visibleIn(s.hand,p.other));
  }
});
test('scarcity probes include complete walls and all four honor counts',()=>{
  const counts=new Set();
  for(const {state:s,probe:p} of group('scarcity')){
    assert.equal(M.visibility(s)[p.marker],p.copies);
    assert.ok(!B.safe(p.t,s.opponents[0]));
    if(p.t>=27)counts.add(p.copies);
    else {assert.equal(p.copies,4);assert.equal(Math.abs(p.t-p.marker),1);}
  }
  assert.deepEqual(counts,new Set([1,2,3,4]));
});
test('late South placement pairs change scores alone and share one split',()=>{
  const pairs=group('placement');
  for(let i=0;i<pairs.length;i+=2){
    const a=pairs[i],b=pairs[i+1];
    assert.equal(a.split,b.split);
    assert.ok(a.state.final&&a.state.round===28&&a.state.remaining<=8);
    assert.equal(Math.max(...a.state.scores),a.state.scores[0]);
    assert.equal(Math.min(...b.state.scores),b.state.scores[0]);
    assert.deepEqual({...a.state,scores:b.state.scores},b.state);
  }
});
test('conflict cases have distinct safety options but no common genbutsu',()=>{
  for(const {state:s} of group('conflict')){
    const [a,b]=B.threats(s);
    assert.ok(s.hand.some(t=>B.safe(t,a))&&s.hand.some(t=>B.safe(t,b)));
    assert.ok(!s.hand.some(t=>B.safe(t,a)&&B.safe(t,b)));
  }
});
test('red five river safety and passed-tile safety are opponent specific',()=>{
  assert.ok(B.safe(34,{...quiet,river:[4]}));
  assert.ok(B.safe(4,{...quiet,passed:[34]}));
  assert.ok(!B.safe(4,{...quiet,riichi:false,passed:[34]}));
  assert.ok(!B.safe(34,quiet));
});
test('reference discounts blocked two-sided waits without declaring suji safe',()=>{
  const visible=Array(34).fill(0),suji={...quiet,river:[3]};
  visible[0]=1;
  assert.equal(B.support(0,quiet,visible),22);
  assert.equal(B.support(0,suji,visible),6);
  visible[1]=4;
  assert.equal(B.support(0,quiet,visible),6);
  assert.equal(B.support(0,{...quiet,river:[0]},visible),0);
});
test('honor support decreases with visible copies',()=>{
  assert.deepEqual([1,2,3,4].map(n=>B.support(31,quiet,M.counts(Array(n).fill(31)))),[6,3,1,0]);
});
test('reference ignores coach risk, rating and danger fields',()=>{
  const s=dev[0].state,rows=M.analyze(s);
  const labels=B.reference(s,rows);
  for(const r of rows)Object.assign(r,{danger:999,risks:[],plan:{rating:-99}});
  assert.deepEqual(B.reference(s,rows),labels);
});
const row=(tile,exposure,shanten=1)=>({tile,exposure,covered:exposure===0,shanten,ukeire:10,bonus:0,furiten:false});
test('safety violations require an available all-threat safe option',()=>{
  assert.ok(B.audit([row(1,5),row(2,0,2)],1,false).violation);
  assert.ok(!B.audit([row(1,5),row(2,2)],1,false).violation);
});
test('avoidable danger requires a no-worse offensive peer',()=>{
  const a=row(1,5),b=row(2,1);
  assert.equal(B.audit([a,b],1,false).excess,4);
  for(const patch of [{shanten:2},{ukeire:9},{bonus:1},{furiten:true}]){
    assert.equal(B.audit([a,{...b,...patch}],1,false).excess,0);
  }
});
test('agreement accepts every tied minimum and rejects unavailable choices',()=>{
  const rows=[row(1,1),row(2,1),row(3,2)];
  for(const t of [1,2])assert.ok(B.audit(rows,t,false).agreement);
  assert.ok(!B.audit(rows,3,false).agreement);
  assert.throws(()=>B.audit(rows,4,false),/unavailable/);
});
test('fold screen distinguishes a protected lead from a last-place push',()=>{
  const rows=[row(1,0,2),row(2,5)];
  assert.ok(!B.audit(rows,1,false).fold);
  assert.ok(B.audit(rows,1,true).fold);
  assert.ok(B.audit(rows,2,true).agreement);
  assert.ok(B.audit([row(1,0,2),row(2,0)],1,false).fold);
});
test('baseline pins inputs and totals without reranking reserved cases',()=>{
  assert.equal(baseline.seed,B.seed);
  for(const [split,cases] of [['dev',dev],['reserved',reserved]]){
    if(!all&&split==='reserved')continue;
    const entry=baseline[split];
    assert.equal(entry.positionsHash,B.digest(cases));
    assert.equal(entry.total.positions,cases.length);
    for(const mode of ['Balanced','Defense']){
      for(const [k,v] of Object.entries(entry.total[mode])){
        assert.equal(Object.values(entry.categories).reduce((n,c)=>n+c[mode][k],0),v);
      }
    }
  }
});
const current=B.benchmark();
test('default benchmark runs the frozen development inputs only',()=>{
  assert.throws(()=>B.benchmark('unknown'),/dev/);
  assert.deepEqual(Object.keys(current),['version','engine','seed','dev']);
  assert.equal(current.dev.positionsHash,baseline.dev.positionsHash);
  assert.equal(current.dev.total.positions,240);
  // Pin every development pick separately from the immutable 3.2 baseline.
  assert.equal(current.dev.resultsHash,'0b545bf4055a59733d054891d674a7b3c6bfb0bfe6263aba6d67f3ef869a0f98');
});
test('Balanced cuts avoidable flush danger with no additional folds',()=>{
  const flush=current.dev.categories.flush.Balanced;
  assert.ok(flush.avoidableDanger<=3);
  assert.ok(flush.agreement>=24);
  assert.equal(flush.unnecessaryFolds,0);
});
test('Balanced improves overall safety without changing non-flush strata',()=>{
  const now=current.dev.total.Balanced,old=baseline.dev.total.Balanced;
  assert.ok(now.safetyViolations<=old.safetyViolations);
  assert.ok(now.avoidableDanger<=old.avoidableDanger-2);
  for(const k of B.categories)if(k!=='flush')assert.deepEqual(current.dev.categories[k].Balanced,baseline.dev.categories[k].Balanced);
  for(const k of ['lead','last','changed'])assert.deepEqual(current.dev.placement[k].Balanced,baseline.dev.placement[k].Balanced);
});
test('Defense retains Engine 3.2 outside the placement stratum',()=>{
  for(const k of B.categories)if(k!=='placement')assert.deepEqual(current.dev.categories[k].Defense,baseline.dev.categories[k].Defense);
});
test('Defense reduces placement folds while preserving agreement',()=>{
  const now=current.dev.categories.placement.Defense;
  assert.ok(now.unnecessaryFolds<=8);
  assert.ok(now.agreement>=baseline.dev.categories.placement.Defense.agreement);
});
test('Defense adds no safety violations or avoidable danger in development',()=>{
  const now=current.dev.total.Defense,old=baseline.dev.total.Defense;
  for(const key of ['safetyViolations','avoidableDanger','excessUnits'])assert.ok(now[key]<=old[key]);
  assert.ok(now.unnecessaryFolds<=old.unnecessaryFolds-4);
});
test('Phase 1 Balanced totals remain fixed through the Defense comparison',()=>{
  assert.deepEqual(current.dev.total.Balanced,{safeOptions:200,safetyViolations:71,
    avoidableDanger:8,excessUnits:28,agreement:171,unnecessaryFolds:0});
});

const fileHash=file=>require('node:crypto').createHash('sha256')
  .update(require('node:fs').readFileSync(require.resolve('./'+file))).digest('hex');
test('3.3 freezes the reference method and both ranking implementations',()=>{
  assert.equal(current.engine,'3.3');
  assert.equal(current.version,1);
  assert.equal(fileHash('defense-benchmark.js'),'d20fad449ab396e43ea12fa6fb5167001a14a268d0f8dd46573c70f9eb3e3345');
  assert.equal(fileHash('decision.js'),'ef691af9da0bd38161112008e0e08b02566f523ba917f452c4d2375de132f0fb');
  assert.equal(fileHash('engine.js'),'4b675d71de64e844f5cd582348198ecb0b5b0797cc2dc3a3ad5a72c395d4d61a');
});
test('original 3.2 defensive reference remains byte-identical',()=>{
  assert.equal(fileHash('defense-baselines.json'),'3761c8d21eb659a07496a336d2c046587b41d67a7530eee78a352e9372a2fab8');
});
test('default input generation isolates development and preserves every fifth slot',()=>{
  const cases=B.generate();
  assert.equal(B.digest(cases),baseline.dev.positionsHash);
  assert.ok(cases.every(p=>p.split==='dev'&&Number(p.id.split('/')[1])%5!==0));
  assert.throws(()=>B.benchmark('all'),/separately/);
});
test('input preflight rejects removal, reordering, relabeling and score drift',()=>{
  B.checkInputs('dev',dev);
  const first=dev[0];
  for(const bad of [dev.slice(1),dev.slice().reverse(),[{...first,split:'invalid'},...dev.slice(1)],
    [{...first,state:{...first.state,honba:1}},...dev.slice(1)]]){
    assert.throws(()=>B.checkInputs('dev',bad),/before ranking/);
  }
});
test('3.3 totals reconcile across all strata and paired placement roles',()=>{
  const {total,categories,placement}=current.dev;
  for(const mode of ['Balanced','Defense']){
    for(const [k,n] of Object.entries(total[mode])){
      assert.equal(Object.values(categories).reduce((sum,c)=>sum+c[mode][k],0),n);
      assert.equal(placement.lead[mode][k]+placement.last[mode][k],categories.placement[mode][k]);
    }
    assert.equal(total[mode].safeOptions,200);
  }
  assert.deepEqual(placement.changed,{Balanced:2,Defense:2});
});
test('Balanced flush adjustment changes only one live peer per eligible board',()=>{
  // Run the same source with just the final preference call removed in memory.
  const source=require('node:fs').readFileSync(require.resolve('./decision'),'utf8');
  const without=source.replace('preferFlushSafety(s,t,ordered);','');
  assert.notEqual(source,without);
  const prior=require('node:vm').runInNewContext(without+'\nDecision',{module:{exports:{}},require});
  const D=require('./decision');
  let changes=0;
  for(const {state:s} of dev.filter(p=>p.category==='flush')){
    const before=structuredClone(prior.evaluate(s)),after=D.evaluate(s);
    const [lead]=M.rank(before,'Balanced'),[winner]=M.rank(after,'Balanced');
    if(lead.tile!==winner.tile){
      const threat=B.threats(s)[0];
      assert.ok(!B.safe(lead.tile,threat)&&B.safe(winner.tile,threat));
      const peer=before.find(r=>r.tile===winner.tile);
      assert.ok(peer.plan.rating>lead.plan.rating-1&&!peer.plan.dead);
      assert.ok(peer.shanten===lead.shanten&&peer.ukeire>=lead.ukeire&&
        peer.bonus<=lead.bonus&&Number(peer.furiten)<=Number(lead.furiten));
      peer.plan.rating+=1;
      changes++;
    }
    assert.deepEqual(before,after);
  }
  assert.equal(changes,2);
});
test('Defense promotions preserve all-threat coverage and the original danger cap',()=>{
  const D=require('./decision');
  let promotions=0;
  for(const {state:s} of dev.filter(p=>p.category==='placement')){
    const rows=D.evaluate(s),[pick]=M.rank(rows,'Defense');
    const [safe]=M.rank(rows.map(({plan,...row})=>row),'Defense');
    if(safe.tile===pick.tile)continue;
    assert.ok(B.threats(s).every(o=>B.safe(safe.tile,o)&&B.safe(pick.tile,o)));
    assert.ok(pick.danger-safe.danger<=(pick.plan.protect?5:15));
    assert.ok(pick.shanten<safe.shanten&&pick.ukeire>0&&!pick.plan.dead&&!pick.furiten&&pick.bonus<=safe.bonus);
    promotions++;
  }
  assert.equal(promotions,4);
});
test('ranked outcomes ignore position identifiers, categories, roles and probes',()=>{
  for(const category of B.categories){
    const p=dev.find(x=>x.category===category);
    const changed={...p,id:'unrelated',category:'unknown',role:'unknown',probe:null};
    assert.deepEqual(B.evaluate(changed),B.evaluate(p));
  }
});
