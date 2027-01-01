const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const B=require('./beginner');
const M=require('./engine');
const S=require('./score');
const steps=B.lessons.flatMap(l=>l.steps);
const clickAnswer=s=>s.multi?"click('beginner-pick_1');click('beginner-pick_3');click('beginner-check')":"click('beginner-pick_"+right(s)+"')";
const right=s=>B.options(s).findIndex(g=>B.check(s,g).ok);
const kind=code=>B.groupKind(M.parse(code));

test('beginner atlas covers all 34 base types once',()=>{
  assert.deepEqual(B.examples.flatMap(x=>x[1]),M.types);
  assert.equal(M.wall(true).length,136);
});
test('all red fives have distinct physical codes and artwork examples',()=>{
  const examples=steps[4].show.flatMap(x=>x[1]);
  assert.deepEqual(examples.filter(M.red),M.reds);
  for(const t of M.reds){
    assert.ok(examples.includes(M.base(t)));
    assert.deepEqual(M.parse(M.code(t)),[t]);
  }
});
test('every step has one valid answer and useful guidance',()=>{
  assert.equal(B.lessons.length,8);
  for(const s of steps){
    const choices=B.options(s);
    const groups=s.multi?choices.reduce((sets,g)=>sets.concat(sets.map(a=>a.concat(g))),[[]]):choices;
    const responses=groups.map(g=>B.check(s,g));
    assert.equal(responses.filter(r=>r.ok).length,1,s.title);
    assert.ok(s.hint&&responses.every(r=>r.text.length>15));
  }
});
test('tile recognition distinguishes red and regular fives and matching ranks across suits',()=>{
  for(const code of ['5p','0m','0s'])assert.equal(B.check(steps[4],M.parse(code)).ok,false);
  assert.equal(B.check(steps[0],M.parse('3s')).ok,false);
});
test('sequences accept a red five, including out of order',()=>{
  const g=M.parse('604p'),before=g.slice();
  assert.equal(B.groupKind(g),'sequence');assert.deepEqual(g,before);
});
test('mixed suits, gaps and honor runs receive specific feedback',()=>{
  for(const [code,reason] of [['2m3p4s',/mix suits/],['123z',/Honors/],['347m',/gap/]]){
    assert.equal(kind(code),'invalid');
    assert.match(B.check(steps[6],M.parse(code)).text,reason);
  }
});
test('pairs require matching ranks and suits, including red fives',()=>{
  assert.equal(kind('05m'),'pair');assert.equal(kind('77z'),'pair');
  assert.equal(kind('5m5s'),'invalid');assert.equal(kind('12s'),'invalid');
});
test('honor triplets and quads each count as one meld',()=>{
  assert.equal(kind('666z'),'triplet');assert.equal(kind('4444z'),'quad');
  assert.ok(B.standardShape(B.groups('123m 456s 666z 4444z 99p')));
});
test('standard example has four valid melds, a pair and a complete shape',()=>{
  assert.ok(B.standardShape(B.standard));
  assert.equal(B.standard.flat().length,14);
  assert.equal(M.distance(M.counts(B.standard.flat())),-1);
});
test('standard validation rejects excess copies, extra pairs and missing groups',()=>{
  for(const example of ['123m 111m 234s 999p 11m','123m 222p 456s 44z 55z','123m 456s 111z 77p'])
    assert.equal(B.standardShape(B.groups(example)),false);
});
test('finish exercise validates the entire assembled hand',()=>{
  const s=steps[8],g=B.options(s)[right(s)];
  assert.ok(B.standardShape([...s.show.map(x=>x[1]),g]));
  assert.equal(B.check(s,M.parse('22s')).ok,false);
});
test('Seven Pairs has seven distinct pairs recognized by scoring',()=>{
  assert.equal(new Set(B.pairs.flat()).size,7);
  assert.ok(B.pairs.every(g=>B.groupKind(g)==='pair'));
  assert.ok(S.score({hand:B.pairs.flat()}).valid);
});
test('Thirteen Orphans includes every terminal and honor plus one duplicate',()=>{
  assert.ok(S.isKokushi(B.orphans.flat()));
  assert.equal(B.orphans.flat().filter(t=>t===0).length,2);
});
test('an incorrect pick can be corrected and cannot advance alone',()=>{
  const g=B.create();g.choose(0);assert.equal(g.next(),false);
  g.choose(right(g.current()));g.choose(0);
  assert.equal(g.next(),true);assert.equal(g.state.step,1);
});
test('lesson state rejects invalid destinations and resets hints on movement',()=>{
  const g=B.create();g.state.hint=true;
  assert.equal(g.open(0,-1),false);assert.equal(g.open(9),false);
  g.choose(90);assert.equal(g.state.pick,null);
  g.open(1);assert.equal(g.state.hint,false);
});
test('completion is scoped to this guide instance and stops after lesson eight',()=>{
  const g=B.create();
  for(const step of steps){assert.equal(g.current(),step);
    if(step.multi){g.choose(1);g.choose(3);g.checkWaits();}
    else g.choose(right(step));
    g.next();}
  assert.deepEqual([...g.state.completed],[0,1,2,3,4,5,6,7]);assert.equal(g.next(),false);
  assert.equal(B.create().state.completed.size,0);
});

// Execute the assembled offline app with a small DOM and storage stand-in.
function portable(storage=new Map()){
  const nodes=new Map(),listeners=[],keys=[];
  function element(id){
    if(!nodes.has(id))nodes.set(id,{open:false,classList:{toggle(){}},dataset:{},focus(){},addEventListener(){},setAttribute(){},
      showModal(){this.open=true},close(){this.open=false}});
    return nodes.get(id);
  }
  const ctx=vm.createContext({window:{scrollTo(){},location:{reload(){}}},performance,structuredClone,clearTimeout,setTimeout:()=>0,
    document:{documentElement:element('root'),body:element('body'),getElementById:element,
      querySelector:()=>null,addEventListener(k,f){if(k==='click')listeners.push(f);if(k==='keydown')keys.push(f);}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    shiftR:(typing=false)=>{
      const e={key:'R',shiftKey:true,preventDefault(){this.defaultPrevented=true;},
        target:{closest:selector=>typing&&selector.startsWith('input')}};
      keys.forEach(f=>f(e));
    },
    click:action=>listeners.forEach(f=>f({preventDefault(){},target:{closest:()=>({dataset:{action}})}}))});
  const run=code=>vm.runInContext(code,ctx);
  run(fs.readFileSync('Riichi Lab.html','utf8').split('<script>')[1].split('</script>')[0]);
  return run;
}
test('dashboard banner precedes practice and collapse lasts only this visit',()=>{
  const run=portable(),home=run('page.innerHTML');
  assert.ok(home.includes('New to Mahjong? Start Here')&&home.indexOf('bg-banner')<home.indexOf('class="desk"'));
  run("click('beginner-toggle');go('stats');go('home')");
  assert.match(run('page.innerHTML'),/id="bg-intro" hidden/);
  assert.doesNotMatch(portable()('page.innerHTML'),/id="bg-intro" hidden/);
});
test('finder indexes all four beginner search terms',()=>{
  const run=portable();run("click('desk-find')");
  for(const q of ['beginner','tutorial','basics','how to play'])
    assert.match(run("$('desk-query').value='"+q+"';$('desk-query').oninput();$('desk-list').innerHTML"),/beginner-home/);
});
test('quick and full Reference link to the guide and close the overlay on entry',()=>{
  const run=portable();run('quickReference()');
  assert.match(run("$('quick-body').innerHTML"),/beginner-home/);
  run("click('beginner-home')");assert.equal(run('lookupPanel.open'),false);
  assert.match(run("go('learn');page.innerHTML"),/beginner-home/);
});
test('lobby and learning path expose the guide, active table stays uncluttered',()=>{
  const run=portable();
  for(const action of ['course-home','go-play'])assert.match(run("click('"+action+"');page.innerHTML"),/beginner-home/);
  run("saved.step=true;saved.match=Match.create(1,()=>.42);go('play')");
  assert.doesNotMatch(run('page.innerHTML'),/beginner-home|bg-banner/);
});
test('guide renders accessible existing SVG tiles with red codes',()=>{
  const run=portable();run("click('beginner-home');click('beginner-lesson_0');click('beginner-begin')");
  for(const s of steps.slice(0,4))run("click('beginner-pick_"+right(s)+"');click('beginner-next')");
  const html=run('page.innerHTML');
  for(const code of ['0m','0p','0s'])assert.ok(html.includes('data-code="'+code+'"'));
  assert.match(html,/role="img" aria-label="Red 5 Circles .*?><svg/);
});
test('hints, wrong feedback, correction and previous step work through delegated actions',()=>{
  const run=portable();run("click('beginner-home');click('beginner-lesson_1');click('beginner-pick_1');click('beginner-next');click('beginner-hint')");
  assert.match(run('page.innerHTML'),/id="bg-hint"/);
  assert.match(run("click('beginner-pick_0');page.innerHTML"),/mix suits/);
  assert.match(run("click('beginner-pick_2');page.innerHTML"),/Correct/);
  assert.match(run("click('beginner-back');page.innerHTML"),/Four melds and one pair/);
});
test('all lessons preserve active match, paused decks, course and profile storage',()=>{
  const run=portable();
  run("saved.match=Match.create(4,()=>.42);start('daily');start('rules');go('home');persist();const prior=JSON.stringify(saved),disk=localStorage.getItem(saveKey);click('beginner-home');click('beginner-lesson_0');click('beginner-begin')");
  for(const s of steps){
    run(clickAnswer(s));
    if(s!==steps.at(-1))run("click('beginner-next')");
  }
  assert.match(run('page.innerHTML'),/Continue to the Learning Path/);
  assert.ok(run('prior===JSON.stringify(saved)&&disk===localStorage.getItem(saveKey)'));
});
test('theme, labels and quick reference retain the current lesson',()=>{
  const run=portable();
  run("click('beginner-home');click('beginner-lesson_1');click('beginner-hint');const lessonHTML=page.innerHTML;click('theme');click('labels');quickReference();quickReference()");
  assert.ok(run('saved.dark&&saved.labels&&page.innerHTML===lessonHTML'));
});

const Match=require('./match');
const turnSteps=B.lessons[2].steps.concat(B.lessons[3].steps);
const yakuSteps=B.lessons[4].steps;
const legal=id=>Match.reactions(B.table(id),0).map(a=>a.type);
const parsed=code=>M.parse(code)[0];
const choice=id=>turnSteps.find(s=>s.scene===id).answer;

test('mini table starts with four 13-tile hands and 70 draws',()=>{
  const g=B.table('start');
  assert.deepEqual(g.players.map(p=>p.hand.length),[13,13,13,13]);
  assert.equal(g.wall.length,70);assert.equal(g.dead.length,14);
});
test('miniature seats follow dealer-relative turn order',()=>{
  const g=B.table('start');
  assert.equal(Match.dealer(g),0);
  assert.deepEqual(g.players.map((_,i)=>Match.winds[Match.seat(g,i)]),['East','South','West','North']);
});
test('all tutorial positions use exactly the physical wall',()=>{
  for(const id of new Set([...turnSteps.map(s=>s.scene),...yakuSteps.flatMap(s=>s.examples)])){
    const g=B.table(id);
    const physical=g.players.flatMap(p=>[...p.hand,...p.river,...p.melds.flat()]).concat(g.wall,g.dead);
    assert.deepEqual(physical.sort(M.compare),M.wall(false).sort(M.compare),id);
  }
});
test('a normal draw takes the next live tile and increases the hand to 14',()=>{
  const g=B.table('start'),after=B.scene('start',true);
  assert.equal(after.remaining,g.wall.length-1);
  assert.deepEqual(after.hand,g.players[0].hand.concat(g.wall.at(-1)));
  assert.deepEqual(after,B.scene('check'));
});
test('the isolated 9 Circles draw cannot win by tsumo',()=>{
  assert.equal(!!Match.win(B.table('check'),0,true)?.valid,false);
  assert.equal(B.scene('check').hand.at(-1),parsed('9p'));
});
test('discard exercise moves the selected tile to the human river',()=>{
  const step=turnSteps.find(x=>x.scene==='discard'),after=B.scene('discard',true);
  assert.equal(after.hand.length,13);assert.deepEqual(after.rivers[0],M.parse(step.target));
  assert.deepEqual(after,B.scene('response'));assert.equal(after.phase,'react');
});
test('passing all reactions draws for South and reduces the live wall',()=>{
  const a=B.scene('response'),b=B.scene('response',true);
  assert.equal(b.turn,1);assert.equal(b.remaining,a.remaining-1);
  assert.deepEqual(b.rivers,a.rivers);
});
test('Chii uses exactly 3 and 4 Characters from the hand for the left discard',()=>{
  const g=B.table('chi'),[a]=Match.reactions(g,0);
  assert.equal(g.last.from,3);assert.equal(a.type,'Chi');
  assert.deepEqual(a.tiles,M.parse('34m'));assert.equal(choice('chi'),'Chii');
});
test('Chii exposes a sequence and gives the caller a discard without drawing',()=>{
  const after=B.scene('chi',true);
  assert.deepEqual(after.melds,[M.parse('345m')]);
  assert.equal(after.drawn,false);assert.equal(after.turn,0);
  assert.deepEqual(after.rivers[3],[]);assert.equal(after.remaining,B.scene('chi').remaining);
});
test('same tile from across cannot be claimed and North draws after passing',()=>{
  assert.equal(B.table('pass').last.tile,B.table('chi').last.tile);
  assert.deepEqual(legal('pass'),[]);assert.equal(choice('pass'),'Pass');
  assert.equal(B.scene('pass',true).turn,3);
});
test('Pon interrupts the turn after West without a replacement draw',()=>{
  assert.deepEqual(legal('pon'),[choice('pon')]);
  const after=B.scene('pon',true);
  assert.equal(after.turn,0);assert.equal(after.hand.length,11);
  assert.equal(after.remaining,B.scene('pon').remaining);
  assert.deepEqual(after.melds,[M.parse('777z')]);
});
test('open Kan exercise distinguishes taking a triplet from a quad',()=>{
  assert.deepEqual(legal('kan'),['Pon','Kan']);assert.equal(choice('kan'),'Kan');
  assert.deepEqual(B.scene('kan',true).melds,[M.parse('7777z')]);
});
test('Kan draws from the dead wall and the live wall replenishes it',()=>{
  const g=B.table('kan'),after=B.scene('kan',true);
  assert.ok(after.replacement);assert.equal(after.hand.at(-1),g.dead[0]);
  assert.equal(after.remaining,g.wall.length-1);assert.equal(after.turn,0);
});
test('Ron is available on the dragon example discard and finishes the hand',()=>{
  const g=B.table('dragons'),[a]=Match.reactions(g,0);
  assert.equal(a.type,choice('dragons'));assert.equal(a.type,'Ron');
  Match.resolve(g,a,false,()=>null);
  assert.equal(g.phase,'result');assert.equal(g.result.winner,0);
});
test('the self-drawn completion is a legal Menzen Tsumo',()=>{
  const g=B.table('tsumo');
  assert.equal(choice('tsumo'),'Tsumo');
  assert.equal(g.phase,'turn');assert.ok(Match.win(g,0,true).valid);
});
test('comparison hands differ only by the indicated third meld',()=>{
  const [a,b]=yakuSteps[0].examples.map(id=>B.example(id).parts);
  assert.deepEqual(a.filter((_,i)=>i!==2),b.filter((_,i)=>i!==2));
  assert.deepEqual(b[2],M.parse('777z'));
  for(const parts of [a,b])assert.ok(B.standardShape(parts));
});
test('dora alone cannot qualify a complete closed ron',()=>{
  const {score}=B.example('plain');
  assert.equal(score.bonus,1);assert.deepEqual(score.yaku,[]);assert.equal(score.valid,false);
  assert.equal(Match.win(B.table('plain'),0,false).valid,false);
  assert.ok(!legal('plain').includes('Ron'));
});
for(const [id,yaku] of Object.entries({dragons:'value',riichi:'riichi',tsumo:'tsumo',simples:'tanyao',seven:'pairs'})){
  test('yaku illustration agrees with both scoring and table eligibility for '+id,()=>{
    const {input}=B.example(id),scored=S.score(input),g=B.table(id);
    const result=Match.win(g,0,input.tsumo);
    assert.ok(scored.valid&&result.valid&&!result.blocked);
    assert.deepEqual(scored.yaku.map(y=>y.id),[yaku]);
    assert.deepEqual(scored.yaku,result.yaku);assert.equal(scored.han,result.han);
    if(!input.tsumo)assert.ok(legal(id).includes('Ron'));
    if(id==='simples')assert.deepEqual(input.melds,[M.parse('234m')]);
  });
}
test('miniature feedback shows a public meld and never renders opponents’ concealed tiles',()=>{
  const run=portable();
  run("click('beginner-home');click('beginner-lesson_2')");
  for(const step of turnSteps.slice(0,4))run("click('beginner-pick_"+right(step)+"');click('beginner-next')");
  const html=run('page.innerHTML');
  assert.match(html,/bg-compass/);assert.match(html,/13 tiles in hand/);
  assert.equal((html.match(/role="img"/g)||[]).length,17);
  assert.match(run("click('beginner-pick_1');page.innerHTML"),/bg-exposed/);
});
test('miniature call questions allow correction and preserve position on a wrong call',()=>{
  const run=portable();run("click('beginner-home');click('beginner-lesson_2')");
  for(const step of turnSteps.slice(0,5))run("click('beginner-pick_"+right(step)+"');click('beginner-next')");
  assert.match(run("click('beginner-pick_0');page.innerHTML"),/West discarded/);
  assert.match(run("click('beginner-pick_2');page.innerHTML"),/North draws/);
});
test('comparison conceals eligibility until answered and the next page warns about dora',()=>{
  const run=portable();run("click('beginner-home');click('beginner-lesson_4')");
  const html=run('page.innerHTML');
  assert.equal((html.match(/class="bg-hand"/g)||[]).length,2);
  assert.doesNotMatch(html,/Cannot win|Legal win/);
  assert.match(run("click('beginner-pick_1');page.innerHTML"),/Cannot win/);
  assert.match(run('page.innerHTML'),/Yakuhai · Legal win/);
  assert.match(run("click('beginner-next');page.innerHTML"),/Dora alone cannot satisfy the yaku requirement/);
});
test('miniature hands reset after reload without recording match history or rewards',()=>{
  const run=portable();
  run("const originalState=JSON.stringify(saved);click('beginner-home');click('beginner-lesson_2')");
  for(const step of turnSteps)run("click('beginner-pick_"+right(step)+"');click('beginner-next')");
  assert.ok(run('JSON.stringify(saved)===originalState'));
  const fresh=portable();assert.doesNotMatch(fresh("click('beginner-home');page.innerHTML"),/steps · Complete/);
});

const [reach,safety]=B.lessons.slice(5).map(l=>l.steps);
const waiting=reach[0].show[0][1];
const readyPlayer={hand:waiting,melds:[]};
const waits=M.parse('36m');
const position=B.practiceTable;
const declare=g=>Match.discard(g,parsed('9p'),true);
test('tenpai diagram is zero shanten with two exact waits',()=>{
  assert.equal(M.distance(M.counts(waiting)),0);
  assert.deepEqual(Match.waits(readyPlayer),waits);
});
test('both ends complete a scoring dragon hand',()=>{
  for(const t of waits){
    const r=S.score({hand:waiting.concat(t)});
    assert.ok(r.valid&&r.yaku.some(y=>y.name==='Yakuhai'));
  }
});
test('wait selection rejects missing, extra and duplicate tiles in any order',()=>{
  for(const group of [[],M.parse('3m'),M.parse('336m'),M.parse('367m')])assert.equal(B.check(reach[1],group).ok,false);
  assert.ok(B.check(reach[1],M.parse('63m')).ok);
});
test('editing a wait selection clears errors and requires explicit submission',()=>{
  const g=B.create();g.open(5,1);g.choose(1);g.checkWaits();assert.equal(g.next(),false);
  g.choose(2);g.choose(2);g.choose(3);assert.equal(g.state.pick,null);
  assert.equal(g.next(),false);g.checkWaits();assert.ok(g.next());assert.deepEqual(g.state.selected,[]);
});
test('portable picker exposes pressed state and submits both ends',()=>{
  const run=portable();
  run("click('beginner-home');click('beginner-lesson_5');click('beginner-pick_0');click('beginner-next');click('beginner-pick_1')");
  assert.match(run('page.innerHTML'),/aria-pressed="true"/);
  assert.match(run("click('beginner-check');page.innerHTML"),/Try another choice/);
  assert.match(run("click('beginner-pick_3');click('beginner-check');page.innerHTML"),/two-sided wait/);
});
test('closed hand qualifies with precisely four draws and 1000 points',()=>{
  const g=position('declare');g.scores[0]=1000;g.wall.length=4;declare(g);assert.equal(g.pending,true);
});
test('insufficient deposit or too few draws prevents declaration',()=>{
  for(const [score,draws] of [[900,4],[1000,3]]){
    const g=position('declare');g.scores[0]=score;g.wall.length=draws;
    assert.throws(()=>declare(g),/Illegal riichi/);
  }
});
test('open dragon Pon retains waits but prevents riichi',()=>{
  const g=position('open'),p=g.players[0];assert.throws(()=>declare(g),/Illegal riichi/);
  assert.deepEqual(p.melds,[M.parse('777z')]);assert.deepEqual(Match.waits({...p,hand:p.hand.slice(0,-1)}),waits);
  assert.match(reach[3].text,/concealed Kan/);
});
test('only the taught declaration choice leaves tenpai',()=>{
  for(const group of B.options(reach[4])){
    const g=position('declare'),attempt=()=>Match.discard(g,group[0],true);
    if(B.check(reach[4],group).ok){attempt();assert.deepEqual(Match.waits(g.players[0]),waits);}
    else assert.throws(attempt,/Illegal riichi/);
  }
});
test('accepted deposit and sideways discard belong to East',()=>{
  const g=position('declare','accepted'),p=g.players[0];
  assert.ok(p.riichi);assert.equal(p.river[p.declared],parsed('9p'));
  assert.equal(g.sticks,1);assert.equal(g.scores[0],24000);
});
test('declaration graphic appears only after a correct discard',()=>{
  const run=portable();run("click('beginner-home');click('beginner-lesson_5')");
  for(const s of reach.slice(0,4))run(clickAnswer(s)+";click('beginner-next')");
  assert.doesNotMatch(run("click('beginner-pick_0');page.innerHTML"),/bg-sideways|bg-stick/);
  assert.match(run("click('beginner-pick_1');page.innerHTML"),/24,000[\s\S]*bg-sideways[\s\S]*data-code="9p"[\s\S]*bg-stick/);
});
test('sideways orientation remains static when reduced motion is requested',()=>{
  const css=fs.readFileSync('beginner.css','utf8');
  assert.match(css,/bg-sideways\{[^}]+rotate\(90deg\)/);
  assert.match(css,/prefers-reduced-motion:no-preference\)\{\s*@keyframes bg-declare/);
});
test('locked example permits only the new 8p discard',()=>{
  const g=position('lockDraw','draw');
  assert.equal(g.players[0].hand.at(-1),parsed('8p'));
  assert.throws(()=>Match.discard(g,parsed('5m')),/Illegal discard/);
  Match.discard(g,parsed(reach[5].target));assert.equal(g.last.tile,parsed('8p'));
});
test('uninterrupted first ron earns Ippatsu and only settlement exposes ura',()=>{
  const g=position('declare','south'),r=Match.win(g,0,false);
  assert.ok(r.yaku.some(y=>y.name===reach[6].answer));assert.deepEqual(r.ura,[]);
  assert.deepEqual(Match.win(g,0,false,true).ura,[g.dead[9]]);
});
test('discarded 3m blocks ron on 6m despite qualifying yaku',()=>{
  const g=position('river','south'),r=Match.win(g,0,false);
  assert.deepEqual(g.players[0].river,safety[0].show[1][1]);assert.equal(g.last.tile,parsed('6m'));
  assert.ok(r.valid&&r.blocked);assert.ok(!Match.reactions(g,0).some(a=>a.type==='Ron'));
});
test('same river allows a 6m self draw',()=>{
  const g=position('river','draw'),r=Match.win(g,0,true);
  assert.equal(g.players[0].hand.at(-1),parsed('6m'));assert.ok(r.valid&&!r.blocked);
});
test('before and after riichi the first passed 3m really allows ron',()=>{
  for(const id of ['pass','declare']){
    const g=position(id,'south');assert.equal(g.last.tile,parsed('3m'));
    assert.ok(Match.reactions(g,0).some(a=>a.type==='Ron'));
  }
});
test('temporary furiten blocks West and clears on next draw',()=>{
  const g=position('pass','west');assert.equal(g.last.tile,parsed('6m'));
  assert.ok(g.players[0].temporary&&Match.win(g,0,false).blocked);
  assert.equal(position('pass','draw').players[0].temporary,false);
});
test('riichi furiten remains locked after drawing but allows tsumo',()=>{
  assert.ok(Match.win(position('declare','west'),0,false).blocked);
  const g=position('declare','draw'),p=g.players[0],r=Match.win(g,0,true);
  assert.ok(p.locked&&!p.temporary&&r.valid&&!r.blocked);
});
test('genbutsu exercise has exactly one confirmed safe choice',()=>{
  const s=safety[4],river=s.show[0][1];
  for(const group of B.options(s))assert.equal(M.risk(group[0],{river},M.counts(river)).value===0,B.check(s,group).ok);
});
test('South’s genbutsu can still deal into West',()=>{
  const rivers=safety[5].show.map(x=>x[1]),visible=M.counts(rivers.flat());
  const risks=rivers.map(river=>M.risk(parsed('3m'),{river,riichi:true},visible).value);
  assert.equal(risks[0],0);assert.ok(risks[1]>0);
});
test('scripted practice draws conserve every physical tile and isolate state',()=>{
  for(const id of ['declare','open','river','pass','lockDraw']){
    const g=position(id,'draw');
    const tiles=g.players.flatMap(p=>p.hand.concat(p.river,p.melds.flat())).concat(g.wall,g.dead);
    assert.deepEqual(tiles.sort(M.compare),M.wall(false).sort(M.compare));
    g.players[0].hand.pop();assert.equal(position(id).players[0].hand.length,id==='open'?11:14);
  }
});

const walk=B.lessons[7].steps;
const guided=B.guidedHand;
function walkTo(run,index=walk.length,again=false){
  if(!again)run("click('beginner-home');click('beginner-lesson_7')");
  for(const [i,s] of walk.slice(0,index).entries()){
    run(clickAnswer(s));
    if(i<walk.length-1)run("click('beginner-next')");
  }
  return run('page.innerHTML');
}
test('first hand starts with the specified 13 tiles and 9p next',()=>{
  const g=guided('start');assert.deepEqual(g.players[0].hand,M.parse('12345m456p789s55z'));
  assert.equal(g.wall.length,70);assert.equal(g.wall.at(-1),parsed('9p'));
});
test('guided draw adds only 9p and cannot win',()=>{
  const g=guided('draw');assert.deepEqual(g.players[0].hand,guided('start').players[0].hand.concat(parsed('9p')));
  assert.ok(!Match.win(g,0,true)?.valid);
});
test('guided meld and pair choices identify actual groups in the deal',()=>{
  for(const [i,kind] of ['sequence','pair'].entries()){
    const group=M.parse(walk[i].target),hand=guided('start').players[0].hand;
    assert.equal(B.groupKind(group),kind);
    for(const t of group){assert.ok(hand.includes(t));hand.splice(hand.indexOf(t),1);}
  }
});
test('only 9p among proposed cuts keeps both waits',()=>{
  for(const option of B.options(walk[2])){
    const g=guided('draw');Match.discard(g,option[0]);
    assert.equal(Match.waits(g.players[0]).length===2,B.check(walk[2],option).ok);
  }
});
test('preview and actual declaration wait on exactly 3m and 6m',()=>{
  for(const stage of ['pending','accepted','west'])assert.deepEqual(Match.waits(guided(stage).players[0]),waits);
  assert.ok(B.check(walk[3],waits).ok);assert.ok(!B.check(walk[3],M.parse('3m')).ok);
});
test('declaring gives the hand a yaku otherwise missing on ron',()=>{
  const g=guided('west');assert.equal(Match.win(g,0,false).valid,true);
  g.players[0].riichi=false;assert.equal(Match.win(g,0,false).valid,false);
});
test('pending declaration waits for responses before charging the stick',()=>{
  const g=guided('pending');assert.ok(g.pending);assert.equal(g.sticks,0);assert.equal(g.scores[0],25000);
  assert.equal(g.last.tile,parsed('9p'));
});
test('accepted guided riichi rotates 9p and conserves table points',()=>{
  const g=guided('accepted'),p=g.players[0];assert.ok(p.riichi&&p.ippatsu);
  assert.equal(p.river[p.declared],parsed('9p'));assert.equal(g.sticks,1);
  assert.equal(g.scores.reduce((a,b)=>a+b)+1000*g.sticks,100000);
});
test('South draws first and offers no legal win in either example',()=>{
  for(const alt of [false,true]){
    const g=guided('south',alt);assert.equal(g.last.from,1);assert.equal(g.wall.length,68);
    assert.deepEqual(Match.reactions(g,0),[]);
  }
});
test('West offers legal ron without temporary or riichi furiten',()=>{
  const g=guided('west');assert.equal(g.last.from,2);assert.equal(g.last.tile,parsed('6m'));
  assert.equal(g.wall.length,67);assert.ok(!Match.win(g,0,false).blocked);
  assert.deepEqual(Match.reactions(g,0).map(a=>a.type),['Ron']);
});
test('alternate example wins on the other end',()=>{
  const g=guided('west',true);assert.equal(g.last.tile,parsed('3m'));
  assert.ok(Match.reactions(g,0).some(a=>a.type==='Ron'));
});
test('guided scoring counts riichi, ippatsu and two bonus tiles',()=>{
  const r=guided('score').result.score;
  assert.deepEqual(r.yaku.map(y=>y.name),['Riichi','Ippatsu']);
  assert.equal(r.bonus,2);assert.equal(r.han,4);assert.equal(r.fu,40);
  assert.equal(r.payment.limit,'Mangan');
});
test('different wait interpretations round to the same 40 fu',()=>{
  for(const alt of [false,true]){
    const r=guided('score',alt).result.score;
    assert.equal(r.parts.reduce((n,x)=>n+x.points,0),alt?34:32);assert.equal(r.fu,40);
  }
});
test('West pays 12000 and East recovers the separate deposit once',()=>{
  const g=guided('score');assert.deepEqual(g.result.awards[0].charges,[0,0,12000,0]);
  assert.equal(g.result.score.payment.total,13000);assert.equal(g.sticks,0);
  assert.deepEqual(g.scores,[37000,25000,13000,25000]);
});
test('every guided checkpoint preserves all physical tiles',()=>{
  for(const alt of [false,true])for(const stage of ['start','draw','pending','accepted','south','west','score']){
    const g=guided(stage,alt),all=g.players.flatMap(p=>p.hand.concat(p.river)).concat(g.dead,g.wall);
    assert.deepEqual(all.sort(M.compare),M.wall(false).sort(M.compare));
  }
});
test('fresh checkpoints resist mutation and expose only the public table',()=>{
  const g=guided('west');g.players[0].hand.pop();const scene=B.publicScene(guided('west'));
  assert.equal(scene.hand.length,13);assert.ok(!('players' in scene||'dead' in scene||'wall' in scene));
  assert.deepEqual(scene.rivers,[M.parse('9p'),M.parse('2s'),M.parse('6m'),[]]);
});
test('wrong discard and hints do not advance or declare',()=>{
  const run=portable();walkTo(run,2);
  const html=run("click('beginner-hint');click('beginner-pick_0');click('beginner-next');page.innerHTML");
  assert.match(html,/Breaking the pair/);assert.match(html,/Try another choice/);assert.doesNotMatch(html,/bg-marked/);
});
test('guided declaration preview can be revisited without committing',()=>{
  const run=portable();assert.match(walkTo(run,3),/Preview · 13 tiles/);
  assert.match(run("click('beginner-back');page.innerHTML"),/Plan your discard/);
  assert.doesNotMatch(run('page.innerHTML'),/bg-marked/);
});
test('score and handoffs remain hidden until their respective answers',()=>{
  const run=portable();const html=walkTo(run,6);
  assert.match(html,/bg-marked/);assert.doesNotMatch(html,/bg-tally|beginner-real/);
  run("click('beginner-pick_2')");assert.doesNotMatch(run('page.innerHTML'),/bg-tally/);
  run(clickAnswer(walk[6]));assert.match(run('page.innerHTML'),/32 → 40 fu/);
  assert.doesNotMatch(run('page.innerHTML'),/beginner-real/);
});
test('repeat handoff uses different draws and no saved credit',()=>{
  const run=portable();run("const initialGuide=JSON.stringify(saved)");walkTo(run);
  assert.match(run("click('beginner-again');page.innerHTML"),/Sit down as East/);
  const html=walkTo(run,walk.length,true);assert.match(html,/Ron · 3m/);assert.match(html,/34 → 40 fu/);
  assert.ok(run("initialGuide===JSON.stringify(saved)"));
});
test('real hand handoff starts one new single round only when empty',()=>{
  const run=portable();run('saved.step=true');walkTo(run);run("click('beginner-real')");
  assert.ok(run("view==='play'&&saved.match.length===1"));
  assert.ok(run("const started=saved.match;click('beginner-real');saved.match===started"));
});
test('real hand handoff preserves an existing match and its exact wall',()=>{
  const run=portable();run('saved.step=true;const existing=saved.match=Match.create(8,()=>.42),wallBefore=JSON.stringify(existing.wall)');
  assert.match(walkTo(run),/existing match/);run("click('beginner-real')");
  assert.ok(run("view==='play'&&existing===saved.match&&wallBefore===JSON.stringify(saved.match.wall)"));
});
test('learning path handoff opens course without granting completion',()=>{
  const run=portable();walkTo(run);run('const priorCourse=JSON.stringify(saved.course)');
  assert.match(run("click('course-home');page.innerHTML"),/Learning path/);
  assert.ok(run("priorCourse===JSON.stringify(saved.course)"));
});
test('drill handoff opens skill choices and leaves paused decks intact',()=>{
  const run=portable();run("start('daily');start('rules');go('home');const decks=JSON.stringify([saved.paused,saved.daily])");
  walkTo(run);assert.match(run("click('beginner-drills');page.innerHTML"),/Skill drills/);
  assert.ok(run('decks===JSON.stringify([saved.paused,saved.daily])'));
});

function openWaits(run){
  run("click('beginner-home');click('beginner-lesson_5');click('beginner-pick_0');click('beginner-next');click('beginner-pick_1')");
}
test('banner button exposes the state of the controlled intro',()=>{
  const run=portable();
  for(const expanded of [true,false,true]){
    assert.match(run('page.innerHTML'),new RegExp('aria-expanded="'+expanded+'" aria-controls="bg-intro"'));
    assert.equal(run('page.innerHTML').includes('id="bg-intro" hidden'),!expanded);
    run("click('beginner-toggle')");
  }
});
test('all eight lessons have a native start button and focusable heading',()=>{
  const run=portable();const menu=run("click('beginner-home');page.innerHTML");
  assert.equal((menu.match(/<button [^>]*data-action="beginner-lesson_/g)||[]).length,8);
  for(let i=0;i<8;i++)assert.match(run("click('beginner-lesson_"+i+"');page.innerHTML"),/<h1 tabindex="-1">/);
});
test('lesson progress is named and updates only after a correct answer',()=>{
  const run=portable();run("click('beginner-home');click('beginner-lesson_5');click('beginner-pick_1')");
  assert.match(run('page.innerHTML'),/value="0" aria-label="Lesson progress"/);
  assert.match(run("click('beginner-pick_0');page.innerHTML"),/value="1" aria-label="Lesson progress"/);
});
test('every lesson labels its choice group and suppresses glossary activation in answers',()=>{
  const run=portable();
  for(let i=0;i<8;i++){
    run("click('beginner-lesson_"+i+"')");
    if(!i)run("click('beginner-begin')");
    const html=run("page.innerHTML");
    assert.match(html,/id="bg-question"/);
    assert.match(html,/data-no-hints role="group" aria-labelledby="bg-question"/);
  }
});
test('hint expansion is exposed and resets on navigation',()=>{
  const run=portable();openWaits(run);
  assert.match(run("click('beginner-hint');page.innerHTML"),/beginner-hint" aria-expanded="true"/);
  assert.match(run("click('beginner-back');page.innerHTML"),/beginner-hint" aria-expanded="false"/);
  assert.doesNotMatch(run('page.innerHTML'),/id="bg-hint"/);
});
test('check waits and navigation never intercept a first tap for definitions',()=>{
  const run=portable();openWaits(run);const html=run('page.innerHTML');
  assert.match(html,/class="bg-check" data-no-hints><button [^>]*beginner-check/);
  assert.match(html,/class="bg-controls" data-no-hints/);
  assert.doesNotMatch(html,/<div class="bg-guide" data-no-hints/);
});
test('incorrect and corrected responses expose focusable status feedback',()=>{
  const run=portable();openWaits(run);
  assert.match(run("click('beginner-check');page.innerHTML"),/role="status" tabindex="-1"><b>Try another choice/);
  assert.match(run("click('beginner-pick_3');click('beginner-check');page.innerHTML"),/role="status" tabindex="-1"><b>Correct/);
});
test('completed selections stay pressed and disabled through hint dismissal',()=>{
  const run=portable();openWaits(run);
  const html=run("click('beginner-hint');click('beginner-pick_3');click('beginner-check');page.innerHTML");
  assert.equal((html.match(/aria-pressed="true"[^>]+disabled/g)||[]).length,2);
  assert.doesNotMatch(html,/id="bg-hint"/);
});
test('guide focus indicators and touch targets are scoped to guide controls',()=>{
  const css=fs.readFileSync('beginner.css','utf8');
  assert.match(css,/\.bg-guide :focus-visible,\.bg-banner :focus-visible\{outline:3px solid/);
  assert.match(css,/\.bg-banner button\{min-height:44px/);
  assert.match(css,/scroll-margin-block:[^}]*safe-area-inset-bottom/);
});
test('small-screen handoffs stack and reduced motion disables guide transitions',()=>{
  const css=fs.readFileSync('beginner.css','utf8');
  assert.match(css,/max-width:600px\)\{\s*\.bg-guide \.bg-handoff\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/prefers-reduced-motion:reduce\)\{\s*\.bg-guide \*,\.bg-banner \*\{animation:none;transition:none/);
});
test('Shift R opens and closes reference without losing an unfinished wait pick',()=>{
  const run=portable();openWaits(run);run("const prev=page.innerHTML;shiftR()");
  assert.ok(run('lookupPanel.open'));assert.ok(run('shiftR();!lookupPanel.open&&page.innerHTML===prev'));
  assert.match(run("click('beginner-pick_3');click('beginner-check');page.innerHTML"),/Correct/);
});
test('glossary navigation keeps the guided Ron prompt unanswered',()=>{
  const run=portable();const html=walkTo(run,6);
  run("shiftR();click('ref-Glossary')");
  assert.match(run("$('resource').innerHTML"),/Search glossary/);
  assert.equal(run("shiftR();page.innerHTML"),html);
});
test('keyboard shortcut leaves text entry alone',()=>{
  const run=portable();openWaits(run);
  assert.equal(run('shiftR(true);lookupPanel.open'),false);
});
test('guide completion and banner collapse reset on profile switch',()=>{
  const disk=new Map(),run=portable(disk);run("click('beginner-toggle')");walkTo(run);
  run("$('player-name').value='Guest';click('player-add')");
  const guest=portable(disk);
  assert.equal(guest('Profiles.name()'),'Guest');
  assert.match(guest('page.innerHTML'),/aria-expanded="true" aria-controls="bg-intro"/);
  assert.doesNotMatch(guest("click('beginner-home');page.innerHTML"),/steps · Complete/);
});
test('switching back after practice restores the original match and no guest match',()=>{
  const disk=new Map(),run=portable(disk);
  const match=run("saved.match=Match.create(4,()=>.42);JSON.stringify(saved.match)");
  openWaits(run);run("$('player-name').value='Second';click('player-add')");
  const second=portable(disk);assert.ok(second('!saved.match'));walkTo(second);
  second("click('player-switch0')");
  const first=portable(disk);assert.equal(first('JSON.stringify(saved.match)'),match);
  assert.doesNotMatch(first("click('beginner-home');page.innerHTML"),/steps · Complete/);
});
test('guided review and reference keep a pending reaction byte-identical',()=>{
  const run=portable();run("saved.match=Beginner.guidedHand('west');persist();const frozen=JSON.stringify(saved),slot=localStorage.getItem(saveKey)");
  walkTo(run);run("shiftR();shiftR();click('beginner-again');click('beginner-hint')");
  assert.ok(run("saved.match.phase==='react'&&JSON.stringify(saved)===frozen&&localStorage.getItem(saveKey)===slot"));
});

const guideKey='riichi-lab-guide-v1-riichi-lab-v2';
test('Continue restores the exact step without hints or answer selections',()=>{
  const disk=new Map(),run=portable(disk);openWaits(run);run("click('beginner-hint')");
  const reload=portable(disk);
  assert.match(reload('page.innerHTML'),/Continue · Lesson 6 · Step 2/);
  const html=reload("click('beginner-continue');page.innerHTML");
  assert.match(html,/Find both ends/);assert.doesNotMatch(html,/aria-pressed="true"|id="bg-hint"/);
});
test('guide progress contains only a cursor, variant and checkmarks',()=>{
  const disk=new Map(),run=portable(disk);
  run('persist();const originalSave=localStorage.getItem(saveKey)');
  walkTo(run);
  assert.deepEqual(JSON.parse(disk.get(guideKey)),{version:2,lesson:7,step:7,alternate:false,completed:[7]});
  assert.ok(run('localStorage.getItem(saveKey)===originalSave'));
});
test('finished lessons retain checkmarks even during another lesson',()=>{
  const disk=new Map(),run=portable(disk);walkTo(run);openWaits(run);
  const html=portable(disk)("click('beginner-home');page.innerHTML");
  assert.match(html,/Lesson 8 · 8 steps · Complete/);assert.match(html,/Continue · Lesson 6 · Step 2/);
});
test('Continue reconstructs the alternate hand before the winning claim',()=>{
  const disk=new Map(),run=portable(disk);walkTo(run);run("click('beginner-again')");walkTo(run,6,true);
  const restored=portable(disk);
  assert.match(restored("click('beginner-continue');page.innerHTML"),/West discarded 3 Characters/);
});
test('previous step replaces the saved location',()=>{
  const disk=new Map(),run=portable(disk);openWaits(run);run("click('beginner-back')");
  assert.match(portable(disk)("click('beginner-continue');page.innerHTML"),/One tile from winning/);
});
test('reset removes just this player’s guide and leaves live progress untouched',()=>{
  const disk=new Map(),run=portable(disk);
  run("saved.match=Match.create(4,()=>.42);persist();const old=JSON.stringify(saved)");
  walkTo(run);disk.set(guideKey+'-player-1','untouched');
  const html=run("click('beginner-home');click('beginner-reset');page.innerHTML");
  assert.doesNotMatch(html,/steps · Complete|beginner-continue/);
  assert.ok(!disk.has(guideKey));assert.equal(disk.get(guideKey+'-player-1'),'untouched');
  assert.ok(run("old===JSON.stringify(saved)"));
});
test('guide cursors stay independent across actual profile switches',()=>{
  const disk=new Map(),a=portable(disk);openWaits(a);
  a("$('player-name').value='Guest';click('player-add')");
  const b=portable(disk);assert.doesNotMatch(b('page.innerHTML'),/beginner-continue/);
  walkTo(b);b("click('player-switch0')");
  const html=portable(disk)("click('beginner-home');page.innerHTML");
  assert.match(html,/Continue · Lesson 6 · Step 2/);assert.doesNotMatch(html,/steps · Complete/);
});
test('corrupt and out-of-range guide records cannot break training',()=>{
  for(const raw of ['{','null','{"lesson":10,"step":0,"completed":[]}','{"lesson":1,"step":999,"completed":[]}']){
    const run=portable(new Map([[guideKey,raw]]));
    assert.doesNotMatch(run('page.innerHTML'),/beginner-continue/);
    assert.match(run("click('beginner-home');page.innerHTML"),/Start lesson 1/);
  }
});
test('blocked guide storage retains in-memory navigation',()=>{
  const disk=new Map(),run=portable(disk);
  disk.set=()=>{throw Error('full')};openWaits(run);
  assert.match(run("click('beginner-home');page.innerHTML"),/storage is unavailable/);
  assert.match(run("click('beginner-continue');page.innerHTML"),/Find both ends/);
});
test('Lesson 8 overrides the bot level for one hand without changing preferences',()=>{
  const run=portable();run('saved.botLevel=3;saved.step=true;Math.random=()=>.12');walkTo(run);
  run("click('beginner-real')");
  assert.ok(run("saved.match.length===1&&saved.match.difficulty===0&&saved.botLevel===3"));
});
test('first hand coach explains draws without technical counts',()=>{
  const run=portable();run('saved.step=true;Math.random=()=>.12');walkTo(run);
  const html=run("click('beginner-real');page.innerHTML").split('class="panel match-coach"')[1];
  assert.match(html,/Try discarding/);assert.match(html,/Look for/);
  assert.doesNotMatch(html,/shanten|improving (copies|tiles)|ukeire/i);
});
test('normal lobby keeps selected bot level and full coach',()=>{
  const run=portable();run('saved.step=true;saved.botLevel=2;Math.random=()=>.12');
  const html=run("go('play');click('play-start1');page.innerHTML");
  assert.equal(run('saved.match.difficulty'),2);assert.match(html,/Table coach/);
});
test('beginner handoff keeps a saved advanced table intact',()=>{
  const run=portable();run('saved.step=true;const tableBefore=saved.match=Match.create(4,()=>.42,true,2)');
  walkTo(run);run("click('beginner-real')");
  assert.ok(run('saved.match===tableBefore&&saved.match.difficulty===2'));
});
test('fixed mobile nav suppression only applies to visible lessons',()=>{
  const css=fs.readFileSync('beginner.css','utf8');
  assert.ok(css.includes('body:has(#page:not([hidden]) .bg-guide .chapter) #nav{display:none}'));
  const run=portable();assert.doesNotMatch(run("click('beginner-home');page.innerHTML"),/panel block chapter/);
  assert.match(run("click('beginner-lesson_2');page.innerHTML"),/panel block chapter/);
});

function oldGuide(lesson,step,completed=[],alternate=false){
  const disk=new Map([[guideKey,JSON.stringify({lesson,step,completed,alternate})]]);
  return {disk,run:portable(disk)};
}
test('goal intro shows four groups and a pair without advancing progress',()=>{
  const disk=new Map(),run=portable(disk);
  const html=run("click('beginner-home');click('beginner-lesson_0');page.innerHTML");
  assert.match(html,/What’s the goal/);assert.match(html,/4 groups \+ 1 pair/);
  assert.equal((html.match(/role="img"/g)||[]).length,14);
  assert.equal(disk.has(guideKey),false);
  assert.doesNotMatch(html,/beginner-pick_/);
});
test('intro opens the first question with desktop and phone label instructions',()=>{
  const run=portable();const html=run("click('beginner-lesson_0');click('beginner-begin');page.innerHTML");
  assert.match(html,/Lesson 1 · Step 1/);assert.match(html,/Tile labels.*#/);
  assert.ok(run("const prevLabels=!!saved.labels;click('labels');!!saved.labels!==prevLabels"));
  assert.equal(run('page.innerHTML'),html);
});
test('returning to the goal screen leaves an existing bookmark intact',()=>{
  const disk=new Map(),run=portable(disk);openWaits(run);
  const before=disk.get(guideKey);run("click('beginner-home');click('beginner-lesson_0');click('beginner-home')");
  assert.equal(disk.get(guideKey),before);
  assert.match(run("click('beginner-continue');page.innerHTML"),/Find both ends/);
});
test('Turns and Calls retain all ten checkpoints in order',()=>{
  assert.deepEqual(B.lessons.slice(2,4).map(l=>[l.title,l.steps.length]),[['Turns',4],['Calls',6]]);
  assert.deepEqual(turnSteps.map(s=>s.scene),['start','check','discard','response','chi','pass','pon','kan','dragons','tsumo']);
});
test('Turns completion opens Calls at zero of six with a separate checkmark',()=>{
  const run=portable();run("click('beginner-lesson_2')");
  for(const s of B.lessons[2].steps)run(clickAnswer(s)+";click('beginner-next')");
  assert.match(run("page.innerHTML"),/Lesson 4 · Step 1 of 6[\s\S]*max="6" value="0"/);
  const menu=run("click('beginner-home');page.innerHTML");
  assert.match(menu,/Lesson 3 · 4 steps · Complete/);assert.doesNotMatch(menu,/Lesson 4 · 6 steps · Complete/);
});
test('legacy final turn stays in Turns before the split boundary',()=>{
  const {run}=oldGuide(2,3,[0,1]);
  assert.match(run("click('beginner-continue');page.innerHTML"),/Lesson 3 · Step 4 of 4[\s\S]*Wait for responses/);
});
test('legacy first call resumes in Calls and credits the preceding turns',()=>{
  const {run}=oldGuide(2,4);
  assert.match(run("click('beginner-home');page.innerHTML"),/Lesson 3 · 4 steps · Complete/);
  assert.match(run("click('beginner-continue');page.innerHTML"),/Lesson 4 · Step 1 of 6[\s\S]*Chii from the left/);
});
test('legacy last call resumes at the sixth Calls step',()=>{
  const {run}=oldGuide(2,9);
  assert.match(run("click('beginner-continue');page.innerHTML"),/Lesson 4 · Step 6 of 6[\s\S]*Win on your own draw/);
});
test('legacy completion expands to both lessons and later bookmarks shift exactly once',()=>{
  const {run,disk}=oldGuide(3,0,[0,1,2,2,4]);
  const menu=run("click('beginner-home');page.innerHTML");
  for(const i of [1,2,3,4,6])assert.match(menu,new RegExp('Lesson '+i+' · [0-9]+ steps · Complete'));
  run("click('beginner-continue');"+clickAnswer(yakuSteps[0])+";click('beginner-next')");
  assert.equal(JSON.parse(disk.get(guideKey)).version,2);
  assert.match(portable(disk)("click('beginner-continue');page.innerHTML"),/Lesson 5 · Step 2/);
});
test('legacy alternate hand preserves its winning tile in lesson eight',()=>{
  const {run}=oldGuide(6,6,[6],true);
  assert.match(run("click('beginner-continue');page.innerHTML"),/Lesson 8 · Step 7 of 8[\s\S]*West discarded 3 Characters/);
});
test('invalid legacy boundaries and unknown versions cannot select new lessons',()=>{
  for(const data of [{lesson:2,step:10},{lesson:7,step:0},{version:3,lesson:0,step:0}]){
    const run=portable(new Map([[guideKey,JSON.stringify({...data,completed:[]})]]));
    assert.doesNotMatch(run('page.innerHTML'),/beginner-continue/);
  }
});
test('celebration puts scoring details in a closed disclosure and keeps exits outside',()=>{
  const html=walkTo(portable());
  const [before,rest]=html.split('<details class="bg-score">');
  assert.match(before,/You won your first guided hand!/);assert.match(before,/12,000 points/);
  const [inside,after]=rest.split('</details>');
  assert.match(inside,/How was this scored/);assert.match(inside,/4 han · 40 fu/);assert.match(inside,/ura-dora/);
  assert.doesNotMatch(before+after,/\bhan\b|\bfu\b|ura-dora/i);
  assert.match(after,/beginner-real/);
});
