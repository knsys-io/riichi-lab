const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function open(){
  const script=fs.readFileSync('Riichi Lab.html','utf8').split('<script>')[1].split('</script>')[0];
  const elements={},data=new Map(),jobs=new Map();let n=0,now=0;
  const el=id=>elements[id]??={dataset:{},classList:{toggle(){}},setAttribute(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},focus(){}};
  const ctx=vm.createContext({structuredClone,performance:{now:()=>now},window:{scrollTo(){}},
    document:{getElementById:el,body:el('body'),documentElement:el('root'),addEventListener(){},querySelector:()=>null},
    localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},
    setTimeout(fn){jobs.set(++n,fn);return n;},clearTimeout(id){jobs.delete(id);},
    tickClock(ms){now+=ms;const work=[...jobs.values()];jobs.clear();work.forEach(f=>f());}
  });
  vm.runInContext(script,ctx);vm.runInContext('let clockSeed=555;Math.random=()=> (clockSeed=(Math.imul(clockSeed,1664525)+1013904223)>>>0)/4294967296;',ctx);
  return s=>vm.runInContext(s,ctx);
}
test('Blind turns suppress suggested discards, protect the draw and preserve time through rearranging',()=>{
  const run=open();
  run("go('play');saved.step=true;Blind.handle('time5');Play.handle('start4');const g=saved.match,hand=g.players[0].hand,draw=hand.at(-1),first=hand[0]");
  assert.equal(run("g.physical&&g.blind&&g.unsorted"),true);
  assert.match(run('page.innerHTML'),/play-tryKan/);
  assert.doesNotMatch(run('page.innerHTML'),/play-discard|Simulation Lab/);
  run('tickClock(2400);Blind.move(g,0,4);Blind.move(g,13,0)');
  assert.ok(run('hand[4]===first&&hand.at(-1)===draw'));
  run("Play.handle('reach')");
  assert.ok(run('modal.open'));
  run('tickClock(6000);modal.close();tickClock(100);tickClock(2700)');
  assert.equal(run('g.phase'),'react');
  assert.equal(run("g.last.tile===draw&&saved.timed[5].expired===1"),true);
});
test('Blind call controls are constant and invalid calls cannot consume the discard',()=>{
  const run=open();
  run("saved.step=true;saved.blind=true;go('play');Play.handle('start4');const g=saved.match;g.phase='react';g.turn=2;g.last={from:2,tile:27};g.players[2].river=[27];g.players[0].hand=M.parse('123m456p789s1234z');Play.open()");
  for(const a of ['tryChi','tryPon','tryKan','ron','pass'])assert.ok(run("page.innerHTML.includes('play-"+a+"')"));
  run("Play.handle('tryChi')");
  assert.equal(run("g.phase==='react'&&modal.open"),true);
  run("modal.close();tickClock(100);Play.handle('pass')");
  assert.equal(run('g.phase'),'turn');
});
test('Blind tenpai response and self-review precede results',()=>{
  const run=open();
  run("saved.step=true;saved.blind=true;go('play');Play.handle('start4');const g=saved.match;g.players[0].hand=M.parse('234567m345p45s22p');Match.finish(g);Play.open()");
  assert.match(run('page.innerHTML'),/blind-ready/);
  assert.doesNotMatch(run('page.innerHTML'),/Self-review/);
  run("Blind.handle('ready')");
  assert.match(run('page.innerHTML'),/Compare with coach/);
  run("Blind.handle('reveal')");
  assert.match(run('page.innerHTML'),/Your declaration was correct/);
});
test('One-tile variants leave the live game intact and do not advance the original schedule',()=>{
  const run=open();
  run("const g=Match.create(4,()=>.321);saved.match=g;Replay.capture(g);const snap=structuredClone(g.recording);saved.redo=[{id:'1_0_0',snapshot:snap,stage:0,due:day(),n:{hand:g.players[0].hand,level:'Shape',tile:0,reason:'Test'}}];const original=JSON.stringify(g);const v=Mistakes.variant(Replay.restore(snap,0),()=>.56)");
  assert.equal(run("v.board.players[0].hand.filter((x,i)=>x!==g.players[0].hand[i]).length"),1);
  run("Mistakes.handle('home');Mistakes.handle('vary_0');Mistakes.handle('answer_0')");
  assert.match(run('page.innerHTML'),/What changed/);
  assert.equal(run("JSON.stringify(g)===original&&saved.redo[0].stage===0&&saved.conceptPractice.shape.variants===1"),true);
});
test('Only scheduled successes advance mastery. Misses reset it.',()=>{
  const run=open();
  run("const q={stage:0,due:day(),n:{level:'Shape'}};saved.redo=[q];Mistakes.schedule(q,true);Mistakes.schedule(q,true)");
  assert.equal(run('q.stage'),1);
  run("q.due=day();Mistakes.schedule(q,false)");
  assert.equal(run('q.stage'),0);
  for(const gap of [1,3,7,30])assert.ok(run('q.due=day();Mistakes.schedule(q,true);q.due===Practice.nextDay(day(),'+gap+')'));
  run("q.due=day();Mistakes.schedule(q,true)");
  assert.equal(run('saved.conceptPractice.shape.mastered'),1);
});
