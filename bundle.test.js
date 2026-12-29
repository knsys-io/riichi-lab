const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const crypto=require('node:crypto');
function portableHarness(){
  const html=fs.readFileSync('Riichi Lab.html','utf8').replace(/\r\n/g,'\n');
  const script=html.split('<script>')[1].split('</script>')[0];
  assert.ok(html.includes('sha256-'+crypto.createHash('sha256').update(script).digest('base64')));
  assert.doesNotMatch(html,/<script [^>]*src=|<link rel="stylesheet"|url\((?:hills|summit).svg\)/);
  const store=new Map(),tab=new Map();
  function open(schedule=setTimeout){
    const el={};
    const element=id=>el[id]??={classList:{toggle(){}},dataset:{},showModal(){this.open=true},close(){this.open=false},focus(){},setAttribute(){},addEventListener(){}};
    const clicks=[],changes=[],keys=[];
    const ctx=vm.createContext({
      shortcut:key=>keys.forEach(f=>f({key,shiftKey:true,target:{closest:()=>null},preventDefault(){}})),
      change:(id,value)=>changes.forEach(fn=>fn({target:{id,value}})),
      click:(a,mode='play')=>clicks.forEach(fn=>fn({preventDefault(){},target:{closest:()=>({dataset:{action:mode?mode+'-'+a:a}})}})),
      toggleTheme:()=>clicks.forEach(fn=>fn({preventDefault(){},target:{closest:()=>({dataset:{action:'theme'}})}})),
      window:{scrollTo(){}},document:{documentElement:{classList:{toggle(k,v){this[k]=v}}},body:element('body'),getElementById:element,addEventListener(k,f){if(k==='click')clicks.push(f);if(k==='change')changes.push(f);if(k==='keydown')keys.push(f)},querySelector:()=>null},
      sessionStorage:{getItem:k=>tab.get(k),setItem:(k,v)=>tab.set(k,v),removeItem:k=>tab.delete(k)},
      localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},structuredClone,performance,clearTimeout,setTimeout:schedule
    });
    vm.runInContext(script,ctx);
    return code=>vm.runInContext(code,ctx);
  }
  return {store,open};
}

test('duplicate profile IDs keep the first owner and skip reserved or occupied slots',()=>{
  const {store,open}=portableHarness();
  const registry='riichi-lab-players-v1';
  const players=[{id:0,name:'First'},{id:0,name:'Second'},{id:1,name:'Third'},{id:1,name:'Fourth'}];
  store.set(registry,JSON.stringify({active:0,players}));
  store.set('riichi-lab-v2',JSON.stringify({weeklyGoal:6}));
  store.set('riichi-lab-v2-player-2',JSON.stringify({weeklyGoal:7}));
  const first=open();
  assert.equal(first('Profiles.name()'),'First');
  assert.equal(first('saved.weeklyGoal'),6);
  const repaired=JSON.parse(store.get(registry));
  assert.deepEqual(repaired.players.map(p=>p.id),[0,3,1,4]);
  first("window.location={reload(){}};Profiles.handle('switch3')");
  const second=open();
  assert.equal(second('Profiles.name()'),'Second');
  assert.equal(second('saved.weeklyGoal'),undefined);
  second("window.location={reload(){}};saved.weeklyGoal=2;Profiles.handle('switch0')");
  assert.equal(open()('saved.weeklyGoal'),6);
  assert.equal(JSON.parse(store.get('riichi-lab-v2-player-3')).weeklyGoal,2);
  assert.equal(JSON.parse(store.get('riichi-lab-v2-player-2')).weeklyGoal,7);
});

test('WWYD backup validates every bank before preview and opens boundary indices',async()=>{
  const {store,open}=portableHarness();
  const run=open();
  const lengths=JSON.parse(run('JSON.stringify([...PuzzleBank,null,...CommunityBank].map(bank=>bank?.length))'));
  const invalid=[[],false,'1',{'01':0},{2:0},{6:0},{0:-1},{0:0.5},{0:'1'},{0:null}];
  for(const [book,size] of lengths.entries()){
    if(size===null)continue;
    invalid.push({[book]:size});
    for(const index of [0,size-1]){
      run('Object.assign(saved,Backup.decode(Backup.encode({...saved,puzzleBook:'+book+',puzzleIndex:{'+book+':'+index+'}})).data);WWYD.handle("open")');
      assert.equal(run('saved.puzzleIndex[saved.puzzleBook]'),index);
    }
  }
  const baseline=new Map(store);
  for(const indices of invalid){
    await run('Backup.choose({files:[{text:async()=>Backup.encode({...saved,puzzleBook:0,puzzleIndex:'+JSON.stringify(indices)+'})}]})');
    assert.match(run('modal.innerHTML'),/Cannot read backup/);
    assert.deepEqual(store,baseline);
  }
  run('Object.assign(saved,Backup.decode(Backup.encode({...saved,puzzleBook:2,puzzleIndex:{}})).data);WWYD.handle("open")');
  assert.equal(run('saved.puzzleBook'),2);
});

test('tobi presets, custom toggle and existing settings',()=>{
  const run=portableHarness().open(()=>0);
  run("House.handle('extended')");
  assert.equal(run('saved.rules.tobi'),true);
  run("House.handle('tobi')");
  assert.equal(run('saved.rules.tobi'),false);
  run("House.handle('classic')");
  assert.ok(!run('saved.rules.tobi'));
});
function retryFixture(hand='3456m1135p126679s'){
  const h=portableHarness(),run=h.open(()=>0);
  run(`const reviewGame=saved.match=Match.create(4,()=>.42,false);
    reviewGame.players[0].hand=M.parse('${hand}');
    // Allocate the chosen hand and indicator from the same physical wall.
    reviewGame.aka=reviewGame.players[0].hand.some(M.red);
    const reviewPool=M.wall(reviewGame.aka);
    for(const t of [...reviewGame.players[0].hand,32])reviewPool.splice(reviewPool.indexOf(t),1);
    for(const p of reviewGame.players.slice(1))p.hand=reviewPool.splice(0,13);
    reviewGame.dead=reviewPool.splice(0,13);reviewGame.dead.splice(4,0,32);
    reviewGame.wall=reviewPool;
    Replay.capture(reviewGame);
    const candidates=Match.analyze(reviewGame,0),bestCut=candidates[0].tile,badCut=candidates.at(-1).tile;
    Match.reviewMove(reviewGame,true,{type:'Discard',tile:badCut},candidates);
    Object.assign(reviewGame.notes[0],{level:'Blunder',reason:'ORIGINAL_EXPLANATION'});
    reviewGame.log.push('FUTURE_DISCARD');
    Match.discard(reviewGame,badCut);
    while(reviewGame.phase!=='result'){
      Match.resolve(reviewGame,null,false,()=>null);
      if(reviewGame.phase==='turn')Match.discard(reviewGame,reviewGame.players[reviewGame.turn].hand.at(-1));
    }
    Replay.capture(reviewGame);
    const item=saved.redo[0],recordedHand=saved.films[0].hands[0];
    saved.lastReview=reviewGame.history;
    const retryNow=()=>Replay.handle('attempt_'+item.id);
    const answerWith=t=>{Replay.handle('tile_'+t);Replay.handle('discard')};
    persist()`);
  return {...h,run};
}
const hiddenReview=/decision-outcome|ORIGINAL_EXPLANATION|FUTURE_DISCARD|You played|Balanced ·|bot-rack|film-outlook|film-simulate|frame-slider/;
test('interactive ranked review launches a retry without showing answers in the report',()=>{
  const {run}=retryFixture();
  run("click('previous')");
  const text=run('modal.innerHTML');
  assert.doesNotMatch(text,/decision-outcome|ORIGINAL_EXPLANATION|→ 3m|<b>Alternative/);
  assert.match(text,/Highest priority/);
  run("click('sort_dialog_time');click('sort_dialog_critical')");
  const filtered=run("$('review-dialog').innerHTML");
  assert.match(filtered,/aria-pressed="true" data-action="play-sort_dialog_time"/);
  assert.match(filtered,/aria-pressed="true" data-action="play-sort_dialog_critical"/);
  assert.doesNotMatch(filtered,/decision-outcome|ORIGINAL_EXPLANATION/);
  run("click('inspect_dialog_0')");
  assert.match(run("$('answer-dialog-0').innerHTML"),/decision-outcome.*ended in a draw/);
  const retry=text.match(/film-(attempt_[0-9_]+)/);
  assert.ok(retry);
  run("click('"+retry[1]+"','film')");
  assert.match(run('page.innerHTML'),/What would you do/);
});
test('interactive quick review and normal replay gate flagged explanations',()=>{
  const {run}=retryFixture();
  run("reviewGame.length=1;go('play')");
  assert.doesNotMatch(run('page.innerHTML'),/decision-outcome|ORIGINAL_EXPLANATION/);
  run("click('inspect_quick_0')");
  assert.match(run("$('answer-quick-0').innerHTML"),/decision-outcome/);
  run("Replay.handle('open_'+recordedHand.id)");
  assert.doesNotMatch(run('page.innerHTML'),/decision-outcome|ORIGINAL_EXPLANATION|Balanced ·|You played/);
  run("Replay.handle('answer')");
  assert.match(run('page.innerHTML'),/ORIGINAL_EXPLANATION/);
  assert.match(run('page.innerHTML'),/decision-outcome.*ended in a draw/);
  run("recordedHand.notes[0].level='Trade-off';Replay.handle('open_'+recordedHand.id)");
  assert.doesNotMatch(run('page.innerHTML'),/decision-outcome/);
  assert.match(run('page.innerHTML'),/Show hand result/);
  run("Replay.handle('answer')");
  assert.match(run('page.innerHTML'),/Reasonable trade-off/);
});
test('interactive retry hides future information, opponent tiles and recommendation while selecting',()=>{
  const {run}=retryFixture();
  run("retryNow();Replay.handle('tile_'+badCut);Replay.handle('reveal');Replay.handle('outlook')");
  assert.match(run('page.innerHTML'),/Reveal answer/);
  assert.doesNotMatch(run('page.innerHTML'),hiddenReview);
  assert.equal(run('item.stage'),0);
});
test('interactive correct discard earns exactly one scheduled success',()=>{
  const {run,open}=retryFixture();
  run("retryNow();answerWith(bestCut);Replay.handle('discard')");
  assert.match(run('page.innerHTML'),/Good choice/);
  assert.match(run('page.innerHTML'),/Original move · Decision worth reviewing/);
  assert.equal(open(()=>0)('saved.redo[0].stage'),1);
  assert.equal(run('saved.conceptPractice[Report.concept(item.n)].attempts'),1);
});
test('interactive equivalent alternate discard receives credit',()=>{
  const {run}=retryFixture();
  run("retryNow();answerWith(candidates[1].tile)");
  assert.equal(run('candidates[0].plan.rating'),run('candidates[1].plan.rating'));
  assert.match(run('page.innerHTML'),/Good choice/);
});
test('interactive incorrect retry reveals feedback, leaving the original match intact',()=>{
  const {run}=retryFixture();
  run('const priorMatch=JSON.stringify(saved.match);retryNow();answerWith(badCut)');
  assert.match(run('page.innerHTML'),/Review this move/);
  assert.match(run('page.innerHTML'),/ORIGINAL_EXPLANATION/);
  assert.equal(run('item.stage'),0);
  assert.equal(run('JSON.stringify(saved.match)'),run('priorMatch'));
});
test('interactive reveal earns no mastery even at the final stage',()=>{
  const {run}=retryFixture();
  run("item.stage=4;const beforeReveal=JSON.stringify(saved);retryNow();Replay.handle('answer');answerWith(bestCut)");
  assert.match(run('page.innerHTML'),/Answer revealed/);
  assert.match(run('page.innerHTML'),/ORIGINAL_EXPLANATION/);
  assert.match(run('page.innerHTML'),/decision-outcome/);
  assert.equal(run('JSON.stringify(saved)'),run('beforeReveal'));
});
test('interactive legacy archive fallback works without scheduling a mastered move',()=>{
  const {run}=retryFixture();
  run("saved.redo=[];delete recordedHand.deal;delete recordedHand.rules;retryNow();answerWith(bestCut)");
  assert.match(run('page.innerHTML'),/schedule unchanged/);
  assert.equal(run('saved.redo.length'),0);
  run("saved.films=[];click('previous')");
  assert.doesNotMatch(run('modal.innerHTML'),/film-attempt/);
  assert.match(run('modal.innerHTML'),/Reveal answer/);
});
test('interactive rotated archive retries from a backed-up snapshot with legal red-five choices',()=>{
  const {run,open}=retryFixture('34056m1135p12669s');
  run("saved.films=[];item.snapshot.frames[0][8]=String.fromCharCode(65+4);Object.assign(saved,Backup.decode(Backup.encode(saved)).data);persist()");
  const restored=open(()=>0);
  restored("click('previous');Replay.handle('attempt_'+saved.redo[0].id)");
  const html=restored('page.innerHTML');
  const button=id=>html.match(new RegExp('<button[^>]*data-action="film-tile_'+id+'"[^>]*>'))[0];
  for(const id of [4,34])assert.match(button(id),/ disabled/);
  assert.doesNotMatch(button(2),/ disabled/);
  assert.doesNotMatch(html,hiddenReview);
});
test('interactive next retry clears feedback and selection',()=>{
  const {run}=retryFixture();
  run("const secondRetry=structuredClone(item);secondRetry.id='876_0_0';saved.redo.push(secondRetry);Replay.handle('assignment_'+item.id+'x'+secondRetry.id);Replay.handle('tile_'+badCut);Replay.handle('answer')");
  assert.match(run('page.innerHTML'),/Next position/);
  assert.equal(run('item.stage'),0);
  assert.match(run('page.innerHTML'),/Answer revealed/);
  run("Replay.handle('next')");
  assert.match(run('page.innerHTML'),/Select a discard/);
  assert.doesNotMatch(run('page.innerHTML'),hiddenReview);
  assert.equal(run('secondRetry.stage'),0);
});

test('comparison renders the evaluated two-draw probabilities and exact lost tiles only after submission',()=>{
  const {run}=retryFixture();
  run("retryNow();Replay.handle('tile_'+M.parse('9s')[0])");
  assert.doesNotMatch(run('page.innerHTML'),/cut-comparison|Historical coach/);
  run("Replay.handle('discard')");
  const html=run('page.innerHTML');
  assert.match(html,/cut-comparison/);
  assert.equal((html.match(/data-review-cut=/g)||[]).length,3);
  // This match has one visible indicator, unlike the standalone R25 exercise.
  for(const [cut,advance,twice] of [['9s',34,1.5],['3m',36.2,1.9]]){
    const card=html.split('data-review-cut="'+cut+'"')[1].split('</article>')[0];
    assert.ok(card.includes(advance+'%')&&card.includes(twice+'%'),cut);
  }
  for(const d of run("Decision.backfire(candidates.find(r=>r.tile===M.parse('9s')[0]),candidates[0]).lost"))
    assert.ok(html.includes(run('M.code('+d.tile+')')+' × '+d.left));
});
test('comparison shows opponent-specific defense, dora and winning value without invented probabilities',()=>{
  const {run}=retryFixture('88m456m678p667889s');
  run("retryNow();answerWith(bestCut)");
  const html=run('page.innerHTML');
  for(const label of ['Risk by opponent','Dora kept','Average payment','Legal ron copies'])assert.ok(html.includes(label),label);
  assert.ok(html.includes(run("number(candidates[0].plan.wait.points)")));
  assert.ok(html.includes(run('candidates[0].risks[0].reason')));
  assert.doesNotMatch(html,/NaN|undefined%/);
});
test('comparison separates saved and current advice without modifying the recording or practice branch',()=>{
  const {run}=retryFixture();
  run("recordedHand.notes[0].recommended=M.parse('9s')[0];const intact=JSON.stringify(saved.films);click('archive'+saved.films[0].id);click('inspect_dialog_0')");
  const html=run("$('answer-dialog-0').innerHTML");
  assert.match(html,/Historical coach · 9s/);
  assert.match(html,/Current coach · 3m/);
  run("modal.close();Replay.handle('open_'+recordedHand.id);Replay.handle('answer');Replay.handle('branch');Replay.handle('tile_'+bestCut);Replay.handle('discard')");
  assert.match(run('page.innerHTML'),/Practice hand/);
  assert.equal(run('JSON.stringify(saved.films)'),run('intact'));
});
test('comparison legacy recording with missing advice still displays a live evaluation',()=>{
  const {run}=retryFixture();
  run("saved.redo=[];delete recordedHand.deal;delete recordedHand.notes[0].recommended;delete recordedHand.notes[0].other;retryNow();Replay.handle('tile_'+bestCut);Replay.handle('answer')");
  assert.match(run('page.innerHTML'),/Historical coach · Not recorded/);
  assert.match(run('page.innerHTML'),/Current coach · 3m/);
  assert.equal((run('page.innerHTML').match(/data-review-cut=/g)||[]).length,2);
});
test('comparison survives archive rotation from the retry snapshot alone',()=>{
  const {run,open}=retryFixture();
  run('saved.films=[];persist()');
  const again=open(()=>0);
  again("Replay.handle('daily');Replay.handle('answer')");
  assert.match(again('page.innerHTML'),/cut-comparison/);
  assert.match(again('page.innerHTML'),/Current coach · 3m/);
  assert.equal(again('saved.films.length'),0);
});
test('comparison final scheduled success retires once and remains readable',()=>{
  const {run,open}=retryFixture();
  run("item.stage=4;retryNow();answerWith(bestCut);Replay.handle('discard');Replay.handle('answer')");
  assert.match(run('page.innerHTML'),/cut-comparison/);
  const again=open(()=>0);
  assert.equal(again('saved.masteredMoves'),1);
  assert.equal(again('saved.redo.length'),0);
  assert.equal(again('saved.results.length'),1);
});
test('comparison backup import restores the review without storing transient comparison rows',async()=>{
  const {run,open}=retryFixture();
  run("retryNow();Replay.handle('answer');const exportText=Backup.encode(saved);modal.querySelector=()=>true;window.location={reload(){}}");
  assert.doesNotMatch(run('exportText'),/cut-comparison|advancePairs/);
  await run("Backup.choose({files:[{size:exportText.length,text:async()=>exportText}]})");
  run("localStorage.removeItem(saveKey);Backup.handle('confirm')");
  const restored=open(()=>0);
  restored("Replay.handle('daily');Replay.handle('answer')");
  assert.match(restored('page.innerHTML'),/cut-comparison/);
  assert.equal(restored('saved.redo[0].stage'),0);
});
test('comparison profile switching isolates retries and mastery progress',()=>{
  const {run,open,store}=retryFixture();
  store.set('riichi-lab-players-v1',JSON.stringify({active:0,players:[{id:0,name:'A'},{id:1,name:'B'}]}));
  run("retryNow();answerWith(bestCut);window.location={reload(){}};Profiles.handle('switch1')");
  const other=open(()=>0);
  assert.equal(other('saved.redo?.length||0'),0);
  assert.doesNotMatch(other('page.innerHTML'),/ORIGINAL_EXPLANATION|cut-comparison/);
  other("window.location={reload(){}};Profiles.handle('switch0')");
  const again=open(()=>0);
  assert.equal(again('saved.redo[0].stage'),1);
  again("Replay.handle('attempt_'+saved.redo[0].id);Replay.handle('answer')");
  assert.match(again('page.innerHTML'),/cut-comparison/);
});

function tobiHarness(){
  const harness=openingHarness();
  harness.run("g.rules.tobi=true;Replay.capture(g);Match.finish(g,0,true);Replay.capture(g)");
  return harness;
}
test('tobi final standings explain bankruptcy and hide continuation',()=>{
  const {run}=tobiHarness();
  run("go('play')");
  const page=run('page.innerHTML');
  assert.match(page,/Final standings/);
  assert.match(page,/Bankruptcy/);
  assert.match(page,/play-again/);
  assert.doesNotMatch(page,/play-next|final dealer rotation is complete/);
});
test('tobi recorded and practice outcomes explain bankruptcy and older tapes open',()=>{
  const {run}=tobiHarness();
  run('const tobiTape=saved.films.at(-1).hands[0]');
  assert.equal(run('tobiTape.bankrupt.join()'),'1,2,3');
  assert.match(run('tobiTape.outcome'),/Bankruptcy/);
  run("tobiTape.outcome='Earlier hand';Replay.handle('open_'+tobiTape.id);click('branch','film');click('tsumo','film')");
  assert.match(run('page.innerHTML'),/Bankruptcy/);
  run("click('return','film');delete tobiTape.bankrupt;delete tobiTape.rules.tobi;Replay.handle('open_'+tobiTape.id)");
  assert.match(run('page.innerHTML'),/Play from here/);
});
test('tobi backup preserves negative standings, accepts legacy data and rejects invalid metadata',()=>{
  const {run}=tobiHarness();
  run('const tobiDecode=d=>Backup.decode(Backup.encode(d)).data');
  assert.equal(run('tobiDecode(saved).match.scores[1]'),-7000);
  for(const path of ['rules','match.rules','films[0].hands[0].rules']){
    assert.throws(()=>run('(()=>{const d=structuredClone(saved);d.'+path+'={tobi:"false"};tobiDecode(d)})()'),/Invalid Riichi Lab backup/);
  }
  for(const path of ['match.result','match.history[0]','films[0].hands[0]']){
    for(const bad of ['[1,1]','[-1]','[4]','[1.5]','[false]','null','{}'])
      assert.throws(()=>run('(()=>{const d=structuredClone(saved);d.'+path+'.bankrupt='+bad+';tobiDecode(d)})()'),/Invalid Riichi Lab backup/);
  }
  assert.equal(run('delete g.rules.tobi;delete g.result.bankrupt;delete g.history[0].bankrupt;tobiDecode(saved).match.scores[1]'),-7000);
});

function openingHarness(){
  const harness=portableHarness(),run=harness.open(()=>0);
  run(`saved.step=true;
    const g=saved.match=Match.create(4,()=>.34,false);
    g.rules={firstTurn:true,aborts:true};
    const openingPool=g.wall.concat(g.dead,...g.players.map(p=>p.hand));
    g.players[0].hand=M.parse('119m19p19s1234567z');
    for(const t of g.players[0].hand)openingPool.splice(openingPool.indexOf(t),1);
    for(const p of g.players.slice(1))p.hand=openingPool.splice(0,13);
    g.dead=openingPool.splice(0,14);g.wall=openingPool;`);
  return {...harness,run};
}
test('first-turn toggle follows Extended and Classic presets',()=>{
  const run=portableHarness().open(()=>0);
  run("House.handle('extended')");
  assert.equal(run('saved.rules.firstTurn'),true);
  run("House.handle('firstTurn')");
  assert.equal(run('saved.rules.firstTurn'),false);
  run("House.handle('classic')");
  assert.ok(!run('saved.rules.firstTurn'));
  for(const [id,seat] of [['tenhou','East'],['chiihou','South']]){
    run("modal.close();illustrate('"+id+"')");
    assert.ok(run('modal.innerHTML').includes(seat+' seat · East round · Tsumo'));
  }
});
test('first-turn coach recommends winning over nine terminals',()=>{
  const {run}=openingHarness();
  run("go('play')");
  assert.match(run('page.innerHTML'),/Tenhou/);
  assert.match(run('page.innerHTML'),/instead of aborting/i);
  assert.match(run('page.innerHTML'),/play-nine/);
});
test('first-turn blind practice accepts both manual yakuman declarations',()=>{
  const {run}=openingHarness();
  run("Blind.configure(g,{blind:true});go('play');click('tsumo')");
  assert.equal(run('g.result.score.yakuman'),2);
  assert.ok(run(`Dojo.count(g.result.score,{
    getAll:()=>Array.from(Dojo.checks().matchAll(/value="(\\d+)">(Tenhou|Kokushi musou)</g),m=>m[1]),
    get:()=>32000
  },false).ok`));
});
test('first-turn simulation keeps opening draws but excludes later turns',()=>{
  const {run}=openingHarness();
  run('const openingSample=()=>Simulation.deal(Simulation.publicFrame(g),42)');
  assert.equal(run('Match.win(openingSample(),0,true).yakuman'),2);
  run('for(const p of g.players)p.river.push(g.wall.pop())');
  assert.equal(run('Match.win(openingSample(),0,true).yakuman'),1);
});
test('first-turn replay retains eligibility only on the opening frame',()=>{
  const {run}=openingHarness();
  run('Replay.capture(g);for(const p of g.players)p.river.push(g.wall.pop());Replay.capture(g)');
  for(const frame of ['Replay.originalDeal(g.recording,j)','Match.practice(Replay.restore(g.recording,j))']){
    assert.equal(run('[0,1].map(j=>Match.win('+frame+',0,true).yakuman).join()'),'2,1');
  }
});
test('first-turn existing saves stay disabled and opted-in matches resume enabled',()=>{
  const {run,open}=openingHarness();
  run('delete g.rules.firstTurn;persist()');
  assert.equal(open(()=>0)('Match.win(saved.match,0,true).yakuman'),1);
  run('g.rules.firstTurn=true;persist()');
  assert.equal(open(()=>0)('Match.win(saved.match,0,true).yakuman'),2);
});

function pendingRobbery(blind=false){
  const harness=portableHarness(),run=harness.open(()=>0);
  const g=require('./chankan.fixture')();
  g.physical=g.blind=blind;
  run('saved.step=true;const g=saved.match='+JSON.stringify(g)+';Match.kan(g,0);go("play");persist()');
  return {...harness,run};
}

test('concealed robbery coach identifies the Kokushi exception and offers only ron or pass',()=>{
  const {run}=pendingRobbery();
  assert.match(run('page.innerHTML'),/Kokushi musou/i);
  assert.match(run('page.innerHTML'),/play-call0/);
  assert.match(run('page.innerHTML'),/play-pass/);
  run("click('call0')");
  assert.equal(run('g.result.winner'),0);
});

test('concealed robbery blind prompt allows a manual ron',()=>{
  const {run}=pendingRobbery(true);
  assert.match(run('page.innerHTML'),/play-ron/);
  assert.doesNotMatch(run('page.innerHTML'),/play-try(Chi|Pon|Kan)/);
  run("click('ron')");
  assert.equal(run('g.result.score.yaku[0].id'),'orphans');
});

test('concealed robbery resumes through local storage, backup and replay reconstruction',()=>{
  const {run,open}=pendingRobbery();
  const restored=open(()=>0);
  restored("go('play')");
  assert.equal(restored('saved.match.rob'),'concealed');
  assert.equal(run('Backup.decode(Backup.encode(saved)).data.match.rob'),'concealed');
  run('const branch=Replay.originalDeal(g.recording,0)');
  assert.equal(run('branch.rob'),'concealed');
  run('Match.resolve(branch)');
  assert.equal(run('branch.kans'),1);
  assert.equal(run('branch.players[3].concealedKans.length'),1);
  restored("click('call0')");
  assert.equal(restored('saved.match.result.winner'),0);
});

test('concealed robbery simulation reserves the quad and bots claim ron',()=>{
  const {run}=pendingRobbery();
  run('const board=Simulation.deal(Simulation.publicFrame(g),17)');
  assert.equal(run('board.players[3].hand.filter(t=>t===0).length'),4);
  assert.equal(run('Simulation.moves(board).map(a=>a.type).join()'),'Ron,Pass');
  assert.ok(run('Simulation.play(board,Simulation.moves(board)[0]).win'));
  run('Match.resolve(board,null,true)');
  assert.equal(run('board.result.winner'),0);
});

test('riichi ankan is available in Play, blind training, simulation and restored frames',()=>{
  const {open}=portableHarness();
  for(const blind of [false,true]){
    const run=open(()=>0);
    run(`saved.step=true;
      const g=saved.match=Match.create(4,()=>.365,true);
      g.players[0].hand=M.parse('555m123p123s789s2z0m');
      g.players[0].riichi=true;
      g.dead[0]=8;g.dead[4]=31;g.dead[5]=32;
      g.blind=g.physical=${blind};
      go('play')`);
    assert.equal(run("Simulation.moves(g).some(a=>a.type==='Kan'&&a.tile===34)"),true);
    assert.equal(run("Match.kanOptions(Replay.restore(g.recording,0))[0]"),34);
    if(blind)run("click('tile34');click('tryKan')");
    else{
      assert.match(run('page.innerHTML'),/Concealed kan 0m/i);
      run("click('kan34')");
    }
    assert.equal(run('g.kans'),1);
    assert.equal(run('g.players[0].hand.at(-1)'),8);
    assert.equal(run('Replay.restore(g.recording,1).players[0].concealedKans[0]'),0);
  }
});

test('Analyzer reuses only matching position, profile, rules and mode evaluations',()=>{
  const {open,store}=portableHarness();
  const run=open();
  run("go('lab');let prior=rows;go('home');go('lab')");
  assert.equal(run('rows===prior'),true);
  function check(change){
    run('prior=rows;'+change);
    assert.equal(run('rows===prior'),false,change);
    assert.equal(run('JSON.stringify(rows)===JSON.stringify(Decision.evaluate(analyzerPosition()))'),true,change);
  }
  check("go('play');click('aka');go('lab')");
  assert.equal(run('analyzerPosition().aka'),false);
  check("go('play');click('kiriage','house');go('lab')");
  assert.equal(run('analyzerPosition().kiriage'),true);
  check("saved.rules.pao=true;render()");
  check("state.indicators=M.parse('4s');render()");
  check("state.indicators[0]=M.parse('5s')[0];render()");
  check("state.hand[state.hand.indexOf(13)]=M.parse('0p')[0];render()");
  check("state.round=28;state.seat=29;render()");
  check("state.own.push(30);render()");
  check("state.remaining=3;render()");
  check("state.opponents[1].passed.push(3);render()");
  check("click('Defense','mode')");
  assert.equal(run("ordered[0].tile===M.rank(rows,'Defense',threats())[0].tile"),true);
  run("prior=rows;click('expand','');click('theme','')");
  assert.equal(run('rows===prior'),true);
  run("load({...example(),aka:true,kiriage:false});persist()");
  assert.equal(run('analyzerPosition().aka&&!analyzerPosition().kiriage'),true);
  store.set('riichi-lab-players-v1',JSON.stringify({active:7,players:[{id:0,name:'First'},{id:7,name:'Second'}]}));
  const second=open();
  second("go('lab')");
  assert.equal(second('analyzerPosition().aka&&!analyzerPosition().kiriage'),true);
  run("saved.aka=true;saved.rules={};strategy='Balanced';load(example())");
  assert.equal(run('JSON.stringify(analyzerPosition())'),second('JSON.stringify(analyzerPosition())'));
  assert.notEqual(run('analyzerCacheKey'),second('analyzerCacheKey'));
  run("saved.rules.double=true;load({...example(),own:[],remaining:15,opponents:seats.map(()=>river(''))})");
  assert.equal(run('analyzerPosition().firstRiichi'),true);
  run('advance(pool()[0])');
  assert.equal(run('state.remaining'),11);
  assert.equal(run('analyzerPosition().firstRiichi'),false);
  assert.equal(run('JSON.stringify(rows)===JSON.stringify(Decision.evaluate(analyzerPosition()))'),true);
});

test('legacy v2 single-player saves retain their slot when the v1 profile registry is created',()=>{
  const {store,open}=portableHarness();
  const original={weeklyGoal:6,dark:true,stats:{rules:{right:2,total:3}}};
  store.set('riichi-lab-v2',JSON.stringify(original));
  const first=open();
  assert.equal(first('saveKey'),'riichi-lab-v2');
  assert.equal(first('saved.stats.rules.right'),2);
  first("window.location={reload(){}};Profiles.handle('open');$('player-name').value='Second';Profiles.handle('add')");
  const registry=JSON.parse(store.get('riichi-lab-players-v1'));
  assert.deepEqual(registry.players.map(p=>p.id),[0,1]);
  assert.equal(registry.active,1);
  const second=open();
  assert.equal(second('saveKey'),'riichi-lab-v2-player-1');
  assert.equal(second('saved.stats.rules?.right'),undefined);
  second("window.location={reload(){}};saved.weeklyGoal=2;persist();Profiles.handle('switch0')");
  const restored=open();
  assert.equal(restored('saved.weeklyGoal'),6);
  assert.equal(restored('saved.stats.rules.right'),2);
  assert.equal(restored('saved.dark'),true);
  assert.equal(JSON.parse(store.get('riichi-lab-v2-player-1')).weeklyGoal,2);
});

test('profile backups validate the v1 envelope and restore only the active save after confirmation',async()=>{
  const {store,open}=portableHarness();
  const registry='riichi-lab-players-v1';
  store.set(registry,JSON.stringify({active:0,players:[{id:0,name:'First'},{id:7,name:'Second'}]}));
  const first=open();
  first("window.location={reload(){}};saved.weeklyGoal=6;persist();Profiles.handle('switch7')");
  const second=open();
  second("saved.weeklyGoal=2;persist();window.location={reload(){window.reloaded=true}}");
  const exports=[first,second].map(run=>JSON.parse(run('Backup.encode(saved)')));
  for(const [i,doc] of exports.entries()){
    assert.deepEqual(Object.keys(doc).sort(),['created','data','format','version']);
    assert.equal(doc.version,1);
    assert.equal(doc.format,'riichi-lab');
    assert.ok(Number.isFinite(Date.parse(doc.created)));
    assert.equal(doc.data.weeklyGoal,[6,2][i]);
    assert.deepEqual(doc.data,JSON.parse(store.get(i?'riichi-lab-v2-player-7':'riichi-lab-v2')));
  }
  const before=new Map(store);
  const choose=doc=>second('Backup.choose({files:[{text:async()=>'+JSON.stringify(JSON.stringify(doc))+'}]})');
  second("modal.querySelector=()=>modal.innerHTML.includes('backup-confirm')");
  const [doc]=exports;
  for(const corrupt of [{version:2},{version:'1'},{format:'other'},{created:'bad date'},
    {data:{players:exports}},{data:{...doc.data,weeklyGoal:9}},{data:{...doc.data,stats:{rules:{right:3,total:2}}}}]){
    await choose(doc);
    await choose({...doc,...corrupt});
    assert.match(second('modal.innerHTML'),/Cannot read backup/);
    second("Backup.handle('confirm')");
    assert.deepEqual(store,before);
  }
  await choose(doc);
  assert.match(second('modal.innerHTML'),/Restore your backup/);
  assert.deepEqual(store,before);
  second("const write=localStorage.setItem;localStorage.setItem=()=>{throw Error('quota')};Backup.handle('confirm')");
  assert.match(second('modal.innerHTML'),/Restore failed/);
  assert.deepEqual(store,before);
  assert.equal(second('window.reloaded'),undefined);
  second("saved.step=true;saved.match=Match.create(4,()=>.42);persist();go('play')");
  assert.match(second('page.innerHTML'),/could not be saved locally.*backup-export/);
  assert.deepEqual(store,before);
  second("localStorage.setItem=write");
  await choose(doc);
  second("Backup.handle('confirm')");
  assert.equal(second('window.reloaded'),true);
  const expected=new Map(before);
  expected.set('riichi-lab-v2-player-7',JSON.stringify(doc.data));
  assert.deepEqual(store,expected);
  const restored=open();
  assert.equal(restored('Profiles.name()'),'Second');
  assert.equal(restored('saved.weeklyGoal'),6);
});

test('portable HTML starts, scores all nine drills and restores saved sessions',async()=>{
  const {store,open}=portableHarness();
  const drawerTest=open();
  drawerTest("start('efficiency');const originalPage=page.innerHTML,originalSession=session;click('learn','go')");
  assert.equal(drawerTest("lookupPanel.open && view==='home'"),true);
  drawerTest("click('Shapes','ref');$('shape-query').value='357';$('shape-query').oninput()");
  assert.match(drawerTest("$('shape-list').innerHTML"),/Ryankan/);
  drawerTest("click('0_4','pattern')");
  assert.match(drawerTest("$('branch-0').innerHTML"),/After drawing 4s/);
  drawerTest("click('Glossary','ref');$('term-search').value='tempai';$('term-search').oninput()");
  assert.match(drawerTest("$('term-list').innerHTML"),/Tenpai/i);
  drawerTest("click('Books','ref');click('0_0','lesson')");
  assert.match(drawerTest("$('resource').innerHTML"),/Both books/);
  drawerTest("shortcut('R')");
  assert.equal(drawerTest("!lookupPanel.open && session===originalSession && page.innerHTML===originalPage"),true);
  drawerTest("shortcut('R');click('Yaku','ref');click('lookup-full','')");
  assert.equal(drawerTest("!lookupPanel.open && view==='learn'"),true);
  const tablePractice=open(()=>0);
  tablePractice("saved.step=true;go('play');click('physical');click('unsorted');click('start4')");
  assert.equal(tablePractice("saved.match.unsorted&&saved.match.physical"),true);
  assert.match(tablePractice('page.innerHTML'),/play-tsumo/);
  tablePractice("Dojo.handle('full');Felt.handle('layout1');modal.close()");
  assert.equal(tablePractice("document.documentElement.classList['table-focus']&&document.documentElement.classList.layout1"),true);
  tablePractice("Dojo.handle('full')");
  tablePractice("const rackBefore=saved.match.players[0].hand.slice();click('tile'+rackBefore.at(-1));click('discard')");
  assert.equal(tablePractice("JSON.stringify(saved.match.players[0].hand)===JSON.stringify(rackBefore.slice(0,-1))"),true);
  assert.equal(tablePractice("saved.match.reads.length"),1);
  tablePractice("saved.match=null;go('home');for(const kind of ['win','furiten','manners','read','suit','fold']){Dojo.handle(kind);Dojo.handle('pick0')}Dojo.handle('plan')");
  assert.match(tablePractice('page.innerHTML'),/Skill accuracy/);
  assert.equal(tablePractice('saved.practiceLog.length'),6);
  tablePractice("Dojo.handle('ladder0')");
  assert.equal(tablePractice('saved.match'),null);
  tablePractice("Dojo.handle('ladder');const contest=saved.match;contest.result={end:true};Dojo.settle(contest);Dojo.settle(contest)");
  assert.equal(tablePractice("saved.league.marks"),2);
  tablePractice("saved.match=null;Dojo.handle('ladder');saved.match.result={end:true};Dojo.settle(saved.match);saved.match=null;Dojo.handle('ladder0')");
  assert.equal(tablePractice("saved.match.league.name"),'Quick currents');
  tablePractice("const testGame=saved.match=Match.create(1);testGame.firstDealer=0;testGame.physical=true;testGame.players[0].hand=M.parse('234456m678p22567s');Match.finish(testGame,0,true);Play.open()");
  assert.match(tablePractice('page.innerHTML'),/Declare every yaku/);
  assert.doesNotMatch(tablePractice('page.innerHTML'),/points for you/);
  tablePractice("click('reveal')");
  assert.match(tablePractice('page.innerHTML'),/Announce the payment/);
  const lab4=open(()=>0);
  lab4("click('home','sense');click('name','sense');click(page.innerHTML.match(/sense-(pick[0-9]+)/)[1],'sense')");
  assert.match(lab4('page.innerHTML'),/sense-next/);
  lab4("click('wait','sense');click(page.innerHTML.match(/sense-(pick[0-9]+)/)[1],'sense');click('check','sense')");
  assert.match(lab4('page.innerHTML'),/sense-next/);
  lab4("click('keep','sense');click(page.innerHTML.match(/sense-(pick[0-9]+)/)[1],'sense');click('coach','progress');click('older','mentor')");
  assert.match(lab4("$('mentor').innerHTML"),/Decision habits/);
  lab4("click('open','felt');click('1_2','stage')");
  assert.equal(lab4('saved.portraits[1]'),2);
  const houseScreen=open(()=>0);
  houseScreen("saved.match=null;go('play');click('open','house');click('extended','house');click('done','house');click('start8')");
  assert.equal(houseScreen("saved.match.rules.ron"),2);
  houseScreen("const hg=saved.match;hg.wall=[];hg.players[2].river=[0,8,27];Match.finish(hg);Replay.capture(hg);Play.open()");
  assert.match(houseScreen('page.innerHTML'),/Nagashi mangan/);
  assert.equal(houseScreen("saved.films.at(-1).hands[0].rules.west"),true);
  const desk=open(()=>0);
  desk("saved.weeklyGoal=4;Profiles.track();home()");
  assert.match(desk('page.innerHTML'),/Weekly goal · 1 \/ 4/);
  desk("shortcut('/');$('desk-query').value='tempai';$('desk-query').oninput()");
  assert.match(desk("$('desk-list').innerHTML"),/Tenpai/i);
  desk("click('term'+Terms.dictionary.findIndex(t=>t.name.toLowerCase()==='tenpai'),'desk')");
  assert.equal(desk("lookupPanel.open&&ref==='Glossary'"),true);
  assert.match(desk("$('term-list').innerHTML"),/Tenpai/i);
  const shuffleTest=open(()=>0);
  shuffleTest("WWYD.open(0,1);click('random','wwyd')");
  const sources=new Set();
  for(let i=0;i<6;i++){
    if(i)shuffleTest("click('next','wwyd')");
    sources.add(shuffleTest('saved.puzzleBook'));
    assert.match(shuffleTest('page.innerHTML'),/Stop randomizing/);
  }
  assert.equal(sources.size,6);
  shuffleTest("click('random','wwyd')");
  assert.match(shuffleTest('page.innerHTML'),/Randomize all/);
  const wipe=open();
  store.set('unrelated','keep');
  wipe("window.location={reload(){window.reloaded=true}};saved.dark=true;saved.match={round:1};persist();go('stats')");
  assert.match(wipe('page.innerHTML'),/Wipe data/);
  const originalSave=store.get('riichi-lab-v2');
  wipe("click('wipe-open','');click('close','');click('wipe-confirm','')");
  assert.equal(store.get('riichi-lab-v2'),originalSave);
  wipe("click('wipe-open','');click('wipe-confirm','')");
  assert.equal(wipe('window.reloaded'),true);
  assert.equal(store.has('riichi-lab-v2'),false);
  assert.equal(store.get('unrelated'),'keep');
  const bankTest=open();
  bankTest("WWYD.open(0,1);WWYD.handle('tile17');WWYD.handle('check')");
  assert.match(bankTest('page.innerHTML'),/Balanced coach · 4p/);
  assert.match(bankTest('page.innerHTML'),/8p × 4/);
  assert.match(bankTest('page.innerHTML'),/Compare the blocks/);
  bankTest("WWYD.handle('benchmark')");
  assert.match(bankTest('modal.innerHTML'),/1554 comparable/);
  bankTest("click('close','');WWYD.changeComparison(20)");
  assert.match(bankTest("$('ww-result').innerHTML"),/4p vs 3s/);
  bankTest("WWYD.open(3,10);WWYD.handle('tile'+M.parse(CommunityBank[0][10].answer)[0]);WWYD.handle('check')");
  for(const label of ['Source explanation','NAGA','PyStyle','Epsilon Prism','Correct','ww-tiles'])assert.ok(bankTest('page.innerHTML').includes(label),label);
  bankTest(`for(const type of ['pon','skip','riichi','kan']){
    const j=CommunityBank[2].findIndex(x=>x.action===type),q=CommunityBank[2][j];
    WWYD.open(5,j); WWYD.handle('move'+(q.calls?q.correct:type));
    if(type!=='skip'&&type!=='kan')WWYD.handle('tile'+M.parse(q.answer)[0]);
    WWYD.handle('check');if(saved.puzzleMarks[q.id]!==true)throw Error(q.id);
  }`);
  store.clear();
  const screens=open();
  for(const dark of [false,true]){
    if(dark)screens('toggleTheme()');
    for(const dest of ['home','play','lab','learn','stats']){
      screens("go('"+dest+"')");
      assert.equal(screens('document.documentElement.classList.dark'),dark);
      assert.doesNotMatch(screens(dest==='lab'?"$('table').innerHTML":"page.innerHTML"),/undefined|NaN/);
    }
    screens("$('resource').querySelectorAll=()=>Object.entries({han:3,fu:40,dealer:0,tsumo:0,honba:0,sticks:0}).map(([id,value])=>({id,value}))");
    screens("for(const r of ['Glossary','Yaku','Books','Calculator']){ref=r;go('learn')}"); 
    screens("for(const t of ['coach','drills','matches','ranks']){progressTab=t;go('stats')}");
    screens("WWYD.open(0,1); WWYD.handle('tile12'); WWYD.handle('check')");
    assert.match(screens('page.innerHTML'),/Compare the blocks/);
    screens("Course.handle('home')");
    assert.match(screens('page.innerHTML'),/Chapter 10/);
    screens("shortcut('A')");
    assert.equal(screens('view'),'lab');
    screens("shortcut('?')");
    assert.match(screens("modal.innerHTML"),/Keyboard shortcuts/);
    screens("click('close','')");
  }
  store.clear();
  const oldPlayer=open();
  oldPlayer("window.location={reload(){}};saved.weeklyGoal=6;saved.dark=true;Profiles.track();persist();Profiles.handle('open');$('player-name').value='Second';Profiles.handle('add')");
  const second=open();
  assert.equal(second('Profiles.name()'),'Second');
  assert.equal(second('saved.dark'),undefined);
  second("window.location={reload(){}};go('stats');change('week-goal',4);Profiles.track();persist()");
  assert.equal(open()('saved.weeklyGoal'),4);
  second("Profiles.handle('switch0')");
  const restoredPlayer=open();
  assert.equal(restoredPlayer('saved.dark'),true);
  assert.equal(restoredPlayer('saved.weeklyGoal'),6);
  assert.equal(restoredPlayer('Profiles.name()'),'Player 1');
  restoredPlayer("window.location={reload(){}};click('wipe-open','');click('wipe-confirm','')");
  assert.equal(JSON.parse(store.get('riichi-lab-v2-player-1')).weeklyGoal,4);
  store.clear();
  const learner=open();
  learner("click('home','course')");
  assert.match(learner('page.innerHTML'),/Placement strategy/);
  learner("Course.handle('lesson_1_0');Course.handle('pick_1')");
  assert.equal(learner('Course.count()'),0);
  learner(`for(const cell of [...(Course.handle('home'),page.innerHTML.matchAll(/course-(lesson_[0-9]+_[0-9]+)/g))]){
    Course.handle(cell[1]);Course.handle('pick_0');
  }`);
  assert.equal(learner('Course.count()'),10);
  learner("Course.handle('exam');Course.handle('pick_0')");
  const exam=open();
  exam("Course.handle('exam');Course.handle('next');for(let i=1;i<10;i++){Course.handle('pick_0');Course.handle('next')}");
  assert.equal(exam('saved.course.best'),10);
  assert.match(exam('page.innerHTML'),/Course complete/);
  store.clear();
  const prefs=open();
  prefs("click('open','prefs')");
  assert.match(prefs("modal.innerHTML"),/Bot turn speed/);
  prefs("change('pref-drillSize',15);change('pref-confirmAnswer',1);change('pref-pace',950);click('close','');start('mix')");
  assert.equal(prefs('session.deck.length'),15);
  prefs("start('efficiency');answer(0)");
  assert.equal(prefs('session.results.length'),0);
  prefs('grade()');
  assert.equal(prefs('session.results.length'),1);
  prefs("saved.match=Match.create(4,()=>.42);Replay.capture(saved.match);persist();go('stats')");
  assert.equal(prefs("Backup.decode(Backup.encode(saved)).data.pace"),950);
  const oldSave=store.get('riichi-lab-v2');
  prefs("window.location={reload(){window.reloaded=true}};modal.querySelector=()=>true");
  const file="Backup.choose({files:[{size:120,text:async()=>Backup.encode({...saved,pace:300})}]})";
  await prefs(file);
  assert.match(prefs("modal.innerHTML"),/Restore your backup/);
  assert.equal(store.get('riichi-lab-v2'),oldSave);
  prefs("click('close','');click('confirm','backup')");
  assert.equal(store.get('riichi-lab-v2'),oldSave);
  await prefs(file);
  prefs("const write=localStorage.setItem;localStorage.setItem=()=>{throw Error('full')};click('confirm','backup');localStorage.setItem=write");
  assert.match(prefs("modal.innerHTML"),/Restore failed/);
  assert.equal(store.get('riichi-lab-v2'),oldSave);
  await prefs(file);
  prefs("click('confirm','backup')");
  assert.equal(prefs('window.reloaded'),true);
  assert.equal(open()('saved.pace'),300);
  store.clear();
  const sim=open(fn=>fn());
  sim("WWYD.open(3,10);WWYD.handle('tile'+M.parse(CommunityBank[0][10].answer)[0]);WWYD.handle('check');WWYD.handle('simulation')");
  assert.match(sim('modal.innerHTML'),/Simulation Lab/);
  sim("$('sim-base').value='0';$('sim-alt').value='1';$('sim-size').value='32';click('run','sim')");
  assert.match(sim("$('sim-output').innerHTML"),/32 paired deals/);
  assert.match(sim("$('sim-output').innerHTML"),/Inspect paired deals/);
  assert.match(sim("$('sim-output').innerHTML"),/NAGA mean/);
  assert.match(sim("$('sim-output').innerHTML"),/Epsilon Prism mean/);
  sim(`click('close','');
    const exampleGame=Match.create(4,()=>.36,false);
    Replay.capture(exampleGame);
    const fixture=exampleGame.recording;
    fixture.id='987_0';fixture.title='East 1';
    const originalCut=Simulation.moves(exampleGame).at(-1);
    fixture.notes=[{frame:0,move:originalCut.type,tile:originalCut.tile,level:'Efficiency'}];
    saved.films=[{id:987,hands:[fixture]}];
    const reviewControls=Replay.assignment([{film:fixture.id,n:fixture.notes[0]}]);
    Replay.handle(reviewControls.match(/film-(estimates_[0-9_]+)/)[1]);`);
  assert.match(sim("$('review-status').textContent"),/Finished · 1/);
  assert.match(sim("$('review-estimates').innerHTML"),/±/);
  sim("click('close','')");

  store.clear();
  const queued=new Map();
  let timerId=0;
  const forecastTest=open(fn=>{
    queued.set(++timerId,fn);
    return timerId;
  });
  forecastTest("go('lab');const originalRows=rows;go('home');go('lab')");
  assert.equal(forecastTest('rows===originalRows'),true);
  forecastTest("const cleared=[];clearTimeout=id=>cleared.push(id)");
  for(const change of ["go('home')","load(example())","shortcut('R')"]){
    forecastTest("go('lab');click('outlook','')");
    const first=queued.get(timerId);
    first();
    const stale=queued.get(timerId);
    forecastTest(change);
    assert.ok(forecastTest("cleared.includes("+timerId+")"));
    assert.equal(forecastTest("pendingForecast===null&&!modal.open"),true);
    if(change==="shortcut('R')")assert.equal(forecastTest('lookupPanel.open'),true);
    forecastTest("go('lab');click('outlook','')");
    const current=timerId;
    stale();
    assert.equal(timerId,current);
    forecastTest("click('close','')");
  }
  assert.equal(forecastTest('rows!==originalRows'),true);
  const projection=open(fn=>fn());
  projection("go('lab');load({...example(),hand:M.parse('234456m345p45s66p1z'),own:[],extra:[],opponents:[river(''),river(''),river('')],remaining:4});click('outlook','')");
  assert.match(projection("modal.innerHTML"),/Gross \/ trial/);
  assert.match(projection("modal.innerHTML"),/Next 1 draw/);
  projection("click('close','')");
  const run=open();
  assert.match(run('page.innerHTML'),/Practice modes/);
  run("ref='Glossary';go('learn');$('term-search').value='tempai';$('term-search').oninput()");
  assert.match(run("$('term-list').innerHTML"),/Tenpai/);
  run("ref='Yaku';reference();$('search').value='pin fu';$('search').oninput();click('Closed only','filter')");
  assert.equal(run("$('search').value"),'pin fu');
  assert.match(run("$('library').innerHTML"),/Pinfu/);
  run("go('lab');click('blocks','')");
  assert.match(run("$('table').innerHTML"),/Danger heatmap/);
  assert.match(run('modal.innerHTML'),/Try an improving draw/);
  run("click('draw'+ordered[0].draws[0].tile,'shape')");
  assert.match(run('modal.innerHTML'),/shape-result/);
  run("click('cut1','shape');click('close','');go('home')");
  assert.equal(run("document.documentElement.classList.dark"),false);
  run("toggleTheme()");
  const night=open();
  assert.equal(night("document.documentElement.classList.dark"),true);
  night("toggleTheme()");
  assert.equal(open()("document.documentElement.classList.dark"),false);
  run("toggleTheme()");
  run("go('lab')");
  assert.match(run("$('details').innerHTML"),/Two draws ahead/);
  assert.match(run("$('details').innerHTML"),/Explore follow-up discards/);
  run("load({...example(),hand:M.parse('234456m345p45s66p1z'),own:[],opponents:[river(''),river(''),river('')]})");
  assert.match(run("$('details').innerHTML"),/Payments by wait/);
  run("ref='Books';go('learn')");
  assert.match(run("$('resource').innerHTML"),/Browse source chapters/);
  assert.doesNotMatch(run("$('resource').innerHTML"),/Tenhou|Viewing games/);
  run(`StudyLessons.forEach((ls,b)=>ls.forEach(([p,topic,,note,hand],i)=>{
    M.counts(M.parse(hand));
    if(!Drills.topics[topic]||!BookIndex[b].some(([n])=>n===p))throw Error('Missing chapter '+p);
    Books.open(b+'_'+i);
    Books.open(b+'_'+i+'_1');
    if(!page.innerHTML.includes('Try this reasoning'))throw Error('No feedback');
    Books.open(b+'_'+i+'_0');
  }))`);
  assert.equal(open()('Books.progress()'),'29 / 29 lessons passed');
  assert.match(run('page.innerHTML'),/books\/riichi.pdf#page=209/);
  run("go('home')");
  const lookup=opts=>run('paymentGuide('+JSON.stringify(opts)+')');
  const ron=lookup({dealer:false,tsumo:false,han:3,fu:40});
  assert.match(ron,/1,000 \/ 1,500/);
  assert.match(ron,/<strong>5,200<\/strong> \/ 7,700/);
  assert.match(ron,/8,000 \/ 12,000/);
  assert.match(lookup({dealer:true,han:4,fu:30,kiriage:true}),/8,000 \/ <strong>12,000/);
  assert.match(lookup({dealer:false,tsumo:true,han:3,fu:40,honba:2}),/1,300 \+ 200 = 1,500/);
  assert.match(lookup({dealer:true,tsumo:true,han:5,fu:50}),/4,000 points each/);
  assert.match(run("drillGuide({topic:'score',note:'Non-dealer · Ron · 3 han · 30 fu · 0 honba'})"),/3,900 points/);
  run(`for(const k of topicList.concat(['daily','mix'])){
    start(k);
    for(let i=0;i<5;i++){
      const q=session.deck[i];
      session.picks=q.multi?q.answers.slice():[q.answers[0]];
      grade();forward();
    }
    if(session.right!==5)throw Error(k);
  }
  go('stats');go('lab');`);
  assert.equal(run('saved.sessions.length'),11);
  assert.equal(run('saved.missed.length'),0);
  const reload=open();
  assert.equal(reload('saved.daily.right'),5);
  assert.equal(reload('saved.sessions.length'),11);
  reload("start('waits');session.picks=[-1];grade();go('home')");
  const retry=open();
  assert.match(retry("page.innerHTML"),/Resume drill/);
  retry("click('resume','')");
  assert.equal(retry('session.results.length'),1);
  assert.equal(retry('session.kind'),'waits');
  assert.equal(retry('dueNow().length'),1);
  retry("start('review');session.picks=session.deck[0].answers.slice();grade();forward()");
  assert.equal(retry('dueNow().length'),0);
  assert.equal(open()('saved.missed[0].stage'),1);
  const match=open();
  match("go('play')");
  match("click('open','felt');click('cloth1','felt');click('face2','felt');click('upright','felt');click('close','')");
  assert.equal(open()("document.documentElement.classList.cloth1"),true);
  assert.equal(open()("document.documentElement.classList.face2"),true);
  assert.equal(open()("saved.felt.upright"),true);
  assert.ok(match("page.innerHTML.indexOf('Play one hand')<page.innerHTML.indexOf('Bot difficulty')"));
  match("click('lobbycoach')");
  assert.equal(match('saved.hideCoach'),true);
  match("click('lobbycoach')");
  assert.match(match("page.innerHTML"),/Bot personalities/);
  match("click('mixed')");
  assert.equal(match("new Set(saved.botStyles).size"),3);
  match("click('balanced');Play.setStyle(0,2);Play.setStyle(1,4);Play.setStyle(2,-1)");
  match("click('difficulty3')");
  assert.equal(match("saved.botLevel"),3);
  assert.match(match('page.innerHTML'),/play-aka" aria-pressed="true"/);
  assert.match(match('page.innerHTML'),/data-code="0s"/);
  match("click('aka');click('start4')");
  assert.equal(match("saved.match.difficulty"),3);
  assert.equal(match("Match.styleOf(saved.match,1)"),2);
  assert.equal(match("Match.styleOf(saved.match,2)"),4);
  assert.equal(match("Match.styleOf(Replay.restore(saved.match.recording,0),3)"),match("Match.styleOf(saved.match,3)"));
  assert.equal(match("saved.match.aka"),false);
  assert.equal(match("(page.innerHTML.match(/data-action=\"felt-seat/g)||[]).length"),4);
  assert.match(match("page.innerHTML"),/round-dial/);
  assert.doesNotMatch(match("page.innerHTML"),/bot-rack/);
  match("click('seat2','felt')");
  assert.match(match("modal.innerHTML"),/Discards in order/);
  match("click('close','')");
  match("click('again');click('aka')");
  match("saved.step=true; saved.match=Match.create(8); go('play')");
  assert.match(match('page.innerHTML'),/Danger heatmap/);
  match("click('hint')");
  assert.doesNotMatch(match('page.innerHTML'),/Danger heatmap/);
  match("click('hint')");
  assert.match(match('page.innerHTML'),/Your turn/);
  match("saved.match.players[0].hand=Scoring.example('pinfu').hand; Match.finish(saved.match,0,true); persist()");
  const review=open();
  review("go('play')");
  assert.match(review('page.innerHTML'),/Check my count/);
  review('saved.match.result.revealed=true;Play.open()');
  assert.match(review('page.innerHTML'),/Count the fu/);
  assert.match(review('page.innerHTML'),/Show the payment table/);
  review("saved.match=Match.create();saved.hideCoach=true;saved.match.players[0].hand=Scoring.example('pinfu').hand;Play.open();click('tile'+saved.match.players[0].hand[0]);click('discard')");
  assert.doesNotMatch(review('page.innerHTML'),/Blunder|Suggested/);
  review("saved.match.round=3;Match.finish(saved.match)");
  review("saved.match.result.end=true;Play.open();click('again');click('start4')");
  const after=open();
  after("go('play');click('previous')");
  assert.match(after('modal.innerHTML'),/Solo/);
  assert.doesNotMatch(after('modal.innerHTML'),/could have declared tsumo/);
  after("click('inspect_dialog_0')");
  assert.match(after("$('answer-dialog-0').innerHTML"),/could have declared tsumo/);
  after(`modal.close();saved.step=true;saved.match=Match.create(4,()=>.42);
    saved.match.players[0].hand=Scoring.example('pinfu').hand;
    saved.match.dead[4]=32;Play.open();
    click('tile'+saved.match.players[0].hand[0]);click('discard');
    Match.finish(saved.match);Replay.capture(saved.match);persist();Play.open()`);
  assert.match(after('page.innerHTML'),/Replay hand/);
  const watch=open();
  watch("go('stats')");
  watch("click('matches','progress')");
  assert.match(watch("page.innerHTML"),/progress-matches" aria-pressed="true"/);
  assert.match(watch('page.innerHTML'),/Decision accuracy/);
  assert.match(watch('page.innerHTML'),/Learning trends/);
  watch("Replay.handle('window_10')");
  assert.match(watch("$('match-patterns').innerHTML"),/Missed wins/);
  watch("Replay.handle('target_win')");
  assert.match(watch('page.innerHTML'),/Positions left/);
  watch("go('stats')");
  const before=watch('JSON.stringify(saved.match)');
  watch("click('archive'+saved.films.at(-1).id)");
  assert.match(watch('modal.innerHTML'),/coach agreement/i);
  assert.match(watch('modal.innerHTML'),/review-trend/);
  assert.match(watch('modal.innerHTML'),/Estimate point cost/);
  assert.match(watch('modal.innerHTML'),/Practice after this match/);
  assert.match(watch('modal.innerHTML'),/Critical moves/);
  watch("click('close','')");
  watch("Replay.handle('open_'+saved.films.at(-1).hands[0].id)");
  assert.match(watch('page.innerHTML'),/Retry this move/);
  assert.doesNotMatch(watch('page.innerHTML'),/bot-rack/);
  watch("Replay.handle('reveal')");
  assert.match(watch('page.innerHTML'),/bot-rack/);
  watch("Replay.handle('step_next')");
  assert.match(watch('page.innerHTML'),/You discarded/);
  watch("Replay.handle('step_back');Replay.handle('retry')");
  assert.doesNotMatch(watch('page.innerHTML'),/bot-rack|Blunder|You played/);
  watch("Replay.handle('tsumo')");
  assert.match(watch('page.innerHTML'),/Good choice/);
  assert.equal(watch('JSON.stringify(saved.match)'),before);
  assert.equal(open()('saved.redo.at(-1).stage'),1);
  watch("saved.redo.at(-1).due=day();Replay.handle('daily');Replay.handle('tsumo')");
  assert.equal(watch('saved.redo.at(-1).stage'),2);
  watch("saved.redo.at(-1).due=day();Replay.handle('daily');Replay.handle('tsumo')");
  assert.equal(watch('saved.redo.at(-1).stage'),3);
  watch("saved.redo.at(-1).due=day();Replay.handle('daily');Replay.handle('tsumo')");
  assert.equal(watch('saved.redo.at(-1).due===Practice.nextDay(day(),30)'),true);
  watch("saved.redo.at(-1).due=day();Replay.handle('daily');Replay.handle('tsumo')");
  assert.equal(watch('saved.masteredMoves'),1);
  assert.equal(watch('saved.redo.length'),0);
  watch("start('personal')");
  assert.equal(watch('session.deck.length'),5);
  assert.equal(watch("session.deck.map(q=>q.topic).join()"),watch("Replay.focusTopics().join()"));
  const resumed=open();
  resumed("start('personal')");
  assert.equal(resumed("JSON.stringify(session.deck)"),watch("JSON.stringify(session.deck)"));
  resumed(`saved.match=Match.create(4,()=>.37);
    const game=saved.match;
    game.players[0].hand=M.parse('34m123p456s789s11z');
    game.players[0].riichi=true;game.dead[4]=32;
    game.phase='react';game.turn=3;game.last={from:3,tile:4};game.players[3].river=[4];
    Replay.capture(game);
    Match.reviewMove(game,true,{type:'Pass'},[],Match.reactions(game,0));
    Match.finish(game);Replay.capture(game);Replay.handle('daily')`);
  assert.match(resumed('page.innerHTML'),/film-call_0/);
  resumed("Replay.handle('call_99')");
  assert.match(resumed('page.innerHTML'),/Review this move/);
  assert.equal(resumed('saved.redo[0].stage'),0);
  resumed("Replay.handle('daily');Replay.handle('call_0')");
  assert.equal(resumed('saved.redo[0].stage'),1);
  resumed("click('open','wwyd');click('tile16','wwyd');click('check','wwyd')");
  assert.equal(resumed("saved.puzzleMarks['01A']"),true);
  assert.match(resumed("page.innerHTML"),/Read the source/);
  resumed("click('blocks','wwyd')");
  assert.match(resumed('modal.innerHTML'),/shape-options/);
  resumed("click('close','')");
  resumed("click('analyze','wwyd')");
  assert.equal(resumed("view"),'lab');
  assert.equal(resumed("selected"),16);
  resumed("click('book1','wwyd')");
  assert.match(resumed('page.innerHTML'),/Trainer exercise/);
  resumed("WWYD.open(0,PuzzleBank[0].findIndex(q=>q.id==='63A'));WWYD.handle('tile0');WWYD.handle('check')");
  assert.equal(resumed("saved.puzzleMarks['63A']"),false);
  resumed("WWYD.handle('missed')");
  assert.match(resumed("page.innerHTML"),/63A/);
  resumed("WWYD.open(2)");
  assert.match(resumed("page.innerHTML"),/Generated practice/);
  const quick=open();
  quick("saved.match=null;saved.step=true;go('play')");
  assert.match(quick('page.innerHTML'),/Play one hand/);
  quick("click('start1')");
  assert.match(quick('page.innerHTML'),/Single round · You are/);
  quick(`{
    const g=saved.match,restored=Replay.restore(g.recording,0);
    if(Match.dealer(g)!==Match.dealer(restored)||String(Match.roster(g))!==String(Match.roster(restored)))throw Error('Seats changed');
    Match.finish(g);Replay.capture(g);Play.open();
  }`);
  assert.match(quick('page.innerHTML'),/Your hand review/);
  quick("click('details');click('summary');click('repeatSingle')");
  assert.equal(quick('saved.match.length'),1);
  assert.equal(quick('saved.match.phase'),'turn');
  assert.equal(quick('saved.lastReview.length'),1);
  const coach=open(fn=>fn());
  coach("let seed=402;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);click('speed','advanced')");
  assert.match(coach('page.innerHTML'),/Choose a discard/);
  assert.doesNotMatch(coach('page.innerHTML'),/advanced-compare/);
  coach(`click(page.innerHTML.match(/advanced-(tile[0-9]+)/)[1],'advanced');click('discard','advanced')`);
  assert.match(coach('page.innerHTML'),/Dora kept/);
  coach("click('blocks','advanced')");
  assert.match(coach('modal.innerHTML'),/shape-groups/);
  coach("click('close','')");
  coach("click('discard','advanced')");
  assert.equal(coach('saved.advanced.speed.length'),1);
  coach("click('call','advanced');click('pass','advanced')");
  assert.match(coach('page.innerHTML'),/Your move · Pass/);
  const stored=open();
  assert.equal(stored('saved.advanced.call.length'),1);
  stored("go('stats')");
  assert.match(stored('page.innerHTML'),/Personal coach/);
  assert.match(stored('page.innerHTML'),/Skill ranks/);
  assert.equal(stored('saved.mastery.speed.last.length'),1);
  coach("click('home','defense');click('learn0','defense');click('answer0','defense');click('answer0','defense')");
  assert.equal(coach("saved.defense[0].total"),1);
  coach("seed=402;click('sim','defense')");
  assert.match(coach("page.innerHTML"),/defense-plan0/);
  assert.doesNotMatch(coach("page.innerHTML"),/Danger heatmap/);
  coach("click('plan2','defense');click(page.innerHTML.match(/defense-(tile[0-9]+)/)[1],'defense');click('check','defense');click('check','defense')");
  assert.match(coach("page.innerHTML"),/Danger heatmap/);
  assert.match(coach("page.innerHTML"),/Reading the table/);
  assert.equal(open()("saved.defense.table.total"),1);
  const practice=open();
  practice(`let practiceSeed=283; Math.random=()=> (practiceSeed=(Math.imul(practiceSeed,1664525)+1013904223)>>>0)/4294967296;
    const recorded=Match.create(4,Math.random,true,0);
    Replay.capture(recorded);Match.finish(recorded);Replay.capture(recorded);
    Replay.handle('open_'+saved.films.at(-1).hands[0].id);`);
  assert.equal(practice('JSON.stringify(Backup.decode(Backup.encode(saved)).data)===JSON.stringify(saved)'),true);
  const unchanged=practice("JSON.stringify(saved)");
  assert.match(practice("page.innerHTML"),/Play from here/);
  practice("click('branch','film');click('hint','film')");
  assert.match(practice("page.innerHTML"),/Practice hand/);
  const cut="click('tile_'+recorded.players[0].hand[0],'film');click('discard','film')";
  practice(cut);
  const first=practice('page.innerHTML');
  assert.match(first,/Undo move/);
  practice("click('undo','film');"+cut);
  assert.equal(practice("page.innerHTML"),first);
  practice("click('restart','film');"+cut);
  assert.equal(practice("page.innerHTML"),first);
  practice(`for(let i=0;i<80&&!page.innerHTML.includes('Recorded outcome');i++){
    const act=a=>click(a,'film');
    if(page.innerHTML.includes('film-call_99'))act('call_99');
    else if(page.innerHTML.includes('film-tsumo'))act('tsumo');
    else {act(page.innerHTML.match(/film-(tile_[0-9]+)/)[1]);act('discard');}
  }`);
  assert.match(practice("page.innerHTML"),/Recorded outcome/);
  practice("click('fork','film')");
  assert.match(practice('page.innerHTML'),/Recorded wall/);
  practice("click('shuffle','film')");
  assert.match(practice('page.innerHTML'),/Shuffled wall/);
  practice("click('return','film')");
  assert.match(practice("page.innerHTML"),/Play from here/);
  assert.equal(practice("JSON.stringify(saved)"),unchanged);
});

test('Renhou presets default off independently of first-turn yakuman',()=>{
  const run=portableHarness().open(()=>0);
  for(const preset of ['extended','classic']){
    run("House.handle('renhou2');House.handle('"+preset+"')");
    assert.equal(run('saved.rules.renhou'),0);
  }
});
test('Renhou selector persists all three modes',()=>{
  const h=portableHarness(),run=h.open(()=>0);
  for(const mode of [1,2,0]){
    run("House.handle('renhou"+mode+"')");
    assert.equal(h.open(()=>0)('saved.rules.renhou'),mode);
  }
});
test('Renhou legacy rules import unchanged and disabled',()=>{
  const run=portableHarness().open(()=>0);
  assert.equal(run('saved.rules={firstTurn:true};Backup.decode(Backup.encode(saved)).data.rules.renhou??0'),0);
});
test('Renhou backup enum validation includes matches and recordings',()=>{
  const {run}=tobiHarness();
  for(const path of ['rules','match.rules','films[0].hands[0].rules']){
    for(const value of [-1,3,1.5,true,'1',null]){
      assert.throws(()=>run('(()=>{const d=structuredClone(saved);d.'+path+'={renhou:'+JSON.stringify(value)+'};Backup.decode(Backup.encode(d))})()'));
    }
  }
  assert.equal(run('saved.rules={renhou:2};Backup.decode(Backup.encode(saved)).data.rules.renhou'),2);
});
test('Renhou is available for manual declaration and explained in rules',()=>{
  const run=portableHarness().open(()=>0);
  assert.match(run('Dojo.checks()'),/>Renhou</);
  run("House.handle('open')");
  assert.match(run('modal.innerHTML'),/Renhou/);
});

const variantKeys=['doubleKokushi','doubleSuuankou','doubleChuuren','doubleDaisuushii'];
test('Variant Extended enables independent flags and Classic resets them',()=>{
  const run=portableHarness().open(()=>0);
  run("House.handle('extended')");
  for(const key of variantKeys){
    assert.equal(run('saved.rules.'+key),true);
    run("House.handle('"+key+"')");
    assert.equal(run('saved.rules.'+key),false);assert.ok(run('saved.rules.double'));
  }
  run("House.handle('extended');House.handle('classic')");
  for(const key of variantKeys)assert.ok(!run('saved.rules.'+key));
});
test('Variant manual declaration counts one name and double payment',()=>{
  const {run}=openingHarness();
  run("g.rules={doubleKokushi:true};g.players[0].hand=M.parse('19m19p19s1234567z1m');const doubled=Match.win(g,0,true)");
  assert.equal(run('doubled.yakuman'),2);
  assert.ok(run(`Dojo.count(doubled,{getAll:()=>[Dojo.checks().match(/value="([0-9]+)">Kokushi musou</)[1]],get:()=>32000},false).ok`));
});
test('Variant replay and practice preserve rules and legacy fallback',()=>{
  const {run}=openingHarness();
  run("g.rules={doubleKokushi:true};g.players[0].hand=M.parse('19m19p19s1234567z1m');Replay.capture(g)");
  for(const frame of ['Replay.restore(g.recording,0)','Match.practice(Replay.restore(g.recording,0))']){
    assert.equal(run('Match.win('+frame+',0,true).yakuman'),2);
  }
  run('delete g.recording.rules');
  assert.equal(run('Match.win(Replay.restore(g.recording,0),0,true).yakuman'),1);
});
test('Variant backup rejects nonboolean options across profile, match and tape',()=>{
  const {run}=tobiHarness();
  const backup=require('./backup');
  const snapshot=run('structuredClone(saved)');
  snapshot.rules={doubleDaisuushii:true};
  assert.equal(backup.decode(backup.encode(snapshot)).data.rules.doubleDaisuushii,true);
  for(const key of variantKeys){
    for(const path of ['rules','match.rules','films[0].hands[0].rules']){
      assert.throws(()=>run('(()=>{const d=structuredClone(saved);d.'+path+'={'+key+':1};Backup.decode(Backup.encode(d))})()'));
    }
    assert.equal(run('saved.rules={'+key+':true};Backup.decode(Backup.encode(saved)).data.rules.'+key),true);
  }
});

function stepHarness(){
  const h=tobiHarness();
  h.run('const filmHand=saved.films.at(-1).hands[0];const finalFrame=()=>Replay.handle("open_"+filmHand.id+"_"+(filmHand.frames.length-1))');
  return h;
}
test('Payment steps record only completed hands',()=>{
  const {run}=openingHarness();
  run('Replay.capture(g)');assert.equal(run('g.recording.settlement'),undefined);
  run('Match.finish(g,0,true);Replay.capture(g)');
  assert.equal(run('saved.films.at(-1).hands[0].settlement.awards[0].total'),96000);
});
test('Payment steps live result includes dealer yakuman and actual transfers',()=>{
  const {run}=stepHarness();run("go('play')");
  assert.match(run('page.innerHTML'),/How the points were calculated/);
  assert.match(run('page.innerHTML'),/32,000/);
});
test('Payment steps hidden during manual scoring until reveal',()=>{
  const {run}=stepHarness();run("g.physical=true;go('play')");
  assert.doesNotMatch(run('page.innerHTML'),/payment-steps/);
  run("click('reveal')");assert.match(run('page.innerHTML'),/payment-steps/);
});
test('Payment steps stay hidden on opening frame',()=>{
  const {run}=stepHarness();run("Replay.handle('open_'+filmHand.id)");
  assert.doesNotMatch(run('page.innerHTML'),/payment-steps/);
});
test('Payment steps replay uses recorded facts without rescoring',()=>{
  const {run}=stepHarness();
  run("Scoring.payments=()=>{throw Error('rescored')};finalFrame()");
  assert.match(run('page.innerHTML'),/payment-steps/);assert.match(run('page.innerHTML'),/96,000/);
});
test('Payment steps legacy replay keeps outcome only',()=>{
  const {run}=stepHarness();run("delete filmHand.settlement;filmHand.outcome='Earlier hand';finalFrame()");
  assert.match(run('page.innerHTML'),/Earlier hand/);assert.doesNotMatch(run('page.innerHTML'),/payment-steps/);
});
test('Payment steps practice branch uses its own result',()=>{
  const {run}=stepHarness();
  run("delete filmHand.settlement;Replay.handle('open_'+filmHand.id);click('branch','film');click('tsumo','film')");
  assert.match(run('page.innerHTML'),/payment-steps/);
});
test('Payment steps backup round trip supports present and missing summaries',()=>{
  const {run}=stepHarness();
  run('const reloadSteps=()=>Backup.decode(Backup.encode(saved)).data.films.at(-1).hands[0].settlement');
  assert.equal(run('reloadSteps().awards[0].units'),2);
  run('delete filmHand.settlement');assert.equal(run('reloadSteps()'),undefined);
});
test('Payment steps backup rejects malformed transfers, amounts and ids',()=>{
  const {run}=stepHarness();
  for(const bad of [{i:4},{charges:[0,1]},{total:-1},{pot:1},{payer:7},{base:1.5},{limit:'invented'},{units:99},{rounded:[0,0,0,-1]}]){
    assert.throws(()=>run('(()=>{const d=structuredClone(saved);Object.assign(d.films.at(-1).hands[0].settlement.awards[0],'+JSON.stringify(bad)+');Backup.decode(Backup.encode(d))})()'),/Invalid Riichi Lab backup/);
  }
});
test('Payment steps archives are isolated by profile',()=>{
  const h=stepHarness();
  h.run("persist();window.location={reload(){}};Profiles.handle('open');$('player-name').value='Second';Profiles.handle('add')");
  const other=h.open(()=>0);assert.equal(other('saved.films?.length||0'),0);
  other("window.location={reload(){}};Profiles.handle('switch0')");
  assert.equal(h.open(()=>0)('saved.films.at(-1).hands[0].settlement.awards[0].total'),96000);
});

const {execFileSync,spawnSync}=require('node:child_process');
const path=require('node:path');
const {generate}=require('./build');
const {checkTree,checkTests}=require('./verify');

function releaseFixture(t){
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'riichi-build-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=name=>path.join(dir,name);
  fs.copyFileSync(path.join(__dirname,'build.js'),file('build.js'));
  for(const name of ['hills.svg','summit.svg'])fs.writeFileSync(file(name),'<svg/>');
  fs.writeFileSync(file('dev.html'),'<body>\r\n<script defer src="demo.js"></script>\r\n</body>');
  fs.writeFileSync(file('demo.js'),'const demo=1;\r\n');
  const target=file('Riichi Lab.html');
  const check=()=>spawnSync(process.execPath,['build.js','--check'],{cwd:dir,encoding:'utf8'});
  return {dir,file,target,check};
}

test('Release bundle matches modular source byte for byte',()=>{
  const entry=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  assert.match(entry,/<meta http-equiv="refresh" content="0; url=Riichi%20Lab\.html">/);
  assert.ok(generate().equals(fs.readFileSync(path.join(__dirname,'Riichi Lab.html'))));
});
test('Release check rejects CRLF-only drift',t=>{
  const {dir,target,check}=releaseFixture(t);
  fs.writeFileSync(target,generate(dir).toString().replace(/\n/g,'\r\n'));
  const result=check();
  assert.match(result.stderr,/differs/);
  assert.equal(result.status,1);
});
test('Release check catches a stale, internally consistent inline script',t=>{
  const {dir,target,file,check}=releaseFixture(t);
  fs.writeFileSync(target,generate(dir));
  fs.writeFileSync(file('demo.js'),'const demo=2;');
  assert.equal(check().status,1);
});
test('Release check never creates, repairs or rewrites its target',t=>{
  const {dir,target,check}=releaseFixture(t);
  assert.equal(check().status,1);assert.ok(!fs.existsSync(target));
  for(const [bytes,status] of [[generate(dir),0],[Buffer.from('stale'),1]]){
    fs.writeFileSync(target,bytes);
    fs.utimesSync(target,1,1);
    const time=fs.statSync(target).mtimeMs;
    assert.equal(check().status,status);
    assert.equal(fs.statSync(target).mtimeMs,time);
    assert.ok(fs.readFileSync(target).equals(bytes));
  }
});
test('Release gate requires a complete nonempty structured pass',()=>{
  const counts={tests:2,passed:2,failed:0,skipped:0,cancelled:0,todo:0};
  assert.equal(checkTests({success:true,counts}),2);
  for(const change of [{tests:0,passed:0},{passed:1},{failed:1},{skipped:1},{cancelled:1},{todo:1}]){
    assert.throws(()=>checkTests({success:true,counts:{...counts,...change}}));
  }
  assert.throws(()=>checkTests({success:false,counts}));
  assert.throws(()=>checkTests());
});
test('Release tree gate accepts ignored artifacts and rejects untracked and staged files',t=>{
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'riichi-git-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=name=>path.join(dir,name);
  const git=(...args)=>execFileSync('git',['-c','core.autocrlf=false',...args],{cwd:dir});
  git('init','--quiet');
  fs.copyFileSync(path.join(__dirname,'.gitignore'),file('.git/info/exclude'));
  fs.mkdirSync(file('tmp'));
  for(const name of ['tmp/log','validation.json','disagreements.csv'])fs.writeFileSync(file(name),'ignored');
  checkTree(dir);
  fs.writeFileSync(file('change.txt'),'change\n');
  assert.throws(()=>checkTree(dir),/dirty/);
  git('add','change.txt');
  assert.throws(()=>checkTree(dir),/dirty/);
});

test('training card orders overdue reviews before fresh questions',()=>{
  const run=portableHarness().open();
  run("saved.redo=[{due:'2000-01-02',n:{level:'Shape'}}];saved.missed=[{due:'2000-01-01'}]");
  const html=run("Replay.daily()");
  assert.match(html,/Today's training/);
  assert.ok(html.indexOf('start-review')>=0&&html.indexOf('start-review')<html.indexOf('film-daily'));
  assert.ok(html.indexOf('film-daily')<html.indexOf('start-personal'));
});
test('personal deck survives changed recommendations',()=>{
  const run=portableHarness().open();
  run("saved.results=[{errors:['Risky push']}];start('personal')");
  assert.match(run("Replay.daily()"),/Push or fold/);
  const deck=run('JSON.stringify(session.deck)');
  run("saved.results=[{errors:['Shape']}];start('personal')");
  assert.equal(run('JSON.stringify(session.deck)'),deck);
});
test('quiz review schedules once without promotion credit',()=>{
  const run=portableHarness().open();
  run("start('rules');saved.missed=[session.deck[0]];start('review');session.picks=session.deck[0].answers;grade();grade()");
  assert.equal(run('session.results[0].promotion'),undefined);
  assert.equal(run('statsFor("rules").total'),0);
  assert.equal(run('saved.missed[0].stage'),1);
});

function scoringCase(group,index){
  const run=portableHarness().open();
  return JSON.parse(run("JSON.stringify(Dojo.scoringCase('"+group+"',"+index+"))"));
}
test('dojo Renhou off rejects a yakuless ron',()=>assert.deepEqual(scoringCase('ren',0).answers,[0]));
test('dojo Renhou floor pays mangan without ordinary han',()=>assert.deepEqual(scoringCase('ren',1).answers,[8000]));
test('dojo Renhou excludes dealer and interrupted claims',()=>{
  for(const i of [2,3])assert.deepEqual(scoringCase('ren',i).answers,[0]);
});
test('dojo furiten overrides opening yakuman',()=>assert.deepEqual(scoringCase('ren',4).answers,[0]));
test('dojo higher flush beats floor and Kokushi stacks',()=>{
  assert.ok(scoringCase('ren',5).answers[0]>8000);
  assert.deepEqual(scoringCase('ren',6).answers,[64000]);
  assert.deepEqual(scoringCase('ren',7).answers,[32000]);
});
test('dojo thirteen-sided and single Kokushi differ',()=>{
  assert.deepEqual(scoringCase('units',0).answers,[2]);
  assert.deepEqual(scoringCase('units',1).answers,[1]);
});
test('dojo Suuankou pair wait and pure Nine Gates',()=>{
  for(const i of [2,3])assert.deepEqual(scoringCase('units',i).answers,[2]);
});
test('dojo big winds stacks with all honors',()=>assert.deepEqual(scoringCase('units',4).answers,[3]));
test('dojo Tenhou suppresses all three wait upgrades',()=>{
  for(const i of [5,6,7])assert.deepEqual(scoringCase('units',i).answers,[2]);
});
test('dojo responsible and third-party dragon ron',()=>{
  assert.deepEqual(scoringCase('pao',0).answers,[0,32000,0,32000]);
  assert.deepEqual(scoringCase('pao',1).answers,[0,16000,16000,32000]);
});
test('dojo dragon tsumo charges one seat',()=>assert.deepEqual(scoringCase('pao',2).answers,[0,32000,0,32000]));
test('dojo mixed winds ron separates counters and deposits',()=>assert.deepEqual(scoringCase('pao',3).answers,[0,32000,64600,97600]));
test('dojo mixed tsumo conserves charges and pot',()=>{
  const q=scoringCase('pao',4);
  assert.deepEqual(q.answers,[16000,72600,8000,97600]);
  assert.deepEqual(q,scoringCase('pao',4));
});
test('dojo context distinguishes identical hands without changing legacy keys',()=>{
  const run=portableHarness().open();
  assert.equal(run("Practice.key({topic:'score'})"),JSON.stringify(['score',null,null,null,null,null,null,null]));
  assert.equal(run("Practice.key({topic:'score',context:{rules:{renhou:1}}})!==Practice.key({topic:'score',context:{rules:{renhou:2}}})"),true);
  assert.equal(run("Practice.key(Dojo.scoringCase('ren',0))!==Practice.key(Dojo.scoringCase('ren',1))"),true);
  assert.equal(run("Practice.key(Dojo.scoringCase('pao',0))!==Practice.key(Dojo.scoringCase('pao',1))"),true);
});
test('dojo conceals transfers in all markup and reveal gives no credit',()=>{
  const run=portableHarness().open();
  run("Dojo.handle('home')");
  for(const a of ['win','furiten','manners','read','suit','fold','ren','units','pao'])assert.ok(run('page.innerHTML').includes('dojo-'+a));
  for(const [group,size] of [['ren',8],['units',8],['pao',5]]){
    for(let index=0;index<size;index++){
      const markup=run("Dojo.clearDraft();Dojo.handle('"+group+"_"+index+"');page.innerHTML");
      const why=run("Dojo.scoringCase('"+group+"',"+index+").why");
      assert.ok(!markup.includes(why));
      assert.doesNotMatch(markup,/payment-steps|Why this fails|data-answer|\b(?:8,?000|32,?000|64,?600|97,?600)\b/);
    }
  }
  run("Dojo.clearDraft();Dojo.handle('pao_3')");
  assert.doesNotMatch(run('page.innerHTML'),/32,?000|64,?600|97,?600|Why this fails|payment-steps|liable portion/);
  const before=run('JSON.stringify(saved)');
  run("Dojo.handle('revealScore');Dojo.handle('submitScore')");
  assert.match(run('page.innerHTML'),/payment-steps/);
  assert.equal(run('JSON.stringify(saved)'),before);
});
test('dojo invalid input gets no credit and wrong submission explains once',()=>{
  const run=portableHarness().open();
  run("Dojo.handle('ren_1');Dojo.handle('submitScore')");
  assert.doesNotMatch(run('page.innerHTML'),/\b8,?000\b|Why this fails/);
  run("$('dojo-field0').value='0';Dojo.handle('submitScore');Dojo.handle('submitScore')");
  assert.match(run('page.innerHTML'),/Why this fails/);
  assert.equal(run('saved.dojo.score.join()'),'false');
  run("click('ren_1','dojo');$('dojo-field0').value='8,000';click('submitScore','dojo')");
  assert.equal(run('saved.dojo.score.join()'),'false,true');
});

function scoreDraft(run){
  run("click('pao_3','dojo');$('dojo-field1').value='123';$('dojo-field1').oninput()");
}
test('polish refresh restores the active scoring prompt and partial input',()=>{
  const {open}=portableHarness();
  scoreDraft(open());
  const run=open();
  assert.match(run('page.innerHTML'),/Resume scoring/);
  run("click('continueScore','dojo')");
  assert.equal(run("$('dojo-field1').value"),'123');
  assert.equal(run("$('dojo-field0').value"),'');
  assert.doesNotMatch(run('page.innerHTML'),/payment-steps|97,?600|Why this fails/);
});
test('polish scoring draft is isolated when switching players',()=>{
  const {open}=portableHarness(),run=open();
  scoreDraft(run);
  run("window.location={reload(){}};Profiles.handle('open');$('player-name').value='Second';Profiles.handle('add')");
  const other=open();
  assert.equal(other('Dojo.resumeCard()'),'');
  other("window.location={reload(){}};Dojo.handle('ren_0');Profiles.handle('switch0')");
  assert.match(open()('Dojo.resumeCard()'),/Pao payments/);
});
test('polish backup round trip preserves scoring history without draft answers',()=>{
  const run=portableHarness().open();
  run("Dojo.handle('ren_1');$('dojo-field0').value='8000';Dojo.handle('submitScore')");
  const before=run('Backup.encode(saved)');
  scoreDraft(run);
  assert.deepEqual(JSON.parse(run('Backup.encode(saved)')).data,JSON.parse(before).data);
  assert.equal(run("Backup.decode(Backup.encode(saved)).data.dojo.score.join()"),'true');
});
test('polish confirmed restore clears stale exercise draft',async()=>{
  const {open}=portableHarness(),run=open();
  scoreDraft(run);
  run("window.location={reload(){}};modal.querySelector=()=>true");
  await run("Backup.choose({files:[{text:async()=>Backup.encode(saved)}]})");
  assert.match(run('modal.innerHTML'),/Restore your backup/);
  run("Backup.handle('confirm')");
  assert.equal(open()('Dojo.resumeCard()'),'');
});
test('polish wipe removes draft from current tab',()=>{
  const {open}=portableHarness(),run=open();
  scoreDraft(run);
  run("window.location={reload(){}};click('open','wipe');click('confirm','wipe')");
  assert.equal(open()('Dojo.resumeCard()'),'');
});
test('polish repeated reference toggles preserve unanswered fields and hide breakdown',()=>{
  const run=portableHarness().open();
  scoreDraft(run);
  run('const questionMarkup=page.innerHTML');
  for(let i=0;i<2;i++){
    assert.equal(run("shortcut('R');lookupPanel.open"),true);
    assert.equal(run("shortcut('R');lookupPanel.open"),false);
    assert.equal(run("page.innerHTML===questionMarkup&&$('dojo-field1').value==='123'"),true);
    assert.doesNotMatch(run('page.innerHTML'),/payment-steps|Why this fails/);
  }
});
test('polish invalid attempts remain hidden and reveal clears without credit',()=>{
  const {open}=portableHarness(),run=open();
  scoreDraft(run);
  run("Dojo.handle('submitScore');Dojo.handle('submitScore')");
  assert.doesNotMatch(run('page.innerHTML'),/97,?600|payment-steps|Why this fails/);
  run("Dojo.handle('revealScore');Dojo.handle('submitScore')");
  assert.equal(run('saved.dojo?.score?.length||0'),0);
  assert.equal(open()('Dojo.resumeCard()'),'');
});
test('polish repeated grading after refresh records only one answer',()=>{
  const {open}=portableHarness();
  scoreDraft(open());
  const run=open();
  run("Dojo.handle('continueScore');[0,32000,64600,97600].forEach((n,i)=>$('dojo-field'+i).value=String(n));Dojo.handle('submitScore');Dojo.handle('submitScore');Dojo.handle('revealScore')");
  assert.equal(open()('saved.dojo.score.join()'),'true');
  assert.equal(run('Dojo.resumeCard()'),'');
});
test('polish paused quiz coexists with scoring recovery',()=>{
  const {open}=portableHarness(),run=open();
  run("start('rules')");
  const deck=run('JSON.stringify(session.deck)');
  scoreDraft(run);
  const next=open();
  next("click('resume','')");
  assert.equal(next('JSON.stringify(session.deck)'),deck);
  assert.match(next('Dojo.resumeCard()'),/Pao/);
});
test('polish personal session survives backup import and refresh',async()=>{
  const {open}=portableHarness(),run=open();
  run("start('personal');session.picks=session.deck[0].answers;grade();window.location={reload(){}};modal.querySelector=()=>true");
  const state=run('JSON.stringify(saved.personal)');
  await run("Backup.choose({files:[{text:async()=>Backup.encode(saved)}]})");
  run("Backup.handle('confirm')");
  assert.equal(open()("start('personal');JSON.stringify(session)"),state);
});
test('polish invalid draft group or index is ignored',()=>{
  const {open}=portableHarness(),run=open();
  for(const group of ['constructor','ren']){
    run("sessionStorage.setItem(saveKey+':score-draft',JSON.stringify({group:'"+group+"',index:90,values:['']}))");
    assert.equal(open()('Dojo.resumeCard()'),'');
  }
});
test('polish storage failure leaves manual scoring usable',()=>{
  const run=portableHarness().open();
  run("sessionStorage.setItem=()=>{throw Error('blocked')};Dojo.handle('units_0');$('dojo-field0').value='2';Dojo.handle('submitScore')");
  assert.equal(run('saved.dojo.score.join()'),'true');
});

test('patch rejects malformed dojo histories but accepts legacy omissions',()=>{
  const run=portableHarness().open();
  for(const dojo of [[],{score:{}},{score:[1]},{win:[null]}]){
    assert.throws(()=>run('Backup.decode(Backup.encode({...saved,dojo:'+JSON.stringify(dojo)+'}))'),/Invalid Riichi Lab backup/);
  }
  run("Backup.decode(Backup.encode({...saved,dojo:undefined}))");
});
test('patch validates optional mistake categories and error labels',()=>{
  const run=portableHarness().open();
  run("const row={errors:['Shape'],efficient:[0,1],pressure:[0,0],reach:[0,0]}");
  for(const change of [{concepts:'shape'},{concepts:['bogus']},{concepts:[{}]},{errors:[3]},{calls:{}}]){
    assert.throws(()=>run('Backup.decode(Backup.encode({...saved,results:[Object.assign({},row,'+JSON.stringify(change)+')]}))'),/Invalid Riichi Lab backup/);
  }
  run("Backup.decode(Backup.encode({...saved,results:[row]}))");
});
test('patch reports fall back to legacy levels on malformed concept keys',()=>{
  const run=portableHarness().open();
  run("const malformedRows=[{concepts:'shape',errors:['Risky push']}]");
  assert.equal(run("Report.training({results:malformedRows}).ranked[0].k"),'defense');
  assert.equal(run("Report.history(malformedRows,30).counts[0].k"),'defense');
});
test('patch rejects invalid match retry schedules and identifiers',()=>{
  const {run}=retryFixture();
  for(const change of [{due:'2026-02-30'},{due:3},{stage:5},{stage:-1},{stage:0.5},{id:''},{recordId:[]}]){
    assert.throws(()=>run('Backup.decode(Backup.encode({...saved,redo:[Object.assign({},item,'+JSON.stringify(change)+')]}))'),/Invalid Riichi Lab backup/);
  }
  run("delete item.recordId;Backup.decode(Backup.encode(saved))");
});
test('patch accepts unscheduled legacy quiz mistakes but rejects invalid metadata',()=>{
  const run=portableHarness().open();
  run("start('rules');saved.missed=[session.deck[0]];Backup.decode(Backup.encode(saved))");
  for(const change of [{due:'soon'},{stage:'1'},{stage:9}]){
    assert.throws(()=>run('Backup.decode(Backup.encode({...saved,missed:[Object.assign({},saved.missed[0],'+JSON.stringify(change)+')]}))'),/Invalid Riichi Lab backup/);
  }
});
test('patch validates concept mastery counters',()=>{
  const run=portableHarness().open();
  for(const log of [{shape:{mastered:-1}},{speed:[]},{other:{attempts:2}},{call:{right:'1'}}]){
    assert.throws(()=>run('Backup.decode(Backup.encode({...saved,conceptPractice:'+JSON.stringify(log)+'}))'),/Invalid Riichi Lab backup/);
  }
  run("Backup.decode(Backup.encode({...saved,conceptPractice:{speed:{attempts:3,mastered:1}}}))");
});
test('patch unfinished set keeps its actual topics after focus changes',()=>{
  const run=portableHarness().open();
  run("saved.results=[{errors:['Risky push']}];start('personal');saved.results=[{errors:['Shape']}]");
  assert.doesNotMatch(run('Replay.daily()'),/Block shape/);
  assert.match(run('Replay.daily()'),/Defense.*Resume daily set/);
});
test('patch next day uses current recommendations',()=>{
  const run=portableHarness().open();
  run("saved.results=[{errors:['Risky push']}];start('personal');saved.personal.day='2000-01-01';saved.results=[{errors:['Shape']}]");
  assert.match(run('Replay.daily()'),/Block shape.*Start daily set/);
});
test('patch reselecting the same scoring exercise resumes values',()=>{
  const run=portableHarness().open();scoreDraft(run);
  run("Dojo.handle('home');Dojo.handle('pao_3')");
  assert.equal(run("$('dojo-field1').value"),'123');
});
test('patch cancelling a category change retains draft through reload',()=>{
  const {open}=portableHarness(),run=open();scoreDraft(run);
  run("Dojo.handle('home');Dojo.handle('ren')");
  assert.match(run('modal.innerHTML'),/Replace draft/);
  run('modal.close()');
  assert.equal(open()("Dojo.handle('continueScore');$('dojo-field1').value"),'123');
});
test('patch confirmed replacement opens only requested prompt without credit',()=>{
  const {open}=portableHarness(),run=open();scoreDraft(run);
  run("Dojo.handle('home');Dojo.handle('units');click('replaceScore','dojo')");
  assert.match(run('page.innerHTML'),/Double yakuman/);
  assert.doesNotMatch(run('page.innerHTML'),/payment-steps|Why this fails/);
  assert.match(open()('Dojo.resumeCard()'),/Double yakuman/);
  assert.equal(run('saved.dojo?.score'),undefined);
});
test('patch verification progress names completed files',()=>{
  const {progressLine}=require('./verify');
  assert.match(progressLine({file:'bundle.test.js',counts:{passed:4,tests:5}},3),/3.*bundle.test.js.*4\/5/);
});
test('patch verification names nonpassing counts',()=>{
  assert.throws(()=>checkTests({success:false,counts:{tests:5,passed:2,failed:1,skipped:1,cancelled:0,todo:1}}),/2\/5.*failed=1.*skipped=1.*todo=1/);
});
test('patch missing aggregate explains which step to rerun',()=>{
  assert.throws(()=>checkTests(),/aggregate.*node --test/);
});

test('hanchan manual count stays concealed before the new standings panel',()=>{
  const {run}=stepHarness();
  run("g.physical=true;go('play')");
  assert.doesNotMatch(run('page.innerHTML'),/decision-outcome|match-outlook|Opponent tendencies/);
  run("click('reveal')");
  assert.match(run('page.innerHTML'),/Opponent tendencies/);
  assert.doesNotMatch(run('page.innerHTML'),/Next dealer|Scheduled hands/);
});
function betweenFixture(){
  const run=portableHarness().open(()=>0);
  run("saved.step=true;const g=saved.match=Match.create(8,()=>.42);g.round=6;g.rules={};g.players[3].riichi=true;Replay.capture(g);Match.finish(g);g.result.repeat=false;g.scores=[22900,27100,25000,25000];Replay.capture(g);go('play')");
  return run;
}
test('hanchan South and all-last panel states the threshold and dealer',()=>{
  const run=betweenFixture();
  assert.match(run('page.innerHTML'),/All-last/);
  assert.match(run('page.innerHTML'),/South 4/);
  assert.match(run('page.innerHTML'),/Next dealer &middot; Sora/);
  assert.match(run('page.innerHTML'),/2,100/);
  run("g.round=4;Play.open()");
  assert.match(run('page.innerHTML'),/South 2/);
  assert.doesNotMatch(run('page.innerHTML'),/All-last/);
});
test('hanchan tendencies accumulate by player and exclude concealed kans',()=>{
  const run=betweenFixture();
  run("Match.next(g,()=>.42);g.players[1].hand=M.parse('456m789s12p22z');g.players[1].riichi=true;g.players[1].melds=[[2,2,2,2]];g.players[1].concealedKans=[0];g.players[2].hand=M.parse('123s234p567s1z');g.players[2].melds=[[4,4,4]];Replay.capture(g);Match.finish(g);Replay.capture(g);Play.open()");
  const html=run('page.innerHTML');
  assert.match(html,/2 hands observed/);
  assert.match(html,/Sora<\/b>[^<]*1 riichi/);
  assert.match(html,/Aki<\/b>[^<]*1 riichi[^<]*0 open/);
  assert.match(html,/Ren<\/b>[^<]*0 riichi[^<]*1 open/);
  assert.equal(run("Play.open();page.innerHTML"),html);
});
test('hanchan missing recordings fall back to current hand and singles keep old results',()=>{
  const run=betweenFixture();
  run("saved.films=[];g.history.unshift({...g.history[0],film:'missing'});Play.open()");
  assert.match(run('page.innerHTML'),/1 hand observed/);
  run("g.length=1;g.result.end=true;g.result.details=true;Play.open()");
  assert.doesNotMatch(run('page.innerHTML'),/match-outlook|Opponent tendencies/);
});
function paceFixture(){
  const timers=[];
  const run=portableHarness().open((fn,ms)=>{timers.push({fn,ms});return timers.length;});
  run("saved.pace=530;saved.step=false;const g=saved.match=Match.create(8,()=>.42);g.turn=1;g.difficulty=0;go('play')");
  return {run,timers};
}
test('hanchan quick turns opt in and out without changing saves',()=>{
  const {run,timers}=paceFixture();
  const before=run('JSON.stringify(saved)');
  assert.equal(timers.at(-1).ms,530);
  run("click('quick')");assert.ok(timers.at(-1).ms<530);
  run("click('quick')");assert.equal(timers.at(-1).ms,530);
  assert.equal(run('JSON.stringify(saved)'),before);
});
test('hanchan pressure and interruptions restore the normal delay',()=>{
  const {run,timers}=paceFixture();
  run("click('quick')");
  for(const key of ['pending','called','rob','replacement']){
    run("g."+key+"=true;Play.open()");assert.equal(timers.at(-1).ms,530);
    run("g."+key+"=false");
  }
  run("g.players[2].riichi=true;Play.open()");assert.equal(timers.at(-1).ms,530);
  run("g.players[2].riichi=false;g.wall.length=16;Play.open()");assert.equal(timers.at(-1).ms,530);
});
test('hanchan quick turns never advance a player reaction or a manual step',()=>{
  const {run,timers}=paceFixture();
  run("click('quick')");
  const n=timers.length;
  run("g.phase='react';g.last={from:1,tile:0};g.players[1].river=[0];g.players[0].hand=M.parse('11m123p456s789s22z');Play.open()");
  assert.match(run('page.innerHTML'),/play-pass/);
  assert.equal(timers.length,n);
  run("saved.step=true;g.phase='turn';Play.open()");
  assert.equal(timers.length,n);
});
test('hanchan stale timers and reference overlay cannot advance play',()=>{
  const {run,timers}=paceFixture();
  const stale=timers.at(-1).fn;
  run("click('quick')");
  const active=timers.at(-1).fn;
  stale();assert.equal(run('g.phase'),'turn');
  run("shortcut('R')");active();
  assert.equal(run('g.phase'),'turn');
  run("shortcut('R');go('home')");timers.at(-1).fn();
  assert.equal(run('g.phase'),'turn');
});

function completedSummary(){
  const h=portableHarness(),run=h.open();
  run("start('rules');for(let j=0;j<5;j++){session.picks=session.deck[j].answers.slice();grade();forward()}");
  return {...h,run};
}
test('compact completion card offers session export and shows actual subject',()=>{
  const {run}=completedSummary();
  assert.match(run('page.innerHTML'),/Session snapshot/);
  assert.match(run('page.innerHTML'),/Table decisions/);
  assert.match(run('page.innerHTML'),/summary-session/);
});
test('compact completion is idempotent and keeps session schema',()=>{
  const {run}=completedSummary();
  run("forward()");
  assert.equal(run('saved.sessions.length'),1);
  assert.equal(run('Object.keys(saved.sessions[0]).sort().join()'),'day,kind,right,total');
});
test('compact dashboard combines today sessions and recorded hands after reload',()=>{
  const {run,open}=completedSummary();
  run("saved.results=[{day:day(),win:true,delta:3900,errors:[],efficient:[0,0],pressure:[0,0],reach:[0,0]}];persist()");
  const again=open();
  assert.match(again('page.innerHTML'),/Daily overview/);
  assert.match(again('page.innerHTML'),/3,900/);
  assert.equal(again("Report.summary(saved,day()).questions"),5);
  const {run:manual}=stepHarness();
  assert.equal(manual("g.physical=true;Report.summary(saved,day()).match.hands"),0);
  assert.equal(manual("g.result.revealed=true;Report.summary(saved,day()).match.hands"),1);
});
test('compact unfinished quiz stays out of completed totals and export',()=>{
  const run=portableHarness().open();
  run("start('rules');session.picks=session.deck[0].answers.slice();grade();go('home')");
  assert.equal(run("Report.summary(saved,day()).questions"),0);
  assert.doesNotMatch(run("JSON.stringify(Report.summary(saved,day()))"),/answers|prompt|deck|picks/);
});
test('compact local download exports aggregate data without changing the profile',()=>{
  const {run}=completedSummary();
  run(`const prior=JSON.stringify(saved);let downloaded,filename,revoked;
    globalThis.Blob=class{constructor(parts){downloaded=parts[0]}};
    globalThis.URL={createObjectURL:()=>'blob:local',revokeObjectURL:u=>revoked=u};
    document.createElement=()=>({click(){filename=this.download},remove(){}});
    document.body.append=()=>{};click('session','summary')`);
  assert.match(run('filename'),/session.*json$/);
  assert.equal(run('JSON.parse(downloaded).questions'),5);
  assert.doesNotMatch(run('downloaded'),/deck|prompt|answers|snapshot|recordId|hand":/);
  assert.equal(run('JSON.stringify(saved)===prior'),true);
  run("go('home');click('daily','summary')");
  assert.equal(run('JSON.parse(downloaded).scope'),'daily');
});
test('compact summaries are profile specific and survive ordinary backup round trips',()=>{
  const {run,open}=completedSummary();
  assert.equal(run("Report.summary(Backup.decode(Backup.encode(saved)).data,day()).questions"),5);
  run("window.location={reload(){}};Profiles.handle('open');$('player-name').value='Second';Profiles.handle('add')");
  assert.equal(open()('Report.summary(saved,day()).questions'),0);
});

function exitTable(setup=''){
  const h=portableHarness(),timers=[];
  const schedule=(fn,ms)=>{timers.push({fn,ms});return timers.length;};
  const run=h.open(schedule);
  run("saved.step=false;const g=saved.match=Match.create(1,()=>.42,true,0);"+setup+";go('play')");
  return {...h,run,timers,schedule};
}
const tableJSON='JSON.stringify(saved.match)';
test('save exit writes the committed match immediately and returns home',()=>{
  const {run,store}=exitTable();
  const before=run(tableJSON);
  assert.match(run('page.innerHTML'),/play-saveExit/);
  run("click('saveExit')");
  assert.equal(run('view'),'home');
  assert.equal(JSON.stringify(JSON.parse(store.get('riichi-lab-v2')).match),before);
  assert.equal(run(tableJSON),before);
});
test('save exit invalidates queued automatic turns even after returning',()=>{
  const {run,timers}=exitTable(),stale=timers.at(-1).fn,before=run(tableJSON);
  run("click('saveExit')");stale();
  run("click('resume')");stale();
  assert.equal(run(tableJSON),before);
  assert.equal(run('view'),'play');
  assert.match(run('page.innerHTML'),/Continue turns/);
});
test('resumed automation only starts on explicit request with the saved seed',()=>{
  const {run,timers}=exitTable();
  run("click('saveExit');click('resume')");
  const count=timers.length;
  run("const expected=structuredClone(g);Match.bot(expected,()=> (expected.botSeed=(Math.imul(expected.botSeed,1664525)+1013904223)>>>0)/4294967296);click('continueTurns')");
  assert.equal(timers.length,count+1);
  timers.at(-1).fn();
  assert.equal(run("JSON.stringify(g.last)===JSON.stringify(expected.last)&&g.botSeed===expected.botSeed"),true);
});
test('reloaded bot turn waits on direct Play navigation without changing the step preference',()=>{
  const {run,open,timers,schedule}=exitTable();
  run("click('saveExit')");
  const again=open(schedule),n=timers.length;
  again("go('play');Play.open()");
  assert.equal(timers.length,n);
  assert.equal(again('saved.step'),false);
  assert.equal(again(tableJSON),run(tableJSON));
});
test('manual step survives exit and resumes at exactly the original action',()=>{
  const {run}=exitTable('saved.step=true');
  const before=run(tableJSON);
  run("click('saveExit');click('resume')");
  assert.equal(run(tableJSON),before);
  assert.match(run('page.innerHTML'),/Next action/);
  run("click('step')");
  assert.equal(run('g.phase'),'react');
});
test('resume leaves a pending riichi discard unpaid until resolution',()=>{
  const {run}=exitTable(`
    Object.assign(g,Match.create(4,()=>.42,false));
    const supply=M.wall(false);
    g.players[0].hand=M.parse('123456789m123p1s2z');
    for(const t of g.players[0].hand)supply.splice(supply.indexOf(t),1);
    for(const p of g.players.slice(1))p.hand=supply.splice(0,13);
    g.dead=supply.splice(0,14);g.wall=supply;
    Match.discard(g,g.players[0].hand.at(-1),true);
  `);
  assert.equal(run('Backup.validMatch(g)'),true);
  const before=run(tableJSON);
  run("click('saveExit');click('resume')");
  assert.equal(run(tableJSON),before);
  assert.equal(run('g.sticks'),0);
});
test('concealed robbery resumes with the original human choice and no extra replay frame',()=>{
  const {run,open}=pendingRobbery();
  const before=run(tableJSON);
  run("click('saveExit')");
  const again=open(()=>0);
  again("click('resume')");
  assert.equal(again(tableJSON),before);
  assert.match(again('page.innerHTML'),/play-call0/);
  again("click('call0')");
  assert.equal(again('saved.match.result.winner'),0);
});
test('save exit suspends stale blind ticks without counting a missed decision',()=>{
  const {run,timers}=exitTable("g.blind=g.physical=true;g.limit=5;Match.discard(g,g.players[g.turn].hand.at(-1))");
  const tick=timers.find(t=>t.ms===100).fn;
  run("click('saveExit');click('resume')");
  const n=timers.length;
  tick();
  assert.equal(timers.length,n);
  assert.equal(run('saved.timed'),undefined);
  assert.equal(run('g.phase'),'react');
});
test('blind elapsed time survives a same-tab reload without counting time away',()=>{
  const {run,timers,open,schedule}=exitTable("g.blind=g.physical=true;g.limit=10;Match.discard(g,g.players[g.turn].hand.at(-1));let now=0;performance={now:()=>now}");
  run('now=3200');timers.find(t=>t.ms===100).fn();
  run("click('saveExit')");
  const again=open(schedule);
  again("performance={now:()=>90000};click('resume')");
  assert.equal(again("$('turn-time').textContent"),'7 seconds left');
});
test('quota failure preserves the live table, archives and previous stored profile',()=>{
  const {run,store,timers}=exitTable();
  run("persist();saved.films=[{id:1},{id:2}];const write=localStorage.setItem;localStorage.setItem=()=>{throw Object.assign(Error(),{name:'QuotaExceededError'})}");
  const before=new Map(store),state=run(tableJSON),stale=timers.at(-1).fn;
  run("click('saveExit')");stale();
  assert.equal(run('view'),'play');
  assert.equal(run('saved.films.length'),2);
  assert.deepEqual(store,before);
  assert.equal(run(tableJSON),state);
  assert.match(run('modal.innerHTML'),/backup-export/);
  run("localStorage.setItem=write;click('saveExit')");
  assert.equal(run('view'),'home');
});
test('continue card uses current round, length, difficulty, points, tie order and wall',()=>{
  const {run}=exitTable();
  run("click('saveExit')");
  const html=run('page.innerHTML');
  for(const pattern of [/Continue match/,/East 1/,/Single round/,/Beginner/,/25,000/,/4th/,/69 draws left/,/play-resume/,/play-abandon/])assert.match(html,pattern);
});
test('full profile export still uses the existing version one profile envelope',()=>{
  const {run}=exitTable();
  run("click('saveExit');let exported;globalThis.Blob=class{constructor(parts){exported=JSON.parse(parts[0])}};globalThis.URL={createObjectURL:()=>''};document.createElement=()=>({click(){},remove(){}});document.body.append=()=>{};click('export','backup')");
  assert.equal(run('exported.version'),1);
  assert.equal(run('exported.format'),'riichi-lab');
  assert.equal(run('JSON.stringify(exported.data.match)'),run(tableJSON));
  assert.match(run('page.innerHTML'),/backup-exportMatch/);
});
test('cancelled abandon and stale confirmation preserve the saved match',()=>{
  const {run,store}=exitTable();
  run("click('saveExit');click('abandon')");
  const before=new Map(store);
  assert.match(run('modal.innerHTML'),/Abandon match/);
  run("click('close','');click('confirmAbandon')");
  assert.equal(run('saved.match===g'),true);
  assert.deepEqual(store,before);
});
test('confirmed abandon removes only this match and leaves progress and other profiles intact',()=>{
  const {run,store}=exitTable();
  store.set('riichi-lab-v2-player-7','other');
  run("saved.weeklyGoal=6;click('saveExit');click('abandon');click('confirmAbandon')");
  const saved=JSON.parse(store.get('riichi-lab-v2'));
  assert.equal(saved.match,null);
  assert.equal(saved.weeklyGoal,6);
  assert.equal(store.get('riichi-lab-v2-player-7'),'other');
  assert.doesNotMatch(run('page.innerHTML'),/Continue match/);
});
test('failed abandon leaves the match recoverable in memory and storage',()=>{
  const {run,store}=exitTable();
  run("click('saveExit');click('abandon');localStorage.setItem=()=>{throw Error('blocked')};click('confirmAbandon')");
  assert.equal(run('saved.match===g'),true);
  assert.equal(JSON.stringify(JSON.parse(store.get('riichi-lab-v2')).match),run(tableJSON));
  assert.match(run('modal.innerHTML'),/backup-export/);
});
test('completed matches retain result navigation without a live continue card',()=>{
  const {run}=tobiHarness();
  run("go('home')");
  assert.match(run('page.innerHTML'),/View results/);
  assert.doesNotMatch(run('page.innerHTML'),/Continue match|play-abandon/);
});

function transferFixture(){
  const h=portableHarness(),run=h.open(()=>0);
  run("saved.weeklyGoal=6;saved.step=true;persist();modal.querySelector=s=>modal.innerHTML.includes('backup-confirmMatch');const incoming=Match.create(8,()=>.42,true,0);Replay.capture(incoming)");
  const choose=(source='Backup.encodeMatch(incoming)')=>run("Backup.chooseMatch({files:[{text:async()=>"+source+"}]})");
  const confirm=()=>run("click('confirmMatch','backup')");
  return {...h,run,choose,confirm};
}
test('match JSON download excludes player progress and leaves full export available',()=>{
  const {run}=exitTable();
  run("click('saveExit');let file;globalThis.Blob=class{constructor(parts){file=JSON.parse(parts[0])}};globalThis.URL={createObjectURL:()=>''};document.createElement=()=>({click(){},remove(){}});document.body.append=()=>{};click('exportMatch','backup')");
  assert.equal(run('file.format'),'riichi-lab-match');
  assert.equal(run('JSON.stringify(file.match)'),run(tableJSON));
  assert.equal(run('file.data'),undefined);
  assert.match(run('page.innerHTML'),/backup-importMatch/);
  assert.match(run('page.innerHTML'),/backup-exportMatch[^>]*>Export JSON/);
  run("click('export','backup')");
  assert.equal(run('file.format'),'riichi-lab');
});
test('match preview shows public context and cancel writes nothing',async()=>{
  const {run,choose,confirm,store}=transferFixture(),before=new Map(store);
  await choose();
  const html=run('modal.innerHTML');
  for(const text of ['East 1','East &amp; South','Beginner','25,000','69 draws','Import match'])assert.ok(html.includes(text));
  assert.doesNotMatch(html,/botSeed|recording|data-code/);
  assert.deepEqual(store,before);
  run("click('close','')");confirm();
  assert.deepEqual(store,before);assert.equal(run('!!saved.match'),false);
});
test('match import replaces an unfinished table only on explicit confirmation',async()=>{
  const {run,choose,confirm,open}=transferFixture();
  run('saved.match=Match.create(4);persist()');
  await choose();
  assert.match(run('modal.innerHTML'),/Replace unfinished match/);
  assert.equal(run('saved.match.length'),4);
  confirm();
  const expected=run('JSON.stringify(incoming)');
  assert.equal(run(tableJSON),expected);
  const after=open(()=>0);after("click('resume')");
  assert.equal(after(tableJSON),expected);
});
test('match import isolates other profile slots, training records and scoring drafts',async()=>{
  const {run,choose,confirm,store}=transferFixture();
  store.set('riichi-lab-v2-player-7','other');
  run("saved.sessions=[{right:3,total:4}];saved.dojo={score:[true]};persist()");
  scoreDraft(run);
  const draft=run("sessionStorage.getItem(saveKey+':score-draft')");
  assert.ok(draft);
  const before=JSON.parse(store.get('riichi-lab-v2'));
  await choose();confirm();
  const {match,...kept}=JSON.parse(store.get('riichi-lab-v2'));
  assert.equal(match.length,8);assert.deepEqual(kept,before);
  assert.equal(store.get('riichi-lab-v2-player-7'),'other');
  assert.equal(run("sessionStorage.getItem(saveKey+':score-draft')"),draft);
});
test('match import refuses stale profile or changed storage after preview',async()=>{
  const {run,choose,confirm,store}=transferFixture();
  await choose();
  store.set('riichi-lab-players-v1',JSON.stringify({active:7,players:[{id:0,name:'First'},{id:7,name:'Second'}]}));
  const before=new Map(store);
  confirm();assert.deepEqual(store,before);
  store.delete('riichi-lab-players-v1');
  await choose();store.set('riichi-lab-v2','newer');confirm();
  assert.equal(store.get('riichi-lab-v2'),'newer');assert.equal(run('!!saved.match'),false);
});
test('match import rejects stale selection and invalid files before confirmation',async()=>{
  const {run,choose,confirm,store}=transferFixture(),before=new Map(store);
  const first=run("let release;Backup.chooseMatch({files:[{text:()=>new Promise(ok=>release=ok)}]})");
  await choose("Backup.encode(saved)");
  run("release(Backup.encodeMatch(incoming))");await first;
  assert.match(run('modal.innerHTML'),/Cannot read match/);
  confirm();assert.deepEqual(store,before);
  await choose();run('saved.match=Match.create(1)');confirm();
  assert.equal(run('saved.match.length'),1);
});
test('match import quota failure keeps both the previous table and replay archives',async()=>{
  const {run,choose,confirm,store}=transferFixture();
  run("saved.match=Match.create(4);saved.films=[{id:1},{id:2}];persist()");
  const before=new Map(store);
  await choose();run("localStorage.setItem=()=>{throw Error('quota')}");confirm();
  assert.deepEqual(store,before);
  assert.equal(run('saved.match.length'),4);
  assert.equal(run('saved.films.length'),2);
  assert.match(run('modal.innerHTML'),/Import failed/);
});
test('match import isolates colliding replay identifiers and stale hand links',async()=>{
  const {run,choose,confirm}=transferFixture();
  run("saved.films=[{id:incoming.replayId,hands:[]}];incoming.history=[{winner:null,scores:incoming.scores.slice(),film:incoming.replayId+'_0'}];persist()");
  await choose();confirm();
  assert.equal(run('saved.match.replayId!==saved.films[0].id'),true);
  assert.equal(run('saved.match.history[0].film'),undefined);
  assert.equal(run('saved.films[0].hands.length'),0);
});
for(const id of ['','0'])test('match import grants no duplicate '+(id?'challenge':'ranked')+' progression after reload',async()=>{
  const {run,choose,confirm,open}=transferFixture();
  run("incoming.league={id:'"+id+"',name:'Original'};saved.league={tier:1,marks:2,games:5,cleared:[]};persist()");
  const old=run('JSON.stringify(saved.league)');
  await choose();assert.match(run('modal.innerHTML'),/practice only/i);
  confirm();
  const again=open(()=>0);
  again("const imported=saved.match;Match.finish(imported);imported.result.end=true;Replay.capture(imported);Dojo.settle(imported);Dojo.settle(imported);Ranks.matches(saved)");
  assert.equal(again('saved.results?.length||0'),0);
  assert.equal(again('saved.mastery.hands'),0);
  assert.equal(again('saved.films.at(-1).hands.length'),1);
  assert.equal(again('JSON.stringify(saved.league)'),old);
  assert.equal(run('incoming.league.outcome'),undefined);
});

test('mobile continue card groups four actions and discloses hidden information',()=>{
  const {run}=exitTable();
  run("click('saveExit')");
  const card=run('page.innerHTML').match(/<section class="continue-match"[\s\S]*?<\/section>/)[0];
  assert.match(card,/match-actions/);
  for(const action of ['play-resume','play-abandon','backup-exportMatch','backup-importMatch'])
    assert.equal(card.split('data-action="'+action+'"').length,2);
  assert.match(card,/hidden tiles and wall order/i);
});
test('mobile continue card surfaces unsaved changes until a successful write',()=>{
  const {run}=exitTable();
  run("const write=localStorage.setItem;localStorage.setItem=()=>{throw Error()};persist();go('home')");
  assert.match(run('page.innerHTML'),/role="alert"[^>]*>[^<]*unsaved/i);
  run('localStorage.setItem=write;persist();home()');
  assert.doesNotMatch(run('page.innerHTML'),/unsaved changes/i);
});
test('mobile save failure offers both backup types and preserves retry',()=>{
  const {run}=exitTable();
  run("localStorage.setItem=()=>{throw Object.assign(Error(),{name:'QuotaExceededError'})};click('saveExit')");
  const html=run('modal.innerHTML');
  assert.match(html,/storage is full/i);
  for(const action of ['backup-exportMatch','backup-export','play-saveExit','play-returnTable'])
    assert.ok(html.includes('data-action="'+action+'"'));
  assert.equal(run('modal.className'),'match-transfer');
});
test('mobile blocked save distinguishes permissions from quota and holds bot turns',()=>{
  const {run,timers}=exitTable(),stale=timers.at(-1).fn,before=run(tableJSON);
  run("localStorage.setItem=()=>{throw Object.assign(Error(),{name:'SecurityError'})};click('saveExit')");
  assert.match(run('modal.innerHTML'),/storage is blocked/i);
  stale();assert.equal(run(tableJSON),before);
});
test('mobile match preview separates destructive replacement from cancel',async()=>{
  const {run,choose}=transferFixture();
  run("saved.match=Match.create(4);persist()");
  await choose();
  assert.equal(run('modal.className'),'match-transfer');
  const text=run('modal.innerHTML');
  assert.match(text,/match-preview/);
  assert.ok(text.indexOf('data-action="close"')<text.indexOf('backup-confirmMatch'));
  assert.match(text,/Export current match/);
});
test('mobile oversized import avoids reading the file and offers another selection',async()=>{
  const {run,store}=transferFixture(),before=new Map(store);
  await run("let readFile=false;Backup.chooseMatch({files:[{size:16777217,text:()=>{readFile=true}}]})");
  assert.equal(run('readFile'),false);
  assert.match(run('modal.innerHTML'),/too large/i);
  assert.match(run('modal.innerHTML'),/backup-importMatch/);
  assert.deepEqual(store,before);
});
test('mobile import with unavailable storage lets the current player export safely',async()=>{
  const {run,choose,store}=transferFixture(),before=new Map(store);
  run("saved.match=Match.create(4);localStorage.getItem=()=>{throw Error('blocked')}");
  await choose();
  assert.match(run('modal.innerHTML'),/backup-exportMatch/);
  assert.doesNotMatch(run('modal.innerHTML'),/backup-confirmMatch/);
  assert.deepEqual(store,before);
});
test('mobile import quota recovery requires a fresh preview before replacement',async()=>{
  const {run,choose,confirm}=transferFixture();
  run("saved.match=Match.create(4);persist();const write=localStorage.setItem");
  await choose();run("localStorage.setItem=()=>{throw Object.assign(Error(),{name:'QuotaExceededError'})}");confirm();
  assert.match(run('modal.innerHTML'),/backup-importMatch/);
  assert.match(run('modal.innerHTML'),/backup-exportMatch/);
  run('localStorage.setItem=write');confirm();
  assert.equal(run('saved.match.length'),4);
  await choose();confirm();assert.equal(run('saved.match.length'),8);
});
test('mobile download failure cleans up the link and offers a retry without replacing the match',()=>{
  const {run}=exitTable();
  run("click('saveExit');let removed=false,revoked=false;globalThis.Blob=class{};globalThis.URL={createObjectURL:()=>'blob:test',revokeObjectURL:()=>revoked=true};document.createElement=()=>({click(){throw Error('blocked')},remove(){removed=true}});document.body.append=()=>{};click('exportMatch','backup')");
  assert.equal(run('removed&&revoked'),true);
  assert.match(run('modal.innerHTML'),/download/i);
  assert.match(run('modal.innerHTML'),/Retry download/);
  assert.equal(run('saved.match===g'),true);
});
test('mobile recovery handles failed profile downloads without losing the live save',()=>{
  const {run,store}=exitTable();
  run("persist();globalThis.Blob=class{constructor(){throw Error('blocked')}}");
  const before=new Map(store);
  run("click('export','backup')");
  assert.match(run('modal.innerHTML'),/Retry download/);
  assert.match(run('modal.innerHTML'),/backup-exportMatch/);
  assert.deepEqual(store,before);
});

function mixedFixture(){
  const h=retryFixture();
  h.run(`let mixSeed=42;
    Math.random=()=>(mixSeed=(Math.imul(mixSeed,1664525)+1013904223)>>>0)/4294967296;
    const launchMix=()=>click('start','mixed'),nextMix=()=>click('next','mixed');
    const mixQuiz=()=>{launchMix();Replay.handle('answer');nextMix();Mistakes.handle('reveal');nextMix()}`);
  return h;
}
test('mixed launch uses the recorded snapshot after archive rotation without answer leakage',()=>{
  const {run}=mixedFixture();
  assert.match(run('Replay.daily()'),/Train my mistakes/);
  assert.match(run('Mistakes.dashboard()'),/mixed-start/);
  run('saved.films=[];launchMix()');
  assert.match(run('page.innerHTML'),/Train my mistakes · 1 of 5/);
  assert.doesNotMatch(run('page.innerHTML'),hiddenReview);
});
test('mixed real retries use the 1/3/7/30 schedule and graduate only once',()=>{
  const {run}=mixedFixture();
  for(const days of [1,3,7,30]){
    run('item.due=day();launchMix();answerWith(bestCut);answerWith(bestCut)');
    assert.equal(run('item.due'),run('Practice.nextDay(day(),'+days+')'));
  }
  run('item.due=day();launchMix();answerWith(bestCut);answerWith(bestCut)');
  assert.equal(run('saved.masteredMoves'),1);assert.equal(run('saved.redo.length'),0);
});
test('mixed early practice and reveal cannot advance real mastery',()=>{
  const {run}=mixedFixture();
  run("item.due=Practice.nextDay(day(),3);item.stage=4;launchMix();answerWith(bestCut);item.due=day();launchMix();Replay.handle('answer')");
  assert.equal(run('item.stage'),4);assert.equal(run('saved.masteredMoves||0'),0);
  assert.equal(run('saved.conceptPractice?.[Report.concept(item.n)]?.attempts||0'),0);
});
test('mixed wrong retry resets only that position',()=>{
  const {run}=mixedFixture();
  run('item.stage=3;launchMix();answerWith(badCut)');
  assert.equal(run('item.stage'),0);assert.equal(run('item.due===day()'),true);
  assert.equal(run('saved.conceptPractice[Report.concept(item.n)].attempts'),1);
});
test('mixed variation records one independent answer without advancing the source',()=>{
  const {run}=mixedFixture();
  run("launchMix();Replay.handle('answer');nextMix()");
  assert.match(run('page.innerHTML'),/Train my mistakes · 2 of 5/);
  assert.doesNotMatch(run('page.innerHTML'),/ORIGINAL_EXPLANATION|What changed/);
  run("Mistakes.handle('answer_0');Mistakes.handle('answer_0')");
  assert.equal(run('saved.conceptPractice[Report.concept(item.n)].variants'),1);
  assert.equal(run('item.stage'),0);
  assert.match(run('page.innerHTML'),/What changed/);
});
test('mixed reveal-only completion awards no credit and writes no session fields',()=>{
  const {run}=mixedFixture();
  run("const beforeMixed=JSON.stringify(saved);mixQuiz();for(let i=0;i<3;i++){click('reveal','mixed');nextMix()}");
  assert.match(run('page.innerHTML'),/0 attempted · 5 revealed/);
  assert.equal(run('JSON.stringify(saved)'),run('beforeMixed'));
});
test('mixed fresh submission records once and preserves all unfinished decks',()=>{
  const {run}=mixedFixture();
  run(`start('daily');start('personal');start('rules');
    const decks=()=>JSON.stringify([saved.daily,saved.personal,saved.paused]),beforeDecks=decks();
    mixQuiz();const generated=session.deck[0],oldTotal=statsFor(generated.topic).total;
    session.picks=generated.answers.slice();grade();grade()`);
  assert.equal(run('statsFor(generated.topic).total-oldTotal'),1);
  assert.equal(run('saved.history[generated.topic].includes(Practice.key(generated))'),true);
  assert.equal(run('decks()===beforeDecks'),true);
  assert.equal(run('Backup.decode(Backup.encode(saved)).data.paused.kind'),'rules');
});
test('mixed due question follows review scheduling without fresh mastery',()=>{
  const {run}=mixedFixture();
  run(`const topicMix=Report.training(saved).topics[0],dueMix=Drills.generate(topicMix,Math.random,0,1);
    saved.missed=[{...dueMix,due:day(),stage:2}];const beforeRanks=JSON.stringify(saved.mastery);
    mixQuiz();session.picks=session.deck[0].answers.slice();grade();grade()`);
  assert.equal(run('session.kind'),'review');
  assert.equal(run('saved.missed[0].stage'),3);
  assert.equal(run('saved.missed[0].due===Practice.nextDay(day(),7)'),true);
  assert.equal(run('JSON.stringify(saved.mastery)===beforeRanks'),true);
});
test('mixed navigation cancels stale answers and next cannot skip a decision',()=>{
  const {run}=mixedFixture();
  run("launchMix();nextMix();shortcut('R');shortcut('R')");
  assert.match(run('page.innerHTML'),/Train my mistakes · 1 of 5/);
  run("go('home');answerWith(bestCut);nextMix()");
  assert.equal(run('item.stage'),0);
  assert.doesNotMatch(run('page.innerHTML'),/Train my mistakes · [12]/);
});
test('mixed profile switch blocks stale submissions and reload forgets the lineup',()=>{
  const {run,open,store}=mixedFixture();
  store.set('riichi-lab-players-v1',JSON.stringify({active:0,players:[{id:0,name:'A'},{id:1,name:'B'}]}));
  run("launchMix();window.location={reload(){}};Profiles.handle('switch1');answerWith(bestCut);nextMix()");
  assert.equal(run('item.stage'),0);
  const other=open(()=>0);
  assert.equal(other('saved.redo?.length||0'),0);
  assert.doesNotMatch(other('page.innerHTML'),/mixed-start|ORIGINAL_EXPLANATION/);
  other("window.location={reload(){}};Profiles.handle('switch0')");
  const back=open(()=>0);
  assert.equal(back('saved.redo[0].stage'),0);
  assert.doesNotMatch(back('page.innerHTML'),/Train my mistakes · 1/);
});

function coachWindow(){
  const run=portableHarness().open(()=>0);
  run(`saved.results=Array.from({length:50},(_,i)=>({recordId:(100+i)+'_0',day:day(),place:1,
    concepts:i<25?['speed']:['shape'],errors:i<25?['Efficiency']:['Shape'],
    efficient:[i<25?1:3,4],pressure:[1,4],reach:[0,0],calls:[1,2],win:i%2===0,deal:false}));
    click('coach','progress')`);
  return run;
}
test('coach screen shows window controls and accessible inline skill charts',()=>{
  const run=coachWindow(),html=run('page.innerHTML');
  assert.match(html,/Personal Coach/);assert.match(html,/mentor-window50/);
  assert.match(html,/<svg[^>]*role="img"[^>]*aria-label="Efficiency/);
  assert.match(html,/Strongest/);assert.match(html,/Weakest/);
});
test('coach screen switches windows without changing the saved profile or weekly selection',()=>{
  const run=coachWindow();
  run("click('older','mentor');const priorWeek=Mentor.weeks(-1).start,beforeTrend=JSON.stringify(saved);click('window25','mentor')");
  const html=run("$('mentor').innerHTML");
  assert.ok(html.includes(run('priorWeek')));
  assert.match(html,/25 of 25 matches/);assert.match(html,/Improving/);assert.match(html,/Declining/);
  assert.equal(run('JSON.stringify(saved)===beforeTrend'),true);
});
test('coach screen separates match trends and hand-based replay controls',()=>{
  const run=coachWindow();
  run("Replay.handle('window_30');click('window50','mentor')");
  assert.match(run("$('mentor').innerHTML"),/50 of 50 matches/);
  assert.match(run('Replay.dashboard()'),/30 hands/);
  assert.match(run('Replay.dashboard()'),/progress-coach/);
});
test('coach screen distinguishes decision coverage from hand outcomes after rotation',()=>{
  const run=coachWindow();run("click('window25','mentor')");
  const html=run("$('mentor').innerHTML");
  assert.match(html,/0 graded moves/);assert.match(html,/12 of 25 hands/);
  assert.doesNotMatch(html,/NaN|undefined%|Infinity/);
});
test('coach recommendation resumes unfinished personal practice ahead of new exercises',()=>{
  const run=coachWindow();
  run("start('personal');click('coach','progress')");
  assert.match(run('page.innerHTML'),/start-personal[^>]*>Resume daily set/);
});
test('coach screen hides unconfirmed hands and warns on sparse samples',()=>{
  const run=coachWindow();
  run("saved.results=saved.results.slice(-2);saved.match={physical:true,history:[{film:'149_0'}],result:{winner:0,score:{}}};click('window10','mentor')");
  const html=run("$('mentor').innerHTML");
  assert.match(html,/1 of 10 matches/);assert.match(html,/Limited sample/);
  assert.doesNotMatch(html,/NaN|undefined%|Infinity/);
});

function releaseCoach(){
  const h=portableHarness(),run=h.open(()=>0);
  run(`const coachingRow=(i,place=2)=>({recordId:(8000+i)+'_0',day:day(),place,efficient:[2,3],
    pressure:[1,1],reach:[1,1],calls:[1,1],win:false,deal:false,errors:['Shape'],concepts:['shape']});
    const reportNow=()=>Report.trends(saved,10,day());
    const populate=n=>{saved.results=Array.from({length:n},(_,i)=>coachingRow(i));Ranks.matches(saved);persist()}`);
  return {...h,run};
}
test('v2 release reads a legacy player without match ids or coaching metadata',()=>{
  const {open,store}=portableHarness();
  store.set('riichi-lab-v2',JSON.stringify({results:[{errors:['Shape'],efficient:[1,1],pressure:[0,0],reach:[0,0]}]}));
  const run=open(()=>0);
  assert.equal(run('Report.trends(saved,10,day()).available'),0);
  assert.equal(run('Report.history(saved.results,30).hands'),1);
  assert.equal(run('Backup.decode(Backup.encode(saved)).data.results[0].recordId'),undefined);
});
test('v2 release recognizes legacy completed groups without inventing missing skills',()=>{
  const {run}=releaseCoach();
  run("populate(10);saved.results.forEach(h=>{delete h.calls;delete h.concepts;delete h.win;delete h.deal});saved.results=Backup.decode(Backup.encode(saved)).data.results");
  assert.equal(run('reportNow().available'),10);
  assert.equal(run('reportNow().current.skills.calls.total+reportNow().current.wins.total+reportNow().current.flags.shape.total'),0);
  assert.equal(run('reportNow().current.skills.efficient.total'),30);
});
test('v2 release confirmed full backup restore reproduces prior and current coaching windows',async()=>{
  const {run,open}=releaseCoach();
  run("populate(20);const original=JSON.stringify(reportNow()),exported=Backup.encode(saved);modal.querySelector=()=>true;window.location={reload(){}};populate(1)");
  await run("Backup.choose({files:[{size:exported.length,text:async()=>exported}]})");
  assert.match(run('modal.innerHTML'),/Restore your backup/);
  run("Backup.handle('confirm')");
  assert.equal(open(()=>0)("JSON.stringify(Report.trends(saved,10,day()))"),run('original'));
});
test('v2 release backup preserves scheduled real moves with no transient coaching steps',()=>{
  const {run}=mixedFixture();
  run("launchMix();answerWith(bestCut);nextMix();const restoredMix=Backup.decode(Backup.encode(saved)).data");
  assert.equal(run('restoredMix.redo[0].stage'),1);
  assert.equal(run('restoredMix.redo[0].due'),run('Practice.nextDay(day(),1)'));
  assert.doesNotMatch(run('JSON.stringify(restoredMix)'),/selectedWindow|mixedStep|Train my mistakes|decision-outcome|replayMatches/);
  assert.equal(run('restoredMix.paused'),undefined);
});
test('v2 release switching profiles isolates coaching windows and practice suggestions',()=>{
  const {run,open,store}=releaseCoach();
  store.set('riichi-lab-players-v1',JSON.stringify({active:0,players:[{id:0,name:'A'},{id:1,name:'B'}]}));
  run("populate(25);click('coach','progress');click('window25','mentor');window.location={reload(){}};Profiles.handle('switch1')");
  const other=open(()=>0);
  assert.equal(other("Report.trends(saved,10,day()).next[0]"),'go-play');
  assert.equal(other("Report.habits(saved).habits.length"),0);
  other("window.location={reload(){}};Profiles.handle('switch0')");
  const again=open(()=>0);
  assert.equal(again("Report.trends(saved,25,day()).current.matches"),25);
  assert.equal(again("Report.habits(saved).habits[0].category"),'shape');
});
test('v2 release rotating the seventh replay preserves prior results and independent retry snapshots',()=>{
  const {run}=retryFixture();
  run(`for(let i=0;i<6;i++){
    const fresh=Match.create(1,()=>.42);fresh.replayId=100+i;Replay.capture(fresh);
    Match.finish(fresh);Replay.capture(fresh);
  }`);
  assert.equal(run('saved.films.length'),6);
  assert.equal(run('saved.films.some(f=>f.id===reviewGame.replayId)'),false);
  assert.equal(run('saved.results.length'),7);
  assert.equal(run('Report.trends(saved,10,day()).available'),6);
  run("retryNow();Replay.handle('answer')");
  assert.match(run('page.innerHTML'),/ORIGINAL_EXPLANATION/);
  assert.equal(run('item.stage'),0);
});
for(const id of ['','0'])test('v2 release excludes imported '+(id?'challenge':'ranked')+' practice mistakes after reload',async()=>{
  const {run,choose,confirm,open}=transferFixture();
  run("incoming.league={id:'"+id+"',name:'Original'}");
  await choose();confirm();
  const next=open(()=>0);
  next(`const g=saved.match;
    g.notes.push({frame:0,level:'Blunder',move:'Discard',tile:g.players[0].hand[0]});
    Match.finish(g);g.result.end=true;Replay.capture(g);Dojo.settle(g);Ranks.matches(saved);persist()`);
  assert.equal(next('saved.films[0].hands[0].notes.length'),1);
  const reload=open(()=>0);
  assert.equal(reload('Report.trends(saved,10,day()).available'),0);
  assert.equal(reload('saved.mastery.hands+(saved.redo?.length||0)+(saved.results?.length||0)'),0);
  assert.equal(reload('Report.habits(saved).habits.length'),0);
  assert.doesNotMatch(reload('Replay.daily()'),/mixed-start/);
});
test('v2 release incomplete hands never fill a completed comparison window',()=>{
  const {run}=releaseCoach();
  run("populate(19);saved.results.push(coachingRow(19,null));persist()");
  assert.equal(run('reportNow().available'),19);
  assert.equal(run('reportNow().prior'),null);
  run('saved.results.at(-1).place=3');
  assert.equal(run('reportNow().prior.matches'),10);
});
test('v2 release abandoning an unfinished match keeps its hand records separate from trends',()=>{
  const {run,open}=releaseCoach();
  run(`populate(3);const g=saved.match=Match.create(4,()=>.42);Replay.capture(g);Match.finish(g);
    Replay.capture(g);Match.next(g,()=>.42);Replay.capture(g);persist();go('home');click('abandon');click('confirmAbandon')`);
  const reload=open(()=>0);
  assert.equal(reload('saved.match'),null);
  assert.equal(reload('saved.results.length'),4);
  assert.equal(reload('Report.trends(saved,10,day()).available'),3);
});
test('v2 release empty history offers a first hand without fake rates or rankings',()=>{
  const {run}=releaseCoach();
  run("click('coach','progress')");
  assert.equal(run('reportNow().strongest'),null);
  assert.equal(run('reportNow().next[0]'),'go-play');
  assert.match(run('page.innerHTML'),/0 of 10 matches/);
  assert.doesNotMatch(run('Mentor.panel()'),/NaN|undefined%|Infinity|<strong>0%/);
});
test('v2 release sparse profiles keep counts and withhold unsupported differences',()=>{
  const {run}=releaseCoach();
  run('populate(2)');
  assert.equal(run('reportNow().current.skills.efficient.total'),6);
  assert.equal(run('reportNow().current.skills.efficient.percent'),null);
  assert.equal(run('reportNow().current.skills.efficient.delta'),null);
  assert.equal(run('reportNow().observations.habits.length'),0);
});
test('v2 release browsing windows and weekly history writes no profile or storage keys',()=>{
  const {run,store}=releaseCoach();
  run('populate(50);const beforeView=JSON.stringify(saved)');
  const before=new Map(store);
  run("click('coach','progress');for(const a of ['window25','window50','older','newer','window10'])Mentor.handle(a)");
  assert.deepEqual(store,before);
  assert.equal(run('JSON.stringify(saved)===beforeView'),true);
  assert.equal(run("JSON.stringify(Backup.decode(Backup.encode(saved)).data)===beforeView"),true);
});
test('v2 release abandoned mixed lineup does not persist across a reload',()=>{
  const {run,open,store}=mixedFixture();
  const before=new Map(store);
  run("launchMix();Replay.handle('answer');nextMix();Mistakes.handle('reveal');nextMix();go('home')");
  assert.deepEqual(store,before);
  const again=open(()=>0);
  assert.equal(again('saved.redo[0].stage'),0);
  assert.equal(again('session'),undefined);
  assert.doesNotMatch(again('page.innerHTML'),/mixed-next|mixed-reveal/);
});
