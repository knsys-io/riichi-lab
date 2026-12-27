const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./engine'),Match=require('./match'),vm=require('node:vm'),fs=require('node:fs');
const tile=(x,c='')=>'<i class="'+c+'">'+M.code(x)+'</i>';
const env={M,Match,Report:require("./report"),format:a=>a.map(M.code).join(''),tile,tiles:a=>a.map(t=>tile(t)).join(''),number:String,btn:()=>'',saved:{}};
const load=(file,id)=>vm.runInNewContext(fs.readFileSync(file,'utf8')+'\n'+id,env);
const Felt=load('felt.js','Felt'),Replay=load('replay.js','Replay');
test('rendering hides opponent hands and shows rotated riichi discards',()=>{
  const g=Match.create();
  g.players[1].river=[1,2,3,4,5,6,7];
  g.players[1].declared=2;g.players[1].riichi=true;
  const html=Felt.board(g,'Your turn');
  assert.match(html,/cross-tile reach/);
  assert.equal(html.match(/tile-back/g).length,39);
  assert.equal(html.match(/disc-grid/g).length,4);
  assert.match(Felt.board(g,'Replay',{reveal:true}),/bot-rack/);
  for(const p of g.players.slice(1))p.hand.fill(10);
  assert.equal(Felt.board(g,'Your turn'),html);
});
test('red claimed tiles rotate toward the source seat, including added kan',()=>{
  const group=from=>Felt.meld({melds:[[4,4,34]],sources:[{from,tile:34}],concealedKans:[]},0,0);
  for(const [from,index] of [[3,0],[2,1],[1,2]]){
    assert.equal(group(from).split('cross-tile')[0].split('<i ').length-1,index);
    assert.match(group(from),/cross-tile"><i class="">0m/);
  }
  const old=Felt.meld({melds:[[4,4,34]],concealedKans:[]},0,0);
  assert.doesNotMatch(old,/cross-tile/);
});
test('added kan preserves the original pon in earlier replay frames',()=>{
  const g=Match.create(),p=g.players[0];
  p.melds=[[4,4,34]];p.sources=[{from:3,tile:34}];p.hand=M.parse('123p123s789s15m');
  for(const other of g.players.slice(1))other.hand=M.parse('149m147p147s1234z');
  Replay.capture(g);
  Match.kan(g,4);Match.resolve(g);Replay.capture(g);
  const first=Replay.restore(g.recording,0),after=Replay.restore(g.recording,1);
  assert.doesNotMatch(Felt.meld(first.players[0],0,0),/stacked/);
  assert.match(Felt.meld(after.players[0],0,0),/stacked/);
});
