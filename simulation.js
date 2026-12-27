// The only input retained from a live game is the player's information set.
const Simulation=((M,G)=>{
  function publicFrame(g){
    const players=g.players.map((p,i)=>({...p,hand:i?[]:p.hand.slice(),temporary:!i&&p.temporary,locked:!i&&p.locked}));
    const {aka,round,firstDealer,lineup,styles,length,honba,turn,phase,sticks,scores,last,banned,called,rob,pending,replacement}=g;
    return structuredClone({rules:g.rules,aka,round,firstDealer,lineup,styles,length,honba,turn,phase,sticks,scores,last,banned,called,rob,pending,replacement,
      players,shown:G.indicators(g),remaining:g.wall.length,unknown:g.unknown||0});
  }
  function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
  function shuffle(a,rand){
    for(let j=a.length-1;j>0;j--){const i=Math.floor(rand()*(j+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  const groups=M.types.flatMap(t=>[[t,t,t],...(t<27&&t%9<7?[[t,t+1,t+2]]:[])]);
  const distance=(p,h=p.hand)=>M.distance(M.counts(h),p.melds.length,M.counts(p.melds.flat()));
  function deal(frame,seed){
    const rand=rng(seed),g=structuredClone(frame),bag=M.wall(!!g.aka);
    const take=t=>{const j=bag.indexOf(t);if(j<0)throw Error('The public tiles exceed the available copies.');bag.splice(j,1);};
    for(const t of g.shown)take(t);
    for(const p of g.players)for(const t of [...p.hand,...p.melds.flat(),...p.river.filter((_,i)=>!p.taken.includes(i))])take(t);
    // The announced tiles still belong to the declarer until ron resolves.
    const pending=g.rob&&g.last.from!==0,concealed=pending&&g.rob==='concealed';
    if(pending)for(let j=0;j<(concealed?4:1);j++)take(g.last.tile);
    shuffle(bag,rand);
    const seats=shuffle([1,2,3],rand).sort((a,b)=>Number(g.players[b].riichi)-Number(g.players[a].riichi));
    for(const i of seats){
      const p=g.players[i],reserved=concealed&&i===g.last.from?Array(3).fill(g.last.tile):[];
      const sets=4-p.melds.length-(reserved.length?1:0);
      const required=sets*3+1;
      // Bias later hands toward developed shapes. Declared hands must be ready.
      const n=p.riichi?sets:Math.min(sets,Math.floor((p.river.length+rand()*6)/6));
      for(let tries=0;tries<50;tries++){
        const pool=bag.slice(),hand=[];
        for(let j=0;j<n;j++){
          const c=M.counts(pool);
          const choices=groups.filter(([a,b,d])=>a===b?c[a]>=3:c[a]&&c[b]&&c[d]);
          if(!choices.length)break;
          for(const t of choices[Math.floor(rand()*choices.length)])hand.push(pool.splice(pool.findIndex(x=>M.base(x)===t),1)[0]);
        }
        if(p.riichi&&sets&&rand()<.65){
          // Replace a complete group and the singleton with a pair plus a live fragment.
          const tail=hand.splice(-3);pool.push(tail.splice(Math.floor(rand()*3),1)[0]);hand.push(...tail);
          const c=M.counts(pool),pairs=M.types.filter(t=>c[t]>=2);
          if(!pairs.length)continue;
          if(pairs.length){
            const x=pairs[Math.floor(rand()*pairs.length)];
            for(let j=0;j<2;j++)hand.push(pool.splice(pool.findIndex(t=>M.base(t)===x),1)[0]);
          }
        }
        while(hand.length<required&&pool.length)hand.push(pool.splice(Math.floor(rand()*pool.length),1)[0]);
        if(hand.length!==required)throw Error('Too few tiles to complete the table.');
        if(p.riichi&&distance(p,hand.concat(reserved))!==0)continue;
        hand.forEach(take);p.hand=hand.concat(reserved);break;
      }
      if(!p.hand.length)throw Error('Could not sample a legal riichi hand.');
    }
    if(pending)g.players[g.last.from].hand.push(g.last.tile);
    shuffle(bag,rand);
    const dead=bag.splice(0,14-g.shown.length);dead.splice(4,0,...g.shown);
    bag.splice(0,g.unknown);
    if(bag.length!==g.remaining)throw Error('The wall count does not match the public position.');
    return Object.assign(g,{wall:bag,dead,kans:Math.max(0,g.shown.length-1),decisions:[],history:[],notes:[],log:[],start:g.scores.slice()});
  }
  function moves(g){
    if(g.phase==='react'){
      const a=G.reactions(g,0);
      return [...a.map(c=>({...c,tile:g.last.tile})),{type:'Pass',tile:g.last.tile}];
    }
    const actions=[];
    const tsumo=G.win(g,0,true)?.valid;
    if(tsumo)actions.push({type:'Tsumo',tile:g.players[0].hand.at(-1)});
    for(const r of G.analyze(g,0)){
      const cut={type:'Discard',tile:r.tile,ready:!r.shanten};
      const reach={...cut,type:'Riichi'};
      if(r.declare&&r.plan.wait.lock)actions.push(reach,cut);
      else {actions.push(cut);if(r.declare)actions.push(reach);}
    }
    return actions.concat(G.kanOptions(g).map(tile=>({type:'Kan',tile})));
  }
  function call(g,i,opts){
    if(!opts.length||opts[0].type==='Ron')return opts[0];
    const p=g.players[i],style=G.styleOf(g,i);
    if(style!==1&&g.players.some(o=>o.riichi))return;
    for(const a of opts){
      if(a.type==='Kan')continue;
      const value=[...p.melds,a.group].some(group=>group.every(t=>t===group[0])&&[31,32,33,27+G.seat(g,i),27+Math.floor(g.round/4)].includes(group[0]));
      const simple=p.hand.concat(p.melds.flat(),g.last.tile).map(M.base).every(t=>t<27&&t%9>0&&t%9<8);
      if(!value&&!(simple&&style!==4&&style!==2))continue;
      const h=p.hand.slice();for(const t of a.tiles)h.splice(h.indexOf(t),1);
      const next=distance({hand:h,melds:p.melds.concat([a.group])});
      if(next<distance(p)||style===3&&next<=1)return a;
    }
  }
  function resolve(g,choice,auto){G.resolve(g,choice,auto,call);}
  function turn(g){
    const i=g.turn,p=g.players[i],h=p.hand,style=G.styleOf(g,i);
    if(!g.called&&distance(p)===-1&&G.win(g,i,true)?.valid){G.finish(g,i,true);return false;}
    if(p.riichi){
      if(G.canRiichiAnkan(g))G.kan(g,h.at(-1));
      else G.discard(g,h.at(-1));
      return true;
    }
    const c=M.counts(h),fixed=M.counts(p.melds.flat()),danger=g.players.filter(o=>o!==p&&o.riichi);
    const bonus=G.indicators(g).map(M.dora);
    const visible=danger.length?M.visibility(G.publicState(g,i)):null;
    let best=-Infinity,cut,n;
    for(const t of new Set(h)){
      const x=M.base(t);if(g.banned.includes(x))continue;
      c[x]--;
      const steps=M.distance(c,p.melds.length,fixed);
      const link=j=>x<27&&Math.floor((x+j)/9)===Math.floor(x/9)?c[x+j]:0;
      const shape=c[x]*3+2*(link(-1)+link(1))+link(-2)+link(2);
      const risk=danger.length?Math.max(...danger.map(o=>M.risk(x,o,visible).value)):0;
      const loss=(Number(M.red(t))+bonus.filter(v=>v===x).length)*(style===4?10:4);
      const score=-steps*24-shape-loss-risk*[.28,.09,.55,.14,.21][style]*(steps===0?.32:1);
      c[x]++;
      if(score>best){best=score;cut=t;n=steps;}
    }
    const can=!n&&!g.called&&p.melds.length===p.concealedKans.length&&g.scores[i]>=1000&&g.wall.length>=4;
    const reach=can&&!(style===2&&danger.length)&&!(g.round===g.length-1&&G.order(g)[0]===i&&style!==1);
    G.discard(g,cut,reach);
    return n===0;
  }
  function play(board,a){
    const g=structuredClone(board),start=G.order(g).indexOf(0);
    let ready=!!a.ready||g.players[0].riichi;
    if(g.phase==='react'){
      ready=distance(g.players[0])===0;
      resolve(g,a.type==='Pass'?null:a,false);
    }else if(a.type==='Tsumo')G.finish(g,0,true);
    else if(a.type==='Kan')G.kan(g,a.tile);
    else G.discard(g,a.tile,a.type==='Riichi');
    for(let step=0;step<320&&g.phase!=='result';step++){
      if(g.phase==='react')resolve(g,null,true);
      else {const me=g.turn===0,hit=turn(g);if(me&&hit)ready=true;}
    }
    if(!g.result)throw Error('Simulation did not reach settlement.');
    const r=g.result,win=r.winner===0;
    return {win,ready:ready||win,deal:r.winner!==null&&!r.tsumo&&g.last.from===0,
      net:g.scores[0]-g.start[0],place:start-G.order(g).indexOf(0)};
  }
  function summarize(samples,base){
    const mean=k=>samples.reduce((s,x)=>s+Number(x[k]),0)/samples.length;
    const net=mean('net'),diff=samples.map((x,i)=>x.net-base[i].net);
    const delta=diff.reduce((a,b)=>a+b,0)/samples.length;
    const error=samples.length<2?Infinity:1.96*Math.sqrt(diff.reduce((s,v)=>s+(v-delta)**2,0)/(samples.length-1)/samples.length);
    return {net,delta,error,win:mean('win'),ready:mean('ready'),deal:mean('deal'),place:mean('place')};
  }
  return {publicFrame,deal,moves,play,summarize};
})(typeof module==='undefined'?Mahjong:require('./engine'),typeof module==='undefined'?Match:require('./match'));
if(typeof module!=='undefined')module.exports=Simulation;
