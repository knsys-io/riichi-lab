const test=require('node:test'),assert=require('node:assert/strict');
const H=require('./heldout'),M=require('./engine'),D=require('./decision');
const data=H.banks.slice(2,4).flat();
const cuts=H.baselines(data);
const row=(shanten,...tiles)=>({shanten,draws:tiles.map(tile=>({tile,left:1}))});

test('canonical key is invariant under suit permutations and hand order',()=>{
  assert.equal(H.canonical('124m557p22s17z'),H.canonical('71z22p421s755m'));
});
test('canonical key normalizes red fives in all suits',()=>{
  assert.equal(H.canonical('0m0p0s'),H.canonical('5m5p5s'));
});
test('honor identities and multiplicities remain distinct',()=>{
  assert.notEqual(H.canonical('11z'),H.canonical('22z'));
  assert.notEqual(H.canonical('112m'),H.canonical('122m'));
});
test('a complete suit permutation preserves suit boundaries',()=>{
  assert.notEqual(H.canonical('12m34p'),H.canonical('13m24p'));
});
test('partition uses original indices before eligibility filtering',()=>{
  const qs=Array.from({length:6},(_,i)=>({h:(i+1)+'m',answer:i===0?'?':'1m'}));
  const p=H.partition([[],[],qs,[],[]]);
  assert.deepEqual([...p.development],['2:5']);assert.equal(p.counts.fitting,4);
});
test('fit exclusion wins even when its duplicate appears first',()=>{
  const p=H.partition([[],[],[{h:'0m'},{h:'5s'}],[],[]]);
  assert.equal(p.counts.overlap,1);assert.equal(p.development.size,0);
});
test('cross-bank duplicate priority is stable',()=>{
  const input=[[{h:'1m'}],[],[{h:'1p'}],[],[{h:'1s'}]];
  assert.deepEqual([...H.partition(input).development],['2:0']);
  assert.equal(H.partition(input).counts.duplicate,2);
});
test('real development partition excludes all fit patterns and specialized exercises',()=>{
  const {counts,development}=H.partition();
  assert.equal(counts.excluded,75);assert.equal(counts.fitting,890);assert.equal(development.size,628);
  const seen=new Set();
  H.banks.forEach((bank,j)=>bank.forEach((q,i)=>{
    if(H.fitting(j,i)&&H.eligible(q))seen.add(H.canonical(q.h));
  }));
  for(const id of development){
    const [j,i]=id.split(':'),q=H.banks[j][i],key=H.canonical(q.h);
    assert.ok(H.eligible(q)&&!seen.has(key));seen.add(key);
  }
});

test('strict subset is directional',()=>{
  const a=row(1,4),b=row(1,4,5);
  assert.equal(H.classify(a,b),'strictSubset');assert.equal(H.classify(b,a),'strictSuperset');
});
test('exchanged draws retain physical red-five identity',()=>{
  assert.equal(H.classify(row(2,4,8),row(2,34,8)),'exchanged');
});
test('same acceptance, different shanten and unmapped references are separate',()=>{
  assert.equal(H.classify(row(2,1),row(2,1)),'sameDraws');
  assert.equal(H.classify(row(1,1),row(2,2)),'differentShanten');
  assert.equal(H.classify(row(1,1),undefined),'unmapped');
});
test('external model ties and honor codes are accepted',()=>{
  const scores=[['E',5],['0p',5],['5p',3]];
  assert.equal(H.outcome(scores,'1z'),true);assert.equal(H.outcome(scores,'0p'),true);
  assert.equal(H.outcome(scores,'5p'),false);
});
test('absent candidates are missing, not incorrect',()=>{
  assert.equal(H.outcome([['5p',1]],'0p'),null);assert.equal(H.outcome([],'5m'),null);
});
test('only shared coverage contributes to paired gains and losses',()=>{
  assert.deepEqual(H.paired([true,false,true,null,false,null],[false,true,true,true,null,null]),
    {n:3,before:2,after:2,gains:1,losses:1,added:1,dropped:1,missing:1});
});
test('unaligned or changed corpora fail closed',()=>{
  assert.throws(()=>H.paired([true],[]),/length/);
  assert.throws(()=>H.baselines(data.slice().reverse()),/corpus/);
  const bad=structuredClone(require('./heldout-baselines.json'));
  bad.cuts['v1.1'][0]='invalid';
  assert.throws(()=>H.baselines(data,bad),/Invalid baseline discard/);
});
test('historical paired regression is one net loss on 934 shared positions',()=>{
  const [[old,a],[current,b]]=cuts;
  assert.deepEqual([old,current],['v1.1','v1.4.1']);
  assert.deepEqual(H.paired(a,b),{n:934,before:554,after:553,gains:3,losses:4,added:3,dropped:0,missing:176});
});
test('published Epsilon counts retain their original denominators',()=>{
  assert.deepEqual(cuts.map(([,x])=>[x.filter(Boolean).length,x.filter(v=>v!==null).length]),[[554,934],[553,937]]);
});

const small={shape:5,efficiency:5,value:5,defense:5};
const sample=H.generate(42,small);
test('generator reproduces fixed seeds and varies across seeds',()=>{
  assert.deepEqual(H.generate(42,small),sample);
  assert.notDeepEqual(H.generate(43,small),sample);
});
test('generator rejects invalid seeds and quotas',()=>{
  assert.throws(()=>H.generate(-1,small));assert.throws(()=>H.generate(1,{shape:151}));
});
test('generated hands are disjoint from source hands and each other',()=>{
  const known=H.knownHands();
  for(const {state} of sample){
    const key=H.canonical(state.hand);assert.ok(!known.has(key));known.add(key);
    assert.equal(state.hand.length,14);M.visibility(state);
  }
});
test('reserved final split is stratified by category',()=>{
  for(const name of Object.keys(small)){
    const rows=sample.filter(x=>x.category===name);
    assert.equal(rows.length,5);assert.equal(rows.filter(x=>x.split==='final').length,1);
  }
});
test('shape and efficiency positions use the intended distance ranges',()=>{
  for(const {category,state} of sample){
    const n=M.distance(M.counts(state.hand));
    if(category==='shape')assert.ok(n>=2&&n<=3);
    if(category==='efficiency')assert.ok(n>=1&&n<=2);
  }
});
test('value category contains a physical bonus tile',()=>{
  for(const {category,state:s} of sample)if(category==='value')
    assert.ok(s.hand.some(t=>M.red(t)||M.base(t)===M.dora(s.indicators[0])));
});
test('defense samples isolate riichi pressure and both placement objectives',()=>{
  const threats=sample.filter(x=>x.category==='defense').map(x=>D.table(x.state));
  assert.ok(threats.every(t=>t.pressure===1));assert.ok(threats.some(t=>t.protect)&&threats.some(t=>t.chase));
  for(const x of sample)if(x.category!=='defense')assert.equal(D.table(x.state).pressure,0);
});

// Audit examples are source-bank development probes, never the seeded final slice.
function probe(id){
  const q=H.banks.flat().find(x=>x.id===id);
  const s={hand:M.parse(q.h),indicators:M.parse(q.ind),seat:27+'ESWN'.indexOf(q.seat),
    round:q.round==='South 4'?28:27,remaining:70-4*(q.turn-1)-'ESWN'.indexOf(q.seat)-1,
    allowComplete:true,own:[],melds:[],extra:[],opponents:[0,1,2].map(()=>({river:[]}))};
  const rows=M.rank(D.evaluate(s),'Balanced',false);
  return {s,best:rows[0],ref:rows.find(r=>r.tile===M.parse(q.answer)[0]),rows};
}
test('Development dora probe releases a bonus for higher payment and broader acceptance',()=>{
  const {best,ref,rows}=probe('301-54');
  assert.equal(best,ref);assert.equal(best.bonus,1);
  assert.ok(rows.some(r=>r.plan.finalistPenalty>0&&r.plan.finalistPenalty<=1&&
    H.classify(r,ref)==='strictSubset'&&r.plan.future.points<=ref.plan.future.points));
});
test('Development red-five probe retains value when releasing it adds danger',()=>{
  const {best,ref}=probe('nanikiru-2007');
  assert.ok(M.red(ref.tile));assert.ok(ref.danger>best.danger);
  assert.equal(best.plan.finalistPenalty,0);
});
test('Development exchanged-draw probe preserves the wider follow-up wait',()=>{
  const {best,ref,rows}=probe('nanikiru-3538');
  assert.equal(best,ref);assert.equal(best.plan.finalistPenalty,0);
  assert.ok(rows.some(r=>H.classify(r,best)==='exchanged'&&r.plan.future.after+1<best.plan.future.after));
});

test('Development six-block trim earns bounded credit for a live three-sided upgrade',()=>{
  const {ref,rows}=probe('2026-09-29');
  assert.equal(ref.plan.inventory.before.blocks,6);
  assert.equal(ref.plan.inventory.after.blocks,5);
  assert.ok(ref.plan.flexibility.trim&&ref.plan.flexibility.triple>0);
  assert.ok(ref.plan.flexibility.bonus>0&&ref.plan.flexibility.bonus<=1);
  assert.ok(rows.filter(r=>r.plan.flexibility).length<=3);
});
test('Development overlapping-block comparison credits productive non-improving copies',()=>{
  const {ref,rows}=probe('2026-07-09');
  assert.ok(ref.plan.flexibility.copies>0);
  assert.ok(ref.plan.flexibility.bonus>0);
  assert.ok(rows.every(r=>(r.plan.flexibility?.bonus||0)<=1));
});
test('Development shape comparison preserves both Phase 2 gains and red-five safety',()=>{
  for(const id of ['301-54','nanikiru-3538']){
    const {best,ref}=probe(id);assert.equal(best,ref);
  }
  const {best,ref}=probe('nanikiru-2007');
  assert.ok(best.danger<ref.danger);assert.ok(!ref.plan.flexibility?.bonus);
});

test('Development shape credit can only restore an existing tie-break',()=>{
  for(const id of ['2026-07-09','2026-09-29']){
    const {rows}=probe(id);
    for(const r of rows){
      const p=r.plan,u=p.flexibility;
      if(!u?.bonus)continue;
      const baseline=structuredClone(rows);
      for(const b of baseline){
        b.plan.rating+=b.plan.finalistPenalty+(b.plan.flexibility?.bonus||0);
        b.plan.finalistPenalty=0;
      }
      D.compareFinalists(baseline,{remaining:40},r.shanten);
      const original=baseline.find(b=>b.tile===r.tile).plan.finalistPenalty;
      assert.ok(p.finalistPenalty>=0&&Math.abs(original-p.finalistPenalty-u.bonus)<1e-9);
    }
  }
});
const Audit=require('./ablation');
for(const id of ['301-54','nanikiru-3538','2026-07-09','2026-09-29']){
  test('Calibration audit preserves recovered recommendation '+id,()=>{
    const {s,rows,best,ref}=probe(id);
    assert.equal(best,ref);
    assert.equal(Audit.compare(s,rows).bounded.tile,ref.tile);
  });
}
test('Calibration audit isolates river-only, late, threat and final placement contexts',()=>{
  const {s,rows}=probe('2026-07-09');
  for(const patch of [{remaining:10},{own:[0]},{opponents:[{river:[0]},{river:[]},{river:[]}]},
    {opponents:[{river:[],riichi:true},{river:[]},{river:[]}]},
    {final:true,scores:[30000,25000,24000,21000]},{final:true,scores:[21000,25000,24000,30000]}]){
    const result=Audit.compare({...s,...patch},rows);
    assert.equal(result.half,result.baseline);assert.equal(result.bounded,result.baseline);
  }
});
test('Calibration audit checks separate seeded threat and placement samples',()=>{
  const report=Audit.threats(5);
  assert.equal(report.hands,4);assert.equal(report.checked,12);
  assert.equal(report.changed,0);assert.ok(report.safe>0);
});
