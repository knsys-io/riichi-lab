const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./shapes'),M=require('./engine'),books=require('./puzzles');
const parse=M.parse;
function check(hand,melds=[]){
  const d=S.split(hand,melds);
  assert.deepEqual(d.blocks.flatMap(b=>b.tiles).sort(M.compare),hand.concat(melds.flat()).sort(M.compare));
  assert.equal(d.distance,M.distance(M.counts(hand),melds.length,M.counts(melds.flat())));
  if(d.distance===-1)assert.ok(!d.blocks.some(b=>b.label==='Outside this shape'));
  return d;
}
test('shape diagrams retain all physical tiles across every indexed book hand and discard',()=>{
  for(const q of books.flat()){
    const hand=parse(q.h),melds=q.meld?[parse(q.meld)]:[];
    if(hand.length%3===1)check(hand,melds);
    else for(const t of new Set(hand)){
      const rest=hand.slice();rest.splice(rest.indexOf(t),1);
      check(rest,melds);
    }
  }
});
test('special shapes, red fives, kans and incomplete runs',()=>{
  assert.equal(check(parse('1199m1188p2299s1z')).route,'Seven pairs');
  assert.equal(check(parse('19m19p19s1234567z')).route,'Thirteen orphans');
  for(const [shape,label] of [['12m','Edge wait'],['46m','Closed wait'],['67m','Two-sided']]){
    const d=check(parse(shape+'406p123s11z'),[parse('5555z')]);
    assert.ok(d.blocks.some(b=>b.label===label));
  }
  check(parse('123m123p123s11122z'));
});
test('draw previews account for discards and improve shanten without changing the source',()=>{
  const state={aka:true,hand:parse('23467m34577p349s6m'),own:[],rivers:[],extra:[],opponents:[{river:[]},{river:[]},{river:[]}]};
  const copy=structuredClone(state);
  for(const r of M.analyze(state))for(const d of r.draws){
    const {hand}=S.preview(state,r,d.tile);
    assert.equal(check(hand).distance,r.shanten-1);
  }
  assert.deepEqual(state,copy);
});
