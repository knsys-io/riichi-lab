const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./simulation'),G=require('./match'),M=require('./engine');
function random(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
test('public samples ignore hidden hands, wall, ura and opponent pass flags',()=>{
 const g=G.create(8,random(8)),before=S.publicFrame(g);
 g.players[1].hand.reverse();g.players[1].temporary=true;g.players[2].locked=true;
 g.wall.reverse();g.dead[9]=5;
 assert.deepEqual(S.publicFrame(g),before);
 const board=S.deal(before,47),copy=structuredClone(board);
 const options=S.moves(g);
 assert.deepEqual(S.play(board,options[0]),S.play(S.deal(S.publicFrame(g),47),options[0]));
 assert.deepEqual(board,copy);
 for(const a of options)assert.ok(Number.isFinite(S.play(board,a).net));
});
test('declared opponents sample tenpai and all 136 physical tiles exactly once',()=>{
 const g=G.create(4,random(4));
 g.players[1].riichi=g.players[3].riichi=true;
 for(let seed=0;seed<32;seed++){
   const b=S.deal(S.publicFrame(g),seed);
   assert.deepEqual([...b.dead,...b.wall,...b.players.flatMap(p=>p.hand)].sort(M.compare),M.wall(true).sort(M.compare));
   for(const i of [1,3])assert.equal(M.distance(M.counts(b.players[i].hand)),0);
   assert.deepEqual(G.indicators(b),G.indicators(g));
 }
});
test('paired margins cancel shared noise and measure the direction of a comparison',()=>{
 const data=[100,-200,300].map(net=>({net,place:0,win:false,ready:true,deal:false}));
 const result=S.summarize(data.map(x=>({...x,net:x.net+400})),data);
 assert.equal(result.error,0);assert.equal(result.delta,400);assert.equal(result.ready,1);
});
test('riichi and silent lines, call and pass lines can be settled',()=>{
 const g=G.create(4,random(17),false);
 g.players[0].hand=M.parse('234456m345p45s66p1z');g.dead[4]=31;
 const choices=S.moves(g).filter(a=>a.tile===27);
 assert.deepEqual(choices.map(a=>a.type).sort(),['Discard','Riichi']);
 const b=S.deal(S.publicFrame(g),19);
 for(const a of choices)assert.ok(S.play(b,a).ready);
 g.phase='react';g.turn=3;g.players[0].hand=M.parse('34m234p678s55p789s');
 g.last={from:3,tile:4};g.players[3].river=[4];
 const set=S.moves(g);
 assert.ok(set.some(a=>a.type==='Chi'));assert.ok(set.some(a=>a.type==='Pass'));
 for(const a of set)assert.ok(Number.isFinite(S.play(S.deal(S.publicFrame(g),6),a).net));
});
