const test=require('node:test'),assert=require('node:assert/strict'),M=require('./engine'),Decision=require('./decision');
const CommunityBank=require('./community'),PuzzleBank=require('./puzzles');
const WWYD=require('node:vm').runInNewContext(require('node:fs').readFileSync('wwyd.js','utf8')+'\nWWYD',
  {CommunityBank,PuzzleBank,M,Decision,seats:[0,1,2],river:()=>({river:[]})});

test('02A preserves 8p and does not infer safety from blank rivers',()=>{
  const {opts}=WWYD.solve(PuzzleBank[0][1]);
  const [best,second]=M.rank(opts,'Balanced',false);
  assert.equal(M.code(best.tile),'4p');
  assert.equal(M.code(second.tile),'9p');
  assert.equal(best.plan.cost,0);
  assert.deepEqual(Decision.backfire(second,best),{lost:[{tile:16,left:4}],gained:[],loss:4,gain:0});
  const s={hand:M.parse('45m2344779p23367s'),extra:M.parse('88p'),own:[],opponents:[{river:[]}]};
  const rows=M.analyze(s);
  assert.equal(Decision.backfire(rows.find(r=>r.tile===17),rows.find(r=>r.tile===12)).loss,2);
});
test('community coverage, source links and simulation data',()=>{
  const records=CommunityBank.flat();
  assert.equal(new Set(records.map(q=>q.id)).size,1362);
  assert.equal(records.filter(q=>q.ep&&q.py).length,1113);
  assert.equal(records.filter(q=>q.naga).length,36);
  assert.equal(new Set(records.flatMap(q=>q.dates||(!q.py?[q.id]:[]))).size,786);
});
test('all community positions solve with selectable source moves',()=>{
  for(const q of CommunityBank.flat()){
    const {s,answers,opts}=WWYD.solve(q);
    const h=s.hand.slice();
    if(q.calls){
      const [type,tiles]=q.calls[q.correct];
      assert.equal(type,q.action);
      for(const t of M.parse(tiles.join(''))){
        assert.ok(h.includes(t),q.id);h.splice(h.indexOf(t),1);
      }
    }else assert.ok(opts.length,q.id);
    if(q.action!=='skip')assert.ok(answers.length,q.id);
    for(const t of answers){
      assert.ok(h.includes(t),q.id);
      if(q.action==='riichi')assert.ok(q.riichi.includes(M.code(t)),q.id);
    }
  }
});
