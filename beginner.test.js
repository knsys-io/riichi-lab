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
  assert.equal(B.lessons.length,6);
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
test('completion is scoped to this guide instance and stops after lesson six',()=>{
  const g=B.create();
  for(const step of steps){assert.equal(g.current(),step);
    if(step.multi){g.choose(1);g.choose(3);g.checkWaits();}
    else g.choose(right(step));
    g.next();}
  assert.deepEqual([...g.state.completed],[0,1,2,3,4,5]);assert.equal(g.next(),false);
  assert.equal(B.create().state.completed.size,0);
});

// Execute the assembled offline app with a small DOM and storage stand-in.
function portable(){
  const nodes=new Map(),listeners=[],storage=new Map();
  function element(id){
    if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}},dataset:{},focus(){},addEventListener(){},setAttribute(){},
      showModal(){this.open=true},close(){this.open=false}});
    return nodes.get(id);
  }
  const ctx=vm.createContext({window:{scrollTo(){}},performance,structuredClone,clearTimeout,setTimeout:()=>0,
    document:{documentElement:element('root'),body:element('body'),getElementById:element,
      querySelector:()=>null,addEventListener(k,f){if(k==='click')listeners.push(f);}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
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
  const run=portable();run("click('beginner-home');click('beginner-lesson_0')");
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
  run("saved.match=Match.create(4,()=>.42);start('daily');start('rules');go('home');persist();const prior=JSON.stringify(saved),disk=localStorage.getItem(saveKey);click('beginner-home');click('beginner-lesson_0')");
  for(const s of steps){
    run(clickAnswer(s));
    if(s!==steps.at(-1))run("click('beginner-next')");
  }
  assert.match(run('page.innerHTML'),/Continue to Learning Path/);
  assert.ok(run('prior===JSON.stringify(saved)&&disk===localStorage.getItem(saveKey)'));
});
test('theme, labels and quick reference retain the current lesson',()=>{
  const run=portable();
  run("click('beginner-home');click('beginner-lesson_1');click('beginner-hint');const lessonHTML=page.innerHTML;click('theme');click('labels');quickReference();quickReference()");
  assert.ok(run('saved.dark&&saved.labels&&page.innerHTML===lessonHTML'));
});

const Match=require('./match');
const turnSteps=B.lessons[2].steps;
const yakuSteps=B.lessons[3].steps;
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
  const run=portable();run("click('beginner-home');click('beginner-lesson_3')");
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

const [reach,safety]=B.lessons.slice(4).map(l=>l.steps);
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
  const g=B.create();g.open(4,1);g.choose(1);g.checkWaits();assert.equal(g.next(),false);
  g.choose(2);g.choose(2);g.choose(3);assert.equal(g.state.pick,null);
  assert.equal(g.next(),false);g.checkWaits();assert.ok(g.next());assert.deepEqual(g.state.selected,[]);
});
test('portable picker exposes pressed state and submits both ends',()=>{
  const run=portable();
  run("click('beginner-home');click('beginner-lesson_4');click('beginner-pick_0');click('beginner-next');click('beginner-pick_1')");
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
  const run=portable();run("click('beginner-home');click('beginner-lesson_4')");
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
