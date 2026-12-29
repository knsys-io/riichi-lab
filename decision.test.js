const test=require('node:test'),assert=require('node:assert/strict');
const D=require('./decision'),M=require('./engine'),G=require('./match');
const P=M.parse;
const state=(hand,meld='')=>({hand:P(hand),melds:meld?[P(meld)]:[],seat:28,round:27,
  extra:[],own:[],opponents:[{river:[]},{river:[]},{river:[]}]});
const pick=(s,t)=>D.evaluate(s).find(r=>M.code(r.tile)===t);
const balanced=s=>M.rank(D.evaluate(s),'Balanced')[0];

// Backfire and shape preservation. Use the same West-seat context as WWYD.
const west=hand=>({...state(hand),seat:29});
const r25='3456m1135p126679s',r26='3445m4688p135568s';
const lesson02='45m2344779p23367s',lesson24='45789m3468p12389s';
const byCode=(rows,code)=>rows.find(r=>M.code(r.tile)===code);
const ranked=s=>M.rank(D.evaluate(s),'Balanced');
for(const [id,hand,cut,narrow] of [['R25',r25,'3m','9s'],['R26',r26,'4m','8s']]){
  test('backfire '+id+' preserves four additional live copies below the speed cap',()=>{
    const rows=ranked(west(hand)),wide=byCode(rows,cut),other=byCode(rows,narrow);
    const diff=D.backfire(other,wide);
    assert.deepEqual([diff.loss,diff.gain],[4,0]);
    assert.equal(rows[0].ukeire,24);
    assert.ok(id==='R25'?['3m','6m'].includes(M.code(rows[0].tile)):rows[0]===wide);
    assert.ok(other.plan.finalistPenalty>0&&other.plan.finalistPenalty<=1.5);
  });
}
test('backfire 02A retains 8p without charging the subset twice',()=>{
  const rows=ranked(west(lesson02)),other=byCode(rows,'9p');
  assert.equal(M.code(rows[0].tile),'4p');
  assert.deepEqual(D.backfire(other,rows[0]).lost,[{tile:P('8p')[0],left:4}]);
  assert.equal(other.plan.exposure,1.6);
  assert.equal(other.plan.finalistPenalty,0);
});
test('backfire exhausted ranks cannot count as lost copies',()=>{
  const rows=D.evaluate({...west(lesson02),extra:P('8888p')});
  assert.equal(D.backfire(byCode(rows,'9p'),byCode(rows,'4p')).loss,0);
});
test('backfire exchanged draws are not strict subsets',()=>{
  const rows=ranked(west(lesson24)),a=byCode(rows,'9s'),b=byCode(rows,'6p');
  const d=D.backfire(a,b);
  assert.deepEqual([d.loss,d.gain],[7,7]);
  assert.equal(a.plan.exposure+b.plan.exposure,0);
});
test('backfire cannot override a safe discard against riichi',()=>{
  const s=west('12469m2569p136s15z');
  s.opponents[0]={river:P('9p'),riichi:true};
  const rows=ranked(s);
  assert.equal(M.code(rows[0].tile),'9p');
  assert.ok(rows.every(r=>r.plan.finalistPenalty===0));
});
test('backfire preserves dora and live value pairs',()=>{
  const rows=ranked({...west(r26),indicators:P('3m')});
  assert.equal(rows[0].plan.kept,2);
  assert.equal(byCode(rows,'8s').plan.finalistPenalty,0);
  const honors=ranked(west('456m89p22489s1177z'));
  assert.equal(M.code(honors[0].tile),'9p');
});
test('backfire leaves furiten and deliberate tenpai rebuilding intact',()=>{
  const s={...state('123m345p456s24m77p7s'),extra:P('33m'),own:P('3m')};
  const rows=ranked(s);
  assert.ok(rows.some(r=>r.furiten));
  assert.ok(rows.every(r=>r.plan.finalistPenalty===0));
  assert.ok(balanced({...s,own:[]}).plan.reshape>0);
});

// Two-draw comparisons use ordered physical draws without replacement.
test('finalists 24B prefers stronger continuation at equal immediate acceptance',()=>{
  const rows=ranked(west(lesson24)),a=byCode(rows,'9s'),b=byCode(rows,'6p');
  assert.equal(a.ukeire,b.ukeire);
  assert.ok(a.plan.future.twice>b.plan.future.twice);
  assert.equal(rows[0],a);
});
for(const [hand,cut,other] of [[r25,'3m','9s'],[r26,'4m','8s']]){
  test('finalists compare both improvement rates after cutting '+cut,()=>{
    const rows=ranked(west(hand)),a=byCode(rows,cut),b=byCode(rows,other);
    assert.ok(a.plan.future.advance>b.plan.future.advance);
    assert.ok(a.plan.future.twice>b.plan.future.twice);
    assert.ok(a.plan.rating>b.plan.rating);
    assert.equal(a.shanten,b.shanten);
  });
}
test('finalists subtract the first copy on repeated draws',()=>{
  const f=pick(west(r26),'4m').plan.future;
  const hits=f.paths.filter(p=>p.hit);
  assert.ok(hits.some(p=>p.improvers.includes(p.draw)));
  const pairs=hits.reduce((n,p)=>n+f.pool[p.draw]*p.improvers.reduce((v,t)=>v+f.pool[t]-Number(t===p.draw),0),0);
  assert.equal(f.twicePairs,pairs);
});
test('finalists keep red and ordinary physical draws distinct across suits',()=>{
  for(const [hand,cut,suit] of [[lesson24,'9s','m'],[lesson24,'9s','p'],[r26,'4m','s']]){
    const s=west(hand),f=pick({...s,aka:true},cut).plan.future;
    const [red,normal]=P('05'+suit);
    assert.equal(f.pool[red],1);
    assert.ok(f.pool[normal]>0);
    assert.ok([red,normal].every(t=>f.paths.some(p=>p.hit&&p.draw===t)));
    assert.ok(f.twicePairs>0);
    assert.equal(f.twicePairs,pick(s,cut).plan.future.twicePairs);
  }
});
test('finalists compare only live draws and count visible tiles once',()=>{
  const s={...west(r25),extra:P('1111z'),own:P('4p')};
  const f=pick(s,'3m').plan.future,n=f.pool.reduce((a,b)=>a+b);
  assert.equal(n,117);
  assert.equal(f.pool[27],0);
  assert.equal(f.advance,Math.round(1000*f.advancePairs/(n*(n-1)))/10);
});
test('finalists skip late and immediate-only evaluations',()=>{
  for(const rows of [D.evaluate({...west(r25),remaining:7}),D.evaluate(west(r26),undefined,{immediate:true})])
    assert.ok(rows.every(r=>!r.plan.future&&r.plan.finalistPenalty===0));
});
test('finalists respect the higher payment of a narrower ready wait',()=>{
  const rows=ranked(west('88m456m678p667889s'));
  const widest=M.rank(rows,'Efficiency')[0];
  assert.ok(rows[0].ukeire<widest.ukeire);
  assert.ok(rows[0].plan.wait.points>widest.plan.wait.points);
  assert.ok(rows.every(r=>r.plan.finalistPenalty===0));
});
test('finalists are deterministic across repeated and reversed evaluations',()=>{
  const s=west(lesson24),snapshot=structuredClone(s);
  const result=rows=>M.rank(rows,'Balanced').map(r=>[r.tile,r.plan.rating,r.plan.finalistPenalty]);
  const expected=result(D.evaluate(s));
  assert.deepEqual(result(D.evaluate(s)),expected);
  assert.deepEqual(result(D.evaluate(s,M.analyze(s).reverse())),expected);
  assert.deepEqual(s,snapshot);
});

test('explanation covers every competing cut in previously blank Uzaku comparisons',()=>{
  for(const [hand,ind] of [['22366m13456p1307s','5m'],['2377m134566p1207s','3z']]){
    const [best,...others]=ranked({...state(hand),seat:27,remaining:57,indicators:P(ind)});
    assert.equal(M.code(best.tile),'7s');
    const rival=byCode(others,ind==='5m'?'1s':'2s');
    assert.match(D.compare(best,rival),/Sanshoku doujun/);
    for(const r of others){
      const text=D.compare(best,r);
      assert.ok(text.includes('7s')&&text.includes(M.code(r.tile)));
      assert.doesNotMatch(text,/undefined|NaN|These two choices are close/);
    }
  }
});
test('explanation treats equal ratings as a tie in either order',()=>{
  const [a,b]=ranked(west(r25));
  assert.equal(a.plan.rating,b.plan.rating);
  for(const text of [D.compare(a,b),D.compare(b,a),D.confidence([a,b])]){
    assert.match(text,/tied/i);
    assert.doesNotMatch(text,/leads| over |better/i);
  }
});
test('explanation shows both sides of a seven-copy exchange',()=>{
  const [a,b]=ranked(west(lesson24)),text=D.compare(a,b);
  assert.match(text,/9s keeps 7 .*6p × 3, 7p × 4/);
  assert.match(text,/6p keeps 7 .*7s × 4, 9s × 3/);
});
test('explanation identifies strict-subset lost tiles and no compensation',()=>{
  const rows=ranked(west(lesson02));
  const text=D.compare(rows[0],byCode(rows,'9p'));
  assert.match(text,/9p loses 4 .*8p × 4/);
  assert.match(text,/no new improving draws/i);
});
test('explanation reports both two-draw rates in candidate order',()=>{
  const rows=ranked(west(r26)),a=rows[0],b=byCode(rows,'8s');
  const text=D.compare(a,b);
  assert.match(text,/36% vs 34.7%/);
  assert.match(text,/2% vs 1.8%/);
  assert.match(text,/close/i);
});
test('explanation gives defensive and value exceptions their actual trade-offs',()=>{
  const s=west('12469m2569p136s15z');
  s.opponents[0]={river:P('9p'),riichi:true};
  const [safe,risk]=ranked(s);
  assert.match(D.compare(safe,risk),/lower estimated danger.*8.2 vs 54.7/i);
  const [value,wide]=ranked(west('88m456m678p667889s'));
  assert.match(D.compare(value,wide),/payment.*6,550 vs 1,650/i);
  assert.match(D.compare(value,wide),/3 vs 4/);
});
test('explanation agrees with raw evaluation and never mutates the ranking',()=>{
  const rows=ranked(west(lesson24)),before=structuredClone(rows);
  const [a,b]=rows,detail=D.comparison(b,a);
  assert.equal(detail.gap,a.plan.rating-b.plan.rating);
  assert.equal(detail.leader,a.tile);
  assert.equal(detail.text,D.compare(a,b));
  assert.ok(detail.text.includes(a.plan.future.twice+'% vs '+b.plan.future.twice+'%'));
  const equalDraws=ranked(west(require('./puzzles')[0][0].h));
  assert.match(D.compare(equalDraws[0],equalDraws[1]),/fitted hand evaluation/);
  assert.deepEqual(rows,before);
  assert.equal(D.compare(a,a),'');
});

test('local shanten tables match reference after edits including pairs, orphans and fixed groups',()=>{
  for(const s of [state('19m19p19s1234567z5p'),state('2233445556789s1z'),state('456p789s23m55p7z','234m'),state('123m789s12555p','1111z')]){
    const c=M.counts(s.hand),fixed=M.counts(s.melds.flat()),search=M.neighborhood(c,s.melds);
    for(const t of new Set(s.hand)){
      search.change(t,-1);
      for(const x of M.types){
        if(c[x]+fixed[x]>=4)continue;
        search.change(x,1);
        assert.equal(search.steps(),M.distance(c,s.melds.length,fixed));
        search.change(x,-1);
      }
      search.change(t,1);
    }
    assert.deepEqual(c,M.counts(s.hand));
  }
});
test('two-draw follow-ups agree with exhaustive discard rankings and visible tile counts',()=>{
  const s=state('23467m34577p349s6m');
  s.extra=P('2s5s');s.own=P('1z6p');
  const r=pick(s,'9s'),f=r.plan.future;
  let wins=0;
  const left=M.visibility(s).map(n=>4-n),N=left.reduce((a,b)=>a+b);
  for(const path of f.paths.filter(x=>x.hit)){
    const hand=s.hand.slice();hand.splice(hand.indexOf(r.tile),1,path.draw);
    const options=M.analyze({...s,hand,own:s.own.concat(r.tile)});
    const fastest=M.rank(options,'Efficiency')[0];
    assert.equal(fastest.shanten,0);
    assert.equal(path.outs,fastest.ukeire);
    assert.equal(path.outs,options.find(q=>q.tile===path.cut).ukeire);
    wins+=path.outs*left[path.draw];
  }
  assert.equal(f.twice,Math.round(1000*wins/(N*(N-1)))/10);
  assert.ok(f.points>0&&f.advance>f.twice);
  assert.ok(f.paths.some(x=>!x.hit));
  assert.equal(pick({...s,remaining:7},'9s').plan.future,null);
});
test('open partial yaku, dead waits and furiten affect legal copies',()=>{
  const s=state('345p678s23m55p7z','234m');
  const r=pick(s,'7z');
  assert.equal(r.ukeire,7);
  assert.equal(r.plan.wait.ron,3);
  assert.equal(r.plan.wait.draw,3);
  s.own=P('1m');
  const f=pick(s,'7z');
  assert.equal(f.plan.wait.ron,0);
  assert.equal(f.plan.wait.draw,3);
  const dead=state('456p789s23m55p7z','234m');
  assert.ok(pick(dead,'7z').plan.dead);
  assert.ok(!balanced(dead).plan.dead);
});
test('riichi policy respects cost, live wall and the final lead',()=>{
  const s=state('234456m345p45s66p1z');
  const r=pick(s,'1z');
  assert.ok(r.plan.wait.lock);
  assert.ok(r.plan.wait.reach>r.plan.wait.silent);
  assert.equal(pick({...s,final:true,scores:[30000,22000,23000,25000]},'1z').plan.wait.action,'Stay silent');
  assert.equal(pick({...s,scores:[900,30000,30000,39100]},'1z').plan.wait.reach,undefined);
  assert.equal(pick({...s,remaining:3},'1z').plan.wait.reach,undefined);
});
test('hidden tile exchanges cannot influence search, scores or risk',()=>{
  const g=G.create(4,()=>.473);
  const before=G.analyze(g,0);
  [g.wall[0],g.players[1].hand[0]]=[g.players[1].hand[0],g.wall[0]];
  g.wall.reverse();[g.dead[0],g.dead[9]]=[g.dead[9],g.dead[0]];
  assert.deepEqual(G.analyze(g,0),before);
});
test('fold against riichi with a distant hand, keep genbutsu safe against a possible flush',()=>{
  const s=state('12469m2569p136s15z');
  s.opponents[0]={river:P('9p'),riichi:true};
  assert.equal(M.code(balanced(s).tile),'9p');
  s.opponents[1]={river:P('1m'),melds:[P('345m'),P('777m')]};
  s.extra=s.opponents[1].melds.flat();
  const rows=D.evaluate(s);
  assert.equal(rows.find(r=>r.tile===0).risks[1].value,0);
  assert.match(rows.find(r=>r.tile===1).risks[1].reason,/possible flush/);
});
test('constrained routes account for unavailable ranks and existing melds',()=>{
  const s=state('123m123p13s46m77z19p');
  const goal=(s,name)=>pick(s,'9p').plan.goals.find(g=>g.name===name);
  assert.equal(goal(s,'Sanshoku doujun').steps,1);
  s.extra=P('2222s');
  assert.notEqual(goal(s,'Sanshoku doujun')?.steps,1);
  const open=state('123p13s46m77z19p','123m');
  assert.equal(goal(open,'Sanshoku doujun').han,1);
  assert.equal(goal(open,'Tanyao'),undefined);
  assert.equal(pick(state('1122m3344p55s67z89s'),'6z').plan.goals[0].name,'Seven pairs');
});
test('call preview respects the claimed tile, kuikae and open yaku without mutating the table',()=>{
  const g=G.create(4,()=>.41);
  g.dead[4]=27;g.turn=3;g.phase='react';g.last={from:3,tile:4};g.players[3].river=[4];
  g.players[0].hand=P('346m234p678s55p78s');
  const chi=G.reactions(g,0).find(a=>a.type==='Chi'&&a.tiles[0]===2);
  const snapshot=JSON.stringify(g);
  const advice=G.callAdvice(g,0,chi);
  assert.match(advice.text,/After calling, discard/);
  assert.doesNotMatch(advice.text,/discard (2m|5m) /);
  assert.equal(JSON.stringify(g),snapshot);
});


// Same-shanten finalist fixtures expose the effect of a single comparison.
function closeCuts(){
  const make=(n,points)=>({shanten:1,ukeire:n,danger:30,bonus:0,
    draws:Array.from({length:n},(_,tile)=>({tile,left:1})),
    plan:{rating:20,finalistPenalty:0,exposure:0,goals:[],kept:1,lost:0,cost:0,
      future:{points,advancePairs:n*100,twicePairs:n*6,after:6}}});
  const a=make(12,8000),b=make(16,8000);
  b.plan.rating=19.7;b.bonus=1;b.plan.kept=0;b.plan.lost=3.5;
  return [a,b];
}
function adjusted([a,b],context={},extra=[]){
  D.compareFinalists([a,b,...extra],{remaining:30,...context},1);
  return a.plan.finalistPenalty;
}
test('Value safeguard accepts comparable or higher payment with a one-unit cap',()=>{
  for(const points of [7700,8000,9000]){
    const [a,b]=closeCuts();b.plan.future.points=points;
    const loss=adjusted([a,b]);
    assert.ok(loss>0&&loss<=1);assert.ok(b.plan.rating>a.plan.rating);
  }
});
test('Value safeguard requires measured payments and meaningful progression',()=>{
  for(const patch of [{points:0},{points:7400},{advancePairs:1201},{twicePairs:73},{after:4}]){
    const [a,b]=closeCuts();Object.assign(b.plan.future,patch);
    assert.equal(adjusted([a,b]),0);
  }
});
test('Value safeguard rejects extra danger, extra cost and lost honor value',()=>{
  for(const k of ['danger','cost','lost']){
    const [a,b]=closeCuts();
    if(k==='danger')b.danger++;else b.plan[k]++;
    assert.equal(adjusted([a,b]),0);
  }
});
test('Value safeguard stays within the same live shanten and close score group',()=>{
  for(const key of ['shanten','dead','furiten','reshape','far']){
    const [a,b]=closeCuts();
    if(key==='shanten')b.shanten++;
    else if(key==='furiten')b.furiten=true;
    else if(key==='far')b.plan.rating-=2;
    else b.plan[key]=1;
    assert.equal(adjusted([a,b]),0);
  }
});
test('Value safeguard skips placement, pressure and late turns',()=>{
  for(const ctx of [{pressure:.1},{protect:true},{chase:true},{remaining:11}])
    assert.equal(adjusted(closeCuts(),ctx),0);
});
test('Value safeguard charges only the uncovered loss across repeated alternatives',()=>{
  const [a,b]=closeCuts();a.plan.exposure=.7;
  const penalty=adjusted([a,b],{},[structuredClone(b)]);
  assert.ok(penalty>0&&penalty<=.301);assert.equal(a.plan.rating,20-penalty);
  const [x,y]=closeCuts();x.plan.exposure=1;assert.equal(adjusted([x,y]),0);
});
test('Value safeguard never trades two bonus tiles or exchanged draws',()=>{
  const [a,b]=closeCuts();b.bonus=2;b.plan.kept=-1;b.plan.lost=7;
  assert.equal(adjusted([a,b]),0);
  const pair=closeCuts();pair[1].draws[0].tile=20;
  assert.equal(adjusted(pair),0);
});
function waitCuts(){
  const [a,b]=closeCuts();b.bonus=0;b.plan.kept=1;b.plan.lost=0;
  b.draws[0].tile=20;a.plan.future.after=7.5;
  b.plan.future.twicePairs=75;b.plan.future.points=8010;
  return [a,b];
}
test('Follow-up safeguard protects a materially wider wait on a near tie',()=>{
  const [a,b]=waitCuts();
  assert.equal(adjusted([a,b]),0);assert.equal(a.plan.rating,20);
});
test('Follow-up safeguard keeps the existing penalty for a clear progression or payment lead',()=>{
  for(const patch of [{twicePairs:95},{points:9800},{after:7.1}]){
    const [a,b]=waitCuts();Object.assign(b.plan.future,patch);
    const loss=adjusted([a,b]);assert.ok(loss>0&&loss<=.75);
  }
});
test('Follow-up safeguard never refunds more than the existing exchange penalty',()=>{
  const [a,b]=waitCuts();a.plan.exposure=.5;
  assert.equal(adjusted([a,b]),0);assert.equal(a.plan.rating,20);
});

function upgradeFixture(held,draw,improvers,opts={}){
  const tile=P(draw)[0],pool=Array(37).fill(0);
  pool[tile]=3;
  const path={draw:tile,cut:33,hit:false,outs:14,improvers:P(improvers),...opts};
  const r={shanten:2,ukeire:8,draws:[],plan:{future:{pool,paths:[path]},goals:[]}};
  return D.shapeUpgrades(P(held+'7z'),r);
}
test('Shape upgrade counts a new live ryanmen, excluding dead ends and suit boundaries',()=>{
  assert.equal(upgradeFixture('4m','5m','36m').wide,3);
  assert.equal(upgradeFixture('4m','5m','3m').wide,0);
  assert.equal(upgradeFixture('9m','1p','8m2p').wide,0);
});
test('Shape upgrade counts a sanmenchan once across overlapping runs',()=>{
  const u=upgradeFixture('5678p','4p','369p');
  assert.equal(u.triple,3);assert.equal(u.copies,3);
  assert.equal(upgradeFixture('5678p','4p','39p').triple,0);
});
test('Shape upgrade recognizes a new pair and distinguishes an existing triplet',()=>{
  assert.equal(upgradeFixture('4s','4s','4s').pair,3);
  assert.equal(upgradeFixture('44s','4s','4s').pair,0);
});
test('Shape upgrade distinguishes overlapping new two-sided continuations',()=>{
  const u=upgradeFixture('35m','4m','2356m');
  assert.equal(u.overlap,3);assert.equal(u.copies,3);
});
test('Shape upgrade ignores immediate improvements, neutral draws and discarded draws',()=>{
  for(const options of [{hit:true},{outs:8},{cut:4}]){
    assert.equal(upgradeFixture('4m','5m','36m',options).copies,0);
  }
});
test('Shape upgrade normalizes red shape ranks but weights physical copies separately',()=>{
  assert.equal(upgradeFixture('4m','0m','36m').wide,3);
  assert.equal(upgradeFixture('0m','4m','36m').wide,3);
});
test('Shape flexibility is limited to the first three close same-shanten cuts',()=>{
  const rows=ranked(west(r25));
  const contenders=rows.filter(r=>r.plan.flexibility);
  assert.ok(contenders.length>0&&contenders.length<=3);
  assert.ok(contenders.every(r=>r.shanten===rows[0].shanten));
});
test('Shape flexibility stays off for late play, pressure and placement',()=>{
  const s=west(r25);
  for(const ctx of [{remaining:11},{opponents:[{riichi:true,river:[]},...s.opponents.slice(1)]},
    {final:true,scores:[35000,25000,20000,20000]},{final:true,scores:[20000,35000,25000,20000]}]){
    assert.ok(D.evaluate({...s,...ctx}).every(r=>!r.plan.flexibility));
  }
});
test('Shape reduction requires a set-preserving trim, multiple routes and a live upgrade',()=>{
  const p={inventory:{before:{blocks:6,sets:1},after:{blocks:5,sets:1,pairs:2}},
    goals:[{name:'Tanyao',steps:2},{name:'Sanshoku doujun',steps:3}]};
  assert.ok(D.routeTrim(p,2,{triple:4}));
  assert.ok(!D.routeTrim(p,2,{triple:0}));
  assert.ok(!D.routeTrim({...p,goals:p.goals.slice(0,1)},2,{triple:4}));
  assert.ok(!D.routeTrim({...p,goals:p.goals.map(g=>({...g,steps:4}))},2,{triple:4}));
  p.inventory.after.sets=0;assert.ok(!D.routeTrim(p,2,{triple:4}));
  p.inventory.after.sets=1;p.inventory.before.blocks=5;assert.ok(!D.routeTrim(p,2,{triple:4}));
});

test('Shape comparison protects pair access in a hand without a head',()=>{
  const line=(pairs,pair)=>({inventory:{after:{pairs}},flexibility:{pair},goals:[]});
  assert.ok(!D.preservesPairs(line(0,9),line(0,6),1));
  assert.ok(D.preservesPairs(line(0,9),line(0,9),1));
  assert.ok(D.preservesPairs(line(0,9),line(1,0),1));
});
test('Shape comparison avoids excess pairs outside an active seven-pairs route',()=>{
  const line=pairs=>({inventory:{after:{pairs}},flexibility:{pair:0},goals:[]});
  const crowded=line(3);
  assert.ok(!D.preservesPairs(line(2),crowded,2));
  crowded.goals=[{name:'Seven pairs',steps:2}];
  assert.ok(D.preservesPairs(line(2),crowded,2));
  assert.ok(D.preservesPairs(crowded,line(2),2));
});

const Audit=require('./ablation');
function threatState(){
  const s=west(r25);
  s.opponents[0]={seat:27,river:[s.hand[0]],riichi:true};
  return s;
}
test('Defense isolation keeps genbutsu specific to the threatening river',()=>{
  const s=threatState(),tile=s.hand[0];
  const before=D.evaluate(s).find(r=>r.tile===tile);
  assert.equal(before.risks[0].value,0);
  assert.ok(before.risks[1].value>0);
  s.opponents[1].river=s.opponents[0].river;s.opponents[0].river=[];
  const after=D.evaluate(s).find(r=>r.tile===tile);
  assert.equal(after.risks[1].value,0);assert.ok(after.plan.cost>before.plan.cost);
  assert.deepEqual(after.draws,before.draws);
});
test('Defense isolation respects passed tiles without making them safe against everyone',()=>{
  const s=threatState(),tile=s.hand[1];
  s.opponents[0].passed=[tile];s.opponents[1].riichi=true;
  const r=D.evaluate(s).find(x=>x.tile===tile);
  assert.equal(r.risks[0].value,0);assert.ok(r.risks[1].value>0&&r.plan.cost>0);
});
test('Defense isolation leaves offensive finalist stages off against riichi',()=>{
  const rows=D.evaluate(threatState());
  assert.ok(rows.every(r=>!r.plan.adjustment&&!r.plan.finalistPenalty&&!r.plan.flexibility));
});
test('Defense isolation respects a visible flush without riichi',()=>{
  const s=west(r25);
  s.opponents[0].melds=[P('123p'),P('789p')];
  const rows=D.evaluate(s);
  assert.equal(D.table(s).opponents[0].flush,1);
  assert.ok(rows.every(r=>!r.plan.flexibility&&!r.plan.finalistPenalty));
  assert.ok(rows.some(r=>r.risks[0].reason.includes('possible flush')));
});
test('Placement protection increases risk cost for a narrow lead versus last place',()=>{
  const s={...threatState(),final:true};
  const lead=D.evaluate({...s,scores:[27000,26000,24000,22000]});
  const chase=D.evaluate({...s,scores:[22000,26000,24000,27000]});
  const i=lead.findIndex(r=>r.plan.cost>0);
  assert.ok(lead[i].plan.protect&&chase[i].plan.lastPlace);
  assert.equal(lead[i].danger,chase[i].danger);
  assert.ok(lead[i].plan.cost>chase[i].plan.cost);
});
test('Placement tie order switches protect and chase without changing river evidence',()=>{
  const s={...threatState(),final:true,scores:[26000,26000,24000,23000]};
  assert.ok(D.table(s).protect);
  assert.ok(D.table({...s,tieOrder:[1,0,2,3]}).chase);
});
function reversal(){
  const [a,b]=closeCuts();
  a.tile=0;b.tile=1;a.plan.adjustment=3;b.plan.adjustment=0;
  b.plan.kept=1;b.plan.lost=0;b.bonus=0;
  return [a,b];
}
test('Calibration audit halves only the fitted edge and caps relief at one',()=>{
  const [a,b]=reversal();
  assert.equal(Audit.relief(a,b),1);
  a.plan.adjustment=.8;assert.equal(Audit.relief(a,b),.4);
  a.plan.adjustment=.1;assert.equal(Audit.relief(a,b),0);
});
test('Calibration audit requires supporting progression or a material payment gain',()=>{
  const [a,b]=reversal();
  b.ukeire=a.ukeire;assert.equal(Audit.relief(a,b),0);
  b.plan.future.points=10000;assert.ok(Audit.relief(a,b)>0);
  b.plan.future.twicePairs=0;assert.equal(Audit.relief(a,b),0);
});
test('Calibration audit protects competing evidence and live same-shanten eligibility',()=>{
  for(const key of ['danger','kept','shanten','furiten','dead','reshape','payment','wait','cost']){
    const [a,b]=reversal();
    if(key==='danger'||key==='shanten')b[key]++;
    if(key==='furiten')b.furiten=true;
    if(key==='kept')a.plan.kept++;
    if(key==='payment')b.plan.future.points=7000;
    if(key==='wait')a.plan.future.after=9;
    if(['dead','reshape','cost'].includes(key))b.plan[key]=1;
    assert.equal(Audit.relief(a,b),0,key);
  }
});
test('Calibration audit preserves original evaluations and ranking order',()=>{
  const rows=reversal(),before=structuredClone(rows);
  const result=Audit.compare(west(r25),rows);
  assert.equal(result.half.tile,rows[1].tile);
  assert.equal(result.bounded.tile,rows[1].tile);
  const defended=threatState();
  for(const s of [defended,{...west(r25),final:true,scores:[30000,25000,24000,21000]}]){
    const frozen=Audit.compare(s,rows);
    assert.equal(frozen.bounded,frozen.baseline);
    assert.equal(frozen.half,frozen.baseline);
  }
  assert.equal(result.baseline.tile,rows[0].tile);
  assert.deepEqual(rows,before);
});

// Synthetic finalists isolate the preference from the general danger estimate.
function flushTrial(change={},context={},river=[4]){
  const s=state('123456789m12340p');
  s.opponents[0]={river,melds:[P('123s'),P('567s')],passed:[4]};
  if(context.second)s.opponents[1]=s.opponents[0];
  if(context.riichi)s.opponents[2].riichi=true;
  s.final=!!context.final;
  const row=(tile,rating)=>({tile,shanten:1,ukeire:12,bonus:0,furiten:false,plan:{rating,valueRating:5}});
  const top=row(1,10),peer=row(4,9.2);
  Object.assign(peer,change);
  D.preferFlushSafety(s,D.table(s),[peer,top]);
  return [top.plan.rating,peer.plan.rating];
}
test('one open flush gives a confirmed safe equal-speed peer at most one Balanced unit',()=>{
  assert.deepEqual(flushTrial(),[10,10.2]);
  assert.deepEqual(flushTrial({ukeire:13}),[10,10.2]);
});
test('flush preference never bridges a full unit or rewards a dead wait',()=>{
  for(const plan of [{rating:9},{rating:9.2,dead:true}])
    assert.deepEqual(flushTrial({plan}),[10,plan.rating]);
});
test('flush preference requires the threatening river, including red-five equivalence',()=>{
  assert.deepEqual(flushTrial({}, {},[]),[10,9.2]);
  assert.deepEqual(flushTrial({}, {},[34]),[10,10.2]);
  assert.deepEqual(flushTrial({}, {},[1,4]),[10,9.2]);
});
test('multiple flushes and riichi block the flush preference',()=>{
  for(const ctx of [{second:true},{riichi:true}])assert.deepEqual(flushTrial({},ctx),[10,9.2]);
});
test('final hands bypass the flush preference even without scores',()=>{
  assert.deepEqual(flushTrial({},{final:true}),[10,9.2]);
});
test('flush safety cannot buy worse shanten or fewer improving copies',()=>{
  for(const patch of [{shanten:2},{ukeire:11}])assert.deepEqual(flushTrial(patch),[10,9.2]);
});
test('flush safety cannot buy extra bonus loss or new furiten',()=>{
  for(const patch of [{bonus:1},{furiten:true}])assert.deepEqual(flushTrial(patch),[10,9.2]);
});
