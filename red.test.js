const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./engine'),G=require('./match'),D=require('./decision'),S=require('./score'),Drills=require('./drills');
const p=M.parse;
const state=hand=>({hand:p(hand),own:[],extra:[],opponents:[{river:[]},{river:[]},{river:[]}],aka:true});
test('each red replaces one ordinary five and red indicators point to six',()=>{
  for(const enabled of [true,false]){
    const wall=M.wall(enabled);
    assert.equal(wall.length,136);
    assert.deepEqual(M.counts(wall),Array(34).fill(4));
    for(const id of M.reds){
      assert.equal(wall.filter(t=>t===id).length,Number(enabled));
      assert.equal(wall.filter(t=>t===M.base(id)).length,4-Number(enabled));
      assert.equal(M.dora(id),M.base(id)+1);
      assert.deepEqual(p(M.code(id)),[id]);
    }
  }
  assert.throws(()=>M.analyze(state('00m123p456s789s111z')),/one red/);
});
test('red scoring stacks with ordinary dora and preserves scoring artwork',()=>{
  const hand=p('340m406p067s234s22p');
  const result=S.score({hand,indicators:p('4m4p4s'),tsumo:true});
  assert.equal(result.red,3);assert.equal(result.bonus,6);
  assert.deepEqual(result.groups.flat().filter(M.red).sort(),M.reds);
  assert.equal(result.han,S.score({hand:hand.map(M.base),tsumo:true}).han+6);
  const open=S.score({hand:p('123p789s345m11z'),melds:[p('406s')]});
  assert.equal(open.valid,false);assert.equal(open.bonus,1);
  assert.deepEqual(open.groups[0],p('406s'));
});
test('wait copies, furiten, and red-five discard ranking',()=>{
  const s=state('234m456p789s34m77z1p');
  const row=()=>D.evaluate(s).find(a=>a.tile===9);
  const w=row().plan.wait.waits;
  assert.equal(w.find(x=>x.tile===4).left,3);
  assert.equal(w.find(x=>x.tile===34).left,1);
  assert.ok(w.find(x=>x.tile===34).tsumo>w.find(x=>x.tile===4).tsumo);
  s.own=[34];assert.equal(row().furiten,true);
  assert.equal(M.risk(4,{river:[34]},M.counts([34])).value,0);
  assert.equal(M.risk(34,{river:[4]},M.counts([4])).value,0);
  const rows=D.evaluate(state('3405m456p789s34s77z'));
  const normal=rows.find(r=>r.tile===4),red=rows.find(r=>r.tile===34);
  assert.equal(normal.ukeire,red.ukeire);
  assert.ok(normal.plan.rating>red.plan.rating);
});
function scenario(hand,id){
  const g=G.create(4,()=>.54);
  g.players[0].hand=p(hand);g.dead[4]=27;
  g.phase='react';g.turn=3;g.last={from:3,tile:id};g.players[3].river=[id];
  return g;
}
test('chi, pon and open kan retain the exact physical fives and ban swaps',()=>{
  const g=scenario('405m123p789s1123z',5);
  const calls=G.reactions(g,0).filter(a=>a.type==='Chi');
  assert.equal(calls.length,2);
  const red=calls.find(a=>a.tiles.includes(34));assert.ok(red);
  G.resolve(g,red);
  assert.deepEqual(g.players[0].melds[0],p('406m'));
  assert.ok(g.players[0].hand.includes(4));
  const h=scenario('555m123p789s1123z',34);
  const kan=G.reactions(h,0).find(a=>a.type==='Kan');
  assert.deepEqual(kan.group,p('5550m'));
  const j=scenario('50m123p789s11234z',4);
  assert.deepEqual(G.reactions(j,0).find(a=>a.type==='Pon').group,p('550m'));
  const k=scenario('46m123p789s11234z',34);
  const chi=G.reactions(k,0).find(a=>a.type==='Chi');
  assert.deepEqual(chi.group,p('406m'));assert.ok(chi.banned.includes(4));
});
test('closed and added kan, plus exact riichi discard lock',()=>{
  const g=G.create(4,()=>.3),player=g.players[0];
  player.hand=p('5550m123p789s1123z');
  G.kan(g,4);
  assert.deepEqual(player.melds[0],p('5550m'));
  const h=G.create(4,()=>.55);
  for(const opponent of h.players.slice(1))opponent.hand=p('149m147p147s1234z');
  h.players[0].hand=p('123p789s1123z0m');h.players[0].melds=[p('555m')];
  G.kan(h,34);G.resolve(h);
  assert.deepEqual(h.players[0].melds[0],p('5550m'));
  const k=G.create(4,()=>.33);
  k.players[0].riichi=true;k.players[0].hand=p('5m123p789s112345z0m');
  assert.throws(()=>G.discard(k,4),/Illegal/);
  G.discard(k,34);
  assert.equal(k.last.tile,34);assert.ok(k.players[0].hand.includes(4));
});
test('red training questions calculate each matching copy plus each red',()=>{
  const q=Drills.generate('dora',()=>.42,1);
  const n=q.hand.filter(M.red).length;
  assert.ok(n>0);
  assert.equal(Number(q.answers[0]),n+q.hand.filter(x=>M.base(x)===M.dora(q.indicator[0])).length);
});
