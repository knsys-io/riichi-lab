const test=require('node:test'),assert=require('node:assert/strict'),R=require('./ranks');
test('existing history counts once and challenge evidence gates promotions',()=>{
  const d={stats:{efficiency:{right:4},score:{right:30}},wwydStats:{right:1},results:[{calls:[2,3]}],
    advanced:{call:[true,false,true]},defense:{0:{right:3},table:{right:20}}};
  R.init(d);R.init(d);
  assert.equal(d.mastery.speed.wins,5);
  assert.equal(d.mastery.speed.level,1);
  assert.equal(d.mastery.call.wins,4);
  assert.equal(d.mastery.defense.wins,3);
  assert.equal(d.mastery.score.level,1);
  for(const ok of [false,true,true,true,true])R.add(d,'score',ok,true);
  assert.equal(d.mastery.score.level,2);
  R.add(d,'score',true,true);
  assert.equal(d.mastery.score.level,3);
  for(let i=0;i<7;i++)R.add(d,'score',false,true);
  assert.equal(d.mastery.score.level,3);
  d.results.push({calls:[1,2]});
  R.matches(d);R.matches(d);
  assert.equal(d.mastery.call.level,1);
  assert.equal(d.mastery.call.wins,5);
});
