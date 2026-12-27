const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./engine'),D=require('./decision'),O=require('./outlook'),G=require('./match'),R=require('./report');
const state=(h,melds=[])=>({hand:M.parse(h),own:[],extra:[],seat:28,round:27,melds:melds.map(M.parse),opponents:[{river:[]},{river:[]},{river:[]}]});
test('ready forecasts use exact draws without replacement, including red fives',()=>{
  const s={...state('234456m345p45s66p1z'),aka:true,remaining:12};
  const rows=D.evaluate(s),r=rows.find(x=>x.tile===27);
  const q=O.create(s,rows).run(r),N=M.remaining(s).reduce((a,b)=>a+b);
  const w=r.plan.wait;
  assert.equal(q.turns,3);
  assert.equal(q.samples,1);
  assert.equal(q.ready,1);
  assert.ok(Math.abs(q.win-(1-(N-w.draw)/N*(N-w.draw-1)/(N-1)*(N-w.draw-2)/(N-2)))<1e-10);
  assert.equal(q.payout,Math.round(w.waits.reduce((a,x)=>a+x.left*x.tsumo,0)/w.draw));
  assert.equal(O.create({...s,remaining:3},rows).run(r).win,0);
});
test('open dead waits have zero payout and no legal win',()=>{
  const s=state('456p789s23m55p7z',['234m']),rows=D.evaluate(s);
  const result=O.create(s,rows).run(rows.find(r=>r.tile===33));
  assert.equal(result.win,0);assert.equal(result.payout,null);
});
test('projection is stable across row order, independent of hidden tiles and leaves the position alone',()=>{
  const g=G.create(4,()=>.483);
  const s=G.publicState(g,0),snapshot=JSON.stringify(s),rows=G.analyze(g,0);
  const before=O.create(s,rows,24),a=rows.map(before.run);
  assert.equal(JSON.stringify(s),snapshot);
  g.wall.reverse();
  [g.players[1].hand[0],g.wall[0]]=[g.wall[0],g.players[1].hand[0]];
  const after=O.create(G.publicState(g,0),rows,24);
  assert.deepEqual(rows.slice().reverse().map(after.run).reverse(),a);
  for(const x of a)assert.ok(x.win>=0&&x.win<=x.ready&&x.ready<=1&&x.gross>=0);
});
test('early rebuilding can outrank a single live copy, late tenpai stays intact',()=>{
  const s={...state('123m345p456s24m77p7s'),extra:M.parse('33m')};
  const best=M.rank(D.evaluate(s),'Balanced')[0];
  assert.ok(best.plan.reshape>0);assert.equal(best.shanten,1);
  assert.equal(M.rank(D.evaluate({...s,remaining:12}),'Balanced')[0].shanten,0);
});
test('final ties follow starting seats and simultaneous riichi increases exposure',()=>{
  const s={...state('234456m345p45s66p1z'),scores:[30000,30000,20000,20000],final:true};
  const first=D.evaluate(s)[0].plan;
  assert.equal(first.protect,true);
  assert.equal(D.evaluate({...s,tieOrder:[1,0,2,3]})[0].plan.chase,true);
  s.opponents[0].riichi=true;
  const single=D.evaluate(s)[0].plan.cost;
  s.opponents[1].riichi=true;
  assert.ok(D.evaluate(s)[0].plan.cost>single);
});
test('reports distinguish forced actions, trade-offs, missed declarations and independent moves',()=>{
  const result=R.analyze([{level:'OK',move:'Kan'},{level:'Trade-off',actual:{},independent:true},{level:'OK',actual:{},efficient:true,reach:false},{level:'Blunder',move:'Pass'},{level:'OK',actual:{},pressure:true}].map((n,id)=>({n,id})));
  assert.equal(result.total,4);assert.equal(result.right,2);assert.equal(result.solo.right,1);
  assert.equal(result.best.id,4);assert.equal(result.worst.id,3);
  assert.equal(result.trend.at(-1).right,2);
});
