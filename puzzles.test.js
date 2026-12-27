const test=require('node:test'),assert=require('node:assert/strict');
const PuzzleBank=require('./puzzles'),M=require('./engine'),Decision=require('./decision');
const WWYD=require('node:vm').runInNewContext(require('node:fs').readFileSync('wwyd.js','utf8')+'\nWWYD',
  {PuzzleBank,M,Decision,seats:[0,1,2],river:()=>({river:[]})});

test('every book problem has a unique ID, a legal tile count and selectable answers',()=>{
  assert.deepEqual(PuzzleBank.map(b=>b.length),[152,115]);
  const all=PuzzleBank.flat();
  assert.equal(new Set(all.map(q=>q.id)).size,all.length);
  for(const q of all){
    const {s,answers,opts}=WWYD.solve(q);
    assert.equal(s.hand.length+3*s.melds.length,opts?14:13,q.id);
    assert.ok(M.counts(s.hand.concat(s.melds.flat(),s.indicators)).every(n=>n<=4),q.id);
    assert.ok(answers.length>0,q.id);
    for(const t of answers)assert.ok(opts?opts.some(a=>a.tile===t):M.types.includes(t),q.id);
  }
});
test('improving draw exercises count unseen copies',()=>{
  for(const [i,id] of ['63A','63B','63C'].entries()){
    assert.equal(WWYD.solve(PuzzleBank[0].find(q=>q.id===id)).copies,[39,25,43][i]);
  }
});
