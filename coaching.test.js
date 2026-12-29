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

const Practice=require('./practice');
const today='2026-01-10';
function position(tile){
  return {phase:'turn',turn:0,players:[{hand:[tile,3,4],melds:[],river:[]}]};
}
function recorded(tile,due=today){
  return {id:'1_0_'+tile,recordId:'1_0',stage:0,due,n:{level:'Shape'},snapshot:position(tile)};
}
function trainData(...redo){
  return {redo,history:{},missed:[],skills:{},difficulty:'Auto',results:[{recordId:'1_0',concepts:['shape'],errors:['Shape']}]};
}
function lineup(data,extra={}){
  let seed=42;
  return Coaching.session(data,today,{report:Report,practice:Practice,restore:s=>s,variant:()=>null,random:()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296,...extra});
}
test('mixed sessions require a real recorded mistake',()=>{
  assert.deepEqual(lineup(trainData()),[]);
  assert.deepEqual(lineup(trainData({...recorded(1),snapshot:{}})),[]);
});
test('mixed sessions cap at five with three original decisions and a variation',()=>{
  const items=lineup(trainData(...[1,2,3,4,5,6].map(i=>recorded(i))),{variant:()=>({board:position(8)})});
  assert.deepEqual(items.map(x=>x.kind),['retry','retry','variant','retry','fresh']);
});
test('mixed overdue positions precede early and fresh practice',()=>{
  const early=recorded(1,'2026-02-01'),late=recorded(2,'2025-12-01');
  assert.equal(lineup(trainData(early,late))[0].q,late);
});
test('mixed recurring concepts break same-date ties',()=>{
  const other=recorded(1);other.n.level='Risky push';
  const focus=recorded(2);
  assert.equal(lineup(trainData(other,focus))[0].q,focus);
});
test('mixed repeat ids and equivalent reordered hands are skipped',()=>{
  const a=recorded(1),b=recorded(2),c=recorded(3);
  b.snapshot.players[0].hand=[4,3,1];c.id=a.id;
  const data=trainData(a,b,c);
  data.missed=[{topic:'efficiency',rack:true,choices:[4,1,3],due:today}];
  const items=lineup(data);
  assert.equal(items.filter(x=>x.kind==='retry').length,1);
  assert.equal(items.some(x=>x.kind==='review'),false);
});
test('mixed variant cannot duplicate an original or collapse red fives',()=>{
  const items=lineup(trainData(recorded(34),recorded(4)),{variant:()=>({board:position(4)})});
  assert.equal(items.filter(x=>x.kind==='retry').length,2);
  assert.equal(items.some(x=>x.kind==='variant'),false);
});
test('mixed planning never changes saved queues, skill history or original boards',()=>{
  const data=trainData(recorded(1)),before=structuredClone(data);
  lineup(data);assert.deepEqual(data,before);
});
test('mixed generated items are distinct and target the existing weakness plan',()=>{
  const data=trainData(recorded(1)),topics=Report.training(data).topics;
  const qs=lineup(data).slice(1).map(x=>x.q);
  assert.ok(qs.length>0&&qs.every(q=>topics.includes(q.topic)));
  assert.equal(new Set(qs.map(Practice.key)).size,qs.length);
});
test('mixed due quiz reviews precede fresh questions and exclude pending early questions',()=>{
  const data=trainData(recorded(1)),qs=lineup(data).slice(1).map(x=>x.q);
  const due={...qs[0],stage:2,due:today},early={...qs[1],stage:2,due:'2026-02-01'};
  data.missed=[early,due];
  const items=lineup(data);
  assert.equal(items[1].kind,'review');assert.equal(items[1].q,due);
  assert.ok(items.slice(2).every(({q})=>![due,early].some(x=>Practice.key(x)===Practice.key(q))));
});
test('mixed planning reserves daily, personal and paused question identities',()=>{
  const data=trainData(recorded(1)),qs=lineup(data).slice(1).map(x=>x.q);
  ['daily','personal','paused'].forEach((k,i)=>data[k]={deck:[qs[i]]});
  const keys=qs.slice(0,3).map(Practice.key);
  assert.ok(lineup(data).slice(1).every(({q})=>!keys.includes(Practice.key(q))));
});
test('mixed manual-score concealment excludes the hidden hand',()=>{
  const d=trainData(recorded(1));d.match={physical:true,history:[{film:'1_0'}],result:{winner:0,score:{}}};
  assert.deepEqual(lineup(d),[]);d.match.result.revealed=true;assert.equal(lineup(d)[0].kind,'retry');
});
test('mixed generated reviews retain the 1/3/7/14 day schedule without promotions',()=>{
  const d=trainData(recorded(1));let date=today;
  d.missed=[{...lineup(d)[1].q,due:today,stage:0}];
  for(const n of [1,3,7,14]){
    const item=Coaching.session(d,date,{report:Report,practice:Practice,restore:s=>s,variant:()=>null})[1];
    assert.equal(item.kind,'review');Practice.record(d,item.q,true,date,true);
    date=Practice.nextDay(date,n);assert.equal(d.missed[0].due,date);
  }
  assert.deepEqual(d.skills[d.missed[0].topic].recent,[]);
});

function series(count,make=()=>({})){
  const d=sample({},Array(count).fill(1));
  d.results.forEach((h,i)=>Object.assign(h,{efficient:[i%2,1],win:false,deal:false},make(i)));
  return d;
}
const trends=(d,n=10)=>Report.trends(d,n);
test('coach windows use the last 10, 25 or 50 completed matches',()=>{
  const d=series(110,i=>({efficient:[i,110]}));
  for(const n of [10,25,50]){
    const t=trends(d,n);
    assert.equal(t.current.matches,n);assert.equal(t.prior.matches,n);
    assert.equal(t.current.skills.efficient.total,n*110);
    assert.equal(t.current.skills.efficient.right-t.prior.skills.efficient.right,n*n);
  }
});
test('coach windows deduplicate hands and group repeats under one match',()=>{
  const d=sample({efficient:[1,2]},[4,2,1]);
  d.results.push({...d.results[0]});
  const t=trends(d);
  assert.equal(t.current.matches,3);assert.equal(t.current.hands,7);
  assert.equal(t.current.skills.efficient.total,14);
});
test('coach comparisons require two complete non-overlapping windows',()=>{
  for(const n of [10,25,50]){
    assert.equal(trends(series(n*2-1),n).prior,null);
    const t=trends(series(n*2,i=>({efficient:[Number(i>=n),1]})),n);
    assert.equal(t.current.skills.efficient.delta,100);
  }
});
test('coach empty and short histories report actual coverage',()=>{
  for(const n of [0,1,9]){
    const t=trends(series(n));
    assert.equal(t.current.matches,n);assert.equal(t.short,true);
    assert.equal(t.prior,null);assert.equal(t.current.skills.efficient.percent,null);
  }
});
test('coach windows skip partial, conflicting and unidentifiable records',()=>{
  const d=series(6);delete d.results[0].recordId;d.results[1].partial=true;
  d.results[2].place=null;d.results.push({...d.results[3],place:4});
  assert.equal(trends(d).current.matches,2);
});
test('coach skill rankings weight graded opportunities and avoid false tie winners',()=>{
  const d=series(10,i=>({efficient:i?[1,1]:[0,91],pressure:[1,2],calls:[1,2],reach:[0,0]}));
  const t=trends(d);
  assert.equal(t.current.skills.efficient.percent,9);
  assert.equal(t.weakest,'efficient');assert.equal(t.strongest,null);
  d.results.forEach(h=>h.calls=[2,2]);
  assert.equal(trends(d).strongest,'calls');
});
test('coach skill changes suppress small or malformed prior denominators',()=>{
  const d=series(20,i=>({calls:i<10?[0,1]:[1,1]}));d.results[0].calls=[2,1];
  const t=trends(d);
  assert.equal(t.current.skills.calls.delta,null);assert.equal(t.prior.skills.calls.total,9);
});
test('coach improving and declining habits count affected hands once',()=>{
  const d=series(20,i=>({concepts:i<10?['speed','speed']:['shape'],errors:i<10?['Efficiency','Efficiency']:['Shape']}));
  const t=trends(d);
  assert.equal(t.current.flags.speed.delta,-100);
  assert.equal(t.current.flags.shape.delta,100);
  assert.equal(t.prior.flags.speed.right,10);
});
test('coach mistakes in a window prioritize severity and exclude older flags',()=>{
  const d=series(11,i=>i===0?{concepts:['value'],errors:['Dora']}:i<4?{concepts:['win'],errors:['Blunder']}:{});
  const t=trends(d);
  assert.deepEqual(t.observations.habits.map(x=>x.category),['win','speed']);
  assert.equal(t.current.flags.value.right,0);
});
test('coach decision accuracy counts each replay move once including trade-offs',()=>{
  const d=series(10);films(d).forEach(h=>h.notes=[{...goodMove,level:'Trade-off',reach:true,calls:true},weakMove,{move:'Kan',level:'OK'}]);
  const t=trends(d);
  assert.deepEqual([t.current.decisions.right,t.current.decisions.total,t.current.decisions.percent],[10,20,50]);
  d.films=d.films.slice(-6);assert.equal(trends(d).current.replayMatches,6);
  d.films=[];assert.equal(trends(d).current.decisions.percent,null);
});
test('coach outcomes omit unknown and conflicting flags without changing skill counts',()=>{
  const d=series(12,i=>({win:i<3,deal:i===1||i===4}));
  delete d.results[3].deal;
  const t=trends(d);
  assert.equal(t.current.wins.total,9);assert.equal(t.current.deals.right,1);
  assert.equal(t.current.skills.efficient.total,10);
  assert.equal(trends(d,25).current.wins.percent,20);
});
test('coach charts follow completion order, retain gaps and never mutate saves',()=>{
  const d=series(10,i=>({efficient:i===4?[0,0]:[i,10]}));
  d.results.reverse();const before=structuredClone(d),t=trends(d);
  assert.deepEqual(t.chart.map(x=>x.efficient.percent),[90,80,70,60,50,null,30,20,10,0]);
  assert.deepEqual(d,before);
});
