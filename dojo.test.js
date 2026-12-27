const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const M=require('./engine'),Match=require('./match'),Scoring=require('./score');
function setup(){
  const saved={dojo:{}};
  const dojo=vm.runInNewContext(fs.readFileSync('dojo.js','utf8')+';Dojo',{
    document:{addEventListener(){}},M,Scoring,Match,saved,strip:a=>a.map(M.code).join(' ')
  });
  return {dojo,saved};
}
test('Manual declaration checks all yaku, fu, han and both tsumo payments',()=>{
  const {dojo}=setup();
  const s=Scoring.score({...Scoring.example('tsumo'),honba:2,sticks:1});
  const names=[...Object.values(Scoring.book).map(x=>x[0]),'Double riichi','Ippatsu','Haitei','Houtei','Chankan','Rinshan kaihou'].sort();
  const values={han:s.han,fu:s.fu,pay:s.payment.amounts[0],east:s.payment.amounts[2]};
  const ids=s.yaku.map(y=>names.indexOf(y.name));
  const form={get:k=>String(values[k]),getAll:()=>ids};
  assert.equal(dojo.count(s,form,true).ok,true);
  values.east+=100;
  assert.equal(dojo.count(s,form,true).ok,false);
  values.east-=100;ids.pop();
  assert.equal(dojo.count(s,form,true).ok,false);
});
test('Opponent clues use public groups, honor constraints and red tile identity',()=>{
  const {dojo}=setup();
  const p={river:M.parse('19p269s'),melds:[M.parse('123m'),M.parse('555z')]};
  assert.match(dojo.infer(p,28,27),/Honitsu possible/);
  p.melds=[M.parse('234s'),M.parse('406m')];
  assert.match(dojo.infer(p,28,27),/Tanyao possible/);
  const g=Match.create();g.last={from:1,tile:34};g.phase='react';
  g.players[1].river=[34];g.players[2].river=[4];g.players[3].riichi=true;
  dojo.observe(g);
  assert.match(g.reads[0].note,/Aki, Ren/);
  assert.match(g.reads[0].note,/If it passes.*Sora/);
});
test('Table drills offer three distinct choices and increase folding pressure after four successes',()=>{
  const {dojo,saved}=setup();
  for(const mode of ['win','furiten','manners','read','suit','fold']){
    for(let i=0;i<80;i++){
      const q=dojo.generate(mode);
      assert.equal(q.length,6);
      assert.equal(new Set(q.slice(2,5)).size,3);
      assert.ok(q[5].length>10);
    }
  }
  saved.dojo.fold=[true,true,false,true,true];
  assert.match(dojo.generate('fold')[0],/both/);
});
test('Deal order persists across a real discard and draw without changing tile inventory',()=>{
  let seed=42;
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const g=Match.create(4,next,true,2,[0,0,0],true);
  const hand=g.players[0].hand,kept=hand.slice(0,-1);
  assert.notDeepEqual(kept,kept.slice().sort(M.compare));
  for(let i=0;i<4;i++){
    Match.discard(g,g.players[i].hand.at(-1));Match.resolve(g,null,false,()=>null);
  }
  assert.deepEqual(g.players[0].hand.slice(0,-1),kept);
  const inventory=g.players.flatMap(p=>p.hand.concat(p.river)).concat(g.wall,g.dead);
  assert.deepEqual(inventory.sort(M.compare),M.wall(true).sort(M.compare));
});

