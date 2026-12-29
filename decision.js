// Evaluate public positions only. The unseen pool includes other hands and the
// dead wall. Draw weights assume exchangeability and no intervening calls.
const Decision=((m,sc)=>{
  const remove=(hand,t)=>{const h=hand.slice();h.splice(h.indexOf(t),1);return h;};
  const outside=t=>t>=27||t%9===0||t%9===8;
  const round=n=>Math.round(n*10)/10;
  function table(s){
    const opponents=s.opponents.map(o=>{
      const groups=o.melds||[],suits=new Set(groups.flat().map(m.base).filter(t=>t<27).map(t=>Math.floor(t/9)));
      const flush=suits.size===1&&groups.length>=2?[...suits][0]:-1;
      const exposed=groups.flat().filter(t=>m.red(t)||s.indicators?.some(x=>m.dora(x)===m.base(t))).length;
      const yakuhai=groups.filter(a=>a.every(x=>m.base(x)===m.base(a[0]))&&(a[0]>=31&&a[0]<34||a[0]===o.seat||a[0]===s.round)).length;
      const pressure=o.riichi?1:Math.min(.95,groups.length*.15+(flush>=0?.25:0)+exposed*.13+
        (o.river.length>=12?.18:0)+(groups.length>=3?.17:0)+yakuhai*.12+(o.seat===27&&groups.length>=2?.08:0));
      return {flush,pressure,exposed,yakuhai,dealer:o.seat===27};
    });
    const pressure=Math.max(0,...opponents.map(o=>o.pressure));
    const remaining=s.remaining??Math.max(0,70-4*s.own.length-1);
    const final=s.final&&s.scores;
    const ties=s.tieOrder||[0,1,2,3];
    const ahead=(a,b,i)=>a>b||a===b&&ties[i]<ties[0];
    const above=final?s.scores.slice(1).filter((n,i)=>ahead(n,s.scores[0],i+1)):[];
    const gap=final?(above.length?Math.min(...above):Math.max(...s.scores.slice(1)))-s.scores[0]:0;
    return {opponents,pressure,remaining,protect:!!final&&!above.length,chase:above.length>0,gap,ahead,
      threats:opponents.filter(o=>o.pressure===1).length};
  }
  // A deposit already on the table is collected once. Only the payment
  // taken from the actual payer also decreases that rival's score.
  function placement(s,t,pay,tsumo){
    if(!t.chase)return 0;
    const win=s.scores[0]+pay.total;
    const overtakes=from=>s.scores.slice(1).some((score,i)=>{
      const loss=tsumo?pay.amounts[s.opponents[i].seat===27?2:0]:from===i?pay.amounts[0]:0;
      return t.ahead(score,s.scores[0],i+1)&&!t.ahead(score-loss,win,i+1);
    });
    return tsumo?Number(overtakes(-1)):[0,1,2].filter(overtakes).length/3;
  }
  // Resolve a close Balanced choice using only the suspected flush player's
  // own river. A low risk estimate or a passed tile is insufficient.
  function preferFlushSafety(s,t,rows){
    if(s.final||t.threats)return;
    const i=t.opponents.findIndex(o=>o.flush>=0);
    if(i<0||t.opponents.some((o,j)=>j!==i&&o.flush>=0))return;
    const river=new Set(s.opponents[i].river.map(m.base));
    const safe=r=>river.has(m.base(r.tile));
    const [top,...others]=m.rank(rows,'Balanced');
    if(!top||safe(top))return;
    const peer=others.find(r=>safe(r)&&!r.plan.dead&&r.shanten===top.shanten&&
      r.ukeire>=top.ukeire&&r.bonus<=top.bonus&&Number(r.furiten)<=Number(top.furiten)&&
      r.plan.rating>top.plan.rating-1);
    if(peer)peer.plan.rating+=1;
  }
  function danger(r,t){
    const values=r.risks.map((risk,i)=>{
      const o=t.opponents[i];
      let value=risk.value;
      if(value&&o.flush>=0){
        const fits=m.base(r.tile)>=27||Math.floor(m.base(r.tile)/9)===o.flush;
        value=fits?Math.min(100,value+22):Math.round(value*.7);
        risk.value=value;
        risk.reason+=fits?' · fits possible flush':' · outside possible flush';
      }
      const relevance=t.pressure?(.12+.88*o.pressure/t.pressure):1;
      return value*relevance*(o.dealer?1.12:1);
    });
    return Math.min(100,Math.max(0,...values)*.78+values.reduce((a,b)=>a+b,0)*.22);
  }

  // Score each completion separately. An open hand can have a yaku on only
  // one side of a wait. Discard furiten applies even to exhausted waits.
  function isClosed(s){
    return (s.melds||[]).length === (s.concealedKans||[]).length;
  }

  function ready(s,t,r){
    const hand=remove(s.hand,r.tile),closed=isClosed(s);
    const can=closed&&!s.riichi&&!s.called&&t.remaining>=4&&(s.scores?.[0]??25000)>=1000;
    function value(reach){
      let ron=0,draw=0,points=0,weight=0,clears=0;
      const waits=[];
      for(const d of r.draws){
        const opts={...s,hand:hand.concat(d.tile),riichi:reach,doubleRiichi:s.doubleRiichi||reach&&s.firstRiichi,tsumo:false};
        const a=r.furiten?null:sc.score(opts)?.payment,b=sc.score({...opts,tsumo:true})?.payment;
        if(a)ron+=d.left;
        if(b)draw+=d.left;
        for(const pay of [a,b])if(pay){
          points+=pay.total*d.left;weight+=d.left;
          clears+=d.left*placement(s,t,pay,pay===b);
        }
        waits.push({tile:d.tile,left:d.left,ron:a?.total||0,tsumo:b?.total||0});
      }
      return {ron,draw,points:weight?Math.round(points/weight):0,clears,waits};
    }
    const silent=value(!!s.riichi),reach=can?value(true):null;
    const gain=reach?reach.points-silent.points:0;
    const placementGain=t.chase&&reach&&reach.clears>silent.clears+.01;
    const thin=reach&&reach.ron<4;
    const pressure=t.pressure>=.65;
    const costly=thin&&(pressure||t.remaining<=12);
    const needYaku=!!reach&&!silent.ron&&reach.ron>0;
    const lock=!!reach&&reach.ron>0&&(placementGain||
      needYaku&&!(t.protect&&costly&&silent.draw)||
      !t.protect&&!costly&&(reach.ron>silent.ron||gain>0&&silent.points<7700));
    const chosen=lock?reach:silent;
    const action=can?(lock?'Riichi':'Stay silent'):s.riichi?'Riichi locked':'';
    const reason=!can?'':lock?(placementGain?'Riichi adds winning outcomes that move you up a place.':
      needYaku?'Riichi supplies the missing yaku for ron.':reach.ron>silent.ron?'Riichi opens additional ron waits.':'Riichi increases the payment on a live wait.'):
      r.furiten?'Keep the option to change a furiten wait.':!reach.ron?'There are no unseen ron wins on this wait.':
      t.protect?'You lead in the final hand. Keep the option to fold.':
      costly?'A thin wait under pressure or near the end makes locking in less attractive.':
      gain<=0?'Declaring adds no average payment on these waits.':'The silent hand already has substantial value.';
    return {...chosen,action,reason,lock,silent:silent.points,reach:reach?.points,
      silentRon:silent.ron,reachRon:reach?.ron,placementGain:!!placementGain,gap:t.chase?t.gap:null};
  }

  // For every unseen first draw, test every continuation that preserves
  // the best shanten reached. Count the best next pool without replacement.
  function search(s,left){
    const c=m.counts(s.hand),melds=s.melds||[],fixed=m.counts(melds.flat());
    const {steps,change:shift}=m.neighborhood(c,melds),pool=m.physical.filter(x=>left[x]);
    const physical=Array(37).fill(0);
    for(const id of s.hand)physical[id]++;
    function change(x,delta){physical[x]+=delta;shift(m.base(x),delta);}
    const open=melds.length>(s.concealedKans||[]).length;
    const reach=!open&&(s.remaining??(69-4*s.own.length))>=8&&(s.scores?.[0]??25000)>=1000;
    const profiles=new Map();
    function profile(n){
      const key=physical.join('');
      if(profiles.has(key))return profiles.get(key);
      let total=0,hand,points=0;
      const tiles=[],payments={};
      for(const y of pool){
        if(c[m.base(y)]+fixed[m.base(y)]>=4||m.red(y)&&physical[y])continue;
        change(y,1);
        const improves=steps()<n;
        change(y,-1);
        if(!improves)continue;
        if(n===0){
          hand??=m.physical.flatMap(t=>Array(physical[t]).fill(t));
          const pay=sc.score({...s,hand:hand.concat(y),tsumo:true,riichi:reach})?.payment;
          if(!pay)continue;
          payments[y]=pay.total;
          points+=left[y]*pay.total;
        }
        total+=left[y];tiles.push(y);
      }
      const info={total,tiles,points,payments};profiles.set(key,info);return info;
    }
    return function follow(r){
      change(r.tile,-1);
      let after=0,miss=0,gain=0,points=0;
      const paths=[];
      for(const x of pool){
        const hit=r.draws.some(d=>d.tile===x),target=r.shanten-Number(hit);
        let best=-1,cut,improvers,winPoints=0;
        change(x,1);
        for(const z of m.physical){
          if(!physical[z]||m.red(z)&&physical[m.base(z)])continue;
          change(z,-1);
          if(steps()===target){
            const p=profile(target),outs=p.total-Number(p.tiles.includes(x));
            const amount=p.points-(p.payments[x]||0);
            if(outs>best||outs===best&&(amount>winPoints||amount===winPoints&&z===x)){
              best=outs;cut=z;improvers=p.tiles;winPoints=amount;
            }
          }
          change(z,1);
        }
        change(x,-1);
        if(best<0)continue;
        if(hit){after+=left[x]*best;points+=left[x]*winPoints;}
        else {miss+=left[x]*best;gain+=left[x]*Math.max(0,best-r.ukeire);}
        if(hit||best>r.ukeire)paths.push({draw:x,cut,outs:best,hit,improvers:improvers.filter(y=>left[y]>Number(x===y))});
      }
      change(r.tile,1);
      const N=left.reduce((a,b)=>a+b,0),den=Math.max(1,N*(N-1)),advancePairs=r.ukeire*(N-1)+miss;
      return {pool:left,after:r.ukeire?round(after/r.ukeire):0,upgrade:round(gain/Math.max(1,N)),reach,
        points:after?Math.round(points/after):0,
        advancePairs,twicePairs:after,
        advance:round(100*advancePairs/den),twice:round(100*after/den),paths};
    };
  }
  // Reserve the groups required for a yaku, then solve the remaining
  // groups and pair with the same shanten DP. Copies on the table, including
  // the candidate discard, cannot be reused in the target.
  function routes(s,r,left,isValue){
    const melds=(s.melds||[]).map(a=>a.map(m.base)),n=melds.length,open=n>(s.concealedKans||[]).length;
    const c=m.counts(remove(s.hand,r.tile)),blocked=c.map((v,i)=>4-v-left[i]);
    const options=[],limit=r.shanten+1;
    function add(name,steps,han){
      if(steps<=limit)options.push({name,steps,han});
    }
    function restrict(name,allow,han){
      if(melds.flat().some(x=>!allow(x)))return;
      if(c.reduce((k,v,i)=>k+(allow(i)?0:v),0)>limit)return;
      add(name,m.distance(c,n,blocked.map((v,x)=>allow(x)?v:4),true),han);
    }
    restrict('Tanyao',x=>!outside(x),1);
    for(let suit=0;suit<3;suit++){
      const fits=x=>Math.floor(x/9)===suit;
      restrict('Honitsu or chinitsu',x=>x>=27||fits(x),open?2:3);
      restrict('Chinitsu',fits,open?5:6);
    }
    function requireGroups(name,groups,han){
      const needed=groups.filter(g=>!melds.some(a=>g.every((x,i)=>a[i]===x)));
      if(n+needed.length>4)return;
      const rest=c.slice(),used=blocked.slice();
      let missing=0;
      for(const group of needed)for(const x of group){
        if(++used[x]>4)return;
        if(rest[x])rest[x]--;else missing++;
      }
      if(missing>limit+1)return;
      add(name,missing+m.distance(rest,n+needed.length,used,true),han);
    }
    for(const x of m.types)if(isValue(x)&&(c[x]>=2||melds.some(a=>a[0]===x)))
      requireGroups('Yakuhai · '+m.code(x),[[x,x,x]],1+Number(x===(s.seat??27)&&x===(s.round??27)));
    const run=x=>[x,x+1,x+2];
    for(let i=0;i<7;i++)requireGroups('Sanshoku doujun',[i,i+9,i+18].map(run),open?1:2);
    for(let i=0;i<27;i+=9)requireGroups('Ittsu',[i,i+3,i+6].map(run),open?1:2);
    if(!n){
      const costs=m.types.filter(x=>c[x]+left[x]>=2).map(x=>Math.max(0,2-c[x])).sort((a,b)=>a-b);
      if(costs.length>=7)add('Seven pairs',costs.slice(0,7).reduce((a,b)=>a+b,0)-1,2);
    }
    return options.sort((a,b)=>a.steps-b.steps||b.han-a.han)
      .filter((g,i,arr)=>arr.findIndex(x=>x.name===g.name)===i).slice(0,3);
  }
  // Only compare improving draws at the same distance from tenpai.
  // Red and regular fives are separate physical draws in r.draws.
  function backfire(cut,alternative){
    if(!cut||!alternative||cut.shanten!==alternative.shanten)return null;
    const difference=(a,b)=>a.draws.filter(d=>!b.draws.some(x=>x.tile===d.tile));
    const lost=difference(alternative,cut),gained=difference(cut,alternative);
    const count=list=>list.reduce((n,x)=>n+x.left,0);
    return {lost,gained,loss:count(lost),gain:count(gained)};
  }
  // Compare identical ordered draw pairs after each line's widest continuation.
  function secondLoss(cut,other){
    const a=cut?.plan?.future,b=other?.plan?.future;
    if(!a||!b||cut.shanten!==other.shanten)return [];
    return b.paths.filter(p=>p.hit).flatMap(p=>{
      const shared=a.paths.find(x=>x.hit&&x.draw===p.draw);
      if(!shared)return [];
      const lost=p.improvers.filter(t=>!shared.improvers.includes(t));
      if(!lost.length)return [];
      const copies=lost.reduce((n,t)=>n+b.pool[t]-Number(t===p.draw),0);
      return [{draw:p.draw,cut:p.cut,otherCut:shared.cut,lost,copies,pairs:copies*b.pool[p.draw]}];
    }).sort((x,y)=>y.pairs-x.pairs);
  }
  function structure(s,r,future){
    const hand=remove(s.hand,r.tile);
    const split=typeof module==='undefined'?Shapes.split:require('./shapes').split;
    const {blocks,route}=split(hand,s.melds);
    const count=label=>blocks.filter(b=>b.label===label).length;
    const pairs=count('Pair')+count('Pair to triplet');
    const wide=count('Two-sided'),weak=count('Edge wait')+count('Closed wait');
    // A shared improving rank cannot fill two incomplete groups at once.
    const needs=[];
    for(const block of blocks){
      const [a,b]=block.tiles.map(m.base);
      if(block.label==='Two-sided')needs.push(a-1,b+1);
      if(block.label==='Closed wait')needs.push(a+1);
      if(block.label==='Edge wait')needs.push(a%9===0?b+1:a-1);
    }
    const overlap=needs.length-new Set(needs).size;
    const regular=route==='Four groups and a pair';
    let broad=0,thin=0;
    for(const path of future.paths)if(path.hit){
      const weight=future.pool[path.draw]/Math.max(1,r.ukeire);
      if(path.outs>=6&&r.shanten===1)broad+=weight;
      if(path.outs<=(r.shanten===1?3:7))thin+=weight;
    }
    const shape=regular?.55*wide-.25*weak-.6*overlap+(pairs===1||pairs===2?.45:0):0;
    return {patterns:patterns(hand),regular,pairs,wide,weak,overlap,broad,thin,score:shape+3*broad-2*thin};
  }
  // Public hand features only. The same vector is used for fitting and play.
  function signals(r,hand,closed){
    const {future:f,blocks:b,goals,wait:w}=r.plan;
    const c=m.counts(remove(hand,r.tile)),x=m.base(r.tile);
    const pairs=c.filter(v=>v===2).length;
    const linked=x<27&&((x%9>0&&c[x-1])||(x%9<8&&c[x+1]));
    const sequencePairs=c.reduce((n,v,i)=>n+Number(i<27&&i%9<7&&v>=2&&c[i+1]>=2&&c[i+2]>=2),0);
    const flush=goals.find(g=>g.name.includes('itsu')&&g.name!=='Ittsu');
    const route=name=>goals.find(g=>g.name===name);
    const fit=g=>g?(g.steps<=r.shanten?1:.3):0;
    const pinfu=closed&&b?.regular&&b.wide&&!b.weak&&pairs>0&&c.every(v=>v<3);
    const single=c.reduce((n,v,i)=>n+Number(v===1&&(i>=27||![-2,-1,1,2].some(j=>Math.floor(i/9)===Math.floor((i+j)/9)&&c[i+j]))),0);
    return {
      speed:Math.log1p(r.ukeire),copies:r.ukeire/20,upgrade:f?.upgrade||0,
      after:Math.log1p(f?.after||0),double:f?.twice||0,progress:(f?.advance||0)/20,
      potential:Math.log1p((f?.points||0)/1000),payment:Math.log1p((w?.points||0)/1000),
      ron:(w?.ron||0)/4,thin:b?.thin||0,broad:b?.broad||0,
      wide:b?.wide||0,weak:b?.weak||0,overlap:b?.overlap||0,
      noPair:+!pairs,twoPairs:+(pairs===2),crowded:+(pairs>=3),seven:fit(route('Seven pairs')),
      doubleRun:closed?sequencePairs:0,isolated:single,link:+!!linked,
      terminal:+outside(x),honor:+(x>=27),simple:fit(route('Tanyao')),
      mixed:fit(route('Sanshoku doujun')),straight:fit(route('Ittsu')),flush:fit(flush),
      yakuhai:fit(goals.find(g=>g.name.startsWith('Yakuhai'))),flat:+!!pinfu,
      bonus:r.bonus,furiten:+r.furiten
    };
  }
  // Count disjoint candidate blocks after reserving complete sets. Keep a
  // separate pair count so a third pair is not mistaken for a wide shape.
  function inventory(hand,melds=[]){
    const c=m.counts(hand),memo=new Map();
    function solve(){
      const i=c.findIndex(x=>x>0);
      if(i<0)return [0,0,0,0];
      const key=c.join('');
      if(memo.has(key))return memo.get(key);
      c[i]--;
      let best=solve();
      const attempt=(more,score,pairs,sets)=>{
        if(more.some(t=>!c[t])||more.length===2&&more[0]===more[1]&&c[i]<2)return;
        more.forEach(t=>c[t]--);
        const [n,b,p,s]=solve();
        more.forEach(t=>c[t]++);
        if(n+score>best[0])best=[n+score,b+1,p+pairs,s+sets];
      };
      attempt([i,i],1000,0,1);
      attempt([i],13,1,0);
      if(i<27&&i%9<7){attempt([i+1,i+2],1000,0,1);attempt([i+2],10,0,0);}
      if(i<27&&i%9<8)attempt([i+1],i%9>0&&i%9<7?14:10,0,0);
      c[i]++;memo.set(key,best);return best;
    }
    const [,blocks,pairs,sets]=solve();
    return {blocks:blocks+melds.length,pairs,sets:sets+melds.length};
  }
  function calibrate(s,rows,t,target){
    const group=rows.filter(r=>r.shanten===target&&!r.plan.dead&&r.plan.future);
    if(group.length<2||t.pressure>=.65||t.remaining<12)return;
    const weights=typeof module==='undefined'?HandWeights:require('./weights');
    const closed=isClosed(s);
    const before=inventory(s.hand,s.melds);
    const mix=.5*(1-t.pressure)*Math.min(1,(t.remaining-8)/16);
    const features=group.map(r=>{
      const inputs=signals(r,s.hand,closed);
      const score=Object.keys(weights).reduce((n,k)=>n+weights[k]*inputs[k],0);
      const after=inventory(remove(s.hand,r.tile),s.melds);
      r.plan.inventory={before,after};
      const trim=before.blocks>=6&&after.blocks===5&&after.pairs&&after.sets>=before.sets?.35:0;
      const pair=before.pairs>=3&&after.pairs===2&&!inputs.seven?.4:0;
      return 4*score-(r.plan.rating+r.plan.cost)+trim+pair;
    });
    const center=features.reduce((a,b)=>a+b,0)/features.length;
    group.forEach((r,i)=>{
      r.plan.adjustment=mix*Math.max(-16,Math.min(16,features[i]-center));
      r.plan.rating+=r.plan.adjustment;
    });
  }
  // Follow two improving draws, then find the widest structural wait.
  // Red and ordinary fives share shape, but each draw consumes one copy.
  function thirdDraw(s,group){
    const melds=s.melds||[],c=m.counts(s.hand),fixed=m.counts(melds.flat());
    const {steps,change}=m.neighborhood(c,melds);
    const left=m.visibility(s).map(n=>4-n),cache=new Map();
    const n=left.reduce((a,b)=>a+b,0);
    if(n<3)return;
    function waits(){
      const id=c.join('');
      if(cache.has(id))return cache.get(id);
      const wins=[];
      for(const t of m.types)if(left[t]&&c[t]+fixed[t]<4){
        change(t,1);
        if(steps()===-1)wins.push(t);
        change(t,-1);
      }
      cache.set(id,wins);return wins;
    }
    for(const r of group){
      const f=r.plan.future;
      let routes=0,total=0,broad=0;
      change(m.base(r.tile),-1);
      for(const p of f.paths)if(p.hit){
        const x=m.base(p.draw),z=m.base(p.cut);
        change(x,1);change(z,-1);
        for(const id of p.improvers){
          const y=m.base(id),weight=f.pool[p.draw]*(f.pool[id]-Number(p.draw===id));
          change(y,1);
          let best=0;
          for(const cut of m.types)if(c[cut]){
            change(cut,-1);
            if(steps()===0){
              let count=0;
              for(const t of waits())count+=left[t]-Number(t===x)-Number(t===y);
              best=Math.max(best,count);
            }
            change(cut,1);
          }
          change(y,-1);
          total+=best*weight;routes+=weight;
          if(best>=6)broad+=weight;
        }
        change(z,1);change(x,-1);
      }
      change(m.base(r.tile),1);
      if(routes){
        f.third={copies:round(total/routes),wide:Math.round(100*broad/routes),percent:Math.round(10000*total/(n*(n-1)*(n-2)))/100};
        r.plan.rating+=Math.max(-1.2,Math.min(1.2,(total/routes-4)*.38))*(1-r.plan.pressure);
      }
    }
  }
  function orderedBackfire(cut,other){
    const a=cut?.plan?.future,b=other?.plan?.future;
    if(!a||!b||cut.shanten!==other.shanten)return null;
    let lost=0,shared=0,gained=0;
    for(const x of m.physical){
      if(!a.pool[x])continue;
      const first=f=>f.paths.find(p=>p.hit&&p.draw===x)?.improvers||[];
      const l=first(a),r=first(b);
      for(const y of new Set([...l,...r])){
        const pairs=a.pool[x]*(a.pool[y]-Number(x===y));
        if(!l.includes(y))lost+=pairs;
        else if(!r.includes(y))gained+=pairs;
        else shared+=pairs;
      }
    }
    return {lost,shared,gained};
  }
  function patterns(hand){
    const c=m.counts(hand),out=[];
    for(let suit=0;suit<27;suit+=9){
      for(const [name,pattern,min,max] of [['Ryankan','135',1,5],['Nakabukure','1223',2,6],['Aryanmen','1123',1,6],['Aryanmen','1233',2,7],['Nobetan','1234',1,6],['Sanmenchan','12345',2,4]]){
        for(let start=min;start<=max;start++){
          const tiles=Array.from(pattern,n=>suit+start+Number(n)-2);
          if(tiles.every((t,i)=>c[t]>(t===tiles[i-1]?1:0)))out.push({name,tiles});
        }
      }
    }
    return out;
  }
  const margin=gap=>gap<.01?'under 0.01':String(Number(gap.toFixed(2)));
  function confidence(rows){
    const ranked=m.rank(rows,'Balanced',false);
    if(ranked.length<2)return 'Only one discard';
    const [a,b]=ranked,gap=a.plan.rating-b.plan.rating;
    if(gap<.0001)return m.code(a.tile)+' and '+m.code(b.tile)+' are tied on the Balanced rating.';
    const level=gap<1.5?'Low':gap<5||a.plan.pressure>=.65?'Moderate':'High';
    return level+' confidence · '+m.code(a.tile)+' leads '+m.code(b.tile)+' by '+margin(gap)+' coach units. This measures separation between choices, not win probability.';
  }
  function valueReason(r){
    const p=r.plan,w=p.wait,g=p.goals[0];
    if(w)return 'Average payment on legal winning tiles · '+w.points.toLocaleString('en-US')+' points. '+w.ron+' copies allow ron.';
    return 'Keeps '+p.kept+' dora'+(g?' with a possible '+g.name+' route ('+g.steps+' shanten)':'')+'. '+
      (p.future?.points?'Average self-draw payment on the two-draw winning lines · '+p.future.points.toLocaleString('en-US')+'.':'Dora still require a yaku.');
  }
  // Only break close offensive decisions. Compare the same unseen pool
  // before rounding percentages, and charge at most one loss per discard.
  function compareFinalists(rows,t,target){
    if(target<=0||t.remaining<12||t.pressure||t.protect||t.chase)return;
    const top=Math.max(...rows.map(r=>r.plan.rating));
    const routeHan=p=>p.goals[0]?.steps===target?p.goals[0].han:0;
    const group=rows.filter(r=>r.shanten===target&&r.plan.future&&!r.plan.dead&&
      !r.furiten&&!r.plan.reshape&&top-r.plan.rating<=1.5);
    for(const r of group){
      const p=r.plan,f=p.future;
      for(const alt of group){
        const q=alt.plan,g=q.future;
        if(alt===r||alt.ukeire<r.ukeire||q.cost>p.cost||
           g.advancePairs<f.advancePairs||g.twicePairs<=f.twicePairs)continue;
        const diff=backfire(r,alt);
        const subset=alt.ukeire>r.ukeire&&!diff.gain;
        if(q.kept<p.kept){
          // Only a single bonus may be released. Require measured winning lines,
          // no additional honor loss or danger, and a substantial speed gain.
          if(!subset||p.kept-q.kept!==1||q.lost-p.lost>3.5||alt.danger>r.danger||
             !f.points||g.points<.95*f.points||g.after+1<f.after||
             alt.ukeire<1.25*r.ukeire||g.advancePairs<1.1*f.advancePairs||
             g.twicePairs<1.2*f.twicePairs)continue;
          const loss=Math.min(1,.4*diff.loss);
          p.finalistPenalty=Math.max(p.finalistPenalty,loss-p.exposure);
          continue;
        }
        if(q.lost>p.lost||g.points<f.points)continue;
        // Keep a live scoring route before payments can be estimated.
        // Extra first draws alone cannot replace a substantially wider wait.
        if(!g.points&&routeHan(q)<routeHan(p))continue;
        if(g.after+1<f.after&&g.points<=f.points)continue;
        // For exchanged draws, waive only the existing (at most .75) tie-break
        // if the wider continuation is comparably valuable and nearly as fast.
        if(diff.loss&&diff.gain&&f.after>=g.after+1&&f.points>=.95*g.points&&
           g.twicePairs<=1.05*f.twicePairs)continue;
        // A strict subset loses whole first draws. For competing shapes,
        // scale the tie-break by additional second outs per improving copy.
        const extra=(g.twicePairs-f.twicePairs)/alt.ukeire;
        const loss=subset ? .4*(alt.ukeire-r.ukeire):Math.min(.75,extra*.6);
        p.finalistPenalty=Math.max(p.finalistPenalty,Math.min(1.5,loss)-p.exposure);
      }
    }
    for(const r of group)r.plan.rating-=r.plan.finalistPenalty;
  }
  // The search already rewards raw increases in acceptance. Here each physical
  // non-advancing draw counts once, only if its retained shape has live outs.
  function shapeUpgrades(hand,r){
    const c=m.counts(hand),f=r.plan.future;
    const u={wide:0,triple:0,overlap:0,pair:0,copies:0,quality:0};
    for(const path of f.paths){
      if(path.hit||path.outs<=r.ukeire)continue;
      const x=m.base(path.draw),cut=m.base(path.cut),n=f.pool[path.draw];
      if(!n||x===cut)continue;
      const live=new Set(path.improvers.map(m.base));
      c[cut]--;c[x]++;
      const pair=c[x]===2&&live.has(x);
      let wide=0,triple=false;
      if(x<27){
        const start=x-x%9;
        // A two-sided fragment needs both endpoints. A five-tile run
        // needs both ends and its middle rank for a three-sided upgrade.
        for(const length of [2,5]){
          for(let i=Math.max(start+1,x-length+1);i<=Math.min(x,start+8-length);i++){
            if(!live.has(i-1)||!live.has(i+length))continue;
            if(length===2){if(c[i]&&c[i+1])wide++;}
            else if(live.has(i+2)&&c.slice(i,i+5).every(Boolean))triple=true;
          }
        }
      }
      c[x]--;c[cut]++;
      if(triple)u.triple+=n;
      if(wide>1)u.overlap+=n;
      if(wide)u.wide+=n;
      if(pair)u.pair+=n;
      if(pair||wide||triple)u.copies+=n;
      // Give the strongest use of a draw credit once. An isolated pair
      // offers less flexibility than a sequence with two live endpoints.
      u.quality+=n*(triple?1.5:wide>1?1.25:wide?1:pair?.5:0);
    }
    return u;
  }
  function routeTrim(p,target,u){
    const {before,after}=p.inventory;
    if(before.blocks!==6||after.blocks!==5||after.sets<before.sets||
       !after.pairs||!u.triple)return false;
    const routes=p.goals.filter(g=>g.steps<=target+1&&g.name!=='Seven pairs');
    return routes.some(g=>g.steps<=target)&&new Set(routes.map(g=>g.name)).size>=2;
  }
  function preservesPairs(lead,candidate,target){
    const a=lead.inventory.after.pairs,b=candidate.inventory.after.pairs;
    // If neither line has a head, don't trade away live pair-forming draws.
    if(!b)return !a&&candidate.flexibility.pair>=lead.flexibility.pair;
    // Keeping surplus pairs can crowd out runs in a standard hand.
    return b<=2||b<=a||candidate.goals.some(g=>g.name==='Seven pairs'&&g.steps<=target);
  }
  function compareShapes(hand,rows,t,target){
    if(target<=0||t.remaining<12||t.pressure||t.protect||t.chase)return;
    const top=m.rank(rows,'Balanced',false).slice(0,3),lead=top[0],p=lead?.plan;
    const group=top.filter(r=>r.shanten===target&&r.plan.future&&r.plan.inventory&&
      r.plan.blocks?.regular&&!r.furiten&&!r.plan.dead&&!r.plan.reshape&&p.rating-r.plan.rating<=1);
    if(group.length<2||group[0]!==lead||!group.slice(1).some(r=>r.plan.finalistPenalty>0))return;
    for(const r of group){
      const u=shapeUpgrades(remove(hand,r.tile),r);
      u.trim=routeTrim(r.plan,target,u);
      u.bonus=0;
      r.plan.flexibility=u;
    }
    const base=p.flexibility,f=p.future;
    for(const r of group.slice(1)){
      const q=r.plan,u=q.flexibility,g=q.future;
      if(!q.finalistPenalty||!preservesPairs(p,q,target)||q.kept!==p.kept||q.lost>p.lost||q.cost>p.cost||r.danger>lead.danger||
         g.points<f.points||g.after+1<f.after||g.advancePairs<.9*f.advancePairs||
         g.twicePairs<.85*f.twicePairs)continue;
      // A strict loss of first draws needs a concrete route-preserving trim.
      if(r.ukeire<lead.ukeire&&!backfire(r,lead).gain&&!u.trim)continue;
      const extra=Math.max(0,u.quality-base.quality);
      // Shape is already priced in the base rating. Only offset an existing
      // two-draw tie-break, never pay twice or erase a dora/defense penalty.
      const trim=u.trim&&!base.trim&&u.triple>base.triple?u.triple/4:0;
      const credit=extra>=2?extra/20:0;
      u.bonus=Math.min(1,q.finalistPenalty,Math.max(credit,trim));
      q.finalistPenalty-=u.bonus;
      q.rating+=u.bonus;
    }
  }
  function evaluate(s,rows=m.analyze(s),{immediate=false}={}){
    if(!rows.length)return rows;
    const t=table(s),left=m.visibility(s).map(n=>4-n),best=Math.min(...rows.map(r=>r.shanten));
    const readyRows=new Map(rows.filter(r=>!r.shanten).map(r=>[r,ready(s,t,r)]));
    const live=rows.filter(r=>r.shanten?r.ukeire:readyRows.get(r).draw||readyRows.get(r).ron);
    const target=live.length?Math.min(...live.map(r=>r.shanten)):best;
    const fragile=target===0&&!s.riichi&&t.remaining>=20&&t.pressure<.65&&
      [...readyRows.values()].every(w=>w.ron<=2&&w.draw<=3&&w.points<7700);
    const searchNext=!immediate&&(target>0||fragile)&&t.remaining>=8&&rows.length>1?search(s,m.remaining(s)):null;
    const held=s.hand.concat((s.melds||[]).flat()),all=m.counts(held);
    const bonuses=(s.indicators||[]).map(m.dora);
    const dora=bonuses.reduce((n,x)=>n+all[x],held.filter(m.red).length);
    const isValue=x=>x>=31||x===(s.seat??27)||x===(s.round??27);
    const valueSets=m.types.filter(x=>isValue(x)&&all[x]>=3).length;
    const pressure=t.pressure*(t.protect?1.45:t.chase?.82:1)*(t.remaining<17?1.22:1)*
      (1+.24*Math.max(0,t.threats-1));
    const lastPlace=t.chase&&s.scores.slice(1).every((v,i)=>t.ahead(v,i+1,s.scores[0],0));
    const evidence=s.opponents.some(o=>o.riichi||o.river.length||o.melds?.length);
    const widest=rows.filter(r=>r.shanten===target).sort((a,b)=>b.ukeire-a.ukeire);
    for(const r of rows){
      r.danger=danger(r,t);
      const rebuild=fragile&&r.shanten===1&&r.ukeire>=12;
      const future=searchNext&&r.shanten>0&&(r.shanten===target||rebuild)?searchNext(r):null;
      const wait=readyRows.get(r)||null;
      const speed=Math.min(24,r.ukeire)+Math.max(0,r.ukeire-24)*.28;
      const shape=future?future.upgrade*.8+future.after*.42+future.twice*1.3+
        Math.log2(1+future.points/1000)*2.4:0;
      const dead=wait?!(wait.draw||wait.ron):!r.ukeire;
      const value=wait?Math.log2(1+wait.points/1000)*4+wait.ron*.9+wait.draw*.4+Math.min(12,wait.clears*2):0;
      const lost=3.5*r.bonus+(isValue(m.base(r.tile))&&all[m.base(r.tile)]===2&&left[m.base(r.tile)]?2:0);
      const goals=r.shanten>0&&r.shanten===target?routes(s,r,left,isValue):[];
      const route=goals.length?Math.min(4,goals[0].han)*(goals[0].steps===r.shanten?1.2:.35):0;
      const power=wait?Number(wait.points>=5200)+Number(wait.ron>=5):Math.min(2,valueSets+dora-r.bonus);
      const fold=[17,37,100][Math.min(target,2)]*pressure/(1+.24*power);
      // In fourth place on the last hand, folding cannot secure a higher place.
      // In first, a thin lead makes even a cheap direct hit significant.
      const margin=t.protect?s.scores[0]-Math.max(...s.scores.slice(1)):Infinity;
      const stakes=lastPlace?.55:margin<=3900?1.22:1;
      const cost=evidence?r.danger/100*(2+fold*stakes):0;
      // Above 24 copies the speed term heavily discounts extra draws. Restore
      // part of that weight for strict subsets with no compensating draws.
      const wider=r.shanten===target&&target>0&&widest.find(a=>a.ukeire>Math.max(24,r.ukeire)&&!backfire(r,a).gain);
      const exposure=wider?Math.min(4,(wider.ukeire-Math.max(24,r.ukeire))*.4)*(1-t.pressure):0;
      // Reward a deliberate rebuild only if the new shape has both broad
      // acceptance and substantially better follow-up waits.
      const reshape=rebuild&&future?.after>=4?Math.min(16,(future.after-3)*2+r.ukeire/4):0;
      const blocks=future&&r.shanten===target?structure(s,r,future):null;
      const rating=(blocks?.score||0)*(1-.75*t.pressure)+reshape-(r.shanten-best)*46+speed+shape+value+route-lost-cost-exposure-
        (r.furiten?7:0)-(dead?(t.remaining<4?0:52):0);
      r.plan={rating,finalistPenalty:0,lost,blocks,cost,exposure,reshape,future,wait,goals,dead,pressure:t.pressure,protect:t.protect,chase:t.chase,
        remaining:t.remaining,lastPlace,margin:margin===Infinity?null:margin,fold:fold*stakes>=48,kept:dora-r.bonus,valueSets};
    }
    const ordered=rows.slice().sort((a,b)=>a.tile-b.tile);
    calibrate(s,ordered,t,target);
    if(!immediate&&target===2&&t.remaining>=12){
      const finalists=ordered.filter(r=>r.plan.future&&!r.plan.dead&&r.shanten===2).sort((a,b)=>b.plan.rating-a.plan.rating);
      if(finalists.length)thirdDraw(s,finalists.filter(r=>finalists[0].plan.rating-r.plan.rating<=3).slice(0,4));
    }
    compareFinalists(ordered,t,target);
    compareShapes(s.hand,ordered,t,target);
    preferFlushSafety(s,t,ordered);
    for(const r of rows){
      const p=r.plan;
      p.valueRating=5*p.kept+Math.log2(1+(p.wait?.points||p.future?.points||0)/1000)*7+
        (p.goals[0]?.han||0)*(p.goals[0]?.steps===r.shanten?2:.5)-10*(r.shanten-target)+Math.min(12,r.ukeire)*.15-(p.dead?60:0);
    }
    return rows;
  }
  // The puzzle answer can be either candidate. Keep metrics in rating order
  // and keep the rating margin separate from the draw probabilities.
  function comparison(first,second){
    if(!first?.plan||!second?.plan||first.tile===second.tile)return null;
    const [best,other]=first.plan.rating>=second.plan.rating?[first,second]:[second,first];
    const a=best.plan,b=other.plan,gap=a.rating-b.rating,tied=gap<.0001;
    const x=m.code(best.tile),y=m.code(other.tile);
    const heading=tied?x+' and '+y+' are tied on the Balanced rating.':
      x+' over '+y+' · '+(gap<1.5?'close call, ':'')+margin(gap)+' coach units apart.';
    const facts=[],pair=(v,w)=>v+' vs '+w;
    const points=n=>n.toLocaleString('en-US');
    if(a.cost<b.cost&&best.danger<other.danger)
      facts.push(x+' has lower estimated danger'+(a.pressure>=.5?' under pressure':'')+' ('+pair(round(best.danger),round(other.danger))+').');
    if(best.furiten!==other.furiten)facts.push((best.furiten?x:y)+' leaves discard furiten.');
    if(a.dead!==b.dead)facts.push((a.dead?x:y)+' has no live improvement or ordinary win.');
    if(a.reshape&&best.shanten>other.shanten)
      facts.push(x+' rebuilds a thin wait for an average of '+a.future.after+' winning copies after improving.');
    if(a.flexibility?.bonus>0){
      const u=a.flexibility;
      facts.push(x+' recovered '+margin(u.bonus)+' coach units from the two-draw penalty for '+(u.trim?'keeping multiple routes and a live three-sided upgrade while reducing six blocks to five.':u.copies+' copies that improve shape without reducing shanten.'));
    }
    if(a.kept!==b.kept)facts.push('Dora kept · '+pair(a.kept,b.kept)+'.');
    if(a.wait&&b.wait){
      if(a.wait.points!==b.wait.points)facts.push('Average winning payment · '+pair(points(a.wait.points),points(b.wait.points))+' points.');
      if(a.wait.ron!==b.wait.ron)facts.push('Legal ron copies · '+pair(a.wait.ron,b.wait.ron)+'.');
    }
    const diff=backfire(best,other);
    if(!diff)facts.push('Shanten · '+pair(best.shanten,other.shanten)+'.');
    else facts.push(best.ukeire===other.ukeire?'Both keep '+best.ukeire+' improving copies.':
      'Improving copies · '+pair(best.ukeire,other.ukeire)+'.');

    const f=a.future,g=b.future;
    if(diff&&f&&g){
      facts.push('Within two draws, improve at least once · '+pair(f.advance+'%',g.advance+'%')+
        '. Improve twice · '+pair(f.twice+'%',g.twice+'%')+'.');
      if(f.points!==g.points)facts.push('Average self-draw payment on winning lines · '+pair(points(f.points),points(g.points))+' points.');
      if(f.third&&g.third&&f.third.copies!==g.third.copies)
        facts.push('Average wait after two improvements · '+pair(f.third.copies,g.third.copies)+' copies.');
      else if(f.after!==g.after)facts.push('Average follow-up copies · '+pair(f.after,g.after)+'.');
    }
    if(a.blocks&&b.blocks&&a.blocks.overlap!==b.blocks.overlap)
      facts.push((a.blocks.overlap<b.blocks.overlap?x:y)+' has fewer blocks competing for the same tile.');
    else if(a.inventory?.before.pairs>=3&&a.inventory.after.pairs===2&&b.inventory?.after.pairs>=3)
      facts.push(x+' keeps two pairs so one can become a triplet while the other stays the head.');
    else if(a.inventory?.before.blocks>=6&&a.inventory.after.blocks===5&&b.inventory?.after.blocks>5)
      facts.push(x+' trims a surplus block while keeping five candidates.');

    const route=p=>p.goals[0];
    const describe=g=>g?g.name+' ('+g.steps+' shanten, '+g.han+' han)':'none in the search';
    if(diff&&describe(route(a))!==describe(route(b)))
      facts.push('Possible scoring routes · '+pair(describe(route(a)),describe(route(b)))+'.');
    const calibration=(a.adjustment||0)-(b.adjustment||0);
    if(!tied&&calibration>0&&calibration+1e-9>=gap)
      facts.push('The fitted hand evaluation adds '+margin(calibration)+' more coach units to '+x+' than to '+y+'. Without that adjustment it would not lead.');
    if(!tied&&b.finalistPenalty>a.finalistPenalty&&b.finalistPenalty-a.finalistPenalty>=gap)
      facts.push('The two-draw comparison changed the order. '+y+' lost '+margin(b.finalistPenalty)+' coach units in that step.');
    const draws=[];
    if(diff&&(diff.loss||diff.gain)){
      const tiles=list=>list.map(d=>m.code(d.tile)+' × '+d.left).join(', ');
      const count=n=>n+(n===1?' copy':' copies');
      if(diff.loss&&diff.gain){
        draws.push(x+' keeps '+count(diff.gain)+' that '+y+' loses ('+tiles(diff.gained)+').',
          y+' keeps '+count(diff.loss)+' that '+x+' loses ('+tiles(diff.lost)+').');
      }else{
        const cut=diff.loss?x:y;
        draws.push(cut+' loses '+count(diff.loss||diff.gain)+' ('+tiles(diff.loss?diff.lost:diff.gained)+') and gains no new improving draws.');
      }
    }
    return {leader:tied?null:best.tile,gap,tied,heading,facts,draws,text:[heading,...facts,...draws].join(' ')};
  }
  function compare(best,other){
    return comparison(best,other)?.text||'';
  }
  return {patterns,confidence,evaluate,preferFlushSafety,shapeUpgrades,routeTrim,preservesPairs,compareFinalists,comparison,compare,backfire,orderedBackfire,secondLoss,signals,inventory,valueReason,table};
})(typeof module==='undefined'?Mahjong:require('./engine'),typeof module==='undefined'?Scoring:require('./score'));
if(typeof module!=='undefined')module.exports=Decision;
