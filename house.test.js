const test=require('node:test'),assert=require('node:assert/strict');
const G=require('./match'),M=require('./engine'),D=require('./decision'),S=require('./score');
function game(){
 const g=G.create(8,()=>.365,false);
 g.rules={ron:1,pao:true,aborts:true,double:true,nagashi:true,agari:true,west:true};
 return g;
}
const total=g=>g.scores.reduce((a,b)=>a+b)+g.sticks*1000;
function ready(g,i){
 g.players[i].hand=M.parse('234567m345p45s22p');
}
function claim(n){
 const g=game();g.phase='react';g.last={from:0,tile:20};g.honba=1;
 g.scores[0]-=1000;g.sticks=1;
 for(let i=1;i<=n;i++)ready(g,i);
 return g;
}
test('Multi ron charges each hand and honba but only pays deposits once',()=>{
 for(const [n,policy,count] of [[2,0,1],[2,1,2],[3,1,3],[3,2,0]]){
  const g=claim(n);g.rules.ron=policy;
  G.resolve(g,null,false,(g,i,a)=>i<=n?a.find(x=>x.type==='Ron'):null);
  assert.equal(g.result.winners.length,count);assert.equal(total(g),100000);
  if(count>1)assert.equal(g.scores[1]-g.scores[2],1000);
  if(!count){assert.equal(g.result.aborted,'Triple ron');assert.equal(g.sticks,1);}
 }
});
test('Nine terminals is optional only on an uninterrupted first turn',()=>{
 const g=game();g.players[0].hand=M.parse('19m19p19s12345677z');
 assert.ok(G.nine(g));g.players[1].melds=[[1,1,1]];assert.ok(!G.nine(g));g.players[1].melds=[];
 G.abort(g,'Nine terminals and honors');G.next(g);assert.equal(g.honba,1);assert.equal(g.round,0);
});
test('Automatic aborts pay no noten penalties and keep deposits',()=>{
 for(const reason of ['Four identical winds','Four riichi','Four kans']){
  const g=game();g.phase='react';g.last={from:3,tile:27};g.turn=3;g.players[0].hand.pop();
  if(reason==='Four identical winds')g.players.forEach(p=>p.river=[27]);
  if(reason==='Four riichi'){g.players.forEach(p=>p.riichi=true);g.sticks=4;}
  if(reason==='Four kans'){g.kans=4;g.last.tile=33;g.players.forEach((p,i)=>{p.melds=[Array(4).fill(27+i)];p.hand=M.parse("123m147p147s5z")});}
  G.resolve(g,null,false,()=>null);
  assert.equal(g.result.aborted,reason);assert.equal(g.result.repeat,true);assert.deepEqual(g.scores,g.start);
 }
});
test('Double riichi is two han and replaces riichi',()=>{
 const g=game();ready(g,0);g.players[0].hand.push(31);
 G.discard(g,31,true);G.resolve(g,null,false,()=>null);g.last={tile:20,from:1};
 const s=G.win(g,0,false);
 assert.equal(s.yaku.find(y=>y.name==='Double riichi').han,2);
 assert.ok(!s.yaku.some(y=>y.name==='Riichi'));
});
test('Nagashi pays mangan only for unclaimed terminal and honor rivers',()=>{
 const g=game();g.wall=[];g.players[1].river=[0,8,27,32];g.players[2].river=[8];g.players[2].taken=[0];
 G.finish(g);assert.deepEqual(g.result.winners,[1]);assert.equal(g.scores[1],33000);assert.equal(total(g),100000);
});
test('Pao on third dragon set shifts self draw and splits third-party ron',()=>{
 for(const tsumo of [true,false]){
  const g=game(),p=g.players[1];p.hand=M.parse(tsumo?'234m55p':'234m5p');
  p.melds=M.parse('567z').map(x=>[x,x,x]);p.sources=[{from:0},{from:3},{from:2}];g.last={from:3,tile:13};
  G.finish(g,1,tsumo);assert.equal(g.scores[2],tsumo?-7000:9000);assert.equal(total(g),100000);
 }
});
test('West extension and final dealer stop respect the target',()=>{
 const g=game();g.round=7;g.players[3].hand=M.parse('147m147p147s1234z');
 G.finish(g);assert.equal(g.result.end,false);G.next(g);assert.equal(g.round,8);
 ready(g,0);g.players[0].hand.push(20);g.scores=[31000,23000,23000,23000];
 G.finish(g,0,true);assert.ok(g.result.end);
 const h=game();h.round=7;ready(h,3);h.players[3].hand.push(20);h.scores=[23000,23000,23000,31000];G.finish(h,3,true);assert.ok(h.result.end);
});
test('seeded house-rule hands conserve scores and deposits through every transition',()=>{
  for(const ron of [0,1,2]){
    let seed=410+ron;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const g=G.create(8,random,true,1);
    g.rules={...game().rules,ron};
    for(let hand=0;hand<3;hand++){
      if(hand)G.next(g,random);
      assert.equal(total(g),100000);
      for(let step=0;step<300&&g.phase!=='result';step++){
        if(g.phase==='turn')G.bot(g,random);
        else G.resolve(g,null,true);
        assert.equal(total(g),100000,'ron '+ron+', hand '+hand+', step '+step);
        assert.ok(Number.isInteger(g.sticks)&&g.sticks>=0);
      }
      assert.equal(g.phase,'result');
      if(g.result.end)break;
    }
  }
});

test('triple ron cancels the pending riichi cost and carries earlier deposits exactly once',()=>{
  const g=claim(3);
  g.rules.ron=2;
  g.phase='turn';
  ready(g,0);
  g.players[0].hand.push(20);
  const before=g.scores.slice();
  G.discard(g,20,true);
  assert.equal(g.pending,true);
  G.resolve(g,null,true,(_,i,options)=>options.find(a=>a.type==='Ron'));
  assert.equal(g.result.aborted,'Triple ron');
  assert.deepEqual(g.scores,before);
  assert.equal(g.sticks,1);
  G.next(g);
  assert.equal(g.pending,false);
  assert.equal(g.sticks,1);
  ready(g,1);
  g.players[1].hand.push(20);
  G.finish(g,1,true);
  assert.equal(g.sticks,0);
  assert.equal(total(g),100000);
});

test('four accepted riichi payments remain in the pot across the dealer repeat',()=>{
  const g=game();
  for(let i=1;i<4;i++){
    g.players[i].riichi=true;
    g.scores[i]-=1000;
    g.sticks++;
  }
  ready(g,0);
  g.players[0].hand.push(31);
  G.discard(g,31,true);
  G.resolve(g,null,true,()=>null);
  assert.equal(g.result.aborted,'Four riichi');
  G.next(g);
  assert.deepEqual(g.scores,[24000,24000,24000,24000]);
  assert.equal(g.sticks,4);
  assert.equal(total(g),100000);
});

test('temporary, locked and alternate-wait furiten block ron but allow tsumo',()=>{
  for(const condition of [{temporary:true},{locked:true,riichi:true},{river:M.parse('6s')}]){
    const g=claim(1);
    const p=g.players[1];
    assert.ok(G.reactions(g,1).some(a=>a.type==='Ron'));
    Object.assign(p,condition);
    assert.ok(G.win(g,1,false).blocked);
    assert.ok(!G.reactions(g,1).some(a=>a.type==='Ron'));
    p.hand.push(g.last.tile);
    const score=G.win(g,1,true);
    assert.ok(score.valid&&!score.blocked);
    G.finish(g,1,true);
    assert.equal(total(g),100000);
  }
});

test('pao charges the liable discarder once and respects disabled liability',()=>{
  for(const pao of [false,true])for(const from of [2,3]){
    const g=game(),p=g.players[1];
    g.rules.pao=pao;
    g.honba=2;
    p.hand=M.parse('234m5p');
    p.melds=M.parse('567z').map(t=>[t,t,t]);
    p.sources=[{from:0},{from:3},{from:2}];
    g.last={from,tile:13};
    G.finish(g,1,false);
    const expected=[0,0,0,0];
    expected[from]=32600;
    if(pao&&from===3){
      expected[2]=16000;
      expected[3]-=16000;
    }
    assert.deepEqual(g.result.awards[0].charges,expected);
    assert.equal(total(g),100000);
  }
});

test('multiple nagashi winners split settlement with one deposit award and no abort payout',()=>{
  for(const abort of [false,true]){
    const g=game();
    g.wall=[];
    g.honba=1;
    g.scores[3]-=1000;
    g.sticks=1;
    g.players[0].river=M.parse('19m');
    g.players[1].river=M.parse('12z');
    g.players[2].river=M.parse('19p');
    g.players[2].taken=[1];
    g.players[3].river=M.parse('10s');
    if(abort)G.abort(g,'Four kans');
    else G.finish(g);
    assert.deepEqual(g.result.winners,abort?[]:[0,1]);
    assert.equal(g.sticks,abort?1:0);
    assert.deepEqual(g.scores,abort?[25000,25000,25000,24000]:[34200,29200,18800,17800]);
    assert.equal(total(g),100000);
  }
});

function tobiRon(balance=100){
  const g=claim(1);
  g.rules.tobi=true;
  g.scores=[balance,25000,25000,49000-balance];
  return g;
}
for(const mode of ['disabled','missing'])test('tobi '+mode+' keeps negative scores playable',()=>{
  const g=tobiRon();
  if(mode==='disabled')g.rules.tobi=false;else delete g.rules.tobi;
  G.finish(g,1,false);
  assert.ok(g.scores[0]<0&&!g.result.end);
  G.next(g);
  assert.equal(g.phase,'turn');
});
test('tobi excludes exactly zero after a payment',()=>{
  const g=tobiRon(),cost=G.win(g,1,false).payment.amounts[0];
  g.scores[3]+=g.scores[0]-cost;g.scores[0]=cost;
  G.finish(g,1,false);
  assert.equal(g.scores[0],0);
  assert.deepEqual(g.result.bankrupt,[]);
  assert.equal(g.result.end,false);
});
test('tobi includes the last 100 points of a ron loss with honba',()=>{
  const g=tobiRon(),cost=G.win(g,1,false).payment.amounts[0];
  g.scores[0]=cost-100;g.scores[3]=49000-g.scores[0];
  G.finish(g,1,false);
  assert.equal(g.scores[0],-100);
  assert.deepEqual(g.result.bankrupt,[0]);
  assert.ok(g.result.end);
});
function tobiDealer(){
  const g=openingGame();
  g.rules.tobi=true;g.scores=[25000,100,200,74700];
  return g;
}
test('tobi tsumo records every negative seat',()=>{
  const g=tobiDealer();
  G.finish(g,0,true);
  assert.deepEqual(g.result.bankrupt,[1,2]);
  assert.deepEqual(g.history.at(-1).bankrupt,[1,2]);
  assert.equal(total(g),100000);
});
test('tobi overrides an early dealer repeat',()=>{
  const g=tobiDealer();
  G.finish(g,0,true);
  assert.ok(g.result.end&&!g.result.repeat);
});
test('tobi applies to the dealer on a non-dealer tsumo',()=>{
  const g=openingGame(1);
  g.rules.tobi=true;g.scores=[1000,25000,37000,37000];
  G.finish(g,1,true);
  assert.deepEqual(g.result.bankrupt,[0]);
  assert.ok(g.result.end);
});
function tobiDraw(){
  const g=game();
  g.rules.tobi=true;g.wall=[];g.scores=[30000,900,35000,34100];
  ready(g,0);
  for(const p of g.players.slice(1))p.hand=M.parse('147m147p147s1234z');
  return g;
}
test('tobi noten overrides dealer tenpai on exhaustive draw',()=>{
  const g=tobiDraw();
  G.finish(g);
  assert.equal(g.scores[1],-100);
  assert.ok(g.result.end&&!g.result.repeat);
});
test('tobi prevents West extension even below target',()=>{
  const g=tobiDraw();
  g.round=7;g.sticks=16;g.scores=[26000,900,29000,28100];
  G.finish(g);
  assert.ok(g.result.end);
  assert.deepEqual(g.result.bankrupt,[1]);
  assert.equal(total(g),100000);
});
test('tobi is independent of agari-yame',()=>{
  for(const agari of [true,false]){
    const g=tobiDealer();g.round=7;g.players.reverse();g.turn=3;g.scores.reverse();g.rules.agari=agari;
    G.finish(g,3,true);
    assert.deepEqual(g.result.bankrupt,[1,2]);
    assert.ok(g.result.end);
  }
});
test('tobi settles all ron claims and deposits before ending',()=>{
  const g=tobiRon();ready(g,2);
  G.finish(g,1,false,[2]);
  assert.equal(g.result.awards.length,2);
  assert.equal(g.scores[1]-g.scores[2],1000);
  assert.equal(g.scores[0],100-g.result.awards.reduce((sum,a)=>sum+a.charges[0],0));
  assert.ok(g.result.end&&total(g)===100000);
});
test('tobi follows the actual pao payer',()=>{
  const g=game(),p=g.players[1];
  g.rules.tobi=true;g.scores=[25000,25000,15000,35000];
  p.hand=M.parse('234m5p');p.melds=M.parse('567z').map(t=>[t,t,t]);
  p.sources=[{from:0},{from:3},{from:2}];g.last={from:3,tile:13};
  G.finish(g,1,false);
  assert.equal(g.scores[2],-1000);
  assert.deepEqual(g.result.bankrupt,[2]);
  assert.equal(total(g),100000);
});
test('tobi checks nagashi after a later winner recovers an interim deficit',()=>{
  const g=game();g.wall=[];g.rules.tobi=true;
  g.scores=[40000,100,3000,56900];
  g.players[0].river=[0];g.players[1].river=[8];
  G.finish(g);
  assert.ok(g.scores[1]>0);
  assert.deepEqual(g.result.bankrupt,[2]);
  assert.equal(total(g),100000);
});
test('tobi allows a 1000 point riichi and play at zero',()=>{
  const g=game();g.rules.tobi=true;g.scores=[1000,49000,25000,25000];
  ready(g,0);g.players[0].hand.push(20);
  G.discard(g,20,true);G.resolve(g,null,true,()=>null);
  assert.equal(g.scores[0],0);
  assert.equal(g.sticks,1);
  assert.equal(g.phase,'turn');
});
test('tobi distributes remaining deposits to the leader exactly once',()=>{
  const g=tobiDraw();g.sticks=2;g.scores[3]-=2000;
  G.finish(g);
  assert.equal(g.result.leftover,2);
  assert.equal(g.scores[2],36000);
  assert.equal(g.sticks,0);
  assert.equal(total(g),100000);
});
test('tobi final balances are conserved and next cannot redeal',()=>{
  const g=tobiRon();G.finish(g,1,false);
  const final=structuredClone(g);
  G.next(g);
  assert.deepEqual(g,final);
  assert.equal(total(g),100000);
});

function openingGame(i=0,hand='234456m678p22567s'){
  const g=game();
  g.rules.firstTurn=true;
  if(i){g.players[0].river.push(g.players[0].hand.pop());g.wall.pop();}
  g.turn=i;g.players[i].hand=M.parse(hand);
  return g;
}
test('first-turn disabled and absent settings keep ordinary scoring',()=>{
  const g=openingGame();
  g.rules.firstTurn=false;
  const ordinary=G.win(g,0,true);
  assert.equal(ordinary.yakuman,0);
  delete g.rules.firstTurn;
  assert.deepEqual(G.win(g,0,true),ordinary);
});
for(const [i,charges] of [[0,[0,16000,16000,16000]],[1,[16000,0,8000,8000]]]){
  test('first-turn base settlement for seat '+i,()=>{
    const g=openingGame(i);
    G.finish(g,i,true);
    assert.deepEqual(g.result.awards[0].charges,charges);
    assert.equal(g.result.score.payment.total,i?32000:48000);
  });
}
test('first-turn honba adds 100 per payer per stick',()=>{
  const g=openingGame(1);
  g.honba=2;G.finish(g,1,true);
  assert.deepEqual(g.scores,[8800,57600,16800,16800]);
});
test('first-turn deposits transfer once',()=>{
  const g=openingGame();
  g.scores[2]-=2000;g.sticks=2;
  G.finish(g,0,true);
  assert.equal(g.sticks,0);
  assert.equal(g.scores[0],75000);
  assert.equal(total(g),100000);
});
for(const [i,hand] of [[0,'119m19p19s1234567z'],[1,'11123455678999m']]){
  test('first-turn stacks with natural yakuman for seat '+i,()=>{
    const g=openingGame(i,hand);
    G.finish(g,i,true);
    assert.equal(g.result.score.yakuman,2);
    assert.equal(g.result.score.payment.total,i?64000:96000);
  });
}
test('first-turn excludes ordinary yaku and red and indicator bonuses',()=>{
  const g=openingGame(0,'234406m678p22567s');
  g.aka=true;g.dead[4]=3;
  const s=G.win(g,0,true);
  assert.deepEqual(s.yaku.map(y=>y.name),['Tenhou']);
  assert.equal(s.han,13);
  assert.equal(s.payment.total,48000);
});
test('first-turn Kokushi offers nine terminals but the bot takes tsumo',()=>{
  const g=openingGame(1,'119m19p19s1234567z');
  assert.ok(G.nine(g));
  G.bot(g);
  assert.equal(g.result.winner,1);
  assert.equal(g.result.score.yakuman,2);
});
test('first-turn settlement conserves points and only dealer repeats',()=>{
  for(const i of [0,1]){
    const g=openingGame(i);
    G.finish(g,i,true);
    assert.equal(g.result.repeat,!i);
    assert.equal(g.result.score.yakuman,1);
    assert.equal(total(g),100000);
  }
});

const robberyTable=require('./chankan.fixture');
function robQuad(g){
  G.kan(g,0);
  assert.equal(g.phase,'react');
  G.resolve(g,null,true);
  assert.equal(g.phase,'result');
}

for(const [winner,payment] of [[0,48000],[1,32000]]){
  test('concealed robbery pays '+payment+' from the declarer',()=>{
    const g=robberyTable({winner});
    robQuad(g);
    G.resolve(g,null,true); // A stale response must not settle the claim again.
    assert.equal(g.scores[winner],25000+payment);
    assert.equal(g.scores[3],25000-payment);
    assert.equal(total(g),100000);
  });
}

test('concealed robbery settles honba and deposits once',()=>{
  const g=robberyTable({winner:1});
  g.scores[0]-=2000;
  g.sticks=2;
  g.honba=3;
  robQuad(g);
  assert.deepEqual(g.scores,[23000,59900,25000,-7900]);
  assert.equal(g.sticks,0);
  assert.equal(g.result.awards.length,1);
  assert.equal(total(g),100000);
});

test('concealed robbery exposes no extra dora or ura indicators',()=>{
  const g=robberyTable({priorKans:1});
  g.players[0].riichi=true;
  const before=G.indicators(g);
  robQuad(g);
  assert.deepEqual(G.indicators(g),before);
  assert.deepEqual(g.result.score.ura,g.dead.slice(9,11));
});

test('concealed robbery leaves replacement tile and both walls untouched',()=>{
  const g=robberyTable(),wall=g.wall.slice(),dead=g.dead.slice();
  robQuad(g);
  assert.deepEqual(g.wall,wall);
  assert.deepEqual(g.dead,dead);
  assert.equal(g.kans,0);
  assert.ok(!g.replacement);
  assert.deepEqual(g.players[3].melds,[]);
});

test('concealed robbery scores only the Kokushi yakuman',()=>{
  const g=robberyTable();
  robQuad(g);
  assert.deepEqual(g.result.score.yaku.map(y=>y.id),['orphans']);
  assert.equal(g.result.score.han,13);
  assert.equal(g.result.score.yakuman,1);
});

test('concealed robbery wins before a split-owner fourth kan can abort',()=>{
  const g=robberyTable({priorKans:3});
  robQuad(g);
  assert.equal(g.kans,3);
  assert.equal(g.result.winner,0);
  assert.ok(!g.result.aborted);
});

test('concealed robbery and nine-terminals abort use separate windows',()=>{
  const g=robberyTable();
  G.kan(g,0);
  assert.equal(g.phase,'react');
  assert.equal(G.nine(g),false);
  assert.throws(()=>G.abort(g,'Nine terminals and honors'),/Illegal abort/);
  G.resolve(g);
  assert.equal(G.nine(g),false);
});

test('concealed robbery conserves all 136 physical tiles and points across seeded hands',()=>{
  for(const seed of [12,51,131]){
    const g=robberyTable({seed});
    robQuad(g);
    const tiles=g.wall.concat(g.dead,...g.players.map(p=>p.hand.concat(p.melds.flat(),p.river)));
    assert.deepEqual(tiles.sort(),M.wall(false).sort());
    assert.equal(total(g),100000);
  }
});

test('concealed robbery declined reveals one indicator and cancels ippatsu',()=>{
  const g=robberyTable(),before=g.wall.length;
  g.players[0].ippatsu=true;
  G.kan(g,0);
  assert.equal(G.indicators(g).length,1);
  G.resolve(g);
  assert.equal(g.last,null);
  G.resolve(g);
  assert.equal(G.indicators(g).length,2);
  assert.equal(g.wall.length,before-1);
  assert.equal(g.dead.length,14);
  assert.equal(g.players[0].ippatsu,false);
  assert.equal(total(g),100000);
});

function riichiQuad(){
  const g=game();
  g.players[0].hand=M.parse('111m234p678s34m22z1m');
  g.players[0].riichi=true;
  g.dead=M.parse('2m123p45678s12345z');
  g.scores[0]-=1000;
  g.sticks=1;
  return g;
}

test('riichi ankan keeps the deposit until settlement',()=>{
  const g=riichiQuad();
  G.kan(g,0);
  assert.equal(g.sticks,1);
  assert.equal(g.scores[0],24000);
  G.finish(g,0,true);
  assert.equal(g.sticks,0);
  assert.equal(total(g),100000);
});

test('riichi ankan interrupts every ippatsu',()=>{
  const g=riichiQuad();
  for(const p of g.players)p.ippatsu=true;
  G.kan(g,0);
  assert.ok(g.players.every(p=>!p.ippatsu));
  assert.ok(!G.win(g,0,true).yaku.some(y=>y.name==='Ippatsu'));
});

test('riichi ankan reveals just the next indicator and replenishes the dead wall',()=>{
  const g=riichiQuad(),dead=g.dead.slice(),wall=g.wall.slice();
  G.kan(g,0);
  assert.deepEqual(G.indicators(g),dead.slice(4,6));
  assert.deepEqual(g.wall,wall.slice(1));
  assert.deepEqual(g.dead,[wall[0],...dead.slice(1)]);
  assert.equal(g.players[0].hand.at(-1),dead[0]);
});

test('riichi ankan reveals the matching ura pair only at settlement',()=>{
  const g=riichiQuad();
  G.kan(g,0);
  assert.deepEqual(G.win(g,0,true).ura,[]);
  G.finish(g,0,true);
  assert.deepEqual(g.result.score.ura,g.dead.slice(9,11));
});

test('riichi ankan preserves locked and own-discard furiten while allowing tsumo',()=>{
  for(const flags of [{locked:true},{river:M.parse('5m')}]){
    const g=riichiQuad(),p=g.players[0];
    Object.assign(p,flags);
    G.kan(g,0);
    assert.ok(G.win(g,0,true).valid);
    // Use a nonwinning replacement so passing tsumo cannot create the lock.
    p.hand[p.hand.length-1]=M.parse('9p')[0];
    G.discard(g,p.hand.at(-1));
    g.last={from:1,tile:1};
    assert.ok(G.win(g,0,false).blocked);
    assert.deepEqual(G.reactions(g,0),[]);
  }
});

function fourthRiichiKan(split){
  const g=riichiQuad(),p=g.players[0];
  g.kans=3;
  g.dead[3]=M.parse('9s')[0];
  p.melds=['1111p','9999p','1111s'].map(M.parse);
  if(split){
    g.players[1].melds.push(p.melds.pop());
    g.players[1].hand=M.parse('234m567p345s7z');
  }
  p.concealedKans=p.melds.map((_,i)=>i);
  p.hand=M.parse(split?'111m678s2z1m':'111m2z1m');
  G.kan(g,0);
  G.discard(g,p.hand.at(-1));
  G.resolve(g,null,true,()=>null);
  return g;
}

test('riichi ankan triggers the four-kan draw with multiple owners',()=>{
  const g=fourthRiichiKan(true);
  assert.equal(g.result.aborted,'Four kans');
  assert.equal(total(g),100000);
});

test('riichi ankan lets one owner continue with four kans',()=>{
  const g=fourthRiichiKan(false);
  assert.equal(g.kans,4);
  assert.equal(g.phase,'turn');
  assert.equal(g.turn,1);
});

test('riichi ankan conserves physical tiles and points across seeded replacement draws',()=>{
  for(const seed of [13,45,79]){
    let x=seed;
    const g=G.create(4,()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296),true);
    const p=g.players[0],pool=[...g.wall,...g.dead,...g.players.flatMap(a=>a.hand)];
    p.hand=M.parse('555m123p123s789s2z0m');
    for(const t of p.hand)pool.splice(pool.indexOf(t),1);
    for(const other of g.players.slice(1))other.hand=pool.splice(0,13);
    g.dead=pool.splice(0,14);
    g.wall=pool;
    p.riichi=true;
    g.scores[0]-=1000;
    g.sticks=1;
    G.kan(g,p.hand.at(-1));
    const tiles=g.wall.concat(g.dead,...g.players.map(a=>a.hand.concat(a.melds.flat())));
    assert.deepEqual(tiles.sort(),M.wall(true).sort());
    assert.equal(total(g),100000);
  }
});

test('Overlap detection honors red fives and distinguishes edge waits',()=>{
 const names=h=>D.patterns(M.parse(h)).map(x=>x.name);
 assert.ok(names('307m').includes('Ryankan'));assert.ok(names('34056p').includes('Nakabukure'));
 assert.ok(!names('12345m').includes('Sanmenchan'));assert.equal(M.modelCode('N'),'4z');
});

function renClaim(mode=1,n=1){
  const g=claim(n);g.rules.renhou=mode;g.players[0].river=[20];
  for(let i=1;i<=n;i++)g.players[i].hand=M.parse('123456m789p12s44z');
  return g;
}
test('Renhou absent and off do not legalize a yakuless ron',()=>{
  const g=renClaim(0);
  assert.ok(!G.win(g,1,false).valid);
  delete g.rules.renhou;assert.ok(!G.win(g,1,false).valid);
});
test('Renhou floor does not convert bonus tiles into yaku',()=>{
  const g=renClaim();g.dead[4]=29;
  const s=G.win(g,1,false);
  assert.equal(s.payment.base,2000);assert.equal(s.han,0);
  assert.equal(s.yaku[0].name,'Renhou');
});
test('Renhou floor preserves existing ordinary han',()=>{
  const g=renClaim();ready(g,1);g.dead[4]=31;
  const s=G.win(g,1,false);g.rules.renhou=0;
  assert.equal(s.han,G.win(g,1,false).han);assert.equal(s.payment.base,2000);
});
test('Renhou keeps a higher ordinary flush',()=>{
  const g=renClaim();g.players[1].hand=M.parse('1245678922233s');
  const s=G.win(g,1,false);g.rules.renhou=0;
  assert.ok(s.payment.base>2000);assert.deepEqual(s.payment,G.win(g,1,false).payment);
});
test('Renhou yakuman excludes ordinary yaku and bonuses',()=>{
  const g=renClaim(2);ready(g,1);g.dead[4]=19;
  const s=G.win(g,1,false);
  assert.deepEqual(s.yaku.map(y=>y.name),['Renhou']);assert.equal(s.han,13);
});
test('Renhou stacks with Kokushi only in yakuman mode',()=>{
  const g=renClaim(2);g.players[1].hand=M.parse('19m19p19s1234567z');
  g.players[0].river=[g.last.tile=0];
  assert.equal(G.win(g,1,false).yakuman,2);
  g.rules.renhou=1;assert.equal(G.win(g,1,false).yakuman,1);
});
test('Renhou resolves before pending riichi, with existing honba and pot',()=>{
  const g=renClaim();g.pending=true;
  G.resolve(g,null,false,(_,i,a)=>i===1?a.find(x=>x.type==='Ron'):null);
  assert.deepEqual(g.scores,[15700,34300,25000,25000]);assert.equal(total(g),100000);
});
test('Renhou double ron pays deposits once and honba twice',()=>{
  const g=renClaim(1,2);
  G.resolve(g,null,false,(_,i,a)=>i<=2?a.find(x=>x.type==='Ron'):null);
  assert.deepEqual(g.scores,[7400,34300,33300,25000]);assert.equal(total(g),100000);
});
test('Renhou triple-ron abort takes precedence',()=>{
  const g=renClaim(2,3);g.rules.ron=2;
  G.resolve(g,null,false,(_,i,a)=>a.find(x=>x.type==='Ron'));
  assert.equal(g.result.aborted,'Triple ron');assert.equal(total(g),100000);
});

function windAward({dealer=false,tsumo=false,mixed=false,from=3,upgrade=true,pao=true,honba=0,sticks=0,tobi=false}={}){
  const g=game(),i=dealer?0:1,p=g.players[i],tile=mixed?31:13;
  Object.assign(g.rules,{doubleDaisuushii:upgrade,pao,tobi});
  g.honba=honba;g.sticks=sticks;g.scores[0]-=1000*sticks;
  p.melds=M.parse('1234z').map(t=>[t,t,t]);
  p.sources=[{from:3},{from:2},{from:3},{from:2}];
  p.hand=tsumo?[tile,tile]:[tile];g.last={from,tile};
  G.finish(g,i,tsumo);
  assert.equal(total(g),100000);
  return g;
}
for(const [label,opts,charges] of [
  ['ordinary winds',{upgrade:false},[0,0,16000,16000]],
  ['third-party ron',{},[0,0,32000,32000]],
  ['dealer ron',{dealer:true},[0,0,48000,48000]],
  ['liable discard',{from:2},[0,0,64000,0]],
  ['disabled pao',{pao:false},[0,0,0,64000]],
  ['tsumo',{tsumo:true},[0,0,64000,0]],
  ['dealer tsumo',{dealer:true,tsumo:true},[0,0,96000,0]],
  ['mixed ron',{mixed:true},[0,0,32000,64000]],
  ['mixed tsumo',{mixed:true,tsumo:true},[16000,0,72000,8000]],
  ['mixed dealer tsumo',{mixed:true,dealer:true,tsumo:true},[0,16000,112000,16000]],
  ['ron honba',{honba:2,sticks:2},[0,0,32000,32600]],
  ['tsumo honba',{tsumo:true,honba:2,sticks:2},[0,0,64600,0]]
])test('Variant wind liability '+label,()=>{
  const g=windAward(opts),a=g.result.awards[0];
  assert.deepEqual(a.charges,charges);
  assert.equal(a.score.payment.total,charges.reduce((x,y)=>x+y)+1000*(opts.sticks||0));
  assert.equal(g.sticks,0);
});
test('Variant tobi uses both liable and discarding seats after settlement',()=>{
  const r=windAward({tobi:true}).result;
  assert.deepEqual(r.bankrupt,[2,3]);assert.ok(r.end);
});
test('Variant small winds stay single under Daisuushii rule',()=>{
  const s=S.score({hand:M.parse('11122233344z123m'),rules:{doubleDaisuushii:true}});
  assert.equal(s.yakuman,1);assert.equal(s.yaku[0].id,'winds');
});
test('Variant independent flags preserve legacy scoring and double riichi',()=>{
  for(const rules of [{},{double:true},{doubleChuuren:true,doubleKokushi:true,doubleSuuankou:true}]){
    const s=S.score({hand:M.parse('55m'),melds:M.parse('1234z').map(t=>[t,t,t]),rules});
    assert.equal(s.yakuman,1);
  }
});

const PaySteps=require('./settlement');
function sampleSteps(opts){
  const payment=S.payments(opts);
  const score={...opts,payment};
  return PaySteps.summary({honba:opts.honba||0,sticks:0,last:{from:3},scores:[0,0,0,0],
    result:{before:[0,0,0,0],tsumo:!!opts.tsumo,awards:[{i:1,score,charges:opts.tsumo?
      [payment.amounts[2],0,payment.amounts[0],payment.amounts[1]]:[0,0,0,payment.amounts[0]]}]}},0).awards[0];
}
test('Payment steps preserve base and round ron before honba',()=>{
  const a=sampleSteps({han:3,fu:40,honba:2});
  assert.equal(a.base,1280);assert.deepEqual(a.rounded,[0,0,0,5200]);assert.equal(a.total,5800);
});
test('Payment steps round each tsumo share independently',()=>{
  const a=sampleSteps({han:3,fu:40,tsumo:true});
  assert.deepEqual(a.rounded,[2600,0,1300,1300]);
});
test('Payment steps separate the pot and honba from rounded shares',()=>{
  const a=sampleSteps({han:3,fu:40,tsumo:true,honba:2,sticks:1});
  assert.equal(a.pot,1000);assert.equal(a.total,6800);
  assert.deepEqual(a.rounded,[2600,0,1300,1300]);
});
test('Payment steps retain recorded limits including kiriage and counted yakuman',()=>{
  for(const [han,base] of [[4,2000],[6,3000],[8,4000],[11,6000],[13,8000]]){
    const a=sampleSteps({han,fu:30,kiriage:true});
    assert.equal(a.base,base);assert.ok(a.limit);assert.equal(a.units,0);
  }
});
test('Payment steps preserve stacked yakuman units and dealer shares',()=>{
  const g=windAward({mixed:true,dealer:true,tsumo:true,honba:1});
  const a=PaySteps.summary(g,G.dealer(g)).awards[0];
  assert.equal(a.units,3);assert.equal(a.base,24000);
  assert.deepEqual(a.rounded,[0,48000,48000,48000]);
});
test('Payment steps show actual pao split without mutating the result',()=>{
  const g=windAward({mixed:true,honba:2,sticks:1}),before=structuredClone(g.result);
  const a=PaySteps.summary(g,0).awards[0];
  assert.equal(a.payer,2);assert.deepEqual(a.charges,[0,0,32000,64600]);
  assert.deepEqual(a.rounded,[0,0,0,96000]);assert.deepEqual(g.result,before);
});
test('Payment steps separate multi-ron awards and pay one pot',()=>{
  const g=renClaim(1,2);G.finish(g,1,false,[2]);
  const s=PaySteps.summary(g,0);
  assert.deepEqual(s.awards.map(a=>a.pot),[1000,0]);
  assert.deepEqual(s.awards.map(a=>a.total),[9300,8300]);
});
test('Payment steps record exhaustive draw transfers and conservation',()=>{
  const g=tobiDraw();G.finish(g);
  const s=PaySteps.summary(g,0);
  assert.equal(s.kind,'draw');assert.deepEqual(s.delta,[3000,-1000,-1000,-1000]);
});
test('Payment steps keep abort deposits separate from hand transfers',()=>{
  const g=game();g.sticks=1;g.scores[0]-=1000;G.abort(g,'Four winds');
  const s=PaySteps.summary(g,0);
  assert.equal(s.kind,'abort');assert.equal(s.carry,1000);assert.deepEqual(s.delta,[0,0,0,0]);
});
test('Payment steps account for final draw deposits once',()=>{
  const g=tobiDraw();g.sticks=2;g.scores[3]-=2000;G.finish(g);
  const s=PaySteps.summary(g,0);
  assert.equal(s.leftover,2000);assert.equal(s.delta.reduce((a,b)=>a+b),2000);assert.equal(total(g),100000);
});
