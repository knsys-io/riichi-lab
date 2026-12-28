const test=require('node:test'), assert=require('node:assert/strict');
const G=require('./match'),M=require('./engine'),S=require('./score');
const parse=M.parse;
test('solo review distinguishes efficiency losses, defense and missed ron across hands',()=>{
  const g=G.create(4,random(22));
  const a={tile:0,shanten:1,ukeire:3,bonus:0,danger:80,risks:[{value:90}]};
  const b={tile:1,shanten:1,ukeire:12,bonus:0,danger:0,risks:[{value:0,reason:'Genbutsu'}]};
  const play=()=>G.reviewMove(g,true,{type:'Discard',tile:0},[a,b]);
  play();
  g.players[1].riichi=true;
  play();
  a.danger=0;b.danger=10;a.risks[0].value=0;
  play();
  g.phase='react';g.last={from:1,tile:4};
  G.reviewMove(g,true,{type:'Pass'},[],[{type:'Ron'}]);
  G.finish(g);G.next(g,random(15));
  assert.deepEqual(g.history[0].notes.map(n=>n.level),['Blunder','Risky push','Trade-off','Blunder']);
  assert.equal(g.notes.length,0);
});
function random(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
test('personalities follow players after seat shuffling and survive reloads',()=>{
  const prefs=[1,3,4],g=G.create(1,random(44),true,2,prefs);
  prefs[0]=0;
  const restored=JSON.parse(JSON.stringify(g));
  for(let i=1;i<=3;i++)assert.equal(G.styleOf(restored,i),[0,1,3,4][g.lineup[i]]);
  assert.equal(G.styleOf({},1),0);
});
test('styles distinguish risk, speed and bonus tiles on the same legal choices',()=>{
  const rows=[[10,15,45,0],[9,18,95,0],[6,10,0,0],[7,21,30,1]].map(([rating,ukeire,danger,bonus])=>({plan:{rating,cost:danger*.3},ukeire,danger,bonus,shanten:1}));
  assert.deepEqual(G.styles.map((_,i)=>rows.indexOf(G.styleRank(rows,i,true)[0])),[0,1,2,3,0]);
  assert.equal(G.styleRank([rows[3],rows[2]],4,false)[0].bonus,0);
});
for(const [style,name] of G.styles.entries())test(name+' plays a legal hand',()=>{
  const rand=random(371),g=G.create(1,rand,true,3,[style,style,style]);
  for(let turn=0;turn<300&&g.phase!=='result';turn++){
    if(g.phase==='turn')G.bot(g,rand);
    else G.resolve(g,null,true);
    conserved(g);
  }
  assert.equal(g.phase,'result');
});
test('single rounds support all 24 seat assignments and never repeat',()=>{
  const seen=new Set();
  for(let d=0;d<4;d++)for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    const picks=[d/4,j/3,k/2],rand=random(47);
    const g=G.create(1,()=>picks.shift()??rand());
    seen.add([d,...G.roster(g)].join());
    assert.equal(g.turn,d);
    assert.equal(G.order(g)[0],d);
    assert.equal(g.players[d].hand.length,14);
    assert.equal(G.publicState(g,d).seat,27);
    assert.equal(G.title(g),'East 1');
    if(k)g.players[d].hand=S.example('pinfu').hand;
    else g.players[d].hand=parse('123456789m123p1s');
    G.finish(g,k?d:null,!!k);
    assert.equal(g.result.end,true);
    assert.equal(g.result.repeat,false);
    G.next(g);
    assert.equal(g.phase,'result');
  }
  assert.equal(seen.size,24);
});
function conserved(g){
  const tiles=g.wall.concat(g.dead,...g.players.map(p=>p.hand.concat(p.melds.flat(),p.river.filter((_,i)=>!p.taken.includes(i)))));
  assert.deepEqual(M.counts(tiles),Array(34).fill(4));
  assert.deepEqual(tiles.filter(M.red).sort(),g.aka?M.reds:[]);
  assert.equal(g.scores.reduce((s,n)=>s+n)+1000*g.sticks,100000);
  assert.equal(g.dead.length,14);
}
for(const [level,name] of G.levels.entries())test(name+' bots finish a hand and conserve tiles and points',()=>{
  const rand=random(83),g=G.create(4,rand,true,level);
  for(let step=0;step<300&&g.phase!=='result';step++){
    if(g.phase==='turn')G.bot(g,rand);
    else G.resolve(g,null,true);
    conserved(g);
  }
  assert.equal(g.phase,'result');
});
for(const length of [4,8])test('complete '+length+'-hand rotation with repeats and point conservation',()=>{
  // Seed 14 starts with a dealer win under the current East-game policy.
  const rand=random(length===4?14:22);
  const data={};
  const replay=require('node:vm').runInNewContext(require('node:fs').readFileSync('replay.js','utf8')+'\nReplay',
    {Match:G,Settlement:require("./settlement"),Report:require("./report"),saved:data,day:()=> '2026-12-25',number:String});
  let g=G.create(length,rand);
  for(let step=0;step<5000;step++){
    conserved(g);
    replay.capture(g);
    const tape=g.recording||data.films[0].hands.at(-1);
    if(g.phase==='result')assert.ok(require('./settlement').valid(tape.settlement));
    const restored=replay.restore(tape,tape.frames.length-1);
    assert.equal(JSON.stringify(G.publicState(restored,0)),JSON.stringify(G.publicState(g,0)));
    for(let i=0;i<4;i++)assert.deepEqual([...restored.players[i].hand],g.players[i].hand);
    if(step%31===0)g=JSON.parse(JSON.stringify(g));
    if(g.phase==='result'){
      if(g.result.end)break;
      G.next(g,rand);
    }else if(g.phase==='turn')G.bot(g);
    else G.resolve(g,null,true);
  }
  assert.equal(g.result.end,true);
  assert.equal(new Set(g.history.map(h=>h.round)).size,length);
  assert.ok(g.history.length>length);
  assert.equal(g.sticks,0);
  assert.equal(data.results.length,g.history.length);
  assert.equal(data.films[0].place,G.order(g).indexOf(0)+1);
  assert.equal(data.films[0].hands.length,g.history.length);
});
function discardTurn(hand){
  const g=G.create(4,random(22),true);
  g.players[0].hand=parse(hand);
  g.dead[4]=parse('7z')[0];
  return g;
}

test('closed tenpai permits riichi and a legal concealed kan before declaration',()=>{
  const g=discardTurn('111m234p678s34m22z1m');
  const tile=parse('1m')[0];
  assert.deepEqual(G.kanOptions(g),[tile]);
  assert.equal(G.analyze(g,0).find(row=>row.tile===tile).declare,true);
  G.discard(g,tile,true);
  assert.equal(g.pending,true);
});

test('riichi allows tsumo alongside the drawn discard and forbids redeclaration',()=>{
  const g=discardTurn('123m456p789s34m11z5m');
  g.players[0].riichi=true;
  assert.ok(G.win(g,0,true)?.valid);
  const drawn=g.players[0].hand.at(-1);
  assert.deepEqual(G.analyze(g,0).map(row=>[row.tile,row.declare]),[[drawn,false]]);
  assert.throws(()=>G.discard(g,drawn,true),/Illegal riichi/);
});

for(const suit of 'mps'){
  test('riichi preserves physical five identity in '+suit,()=>{
    for(const [held,draw] of [['5','0'],['0','5']]){
      const g=discardTurn('123m789p123s11z4'+held+suit+draw+suit);
      const p=g.players[0],drawn=p.hand.at(-1),other=p.hand.at(-2);
      const rows=G.analyze(g,0);
      assert.ok(rows.some(row=>row.tile===drawn));
      assert.ok(rows.some(row=>row.tile===other));
      p.riichi=true;
      assert.deepEqual(G.analyze(g,0).map(row=>row.tile),[drawn]);
      assert.throws(()=>G.discard(g,other),/Illegal discard/);
      G.discard(g,drawn);
      assert.equal(p.river.at(-1),drawn);
      assert.ok(p.hand.includes(other));
    }
  });
}

test('chi excludes both fives and the swap tile from advice, analysis and bot turns',()=>{
  const g=scenario();
  g.aka=true;
  g.players[0].hand=parse('23450m123p456s11z');
  const chi=G.reactions(g,0).find(a=>a.type==='Chi'&&a.tiles.join()===parse('34m').join());
  const advice=G.callAdvice(g,0,chi);
  G.resolve(g,chi);
  assert.equal(g.called,true);
  const rows=G.analyze(g,0);
  const expected=new Set(parse('123p456s11z'));
  assert.deepEqual(new Set(rows.map(row=>row.tile)),expected);
  assert.ok(rows.every(row=>!row.declare));
  assert.ok(rows.some(row=>advice.text.startsWith('After calling, discard '+M.code(row.tile)+' ')));
  for(const tile of parse('250m'))assert.throws(()=>G.discard(g,tile),/Illegal discard/);
  for(const level of [0,1]){
    const bot=structuredClone(g);
    bot.difficulty=level;
    G.bot(bot,random(12));
    assert.ok(expected.has(bot.last.tile));
  }
});

test('added kan allows only chankan and furiten blocks ron without filtering later discards',()=>{
  const g=discardTurn('34m123p456s789s11z');
  g.turn=3;
  const declarer=g.players[3];
  declarer.melds=[parse('555m')];
  declarer.hand=parse('123p456s789s1z0m');
  G.kan(g,parse('0m')[0]);
  assert.equal(g.rob,true);
  assert.deepEqual(G.reactions(g,0).map(a=>a.type),['Ron']);
  const p=g.players[0];
  for(const condition of [{temporary:true},{locked:true},{river:parse('2m')}]){
    Object.assign(p,{temporary:false,locked:false,river:[]},condition);
    assert.deepEqual(G.reactions(g,0),[]);
  }
  const turn=discardTurn('34m123p456s789s11z9m');
  turn.players[0].river=parse('2m');
  const rows=G.analyze(turn,0);
  assert.ok(rows.find(row=>row.tile===parse('9m')[0]).furiten);
  assert.deepEqual(new Set(rows.map(row=>row.tile)),new Set(turn.players[0].hand));
});

test('tobi ron on a riichi discard skips the pending deposit',()=>{
  const g=G.create(4,()=>.45,false);
  g.rules={tobi:true};g.scores=[1000,33000,33000,33000];
  g.players[1].hand=parse('234567m345p45s22p');
  g.players[0].hand=parse('123456789m11z23s3s');
  G.discard(g,20,true);
  G.resolve(g,null,true,(_,i,a)=>i===1?a.find(o=>o.type==='Ron'):null);
  assert.equal(g.scores[0],1000-g.result.score.payment.total);
  assert.equal(g.sticks,0);
  assert.deepEqual(g.result.bankrupt,[0]);
});
test('tobi abort at zero preserves accepted deposits',()=>{
  const g=G.create();
  g.rules={tobi:true,aborts:true};g.scores=[0,32000,32000,32000];g.sticks=4;
  G.abort(g,'Four riichi');
  assert.equal(g.sticks,4);
  assert.deepEqual(g.result.bankrupt,[]);
  assert.ok(g.result.repeat&&!g.result.end);
});
test('tobi never caps a double yakuman loss',()=>{
  const g=openingTurn();
  g.rules.tobi=true;g.players[0].hand=parse('119m19p19s1234567z');
  G.finish(g,0,true);
  assert.deepEqual(g.scores,[121000,-7000,-7000,-7000]);
  assert.deepEqual(g.result.bankrupt,[1,2,3]);
});
test('tobi randomized dealer keeps absolute player indices',()=>{
  const g=openingTurn(2,G.create(1,()=>.6,false));
  g.rules.tobi=true;g.scores=[40000,1000,19000,40000];
  G.finish(g,2,true);
  assert.deepEqual(g.result.bankrupt,[1]);
  assert.equal(g.result.end,true);
});

function openingTurn(i=0,g=G.create(4,()=>.47,false)){
  g.rules={firstTurn:true};
  for(let seat=G.dealer(g);seat!==i;seat=(seat+1)%4){
    g.players[seat].river.push(30);
    if(seat===G.dealer(g))g.players[seat].hand.pop();
    g.wall.pop();
  }
  g.turn=i;
  g.players[i].hand=parse('234456m678p22567s');
  return g;
}
function openingAward(g,i=g.turn){
  return G.win(g,i,true).yaku.find(y=>['tenhou','chiihou'].includes(y.id))?.id;
}
test('first-turn dealer wins Tenhou from the initial deal',()=>{
  assert.equal(openingAward(openingTurn()),'tenhou');
});
test('first-turn single-hand randomized dealer wins Tenhou',()=>{
  const g=openingTurn(2,G.create(1,()=>.6,false));
  assert.equal(G.dealer(g),2);
  assert.equal(openingAward(g),'tenhou');
});
for(const i of [1,2,3])test('first-turn Chiihou for seat '+i,()=>{
  const g=openingTurn(i);
  g.players[i].temporary=true;
  assert.equal(openingAward(g),'chiihou');
});
for(const i of [0,1])test('first-turn excludes second draw at seat '+i,()=>{
  const g=openingTurn(i);
  g.players.forEach(p=>p.river.push(31));
  assert.equal(openingAward(g),undefined);
});
for(const [kind,tiles] of [['chi','123p'],['pon','111p'],['open kan','1111p'],['concealed kan','1111p']]){
  test('first-turn interrupted by '+kind,()=>{
    const g=openingTurn(2);
    assert.equal(openingAward(g),'chiihou');
    g.players[1].melds=[parse(tiles)];
    if(kind==='concealed kan')g.players[1].concealedKans=[0];
    assert.equal(openingAward(g),undefined);
  });
}
test('first-turn excludes replacement and post-call turns',()=>{
  const g=openingTurn();
  g.replacement=true;
  assert.equal(openingAward(g),undefined);
  g.replacement=false;g.called=true;
  assert.equal(G.win(g,0,true),null);
});
test('first-turn ron remains ordinary even before the first draw',()=>{
  const g=openingTurn(1);
  g.phase='react';g.turn=0;g.last={from:0,tile:g.players[1].hand.pop()};
  const s=G.win(g,1,false);
  assert.ok(s.valid&&!s.yakuman);
  assert.equal(G.firstTurnYakuman(g,1,false),null);
});
test('first-turn Chiihou survives another player declaring double riichi',()=>{
  const g=openingTurn(1);
  Object.assign(g.players[0],{riichi:true,double:true,ippatsu:true});
  assert.equal(openingAward(g),'chiihou');
});

const robberyTable=require('./chankan.fixture');
for(const [name,rank] of [['terminal',0],['honor',33]]){
  test('concealed robbery allows Kokushi on a missing '+name,()=>{
    const g=robberyTable({rank});
    G.kan(g,rank);
    assert.equal(g.phase,'react');
    assert.equal(g.rob,'concealed');
    assert.deepEqual(G.reactions(g,0).map(a=>a.type),['Ron']);
    assert.deepEqual(G.reactions(g,3),[]);
    assert.deepEqual(g.players[3].melds,[]);
    assert.equal(G.win(g,0,false).yaku[0].id,'orphans');
  });
}

test('concealed robbery rejects ordinary ron and creates no spurious furiten',()=>{
  const g=robberyTable();
  const p=g.players[1];
  p.hand=parse('23m456p456s789s55p');
  p.riichi=true;
  G.kan(g,0);
  assert.deepEqual(G.reactions(g,1),[]);
  assert.ok(!G.win(g,1,false)?.valid);
  G.resolve(g,null,false,()=>null);
  assert.ok(!p.temporary&&!p.locked);
});

test('concealed robbery rejects seven pairs and Nine Gates',()=>{
  for(const hand of ['1122334455667p','1112345678999m']){
    const g=robberyTable();
    g.players[1].hand=parse(hand);
    g.last={from:3,tile:hand.endsWith('p')?parse('7p')[0]:0};
    g.phase='react';
    g.rob='concealed';
    assert.ok(!G.win(g,1,false)?.valid);
    assert.deepEqual(G.reactions(g,1),[]);
  }
});

test('concealed robbery skips simple tiles even with an ordinary sequence wait',()=>{
  const g=discardTurn('5555m123p456s789s1z');
  g.players[1].hand=parse('34m234p345s789p55z');
  G.kan(g,4);
  assert.equal(g.phase,'turn');
  assert.equal(g.kans,1);
});

test('concealed robbery excludes the physically impossible thirteen-sided wait',()=>{
  const g=robberyTable();
  g.players[0].hand=parse('19m19p19s1234567z');
  assert.equal(G.waits(g.players[0]).length,13);
  G.kan(g,0);
  assert.equal(g.phase,'turn');
  assert.equal(g.kans,1);
});

test('concealed robbery interrupts a legal riichi ankan',()=>{
  const g=robberyTable();
  g.players[3].riichi=true;
  assert.ok(G.canRiichiAnkan(g));
  G.kan(g,0);
  G.resolve(g,G.reactions(g,0)[0]);
  assert.equal(g.result.winner,0);
  assert.equal(g.kans,0);
});

for(const [reason,flags] of [['own discard',{river:[0]}],['temporary',{temporary:true}],['permanent',{riichi:true,locked:true}]]){
  test('concealed robbery respects '+reason+' furiten',()=>{
    const g=robberyTable();
    Object.assign(g.players[0],flags);
    G.kan(g,0);
    assert.equal(g.phase,'turn');
    assert.equal(g.kans,1);
    assert.ok(!g.rob);
  });
}

test('concealed robbery pass applies furiten and commits the kan exactly once',()=>{
  for(const riichi of [false,true]){
    const g=robberyTable(),p=g.players[0],draw=g.dead[0];
    p.riichi=riichi;
    G.kan(g,0);
    G.resolve(g);
    assert.ok(p.temporary);
    assert.equal(!!p.locked,riichi);
    assert.equal(g.kans,1);
    assert.deepEqual(g.players[3].concealedKans,[0]);
    assert.equal(g.players[3].hand.at(-1),draw);
    assert.equal(g.phase,'turn');
    assert.ok(!g.rob);
  }
});

test('concealed robbery restrictions preserve ordinary added-kan chankan',()=>{
  const g=discardTurn('123p456p789s1z5m');
  g.players[0].melds=[parse('555m')];
  g.players[1].hand=parse('34m123p456s789s11z');
  G.kan(g,4);
  assert.equal(g.rob,true);
  assert.ok(G.win(g,1,false).yaku.some(y=>y.name==='Chankan'));
  G.resolve(g,null,true);
  assert.equal(g.result.winner,1);
  assert.equal(g.players[0].melds[0].length,3);
});

function lockedTurn(hand='111m234p678s34m22z1m'){
  const g=discardTurn(hand);
  g.players[0].riichi=true;
  g.dead[0]=parse('9p')[0];
  g.sticks=1;
  g.scores[0]-=1000;
  return g;
}

test('riichi ankan permits the drawn fourth copy of a fixed triplet',()=>{
  const g=lockedTurn(),before=structuredClone(g);
  assert.deepEqual(G.kanOptions(g),[0]);
  assert.deepEqual(g,before);
  G.kan(g,0);
  const p=g.players[0];
  assert.deepEqual(G.waits({...p,hand:p.hand.slice(0,-1)}),parse('25m'));
  assert.deepEqual(p.concealedKans,[0]);
  assert.ok(p.riichi);
});

test('riichi ankan rejects changed waits without mutating the hand',()=>{
  const g=lockedTurn('1112345678999m1m'),before=structuredClone(g);
  assert.deepEqual(G.kanOptions(g),[]);
  assert.throws(()=>G.kan(g,0),/Illegal kan/);
  assert.deepEqual(g,before);
});

test('riichi ankan rejects losing the three-sequence interpretation with identical waits',()=>{
  const g=lockedTurn('111222333m456p7z1m'),p=g.players[0];
  assert.deepEqual(G.waits({...p,hand:p.hand.slice(0,-1)}),parse('7z'));
  assert.deepEqual(G.waits({...p,hand:parse('222333m456p7z'),melds:[[0,0,0,0]]}),parse('7z'));
  assert.deepEqual(G.kanOptions(g),[]);
});

test('riichi ankan requires the fourth copy to be the current draw',()=>{
  const g=lockedTurn('111123m456p789s1z9s');
  assert.deepEqual(G.kanOptions(g),[]);
  assert.throws(()=>G.kan(g,0),/Illegal kan/);
});

for(const redDraw of [true,false]){
  test('riichi ankan preserves all physical fives with '+(redDraw?'red':'ordinary')+' draw',()=>{
    for(const suit of 'mps'){
      const g=lockedTurn((redDraw?'555':'055')+suit+'123m123p123s2z'+(redDraw?'0':'5')+suit);
      const p=g.players[0],draw=p.hand.at(-1);
      assert.deepEqual(G.kanOptions(g),[draw]);
      G.kan(g,draw);
      assert.deepEqual(p.melds[0].map(M.code).sort(),['0','5','5','5'].map(n=>n+suit));
    }
  });
}

test('riichi ankan never upgrades an open pon',()=>{
  const g=lockedTurn('234p678s34m22z1m');
  g.players[0].melds=[parse('111m')];
  assert.deepEqual(G.kanOptions(g),[]);
  assert.throws(()=>G.kan(g,0),/Illegal kan/);
});

test('riichi ankan respects turn, call, wall, kan limit and tenpai gates',()=>{
  for(const changes of [{phase:'react'},{called:true},{wall:[]},{kans:4}]){
    assert.deepEqual(G.kanOptions(Object.assign(lockedTurn(),changes)),[]);
  }
  assert.deepEqual(G.kanOptions(lockedTurn('111m147p258s34m22z1m')),[]);
});

test('riichi ankan supports another fixed triplet on the replacement draw',()=>{
  const g=lockedTurn('111m999p678s34m22z1m');
  g.dead[0]=parse('9p')[0];
  G.kan(g,0);
  assert.deepEqual(G.kanOptions(g),parse('9p'));
  G.kan(g,parse('9p')[0]);
  assert.deepEqual(g.players[0].concealedKans,[0,1]);
});

test('riichi ankan locks discards to the replacement tile',()=>{
  const g=lockedTurn();
  G.kan(g,0);
  assert.deepEqual(G.analyze(g,0).map(r=>r.tile),parse('9p'));
  assert.throws(()=>G.discard(g,2),/Illegal discard/);
  G.discard(g,parse('9p')[0]);
  assert.equal(g.last.tile,parse('9p')[0]);
});

test('riichi ankan replacement win retains riichi and scores rinshan',()=>{
  const g=lockedTurn();
  g.dead[0]=1;
  G.kan(g,0);
  const names=G.win(g,0,true).yaku.map(y=>y.name);
  for(const name of ['Riichi','Rinshan kaihou','Menzen tsumo'])assert.ok(names.includes(name),name);
});

test('riichi ankan bots take tsumo first and discard when composition forbids kan',()=>{
  const legal=lockedTurn();
  G.bot(legal);
  assert.equal(legal.kans,1);
  const blocked=lockedTurn('111222333m456p7z1m');
  G.bot(blocked);
  assert.equal(blocked.last.tile,0);
  assert.equal(blocked.kans,0);
  const win=lockedTurn('1112345678999m1m');
  G.bot(win);
  assert.equal(win.result.winner,0);
  assert.equal(win.kans,0);
});

function scenario(){
  const g=G.create(4,random(2));
  for(const p of g.players)p.hand=parse('149m147p147s1234z');
  g.phase='react';g.turn=3;g.last={from:3,tile:4};g.players[3].river=[4];
  return g;
}
test('chi only from left, swap restriction, claimed tile not counted twice',()=>{
  const g=scenario();g.players[0].hand=parse('346m147p147s1234z');
  const chi=G.reactions(g,0).find(x=>x.type==='Chi'&&x.tiles[0]===2);
  assert.ok(chi);
  g.last.from=2;assert.equal(G.reactions(g,0).length,0);g.last.from=3;
  G.resolve(g,chi);
  assert.deepEqual(g.players[0].sources,[{from:3,tile:4}]);
  assert.equal(g.turn,0);assert.equal(g.called,true);
  assert.deepEqual(g.banned,[4,1]);
  assert.equal(M.visibility(G.publicState(g,0))[4],1);
  assert.throws(()=>G.discard(g,4));
});
test('ron outranks a call, skip and own river constrain ron',()=>{
  const g=scenario();
  const p=g.players[0];p.hand=parse('34m123p456s789s11z');p.riichi=true;
  assert.ok(G.reactions(g,0).some(a=>a.type==='Ron'));
  p.river=[1];assert.equal(G.reactions(g,0).length,0);p.river=[];
  G.resolve(g);
  assert.ok(p.locked);
  const h=scenario();
  h.players[0].hand=parse('346m147p147s1234z');
  h.players[1].hand=parse('34m123p456s789s11z');h.players[1].riichi=true;
  G.resolve(h,G.reactions(h,0)[0]);
  assert.equal(h.result.winner,1);
  assert.ok(h.scores[3]<25000);
});
test('concealed kan retains closed tsumo and replacement draw',()=>{
  const g=G.create(4,random(4));g.players[0].hand=parse('1111m456p789s123s1z');
  g.dead[0]=27;G.kan(g,0);
  assert.equal(g.wall.length,68);
  assert.equal(G.indicators(g).length,2);
  const r=G.win(g,0,true);
  assert.ok(r.parts.some(f=>f.points===32));
  assert.ok(r.yaku.some(y=>y.id==='tsumo')&&r.yaku.some(y=>y.name==='Rinshan kaihou'));
});
test('ready dealer repeats at an exhaustive draw with 3000 point settlement',()=>{
  const g=scenario();g.players[0].hand=parse('34m123p456s789s11z');
  G.finish(g);assert.deepEqual(g.scores,[28000,24000,24000,24000]);
  G.next(g);assert.equal(g.honba,1);assert.equal(g.round,0);
});
test('nondealer self-draw allocates dealer share and deposits',()=>{
  const g=scenario();g.turn=1;g.phase='turn';g.honba=2;g.sticks=1;g.scores[2]-=1000;
  g.players[1].hand=S.example('pinfu').hand;
  const before=g.scores.slice();
  G.finish(g,1,true);
  const pay=g.result.score.payment;
  assert.equal(g.scores[0],before[0]-pay.amounts[2]);
  assert.equal(g.scores[2],before[2]-pay.amounts[0]);
  assert.equal(g.scores[1],before[1]+pay.total);
  assert.equal(g.sticks,0);assert.equal(g.result.repeat,false);
});
test('practice wall preserves called tiles, red fives and exposed kan indicators exactly once',()=>{
  for(const aka of [true,false]){
    const g=G.create(4,random(75),aka);
    const [p,q]=g.players;
    const called=p.hand.pop();
    p.river.push(called);p.taken.push(0);
    q.melds.push([called,...q.hand.splice(0,3)]);
    g.kans++;
    q.hand.push(g.dead[0]);
    g.dead[0]=g.wall.shift();
    const frame={...g,wall:{length:g.wall.length},dead:[0,0,0,0,...G.indicators(g)]};
    const before=structuredClone(frame);
    const copy=G.practice(frame,random(9));
    assert.deepEqual(frame,before);
    assert.deepEqual(G.indicators(copy),G.indicators(g));
    assert.equal(copy.dead.length,14);
    assert.equal(copy.wall.length,g.wall.length);
    const all=[...copy.wall,...copy.dead,...copy.players.flatMap(x=>[...x.hand,...x.melds.flat()])];
    assert.deepEqual(all.sort(M.compare),M.wall(aka).sort(M.compare));
    copy.players[0].hand.pop();
    assert.deepEqual(frame,before);
    frame.wall.length++;
    assert.equal(G.practice(frame),null);
  }
});

function renOpening(e=0,d=0){
  const g=G.create(1,random(43));
  g.players[g.turn].hand.pop(); // Remove the initial dealer draw before staging a discard.
  g.firstDealer=e;g.turn=(e+d)%4;g.phase='react';g.rules={renhou:1};
  g.last={from:g.turn,tile:20};
  for(let j=0;j<=d;j++)g.players[(e+j)%4].river=[20];
  return g;
}
for(const d of [0,1,2])test('Renhou opening discard '+d+' with rotated dealers',()=>{
  for(let e=0;e<4;e++){
    const g=renOpening(e,d);
    for(let j=0;j<4;j++)assert.equal(G.renhouEligibility(g,(e+j)%4,false),j>d?1:0);
  }
});
test('Renhou excludes self draws and non-reaction phases',()=>{
  const g=renOpening();
  assert.equal(G.renhouEligibility(g,1,true),0);
  g.phase='turn';assert.equal(G.renhouEligibility(g,1,false),0);
});
test('Renhou rejects later or inconsistent rivers',()=>{
  for(const river of [[],[19],[20,20]]){
    const g=renOpening();g.players[0].river=river;
    assert.equal(G.renhouEligibility(g,1,false),0);
  }
});
test('Renhou interrupted by chi, pon and concealed kan',()=>{
  for(const group of ['123p','111p','1111p']){
    const g=renOpening();g.players[3].melds=[parse(group)];
    assert.equal(G.renhouEligibility(g,1,false),0);
  }
});
test('Renhou excludes robbery, replacement and post-call states',()=>{
  for(const flags of [{rob:true},{rob:'concealed'},{called:true},{kans:1},{replacement:true}]){
    assert.equal(G.renhouEligibility(Object.assign(renOpening(),flags),1,false),0);
  }
});
test('Renhou survives earlier double riichi but excludes declaring winner',()=>{
  const g=renOpening(0,1);g.players[0].riichi=g.players[0].double=true;
  assert.equal(G.renhouEligibility(g,2,false),1);
  g.players[2].riichi=true;assert.equal(G.renhouEligibility(g,2,false),0);
});
test('Renhou respects temporary and locked furiten',()=>{
  const g=renOpening();g.players[2].hand=parse('123456m789p12s44z');
  const can=()=>G.reactions(g,2).some(a=>a.type==='Ron');
  assert.ok(can());
  for(const k of ['temporary','locked']){
    g.players[2][k]=true;assert.ok(!can());g.players[2][k]=false;
  }
});
test('Renhou pass creates furiten only on a legal claim',()=>{
  for(const mode of [0,1]){
    const g=renOpening();g.rules.renhou=mode;g.players[2].hand=parse('123456m789p12s44z');
    G.resolve(g,null,false,()=>null);
    assert.equal(!!g.players[2].temporary,!!mode);
  }
});

const upgrades={doubleKokushi:true,doubleSuuankou:true,doubleChuuren:true,doubleDaisuushii:true};
function variant(tiles,options={}){
  return S.score({hand:parse(tiles),seat:28,rules:upgrades,...options});
}
const thirteen='19m19p19s1234567z',tanki='222555m777p999s11z';
test('Variant Kokushi all thirteen completions retain the 13 han marker',()=>{
  for(const tile of parse(thirteen)){
    const s=variant(thirteen,{hand:parse(thirteen).concat(tile)});
    assert.equal(s.yakuman,2);assert.equal(s.yaku[0].han,13);assert.equal(s.yaku[0].yakumanUnits,2);
  }
});
test('Variant Kokushi single wait and concealed robbery stay single',()=>{
  const g=renOpening();g.rules=upgrades;g.rob='concealed';g.last.tile=33;
  g.players[1].hand=parse('119m19p19s123456z');
  assert.equal(G.win(g,1,false).yakuman,1);
  g.players[1].hand=parse(thirteen);assert.equal(G.win(g,1,false),null);
});
test('Variant Suuankou Tanki applies on ron and tsumo',()=>{
  for(const tsumo of [false,true])assert.equal(variant(tanki,{tsumo}).yakuman,2);
});
test('Variant shanpon is single on tsumo and loses Suuankou on ron',()=>{
  const tiles='222555m777p99s11z9s';
  assert.equal(variant(tiles,{tsumo:true}).yakuman,1);
  assert.equal(variant(tiles).yakuman,0);
});
test('Variant Tanki counts a concealed quad but excludes exposed sets',()=>{
  const melds=[parse('2222m')];
  assert.equal(variant('555m777p999s11z',{melds,concealedKans:[0]}).yakuman,2);
  assert.equal(variant('555m777p999s11z',{melds}).yakuman,0);
});
test('Variant pure Nine Gates covers every rank in each suit',()=>{
  for(const suit of 'mps')for(let n=1;n<=9;n++)
    assert.equal(variant('1112345678999'+n+suit).yakuman,2);
});
test('Variant ordinary Nine Gates remains single',()=>{
  assert.equal(variant('11122345678999p').yakuman,1);
});
test('Variant red fives preserve physical identity without bonus inflation',()=>{
  for(const suit of 'mps')for(const tiles of ['11123406789995','11123456789990']){
    const s=variant(tiles+suit,{indicators:parse('4'+suit)});
    assert.equal(s.red,1);assert.equal(s.han,26);assert.equal(s.groups.flat().filter(M.red).length,1);
  }
});
test('Variant Tenhou suppresses all wait upgrades',()=>{
  for(const tiles of [thirteen+'1m',tanki,'11123456789995s']){
    const s=variant(tiles,{tsumo:true,seat:27,firstTurnYakuman:'tenhou'});
    assert.equal(s.yakuman,2);assert.ok(s.yaku.some(y=>y.id==='tenhou'));
  }
});
test('Variant Chiihou stacks with pure wait',()=>{
  assert.equal(variant(thirteen+'1m',{tsumo:true,firstTurnYakuman:'chiihou'}).yakuman,3);
});
test('Variant Renhou stacks with thirteen-sided Kokushi',()=>{
  assert.equal(variant(thirteen+'1m',{renhou:2}).yakuman,3);
});
test('Variant four winds and Tanki stack with honors, Tenhou keeps wind upgrade',()=>{
  const tiles='11122233344455z';
  assert.equal(variant(tiles).yakuman,5);
  assert.equal(variant(tiles,{seat:27,tsumo:true,firstTurnYakuman:'tenhou'}).yakuman,5);
});
test('Variant toggles never multiply counted yakuman',()=>{
  const s=variant('111222333m456p55s',{riichi:true,indicators:parse('999m4s3p')});
  assert.ok(s.han>=13);assert.equal(s.yakuman,0);assert.equal(s.payment.base,8000);
});

const standings=require('./report').standings;
function tableResult(round=0,length=8,repeat=false){
  const g=G.create(length,random(93));
  g.round=round;g.phase='result';
  g.result={repeat,end:false,winner:repeat?G.dealer(g):0};
  return g;
}
test('hanchan movement uses hand-start standings including riichi costs',()=>{
  const g=tableResult();
  g.start=[24500,25000,25500,25000];g.result.before=[23500,25000,25500,25000];
  g.scores=[27100,22400,25500,25000];
  const rows=standings(g);
  assert.deepEqual(rows.map(r=>r.i),G.order(g));
  assert.deepEqual(rows.map(r=>r.change),[3,-1,0,-2]);
  assert.equal(rows[0].points,2600);
});
test('hanchan earlier initial seat can overtake on a tie',()=>{
  const g=tableResult(5);g.scores=[22900,27100,25000,25000];
  const r=standings(g)[0];
  assert.equal(r.gain,4200);assert.equal(r.direct,2100);
});
test('hanchan later initial seat must strictly exceed its rival',()=>{
  const g=tableResult();g.firstDealer=1;g.scores=[22900,27100,25000,25000];
  const r=standings(g)[0];
  assert.equal(r.gain,4300);assert.equal(r.direct,2200);
  g.scores.fill(25000);
  assert.equal(standings(g)[0].gain,100);
});
test('hanchan direct threshold rounds up and counts carried pot once',()=>{
  const g=tableResult();g.scores=[22000,26300,25000,25700];g.sticks=1;
  const snapshot=structuredClone(g),r=standings(g)[0];
  assert.equal(r.gain,4300);assert.equal(r.direct,1700);
  g.sticks=5;assert.equal(standings(g)[0].direct,0);
  g.sticks=1;assert.deepEqual(g,snapshot);
});
test('hanchan repeat keeps dealer and increments honba without consuming a round',()=>{
  const g=tableResult(6,8,true);g.honba=2;
  const info=G.nextHand(g);
  assert.equal(info.title,'South 3');assert.equal(info.remaining,2);
  assert.equal(info.dealer,2);assert.equal(info.honba,3);
  G.next(g,random(14));
  assert.equal(G.title(g),info.title);assert.equal(g.honba,info.honba);
});
test('hanchan nonrepeat draw carries honba into South 1',()=>{
  const g=tableResult(3);g.result.winner=null;g.honba=1;
  const info=G.nextHand(g);
  assert.equal(info.title,'South 1');assert.equal(info.honba,2);
  assert.equal(info.remaining,4);assert.equal(info.dealer,0);
});
test('hanchan all-last respects East only and East-South schedules',()=>{
  for(const [round,length,allLast] of [[2,4,true],[2,8,false],[6,8,true],[4,8,false]]){
    const g=tableResult(round,length);g.honba=3;
    assert.equal(G.nextHand(g).allLast,allLast);
    assert.equal(G.nextHand(g).honba,0);
  }
});
test('hanchan West extension counts only remaining extension slots',()=>{
  const g=tableResult(7);g.rules={west:true};
  const info=G.nextHand(g);
  assert.equal(info.title,'West 1');assert.equal(info.remaining,4);assert.ok(info.extension);
  g.round=10;assert.ok(G.nextHand(g).allLast);
});
test('hanchan finished hands never promise another rotation',()=>{
  const g=tableResult(7);g.result.end=true;
  assert.equal(G.nextHand(g),null);
  g.result.bankrupt=[1];assert.equal(G.nextHand(g),null);
  assert.equal(G.nextHand(G.create(8,random(3))),null);
});
test('hanchan repeats on all-last preserve the final scheduled slot',()=>{
  const g=tableResult(7,8,true);
  assert.ok(G.nextHand(g).allLast);assert.equal(G.nextHand(g).remaining,1);
  g.result.winner=null;g.result.aborted='Four winds';
  assert.equal(G.nextHand(g).title,'South 4');
});
