const M=require('./engine'),Decision=require('./decision'),PuzzleBank=require('./puzzles'),CommunityBank=require('./community');
const W=require('node:vm').runInNewContext(require('fs').readFileSync('wwyd.js','utf8')+'\nWWYD',{M,Decision,PuzzleBank,CommunityBank,seats:[0,1,2],river:()=>({river:[]})});
const fs=require('node:fs');
let ranked;
const report=[['Collection','Puzzle','Coach','Reference','Coach shanten','Reference shanten','Coach copies','Reference copies','Lost draws','Gained draws','Review','Rationale']];
const results={total:0,excluded:0,groups:{}};
function score(label,q,bank,index,best,answers,covered=true){
  const group=results.groups[label]??={n:0,right:0,missing:0,diffs:[]};
  if(!covered){group.missing++;return;}
  group.n++;
  if(answers.includes(best))group.right++;
  else {
    const a=ranked[0],b=ranked.find(r=>answers.includes(M.code(r.tile))),d=Decision.backfire(a,b);
    const reason=!b?'Unmapped reference':a.plan.rating-b.plan.rating<1.5?'Close scores':a.shanten!==b.shanten?'Shanten trade-off':a.ukeire!==b.ukeire?'Acceptance trade-off':'Same speed';
    group.diffs.push([bank,index,q.id,best,answers.join('/'),reason]);
    report.push([label,q.id,best,answers.join('/'),a.shanten,b?.shanten,a.ukeire,b?.ukeire,d?.loss,d?.gain,reason,b?Decision.compare(a,b):'']);
  }
}
for(const [j,bank] of [PuzzleBank[0],PuzzleBank[1],...CommunityBank].entries()){
  bank.forEach((q,index)=>{
    results.total++;
    if(q.calls||q.kan||q.answer==='?'||q.answer==='+'){results.excluded++;return;}
    const {opts,answers}=W.solve(q);
    ranked=M.rank(opts,'Balanced',false);const choice=M.code(ranked[0].tile);
    const record=(name,answers,covered)=>score(name,q,j<2?j:j+1,index,choice,answers,covered);
    record(['Tile Efficiency','Riichi Book I','Uzaku','Nanikiru','/mjg/'][j],answers.map(M.code));
    for(const [label,rows] of [['NAGA',q.naga],['Epsilon Prism',q.ep]])if(rows){
      const top=Math.max(...rows.map(r=>r[1]));
      record(label,rows.filter(r=>r[1]===top).map(r=>M.modelCode(r[0])),rows.some(r=>M.modelCode(r[0])===choice));
    }
  });
}
console.log(results.total,results.excluded);
for(const [name,g] of Object.entries(results.groups))console.log(name,g.right,g.n,g.missing);
if(process.argv.includes('--save'))fs.writeFileSync('disagreements.csv','\ufeff'+report.map(row=>row.map(x=>JSON.stringify(String(x??''))).join(',')).join('\r\n'));
if(process.argv.includes('--save'))fs.writeFileSync('bench-data.js','const BenchData='+JSON.stringify(results)+';\n');

