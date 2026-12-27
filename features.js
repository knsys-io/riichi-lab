const M=require('./engine'),Decision=require('./decision'),PuzzleBank=require('./puzzles'),CommunityBank=require('./community');
const W=require('node:vm').runInNewContext(require('fs').readFileSync('wwyd.js','utf8')+'\nWWYD',{M,Decision,PuzzleBank,CommunityBank,seats:[0,1,2],river:()=>({river:[]})});
const fs=require('node:fs');

fs.mkdirSync('tmp',{recursive:true});
const data=[],report={};
for(const [j,bank] of [PuzzleBank[0],PuzzleBank[1],...CommunityBank].entries()){
  bank.forEach((q,index)=>{
    if(q.calls||q.kan||q.answer==='?'||q.answer==='+')return;
    const {s,opts,answers}=W.solve(q);
    for(const r of opts)r.plan.rating-=r.plan.adjustment||0;
    const rows=M.rank(opts,'Balanced',false),top=rows[0],group=['Efficiency','Chiba','Uzaku','Nanikiru','mjg'][j];
    const rank=rows.find(r=>answers.includes(r.tile));
    const diff=rank.shanten-top.shanten;
    const reason=answers.includes(top.tile)?'match':diff?'distance':rank.ukeire<top.ukeire?'narrower':rank.ukeire>top.ukeire?'wider':'tie';
    const stats=report[group]??={}; stats[reason]=(stats[reason]||0)+1;
    const set=rows.filter(r=>r.shanten===top.shanten&&!r.plan.dead);
    data.push({group,id:q.id,stage:Math.min(2,top.shanten),train:(j===2||j===3)&&index%5!==0,
      rows:set.map(r=>({base:r.plan.rating,correct:answers.includes(r.tile),x:Decision.signals(r,s.hand,!s.melds.length)}))});
  });
}
console.log(report);
fs.writeFileSync('tmp/features.json',JSON.stringify(data));
