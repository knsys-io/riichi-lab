const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./engine'),Match=require('./match'),vm=require('node:vm'),fs=require('node:fs');
const ctx={M,Match,saved:{},format:a=>a.map(M.code).join('')};
const load=k=>vm.runInNewContext(fs.readFileSync(k.toLowerCase()+'.js','utf8')+'\n'+k,ctx);
const A=load('Advanced'),D=load('Defense');
function rand(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
test('defense exercises have distinct choices and correct river clues',()=>{
  const random=rand(918);
  for(let i=0;i<6;i++)for(let n=0;n<150;n++){
    const q=D.exercise(i,random);
    assert.equal(q.options.length,new Set(q.options).size);
    assert.ok(q.options.includes(q.key));
    const visible=M.counts(q.lines.flatMap(x=>x[1]));
    if(i===0||i===4)for(const x of q.options)assert.equal(q.lines.slice(0,i?2:1).every(([,river])=>river.includes(x)),x===q.key);
    if(i===1)for(const x of q.options)assert.equal(M.risk(x,{river:q.lines[0][1]},visible).reason==='Suji',x===q.key);
    if(i===2)assert.equal(Math.max(...visible),q.key==='Kabe'?4:3);
  }
});
test('one chance is a weaker clue than a wall and never guarantees safety',()=>{
  const score=n=>M.risk(0,{river:[]},M.counts(Array(n).fill(1))).value;
  assert.ok(score(4)>0&&score(4)<score(3)&&score(3)<score(2));
});
test('simulator recommends all plans, grades its own move and ignores concealed hands',()=>{
  const plans=new Set();
  for(const seed of [402,403,404]){
    const {g,rows}=A.simulate('pressure',rand(seed)),d=D.judge(g,rows);
    plans.add(d.plan);
    assert.ok(d.threats.length);
    assert.ok(d.accepts(d.best));
    if(d.plan===1)assert.ok(d.danger(d.best)<d.danger(d.attack)&&d.best.shanten===d.attack.shanten);
    if(d.plan===2)assert.equal(d.danger(d.best),Math.min(...rows.map(d.danger)));
    for(const p of g.players.slice(1))p.hand=[];
    const again=D.judge(g,Match.analyze(g,0));
    assert.equal(again.plan,d.plan);
    assert.equal(again.best.tile,d.best.tile);
  }
  assert.equal(plans.size,3);
});
