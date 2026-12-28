const test=require('node:test'),assert=require('node:assert/strict');
const Report=require('./report');
const M=require('./engine'),D=require('./decision');
function compared(hand,original,retry){
  const s={hand:M.parse(hand),melds:[],seat:29,round:27,indicators:[],own:[],extra:[],opponents:[1,2,3].map(()=>({river:[]}))};
  const rows=M.rank(D.evaluate(s),'Balanced');
  const note={tile:M.parse(original)[0],move:'Discard',recommended:rows[0].tile};
  return Report.cuts(note,rows,{tile:M.parse(retry)[0],move:'Discard'});
}
test('comparison preserves original, retry and current coach metrics in order',()=>{
  const {cuts}=compared('3456m1135p126679s','9s','6m');
  assert.deepEqual(cuts.map(c=>[M.code(c.row.tile),c.row.shanten,c.row.ukeire]),[['9s',2,20],['6m',2,24],['3m',2,24]]);
});
test('comparison merges repeated roles while keeping red and ordinary fives distinct',()=>{
  const rows=[34,4].map(tile=>({tile,shanten:1,draws:[],plan:{}}));
  const result=Report.cuts({tile:4,move:'Riichi'},rows,{tile:34,move:'Discard'});
  assert.deepEqual(result.cuts.map(c=>c.row.tile),[4,34]);
  assert.deepEqual(result.cuts[1].roles,['Retry','Current coach']);
  assert.equal(Report.cuts({tile:34,move:'Discard'},rows,{tile:34,move:'Discard'}).cuts.length,1);
});
test('comparison backfire uses the current coach as the baseline and preserves both directions',()=>{
  const {cuts}=compared('45789m3468p12389s','6p','9s');
  const tiles=list=>list.map(d=>[M.code(d.tile),d.left]);
  assert.deepEqual(tiles(cuts[0].backfire.lost),[['6p',3],['7p',4]]);
  assert.deepEqual(tiles(cuts[0].backfire.gained),[['7s',4],['9s',3]]);
  assert.equal(cuts[1].backfire,null);
});
test('comparison distinguishes historical recommendations including tile zero and never fabricates missing data',()=>{
  const rows=[1,0].map(tile=>({tile,shanten:1,draws:[],plan:{}}));
  const n={tile:0,move:'Discard',other:{tile:0}};
  const view=Report.cuts(n,rows);
  assert.equal(view.historical,0);
  assert.equal(view.coach,1);
  delete n.other;
  assert.equal(Report.cuts(n,rows).historical,null);
  assert.equal(Report.cuts({move:'Pass',tile:0},rows),null);
});

const entry=(level,id,extra={})=>({id,n:{level,...extra}});
const ids=(rows,...args)=>Report.ranked(rows,...args).map(e=>e.id);
test('priority puts a missed win above a large efficiency blunder',()=>{
  assert.deepEqual(ids([entry('Blunder',0,{gap:50}),entry('Blunder',1,{reason:'You passed a legal ron.'})]),[1,0]);
});
test('priority ranks blunders above risky pushes and filters critical mistakes',()=>{
  const rows=[entry('Risky push',0,{gap:60}),entry('Shape',1),entry('Blunder',2)];
  assert.deepEqual(ids(rows,'critical'),[2,0]);
});
test('priority uses the rating gap after severity saturates',()=>{
  const rows=[entry('Shape',1,{gap:30}),entry('Shape',2,{gap:40})];
  assert.deepEqual(ids(rows),[2,1]);
  assert.deepEqual(Report.analyze(rows).misses,Report.ranked(rows));
});
test('priority preserves input order for exact ties',()=>{
  assert.deepEqual(ids([entry('Shape',2),entry('Shape',1)]),[2,1]);
});
test('priority excludes accepted trade-offs but retains missed riichi decisions',()=>{
  assert.deepEqual(ids([entry('Trade-off',1),entry('Trade-off',2,{reach:false})],'reach'),[2]);
});
test('priority ignores forced ungraded moves',()=>{
  const rows=[entry('OK',1,{move:'Discard'}),entry('Shape',2)];
  assert.deepEqual(ids(rows),[2]);
  assert.equal(Report.analyze(rows).total,1);
});
test('priority filters by concept without changing severity order',()=>{
  const rows=[entry('Furiten',1),entry('Review call',2),entry('Dead wait',3)];
  assert.deepEqual(ids(rows,'waits'),[3,1]);
  assert.deepEqual(ids(rows,'call'),[2]);
});
test('priority chronological view restores original order without mutating history',()=>{
  const rows=[entry('Shape',1),entry('Blunder',2),entry('Risky push',3)];
  assert.deepEqual(ids(rows),[2,3,1]);
  assert.deepEqual(ids(rows,'all','time'),[1,2,3]);
  assert.deepEqual(rows.map(e=>e.id),[1,2,3]);
});

const plan=(results,extra={})=>Report.training({results,...extra});
test('distinct hands outrank repeated flags and duplicate records',()=>{
  const h={recordId:'a',errors:['Risky push','Risky push','Risky push']};
  assert.equal(plan([h,h,{errors:['Shape']},{errors:['Shape']}]).ranked[0].k,'shape');
});
test('severity before recency',()=>assert.equal(plan([{errors:['Risky push']},{errors:['Shape']}]).ranked[0].k,'defense'));
test('latest equal severity wins deterministically',()=>{
  const rows=[{errors:['Shape']},{errors:['Dora']}];
  assert.equal(plan(rows).ranked[0].k,'value');
  assert.deepEqual(plan(rows),plan(rows));
});
test('all nine concepts map to supported decks',()=>{
  for(const k of Object.keys(Report.concepts)){
    const p=plan([{concepts:[k],errors:['Blunder']}]);
    assert.equal(p.ranked[0].k,k);
    assert.equal(p.topics.length,5);
    assert.ok(p.topics.every(t=>require('./drills').topics[t]));
  }
});
test('legacy counters and empty profiles',()=>{
  assert.equal(plan([{pressure:[0,3]}]).topics[0],'defense');
  assert.equal(new Set(plan([]).topics).size,3);
});
test('mastered concepts cool until a new active error',()=>{
  const rows=[{errors:['Shape','Dora']},{errors:['Shape']}],extra={conceptPractice:{shape:{mastered:1}}};
  assert.equal(plan(rows,extra).ranked[0].k,'value');
  assert.equal(plan(rows,{...extra,redo:[{n:{level:'Shape'}}]}).ranked[0].k,'shape');
});
test('training respects selected window',()=>{
  const results=[{errors:['Risky push']},{errors:['Shape']}];
  assert.equal(Report.training({results},1).ranked[0].k,'shape');
  assert.equal(results.length,2);
});

const today='2026-12-27';
const daily=data=>Report.summary(data,today);
const quizRow=(day,right,total,kind='mix')=>({day,right,total,kind});
test('summary empty profile has no invented accuracy or skill',()=>{
  const s=daily({});
  assert.equal(s.accuracy,null);
  assert.equal(s.delta,null);
  assert.equal(s.skills.length,0);
  assert.equal(s.next,'start-mix');
});
test('summary weights by question count and ignores other dates',()=>{
  const s=daily({sessions:[quizRow(today,1,1),quizRow(today,4,9),quizRow('2026-12-26',1,2),quizRow('2026-12-25',0,8)]});
  assert.equal(s.accuracy,50);
  assert.equal(s.delta,40);
  assert.equal(s.questions,10);
});
test('summary session compares only the five previous sets of the same kind',()=>{
  const current=quizRow(today,1,2);
  const s=Report.summary({sessions:[current,quizRow(today,1,1,'rules'),...Array(5).fill(quizRow(today,2,2)),quizRow(today,0,10)]},today,
    {...current,deck:[{topic:'fu'},{topic:'rules'}],results:[{ok:true},{ok:false}]});
  assert.equal(s.delta,-50);
  assert.equal(s.skills[0].key,'fu');
  assert.equal(s.next,'start-rules');
});
test('summary daily skill accuracy ignores other days and malformed records',()=>{
  const s=daily({practiceLog:[{date:today,k:'score',ok:false},{date:today,k:'speed',ok:true},
    {date:today,k:'unknown',ok:true},{date:'2026-12-26',k:'score',ok:true}]});
  assert.deepEqual(s.skills.map(x=>x.key),['speed','score']);
  assert.equal(s.next,'advanced-score');
  assert.equal(s.questions,0);
});
test('summary equal skill rates have no arbitrary weakest label',()=>{
  const s=daily({practiceLog:['speed','value'].map(k=>({date:today,k,ok:true}))});
  assert.equal(s.weakest,null);assert.equal(s.strongest,null);
});
test('summary daily match totals count each hand once and preserve losses',()=>{
  const h={recordId:'abc',day:today,win:true,delta:3000,errors:[]};
  const s=daily({results:[h,h,{day:today,deal:true,delta:-5100,errors:[]},{day:'2026-12-26',win:true}]});
  assert.deepEqual(s.match,{hands:2,wins:1,dealIns:1,points:-2100});
});
test('summary recurring mistakes require different hands and support legacy levels',()=>{
  const h={errors:['Shape','Shape'],recordId:'a'};
  assert.equal(daily({results:[h,h]}).recurring.length,0);
  const s=daily({results:[h,{recordId:'b',concepts:['shape']}]});
  assert.equal(s.recurring[0].hands,2);
  assert.equal(s.next,'advanced-speed');
});
test('summary prioritizes the oldest due queue and separates overdue from today',()=>{
  const data={redo:[{due:'2026-12-25',n:{level:'Shape'}}],missed:[{due:today},{due:'2026-12-28'}]};
  const before=structuredClone(data),s=daily(data);
  assert.equal(s.next,'film-daily');assert.equal(s.overdue,1);assert.equal(s.due,2);
  assert.deepEqual(data,before);
  assert.equal(daily({missed:[{}],paused:{kind:'review'}}).next,'resume');
});
