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

function checkTests(summary){
  const c=summary?.counts;
  if(!summary?.success||!Number.isSafeInteger(c?.tests)||c.tests<=0||c.passed!==c.tests||
     ['failed','cancelled','skipped','todo'].some(k=>c[k]!==0)){
    throw Error('Test gate failed: '+JSON.stringify(c??'missing aggregate result'));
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
  let summary;
  for await(const {type,data} of run()){
    if(type==='test:fail')console.error(data.name,data.details.error);
    // Node emits a summary for each file and one for the complete run.
    if(type==='test:summary'&&!data.file)summary=data;
  }
  const total=checkTests(summary);
  console.log(total+'/'+total+' passed. No failed, skipped, cancelled or TODO tests.');
  checkTree(__dirname);
  if(git(__dirname,'rev-parse','HEAD')!==head||git(__dirname,'rev-parse','--abbrev-ref','HEAD')!==branch)
    throw Error('Git revision changed during verification.');
  console.log('Git diff checks passed. Working tree clean. Release ready.');
}

module.exports={checkTree,checkTests};
if(require.main===module)verify().catch(e=>{
  console.error(e.message);
  process.exitCode=1;
});
