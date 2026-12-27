const test=require('node:test'),assert=require('node:assert/strict');
const D=require('./decision'),M=require('./engine'),G=require('./match');
const P=M.parse;
const state=(hand,meld='')=>({hand:P(hand),melds:meld?[P(meld)]:[],seat:28,round:27,
  extra:[],own:[],opponents:[{river:[]},{river:[]},{river:[]}]});
const pick=(s,t)=>D.evaluate(s).find(r=>M.code(r.tile)===t);
const balanced=s=>M.rank(D.evaluate(s),'Balanced')[0];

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

