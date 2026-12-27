const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./engine'),Match=require('./match');
const saved={};
const A=require('node:vm').runInNewContext(require('node:fs').readFileSync('advanced.js','utf8')+'\nAdvanced',
  {M,Match,saved,statsFor:()=>({right:0,total:0})});
function rand(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
for(const k of ['speed','call','defense','reach','value','final'])test('Advanced WWYD · '+k,()=>{
  const random=rand(402);
  let q;
  for(let i=0;i<30&&!q;i++)q=A.simulate(k,random,k==='call'?true:undefined);
  assert.ok(q);
  const {g,rows,choices}=q;
  const physical=g.wall.concat(g.dead,...g.players.map(p=>p.hand.concat(p.melds.flat(),p.river.filter((_,j)=>!p.taken.includes(j)))));
  assert.deepEqual(physical.sort(M.compare),M.wall(true).sort(M.compare));
  assert.equal(g.scores.reduce((a,b)=>a+b)+g.sticks*1000,100000);
  if(k==='call'){
    assert.equal(g.phase,'react');
    assert.equal(A.grade(q,-1).ok,false);
    assert.equal(A.grade(q,choices.findIndex(a=>a.yes)).ok,true);
    return;
  }
  assert.equal(g.turn,0);
  assert.equal(g.phase,'turn');
  if(k==='defense')assert.ok(g.players.some(p=>p.riichi));
  if(k==='value')assert.ok(rows.some(r=>r.bonus!==rows[0].bonus&&r.shanten===rows[0].shanten));
  if(k==='reach')assert.ok(rows[0].declare);
  if(k==='final')assert.equal(g.round,7);
  const b=rows[0],reach=!!(b.declare&&b.plan.wait.lock);
  assert.ok(A.grade(q,b.tile,reach).ok);
  if(b.declare)assert.ok(!A.grade(q,b.tile,!reach).ok);
  for(const p of g.players.slice(1))p.hand=[];
  assert.deepEqual(Match.analyze(g,0),rows);
});
test('coach targets repeated flags and adapts after three successes',()=>{
  saved.results=[{pressure:[0,1],errors:['Risky push']}];
  assert.equal(A.target().k,'defense');
  saved.advanced={defense:[true,true,true]};
  assert.notEqual(A.target().k,'defense');
});
