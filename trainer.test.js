const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('./engine'), S=require('./score'), D=require('./drills');
const parse=M.parse;
const score=(s,opts={})=>S.score({hand:parse(s),seat:28,...opts});
const position=(hand,melds,indicators='')=>({hand:parse(hand),melds:melds.map(parse),indicators:parse(indicators),own:[],extra:[],opponents:[{river:[]},{river:[]},{river:[]}]});
test('open melds change concealed size and a quad takes one group slot',()=>{
  for(const calls of [['777z'],['7777z'],['567m']]){
    assert.deepEqual(M.analyze(position('234m345p456s66m',calls)),[]);
    const rows=M.analyze(position('234m345p45s66m1z',calls,'3s'));
    const discard=rows.find(r=>r.tile===27);
    assert.equal(discard.shanten,0);
    assert.equal(discard.ukeire,7);
    assert.deepEqual(discard.draws.map(d=>M.code(d.tile)),['3s','6s']);
  }
  assert.throws(()=>M.analyze(position('234m345p456s66m',['789z'])));
  assert.throws(()=>M.analyze(position('234m345p456s66m',['89m1p'])));
  assert.throws(()=>M.analyze(position('234m345p456s66m',['666m'])));
});
test('open melds cannot supply impossible fifth copies',()=>{
  const rows=M.analyze(position('1m2z',['111m','222m','333p','456s']));
  const r=rows.find(r=>M.code(r.tile)==='2z');
  assert.equal(r.shanten,1);
  assert.ok(!r.draws.some(d=>d.tile===0));
});
test('indicators wrap by suit and honor family',()=>{
  assert.deepEqual(parse('9m9p9s47z').map(M.dora),parse('1m1p1s15z'));
  assert.deepEqual(parse('12356z').map(M.dora),parse('23467z'));
});
test('pinfu ron and tsumo and edge wait distinction',()=>{
  const closed='123m456p789s55p34m5m';
  const ron=score(closed),tsumo=score(closed,{tsumo:true});
  assert.equal(ron.fu,30);
  assert.equal(ron.han,1);
  assert.equal(ron.payment.total,1000);
  assert.equal(tsumo.fu,20);
  assert.equal(tsumo.han,2);
  assert.equal(tsumo.payment.total,1500);
  assert.equal(score('678m456p789s55p12m3m').valid,false);
  // The same winning 3m can instead complete 45m when 123m is already present.
  assert.ok(score('345m456p789s55p12m3m').yaku.some(y=>y.id==='pinfu'));
});
test('choose best decomposition, including seven pairs competing with ryanpeikou',()=>{
  const r=score('112233m445566p77s');
  assert.ok(r.yaku.some(y=>y.id==='twice'));
  assert.equal(r.han,3);
  const pairs=score('1122m3355p6677s44z');
  assert.equal(pairs.fu,25);
  assert.equal(pairs.payment.total,1600);
});
test('open hands need yaku, dora stack but cannot qualify',()=>{
  const hand='456p789s345m55m';
  const invalid=score(hand,{melds:[parse('123s')],red:1,indicators:parse('4m')});
  assert.equal(invalid.valid,false);
  assert.equal(invalid.payment,null);
  const r=score(hand,{melds:[parse('111z')],seat:27,red:1,indicators:parse('44m')});
  assert.equal(r.bonus,7);
  assert.equal(r.han,9);
  assert.equal(r.payment.total,24000);
  assert.throws(()=>score(hand,{melds:[parse('111z')],riichi:true}));
});
test('concealed triplets depend on how the last tile was obtained',()=>{
  const hand='111m222p333s77z44m4m';
  assert.equal(score(hand,{tsumo:true}).yakuman,1);
  const ron=score(hand);
  assert.equal(ron.yakuman,0);
  assert.ok(ron.yaku.some(y=>y.id==='concealed'));
});
test('points, counters, riichi sticks, kiriage and limits',()=>{
  const p=(han,fu,opts={})=>S.payments({han,fu,...opts});
  assert.equal(p(4,30).total,7700);
  assert.equal(p(4,30,{kiriage:true}).total,8000);
  assert.equal(p(3,60,{dealer:true}).total,11600);
  assert.equal(p(3,40,{tsumo:true,honba:2,sticks:1}).total,6800);
  assert.deepEqual(p(5,40,{tsumo:true}).amounts,[2000,2000,4000]);
  assert.deepEqual([5,6,8,11,13].map(h=>p(h,30).total),[8000,12000,16000,24000,32000]);
});
test('each illustrated reference hand earns its named pattern',()=>{
  for(const id of Object.keys(S.book)){
    const ex=S.example(id), r=S.score(ex);
    assert.ok(r.yaku.some(y=>y.id===id),id);
    assert.ok(r.valid&&r.payment.total>0);
    assert.equal(M.distance(M.counts(ex.hand),ex.melds.length,M.counts(ex.melds.flat())),-1);
  }
});
test('seeded drills offer valid choices, legal hands and exhaustive waits',()=>{
  let seed=1234;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(const key in D.topics)for(let i=0;i<45;i++){
    const q=D.generate(key,random,i);
    assert.ok(q.answers.length&&q.answers.every(x=>q.choices.includes(x)),key);
    assert.ok(q.choices.some(x=>!q.answers.includes(x)),key);
    if(q.hand) M.counts([...q.hand,...(q.indicator||[]),...(q.win!=null?[q.win]:[])]);
    if(key==='waits'){
      assert.equal(q.hand.length,13);
      const winners=M.types.filter(t=>M.counts(q.hand)[t]<4&&S.score({hand:q.hand.concat(t),tsumo:true})?.valid);
      assert.deepEqual(q.answers,winners);
    }
  }
});
