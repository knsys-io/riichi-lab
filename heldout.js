// Offline research only. The published puzzle collections are development data.
// Run node heldout.js --generate > tmp/hands.json to export the seeded positions.
const M=require('./engine');
const Decision=require('./decision');
const crypto=require('node:crypto');
const banks=[...require('./puzzles').slice(0,2),...require('./community')];
const names=['Tile Efficiency','Riichi Book I','Uzaku','Nanikiru','/mjg/'];

function canonical(hand){
  // Counts collapse red fives. Permute entire numbered suits, never honor ranks.
  const c=M.counts(typeof hand==='string'?M.parse(hand):hand);
  return [0,9,18].map(i=>c.slice(i,i+9).join('')).sort().join('/')+'#'+c.slice(27).join('');
}

const eligible=q=>!q.calls&&!q.kan&&q.answer!=='?'&&q.answer!=='+';
const fitting=(bank,index)=>(bank===2||bank===3)&&index%5!==0;
function partition(collections=banks){
  const fit=new Set(),seen=new Set(),development=new Set();
  // Match features.js before filtering for comparable candidates. Keep the
  // original bank index even when a preceding entry is excluded.
  for(const j of [2,3])collections[j].forEach((q,i)=>{
    if(eligible(q)&&fitting(j,i))fit.add(canonical(q.h));
  });
  const counts={excluded:0,fitting:0,overlap:0,duplicate:0};
  for(const j of [2,3,4,0,1])collections[j].forEach((q,i)=>{
    if(!eligible(q)){counts.excluded++;return;}
    if(fitting(j,i)){counts.fitting++;return;}
    const key=canonical(q.h);
    if(fit.has(key)){counts.overlap++;return;}
    if(seen.has(key)){counts.duplicate++;return;}
    seen.add(key);
    development.add(j+':'+i);
  });
  return {development,counts};
}

function classify(a,b){
  if(!a||!b)return 'unmapped';
  const diff=Decision.backfire(a,b);
  if(!diff)return 'differentShanten';
  if(diff.loss)return diff.gain?'exchanged':'strictSubset';
  return diff.gain?'strictSuperset':'sameDraws';
}

function model(rows,choice){
  if(!rows?.length)return {answers:[],covered:false};
  const top=Math.max(...rows.map(r=>r[1]));
  return {answers:rows.filter(r=>r[1]===top).map(r=>M.modelCode(r[0])),
    covered:rows.some(r=>M.modelCode(r[0])===choice)};
}

// Missing is distinct from a covered miss. Neither side can gain credit
// from a candidate absent in the opponent model's recorded rows.
function outcome(rows,choice){
  const {answers,covered}=model(rows,choice);
  return covered?answers.includes(choice):null;
}
function paired(before,after){
  if(before.length!==after.length)throw Error('Mismatched benchmark lengths');
  const p={n:0,before:0,after:0,gains:0,losses:0,added:0,dropped:0,missing:0};
  for(let i=0;i<before.length;i++){
    const a=before[i],b=after[i];
    if(a===null||b===null){
      if(a===b)p.missing++;else if(a===null)p.added++;else p.dropped++;
      continue;
    }
    p.n++;p.before+=Number(a);p.after+=Number(b);
    if(a!==b)p[b?'gains':'losses']++;
  }
  return p;
}

// Frozen physical discard codes in Uzaku then Nanikiru order, from the
// tagged Balanced engines. Refuse comparisons after data or order changes.
function baselines(questions,reference=require('./heldout-baselines.json')){
  const digest=crypto.createHash('sha256').update(JSON.stringify(questions)).digest('hex');
  if(digest!==reference.sha256)throw Error('Epsilon Prism corpus changed. Review the frozen baselines.');
  return Object.entries(reference.cuts).map(([version,cuts])=>{
    if(cuts.length!==questions.length)throw Error('Incomplete baseline '+version);
    return [version,questions.map((q,i)=>{
      if(!M.parse(q.h).map(M.code).includes(cuts[i]))throw Error('Invalid baseline discard '+version+' '+q.id);
      return outcome(q.ep,cuts[i]);
    })];
  });
}

const seed32=0x320a11;
const quotas={shape:150,efficiency:150,value:100,defense:100};
function knownHands(){
  const keys=new Set();
  for(const q of banks.flat()){
    keys.add(canonical(q.h));
    if(q.meld)keys.add(canonical(q.h+q.meld));
  }
  return keys;
}

// Produce inputs only. An independent evaluator must supply strategic labels.
// Every fifth accepted position in each category is reserved for final use.
function generate(seed=seed32,sizes=quotas){
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Expected a uint32 seed');
  let state=seed;
  const rand=n=>Math.floor((state=(Math.imul(state,1664525)+1013904223)>>>0)*n/4294967296);
  const seen=knownHands(),positions=[];
  for(const category of Object.keys(quotas)){
    const count=sizes[category]??0;
    if(!Number.isInteger(count)||count<0||count>quotas[category])throw Error('Invalid quota');
    let tries=0;
    for(let i=0;i<count;){
      if(++tries>100000)throw Error('Could not fill '+category+' quota');
      const wall=M.wall(true);
      const draw=()=>wall.splice(rand(wall.length),1)[0];
      const hand=Array.from({length:14},draw),indicators=[draw()];
      const distance=M.distance(M.counts(hand));
      if(distance<0||distance>3)continue;
      if(category==='shape'&&distance<2)continue;
      if(category==='efficiency'&&(distance<1||distance>2))continue;
      if(category==='value'&&!hand.some(t=>M.red(t)||M.base(t)===M.dora(indicators[0])))continue;
      const key=canonical(hand);
      if(seen.has(key))continue;
      seen.add(key);
      const defense=category==='defense',turns=defense?10:0;
      const river=()=>Array.from({length:turns},draw);
      const s={hand,indicators,aka:true,seat:28,round:defense?28:27,own:river(),melds:[],extra:[],
        opponents:[29,30,27].map((seat,j)=>({seat,river:river(),riichi:defense&&j===2})),
        remaining:69-4*turns,final:defense};
      if(defense)s.scores=i%2?[21000,27000,26000,25000]:[30000,27000,22000,20000];
      positions.push({category,index:i,split:i%5===0?'final':'development',state:s});
      i++;
    }
  }
  return positions;
}
module.exports={banks,names,canonical,eligible,fitting,partition,classify,model,outcome,paired,baselines,knownHands,generate};
if(require.main===module){
  if(process.argv[2]==='--generate')console.log(JSON.stringify({seed:seed32,positions:generate()}));
  else{
    const {counts,development}=partition();
    console.log({...counts,development:development.size});
    console.log('Use --generate to write the 500 seeded inputs to stdout.');
  }
}
