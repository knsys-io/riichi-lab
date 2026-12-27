const test=require('node:test'),assert=require('node:assert/strict');
const G=require('./match'),D=require('./decision'),M=require('./engine');
test('six-block search and two pair shapes preserve disjoint sets',()=>{
 const inv=D.inventory(M.parse('12345m45678p3366s'));
 assert.equal(inv.blocks,6); assert.equal(inv.pairs,2);assert.equal(inv.sets,2);
 assert.equal(D.inventory(M.parse('234m345p45s77s'),[[27,27,27]]).blocks,5);
});
test('opponent pressure comes from public routes and visible bonuses only',()=>{
 const g=G.create(8,()=>.42,true,3);
 g.players[1].melds=[M.parse('123m'),M.parse('456m'),M.parse('555z')];
 const t=G.readTable(g,0);assert.equal(t.danger,true);
 assert.equal(t.opponents[0].flush,0);assert.equal(t.opponents[0].yakuhai,1);
 g.players[1].hand=[];g.wall.reverse();
 assert.deepEqual(G.readTable(g,0),t);
});
test('expert placement takes precedence over aggressive declaration, unaffected by hidden tiles',()=>{
 const g=G.create(8,()=>.42,false,3,[1,2,3]);
 g.round=7;g.turn=1;g.players[1].hand=M.parse('234456m345p45s66p1z');g.dead[4]=33;
 g.scores=[21000,33000,22000,24000];
 const plan=()=>G.botPlan(g,1,G.analyze(g,1));
 const first=plan();assert.equal(first.declare,false);assert.ok(first.r.plan.wait.silentRon);
 g.players[0].hand=g.wall.slice(0,13);g.wall.reverse();assert.deepEqual(plan(),first);
});
test('value mode prefers keeping bonuses among live options',()=>{
 const a={tile:0,shanten:1,ukeire:12,plan:{valueRating:4}},b={tile:1,shanten:1,ukeire:10,plan:{valueRating:9}};
 assert.equal(M.rank([a,b],'Value')[0],b);
 assert.equal(M.rank([a,b],'Efficiency')[0],a);
});
