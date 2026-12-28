const test=require('node:test'),assert=require('node:assert/strict');
const {label,best}=require('./reference-policy'),M=require('./engine'),H=require('./heldout');
const sample=H.generate(871224,{shape:2,efficiency:2,value:2,defense:2}).filter(p=>p.split==='development');

test('reference accepts every exact best vector and respects priority',()=>{
  const a={key:[1,2]},b={key:[1,2]},c={key:[0,100]};
  assert.deepEqual(best([c,a,b]),[a,b]);
});
for(const p of sample)test('reference is legal and order independent for '+p.category,()=>{
  const original=structuredClone(p),a=label(p);
  assert.deepEqual(p,original);
  assert.ok(a.answers.length&&a.answers.every(t=>p.state.hand.includes(t)));
  const reversed=structuredClone(p);reversed.state.hand.reverse();
  assert.deepEqual(label(reversed),a);
  const unseen=136-15-p.state.own.length-p.state.opponents.reduce((n,o)=>n+o.river.length,0);
  assert.equal(a.pairs,unseen*(unseen-1));
});
test('reference distinguishes a red five from its normal twin in a ready hand',()=>{
  const p=structuredClone(sample.find(p=>p.category==='value'));
  p.state.hand=M.parse('123m345p678s11z405m');
  p.state.indicators=M.parse('9p');
  const r=label(p);
  assert.ok(r.key[2]>0);
  assert.ok(r.answers.includes(4)&&!r.answers.includes(34));
});
test('reference leader prefers the sole known-safe tile even when it costs speed',()=>{
  const p=structuredClone(sample.find(p=>p.category==='defense'));
  p.state.hand=M.parse('123m456p789s11z45s7z');
  p.state.indicators=M.parse('9p');p.state.own=[];
  p.state.opponents.forEach(o=>o.river=o.riichi?[0]:[]);
  p.state.scores=[30000,27000,22000,20000];
  assert.deepEqual(label(p).answers,[0]);
  p.state.scores.reverse();
  assert.deepEqual(label(p).answers,[33]);
});
