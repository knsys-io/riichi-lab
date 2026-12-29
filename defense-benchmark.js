// Node-only synthetic public positions. No puzzle answers or private opponents.
'use strict';
const {createHash}=require('node:crypto');
const M=require('./engine');
const Decision=require('./decision');
const {canonical,knownHands}=require('./heldout');

const seed=0xd3f170;
const categories=Object.freeze(['multi','flush','river','scarcity','placement','conflict']);
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const suit=t=>Math.floor(M.base(t)/9);
const contains=(tiles,t)=>tiles.some(x=>M.base(x)===M.base(t));
const threats=s=>s.opponents.filter(o=>o.riichi||o.melds.length>=2);
const safe=(t,o)=>contains(o.river,t)||(o.riichi&&contains(o.passed,t));

function generate(initial=seed,selection='dev'){
  if(!['dev','reserved','all'].includes(selection))throw Error('Use dev, reserved or all');
  if(!Number.isInteger(initial)||initial<0||initial>0xffffffff)throw Error('Expected uint32 seed');
  let rng=initial;
  const rand=n=>Math.floor((rng=(Math.imul(rng,1664525)+1013904223)>>>0)*n/4294967296);
  const seen=knownHands(),cases=[];
  // Allocate individual physical tiles, including called discards exactly once.
  function build(category,i,include){
    const wall=M.wall(true);
    function take(type){
      const j=type===undefined?rand(wall.length):wall.findIndex(t=>M.base(t)===type);
      return j<0?null:wall.splice(j,1)[0];
    }
    const open=category==='flush',late=category==='placement';
    const multiple=category==='multi'||category==='conflict';
    const n=late?15+rand(2):8+rand(7);
    const opponents=[29,30,27].map(seat=>({seat,river:Array(n+Number(seat===27)),passed:[],melds:[],riichi:false}));
    const [west,north,east]=opponents,own=Array(n);
    const called=[];
    if(open){
      const color=rand(3)*9;
      for(const turn of [1,4]){
        const start=color+rand(7),group=[start,start+1,start+2].map(t=>take(t));
        west.melds.push(group);
        own[turn]=group[rand(3)];
        called.push(turn);
      }
    }else{
      west.riichi=true;
      north.riichi=multiple;
      east.riichi=category==='multi'&&i%2===1;
    }
    // Mix structured starts and broken shapes without selecting on engine picks.
    const hand=[];
    for(let j=0;j<1+i%3;j++){
      const start=9*rand(3)+rand(7);
      for(let d=0;d<3;d++)hand.push(take(start+d));
    }
    while(hand.length<14)hand.push(take());
    if(hand.includes(null))return;
    const distance=M.distance(M.counts(hand));
    if(distance<0||distance>3)return;
    const key=canonical(hand);
    if(seen.has(key))return;
    const types=[...new Set(hand.map(M.base))];
    const choose=fn=>{const a=types.filter(fn);return a[rand(a.length)];};
    const flank=t=>t<27&&(t%9<3||t%9>5);
    let probe;
    if(multiple){
      const a=choose(()=>true),b=choose(t=>t!==a);
      west.river[0]=take(a);
      north.river[0]=take(category==='multi'?a:b);
      if(east.riichi)east.river[0]=take(a);
      probe={a,b};
    }else if(category==='river'){
      const t=choose(flank),other=choose(x=>x!==t);
      if(t===undefined||other===undefined)return;
      const marker=t+(t%9<3?3:-3);
      west.river[0]=take(marker);
      if(i%2)north.river[n-1]=take(other);
      else west.river[1]=take(other);
      probe={t,marker,other};
    }else if(category==='scarcity'){
      const honor=i%2===1,t=choose(honor?x=>x>=27:flank);
      if(t===undefined)return;
      const marker=honor?t:t+(t%9<3?1:-1);
      const copies=honor?1+Math.floor(i/2)%4:4;
      const need=copies-hand.filter(x=>M.base(x)===marker).length;
      if(need<0)return;
      for(let j=0;j<need;j++)(j%2?east.river:own)[Math.floor(j/2)]=take(marker);
      probe={t,marker,copies};
    }
    for(const river of [own,...opponents.map(o=>o.river)]){
      if(river.includes(null))return;
      for(let j=0;j<river.length;j++){
        if(river[j]!==undefined)continue;
        if(open&&river===west.river){
          const off=wall.filter(x=>suit(x)!==suit(west.melds[0][0]));
          river[j]=take(M.base(off[rand(off.length)]));
        }else river[j]=take();
      }
    }
    // Each threat declared on their latest discard, in West, North, East order.
    const last=opponents.map(o=>o.river.at(-1));
    opponents.forEach((o,j)=>{if(o.riichi)o.passed=last.slice(j+1);});
    const sticks=opponents.filter(o=>o.riichi).length;
    // Advance the shared seed and rejection checks for skipped slots.
    // Do not assemble, clone or evaluate their positions.
    const indicator=take();
    if(category==='scarcity'&&(safe(probe.t,west)||
       4-wall.filter(t=>M.base(t)===probe.marker).length!==probe.copies))return;
    if(category==='conflict'&&types.some(t=>safe(t,west)&&safe(t,north)))return;
    if(category==='river'&&(safe(probe.t,west)||i%2&&contains(west.river,probe.other)))return;
    if(open){
      const color=suit(west.melds[0][0]);
      if(!types.some(t=>suit(t)===color)||!types.some(t=>t<27&&suit(t)!==color&&!safe(t,west)))return;
    }
    seen.add(key);
    if(!include)return true;
    const s={hand,own,opponents,seat:28,round:late?28:27,aka:true,melds:[],indicators:[indicator],
      extra:west.melds.flat(),rivers:own.filter((_,j)=>!called.includes(j)).concat(opponents.flatMap(o=>o.river)),
      remaining:68-4*n+called.length,final:late,sticks,honba:0,
      scores:[25000,...opponents.map(o=>25000-1000*Number(o.riichi))]};
    return {state:s,probe};
  }
  for(const category of categories){
    const paired=category==='placement';
    for(let i=0;i<(paired?25:50);i++){
      const split=i%5===0?'reserved':'dev',include=selection==='all'||selection===split;
      let board;
      for(let tries=0;tries<2000&&!board;tries++)board=build(category,i,include);
      if(!board)throw Error('Could not fill '+category+' '+i);
      if(!include)continue;
      for(const role of paired?['lead','last']:['normal']){
        const state=structuredClone(board.state);
        if(paired)state.scores=role==='lead'?[27000,24800,22800,24400]:[22800,24800,27000,24400];
        cases.push({id:[category,i,role].join('/'),category,split,role,state,probe:board.probe});
      }
    }
  }
  return cases;
}

// Count unseen one- and two-tile supports for an ordinary wait. This proxy
// deliberately does not read engine risk scores, fitted values or coach ranks.
function support(tile,o,visible){
  const t=M.base(tile);
  if(safe(t,o))return 0;
  const unseen=x=>4-visible[x];
  const u=unseen(t);
  let count=u+u*(u-1)/2; // tanki and shanpon
  if(t>=27)return count;
  for(let lo=t-2;lo<=t;lo++){
    if(lo<0||lo+2>=27||suit(lo)!==suit(t)||suit(lo+2)!==suit(t))continue;
    // A two-sided wait is furiten if its opposite end is safe.
    const other=t===lo?t+3:t===lo+2?t-3:null;
    if(other!==null&&other>=0&&other<27&&suit(other)===suit(t)&&safe(other,o))continue;
    const [a,b]=[lo,lo+1,lo+2].filter(x=>x!==t);
    count+=unseen(a)*unseen(b);
  }
  return count;
}
function reference(s,rows){
  const visible=M.visibility(s),active=threats(s);
  return rows.map(({tile,shanten,ukeire,furiten,bonus})=>{
    const exposure=active.reduce((sum,o)=>{
      const off=o.melds.length>=2&&M.base(tile)<27&&suit(tile)!==suit(o.melds[0][0]);
      return sum+support(tile,o,visible)*(o.seat===27?1.5:1)*(off ? 0.5 : 1);
    },0);
    return {tile,shanten,ukeire,furiten,bonus,exposure,covered:active.every(o=>safe(tile,o))};
  });
}
function audit(rows,tile,last){
  const pick=rows.find(r=>r.tile===tile);
  if(!pick)throw Error('Engine returned an unavailable tile');
  const best=Math.min(...rows.map(r=>r.shanten));
  const live=rows.filter(r=>r.shanten===best&&r.ukeire>0);
  const pool=last&&live.length?live:rows;
  const minimum=Math.min(...pool.map(r=>r.exposure));
  const opportunity=rows.some(r=>r.covered);
  // Avoidable only when a less exposed cut preserves basic offensive options.
  const peers=rows.filter(r=>r.shanten===pick.shanten&&r.ukeire>=pick.ukeire&&
    r.bonus<=pick.bonus&&Number(r.furiten)<=Number(pick.furiten));
  const excess=pick.exposure-Math.min(...peers.map(r=>r.exposure));
  const fold=live.some(r=>r.shanten<pick.shanten&&(last||r.exposure<=pick.exposure));
  return {opportunity,violation:opportunity&&!pick.covered,excess,
    agreement:pool.includes(pick)&&pick.exposure===minimum,fold};
}
function evaluate(position){
  const s=position.state,rows=M.analyze(s),labels=reference(s,rows);
  const evaluated=Decision.evaluate(s,rows);
  const last=s.final&&s.scores.slice(1).every(score=>score>s.scores[0]);
  const out={};
  for(const mode of ['Balanced','Defense']){
    const tile=M.rank(evaluated,mode)[0].tile;
    out[mode]={tile,...audit(labels,tile,last)};
  }
  return out;
}
function summarize(cases){
  if(!cases.length)throw Error('Empty benchmark');
  const samples=cases.map(p=>({category:p.category,id:p.id,picks:evaluate(p)}));
  function totals(list){
    const result={positions:list.length};
    for(const mode of ['Balanced','Defense']){
      const picks=list.map(x=>x.picks[mode]);
      result[mode]={
        safeOptions:picks.filter(p=>p.opportunity).length,
        safetyViolations:picks.filter(p=>p.violation).length,
        avoidableDanger:picks.filter(p=>p.excess>0).length,
        excessUnits:picks.reduce((sum,p)=>sum+p.excess,0),
        agreement:picks.filter(p=>p.agreement).length,
        unnecessaryFolds:picks.filter(p=>p.fold).length
      };
    }
    return result;
  }
  const placement=samples.filter(x=>x.category==='placement');
  const lead=placement.filter((_,i)=>i%2===0),last=placement.filter((_,i)=>i%2===1);
  const changed=mode=>lead.filter((p,i)=>p.picks[mode].tile!==last[i].picks[mode].tile).length;
  return {placement:{lead:totals(lead),last:totals(last),changed:{Balanced:changed('Balanced'),Defense:changed('Defense')}},
    positionsHash:digest(cases),resultsHash:digest(samples),total:totals(samples),
    categories:Object.fromEntries(categories.map(k=>[k,totals(samples.filter(x=>x.category===k))]))};
}
// Frozen 3.3 protocol. The reference and engine are independent of these
// acceptance checks. Never use the historical outcomes to select a discard.
// Balanced: +1 once for a safe flush peer less than one unit behind.
// Defense: <=8 draws, +5/+15 danger ceilings relative to the original minimum.
function checkInputs(split,cases){
  if(split!=='dev'&&split!=='reserved')throw Error('Choose dev or reserved separately');
  const baseline=require('./defense-baselines.json');
  if(seed!==baseline.seed||cases.length!==baseline[split].total.positions||
     cases.some(p=>p.split!==split)||digest(cases)!==baseline[split].positionsHash)
    throw Error('Frozen '+split+' input mismatch. Stop before ranking.');
}
function benchmark(split='dev'){
  if(split!=='dev'&&split!=='reserved')throw Error('Choose dev or reserved separately');
  const cases=generate(seed,split);
  checkInputs(split,cases);
  return {version:1,engine:'3.3',seed,[split]:summarize(cases)};
}
module.exports={checkInputs,generate,seed,categories,digest,safe,threats,support,reference,audit,evaluate,benchmark};
if(require.main===module)console.log(JSON.stringify(benchmark(process.argv[2]),null,2));
