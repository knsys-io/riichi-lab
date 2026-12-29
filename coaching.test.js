const test=require('node:test');
const assert=require('node:assert/strict');
const Report=require('./report');
const Coaching=require('./coaching');

function sample(fields={},sizes=[2,1]){
  return {results:sizes.flatMap((size,m)=>Array.from({length:size},(_,i)=>({
    recordId:(100+m)+'_'+i,place:i===size-1?2:null,errors:['Efficiency'],concepts:['speed'],...fields
  })))};
}
const habits=d=>Report.habits(d).habits;
const get=(d,id)=>habits(d).find(x=>x.id===id);
function films(d){
  const byId=new Map();
  for(const h of d.results){
    const id=Number(h.recordId.split('_')[0]);
    if(!byId.has(id))byId.set(id,{id,hands:[]});
    byId.get(id).hands.push({id:h.recordId,round:0,honba:0,notes:[]});
  }
  d.films=[...byId.values()];
  return d.films.flatMap(f=>f.hands);
}
test('three affected hands across two completed matches qualify',()=>{
  const x=get(sample(),'speed');
  assert.deepEqual([x.hands,x.matches,x.frequency,x.exercise],[3,2,3,'start-efficiency']);
  assert.equal(x.confidence,'Limited');
  assert.ok(x.severity>0);
});
test('many flags in two hands do not establish recurrence',()=>{
  assert.deepEqual(habits(sample({concepts:Array(8).fill('speed'),errors:Array(8).fill('Efficiency')},[1,1])),[]);
});
test('a single match cannot establish a habit',()=>assert.deepEqual(habits(sample({},[12])),[]));
test('duplicate records and invalid or absent IDs cannot inflate counts',()=>{
  const d=sample({},[1,1]);
  d.results.push({...d.results[0]},...['bad','103_00',undefined,'104_2'].map(recordId=>({...d.results[0],recordId})));
  assert.deepEqual(habits(d),[]);
});
test('unfinished, interrupted and noncontiguous groups are suppressed',()=>{
  for(const patch of [{place:null},{recordId:'101_1'},{partial:true},{place:7}]){
    const d=sample();Object.assign(d.results[2],patch);
    assert.deepEqual(habits(d),[]);
  }
});
test('partial replays and identifiable mid-match transfers exclude the group',()=>{
  for(const patch of [{partial:true},{round:2},{honba:1},{firstNote:2}]){
    const d=sample();Object.assign(films(d)[0],patch);
    assert.deepEqual(habits(d),[]);
  }
});
test('ambiguous multiple ron is excluded and primary win data never drives flags',()=>{
  const d=sample({win:true,deal:true});
  assert.ok(get(d,'speed'));
  films(d)[0].settlement={kind:'ron',awards:[{},{}]};
  assert.deepEqual(habits(d),[]);
});
test('only directional late push evidence supports a push habit',()=>{
  const d=sample({concepts:['defense'],errors:['Risky push'],pressure:[0,3],latePush:[1,3]});
  const x=get(d,'latePush');
  assert.deepEqual(habits(d).map(h=>h.id),['latePush']);
  assert.deepEqual([x.frequency,x.opportunities,x.percent],[3,9,null]);
  d.results.forEach(h=>{delete h.latePush;h.errors=[];h.concepts=[];});
  assert.deepEqual(habits(d),[]);
});
test('safer pressure disagreements need explicit risk direction and exclude trade-offs',()=>{
  const d=sample({concepts:[],errors:[],pressure:[0,1]});
  const notes=films(d).map(t=>{
    const n={level:'OK',pressure:false,actual:{risk:'Safe'},other:{risk:'High'}};
    t.notes.push(n);return n;
  });
  assert.ok(get(d,'fold'));
  notes[0].other.risk='Low';assert.equal(get(d,'fold'),undefined);
  notes[0].other.risk='High';notes[0].level='Trade-off';assert.equal(get(d,'fold'),undefined);
});
test('calls and passes use separate opportunity denominators',()=>{
  const d=sample({opened:[2,5],missedCall:[1,4],concepts:['call'],errors:['Review call']});
  assert.equal(get(d,'opened').percent,40);
  assert.equal(get(d,'missedCall').percent,25);
  assert.equal(get(d,'opened').category,'call');
});
test('percentage claims need ten valid graded opportunities',()=>{
  const d=sample({reach:[1,2]});
  assert.equal(get(d,'reach').percent,null);
  d.results[0].reach=[5,6];
  assert.equal(get(d,'reach').percent,30);
  for(const pair of [[4,2],[0,-1],['1',5],null,[0,1.5]]){
    d.results[0].reach=pair;assert.equal(get(d,'reach'),undefined);
  }
});
test('nine existing concepts retain exercise routing without invented decision rates',()=>{
  for(const category of Object.keys(Report.concepts)){
    const levels={win:'Blunder',defense:'Risky push',shanten:'Blunder',waits:'Dead wait',call:'Review call',
      reach:'Riichi choice',value:'Dora',shape:'Shape',speed:'Efficiency'};
    const d=sample({concepts:[category],errors:[levels[category]]});
    const x=habits(d).find(h=>h.category===category);
    assert.equal(x.exercise,Report.concepts[category][2]);
    assert.equal(x.percent,null);
  }
});
test('isolated critical mistakes are separate from recurring observations',()=>{
  const d=sample();d.results[0].concepts.push('win');d.results[0].errors.push('Blunder');
  const a=Report.habits(d);
  assert.deepEqual(a.critical.map(x=>x.category),['win']);
  assert.deepEqual(a.habits.map(x=>x.category),['speed']);
});
test('retry queues never supply observations or denominators',()=>{
  const d=sample({opened:[1,4]});
  const before=Report.habits(d);
  d.redo=Array(100).fill({n:{level:'Review call',calls:false}});
  assert.deepEqual(Report.habits(d),before);
});
test('mastered concepts stay cooled until a live matching retry exists',()=>{
  const d=sample();d.conceptPractice={speed:{mastered:1}};
  assert.deepEqual(habits(d),[]);
  d.redo=[{recordId:'101_0',n:{level:'Efficiency'}}];
  assert.ok(get(d,'speed'));
});
test('rotated archives retain aggregate evidence but never infer yaku from rejected calls',()=>{
  const d=sample({opened:[1,2],concepts:['call'],errors:['Review call']});
  films(d).forEach(t=>t.notes.push({calls:false,move:'Pon',reason:'Check for a reliable open yaku before committing.'}));
  assert.ok(get(d,'openYaku'));
  d.films=[];assert.equal(get(d,'openYaku'),undefined);assert.ok(get(d,'opened'));
});
test('analysis is pure, deterministic, and ranks stronger evidence before ties',()=>{
  const d=sample({concepts:['win','speed'],errors:['Blunder','Efficiency']},[2,2,2,2,2]);
  const copy=structuredClone(d),a=Report.habits(d);
  assert.deepEqual(a,Coaching.analyze(d,Report));assert.deepEqual(d,copy);
  assert.equal(a.habits[0].category,'win');assert.equal(a.habits[0].confidence,'High');
});
test('empty profiles, unconfirmed results and malformed metadata are safe',()=>{
  assert.deepEqual(habits({}),[]);
  const d=sample();d.match={physical:true,result:{winner:0,score:{}},history:[{film:'101_0'}]};
  assert.deepEqual(habits(d),[]);
  assert.deepEqual(habits({results:[null,{},...sample({concepts:'bad',errors:{}}).results]}),[]);
});

const goodMove={level:'OK',move:'Discard',actual:{tile:2}};
const weakMove={...goodMove,level:'Shape'};
const won={kind:'tsumo',awards:[{i:0}]};
const dealt={kind:'ron',from:0,awards:[{i:2}]};
const verdict=(n,settlement,history)=>Coaching.assess(n,Report,settlement,history);
for(const [note,quality] of [[goodMove,'good'],[weakMove,'questionable']]){
  for(const [settlement,outcome] of [[won,'win'],[dealt,'deal-in']]){
    test('recorded '+quality+' decision with '+outcome,()=>{
      const result=verdict(note,settlement);
      assert.equal(result.quality,quality);
      assert.equal(result.outcome,outcome);
      assert.doesNotMatch(result.message,/caused|cost you|led to|would have won/i);
    });
  }
}
test('aborts and exhaustive draws stay neutral despite point changes',()=>{
  for(const kind of ['abort','draw'])assert.equal(verdict(weakMove,{kind,delta:[-3000]}).outcome,'draw');
});
test('another player winning on a discard or self-draw is neutral',()=>{
  for(const kind of ['ron','tsumo'])assert.equal(verdict(goodMove,{kind,from:3,awards:[{i:1}]}).outcome,'other');
});
test('responsibility payment alone never means deal-in',()=>{
  assert.equal(verdict(weakMove,{kind:'ron',from:3,awards:[{i:2,payer:0}],delta:[-16000]}).outcome,'other');
});
test('multiple ron remains neutral even with player as primary winner or discarder',()=>{
  for(const i of [0,1])assert.equal(verdict(goodMove,{...dealt,awards:[{i},{i:2}]}).outcome,'multiple');
  assert.equal(verdict(goodMove,undefined,{winner:0,winners:[0,2]}).outcome,'multiple');
});
test('nagashi mangan does not imply a conventional win or discard loss',()=>{
  assert.equal(verdict(goodMove,{...won,kind:'nagashi'}).outcome,'neutral');
});
test('missing or invalid settlement never infers a result from scores or text',()=>{
  for(const s of [undefined,{}, {kind:'ron',awards:[{i:1}]},{...dealt,awards:[{i:0}]}])
    assert.equal(verdict(weakMove,s,{scores:[0],outcome:'Ron',winner:1}).outcome,'neutral');
});
test('history fallback requires explicit winners and leaves unknown ron source neutral',()=>{
  const h={winner:1,winners:[1],tsumo:false};
  assert.equal(verdict(goodMove,null,h).outcome,'neutral');
  assert.equal(verdict(goodMove,null,{...h,tsumo:true}).outcome,'other');
  assert.equal(verdict(goodMove,null,{winner:0,winners:[0]}).outcome,'win');
});
test('legitimate trade-offs keep credit independently of outcome',()=>{
  for(const s of [won,dealt]){
    const a=verdict({...goodMove,level:'Trade-off',efficient:false},s);
    assert.equal(a.quality,'good');assert.match(a.label,/trade-off/i);
  }
});
test('call and declaration errors use the original report rules',()=>{
  for(const n of [{move:'Pass',calls:false,level:'OK'},{...goodMove,level:'Trade-off',reach:false}])
    assert.equal(verdict(n,won).quality,'questionable');
});
test('ungraded moves and unknown legacy labels are skipped',()=>{
  for(const n of [null,{}, {level:'OK',move:'Kan'},{...goodMove,level:'unknown'}])assert.equal(verdict(n,won),null);
});
test('quality reads no hidden state, future draw, settlement or current engine ranking',()=>{
  const n={...goodMove,get players(){throw Error()},get wall(){throw Error()},get recommended(){throw Error()},
    get outcome(){throw Error()},get scores(){throw Error()},get reason(){throw Error()}};
  assert.equal(verdict(n,won).quality,verdict(n,dealt).quality);
});
test('missed wins and successful win declarations keep their original grade',()=>{
  assert.equal(verdict({level:'Blunder',move:'Pass'},won).quality,'questionable');
  for(const move of ['Ron','Tsumo'])assert.equal(verdict({level:'OK',move},won).quality,'good');
});
test('manual and blind gates suppress the entire note until checked',()=>{
  const match={physical:true,history:[{film:'1_0'}],result:{winner:0,score:{}}};
  assert.equal(Report.decisionNote(goodMove,{match},'1_0'),'');
  match.result.revealed=true;match.blind=true;
  assert.equal(Report.decisionNote(goodMove,{match},'1_0'),'');
  match.result.checked=true;
  assert.match(Report.decisionNote(goodMove,{match},'1_0'),/decision-outcome/);
});
test('match-scoped lookup ignores unrelated tapes and does not change the profile',()=>{
  const data={films:[{hands:[{id:'8_0',settlement:won},{id:'9_0',settlement:dealt}]}]};
  const before=structuredClone(data);
  assert.match(Report.decisionNote(weakMove,data,'9_0'),/dealt in/);
  assert.match(Report.decisionNote(weakMove,data,'8_0'),/won/);
  assert.doesNotMatch(Report.decisionNote(weakMove,data,'7_0'),/won|dealt in/);
  assert.deepEqual(data,before);
});
