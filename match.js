const Match=((m,sc,decision)=>{
  const names=['You','Aki','Ren','Sora'],winds=['East','South','West','North'];
  const sorted=a=>a.slice().sort(m.compare);
  const dealer=g=>g.firstDealer??g.round%4;
  const roster=g=>g.lineup?g.lineup.map(i=>names[i]):names;
  const seat=(g,i)=>(i-dealer(g)+4)%4;
  const title=g=>winds[Math.floor(g.round/4)]+' '+(g.round%4+1);
  const order=g=>[0,1,2,3].sort((a,b)=>g.scores[b]-g.scores[a]||((a-(g.firstDealer??0)+4)%4)-((b-(g.firstDealer??0)+4)%4));
  const closed=p=>p.melds.length===p.concealedKans.length;
  const distance=(p,hand=p.hand)=>m.distance(m.counts(hand),p.melds.length,m.counts(p.melds.flat()));
  const indicators=g=>g.dead.slice(4,4+g.kans+1);
  const log=(g,msg)=>g.log.push(msg);
  const levels=['Beginner','Intermediate','Advanced','Expert'];
  const styles=['Balanced','Aggressive','Defensive','Speed demon','Value hunter'];
  const styleOf=(g,i)=>g.styles?.[(g.lineup?.[i]??i)-1]??0;
  function create(length=4,random=Math.random,aka=true,difficulty=2,preferences=[0,0,0],unsorted=false){
    const g={length,aka,unsorted,difficulty,round:0,honba:0,sticks:0,scores:[25000,25000,25000,25000],history:[]};
    g.preferences=preferences.slice();
    g.styles=preferences.map(x=>x===-1?Math.floor(random()*styles.length):x);
    if(length===1){
      g.firstDealer=Math.floor(random()*4);
      g.lineup=[0,1,2,3];
      for(let i=3;i>1;i--){
        const j=1+Math.floor(random()*i);
        [g.lineup[i],g.lineup[j]]=[g.lineup[j],g.lineup[i]];
      }
    }
    deal(g,random);
    return g;
  }
  function deal(g,random=Math.random){
    const bag=m.wall(g.aka);
    for(let i=135;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
    g.dead=bag.splice(0,14);
    g.players=names.map((_,i)=>({hand:!i&&g.unsorted?bag.splice(0,13):sorted(bag.splice(0,13)),river:[],taken:[],melds:[],concealedKans:[],passed:[],riichi:false,temporary:false,ippatsu:false}));
    Object.assign(g,{wall:bag,kans:0,log:[],last:null,result:null,start:g.scores.slice(),pending:false,rob:false});
    g.reads=[];
    g.decisions=[];
    g.notes=[];
    g.recording=null;
    draw(g,dealer(g));
  }
  // Restore a playable wall without consulting any later replay frames.
  function practice(frame,random=Math.random){
    const g=structuredClone(frame),bag=m.wall(g.aka),shown=indicators(g);
    const used=g.players.flatMap(p=>[...p.hand,...p.melds.flat(),...p.river.filter((_,i)=>!p.taken.includes(i))]);
    for(const t of used.concat(shown)){
      const j=bag.indexOf(t);
      if(j<0)return null;
      bag.splice(j,1);
    }
    if(bag.length!==g.wall.length+14-shown.length)return null;
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    g.dead=bag.splice(0,14-shown.length);
    g.dead.splice(4,0,...shown);
    return Object.assign(g,{wall:bag,log:[],notes:[],history:[],decisions:[],result:null,recording:null,start:g.scores.slice()});
  }
  function draw(g,i,kan=false){
    const p=g.players[i];
    Object.assign(g,{turn:i,phase:'turn',replacement:kan,banned:[],called:false,rob:false});
    p.temporary=false;
    if(i||!g.unsorted)p.hand=sorted(p.hand);
    if(kan){
      p.hand.push(g.dead[g.kans]);
      g.dead[g.kans++]=g.wall.shift();
    }else p.hand.push(g.wall.pop());
  }
  function publicState(g,i){
    const p=g.players[i],others=[1,2,3].map(d=>g.players[(i+d)%4]);
    return {aka:!!g.aka,hand:p.hand,own:p.river,melds:p.melds,indicators:indicators(g),allowComplete:true,
      extra:others.flatMap(o=>o.melds.flat()),rivers:g.players.flatMap(o=>o.river.filter((_,j)=>!o.taken.includes(j))),
      opponents:others.map(({river,riichi,passed,melds},j)=>({river,riichi,passed,melds,seat:27+seat(g,(i+j+1)%4)})),
      seat:27+seat(g,i),round:27+Math.floor(g.round/4),concealedKans:p.concealedKans,riichi:p.riichi,
      rules:g.rules,called:g.called,remaining:g.wall.length,final:g.round>=g.length-1,firstRiichi:!!g.rules?.double&&!p.river.length&&untouched(g),doubleRiichi:!!p.double,kiriage:!!g.rules?.kiriage,
      tieOrder:[0,1,2,3].map(d=>(i+d-(g.firstDealer??0)+4)%4),
      scores:[0,1,2,3].map(d=>g.scores[(i+d)%4]),honba:g.honba,sticks:g.sticks};
  }
  function legalDiscards(state,banned){
    // Kuikae applies to both versions of a five. Riichi locks the exact draw.
    const drawn=state.hand.at(-1);
    return m.analyze(state).filter(row=>
      !banned.includes(m.base(row.tile))&&(!state.riichi||row.tile===drawn)
    );
  }
  function analyze(g,i){
    const p=g.players[i],state=publicState(g,i);
    const rows=legalDiscards(state,g.banned);
    for(const r of rows)r.declare=!p.riichi&&closed(p)&&!g.called&&r.shanten===0&&g.scores[i]>=1000&&g.wall.length>=4;
    return m.rank(decision.evaluate(state,rows),'Balanced',state.opponents.some(o=>o.riichi));
  }
  function waits(p){
    if(distance(p)!==0)return [];
    const seen=m.counts(p.hand.concat(p.melds.flat()));
    return m.types.filter(t=>seen[t]<4&&distance(p,p.hand.concat(t))===-1);
  }
  // Before an uninterrupted first draw, only earlier seats have discarded.
  // Rivers and melds survive both sampled deals and replay restoration.
  function firstTurnYakuman(g,i,tsumo){
    if(!g.rules?.firstTurn||!tsumo||g.phase!=='turn'||g.turn!==i||g.called||g.replacement||
       g.rob||g.kans||g.players[i].riichi||!untouched(g))return null;
    const position=seat(g,i);
    if(!g.players.every((p,j)=>p.river.length===(seat(g,j)<position?1:0)))return null;
    return i===dealer(g)?'tenhou':'chiihou';
  }
  function renhouEligibility(g,i,tsumo){
    const mode=g.rules?.renhou;
    if((mode!==1&&mode!==2)||tsumo||g.phase!=='react'||g.last?.from!==g.turn||
       i===dealer(g)||g.players[i].riichi||g.called||g.rob||g.kans||g.replacement||!untouched(g))return 0;
    // The current discard is already in the river. Only later seats have yet to draw.
    const from=seat(g,g.turn);
    if(seat(g,i)<=from||g.players[g.turn].river[0]!==g.last.tile)return 0;
    return g.players.every((p,j)=>p.river.length===(seat(g,j)<=from?1:0))?mode:0;
  }
  function win(g,i,tsumo,settle=false){
    const p=g.players[i], hand=tsumo?p.hand:p.hand.concat(g.last.tile);
    if(tsumo&&g.called)return null;
    // The declarer holds all four copies, ruling out a thirteen-sided wait.
    if(g.rob==='concealed'&&(tsumo||i===g.last.from||p.melds.length||p.hand.includes(g.last.tile)||!sc.isKokushi(hand)))return null;
    const events=[];
    if(p.ippatsu&&p.riichi)events.push('Ippatsu');
    if(tsumo&&g.replacement)events.push('Rinshan kaihou');
    else if(g.rob===true)events.push('Chankan');
    else if(!g.wall.length&&!g.replacement)events.push(tsumo?'Haitei':'Houtei');
    const ura=p.riichi&&settle?g.dead.slice(9,10+g.kans):[];
    const r=sc.score({rules:g.rules,hand,melds:p.melds,concealedKans:p.concealedKans,seat:27+seat(g,i),round:27+Math.floor(g.round/4),
      indicators:indicators(g).concat(ura),tsumo,riichi:p.riichi,doubleRiichi:!!p.double,kiriage:!!g.rules?.kiriage,honba:g.honba,sticks:g.sticks,events,renhou:renhouEligibility(g,i,tsumo),firstTurnYakuman:firstTurnYakuman(g,i,tsumo)});
    if(!r)return null;
    r.ura=ura;
    r.blocked=!tsumo&&(p.temporary||p.locked||waits(p).some(t=>p.river.some(x=>m.base(x)===t)));
    return r;
  }
  function remove(a,t){const j=a.indexOf(t);if(j<0)throw Error('Missing tile');a.splice(j,1);}
  function reviewMove(g,independent,move,rows=[],choices=[]){
    const p=g.players[0],threats=g.players.slice(1).flatMap((o,i)=>o.riichi?[i]:[]);
    const note={remaining:g.wall.length,independent:!!independent,hand:p.hand.slice(),melds:p.melds.slice(),move:move.type,
      tile:g.phase==='react'?g.last.tile:move.tile,level:'OK',reason:'',frame:g.recording?.frames.length-1,used:move.tiles};
    const flag=(level,reason)=>Object.assign(note,{level,reason});
    if(g.phase==='react'){
      if(choices.some(a=>a.type==='Ron')&&move.type!=='Ron')
        flag('Blunder','You passed a legal ron. This gives up a win and causes furiten '+(p.riichi?'for the rest of this hand.':'until your next draw.'));
      else if(move.tiles){
        const advice=callAdvice(g,0,move);
        note.calls=advice.yes;
        note.reason=advice.text;
        if(!advice.yes)note.level='Review call';
      }else if(move.type==='Pass'&&choices.length){
        const recommended=choices.find(a=>callAdvice(g,0,a).yes);
        note.calls=!recommended;
        if(recommended)flag('Review call','Consider '+recommended.type+'. '+callAdvice(g,0,recommended).text);
        else note.reason='Passing keeps your hand flexible.';
      }else note.reason=move.type==='Ron'?'You claimed a legal win.':'You kept your current shape. Available calls included '+[...new Set(choices.map(a=>a.type))].join(', ')+'.';
    }else if(move.type!=='Tsumo'&&win(g,0,true)?.valid){
      flag('Blunder','You could have declared tsumo on '+m.name(p.hand.at(-1))+'. Check for a win before choosing a discard or kan.');
    }else if(move.type==='Tsumo')note.reason='You claimed a legal self-draw win.';
    else if(move.type==='Kan')note.reason='A kan adds a replacement draw and reveals another dora indicator for everyone.';
    else {
      if(rows.length<2)return;
      const a=rows.find(r=>r.tile===move.tile),b=m.rank(rows,'Balanced',!!threats.length)[0];
      const fast=m.rank(rows,'Efficiency',false)[0];
      note.efficient=a.shanten===fast.shanten&&a.ukeire===fast.ukeire;
      if(threats.length){
        const push=r=>threats.some(i=>r.risks[i].value>=40);
        if(rows.some(r=>push(r)!==push(b)))note.pressure=push(a)===push(b);
      }
      if(a.declare&&a.plan?.wait)note.reach=(move.type==='Riichi')===a.plan.wait.lock;
      const summary=r=>({tile:r.tile,steps:r.shanten,outs:r.ukeire,risk:m.label(r.danger),furiten:r.furiten,bonus:r.bonus,
        after:r.plan?.future?.after,points:r.plan?.wait?.points,ron:r.plan?.wait?.ron});
      note.actual=summary(a);
      if(a.plan&&b.plan){
        note.gap=Math.max(0,Math.round(10*(b.plan.rating-a.plan.rating))/10);
        note.recommended=b.tile;
        // Only grade value when another cut offers comparable speed and safety.
        const comparable=rows.filter(r=>r.plan&&r.shanten===a.shanten&&r.ukeire===a.ukeire&&
          m.label(r.danger)===m.label(a.danger)&&r.furiten===a.furiten);
        const worth=r=>r.plan.wait?.points??(-r.bonus);
        if(comparable.some(r=>worth(r)!==worth(a)))note.value=comparable.every(r=>worth(r)<=worth(a));
      }
      if(a.tile===b.tile)note.reason='This matched the balanced suggestion.';
      else{
        note.other=summary(b);
        const loss=a.shanten-b.shanten,outs=b.ukeire-a.ukeire;
        const safe=threats.find(i=>a.risks[i].value>=70&&b.risks[i].value===0);
        if(safe!==undefined)
          flag('Risky push',roster(g)[safe+1]+' was in riichi. '+m.name(b.tile)+' was safe against them ('+b.risks[safe].reason+'). Consider folding if your hand is far from ready.');
        else if(a.plan?.wait&&a.plan.dead&&!b.plan.dead&&a.plan.remaining>=4)
          flag('Dead wait','No unseen tile gives this wait an ordinary legal win. Check your yaku and visible copies before committing.');
        else if(a.plan&&b.plan.rating-a.plan.rating<1.5)
          flag('Trade-off','The balanced estimates are close. Either choice is reasonable.');
        else if(a.danger<b.danger&&(threats.length||a.plan?.pressure>=.5)||a.bonus<b.bonus||b.furiten&&!a.furiten)
          flag('Trade-off','Your choice '+(a.bonus<b.bonus?'kept more dora.':b.furiten&&!a.furiten?'avoided furiten.':'reduced estimated danger against riichi.'));
        else if(a.furiten&&!b.furiten&&b.shanten===0&&b.ukeire)
          flag('Furiten','Your wait overlaps your discards. The alternative keeps ron possible if you have a yaku.');
        else if(loss<0)flag('Trade-off','Your choice favors speed. The alternative balances risk and the availability of legal wins.');
        else if(loss>0&&a.plan?.reshape&&a.plan.future?.after>=4)
          flag('Trade-off','You gave up a narrow wait for a wider potential hand. '+a.ukeire+' draws improve to an average of '+a.plan.future.after+' winning copies.');
        else if(loss>0)flag('Blunder','You moved '+loss+' step'+(loss===1?'':'s')+' further from winning than necessary. Compare shanten before counting improving tiles.');
        else if(b.plan?.future?.after>a.plan?.future?.after+1&&outs<=1)
          flag('Shape','After an improving draw, the alternative leaves more ways to improve again. Compare the follow-up counts.');
        else if(b.plan?.wait?.points>a.plan?.wait?.points&&outs<=0)
          flag('Hand value','The other wait has higher average payments on ordinary winning tiles.');
        else if(loss===0&&outs>0)flag(outs>=4&&outs>=b.ukeire/2?'Blunder':'Efficiency','At the same shanten, the alternative keeps '+outs+' more unseen improving '+(outs===1?'copy.':'copies.'));
        else if(a.bonus>b.bonus)flag('Dora','The alternative keeps more dora for hand value.');
        else note.reason='Comparable efficiency or a different balance of speed and risk.';
      }
    }
    const wait=rows.find(r=>r.tile===move.tile)?.plan?.wait;
    if(wait?.action&&move.type!=='Kan'&&move.type!=='Tsumo'&&wait.action!=='Riichi locked'&&wait.lock!==(move.type==='Riichi')){
      if(note.level==='OK')note.level='Riichi choice';
      note.reason+=' '+wait.action+' was preferred. '+wait.reason;
    }
    (g.notes??=[]).push(note);
  }
  function discard(g,t,declare=false,rows){
    const p=g.players[g.turn];
    if(g.phase!=='turn'||g.banned.includes(m.base(t))||(p.riichi&&t!==p.hand.at(-1)))throw Error('Illegal discard');
    if(declare){
      const rest=p.hand.slice();remove(rest,t);
      if(p.riichi||!closed(p)||g.called||g.scores[g.turn]<1000||g.wall.length<4||distance(p,rest)!==0)throw Error('Illegal riichi');
    }
    if(p.riichi&&win(g,g.turn,true)?.valid)p.locked=true;
    if(g.turn===0&&rows&&!p.riichi){
      const best=m.rank(rows,'Efficiency',false)[0],actual=rows.find(r=>r.tile===t);
      (g.decisions??=[]).push({hand:p.hand.slice(),tile:t,best:best.tile,
        shanten:actual.shanten,fast:best.shanten,outs:actual.ukeire,max:best.ukeire,safer:actual.danger<best.danger});
    }
    if(g.unsorted&&!g.turn&&p.hand.at(-1)===t)p.hand.pop();else remove(p.hand,t);if(g.turn||!g.unsorted)p.hand=sorted(p.hand);p.ippatsu=false;
    g.last={from:g.turn,tile:t};p.river.push(t);
    g.pending=declare;g.phase='react';
    log(g,roster(g)[g.turn]+(declare?' · Riichi · ':' · ')+m.code(t));
  }
  function canRiichiAnkan(g){
    const p=g.players[g.turn];
    if(!p.riichi||!closed(p)||g.phase!=='turn'||g.called||g.kans>=4||!g.wall.length)return false;
    const drawn=p.hand.at(-1);
    if(drawn==null)return false;
    const rank=m.base(drawn);
    const locked=p.hand.slice(0,-1);
    const triplet=locked.filter(t=>m.base(t)===rank);
    if(triplet.length!==3)return false;

    const before=waits({...p,hand:locked});
    const after=waits({
      hand:locked.filter(t=>m.base(t)!==rank),
      melds:[...p.melds,[...triplet,drawn]]
    });
    // waits() enumerates base ranks in tile order, independent of visible copies.
    if(!before.length||before.length!==after.length||before.some((t,i)=>t!==after[i]))return false;

    // A fixed triplet must occur in every completion, including lower-scoring
    // alternatives. Removing it then leaves exactly the post-kan groupings.
    const fixed=p.melds.map(group=>group.map(m.base));
    return before.every(wait=>{
      let found=false,alwaysTriplet=true;
      sc.decompositions(m.counts([...locked,wait]),fixed,null,groups=>{
        found=true;
        if(!groups.some(group=>group.length===3&&group.every(t=>t===rank)))alwaysTriplet=false;
      });
      return found&&alwaysTriplet;
    });
  }
  function kanOptions(g){
    const p=g.players[g.turn];
    if(p.riichi)return canRiichiAnkan(g)?[p.hand.at(-1)]:[];
    if(g.called||g.kans>=4||!g.wall.length)return [];
    const c=m.counts(p.hand);
    return m.types.filter(t=>c[t]===4||c[t]&&p.melds.some(a=>a.length===3&&a.every(x=>m.base(x)===t))).map(t=>p.hand.find(x=>m.base(x)===t));
  }
  function interrupt(g){for(const p of g.players)p.ippatsu=false;}
  function kan(g,t){
    if(g.phase!=='turn'||!kanOptions(g).includes(t))throw Error('Illegal kan');
    const from=g.turn,concealed=g.players[from].hand.filter(x=>m.base(x)===m.base(t)).length===4;
    // Keep true for added kans in existing saves. Commit only after ron resolves.
    const attempt={rob:concealed?'concealed':true,last:{from,tile:t},phase:'react'};
    log(g,roster(g)[from]+(concealed?' · Concealed kan ':' · Added kan ')+m.code(t));
    if(concealed&&!g.players.some((_,i)=>reactions({...g,...attempt},i).length))return completeKan(g,from,t,true);
    Object.assign(g,attempt);
  }
  function completeKan(g,from,t,concealed){
    const p=g.players[from];
    if(concealed){
      p.concealedKans.push(p.melds.length);
      p.melds.push(p.hand.filter(x=>m.base(x)===m.base(t)));p.hand=p.hand.filter(x=>m.base(x)!==m.base(t));
    }else{
      remove(p.hand,t);
      const index=p.melds.findIndex(a=>a.length===3&&a.every(x=>m.base(x)===m.base(t)));
      p.melds[index].push(t);
      const call=p.sources?.[index];
      if(call)p.sources[index]={...call,added:t};
    }
    interrupt(g);
    return draw(g,from,true);
  }
  function reactions(g,i){
    const {from,tile:id}=g.last,t=m.base(id),p=g.players[i],choices=[];
    if(i===from)return choices;
    const r=win(g,i,false);
    if(r?.valid&&!r.blocked)choices.push({type:'Ron',priority:3});
    if(g.rob||p.riichi||!g.wall.length)return choices;
    function add(type,needed,priority,tiles=[]){
      const rest=p.hand.slice(),banned=[t];
      for(const x of tiles)remove(rest,x);
      if(needed.length){
        for(const x of new Set(rest.filter(v=>m.base(v)===needed[0]).sort((a,b)=>b-a))){
          if(type!=='Chi'&&tiles.length&&x>tiles.at(-1))continue;
          add(type,needed.slice(1),priority,[...tiles,x]);
        }
        return;
      }
      const group=sorted([...tiles,id]);
      if(type==='Chi'){
        if(t===m.base(group[0])&&t%9<=5)banned.push(t+3);
        if(t===m.base(group[2])&&t%9>=3)banned.push(t-3);
      }
      if(type!=='Kan'&&!rest.some(x=>!banned.includes(m.base(x))))return;
      choices.push({type,tiles,group,priority,banned});
    }
    add('Pon',[t,t],2);
    if(g.kans<4)add('Kan',[t,t,t],2);
    if(i===(from+1)%4&&t<27)for(let x=t-2;x<=t;x++){
      if(x>=0&&x%9<=6&&Math.floor(x/9)===Math.floor(t/9))add('Chi',[x,x+1,x+2].filter(v=>v!==t),1);
    }
    return choices;
  }
  function callAdvice(g,i,a){
    if(g.rob==='concealed'&&a.type==='Ron')return {yes:true,text:'Claim ron. This tile completes Kokushi Musou, the only hand that can rob a concealed kan.'};
    if(a.type==='Ron')return {yes:true,text:'Claim ron before any other calls. Check the table rules for simultaneous claims.'};
    const p=g.players[i],t=g.last.tile;
    const value=x=>x>=31||x===27+seat(g,i)||x===27+Math.floor(g.round/4);
    const guaranteed=[...p.melds,a.group].some(group=>group[0]===group[1]&&value(group[0]));
    
    const hand=p.hand.slice();a.tiles.forEach(x=>remove(hand,x));
    const after={hand,melds:[...p.melds,a.group]};
    const threat=g.players.some((o,j)=>j!==i&&o.riichi);
    if(a.type==='Kan'){
      const yes=guaranteed&&!threat&&distance(after)<=1;
      return {yes,text:(threat?'A riichi opponent can benefit from the extra indicator and ura. ':'')+
        (guaranteed?'You have yakuhai. ':'Check for a reliable open yaku first. ')+'A replacement draw changes the hand.'};
    }
    // Model the mandatory discard, including kuikae. Move the claimed tile
    // out of the visible rivers so its copy in the meld is counted only once.
    const s=publicState(g,i);
    remove(s.rivers,t);
    Object.assign(s,after,{called:true});
    const legal=legalDiscards(s,a.banned);
    const candidates=decision.evaluate(s,legal,{immediate:true});
    const best=m.rank(candidates,'Balanced',threat)[0];
    if(!best)return {yes:false,text:'No legal follow-up discard.'};
    const kept=hand.slice();remove(kept,best.tile);
    const simple=kept.concat(after.melds.flat()).map(m.base).every(x=>x<27&&x%9>0&&x%9<8);
    const faster=best.shanten<distance(p);
    const exposed=decision.table(s).opponents.some((o,j)=>o.pressure>=.6&&best.risks[j].value>=70);
    const ready=best.plan.wait;
    const yes=faster&&!best.plan.dead&&(ready?ready.ron>0:guaranteed||simple)&&
      (!exposed||ready?.points>=5200);
    const why=ready?(ready.ron?ready.ron+' unseen copies allow ron.':best.furiten?'Your wait would be furiten.':'No ordinary ron win remains.'):
      guaranteed?'The value set supplies yakuhai.':simple?'Keep all simples for tanyao.':'Check for a reliable open yaku before committing.';
    return {yes,faster,maintains:best.shanten<=distance(p),exposed,guaranteed,simple,ready,dead:best.plan.dead,kept:best.plan.kept,
      rating:best.plan.rating-46*best.shanten,text:'After calling, discard '+m.code(best.tile)+' for '+(best.shanten?best.shanten+' shanten':'tenpai')+
      ' with '+best.ukeire+' improving copies. '+why+(faster?'':' This does not reduce shanten.')+
      (exposed?' The discard is risky against riichi.':'')+(closed(p)?' Opening gives up riichi and closed self-draw.':'')};
  }
  const untouched=g=>g.players.every(p=>!p.melds.length);
  function nine(g){
    const p=g.players[g.turn];
    return !!g.rules?.aborts&&g.phase==='turn'&&!p.river.length&&untouched(g)&&
      new Set(p.hand.map(m.base).filter(x=>x>=27||x%9===0||x%9===8)).size>=9;
  }
  function abort(g,reason){
    if(reason==='Nine terminals and honors'&&!nine(g))throw Error('Illegal abort');
    return finish(g,null,false,[],reason);
  }
  function liability(p,s){
    for(const [id,first,count] of [['dragons',31,3],['bigwinds',27,4]]){
      const component=s.yaku.find(y=>y.id===id);
      if(!component)continue;
      const indices=p.melds.flatMap((a,i)=>a[0]>=first&&a[0]<first+count?[i]:[]);
      if(indices.length===count)return {payer:p.sources?.[indices.at(-1)]?.from,units:component.yakumanUnits};
    }
  }
  function finish(g,winner=null,tsumo=false,others=[],aborted=''){
    const rules=g.rules||{},east=dealer(g),before=g.scores.slice();
    let winners=winner===null?[]:[winner,...others],nagashi=false;
    if(!aborted&&winner===null&&rules.nagashi&&!g.wall.length){
      winners=[0,1,2,3].map(j=>(j+east)%4).filter(i=>{
        const p=g.players[i];
        return p.river.length&&!p.taken.length&&p.river.every(x=>m.base(x)>=27||[0,8].includes(m.base(x)%9));
      });
      if(winners.length){nagashi=true;tsumo=true;}
    }
    const drawHand=!winners.length,ready=drawHand&&!aborted?g.players.map(p=>distance(p)===0):[];
    const awards=[];
    if(ready.length){
      const n=ready.filter(Boolean).length;
      if(n>0&&n<4)ready.forEach((yes,i)=>g.scores[i]+=yes?3000/n:-3000/(4-n));
    }
    for(const i of winners){
      const score=nagashi?{payment:sc.payments({han:5,fu:30,tsumo:true,dealer:i===east,honba:g.honba,sticks:g.sticks}),valid:true}:
        win(g,i,tsumo,true);
      if(!score?.valid||score.blocked)throw Error('Invalid win');
      const pay=score.payment;
      const responsibility=rules.pao&&!nagashi?liability(g.players[i],score):undefined;
      const payer=responsibility?.payer;
      const charges=[0,0,0,0];
      if(tsumo)g.players.forEach((_,j)=>{if(i!==j)charges[j]=pay.amounts[j===east?2:0];});
      else charges[g.last.from]=pay.amounts[0];
      if(payer!=null){
        if(tsumo){
          const unit=sc.payments({yakuman:responsibility.units,tsumo:true,dealer:i===east,honba:g.honba});
          for(let j=0;j<4;j++)if(j!==i)charges[j]-=unit.amounts[j===east?2:0];
          charges[payer]+=unit.total;
        }else if(payer!==g.last.from){
          const half=responsibility.units*(i===east?24000:16000);
          charges[g.last.from]-=half;charges[payer]+=half;
        }
      }
      g.scores[i]+=pay.total;
      charges.forEach((v,j)=>g.scores[j]-=v);
      awards.push({i,score,payer,charges});
      g.sticks=0;
    }
    winner=winners.includes(0)?0:winners[0]??null;
    const score=awards.find(a=>a.i===winner)?.score||null;
    // A later award can bring an earlier payer back above zero.
    const bankrupt=rules.tobi===true?g.scores.flatMap((points,i)=>points<0?[i]:[]):[];
    const repeat=g.length!==1&&!!(aborted||(drawHand?ready[east]:winners.includes(east)));
    const goal=Math.max(...g.scores)>=30000;
    const stop=!!rules.agari&&g.round>=g.length-1&&winners.includes(east)&&order(g)[0]===east&&goal;
    const extended=rules.west&&g.length===8;
    const end=bankrupt.length>0||g.length===1||stop||(!aborted&&extended&&g.round>=8&&goal)||
      (!repeat&&g.round+1>=g.length&&(!extended||goal||g.round>=11));
    const leftover=end?g.sticks:0;
    if(leftover){g.scores[order(g)[0]]+=1000*leftover;g.sticks=0;}
    g.result={bankrupt,winner,winners,awards,nagashi,aborted,tsumo,ready,repeat:repeat&&!end,score,end:!!end,leftover,before};
    g.history.push({bankrupt,round:title(g),honba:g.honba,winner,winners,aborted,nagashi,tsumo,scores:g.scores.slice(),notes:g.notes||[]});
    g.phase='result';
  }
  // Project only the rotation already decided by finish(). Repeats can
  // add hands and a West extension can end before its fourth slot.
  function nextHand(g){
    if(g.phase!=='result'||g.result.end||g.length===1)return null;
    const repeat=g.result.repeat,round=g.round+Number(!repeat);
    const upcoming={round,firstDealer:g.firstDealer};
    const extension=round>=g.length;
    const remaining=(extension?12:g.length)-round;
    return {round,title:title(upcoming),dealer:dealer(upcoming),repeat,extension,remaining,
      allLast:remaining===1,honba:repeat||g.result.winner===null?g.honba+1:0};
  }
  function next(g,random=Math.random){
    const upcoming=nextHand(g);
    if(!upcoming)return;
    g.honba=upcoming.honba;
    g.round=upcoming.round;
    deal(g,random);
  }
  const profiles=[
    ['Balanced','Takes fast calls with a clear yaku.','Balances wait width, payment and the option to defend.','Avoids risky pushes with distant hands.'],
    ['Aggressive','Will open for a faster winning chance.','Often declares even with a narrow wait.','Pushes more often with a live wait.'],
    ['Defensive','Keeps the hand closed when pressure rises.','Prefers a legal silent win under pressure.','Preserves a second safe discard when folding.'],
    ['Speed demon','Takes useful calls early, including low-value hands.','Prefers immediate ron access.','Accepts lower value to get ready faster.'],
    ['Value hunter','Prefers hands with bonus tiles or a scoring route.','Locks in when the payment gain is meaningful.','Pushes further for valuable ready hands.']
  ];
  function readTable(g,i){
    const s=publicState(g,i),{ahead,...t}=decision.table(s);
    const strong=t.opponents.filter(o=>o.pressure>=.6);
    const lead=order(g)[0]===i;
    const cushion=g.scores[i]-Math.max(...s.scores.slice(1));
    return {...t,lead,cushion,final:s.final&&g.length>1,
      danger:strong.length>0,multiple:strong.length>1,late:t.remaining<=16};
  }
  // All seat-dependent choices see only the public table and the actor's tiles.
  function botPlan(g,i,rows){
    const style=styleOf(g,i),expert=g.difficulty===3,table=readTable(g,i);
    const {danger,late,final,lead,cushion,multiple}=table;
    const protect=expert&&final&&lead;
    const chase=expert&&final&&!lead;
    const ranked=styleRank(rows,style,danger);
    const safe=rows.filter(r=>r.danger<15);
    const push=[1,1.45,.6,1.15,1][style];
    const score=r=>{
      const p=r.plan,w=p.wait;
      let n=expert?styleScore(r,style,danger):p.rating;
      if(p.dead&&table.remaining>=4)n-=40;
      if(chase&&w){
        // Prefer the chance of an actual overtake to raw hand value.
        n+=Math.min(38,6*w.clears)+(w.placementGain?7:0);
        if(!w.clears&&table.gap>1000)n-=Math.min(14,table.gap/1500);
      }
      if(protect&&w?.silentRon)n+=5;
      if(danger){
        const risk=r.danger/100;
        const expensive=w&&w.points>=5200&&w.ron>=3;
        const canPass=chase&&w?.clears>0;
        const penalty=(multiple?28:12)+(protect?Math.min(58,24+cushion/800):0)+(late&&r.shanten>1?12:0);
        n-=risk*penalty*(expensive||canPass?.35:1)/push;
        if(expert&&safe.length&&r.danger<15&&g.players[i].hand.filter(x=>x===r.tile).length>1)n+=2;
      }
      return n;
    };
    const r=expert?ranked.slice().sort((a,b)=>score(b)-score(a))[0]:ranked[0];
    const w=r.plan.wait;
    let declare=!!(r.declare&&w?.lock);
    if(r.declare&&w?.reachRon&&!r.furiten){
      if(style===1||style===3&&!w.silentRon)declare=true;
      if(style===2&&danger&&w.silentRon)declare=false;
      if(style===4&&w.reach-w.silent>=1000)declare=true;
      if(expert){
        if(protect&&w.silentRon)declare=false;
        else if(chase&&w.placementGain)declare=true;
        else if(w.silentRon&&((danger&&w.reachRon<4)||w.silent>=7700||table.remaining<8))declare=false;
        else if(!w.silentRon&&!(protect&&danger&&w.reachRon<4))declare=true;
      }
    }
    return {r,declare,table};
  }
  function botCall(g,i,opts){
    const level=g.difficulty??2,style=styleOf(g,i);
    if(!opts.length||opts[0].type==='Ron')return opts[0];
    if(level===0)return;
    const read=readTable(g,i),threat=read.danger;
    if(style===2&&threat&&!read.late)return;
    let pick,score=-Infinity;
    for(const a of opts){
      if(level===1&&a.type!=='Pon'&&!(style===3&&a.type==='Chi'))continue;
      const v=callAdvice(g,i,a);
      let yes=v.yes;
      if(a.type!=='Kan'){
        if(style===1&&v.exposed&&v.faster&&v.ready?.ron)yes=true;
        if(style===3&&v.maintains&&!v.dead&&!v.exposed&&v.guaranteed&&!threat&&!v.ready)yes=true;
        if(style===4&&closed(g.players[i]))yes=yes&&(v.kept>=2||v.ready?.points>=5200);
        if(style===2&&!v.ready&&!v.guaranteed)yes=false;
      }
      if(level>=2){
        if(a.type==='Kan'&&(threat||read.late))continue;
        if(threat&&!v.ready&&(style!==1||read.multiple||v.exposed))continue;
        if(v.exposed&&(!v.ready||v.ready.points<3900||read.multiple&&v.ready.points<8000))continue;
        if(level===3&&a.type!=='Kan'){
          if(read.final&&!read.lead&&v.ready&&!v.ready.clears&&read.gap>v.ready.points*2&&closed(g.players[i])&&!read.late)continue;
          if(read.final&&read.lead&&threat&&v.exposed)continue;
          if(v.faster&&v.ready?.ron&&!v.exposed&&(read.late||read.final&&(read.lead||v.ready.clears>0)))yes=true;
        }
      }
      if(!yes)continue;
      if(level!==3)return a;
      const rating=(v.rating??-200)+(style===4?8*(v.kept||0):0);
      if(rating>score){pick=a;score=rating;}
    }
    return pick;
  }
  function styleRank(rows,style,threat){
    if(!style)return rows;
    return rows.slice().sort((a,b)=>styleScore(b,style,threat)-styleScore(a,style,threat));
  }
  function styleScore(r,style,threat){
      const p=r.plan,wait=p?.wait;
      const base=p?.rating??(-46*r.shanten+r.ukeire);
      if(!style)return base;
      const risk=threat?r.danger/100:0;
      // Discount some of the danger penalty without ever rewarding extra danger.
      if(style===1)return base+(p?.cost||0)*.75+r.ukeire*.4+(p?0:Math.log2(1+r.ukeire)-r.bonus*2);
      if(style===2)return base-risk*72-r.danger*.05;
      if(style===3)return -60*r.shanten+r.ukeire-risk*10-(p?.dead?55:0)-(r.furiten?8:0)-r.bonus;
      const points=wait?.points||p?.future?.points||0;
      return base-10*r.bonus+Math.log2(1+points/1000)*5+2*(p?.goals?.[0]?.han||0);
  }
  function resolve(g,human=null,auto=false,policy=botCall){
    if(g.phase!=='react')return;
    const {from,tile:t}=g.last;
    let best=null;
    const claims=[];
    for(let d=1;d<=3;d++){
      const i=(from+d)%4,p=g.players[i],opts=reactions(g,i);
      const choice=i===0&&!auto?human:policy(g,i,opts);
      const a=g.rob?opts.find(o=>o.type===choice?.type):choice;
      if(a?.type!=='Ron'&&opts.some(x=>x.type==='Ron')){p.temporary=true;if(p.riichi)p.locked=true;}
      if(a?.type==='Ron')claims.push(i);
      if(a&&(!best||a.priority>best.priority))best={...a,i};
    }
    if(claims.length===3&&g.rules?.ron===2)return abort(g,'Triple ron');
    if(best?.type==='Ron')return finish(g,best.i,false,g.rules?.ron?claims.slice(1):[]);
    if(g.rob){
      const concealed=g.rob==='concealed';
      if(concealed)g.last=null; // The announced tile never entered a discard pile.
      return completeKan(g,from,t,concealed);
    }
    for(const p of g.players)if(p.riichi)p.passed.push(t);
    if(g.pending){
      const p=g.players[from];p.double=!!g.rules?.double&&untouched(g)&&p.river.length===1;p.riichi=true;p.ippatsu=true;p.declared=p.river.length-1;
      g.scores[from]-=1000;g.sticks++;g.pending=false;
    }
    if(g.rules?.aborts){
      if(g.players.every(p=>p.riichi))return abort(g,'Four riichi');
      if(g.kans===4&&g.players.filter(p=>p.melds.some(a=>a.length===4)).length>1)return abort(g,'Four kans');
      if(!best&&t>=27&&t<=30&&untouched(g)&&g.players.every(p=>p.river.length===1&&p.river[0]===t))return abort(g,'Four identical winds');
    }
    if(!g.wall.length)return finish(g);
    if(!best)return draw(g,(from+1)%4);
    const p=g.players[best.i],source=g.players[from];
    source.taken.push(source.river.length-1);
    (p.sources??=[])[p.melds.length]={from,tile:t};
    best.tiles.forEach(x=>remove(p.hand,x));p.melds.push(best.group);
    interrupt(g);log(g,roster(g)[best.i]+' · '+best.type+' on '+m.code(t));
    if(best.type==='Kan')return draw(g,best.i,true);
    Object.assign(g,{phase:'turn',turn:best.i,banned:best.banned,called:true,replacement:false});
  }
  function bot(g,random=Math.random){
    const i=g.turn,p=g.players[i];
    if(win(g,i,true)?.valid)return finish(g,i,true);
    if(nine(g)&&distance(p)>=4)return abort(g,'Nine terminals and honors');
    if(p.riichi){
      const drawn=p.hand.at(-1);
      return canRiichiAnkan(g)?kan(g,drawn):discard(g,drawn);
    }
    const level=g.difficulty??2,style=styleOf(g,i),threat=g.players.some(p=>p.riichi);
    if(level<2){
      const rows=legalDiscards(publicState(g,i),g.banned);
      const speed=styleRank(m.rank(rows,'Efficiency',false),style,threat);
      const r=level===0&&random()<.4?speed[Math.floor(random()*Math.min(4,speed.length))]:speed[0];
      const reach=closed(p)&&!g.called&&!r.shanten&&r.ukeire>0&&!r.furiten&&g.scores[i]>=1000&&g.wall.length>=4;
      return discard(g,r.tile,reach&&!(style===2&&threat));
    }
    const opts=style===2||style===3?[]:kanOptions(g);
    const rows=analyze(g,i),{r,declare,table}=botPlan(g,i,rows);
    if(opts.length&&!table.danger&&!table.late&&r.shanten<=1&&r.plan.pressure<.5&&!(table.final&&table.lead&&r.plan.wait?.silentRon)){
      const good=opts.find(x=>{
        const left=p.hand.filter(t=>m.base(t)!==m.base(x));
        const groups=p.melds.map(a=>a.slice());
        if(left.length===p.hand.length-4)groups.push(p.hand.filter(t=>m.base(t)===m.base(x)));
        else groups.find(a=>a.every(t=>m.base(t)===m.base(x))).push(x);
        return distance({hand:left,melds:groups})<=r.shanten;
      });
      if(good!==undefined)return kan(g,good);
    }
    discard(g,r.tile,declare,rows);
  }
  return {renhouEligibility,firstTurnYakuman,nine,abort,names,roster,winds,levels,styles,profiles,readTable,botPlan,styleOf,styleRank,create,practice,deal,order,dealer,title,seat,indicators,publicState,analyze,waits,win,discard,canRiichiAnkan,kanOptions,kan,reactions,callAdvice,resolve,finish,nextHand,next,bot,reviewMove};
})(typeof module==='undefined'?Mahjong:require('./engine'),typeof module==='undefined'?Scoring:require('./score'),typeof module==='undefined'?Decision:require('./decision'));
if(typeof module!=='undefined')module.exports=Match;
