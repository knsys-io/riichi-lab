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
