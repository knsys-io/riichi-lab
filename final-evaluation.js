// Single-use release tool. Normal verification reads only the stored result.
const fs=require('node:fs'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {label}=require('./reference-policy');
const H=require('./heldout'),M=require('./engine');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const digest=path=>hash(fs.readFileSync(path,'utf8').replace(/\r\n/g,'\n'));
const file='engine-3.2-final.json';
const quotas={shape:30,efficiency:30,value:20,defense:20};
function summarize(rows){
  const groups={};
  for(const [category,count] of Object.entries(quotas)){
    const part=rows.filter(r=>r.category===category);
    assert.equal(part.length,count);
    groups[category]={n:count,right:part.filter(r=>r.answers.includes(r.choice)).length,
      ties:part.filter(r=>r.answers.length>1).length};
  }
  assert.equal(rows.length,100);
  return {n:100,right:rows.filter(r=>r.answers.includes(r.choice)).length,groups};
}
function run(){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  assert.ok(!fs.existsSync(file),'Reserved evaluation already recorded');
  assert.equal(git('status','--porcelain'),'','Commit the protocol before evaluation');
  const protocol=git('rev-parse','HEAD');
  const files=['EVALUATION.md','reference-policy.js','final-evaluation.js','heldout.js',
    'decision.js','weights.js','score.js','engine.js','shapes.js','community.js','puzzles.js'];
  const hashes=Object.fromEntries(files.map(name=>[name,digest(name)]));
  const fd=fs.openSync(file,'wx');
  try{
    const seen=H.knownHands();
    const cases=H.generate().filter(x=>x.split==='final');
    assert.equal(cases.length,100);
    const labels=cases.map(position=>{
      const {category,index,state}=position;
      assert.equal(index%5,0);
      const key=H.canonical(state.hand);
      assert.ok(!seen.has(key));seen.add(key);
      const result=label(position);
      assert.ok(result.answers.length&&result.answers.every(x=>state.hand.includes(x)));
      return {category,index,input:hash(JSON.stringify(state)),...result};
    });
    // Seal every label before asking the coach for its first recommendation.
    const labelHash=hash(JSON.stringify(labels));
    const D=require('./decision');
    const rows=labels.map((row,i)=>{
      const state=structuredClone(cases[i].state);
      const choice=M.rank(D.evaluate(state),'Balanced',false)[0].tile;
      assert.ok(cases[i].state.hand.includes(choice));
      return {...row,choice};
    });
    const summary=summarize(rows);
    const record={protocol,hashes,labelHash,summary,rows};
    fs.writeFileSync(fd,JSON.stringify(record,null,2)+'\n');
    console.log(JSON.stringify(summary));
  }finally{fs.closeSync(fd);}
}
module.exports={hash,digest,summarize};
if(require.main===module){
  if(process.argv[2]!=='--record')throw Error('Single-use release evaluation requires --record');
  run();
}
