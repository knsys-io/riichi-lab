const Report=require('./report');
const test=require('node:test'),assert=require('node:assert/strict'),D=require('./decision'),O=require('./outlook'),M=require('./engine');
test('ordered losses compare shared first draws without replacement',()=>{
  const row=improvers=>({shanten:2,plan:{future:{paths:[{draw:2,cut:1,hit:true,improvers}],pool:[4,2,3]}}});
  assert.deepEqual(D.secondLoss(row([1]),row([1,2]))[0],{draw:2,cut:1,otherCut:1,lost:[2],copies:2,pairs:6});
  assert.equal(D.secondLoss(row([1]),row([1])).length,0);
});
test('paired outlook comparisons count ties and fixed waits',()=>{
  const a={samples:3,readyAt:[1,3,7]},b={samples:3,readyAt:[1,5,6]};
  assert.equal(O.earlier(a,b),1/3);assert.equal(O.earlier(b,a),1/3);
  assert.equal(O.earlier({samples:1,readyAt:[0]},a),1);
});
test('one-shanten block profile includes the fraction of good future waits',()=>{
  const rows=D.evaluate({hand:M.parse('234m345p456s23s66p1z'),own:[],extra:[],opponents:[{river:[]}]});
  assert.ok(rows.some(r=>r.plan.wait));
  const group=D.evaluate({hand:M.parse('234m345p46s23s66p12z'),own:[],extra:[],opponents:[{river:[]}]});
  assert.ok(group.some(r=>r.plan.blocks&&r.plan.blocks.broad>0&&r.plan.blocks.broad<=1));
});
test('learning windows rank repeated concepts by hands and compare equal halves',()=>{
 const clean={errors:[]},bad={errors:['Shape','Shape'],concepts:['shape','shape']};
 const data=[bad,bad,{errors:['Risky push']},bad,clean,clean];
 const r=Report.history(data,4);
 assert.equal(r.change,100);
 assert.equal(r.counts[0].flags,2);
 assert.equal(r.counts[0].hands,1);
 assert.equal(Report.history(Array(130).fill(clean),100).hands,100);
 assert.equal(Report.history([clean],10).change,null);
 assert.equal(Report.concept({level:'Blunder',reason:'You could have declared tsumo.'}),'win');
});
