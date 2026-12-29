const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('./engine');
const distance = str => M.distance(M.counts(M.parse(str)));
const position = (hand, rivers=['','',''], own='', extra='') => ({
  hand:M.parse(hand), opponents:rivers.map((s,i)=>({river:M.parse(s),riichi:i===1 && !!s})),
  own:M.parse(own),extra:M.parse(extra)
});
const sample=()=>position('23467m34577p349s6m',
  ['12m9p34z2s5m4p','1s6z9m9s1p3m2p8m','4z1p8s2z9m3s5p6s'],'1m1p1s1247z3p');
test('tile codes, red fives and invalid positions',()=>{
  for (const t of M.types) assert.deepEqual(M.parse(M.code(t)),[t]);
  assert.deepEqual(M.parse('0m0p0s').map(M.base),M.parse('5m5p5s'));
  assert.notDeepEqual(M.parse('0m'),M.parse('5m'));
  assert.throws(()=>M.parse('8z'));
  assert.throws(()=>M.analyze(position('123m')),/14/);
  assert.throws(()=>M.analyze(position('1111m456p789s2244z',['1m','',''])),/four/);
});
test('completed standard and special hands',()=>{
  for (const s of ['123m456p789s11122z','11223344556677m','1199m1199p1199s11z','119m19p19s1234567z','111123m456p789s11z']) {
    assert.equal(distance(s),-1,s);
    assert.deepEqual(M.analyze(position(s)),[]);
  }
});
test('13-sided wait, seven pairs and no fifth copy of a quad',()=>{
  assert.equal(distance('19m19p19s1234567z'),0);
  assert.equal(distance('1199m1199p1199s1z'),0);
  assert.equal(distance('1111z123m456p789s'),1);
  const row=M.analyze(position('19m19p19s1234567z5p')).find(r=>M.code(r.tile)==='5p');
  assert.equal(row.ukeire,39);
  assert.equal(row.draws.length,13);
});
test('counts visible tiles from every source and flags own discarded waits',()=>{
  const state=position('123m456p789s11z23s7z',['1s','4s','4s'],'1s','4s');
  const row=M.analyze(state).find(r=>M.code(r.tile)==='7z');
  assert.equal(row.shanten,0);
  assert.equal(row.ukeire,3);
  assert.deepEqual(row.draws,[{tile:18,left:2},{tile:21,left:1}]);
  assert.equal(row.furiten,true);
});
test('a discarded tile remains visible even if it is an improving draw',()=>{
  const row=M.analyze(position('23467m34577p349s6p')).find(r=>M.code(r.tile)==='7m');
  const draw=row.draws.find(d=>d.tile===row.tile);
  assert.equal(draw.left,3);
});
test('genbutsu is player specific and suji is partial on central tiles',()=>{
  const c=M.counts(M.parse('14m'));
  const own={river:[0],passed:[2]};
  assert.equal(M.risk(0,own,c).value,0);
  assert.equal(M.risk(2,own,c).value,0);
  assert.ok(M.risk(0,{river:[]},c).value>0);
  assert.equal(M.risk(3,own,c).reason,'Partial suji');
  assert.equal(M.risk(3,{river:[0,6]},c).reason,'Suji');
  assert.ok(M.risk(3,{river:[0,6]},c).value>0);
  assert.equal(M.risk(0,{river:[]},M.counts(M.parse('2222m'))).reason,'Wall');
});
test('balanced mode avoids sacrificing progress for inflated ukeire',()=>{
  const s=sample();
  for (const hand of ['23467m34577p349s6p','23467m34577p349s6m']) {
    s.hand=M.parse(hand);
    const rows=M.analyze(s);
    const best=M.rank(rows,'Balanced',true)[0];
    assert.equal(M.code(best.tile),'9s');
    assert.equal(best.shanten,1);
    assert.ok(rows.some(r=>r.shanten>best.shanten && r.ukeire>best.ukeire));
  }
});
test('changed riichi river affects defense independently of efficiency',()=>{
  const s=sample();
  const best=(mode)=>M.rank(M.analyze(s),mode,true)[0];
  assert.equal(best('Efficiency').ukeire,17);
  assert.equal(M.code(best('Defense').tile),'9s');
  s.opponents[1].river=M.parse('1s6z9m7m1p3m2p8m');
  assert.equal(M.code(best('Defense').tile),'7m');
  assert.equal(M.code(best('Efficiency').tile),'9s');
});
test('all proposed improvements can be realized with a legal discard or a complete hand',()=>{
  const s=sample();
  for(const row of M.analyze(s)){
    const c=M.counts(s.hand);
    c[row.tile]--;
    for(const d of row.draws) {
      c[d.tile]++;
      assert.equal(M.distance(c),row.shanten-1);
      if(row.shanten) assert.ok(M.types.some(t=>{
        if(!c[t]) return false;
        c[t]--;
        const shanten=M.distance(c);
        c[t]++;
        return shanten===row.shanten-1;
      }));
      c[d.tile]--;
    }
  }
});

function defensePair(delta=5,plan={},peer={},first={}){
  const context={protect:true,lastPlace:false,remaining:8,dead:false,...plan};
  const lead={tile:0,danger:3,shanten:2,bonus:0,ukeire:6,furiten:false,placementSafe:true,plan:context,...first};
  return [lead,{...lead,tile:1,shanten:1,danger:3+delta,placementSafe:true,...peer}];
}
const defensePick=(...args)=>M.rank(defensePair(...args),'Defense')[0].tile;
test('Defense allows exactly five extra danger units when protecting first',()=>{
  assert.equal(defensePick(5),1);
  assert.equal(defensePick(5.01),0);
});
test('Defense allows fifteen extra units only for fourth in All-last',()=>{
  const fourth={protect:false,lastPlace:true};
  assert.equal(defensePick(15,fourth),1);
  assert.equal(defensePick(15.01,fourth),0);
  assert.equal(defensePick(1,{protect:false,chase:true}),0);
});
test('Defense stays danger-first outside the late window or without placement data',()=>{
  assert.equal(defensePick(1,{remaining:9}),0);
  assert.equal(defensePick(1,{remaining:undefined}),0);
  assert.equal(defensePick(1,{}, {},{plan:undefined}),0);
});
test('both Defense finalists need affirmative threat coverage',()=>{
  for(const placementSafe of [false,undefined]){
    assert.equal(defensePick(1,{},{placementSafe}),0);
    assert.equal(defensePick(1,{},{},{placementSafe}),0);
  }
});
test('Defense requires lower shanten and live improving copies',()=>{
  for(const patch of [{shanten:2,ukeire:40},{shanten:3},{ukeire:0}])
    assert.equal(defensePick(1,{},patch),0);
});
test('Defense cannot trade bonus tiles, furiten or a dead wait for speed',()=>{
  for(const patch of [{bonus:1},{furiten:true},{plan:{dead:true}}])
    assert.equal(defensePick(1,{},patch),0);
});
test('Defense compares against the original minimum without chaining danger allowances',()=>{
  const rows=defensePair(4);
  rows.push({...rows[1],tile:2,danger:11,shanten:0});
  const before=structuredClone(rows);
  assert.deepEqual(M.rank(rows,'Defense').map(r=>r.tile),[1,0,2]);
  assert.deepEqual(rows,before);
});
test('final-hand safety needs every active river or a post-riichi pass, including red fives',()=>{
  const s={...position('23467m34577p349s6m'),final:true};
  const [a,b]=s.opponents;
  a.riichi=true;
  a.passed=M.parse('0p');
  b.melds=['123s','456s'].map(x=>M.parse(x));
  b.passed=M.parse('5p');
  const safe=()=>!!M.analyze(s).find(r=>r.tile===M.parse('5p')[0]).placementSafe;
  assert.equal(safe(),false);
  b.river=M.parse('0p');
  assert.equal(safe(),true);
  a.passed=[];
  assert.equal(safe(),false);
});
test('no active threat or ordinary hand cannot enable a placement promotion',()=>{
  const s={...position('23467m34577p349s6m',['1m','5p','']),final:false};
  assert.ok(M.analyze(s).every(r=>!r.placementSafe));
  s.final=true;
  s.opponents[1].riichi=false;
  assert.ok(M.analyze(s).every(r=>!r.placementSafe));
});
