const Play=(()=>{
  const G=Match;
  let analysisKey,timer,chosen,choices=[],options=[],coach='Balanced';
  const action=(id,text,cls='')=>btn('play-'+id,text,cls);
  const wind=(g,i)=>G.winds[G.seat(g,i)];
  const value=(g,t)=>t>=31&&t<34||t===27+G.seat(g,0)||t===27+Math.floor(g.round/4);
  const zone=arr=>'<div class="mini-tiles">'+tiles(arr)+'</div>';
  const topics=[
    ['Setting up','Start with four players and 136 tiles. Mix them face down and build four walls, each 17 stacks wide and two tiles high. Draw winds to assign seats. East deals. South sits on East’s right, then West and North in turn.'],
    ['Breaking the wall','In a common two-dice setup, East rolls and counts players counterclockwise from East as one. On that player’s wall count the sum in stacks from their right. Break there. Reserve the seven stacks before the break as the dead wall. Flip the top tile in its third stack from the break as the first indicator.'],
    ['Dealing','Deal counterclockwise starting at East. Take four tiles at a time for three passes, then one each. East takes one extra. The trainer handles this and separates the latest draw. Sort your hand without showing it.'],
    ['Playing a turn','Draw one, check for a win, then discard one face up. Put discards in rows of six, left to right. Leave a winning draw separate from the rest of your hand so the table can verify the wait and fu.'],
    ['Calling tiles','Announce chi, pon or kan clearly before taking the discard. Show the group on your right with the claimed tile sideways to indicate its source. Chi comes only from the player on your left. Pon and open kan can use any opponent’s discard. Ron has priority, then pon or kan, then chi. Discard after chi or pon without drawing.'],
    ['Making a kan','A kan is four identical tiles. Declare it, reveal the group and take a replacement from the dead wall. Move the last live tile into the dead wall. This table reveals the new indicator immediately. An added kan can be robbed for ron. Only Kokushi Musou can rob a concealed kan. A robbed kan gives no new indicator or replacement draw.'],
    ['Declaring riichi','With a closed ready hand, say riichi, discard sideways and put out a 1,000-point stick once the discard passes. On later turns discard the drawn tile unless you win. A call interrupts the one-turn ippatsu bonus. Only a riichi winner checks hidden indicators.'],
    ['Finishing','Say ron on a winning discard or tsumo on your own draw. Reveal the hand, identify the yaku, count han and fu, then announce payments. At an exhaustive draw, show ready hands. Resolve payments and counters before moving the dealer marker.'],
    ['Rules at this table','Four players start at 25,000. Open tanyao, optional red fives (one per suit, worth one extra han each), nearest winner and no kiriage by default. After riichi, a concealed kan requires drawing the fourth copy of a fixed triplet and keeping all waits and hand interpretations. Customize abortive draws, multiple ron, double riichi, nagashi mangan, liability and match endings under House rules. With First-turn yakuman enabled, the dealer can win Tenhou on the initial deal. Other players can win Chiihou on their first draw. Any call or kan ends eligibility. Renhou is a separate option for non-dealers winning by ron before their first draw without any call or kan. Mangan sets a minimum without adding han. Yakuman stacks with natural yakuman. Extended doubles Kokushi 13-sided wait, Suuankou Tanki, Junsei Chuuren Poutou and Daisuushii. Each can be toggled separately. Only Daisuushii can upgrade on Tenhou. With Tobi enabled, the match ends if anyone finishes a hand below 0 points. Exactly 0 is allowed. The dealer repeats after winning or drawing ready. Final leftover sticks go to first place. Ties favor earlier initial seats. Confirm house rules before playing in person.']
  ];
  function lesson(){
    show('At a real table','<div class="guide">'+topics.map(([a,b],i)=>'<h3>'+(i+1)+'. '+a+'</h3><p>'+b+'</p>').join('')+'</div>');
  }
  const styleText=['Uses the default strategy for this difficulty.','Pushes through danger and favors riichi.','Folds earlier and avoids opening under pressure.','Favors wide draws and quick calls.','Keeps dora and looks for higher payments.'];
  const preferences=()=>saved.botStyles??[0,0,0];
  function personalities(){
    const choices=G.styles.map((s,i)=>[i,s]).concat([[-1,'Random']]);
    return `<section class="panel block bot-profiles"><div class="section-title"><h2>Bot personalities</h2>
      <div class="film-tools">${action('mixed','Mix styles','text-btn')}${action('balanced','Reset','text-btn')}</div></div>
      <div class="profile-grid">${preferences().map((s,i)=>'<div>'+selectBox('bot-style'+i,G.names[i+1],choices,s)+'<p>'+(styleText[s]??'Picks a new style at the start of each match.')+'</p>'+(G.profiles[s]?'<details><summary>Playing tendencies</summary>'+G.profiles[s].slice(1).map(x=>'<p>'+x+'</p>').join('')+'</details>':'')+'</div>').join('')}</div>
      <small>Styles follow the player when seats shuffle. Beginner bots stay closed. Advanced and Expert use the full set of style preferences.</small></section>`;
  }
  function setStyle(i,v){
    if(saved.match||![0,1,2].includes(i)||!(v===-1||G.styles[v]))return;
    saved.botStyles=preferences().slice();
    saved.botStyles[i]=v;persist();paint();$('bot-style'+i).focus({preventScroll:true});
  }
  function lobby(){
    const level=saved.botLevel??2;
    const modes=[
      [1,'Single round','1 hand','Random seats and instant review after a win or draw.','Play one hand'],
      [4,'East only','4 hands + repeats','One dealer rotation. Practice a full East match.','Start East match'],
      [8,'East & South','8 hands + repeats','Two rotations. Adapt your strategy as the scores change.','Start East–South match']
    ];
    page.innerHTML=`<div class="title game-title"><h1>Play &amp; learn</h1><div>
      ${saved.lastReview?action('previous','Review last match','text-btn'):''}
      ${btn('backup-importMatch','Import match','text-btn')}${btn('felt-open','Table style','text-btn')}${BeginnerUI.link()}${action('lesson','Real table guide '+icon('book'),'text-btn')}</div></div>
      <div class="match-options">${modes.map(([n,name,count,desc,label])=>`<section class="panel mode-card">
        <div class="mode-top"><span class="eyebrow">${count}</span><span aria-hidden="true">${tiles(n===1?[27]:n===4?[27,27]:[27,28])}</span></div>
        <h2>${name}</h2><p>${desc}</p>${action('start'+n,label+icon('arrow'),n===1?'gold':'primary')}</section>`).join('')}</div>
      <div class="section-title"><h2>Table settings</h2><span class="setup-note">25,000 points each</span></div>
      <div class="setup-grid"><section class="panel block"><h2>Bot difficulty</h2>
        <div class="switch bot-level">${G.levels.map((name,i)=>'<button class="'+(i===level?'on':'')+'" aria-pressed="'+(i===level)+'" data-action="play-difficulty'+i+'">'+name+'</button>').join('')}</div>
        <p>${['Plays closed hands and sometimes misses a stronger discard.','Prioritizes immediate tile efficiency and selected calls.','Uses two-draw forecasts, defense and opening decisions.','Compares competing calls and checks hand shape and threats before declaring kan.'][level]}</p></section>
        <section class="panel block setup-rules">
        <div><h3>Red fives</h3><span class="mini-tiles">${tiles(M.reds)}</span>
        <button class="option-toggle" data-action="play-aka" aria-pressed="${saved.aka!==false}" aria-label="Red fives">${saved.aka===false?'Off':'On'}</button></div>
        <p>One per suit. Each adds one bonus han.</p>
        <div><h3>Live coach</h3><button class="option-toggle" data-action="play-lobbycoach" aria-pressed="${!saved.hideCoach}" aria-label="Live coach">${saved.hideCoach?'Off':'On'}</button></div>
        <p>${saved.hideCoach?'Play independently and review after each hand.':'See move suggestions and risk estimates during play.'}</p>
        </section></div>
      <div class="lobby-options">${Blind.setup()}${Dojo.settings()}${House.panel()}</div>${Dojo.ladder()}${personalities()}
      <p>Full matches start with you as East. You can change coach visibility during play.</p>`;
  }
  // Keep inline single-hand reviews independent of a previous-match dialog.
  const reviews={};
  function matchReview(history,quick=false){
    const notes=history.flatMap(h=>h.notes||[]);
    const count=level=>notes.filter(n=>n.level===level).length;
    const describe=r=>M.name(r.tile)+' · '+(r.steps?r.steps+' shanten':'Tenpai')+' · '+r.outs+' improving copies · '+r.risk+' risk'+(r.furiten?' · Furiten':'')+(r.bonus?' · Loses '+r.bonus+' dora':'')+(r.after!=null?' · '+r.after+' follow-up copies':'')+(r.points!=null?' · '+number(r.points)+' average points on wins · '+r.ron+' ron copies':'');
    const entries=history.flatMap((h,i)=>(h.notes||[]).map((n,j)=>({n,hand:h,film:h.film,label:h.round+' · '+h.honba+' honba · Move '+(j+1)})));
    entries.forEach((entry,id)=>entry.id=id);
    const scope=quick?'quick':'dialog',misses=Report.ranked(entries);
    const rest=entries.filter(({n})=>Report.good(n));
    const filters=Report.filters(misses);
    let category='all',order='priority';
    function answer({n,film,hand}){
      return `<p><b>You played</b> · ${n.move} ${M.name(n.tile)} · ${n.level}</p>
        ${zone(n.hand||[])}${n.melds?.length?'<p>Calls · '+n.melds.map(format).join(' ')+'</p>':''}
        ${n.actual?'<p><b>Played</b> · '+describe(n.actual)+'</p>':''}
        ${n.other?'<p><b>Recorded alternative</b> · '+describe(n.other)+'</p>':''}
        <p>${n.reason||''}</p>${Report.decisionNote(n,saved,film,hand)}${Books.related(n)}`;
    }
    function row(entry,i){
      const {n,label,id}=entry,level=Report.band(n);
      return `<article class="move-review retry-card" data-move="${id}">
        <small>${label} · ${n.independent?'Solo':'Guided'}</small>
        <h4><span class="severity" data-level="${level}">${level}</span> ${i+1}. ${Report.concepts[Report.concept(n)][0]}</h4>
        <div class="film-tools">${Replay.reviewActions(entry)}</div>
        <div id="answer-${scope}-${id}" aria-live="polite">${action('inspect_'+scope+'_'+id,'Reveal answer','text-btn')}</div>
      </article>`;
    }
    function list(){
      const shown=Report.ranked(entries,category,order);
      const choices=(items,active)=>items.map(([key,label])=>
        '<button type="button" '+(key==='all'?'data-review-all ':'')+'aria-pressed="'+(key===active)+'" data-action="play-sort_'+scope+'_'+key+'">'+label+'</button>').join('');
      return '<div class="review-options" role="group" aria-label="Sort decisions">'+choices([['priority','Highest priority'],['time','Chronological']],order)+'</div>'+
        '<div class="review-options" role="group" aria-label="Filter mistakes">'+choices(filters,category)+'</div>'+
        '<p aria-live="polite">'+shown.length+' of '+misses.length+' flagged decisions</p>'+
        Replay.assignment(entries,category,order)+shown.map(row).join('');
    }
    reviews[scope]=(command,key)=>{
      if(command==='inspect'){
        const box=$('answer-'+scope+'-'+key);
        if(box&&entries[key])box.innerHTML=answer(entries[key])+Replay.recordedComparison(entries[key]);
        return;
      }
      if(key==='priority'||key==='time')order=key;
      else if(filters.some(([id])=>id===key))category=key;
      const block=$('review-'+scope);
      if(!block)return;
      block.innerHTML=list();
      block.querySelector?.('[data-action="play-sort_'+scope+'_'+key+'"]')?.focus({preventScroll:true});
    };
    return `<div class="guide">${Report.panel(entries)}<h3>${count('Blunder')} blunders · ${count('Risky push')} risky pushes</h3>
      <p>${notes.filter(n=>n.independent).length} of ${notes.length} decisions made with the coach hidden. Forced discards are skipped.</p>
      <div id="review-${scope}">${misses.length?list():notes.length?'No moves flagged.':'No decisions recorded yet.'}</div>
      ${rest.length?'<details><summary>Other moves and trade-offs ('+rest.length+')</summary>'+rest.map(e=>
        '<details class="move-review" data-move="'+e.id+'"><summary>'+e.label+' · '+e.n.level+'</summary>'+answer(e)+Replay.reviewActions(e)+'</details>').join('')+'</details>':''}</div>`;
  }
  function matchOutlook(g){
    const names=G.roster(g),rows=Report.standings(g),next=G.nextHand(g);
    const me=rows.find(r=>r.i===0);
    const film=g.replayId==null?null:saved.films?.find(f=>f.id===g.replayId);
    const tapes=new Map((film?.hands||[]).map(t=>[t.id,t]));
    const observed=Report.tendencies(g,id=>{
      const t=tapes.get(id);
      if(!id||t?.frames?.at(-1)?.[1]!=='result')return null;
      return Replay.restore(t,t.frames.length-1).players;
    });
    const movement=r=>r.change>0?'Up '+r.change:r.change<0?'Down '+(-r.change):'Held';
    const scores=rows.map(r=>{
      const i=r.i;
      const target=next&&r.place<me.place?'<small>Gain '+number(r.gain)+' if '+names[i]+' stays put. '+
        (r.direct?'Direct ron threshold '+number(r.direct):'The pot covers this gap on a win')+'.</small>':'';
      return '<div class="place-row'+(i===0?' own-place':'')+'"><b>'+r.place+'. '+names[i]+
        (g.result.bankrupt?.includes(i)?' &middot; Bankrupt':'')+'</b><span>'+movement(r)+'</span><strong>'+
        number(g.scores[i])+' ('+(r.points>=0?'+':'')+number(r.points)+')</strong>'+target+'</div>';
    }).join('');
    let plan='';
    if(next){
      const below=rows[me.place];
      const stage=next.extension?'West extension':next.round>=4?'South round':'East round';
      const pace='Scheduled hands remaining &middot; '+next.remaining+' including '+next.title+'. Repeats can add hands.'+
        (next.extension?' Reaching 30,000 can end the West extension early.':'');
      const west=g.length===8&&g.rules?.west&&next.round===7?' If nobody reaches 30,000 when the dealer moves, play continues into West.':'';
      let advice='';
      if(next.allLast||next.extension||next.round>=4){
        if(me.place===1)advice=(below.gap===0?'You hold first on the seat tiebreak.':'You lead '+names[below.i]+' by '+number(-below.gap)+'.')+
          ' A direct hit can cost you the lead. Check safe tiles before pushing.';
        else{
          const target=rows[me.place-2];
          advice='To pass '+names[target.i]+', aim for a gain of '+number(target.gain)+' if their score holds. ';
          if(me.place===4)advice+='If you fold, moving up depends on how the others finish.';
          else if(below.gap===0)advice+='Only the seat tiebreak keeps you ahead of '+names[below.i]+'.';
          else advice+='You have a '+number(-below.gap)+' point cushion over '+names[below.i]+'.';
        }
        if(next.dealer===0)advice+=' As dealer, finishing ready on a draw normally keeps your turn.';
      }
      plan='<div class="rotation"><h3>'+next.title+(next.allLast?' &middot; All-last':' &middot; '+stage)+'</h3>'+
        '<p>'+(next.repeat?'Dealer continues':'Next dealer')+' &middot; '+names[next.dealer]+' &middot; '+next.honba+' honba</p>'+
        '<p>'+pace+west+'</p>'+(advice?'<p>'+advice+'</p>':'')+'</div>';
    }
    return '<div class="match-outlook">'+scores+
      (next&&me.place>1?'<p class="gap-note">A direct hit closes the gap by twice the payment, including honba. '+(g.sticks?'The direct target already counts the '+number(g.sticks*1000)+' point pot once. ':'')+'Round up to a legal payment. Initial seats break ties.</p>':'')+
      plan+'<details><summary>Opponent tendencies</summary><p>'+observed.hands+' hand'+(observed.hands===1?'':'s')+' observed out of '+g.history.length+'. Counts are per hand this match.</p>'+
      observed.bots.map(r=>'<p><b>'+names[r.i]+'</b> &middot; '+r.riichi+' riichi &middot; '+r.open+' open hands &middot; wins '+r.wins+'</p>').join('')+'</details></div>';
  }
  let quick=false,epoch=0;
  const canSpeed=g=>g.length>1&&!saved.step&&!g.physical&&!g.blind;
  function turnDelay(g){
    const delay=saved.pace||530;
    const quiet=quick&&canSpeed(g)&&!g.pending&&!g.rob&&!g.called&&!g.replacement&&
      g.wall.length>16&&g.players.every(p=>!p.riichi&&p.melds.length<2);
    return quiet?Math.min(160,delay):delay;
  }
  function result(g){
    const r=g.result,s=r.nagashi?null:r.score,who=G.roster(g)[r.winner],p=g.players[r.winner];
    const winning=s?(r.tsumo?p.hand.at(-1):g.last.tile):null;
    const sums=s?.parts.reduce((v,a)=>v+a.points,0);
    const next=r.bankrupt?.length?'Match complete · Bankruptcy':r.end?'Match complete':r.repeat?'Dealer stays · '+G.title(g):'Dealer moves to '+G.roster(g)[(G.dealer(g)+1)%4];
    const line=(a,b)=>'<div class="result-row">'+a+'<b>'+b+'</b></div>';
    const labels=r.aborted|| (r.nagashi?'Nagashi mangan':s?who+' · '+(r.tsumo?'Tsumo':'Ron from '+G.roster(g)[g.last.from]):'Exhaustive draw');
    const liable=r.awards?.some(a=>a.payer!=null);
    const manual=g.physical&&r.winner===0&&!liable;
    if(g.length===1&&!r.details&&!(manual&&!r.revealed)){
      page.innerHTML=Stage.reveal(g)+`<div class="title"><h1>Single round · ${wind(g,0)} seat</h1></div>
        <section class="panel block session"><h2>${labels} · ${g.scores[0]>=g.start[0]?'+':''}${number(g.scores[0]-g.start[0])} points for you</h2>
        <div class="film-tools">${action('repeatSingle','Play another hand','primary')}${action('details',s?'Score practice':'Draw details','text-btn')}${action('again','Choose mode','text-btn')}</div>
        ${Blind.feedback(g)}${Replay.resultLinks(g)}${Dojo.feed(g)}
        <h2>Your hand review</h2>${matchReview(g.history,true)}</section>`;
      return;
    }
    if(s&&!liable&&(!s.yakuman||manual)&&!r.revealed){
      const split=r.tsumo&&r.winner!==G.dealer(g);
      const field=(key,label)=>'<label>'+label+'<input type="number" min="0" inputmode="numeric" name="'+key+'"></label>';
      page.innerHTML=Stage.reveal(g)+`<section class="panel block session hand-score">
        ${g.length===1&&!manual?action('summary','Back to hand review','text-btn'):''}
        <div class="eyebrow">${G.title(g)} · Score practice</div><h1>${labels}</h1>
        <p>${wind(g,r.winner)} seat · ${p.riichi?'Riichi':p.melds.length>p.concealedKans.length?'Open':'Closed'} · ${g.honba} honba · Winning tile ${M.code(winning)}</p>
        ${manual?'':'<div class="felt sample">'+s.groups.map(a=>'<span>'+tiles(a)+'</span>').join('')+'</div>'}
        <p>Declared groups · ${p.melds.map((a,j)=>format(a)+(p.concealedKans.includes(j)?' (concealed)':' (open)')).join(', ')||'None'}</p>
        <p>Indicators · ${format(G.indicators(g))}${s.ura.length?' · Ura '+format(s.ura):''}</p>
        <p>${manual?Dojo.events(g):s.yaku.filter(y=>['Ippatsu','Haitei','Houtei','Chankan','Rinshan kaihou'].includes(y.name)).map(y=>y.name+' applies.').join(' ')}</p>
        <h3>What would you announce?</h3><p>Try any fields, or go straight to the walkthrough. Include honba in payments. Riichi sticks come from the table separately.</p>
        <form id="score-practice">${Dojo.checks()}<div class="controls">${s.yakuman?'<p>Yakuman · Skip han and fu</p>':field('han','Total han including dora')+field('fu','Rounded fu')}
        ${field('pay',split?'Each non-dealer pays':r.tsumo?'Each player pays':'Discarder pays')}${split?field('east','Dealer pays'):''}</div>
        <div class="form-foot">${action('reveal','Show walkthrough')}<button class="primary" type="submit">Check my count</button></div></form>
        <div id="score-check" aria-live="polite"></div></section>`;
      $('score-practice').onsubmit=e=>{
        e.preventDefault();
        const data=new FormData(e.target);
        const grade=Dojo.count(s,data,split);
        if(!r.counted){r.counted=true;Dojo.record('score',grade.ok);persist();}
        $('score-check').innerHTML=grade.text+[['han','Han',s.han],['fu','Fu',s.fu],['pay',split?'Non-dealer':'Payment',s.payment.amounts[0]],['east','Dealer',s.payment.amounts[2]]]
          .filter(([k])=>data.get(k)).map(([k,label,v])=>line(label,Number(data.get(k))===v?'Correct · '+number(v):'You entered '+number(Number(data.get(k)))+' · Answer '+number(v))).join('')||'<p>Try entering a value or select Show walkthrough.</p>';
      };
      return;
    }
    const breakdown=r.nagashi||r.aborted?'':s?`<section class="panel block hand-score">
      <h2>${labels} · ${number(s.payment.total)} points</h2>
      <p>${wind(g,r.winner)} seat · Winning tile ${M.code(winning)} · ${p.riichi?'Riichi':p.melds.length>p.concealedKans.length?'Open':'Closed'}</p>
      <div class="felt sample">${s.groups.map(a=>'<span>'+tiles(a)+'</span>').join('')}</div>
      ${p.melds.length?'<p>Declared groups · '+p.melds.map((a,j)=>format(a)+(p.concealedKans.includes(j)?' (concealed)':' (open)')).join(', ')+'</p>':''}
      <h3>1. Find the yaku · ${s.yakuman?s.yakuman+'× yakuman':s.han+' han'}</h3>
      ${s.yaku.map(y=>line(y.name,y.yakumanUnits===2?'Double yakuman':y.han===13?'Yakuman':y.id==='renhou'?'Mangan minimum':y.han+' han')).join('')}
      ${!s.yakuman&&s.han?line('Dora including hidden indicators',(s.bonus-(s.red||0))+' han')+(s.red?line('Red fives',s.red+' han'):''):''}
      <p>Indicators · ${format(G.indicators(g))}${s.ura.length?' · Ura '+format(s.ura):''} → Bonus tiles ${format(G.indicators(g).concat(s.ura).map(M.dora))}</p>
      ${s.yakuman?'<p>Yakuman skips the ordinary fu calculation.</p>':`<h3>2. Count the fu · ${s.fu}</h3>
        ${s.parts.map(a=>line(a.reason,'+'+a.points)).join('')}
        <p>${s.fu===25?'Seven pairs is fixed at 25 fu.':sums+' fu before rounding. Round up to a multiple of ten.'}</p>`}
      <h3>${s.yakuman?'2':'3'}. ${liable?'Calculate the standard value before pao':'Announce the payment'}</h3>
      ${liable?'<p>Use the responsibility payment breakdown above for actual transfers.</p>':''}<p>${s.payment.limit?s.payment.limit+' sets the base at '+number(s.payment.base):s.fu+' × 2^('+s.han+' + 2) = '+number(s.payment.base)+' base points'}. ${r.tsumo?(r.winner===G.dealer(g)?'Each opponent pays twice the base.':'East pays twice the base and the other two pay the base.'):'Multiply by '+(r.winner===G.dealer(g)?6:4)+' for ron.'} Round each payment up to 100, then add ${r.tsumo?'100 per payer':'300'} per honba.</p>
      <p>${s.payment.limit||s.han+' han '+s.fu+' fu'} · ${s.payment.text} including ${g.honba} honba${r.tsumo&&r.winner!==G.dealer(g)?' (non-dealer / dealer)':''}.</p>
      <p>${s.payment.total-s.payment.amounts.reduce((a,b)=>a+b,0)} points collected from riichi sticks.</p>
      ${!s.yakuman?'<details><summary>Show the payment table from the winner’s seat</summary>'+paymentGuide({kiriage:!!g.rules?.kiriage,dealer:r.winner===G.dealer(g),tsumo:r.tsumo,han:s.han,fu:s.fu,honba:g.honba,sticks:(s.payment.total-s.payment.amounts.reduce((a,b)=>a+b,0))/1000})+'</details>':''}</section>`:
      `<section class="panel block"><h2>Exhaustive draw</h2><p>The live wall is empty. When one to three players are ready, the others split a 3,000-point payment between them. If everyone or nobody is ready, no points change hands for tenpai.</p>
      ${g.players.map((p,i)=>line(G.roster(g)[i],r.ready[i]?'Tenpai · '+G.waits(p).map(M.code).join(', '):'Not ready')).join('')}
      <p>${r.leftover?'Final deposits go to the leader.':r.end?'No deposits remain.':'Deposits carry forward. Add one honba.'}</p></section>`;
    page.innerHTML=Stage.reveal(g)+`<div class="title"><h1>${G.title(g)} · ${next}</h1>${action('lesson','Real table guide','text-btn')}</div>
      ${House.statement(g)}${Settlement.render(Settlement.summary(g,G.dealer(g)),G.roster(g))}<div class="columns">${breakdown}<div><section class="panel block"><h2>${r.end?'Final standings':'Scores this hand'}</h2>
      ${g.length>1?matchOutlook(g):G.order(g).map((i,j)=>line((j+1)+'. '+G.roster(g)[i]+(r.bankrupt?.includes(i)?' · Bankrupt':''),number(g.scores[i])+' ('+(g.scores[i]>=g.start[i]?'+':'')+number(g.scores[i]-g.start[i])+')')).join('')}
      <p>${r.bankrupt?.length?'Bankruptcy (Tobi) ended the match. Below zero after all payments · '+r.bankrupt.map(i=>G.roster(g)[i]).join(', '):r.aborted?'No hand payments.':r.repeat?'East won or finished ready, so the dealer repeats and honba increases.':r.end?g.length===1?'Single round complete.':'The match has ended under the selected round rules.':'East did not win or finish ready. Move the dealer marker to the right.'}</p>
      ${g.league?.outcome?'<h3>'+g.league.outcome+'</h3>':''}
      ${r.end?'<h3>Match review · '+g.history.flatMap(h=>h.notes||[]).filter(n=>n.level==='Blunder').length+' flagged blunders</h3>':''}
      ${Blind.feedback(g)}${Replay.resultLinks(g)}${Dojo.feed(g)}
      ${g.length===1?action('summary','Back to hand review','primary'):action('review',r.end?'Review full match':'Review completed hands',r.end?'primary':'text-btn')}
      <div class="form-foot">${action('history','Hand history','text-btn')}${action(r.end?'again':'next',r.end?'New match':'Next hand','primary')}</div></section>
      ${g.decisions?.length?`<section class="panel block"><h2>Your discard review</h2>
        ${g.decisions.map((a,i)=>`<details><summary>Decision ${i+1} · ${M.name(a.tile)} · ${a.shanten} shanten</summary>
          ${zone(a.hand)}<p>${a.outs} improving copies. ${a.shanten===a.fast&&a.outs===a.max?'This matched the most efficient choice.':'Discarding '+M.code(a.best)+' would leave '+a.fast+' shanten and '+a.max+' improving copies.'}
          ${a.safer?'Your choice had lower estimated risk.':''}</p></details>`).join('')}</section>`:''}
      <section class="panel block"><h2>Review the table</h2>${g.players.map((a,i)=>`<details><summary>${G.roster(g)[i]} · ${wind(g,i)}</summary>${zone(a.hand)}<p>Calls · ${a.melds.map(format).join(' ')||'None'}</p><p>Discards</p>${zone(a.river)}</details>`).join('')}</section></div></div>`;
  }
  // The guide hand uses the normal recommendations. Only their presentation changes.
  const firstHands=new WeakSet();
  function beginnerTip(g,rows,r,w,noYaku){
    const best=rows[0],p=g.players[0];
    if(w?.valid)return '<h2>Choose Tsumo to win</h2><p>You drew the tile you needed. Claim the win before discarding.</p>';
    if(p.riichi)return '<h2>Your hand is locked</h2><p>Discard the tile you just drew and keep waiting for a winning tile.'+
      (G.canRiichiAnkan(g)?' You may also make a concealed group of four.':'')+'</p>';
    const next=r.shanten>0?'You need '+r.shanten+' more '+(r.shanten===1?'improvement':'improvements')+' before you are one tile from winning.':
      'Your hand is ready. One more tile can complete it.';
    const draws=r.draws.filter(d=>d.left>0).map(d=>M.name(d.tile));
    const extra=draws.length>4?' and '+(draws.length-4)+' other tile types':'';
    const help=draws.length?'Look for '+draws.slice(0,4).join(', ')+extra+'.':'No helpful tiles are left unseen for this shape. Try changing a group.';
    const reason=r.furiten?'One of your winning tiles is in your discards. You need to draw the winning tile yourself or change your waits.':
      r.declare?'Riichi gives you a scoring pattern for 1,000 points, but locks your hand.':
      noYaku.length?'Some tiles finish the shape without giving you a scoring pattern. You need one to win.':
      r.bonus?'This discard gives up a bonus tile.':'Keep matching pairs and runs of consecutive numbers together.';
    return '<h2>Try discarding '+M.name(best.tile)+'</h2>'+
      (w?'<p>Your tiles fit together, but you still need a scoring pattern to win.</p>':'')+
      (r!==best?action('best','Select suggestion','text-btn'):'')+
      '<h3>After discarding '+M.name(r.tile)+'</h3><p>'+next+' '+help+'</p><p>'+reason+'</p>'+
      '<p>Estimated risk of helping an opponent win · '+M.label(r.danger)+'</p>';
  }
  function beginnerCall(g,choices){
    if(choices.some(a=>a.type==='Ron'))return '<h2>Choose Ron to win</h2><p>That discard completes your hand. Claim it now before play moves on.</p>';
    return choices.map(a=>{
      const take=G.callAdvice(g,0,a).yes;
      const group=a.type==='Chi'?'a run of three':a.type==='Kan'?'four identical tiles':'three identical tiles';
      return '<h3>'+a.type+' · '+(take?'Consider calling':'Consider passing')+'</h3><p>This makes '+group+
        '. '+(a.type==='Kan'?'Draw a replacement tile before discarding. ':'')+'Calling rules out Riichi. Make sure you have another scoring pattern.</p>';
    }).join('');
  }
  function advice(g,rows,r,w){
    const opening=w?.yaku.find(y=>y.id==='tenhou'||y.id==='chiihou');
    if(opening)return '<h2>Declare tsumo · '+opening.name+'</h2><p>'+Scoring.book[opening.id][3]+
      (G.nine(g)?' Take the win instead of aborting for nine terminals.':' Declare before discarding.')+'</p>';
    const p=g.players[0],best=rows[0];
    const threat=G.readTable(g,0).danger;
    const safe=rows.slice().sort((a,b)=>a.danger-b.danger)[0];
    const speed=M.rank(rows,'Efficiency',threat)[0];
    const comparison=coach==='Value'?Decision.valueReason(best):coach==='Balanced'&&Decision.compare(best,r===best?rows[1]:r);
    const lockedAdvice=G.canRiichiAnkan(g)
      ?'A concealed kan keeps every wait and grouping. Unless robbed for Kokushi Musou, it cancels ippatsu, reveals another dora indicator for everyone and gives you a replacement draw. You can also discard the draw.'
      :'Your hand is locked. Check the draw for a win, otherwise discard it.';
    const plan=p.riichi?lockedAdvice:comparison?comparison:
      threat&&speed.shanten>=2?'Consider folding. You still need at least two improvements. Lowest estimated risk · '+M.code(safe.tile)+'.':
      r.shanten>speed.shanten?'This costs '+(r.shanten-speed.shanten)+' extra step(s) compared with '+M.code(speed.tile)+'.':
      r.ukeire<speed.ukeire?'Discarding '+M.code(speed.tile)+' instead gives '+(speed.ukeire-r.ukeire)+' more improving '+(speed.ukeire-r.ukeire===1?'tile.':'tiles.')+(r.danger<speed.danger?' Your choice is safer.':'')+(r.bonus<speed.bonus?' Your choice keeps more dora.':''):
      'This keeps the widest set of improving draws at the lowest shanten.';
    const after=p.hand.slice();after.splice(after.indexOf(r.tile),1);
    const hasValue=after.concat(p.melds.flat()).some((t,_,a)=>value(g,t)&&a.filter(x=>x===t).length>=3);
    const noYaku=r.shanten===0?r.draws.filter(d=>!Scoring.score({hand:after.concat(d.tile),melds:p.melds,concealedKans:p.concealedKans,seat:27+G.seat(g,0),round:27+Math.floor(g.round/4),riichi:p.riichi})?.valid):[];
    if(firstHands.has(g))return beginnerTip(g,rows,r,w,noYaku);
    return `<div class="eyebrow">${icon('star')}Table coach</div>${coach==='Balanced'?'<small>'+Decision.confidence(rows)+'</small>':''}
      <div class="switch">${['Efficiency','Balanced','Defense','Value'].map((k,i)=>action('mode'+i,k,k===coach?'on':'')).join('')}</div>
      <h2>${w?.valid?'Declare tsumo':p.riichi?'Riichi locked':'Suggested · '+M.name(best.tile)}</h2>
      <p>${w?.valid?'Your draw completes a legal hand. Call tsumo before discarding.':w?'Complete shape, but no yaku. Dora alone cannot win.':plan}</p>
      ${r!==best?action('best','Select suggestion '+icon('arrow'),'text-btn'):''}
      <h3>After discarding ${M.code(r.tile)}</h3>
      <p>${r.shanten?r.shanten+' shanten':'Tenpai'} · ${r.ukeire} improving tiles · ${M.label(r.danger)} risk</p>
      <div class="coach-draws">${r.draws.map(d=>'<span>'+tile(d.tile)+'×'+d.left+'</span>').join('')}</div>
      <p>${M.red(r.tile)?'This discard gives up a red five. ':''}${r.furiten?'Furiten. A winning tile is in your discards, so you need a self-draw. ':''}${r.bonus?'You would lose '+r.bonus+' dora. ':''}
      ${noYaku.length?(r.declare?'Without riichi, no ordinary ron yaku on ':'No ordinary ron yaku on ')+noYaku.map(d=>M.code(d.tile)).join(', ')+'. ':''}
      ${r.declare?'Riichi adds a yaku but locks your hand and costs 1,000 points.':hasValue?'Your value set gives you yakuhai.':p.melds.length>p.concealedKans.length?'Check your open yaku before pushing.':'Keeping your hand closed preserves riichi and menzen tsumo.'}</p>
      ${action('outlook','Compare future draws','text-btn')}${forecast(r)}<h3>Ron risk by opponent</h3>${r.risks.map((risk,i)=>'<div class="op-risk"><strong>'+G.roster(g)[i+1]+'</strong><span>'+risk.reason+'</span>'+riskTag(risk.value)+'</div>').join('')}
      <small>Risk is an estimate. The coach sees only public tiles and your hand.</small>`;
  }
  // A restored automatic turn waits for permission to run. This is a UI
  // latch, independent of the player's saved step-by-step preference.
  let held=saved.match,failed=null,abandoning=null;
  function stopTable(){
    epoch++;
    clearTimeout(timer);
    Blind.pause();
  }
  function writeFailure(title,actions){
    Backup.transferDialog(title,'<p role="alert">'+lastWriteError+' Your match is still here. Export a copy before closing or reloading.</p>'+
      '<div class="film-tools">'+btn('backup-exportMatch','Export match JSON','primary')+btn('backup-export','Export full profile','text-btn')+actions+'</div>');
  }
  function saveExit(g){
    if(view!=='play'||!g||g.result)return;
    stopTable();
    held=g;
    if(!storeProfile(saved)){
      persistent=false;
      failed=g;
      paint();
      return writeFailure('Could not save match',action('saveExit','Retry save')+action('returnTable','Return to table'));
    }
    Blind.checkpoint(g);
    failed=null;
    chosen=null;
    analysisKey=null;
    go('home');
  }
  function abandon(g,confirm){
    if(view!=='home'||!g||g.result)return;
    if(!confirm){
      abandoning=g;
      return Backup.transferDialog('Abandon match?', '<p>Remove the current table for '+Profiles.name()+
        '? Completed hands, replays and training progress stay saved. This cannot be undone.</p>'+
        '<div class="film-tools">'+btn('close','Cancel')+action('confirmAbandon','Abandon match','primary')+'</div>');
    }
    if(!modal.open||abandoning!==g||!modal.innerHTML.includes('play-confirmAbandon'))return;
    abandoning=null;
    if(!storeProfile({...saved,match:null}))return writeFailure('Could not abandon match',btn('close','Cancel'));
    stopTable();
    Blind.resetClock();
    saved.match=held=failed=chosen=analysisKey=null;
    go('home');
  }
  function storageWarning(){
    if(failed===saved.match&&failed?.blind)return '<div role="alert" class="panel block">Save failed. The timer is paused. '+action('returnTable','Resume play','text-btn')+btn('backup-exportMatch','Export match JSON','text-btn')+'</div>';
    return persistent?'':'<div role="alert" class="panel block">This match could not be saved locally. Export a backup before leaving or reloading. '+btn('backup-exportMatch','Export match JSON','text-btn')+'</div>';
  }
  function paint(){
    const generation=++epoch;
    clearTimeout(timer);
    const g=saved.match;
    if(view!=='play')return;
    if(!g||g.phase==='result')Dojo.exitFocus();
    if(!g)return lobby();
    if(g.phase==='result'){if(!Blind.review(g))result(g);if(!persistent)page.insertAdjacentHTML('afterbegin',storageWarning());return;}
    if(!g.recording)Replay.capture(g);
    const p=g.players[0],own=g.turn===0&&g.phase==='turn';
    choices=g.phase==='react'?G.reactions(g,0):[];
    const blind=g.physical&&g.phase==='react'&&g.last.from!==0;
    const pause=choices.length>0||blind;
    const hidden=g.physical||g.league||saved.hideCoach;
    const key=own?JSON.stringify([G.publicState(g,0),g.banned]):null;
    if(!own||key!==analysisKey)options=own?G.analyze(g,0):[];
    analysisKey=key;
    const rows=M.rank(options,coach,g.players.slice(1).some(o=>o.riichi));
    const r=rows.find(a=>a.tile===chosen)||(hidden&&rows.length>1?null:rows[0]),w=own?G.win(g,0,true):null;
    const hand=p.hand,selected=hand.lastIndexOf(g.blind?chosen:r?.tile);
    const active=own?(g.called?'Choose a discard after your call':'Your turn'):pause?'Call or pass?':g.phase==='react'?'Checking calls…':G.roster(g)[g.turn]+' to play';
    const moves=g.blind&&(own||pause)?Blind.actions(g,own,chosen):own?`${(g.physical?!g.called:w?.valid)?action('tsumo','Tsumo','gold'):''}
      ${G.nine(g)?action('nine','Nine terminals · Draw','ghost'):''}${G.kanOptions(g).map(t=>action('kan'+t,(p.riichi?'Concealed kan ':'Kan ')+M.code(t),'ghost')).join('')}
      ${r?.declare?action('reach','Riichi + '+M.code(r.tile),'ghost'):''}
      ${r?action('discard','Discard '+M.code(r.tile)+icon('arrow'),'gold'):'Select a tile to discard'}`:
      pause?(blind?action('ron','Ron','gold'):'')+choices.map((a,i)=>blind&&a.type==='Ron'?'':action('call'+i,a.type+(a.tiles?' '+format(a.tiles):''),'gold')).join('')+action('pass','Pass','ghost'):
      held===g&&!saved.step?action('continueTurns','Continue turns','gold'):action('step',saved.step?'Next action':'Skip delay','ghost');
    let help='';
    if(!hidden&&own&&r)help=advice(g,rows,r,w);
    else if(!hidden&&pause&&firstHands.has(g))help=beginnerCall(g,choices);
    else if(!hidden&&pause)help='<h2>'+G.roster(g)[g.last.from]+' · '+M.name(g.last.tile)+'</h2>'+choices.map(a=>{
      const advice=G.callAdvice(g,0,a);
      return '<h3>'+a.type+(a.tiles?' with '+format(a.tiles):'')+' · '+(advice.yes?'Recommended':'Consider passing')+'</h3><p>'+advice.text+'</p>';
    }).join('')+'<p>'+(g.rob?'':'Ron takes priority over pon and kan, then chi. ')+'Passing a legal ron causes furiten.</p>';
    else help='<h2>Watch the discards</h2><p>Play moves to the right. Compare each discard with your waits and look for tiles you could safely discard later.</p>';
    const simple=firstHands.has(g);
    const waits=!own?G.waits(p):[];
    if(waits.length)help+='<p>Waiting on '+waits.map(simple?M.name:M.code).join(', ')+(p.temporary||p.locked||waits.some(t=>p.river.includes(t))?(simple?' · You must draw the winning tile yourself.':' · Furiten'):'')+'</p>';
    if(own&&(p.locked||p.temporary))help+=simple?'<p>You can still win by drawing the tile yourself.</p>':'<p>Furiten blocks ron. You can still win by tsumo.</p>';
    if(own&&g.called)help+=simple?'<p>After a call, you cannot immediately swap the tile you took. Choose an enabled tile.</p>':'<p>Kuikae prevents an immediate swap. The called rank and any forbidden opposite end are disabled.</p>';
    page.innerHTML=storageWarning()+`<div class="title game-title"><h1>${G.title(g)} <small>· ${g.length===1?'Single round · You are '+wind(g,0):g.length===4?'East only':'East–South'} · ${G.levels[g.difficulty??2]} · Red fives ${g.aka?'on':'off'}</small></h1>
      <div>${canSpeed(g)?'<button class="text-btn" data-action="play-quick" aria-pressed="'+quick+'" title="Shorter delays on quiet automatic turns until reload">Quick turns '+(quick?'on':'off')+'</button>':''}${Dojo.tools()}${action('lesson','Table guide','text-btn')}${action('history','History','text-btn')}${action('saveExit','Save &amp; Exit','text-btn')}${action('exit','Restart','text-btn')}</div></div>
      <div class="match-layout live-table"><section class="mat">
      ${Felt.board(g,active,{live:true})}
      <div class="my-rack">${hand.map((t,i)=>`<button aria-label="${M.name(t)}${own&&!g.called&&i===hand.length-1?', drawn tile':''}" aria-pressed="${selected===i}" data-action="play-tile${t}" class="${selected===i?'lift':''} ${own&&!g.called&&i===hand.length-1?'draw-gap':''}" ${!own||!options.some(a=>a.tile===t)||p.riichi&&i!==hand.length-1?'disabled':''}>${tile(t)}</button>`).join('')}</div>
      ${own&&!hidden?Defense.map(rows,G.roster(g).slice(1),g.players.slice(1),false,'play'):''}
      <div class="match-moves">${moves}</div>
      <div class="mat-foot">${g.unsorted&&own&&!p.riichi?Blind.arrange():''}${action('tempo',saved.step?'Step by step':'Auto turns','link')}${g.league?g.league.name:g.blind?'Blind training':g.physical?'Physical table':action('hint',saved.hideCoach?'Show coach':'Hide coach','link')}${action('log','Action log','link')}</div></section>
      <aside class="panel match-coach">${g.blind?Blind.prompt(g):g.physical?'<h2>Physical table</h2><p>Check every draw and discard yourself. Announce a win or pass. Passing a legal ron causes furiten.</p>':hidden?'<h2>Independent practice</h2><p>Your decisions are saved for review after each hand. You’ll get a full breakdown when the match ends.</p>':help}
      ${(own||pause)&&!hidden?action('sim','Simulation Lab','text-btn'):''}
      ${saved.lastReview?action('previous','Review last match','text-btn'):''}
      ${hidden||simple?'':Dojo.feed(g)}
      <h3>Recent actions</h3><p>${g.log.slice(-4).join('<br>')||'East begins with 14 tiles. Select a tile to compare moves, then confirm the discard.'}</p></aside></div>`;
    Blind.rack(g,own);
    if(failed!==g)Blind.start(g,own,pause,options,handle);
    const feed=page.querySelector?.('.read-feed');
    if(feed)feed.ontoggle=()=>{if(feed.isConnected)saved.feedOpen=feed.open;};
    // Shorten only the wait. Every transition still visits paint and checks player choices.
    if(!own&&!pause&&!saved.step&&held!==g){
      const advance=()=>{
        if(generation!==epoch||view!=='play'||saved.match!==g||saved.step)return;
        if(modal.open||lookupPanel.open){timer=setTimeout(advance,saved.pace||530);return;}
        step();
      };
      timer=setTimeout(advance,turnDelay(g));
    }
  }
  function commit(){
    held=failed=abandoning=null;
    Blind.finish(saved.match);
    chosen=null;
    if(saved.match?.phase==='react')Dojo.observe(saved.match);
    if(saved.match)Replay.capture(saved.match);
    Dojo.settle(saved.match);
    Ranks.matches(saved);
    persist();paint();
    if(saved.match)Stage.cue(saved.match);
    if(saved.match?.phase==='result')window.scrollTo(0,0);
  }
  function step(){
    const g=saved.match;
    if(g.phase==='react')G.resolve(g);
    else G.bot(g,g.botSeed==null?Math.random:()=> (g.botSeed=(Math.imul(g.botSeed,1664525)+1013904223)>>>0)/4294967296);
    commit();
  }
  function handle(a){
    if(a.startsWith('sort_')||a.startsWith('inspect_')){
      const [command,scope,key]=a.split('_');
      return reviews[scope]?.(command,key);
    }
    const g=saved.match;
    if(a==='saveExit')return saveExit(g);
    if(a==='abandon'||a==='confirmAbandon')return abandon(g,a==='confirmAbandon');
    if(a==='resume'){
      if(!g||view!=='home')return;
      held=g;failed=chosen=analysisKey=null;
      return go('play');
    }
    if(a==='returnTable'&&g&&failed===g){
      modal.close();failed=null;return paint();
    }
    if(a==='continueTurns'){
      if(!g||held!==g||view!=='play'||saved.step||modal.open||lookupPanel.open)return;
      held=failed=null;
      return paint();
    }
    Felt.unlock();
    if(a==='physical'||a==='unsorted'){saved[a]=!saved[a];persist();return paint();}
    if(a==='quick'){
      if(g&&canSpeed(g)&&!g.result){quick=!quick;paint();}
      return;
    }
    if(a.startsWith('expired')){chosen=Number(a.slice(7));a='discard';}
    if(g?.blind){
      a=Blind.resolve(a,g,chosen,choices,options);
      if(!a)return;
    }
    if(a==='ron'){
      if(!g?.physical||g.phase!=='react'||g.last.from===0)return;
      const i=choices.findIndex(c=>c.type==='Ron');
      if(i<0)return Dojo.invalid(G.win(g,0,false));
      a='call'+i;
    }
    if(a==='tsumo'&&!G.win(g,0,true)?.valid)return Dojo.invalid(G.win(g,0,true));
    if(a.startsWith('archive')){
      const film=saved.films?.find(f=>f.id===Number(a.slice(7)));
      if(film)return show('Recorded decisions',matchReview(film.hands.map(h=>({round:h.title.split(' · ')[0],honba:h.honba,film:h.id,notes:h.notes}))));
      return;
    }
    if(a==='review'||a==='previous')return show('Match review',matchReview(a==='previous'?saved.lastReview:g.history));
    if(a==='sim'&&!saved.hideCoach)return SimulationLab.open(g,chosen);
    if(a==='outlook'&&!saved.hideCoach){
      const ranked=M.rank(options,coach,g.players.slice(1).some(p=>p.riichi));
      return compareDraws(G.publicState(g,0),ranked,ranked.find(r=>r.tile===chosen)||ranked[0]);
    }
    if(a==='nine'&&G.nine(g)){G.abort(g,'Nine terminals and honors');return commit();}
    if(a==='lesson')return lesson();
    if(a==='details'||a==='summary'){g.result.details=a==='details';return commit();}
    if(a==='repeatSingle'&&g?.length===1&&g.result?.end){
      saved.lastReview=g.history;
      saved.match=G.create(1,Math.random,g.aka,g.difficulty,g.preferences,g.unsorted);saved.match.physical=g.physical;saved.match.rules=g.rules;Blind.configure(saved.match,g);
      window.scrollTo(0,0);
      return commit();
    }
    if(a==='reveal'){if(g.physical&&g.result.winner===0)g.result.details=true;g.result.revealed=true;return commit();}
    if(a==='exit')return show('Restart match?','<p>The current match will be replaced. Training progress and saved analyzer hands stay intact.</p><div class="form-foot">'+btn('close','Cancel')+action('again','Choose new match','primary')+'</div>');
    if(a==='history')return show('Match history','<p>Score order · '+G.roster(g).join(', ')+'</p>'+ (g.history.map(h=>'<div class="result-row">'+h.round+' · '+h.honba+' honba · '+(h.aborted||(h.nagashi?'Nagashi mangan':h.winner===null?'Draw':(h.winners||[h.winner]).map(i=>G.roster(g)[i]).join(' + ')))+'<b>'+h.scores.map(number).join(' / ')+'</b></div>').join('')||'<p>No completed hands yet.</p>'));
    if(a==='log')return show('Action log','<p>'+g.log.join('<br>')+'</p>');
    if(a==='again'){if(g.result?.end)saved.lastReview=g.history;modal.close();saved.match=null;}
    else if(a==='mixed'||a==='balanced'){
      const pool=[0,1,2,3,4];
      saved.botStyles=[0,1,2].map(()=>a==='mixed'?pool.splice(Math.floor(Math.random()*pool.length),1)[0]:0);
      persist();return paint();
    }
    else if(a==='lobbycoach'&&!g){saved.hideCoach=!saved.hideCoach;persist();return paint();}
    else if(a==='aka'){saved.aka=saved.aka===false;persist();paint();return;}
    else if(a.startsWith('difficulty')){saved.botLevel=Number(a.slice(10));persist();return paint();}
    else if(a==='firstHand'||a.startsWith('start')){
      const first=a==='firstHand';
      if(first&&g)return;
      saved.match=G.create(first?1:Number(a.slice(5)),Math.random,saved.aka!==false,first?0:saved.botLevel??2,preferences(),!!(saved.unsorted||saved.blind));
      if(first)firstHands.add(saved.match);
      Blind.configure(saved.match);
      saved.match.physical=!!(saved.physical||saved.blind);saved.match.rules={...saved.rules};
    }
    else if(a==='next')G.next(g);
    else if(a==='tempo'){saved.step=!saved.step;persist();return paint();}
    else if(a==='hint'){saved.hideCoach=!saved.hideCoach;persist();return paint();}
    else if(a==='step')return step();
    else if(a.startsWith('mode'))coach=['Efficiency','Balanced','Defense','Value'][Number(a.slice(4))];
    else if(a.startsWith('tile')){chosen=Number(a.slice(4));return paint();}
    else if(a==='discard'||a==='reach'){
      const r=options.find(x=>x.tile===chosen)||M.rank(options,coach,g.players.slice(1).some(o=>o.riichi))[0];
      G.reviewMove(g,!!(g.physical||g.league||saved.hideCoach),{type:a==='reach'?'Riichi':'Discard',tile:r.tile},options);
      G.discard(g,r.tile,a==='reach',options);
    }else if(a==='tsumo'){
      G.reviewMove(g,!!(g.physical||g.league||saved.hideCoach),{type:'Tsumo',tile:g.players[0].hand.at(-1)});
      G.finish(g,0,true);
    }else if(a.startsWith('kan')){
      const tile=Number(a.slice(3));
      G.reviewMove(g,!!(g.physical||g.league||saved.hideCoach),{type:'Kan',tile});
      G.kan(g,tile);
    }else if(a==='pass'||a.startsWith('call')){
      const call=a==='pass'?null:choices[Number(a.slice(4))];
      if(choices.length)G.reviewMove(g,!!(g.physical||g.league||saved.hideCoach),call||{type:'Pass'},[],choices);
      G.resolve(g,call);
    }
    commit();
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-action]')?.dataset.action;
    if(a?.startsWith('play-'))handle(a.slice(5));
  });
  function restoreMatch(g){
    stopTable();
    Blind.resetClock();
    failed=abandoning=chosen=analysisKey=null;
    options=[];choices=[];
    saved.match=held=g;
    go('home');
  }
  return {open:paint,setStyle,handle,restoreMatch};
})();

