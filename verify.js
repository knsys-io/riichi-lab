// Local release checks. Never rebuild, stage, or change the working tree.
const {execFileSync}=require('node:child_process');
const {run}=require('node:test');

function git(root,...args){
  return execFileSync('git',['--no-optional-locks',...args],{cwd:root,encoding:'utf8'}).trimEnd();
}

function checkTree(root){
  git(root,'diff','--check');
  git(root,'diff','--cached','--check');
  const changes=git(root,'status','--porcelain=v1','--untracked-files=all');
  if(changes)throw Error('Working tree is dirty. Review git status.\n'+changes);
}

function progressLine(data,completed){
  const c=data.counts;
  return 'File '+completed+' | '+require('node:path').basename(data.file)+' | '+c.passed+'/'+c.tests+' passed';
}

function checkTests(summary){
  const c=summary?.counts;
  if(!c)throw Error('Missing aggregate test summary. Run node --test to diagnose the test runner.');
  if(!summary.success||!Number.isSafeInteger(c?.tests)||c.tests<=0||c.passed!==c.tests||
     ['failed','cancelled','skipped','todo'].some(k=>c[k]!==0)){
    throw Error('Test gate failed: '+c.passed+'/'+c.tests+' passed, '+
      ['failed','skipped','cancelled','todo'].map(k=>k+'='+c[k]).join(', ')+'. Run node --test for details.');
  }
  return c.tests;
}

async function verify(){
  process.chdir(__dirname);
  const branch=git(__dirname,'rev-parse','--abbrev-ref','HEAD');
  const head=git(__dirname,'rev-parse','HEAD');
  console.log('Riichi Lab release check · '+branch+' · '+head);
  checkTree(__dirname);
  execFileSync(process.execPath,['build.js','--check'],{stdio:'inherit'});
  console.log('Running full test suite...');
  let summary,completed=0;
  const started=Date.now();
  const progress=setInterval(()=>console.log('Still testing | '+completed+' files complete | '+
    Math.round((Date.now()-started)/1000)+'s elapsed'),30000);
  try{
    for await(const {type,data} of run()){
      if(type==='test:fail')console.error('FAIL',data.file||'',data.name,data.details?.error);
      if(type!=='test:summary')continue;
      if(data.file)console.log(progressLine(data,++completed));
      else summary=data;
    }
  }finally{clearInterval(progress);}
  const total=checkTests(summary);
  console.log(total+'/'+total+' passed. No failed, skipped, cancelled or TODO tests.');
  checkTree(__dirname);
  if(git(__dirname,'rev-parse','HEAD')!==head||git(__dirname,'rev-parse','--abbrev-ref','HEAD')!==branch)
    throw Error('Git revision changed during verification.');
  console.log('Git diff checks passed. Working tree clean. Release ready.');
}

module.exports={checkTree,checkTests,progressLine};
if(require.main===module)verify().catch(e=>{
  console.error(e.message);
  process.exitCode=1;
});
