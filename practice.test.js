const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('./practice'), D=require('./drills'), M=require('./engine'), S=require('./score');
const blank=()=>({difficulty:'Auto',skills:{},missed:[],history:{}});
let seed=2026;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
test('each skill adapts independently, ignoring retries and manual practice',()=>{
  const data=blank();
  function round(level,hits){
    for(let i=0;i<5;i++)P.record(data,{topic:'fu',level,prompt:String(i)},i<hits,'2026-12-31',false);
  }
  round(0,4);
  assert.equal(P.level(data,'fu'),1);
  assert.equal(P.level(data,'score'),0);
  data.difficulty='Advanced';round(1,0);
  assert.equal(P.level(data,'score'),2);
  data.difficulty='Auto';
  assert.equal(P.level(data,'fu'),1);
  round(1,5);assert.equal(P.level(data,'fu'),2);
  round(2,2);assert.equal(P.level(data,'fu'),1);
});
test('legacy mistakes, calendar intervals, reset and graduation',()=>{
  const data=blank(),q=D.generate('rules',random,3);
  data.missed=[q];
  assert.equal(P.due(data,'2026-12-31').length,1);
  P.record(data,q,true,'2026-12-31',true);
  assert.equal(data.missed[0].due,'2027-01-01');
  assert.equal(P.due(data,'2026-12-31').length,0);
  P.record(data,q,false,'2027-01-01',true);
  assert.equal(data.missed[0].stage,0);
  for(const d of ['2027-01-01','2027-01-02','2027-01-05','2027-01-12','2027-01-26']){
    assert.equal(data.missed[0].due,d);
    P.record(data,q,true,d,true);
  }
  assert.deepEqual(data.missed,[]);
});
test('five distinct questions per session with history across sessions',()=>{
  const data=blank();
  for(const k in D.topics){
    for(let n=0;n<3;n++){
      const used=new Set();
      for(let i=0;i<5;i++)P.fresh(data,k,random,i,used);
      assert.equal(used.size,5);
    }
    assert.equal(data.history[k].length,15);
  }
});
test('all levels generate legal hands, exact waits and scoreable questions',()=>{
  for(const topic in D.topics)for(let level=0;level<3;level++)for(let i=0;i<25;i++){
    const q=D.generate(topic,random,i,level);
    assert.ok(q.answers.length&&q.answers.every(t=>q.choices.includes(t)));
    const tiles=[...(q.hand||[]),...(q.indicator||[]),...(q.win!=null?[q.win]:[])];
    M.counts(tiles);
    if(topic==='waits'){
      const c=M.counts(q.hand);
      assert.deepEqual(q.answers,M.types.filter(t=>c[t]<4&&M.distance(M.counts([...q.hand,t]))===-1));
    }
    if(topic==='fu'||topic==='yaku'){
      const r=S.score({hand:tiles,seat:28,tsumo:q.note.includes('Tsumo'),riichi:topic==='fu'});
      assert.ok(r.valid);
      if(topic==='fu')assert.equal(q.answers[0],String(r.fu));
      else assert.deepEqual(q.choices.filter(x=>r.yaku.some(y=>y.name===x)),q.answers);
    }
  }
});

test('duplicate review cannot advance early',()=>{
  const d=blank(),q={topic:'rules',prompt:'A',level:0};
  d.missed=[q];
  for(let i=0;i<2;i++)P.record(d,q,true,'2026-01-01',true);
  assert.equal(d.missed[0].stage,1);
  assert.equal(P.level(d,'rules'),0);
});
test('graduated questions refresh cooldown',()=>{
  const d=blank(),q={topic:'rules',prompt:'A',stage:4};
  d.missed=[q];
  P.record(d,q,true,'2026-01-01',true);
  assert.deepEqual(d.history.rules,[P.key(q)]);
});
