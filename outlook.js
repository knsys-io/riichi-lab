// Use common draw sequences across discards. A trial never sees later
// draws while selecting a continuation. Integrate the remaining self-draw
// probability exactly once the simulated hand reaches a fixed wait.
const Outlook=((m,sc)=>{
  function chance(hits,pool,turns){
    if(hits<=0||turns<=0)return 0;
    let miss=1;
    for(let j=0;j<Math.min(pool,turns);j++)miss*=Math.max(0,1-hits/(pool-j));
    return 1-miss;
  }
  function create(s,rows,samples=256){
    const copies=m.remaining(s),pool=m.physical.flatMap(t=>Array(copies[t]).fill(t));
    const wall=s.remaining??Math.max(0,69-4*s.own.length);
    const turns=Math.min(6,Math.floor(wall/4),pool.length);
    const melds=s.melds||[],c=m.counts(s.hand),fixed=m.counts(melds.flat());
    const closed=melds.length===(s.concealedKans||[]).length;
    const {change,steps}=m.neighborhood(c,melds);
    const cache=new Map(),payments=new Map(),dora=(s.indicators||[]).map(m.dora);
    const bonus=t=>Number(m.red(t))+dora.filter(x=>x===m.base(t)).length;
    const N=pool.length;
    let seed=837215;
    function random(n){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return Math.floor(n*seed/4294967296);
    }
    const sequences=Array.from({length:samples},()=>{
      const bag=pool.slice(),draws=[];
      for(let i=0;i<turns;i++){
        const j=i+random(N-i);
        [bag[i],bag[j]]=[bag[j],bag[i]];
        draws.push(bag[i]);
      }
      return draws;
    });
    function options(hand,n){
      const key=hand.join(',');
      if(cache.has(key))return cache.get(key);
      const choices=[];
      for(const t of new Set(hand)){
        if(m.red(t)&&hand.includes(m.base(t)))continue;
        change(m.base(t),-1);
        if(steps()===n){
          const outs=[];
          for(const x of m.types){
            if(c[x]+fixed[x]>=4)continue;
            change(x,1);
            if(steps()<n)outs.push(x);
            change(x,-1);
          }
          choices.push({t,outs,loss:bonus(t)});
        }
        change(m.base(t),1);
      }
      cache.set(key,choices);return choices;
    }
    function terminal(hand,reach){
      const key=hand.join(',')+'|'+reach;
      if(payments.has(key))return payments.get(key);
      const waits=[];
      for(const x of m.physical){
        const t=m.base(x);
        if(!copies[x]||c[t]+fixed[t]>=4||m.red(x)&&hand.includes(x))continue;
        change(t,1);
        const won=steps()===-1;
        change(t,-1);
        if(!won)continue;
        const payment=sc.score({...s,hand:hand.concat(x),tsumo:true,riichi:reach})?.payment;
        if(payment)waits.push([x,payment.total]);
      }
      payments.set(key,waits);return waits;
    }
    function run(r){
      let wins=0,points=0,ready=0,advance=0;
      const readyAt=[];
      const start=s.hand.slice();start.splice(start.indexOf(r.tile),1);start.sort(m.compare);
      change(m.base(r.tile),-1);
      const trials=r.shanten?samples:1;
      for(let j=0;j<trials;j++){
        const hand=start.slice(),left=copies.slice(),counts=m.counts([]),moves=[];
        for(const t of m.physical)counts[m.base(t)]+=left[t];
        let n=r.shanten,i=0;
        while(n>0&&i<turns){
          const draw=sequences[j][i++],x=m.base(draw);
          left[draw]--;counts[x]--;
          change(x,1);
          if(steps()>=n){change(x,-1);continue;}
          n--;hand.push(draw);hand.sort(m.compare);
          const cuts=options(hand,n);
          let best=-Infinity,cut;
          for(const a of cuts){
            const score=a.outs.reduce((sum,t)=>sum+counts[t],0)-a.loss*.75;
            if(score>best){best=score;cut=a.t;}
          }
          if(cut===undefined)throw Error('No legal continuation');
          hand.splice(hand.indexOf(cut),1);
          change(m.base(cut),-1);moves.push([x,m.base(cut)]);
        }
        readyAt.push(n===0?i:turns+1);
        if(n<r.shanten)advance++;
        if(n===0){
          ready++;
          const reach=i===0?!!(s.riichi||r.plan?.wait?.lock):closed&&wall-i*4>=4&&(s.scores?.[0]??25000)>=1000;
          let hits=0,sum=0;
          for(const [t,pay] of terminal(hand,reach)){
            hits+=left[t];sum+=pay*left[t];
          }
          if(hits){
            const prob=chance(hits,N-i,turns-i);
            wins+=prob;points+=prob*sum/hits;
          }
        }
        for(const [x,t] of moves){change(x,-1);change(t,1);}
      }
      change(m.base(r.tile),1);
      return {tile:r.tile,turns,readyAt,samples:trials,advance:advance/trials,ready:ready/trials,
        win:wins/trials,payout:wins?Math.round(points/wins):null,gross:Math.round(points/trials)};
    }
    return {run,turns,samples,rows};
  }
  function earlier(a,b){
    const n=Math.max(a.samples,b.samples);
    let count=0;
    for(let i=0;i<n;i++)if(a.readyAt[i%a.samples]<b.readyAt[i%b.samples])count++;
    return count/n;
  }
  return {create,chance,earlier};
})(typeof module==='undefined'?Mahjong:require('./engine'),typeof module==='undefined'?Scoring:require('./score'));
if(typeof module!=='undefined')module.exports=Outlook;
