const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const M=require('./engine'),Decision=require('./decision'),Match=require('./match');
const source=(file,name,env={})=>vm.runInNewContext(fs.readFileSync(file+'.js','utf8')+';'+name,{M,Match,Decision,...env});
test('Engine 4 compares all shared and unique ordered improving pairs',()=>{
  const hand=M.parse('45m2344779p23367s'),s={hand,own:[],melds:[],indicators:[],extra:[],opponents:[1,2,3].map(()=>({river:[]}))};
  const rows=Decision.evaluate(s);
  const [a,b]=[12,17].map(id=>rows.find(r=>r.tile===id));
  const x=Decision.orderedBackfire(a,b),y=Decision.orderedBackfire(b,a);
  assert.equal(x.lost,y.gained);assert.equal(x.shared,y.shared);
  assert.ok(x.gained>x.lost);
  assert.ok(a.plan.future.third.percent>b.plan.future.third.percent);
  assert.equal(a.plan.future.third.copies,8);
  const fourth=Decision.evaluate({...s,final:true,scores:[16000,31000,28000,25000]});
  assert.ok(fourth.every(r=>r.plan.lastPlace));
});
test('Replay restores the actual live and dead wall before and after a replacement draw',()=>{
  const replay=source('replay','Replay',{saved:{}});
  const g=Match.create(4,()=>.234);
  const before=g.wall.slice(),hidden=g.dead.slice();
  replay.capture(g);
  g.dead[0]=g.wall.shift();g.kans++;g.wall.pop();
  replay.capture(g);
  const first=replay.originalDeal(g.recording,0),later=replay.originalDeal(g.recording,1);
  assert.deepEqual([...first.dead],hidden);assert.deepEqual([...first.wall],before);
  assert.deepEqual([...later.dead],g.dead);assert.deepEqual([...later.wall],g.wall);
  assert.equal(replay.restore(g.recording,1).wall[0],undefined);
  assert.equal(replay.restore(g.recording,1).dead[9],undefined);
  assert.equal(replay.originalDeal({},0),null);
});
test('Shape trainer produces valid full hands and locates overlapping blocks',()=>{
  const ShapeGuide=source('shape-guide','ShapeGuide');
  const sense=source('sense','Sense',{ShapeGuide,saved:{}});
  const found=sense.patterns(M.parse('33457m123p567s22z'));
  assert.ok(found.some(p=>p.name==='Aryanmen'));
  assert.ok(found.some(p=>p.name==='Ryankan'));
  for(let i=0;i<100;i++){
    const wait=sense.make('wait');
    assert.equal(wait.hand.length,13);
    assert.ok(wait.answer.length&&wait.answer.every(t=>wait.choices.includes(t)));
    const name=sense.make('name');
    assert.equal(name.hand.length,13);
    assert.equal(new Set(name.choices).size,4);
    assert.ok(name.choices.includes(name.id));
  }
});
test('Japanese call captions and local voice fire once per declaration',()=>{
  const utterances=[],captions=[];
  const voice={localService:true,lang:'ja-JP'};
  const stage=source('stage','Stage',{saved:{felt:{voices:true}},
    window:{SpeechSynthesisUtterance:class{constructor(t){this.text=t;}},speechSynthesis:{getVoices:()=>[{...voice,localService:false},voice],speak:u=>utterances.push(u)}},
    page:{querySelector:()=>({append:el=>captions.push(el.textContent)})},document:{createElement:()=>({setAttribute(){}})},setTimeout(){}});
  const g={log:['Aki · Riichi · 4m']};
  stage.cue(g);stage.cue(g);
  assert.deepEqual(captions,['Aki · リーチ Riichi']);
  assert.equal(utterances[0].voice,voice);
  g.result={winner:2,tsumo:false};stage.cue(g);stage.cue(g);
  assert.deepEqual(utterances.map(u=>u.text),['リーチ','ロン']);
});

