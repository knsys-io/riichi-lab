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
