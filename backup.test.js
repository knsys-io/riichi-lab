const B=require('./backup'),test=require('node:test'),assert=require('node:assert/strict');
const data={positions:[],missed:[],sessions:[],history:{rules:['["rules","prompt"]']},skills:{},stats:{}};
test('backup round trips without changing the source',()=>{
  assert.deepEqual(B.decode(B.encode(data)).data,data);
});
test('backup rejects malformed files, markup and incomplete match data',()=>{
  for(const str of ['{}','bad JSON',B.encode({...data,match:{}}),B.encode({...data,missed:[{}]}),B.encode({...data,text:'<b>unsafe</b>'}),B.encode({...data,drillSize:50}),B.encode({...data,constructor:7})])assert.throws(()=>B.decode(str));
});
const G=require('./match'),M=require('./engine'),robbery=require('./chankan.fixture');
const game=()=>G.create(4,()=>.37,true);
const restore=g=>B.decode(B.encode({...data,match:g})).data.match;
function valid(g){
  const before=structuredClone(g);
  assert.equal(B.validMatch(g),true);
  assert.deepEqual(restore(g),JSON.parse(JSON.stringify(before)));
  assert.deepEqual(g,before);
}
function invalid(g,...changes){
  for(const change of changes){
    const x=structuredClone(g);
    change(x);
    assert.equal(B.validMatch(x),false,change.toString());
    assert.throws(()=>restore(x),/Invalid Riichi Lab backup/);
  }
}
function reaction(){
  const g=game();
  G.discard(g,g.players[0].hand.at(-1));
  return g;
}
function declared(){
  const g=G.create(4,()=>.42,false),bag=M.wall(false);
  g.players[0].hand=M.parse('123456789m123p1s2z');
  for(const t of g.players[0].hand)bag.splice(bag.indexOf(t),1);
  for(const p of g.players.slice(1))p.hand=bag.splice(0,13);
  g.dead=bag.splice(0,14);g.wall=bag;
  G.discard(g,g.players[0].hand.at(-1),true);
  return g;
}
function claimed(){
  const g=robbery();
  // Move the fourth copy to the previous player's discard and call pon.
  const a=g.players[2],p=g.players[3];
  a.hand.push(p.hand.pop());g.turn=2;
  G.discard(g,0);
  const pon=G.reactions(g,3).find(c=>c.type==='Pon');
  G.resolve(g,null,false,(_,i)=>i===3?pon:null);
  return g;
}
test('match check and v1 round trip preserve a live deal without mutation',()=>{
  for(const n of [1,4,8])valid(G.create(n,()=>.12));
  assert.equal(B.validMatch(null),false);
  assert.equal(B.decode(B.encode({...data,match:null})).data.match,null);
});
test('player, dealer and turn indices are bounded',()=>{
  invalid(game(),g=>g.turn=4,g=>g.turn=-1,g=>g.firstDealer=1.5,g=>g.players.pop(),
    g=>g.players[1]=null,g=>g.lineup=[0,1,2,2],g=>g.round=-1);
});
test('wall and dead wall require the exact physical supply',()=>{
  invalid(game(),g=>g.wall.pop(),g=>g.dead.push(g.wall.pop()),g=>g.wall[2]=37,
    g=>g.wall[0]=(g.wall[0]+1)%34,g=>g.players[1].hand.push(g.wall.pop()));
});
test('normal fives cannot replace red fives in any suit',()=>{
  for(const red of M.reds)invalid(game(),g=>{
    const a=[g.wall,g.dead,...g.players.map(p=>p.hand)].find(a=>a.includes(red));
    a[a.indexOf(red)]=M.base(red);
  });
});
test('calls count the taken discard once and validate source and meld',()=>{
  const g=claimed();valid(g);
  invalid(g,x=>x.players[2].taken=[],x=>x.players[2].taken.push(0),
    x=>x.players[3].sources[0].from=1,x=>x.players[3].melds[0][1]=8,x=>x.banned=[]);
});
test('a reaction requires the matching last discard',()=>{
  const g=reaction();valid(g);
  invalid(g,x=>delete x.last,x=>x.last=null,x=>x.last.from=2,x=>x.last.tile=(x.last.tile+1)%34);
});
test('riichi stays pending until the discard passes',()=>{
  const g=declared();valid(g);
  invalid(g,x=>x.players[0].riichi=true,x=>x.pending=1,x=>x.phase='turn',
    x=>{x.scores[0]=900;x.scores[1]+=24100;});
  G.resolve(g,null,false,()=>null);
  valid(g);assert.equal(g.sticks,1);
  invalid(g,x=>x.players[0].declared=9,x=>x.sticks=0);
});
test('furiten lock requires riichi and temporary furiten survives a pass',()=>{
  const g=robbery();G.kan(g,0);G.resolve(g,null,false,()=>null);
  assert.equal(g.players[0].temporary,true);valid(g);
  invalid(g,x=>x.players[0].locked=true,x=>x.players[0].temporary=1,x=>x.players[1].passed=['1p']);
});
test('concealed chankan keeps all four tiles in hand until resolution',()=>{
  const g=robbery();G.kan(g,0);valid(g);
  invalid(g,x=>x.rob=true,x=>x.rob='added',x=>x.last.tile=2,x=>x.pending=true,x=>x.players[0].temporary=true);
  G.resolve(g,G.reactions(g,0)[0]);valid(g);
});
test('added kan uses legacy boolean robbery state and the original pon',()=>{
  const g=claimed(),p=g.players[3];
  G.discard(g,p.hand.find(t=>t!==0));
  for(let i=0;i<3;i++){G.resolve(g,null,false,()=>null);G.discard(g,g.players[g.turn].hand.at(-1));}
  G.resolve(g,null,false,()=>null);G.kan(g,0);
  assert.equal(g.rob,true);valid(g);
  invalid(g,x=>x.rob='concealed',x=>x.last.tile=1);
  G.resolve(g,null,false,()=>null);valid(g);
});
test('replacement draws require a completed kan and the correct owner',()=>{
  const g=robbery();G.kan(g,0);G.resolve(g,null,false,()=>null);valid(g);
  invalid(g,x=>x.kans=0,x=>x.players[3].concealedKans=[1],x=>x.called=true);
  invalid(game(),x=>x.replacement=true,x=>x.kans=5);
});
test('balances include deposits and permit negative standings',()=>{
  const g=game();g.scores=[-100,48100,25000,25000];g.sticks=2;g.start=g.scores.slice();valid(g);
  invalid(g,x=>x.sticks++,x=>x.start[1]-=1000,x=>x.scores[0]++,x=>x.honba=-1,x=>x.sticks=1.5,
    x=>x.scores.splice(0,2,1,47999),x=>x.honba=0.5);
});
test('turn and result phases cannot share inconsistent fields',()=>{
  invalid(game(),g=>g.phase='result',g=>g.result={},g=>g.rob=true,g=>g.pending=true,g=>g.phase='draw',g=>g.players[0].temporary=true);
});
test('exhaustion settles exactly once and requires coherent history',()=>{
  const g=game();
  while(g.phase!=='result'){
    G.discard(g,g.players[g.turn].hand.at(-1));G.resolve(g,null,false,()=>null);
  }
  valid(g);
  invalid(g,x=>delete x.result,x=>x.result.winner=5,x=>x.history.pop(),x=>x.result.ready=[],
    x=>x.history.at(-1).scores[0]+=100);
});
test('winning results retain payment data and valid seats',()=>{
  const g=robbery();G.kan(g,0);G.resolve(g,G.reactions(g,0)[0]);
  valid(g);
  invalid(g,x=>x.result.winners=[0,0],x=>delete x.result.score.payment,
    x=>x.result.awards[0].charges[3]+=100,x=>x.result.awards[0].i=4,x=>x.result.bankrupt=[-1]);
});
function recorded(){
  const g=game();
  const replay=require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('./replay'),'utf8')+'\nReplay',{Match:G});
  replay.capture(g);
  return structuredClone(g);
}
test('active recording requires packed seat data and valid frame references',()=>{
  const g=recorded();valid(g);
  invalid(g,x=>x.recording.frames=[],x=>x.recording.seats.pop(),
    x=>x.recording.frames[0][13][2]=99,x=>x.recording.seats[0][0][0]='!');
});
test('recording must agree with current phase, wall, indicators and scores',()=>{
  invalid(recorded(),g=>g.recording.frames[0][1]='react',g=>g.recording.frames[0][2]--,
    g=>g.recording.frames[0][5][0]++,g=>g.recording.deal.dead='',
    g=>g.recording.frames[0][3]='',g=>g.botSeed=-1);
});
test('older matches omit optional rules, seeds, sources and replay metadata',()=>{
  const g=claimed();
  for(const k of ['recording','rules','preferences','styles','difficulty','notes','botSeed'])delete g[k];
  for(const p of g.players)delete p.sources;
  valid(g);
});

test('portable match v1 contains only the match, format, timestamp and version',()=>{
  const g=game(),copy=structuredClone(g),text=B.encodeMatch(g),doc=JSON.parse(text);
  assert.deepEqual(Object.keys(doc).sort(),['created','format','match','version']);
  assert.equal(doc.format,'riichi-lab-match');assert.equal(doc.version,1);
  assert.ok(Number.isFinite(Date.parse(doc.created)));
  assert.deepEqual(B.decodeMatch(text).match,g);
  assert.deepEqual(g,copy);
});
test('match files and profile backups cannot be mistaken for each other',()=>{
  const g=game(),text=B.encodeMatch(g);
  assert.throws(()=>B.decode(text));
  assert.throws(()=>B.decodeMatch(B.encode({...data,match:g})));
  for(const patch of [{version:2},{version:'1'},{created:'bad'},{format:'other'},{match:null},{data}]){
    assert.throws(()=>B.decodeMatch(JSON.stringify({...JSON.parse(text),...patch})));
  }
});
test('match import rejects unsafe history, dangerous keys and oversized input',()=>{
  const doc=JSON.parse(B.encodeMatch(game()));
  for(const patch of [{history:[{round:'<script>',winner:null,scores:doc.match.scores}]},{constructor:7},{log:['<img>']}]){
    assert.throws(()=>B.decodeMatch(JSON.stringify({...doc,match:{...doc.match,...patch}})));
  }
  assert.throws(()=>B.decodeMatch(' '.repeat(16*1024*1024)+JSON.stringify(doc)));
});
test('match import applies physical, score and replay checks before use',()=>{
  const text=B.encodeMatch(recorded());
  for(const change of [g=>g.wall.pop(),g=>g.scores[0]++,g=>g.recording.frames[0][13][0]=99]){
    const doc=JSON.parse(text);change(doc.match);
    assert.throws(()=>B.decodeMatch(JSON.stringify(doc)));
  }
  assert.throws(()=>B.encodeMatch({}));
});
test('pending riichi and concealed robbery resume without resolving or advancing',()=>{
  const g=robbery();G.kan(g,0);
  for(const table of [declared(),g]){
    const doc=JSON.parse(B.encodeMatch(table));
    assert.deepEqual(B.decodeMatch(JSON.stringify(doc)).match,doc.match);
    delete doc.match.last;
    assert.throws(()=>B.decodeMatch(JSON.stringify(doc)));
  }
});
test('portable files preserve between-hand results and optional legacy fields',()=>{
  const g=robbery();G.kan(g,0);G.resolve(g,G.reactions(g,0)[0]);
  delete g.rules;delete g.styles;delete g.recording;
  const text=B.encodeMatch(g);
  assert.deepEqual(B.decodeMatch(text).match,JSON.parse(text).match);
});
