const M=require('./engine'),Decision=require('./decision'),PuzzleBank=require('./puzzles'),CommunityBank=require('./community');
const W=require('node:vm').runInNewContext(require('fs').readFileSync('wwyd.js','utf8')+'\nWWYD',{M,Decision,PuzzleBank,CommunityBank,seats:[0,1,2],river:()=>({river:[]})});
const fs=require('node:fs');
const H=require('./heldout');
const {development}=H.partition();
const validation={n:0,right:0},filtered={n:0,right:0},classes={},strict=[];
const questions=[],outcomes=[];
let ranked;
const report=[['Collection','Puzzle','Coach','Reference','Coach shanten','Reference shanten','Coach copies','Reference copies','Lost draws','Gained draws','Review','Rationale','Draw relationship']];
const results={total:0,excluded:0,groups:{}};
function score(label,q,bank,index,best,answers,covered=true){
  const group=results.groups[label]??={n:0,right:0,missing:0,diffs:[]};
  if(!covered){group.missing++;return;}
  group.n++;
  if(answers.includes(best))group.right++;
  else {
    const a=ranked[0],b=ranked.find(r=>answers.includes(M.code(r.tile))),d=Decision.backfire(a,b);
    const reason=!b?'Unmapped reference':a.plan.rating-b.plan.rating<1.5?'Close scores':a.shanten!==b.shanten?'Shanten trade-off':a.ukeire!==b.ukeire?'Acceptance trade-off':'Same speed';
    const relation=H.classify(a,b);
    if(H.names.includes(label)){
      classes[relation]=(classes[relation]||0)+1;
      if(relation==='strictSubset')strict.push(label+' '+q.id);
    }
    group.diffs.push([bank,index,q.id,best,answers.join('/'),reason]);
    report.push([label,q.id,best,answers.join('/'),a.shanten,b?.shanten,a.ukeire,b?.ukeire,d?.loss,d?.gain,reason,b?Decision.compare(a,b):'',relation]);
  }
}
for(const [j,bank] of H.banks.entries()){
  bank.forEach((q,index)=>{
    results.total++;
    if(!H.eligible(q)){results.excluded++;return;}
    const {opts,answers}=W.solve(q);
    ranked=M.rank(opts,'Balanced',false);const choice=M.code(ranked[0].tile);
    const record=(name,answers,covered)=>score(name,q,j<2?j:j+1,index,choice,answers,covered);
    record(H.names[j],answers.map(M.code));
    const hit=Number(answers.includes(ranked[0].tile));
    if((j===2||j===3)&&!H.fitting(j,index)){validation.n++;validation.right+=hit;}
    if(development.has(j+':'+index)){filtered.n++;filtered.right+=hit;}
    if(q.ep){questions.push(q);outcomes.push(H.outcome(q.ep,choice));}
    for(const [label,rows] of [['NAGA',q.naga],['Epsilon Prism',q.ep]])if(rows){
      const m=H.model(rows,choice);
      record(label,m.answers,m.covered);
    }
  });
}
const comparisons=H.baselines(questions);
// Publish aggregates only. The historical reference is never rerun on refresh.
const finalRecord=require('./engine-3.2-final.json');
results.audit={
  validation,development:filtered,classes,strict,
  paired:Object.fromEntries(comparisons.map(([v,b])=>[v,H.paired(b,outcomes)])),
  engine32:{
    phase2:{source:1009,development:430,mjg:147,epsilon:555},
    phase3:{source:1011,development:432,mjg:149,epsilon:555},
    phase4:{halfFit:{source:985,validation:130,development:419,mjg:147,changed:69},
      boundedActivations:0,adopted:false},
    reserved:{...finalRecord.summary,protocol:finalRecord.protocol,
      note:'Retired synthetic holdout. Exact ties accepted. Two-draw and river policy agreement, not match win rate or expert labels.'}
  }
};
console.log('Reserved validation',validation);
console.log('Deduplicated development',filtered);
console.log('Source disagreement classes',classes,'strict subsets',strict);
for(const [version,baseline] of comparisons){
  const p=H.paired(baseline,outcomes);
  console.log('Epsilon Prism paired',version,p.before+'/'+p.n,'->',p.after+'/'+p.n,
    'gains',p.gains,'losses',p.losses,'coverage added',p.added,'dropped',p.dropped,'missing both',p.missing);
}
console.log(results.total,results.excluded);
for(const [name,g] of Object.entries(results.groups))console.log(name,g.right,g.n,g.missing);
if(process.argv.includes('--save'))fs.writeFileSync('disagreements.csv','\ufeff'+report.map(row=>row.map(x=>JSON.stringify(String(x??''))).join(',')).join('\r\n'));
if(process.argv.includes('--save'))fs.writeFileSync('bench-data.js','const BenchData='+JSON.stringify(results)+';\n');

