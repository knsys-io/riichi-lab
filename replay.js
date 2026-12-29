// Store one initial wall for offline branches. Restore and analysis expose public indicators only.
const Replay=(()=>{
  const button=(id,text,cls='text-btn')=>btn('film-'+id,text,cls);
  const pack=a=>a.map(x=>String.fromCharCode(65+x)).join('');
  const unpack=s=>Array.from(s,x=>x.charCodeAt(0)-65);
  const flagged=n=>!Report.good(n);
  const counters={efficient:'Tile efficiency',pressure:'Push or fold',reach:'Riichi judgement'};
  const encoded=p=>[pack(p.hand),pack(p.river),pack(p.taken),p.melds.map(pack),pack(p.concealedKans),
    pack(p.passed),+p.riichi,+p.temporary,+p.ippatsu,+!!p.locked,p.declared??-1,p.sources?.slice(),!!p.double];
  function player([hand,river,taken,melds,kans,passed,riichi,temporary,ippatsu,locked,declared,sources,double]){
    return {hand:unpack(hand),river:unpack(river),taken:unpack(taken),melds:melds.map(unpack),
      concealedKans:unpack(kans),passed:unpack(passed),riichi:!!riichi,temporary:!!temporary,
      ippatsu:!!ippatsu,locked:!!locked,double:!!double,declared,sources};
  }
  function capture(g){
    if(g.phase==='result'&&!g.recording)return;
    g.replayId??=Date.now();
    const t=g.recording??={rules:g.rules,difficulty:g.difficulty,round:g.round,firstDealer:g.firstDealer,lineup:g.lineup,styles:g.styles,preferences:g.preferences,honba:g.honba,length:g.length,aka:!!g.aka,frames:[],seats:[[],[],[],[]],
      deal:{wall:pack(g.wall),dead:pack(g.dead),kans:g.kans,unsorted:!!g.unsorted},
      partial:g.log.length>0,firstNote:g.notes?.length||0};
    if(t.deal)g.botSeed??=Math.floor(Math.random()*4294967296);
    const refs=g.players.map((p,i)=>{
      const a=t.seats[i],next=encoded(p);
      if(JSON.stringify(next)!==JSON.stringify(a.at(-1)))a.push(next);
      return a.length-1;
    });
    const f=[g.turn,g.phase,g.wall.length,pack(Match.indicators(g)),g.sticks,g.scores.slice(),
      g.last?.from??-1,g.last?.tile??-1,pack(g.banned),+g.called,g.rob==='concealed'?2:+g.rob,+g.pending,+g.replacement,refs,g.log.length,g.botSeed??null];
    if(JSON.stringify(f)!==JSON.stringify(t.frames.at(-1)))t.frames.push(f);
    if(g.phase!=='result')return;
    const h=g.history.at(-1);
    if(!h||h.film)return;
    const films=saved.films??=[];
    let film=films.find(m=>m.id===g.replayId);
    if(!film){
      film={id:g.replayId,date:day(),length:g.length,hands:[]};films.push(film);
      if(films.length>6)films.shift();
    }
    const ix=film.hands.length;
    h.film=g.replayId+'_'+ix;
    t.id=h.film;t.title=h.round+' · '+g.honba+' honba';t.log=g.log.slice();
    t.notes=h.notes.slice(t.firstNote).filter(n=>Number.isInteger(n.frame)&&n.frame>=0);
    const r=g.result;
    t.bankrupt=r.bankrupt||[];
    t.outcome=handOutcome(g);
    t.settlement=Settlement.summary(g,Match.dealer(g));
    film.hands.push(t);
    film.place=r.end?Match.order(g).indexOf(0)+1:null;
    g.recording=null;
    // Keep the local replay for review, without counting imported ranked
    // attempts again in skills, activity, result totals or the retry queue.
    if(typeof Backup!=='undefined'&&Backup.importedPractice(g))return;
    const metrics={recordId:t.id,concepts:t.notes.filter(flagged).map(Report.concept),day:day(),win:r.winner===0,deal:r.winner!==null&&!r.tsumo&&g.last.from===0,
      points:r.winner===0?r.score.payment.total:0,place:film.place,delta:g.scores[0]-g.start[0],
      declarations:g.players[0].riichi,errors:t.notes.filter(flagged).map(n=>n.level)};
    for(const key of Object.keys(counters)){
      const samples=t.notes.filter(n=>typeof n[key]==='boolean');
      metrics[key]=[samples.filter(n=>n[key]).length,samples.length];
    }
    const calls=t.notes.filter(n=>typeof n.calls==='boolean');
    metrics.calls=[calls.filter(n=>n.calls).length,calls.length];
    const mistakes=(list,bad)=>[list.filter(bad).length,list.length];
    metrics.opened=mistakes(calls.filter(n=>n.move!=='Pass'),n=>!n.calls);
    metrics.missedCall=mistakes(calls.filter(n=>n.move==='Pass'),n=>!n.calls);
    metrics.latePush=mistakes(t.notes.filter(n=>n.remaining<=16&&typeof n.pressure==='boolean'),n=>n.level==='Risky push');
    (saved.results??=[]).push(metrics);
    if(typeof Profiles!=='undefined')Profiles.track();
    for(const n of t.notes.filter(flagged)){
      const f=t.frames[n.frame];
      if(!f)continue;
      // A single independent copy keeps scheduled retries usable after archive rotation.
      const snapshot={rules:t.rules,difficulty:t.difficulty,aka:t.aka,round:t.round,firstDealer:t.firstDealer,lineup:t.lineup,styles:t.styles,preferences:t.preferences,length:t.length,honba:t.honba,title:t.title,
        seats:f[13].map((k,i)=>[t.seats[i][k]]),frames:[f.map((x,i)=>i===13?[0,0,0,0]:x)]};
      (saved.redo??=[]).push({recordId:t.id,id:t.id+'_'+n.frame,n,snapshot,due:day(),stage:0});
    }
  }
  function restore(t,index){
    const [turn,phase,remaining,ind,sticks,scores,from,tile,banned,called,rob,pending,replacement,refs]=t.frames[index];
    return {turn,phase,wall:{length:remaining},dead:[0,0,0,0,...unpack(ind)],kans:ind.length-1,
      sticks,scores:scores.slice(),last:from<0?null:{from,tile},banned:unpack(banned),called:!!called,
      rob:rob===2?'concealed':!!rob,pending:!!pending,replacement:!!replacement,players:refs.map((k,i)=>player(t.seats[i][k])),
      rules:t.rules,difficulty:t.difficulty??2,aka:!!t.aka,round:t.round,firstDealer:t.firstDealer,lineup:t.lineup,styles:t.styles,preferences:t.preferences,honba:t.honba,length:t.length};
  }
  const due=()=> (saved.redo||[]).filter(q=>q.due<=day()).sort((a,b)=>a.due.localeCompare(b.due)||
    Report.priority(a,b)||b.stage-a.stage);
  const focusTopics=()=>Report.training(saved).topics;
  function daily(){
    const plan=Report.training(saved),top=plan.ranked[0];
    const personal=saved.personal?.day===day()?saved.personal:null;
    const actions=Report.reviewQueue(saved,day()).map(q=>({action:q.action,label:q.label+' ('+q.count+')'}));
    if(!personal?.finished)actions.push({action:'start-personal',label:personal?'Resume daily set':'Start daily set'});
    if(saved.redo?.length)actions.push({action:'mixed-start',label:'Train my mistakes'});
    const topics=personal?.deck.map(q=>q.topic)||plan.topics;
    const changed=topics.length!==plan.topics.length||topics.some((t,i)=>t!==plan.topics[i]);
    let reason='Balanced practice';
    if(personal?.finished)reason='Daily practice';
    else if(changed)reason='Your saved daily set';
    else if(top)reason=Report.concepts[top.k][0]+' in '+top.hands+' of your last '+plan.hands+(plan.hands===1?' hand':' hands');
    const names=[...new Set(topics)].map(titleOf);
    const detail=personal?.finished?'Daily set complete':(topics.length===5?'Five questions':topics.length+' questions')+' &middot; '+names.join(', ');
    return '<section class="resume panel review-banner"><div><strong>Today\'s training</strong><p>'+reason+'</p><p>'+detail+'</p></div>'+
      '<div class="film-tools">'+actions.map(({action,label},i)=>btn(action,label,i?'text-btn':'primary')).join('')+'</div></section>';
  }
  function resultLinks(g){
    const id=g.history.at(-1)?.film;
    return id?'<div class="film-tools">'+button('open_'+id,'Replay hand','primary')+
      (g.result.end&&g.length!==1?button('open_'+g.replayId+'_0','Replay from start'):'')+
      (due().length?button('daily','Practice mistakes'):'')+btn('progress-matches','Match stats','text-btn')+'</div>':'';
  }
  const pct=(n,d)=>d?Math.round(100*n/d)+'%':'—';
  let horizon=100;
  function targetSet(k){
    const recent=(saved.results||[]).slice(-horizon);
    const ids=new Set(recent.map(h=>h.recordId).filter(Boolean));
    const candidates=(saved.redo||[]).filter(q=>Report.concept(q.n)===k&&
      (ids.has(q.id.slice(0,q.id.lastIndexOf('_')))||(!q.recordId&&recent.length===(saved.results||[]).length)));
    return Report.ranked(candidates.reverse(),k).slice(0,5);
  }
  const focusPlan=()=>Report.training(saved,horizon).topics;
  function patterns(){
    const all=saved.results||[];
    if(!all.length)return '';
    const r=Report.history(all,horizon);
    const change=r.change===null?'Finish another hand to compare.':(r.change>0?'+':'')+r.change+' percentage points · latest '+r.span+' vs first '+r.span+' hands';
    return `<section class="panel block patterns"><div class="film-tools"><h2>Learning trends · Hands</h2>
      ${btn('progress-coach','Compare completed matches','text-btn')}
      <div class="switch">${[10,30,100].map(n=>button('window_'+n,n+' hands',horizon===n?'on':'')).join('')}</div></div>
      <h3>Hands without flags · ${r.hands} recorded</h3>
      <div class="band-chart">${r.bands.map(b=>'<div><b>'+Math.round(100*b.rate)+'%</b><i style="height:'+Math.max(3,Math.round(70*b.rate))+'px"></i><small>'+b.start+(b.end===b.start?'':'–'+b.end)+'</small></div>').join('')}</div>
      <p>${change}</p><small>Oldest to newest. A hand without flags had no recorded coaching errors. This includes guided play.</small>
      <h3>Recurring decisions</h3>
      ${r.counts.length?btn('start-patterns','Generate five drills','primary')+'<p>'+[...new Set(focusPlan())].map(titleOf).join(' · ')+'</p>':''}
      ${r.counts.map(({k,flags,hands})=>{
        const [title,tip,fresh]=Report.concepts[k],n=targetSet(k).length;
        return '<div class="concept-line"><div><strong>'+title+'</strong> · '+flags+' flags in '+hands+(hands===1?' hand':' hands')+'<p>'+tip+'</p></div><div class="film-tools">'+
          (n?button('target_'+k,'Retry '+n+(n===1?' move':' moves'),'primary'):'')+btn(fresh,'New exercise','text-btn')+'</div></div>';
      }).join('')||'<p>No flagged decisions in this window.</p>'}
      <small>Ranked by hands affected. Retries use up to five saved mistakes in this window. New exercises use the corresponding skill. Older results have fewer categories.</small></section>`;
  }
  function dashboard(){
    const all=saved.results||[];
    if(!all.length)return '<section class="panel block"><h2>Match performance</h2><p>Finish a hand to unlock replays, personalized practice and match statistics.</p>'+btn('go-play','Play a match','text-btn')+'</section>';
    const wins=all.filter(x=>x.win),reaches=all.filter(x=>x.declarations),places=all.filter(x=>x.place);
    const metrics=[['Win rate',pct(wins.length,all.length)],['Deal-in rate',pct(all.filter(x=>x.deal).length,all.length)],
      ['Average win',wins.length?number(Math.round(wins.reduce((s,w)=>s+w.points,0)/wins.length)):'—'],
      ['Riichi wins',pct(reaches.filter(x=>x.win).length,reaches.length)]];
    const skill=(list,k)=>list.reduce(([a,b],r)=>[a+r[k][0],b+r[k][1]],[0,0]);
    const skills=Object.entries(counters).map(([k,label])=>({k,label,total:skill(all,k)}))
      .sort((a,b)=>(a.total[0]/a.total[1]||0)-(b.total[0]/b.total[1]||0));
    const weak=skills.find(x=>x.total[1]);
    const errors={};
    for(const r of all)for(const name of r.errors)errors[name]=(errors[name]||0)+1;
    const mistakes=Object.entries(errors).sort((a,b)=>b[1]-a[1]).slice(0,4);
    const recent=all.slice(-10),prior=all.slice(-20,-10);
    const trend=group=>pct(group.filter(x=>x.win).length,group.length)+' wins · '+pct(group.filter(x=>x.deal).length,group.length)+' deals in';
    const next=(saved.redo||[]).map(q=>q.due).sort()[0];
    return `<div class="section-title"><h2>Match performance</h2><span>${all.length} hands · ${places.length} matches</span></div>
      <div class="panel film-metrics">${metrics.map(([name,val])=>'<div>'+name+'<strong>'+val+'</strong></div>').join('')}</div>
      <div id="match-patterns">${patterns()}</div>
      ${daily()}
      <div class="columns"><section class="panel block"><h2>Decision accuracy</h2>
      ${skills.map(({label,total:[a,b]})=>'<div class="result-row">'+label+' · '+a+' / '+b+'<b>'+pct(a,b)+'</b></div><progress max="'+(b||1)+'" value="'+a+'" aria-label="'+label+'"></progress>').join('')}
      <p>${mistakes.length?'Most frequent flags · '+mistakes.map(([k,v])=>k+' × '+v).join(' · '):'No flagged decisions yet.'}</p>
      <p>${saved.masteredMoves||0} positions mastered · ${saved.redo?.length||0} in practice${next&&next>day()?' · Next due '+next:''}</p>
      ${weak?btn('start-'+({efficient:'efficiency',pressure:'defense',reach:'rules'})[weak.k],'Practice '+weak.label,'text-btn'):''}
      <details><summary>How these are measured</summary><p>Efficiency counts discards tied for best shanten and immediate ukeire. A deliberate fold can lower this number. Push or fold measures agreement with Balanced on playing a medium or high risk tile against riichi when a different risk choice exists. Riichi measures agreement on eligible discards. Guided and solo moves both count. These are coaching estimates. Losing a hand alone never creates a mistake.</p></details></section>
      <section class="panel block"><h2>Results over time</h2><p>Last ${recent.length} hands · ${trend(recent)}</p>
      ${prior.length?'<p>Previous '+prior.length+' hands · '+trend(prior)+'</p>':''}
      <h3>Final placements</h3>${[1,2,3,4].map(i=>'<div class="result-row">Place '+i+'<b>'+places.filter(x=>x.place===i).length+'</b></div>').join('')}
      <p>Win and deal-in rates include draws. Average win includes bonuses and deposits. Riichi wins use declared hands only.</p></section></div>
      <section class="panel block"><h2>Match replays</h2><p>Recently recorded matches · Select a hand to review.</p>
      ${(saved.films||[]).slice().reverse().map((m,i)=>`<details ${i?'':'open'}><summary>${m.date} · ${m.length===1?'Single round':m.length===4?'East':'East–South'} · ${m.place?'Place '+m.place:m.id===saved.match?.replayId?'In progress':'Partial match'}</summary>
        ${btn('play-archive'+m.id,'Decision report','text-btn')}
        ${m.hands.map(h=>button('open_'+h.id,h.title+' · '+h.outcome+' · '+h.notes.filter(flagged).length+' flagged','book-row')).join('')}</details>`).join('')}</section>
`;
  }
  let film,tape,index=0,reveal=false,focus=null,queue=[],question=null,feedback=null,position,rows=[],calls=[],winning=false;
  function enter(){
    progressTab='matches';
    if(view!=='stats')go('stats');
    modal.close();window.scrollTo(0,0);
  }
  let branch=null,answerShown=false,mixedStep=null;
  function seek(j){
    branch=null;
    index=Math.max(0,Math.min(j,tape.frames.length-1));
    focus=null;feedback=null;answerShown=false;
    position=restore(tape,index);
    refresh();
  }
  function refresh(){
    const turn=position.phase==='turn'&&position.turn===0;
    rows=turn?Match.analyze(position,0):[];
    winning=turn&&Match.win(position,0,true)?.valid;
    calls=position.phase==='react'&&position.last.from!==0?Match.reactions(position,0):[];
    paint();
  }
  function open(id,hand,frame=0){
    film=saved.films.find(f=>f.id===id);
    tape=film?.hands[hand];
    if(!tape)return go('stats');
    mixedStep=null;reveal=false;question=null;queue=[];
    enter();seek(frame);
  }
  function start(items,step=null){
    mixedStep=step;
    queue=items.slice(1);question=items[0];reveal=false;
    if(!question)return go('stats');
    tape=question.snapshot;if(!step)enter();seek(0);
  }
  const nameOf=a=>a.type+(a.tiles?' '+format(a.tiles):'');
  const original=n=>n.move+(n.used?' '+format(n.used):'')+' · '+M.code(n.tile);
  const schedule=(q,ok)=>Mistakes.schedule(q,ok);
  function submit(action,k){
    if(!question||feedback||mixedStep&&!mixedStep.valid())return;
    const revealOnly=action==='answer';
    if(!revealOnly&&!(calls.length?action==='call':action==='discard'||action==='reach'||winning&&action==='tsumo'))return;
    const best=rows[0],r=rows.find(x=>x.tile===focus);
    let ok,why;
    if(calls.length){
      const choice=calls[k],ron=calls.some(a=>a.type==='Ron');
      const good=calls.filter(a=>Match.callAdvice(position,0,a).yes);
      ok=ron?choice?.type==='Ron':choice?good.includes(choice):!good.length;
      why=ron?'Take the legal ron. Passing causes furiten.':good.length?
        nameOf(good[0])+' · '+Match.callAdvice(position,0,good[0]).text:
        'Pass · '+Match.callAdvice(position,0,choice||calls[0]).text;
    }else if(winning){
      ok=action==='tsumo';why='Declare tsumo before discarding. Your draw completes a legal win.';
    }else{
      if(!best||(!revealOnly&&(!r||action==='reach'&&!r.declare)))return;
      const close=r&&best.plan.rating-r.plan.rating<1.5&&r.plan.dead===best.plan.dead&&r.furiten===best.furiten;
      const reach=!!(r?.declare&&r.plan.wait.lock);
      ok=close&&reach===(action==='reach');
      why=(best.declare&&best.plan.wait.lock?'Riichi on ':'Discard ')+M.name(best.tile)+'. '+
        (Decision.compare(best,revealOnly?null:r)||'This is the balanced recommendation.')+' '+(r?.plan.wait?.reason||'');
    }
    mixedStep?.finish(revealOnly?null:ok);
    if(revealOnly){
      feedback={revealed:true,why,schedule:'No practice credit. Schedule unchanged.'};
    }else{
      if(!mixedStep||question.due<=day())Profiles.track();
      feedback={ok,why,retry:r&&!winning?{tile:r.tile,move:action==='reach'?'Riichi':'Discard'}:null,schedule:schedule(question,ok)};persist();
    }
    paint();
  }
  function originalDeal(t,j){
    if(!t.deal)return null;
    const f=restore(t,j),wall=unpack(t.deal.wall),dead=unpack(t.deal.dead);
    for(let k=t.deal.kans;k<f.kans;k++)dead[k]=wall.shift();
    wall.length=f.wall.length;
    return {...f,wall,dead,unsorted:t.deal.unsorted,start:f.scores.slice(),history:[],notes:[],decisions:[],log:[],seed:t.frames[j][15]??0};
  }
  function beginPractice(shuffle=false){
    const exact=!shuffle&&originalDeal(tape,index);
    const start=exact||Match.practice(restore(tape,index));
    if(!start)return show('Practice unavailable','<p>This recording does not contain a consistent set of tiles. Try another hand.</p>');
    if(!exact)start.seed=Math.floor(Math.random()*4294967296);
    branch={start,exact:!!exact,previous:null,undo:[],hint:branch?.hint??false};
    reveal=false;
    resetPractice(start);
  }
  function resetPractice(frame){
    position=structuredClone(frame);
    focus=null;
    refresh();
  }
  function practiceTools(){
    return '<div class="panel block film-track"><div class="film-tools"><strong>From step '+(index+1)+'</strong>'+
      button('return','Back to replay','primary')+(branch.undo.length?button('undo','Undo move')+button('restart','Retry same wall'):'')+
      button('shuffle','Shuffle wall')+(tape.deal&&!branch.exact?button('original','Use original wall'):'')+button('hint',branch.hint?'Hide coach':'Show coach')+
      '</div><small>'+(branch.exact?'Recorded wall · Same starting hands, draws and bot seed. Calls can redirect subsequent draws.':'Shuffled wall · Simulated draws.')+' Practice does not affect your stats.</small></div>';
  }
  function handOutcome(g){
    const r=g.result;
    const outcome=r.aborted||(r.nagashi?'Nagashi mangan':r.winner===null?'Exhaustive draw':Match.roster(g)[r.winner]+(r.tsumo?' · Tsumo':' · Ron on '+Match.roster(g)[g.last.from])+' · '+number(r.score.payment.total))+(r.winners?.length>1?' · '+r.winners.map(i=>Match.roster(g)[i]).join(' + '):'');
    return r.bankrupt?.length?outcome+' · Bankruptcy · '+r.bankrupt.map(i=>Match.roster(g)[i]).join(', '):outcome;
  }
  function practiceOutcome(){
    return handOutcome(position);
  }
  function practicePanel(){
    const g=position,last=g.notes.at(-1);
    let out='';
    if(g.result){
      const change=end=>{
        const diff=end-g.start[0];
        return (diff>0?'+':'')+number(diff)+' pts';
      };
      const recorded=tape.notes.find(n=>n.frame===index);
      const card=(title,move,score,result)=>'<section><small>'+title+'</small><strong>'+change(score)+'</strong>'+
        (move?'<b>'+original(move)+'</b>':'')+'<span>'+result+'</span></section>';
      out='<h2>From step '+(index+1)+'</h2><div class="practice-results">'+
        card('Practice outcome',branch.firstMove,g.scores[0],practiceOutcome())+
        card('Recorded outcome',recorded,tape.frames.at(-1)[5][0],tape.outcome)+
        (branch.previous?card('Previous branch',branch.previous.move,branch.previous.score,branch.previous.outcome):'')+'</div>'+
        '<p>'+(recorded?(Report.good(recorded)?'The coach accepted the original choice. A worse outcome can still follow a sound decision.':'Review the decision before judging the result. '+recorded.reason):'This step has no recorded grade.')+'</p>'+
        button('fork','Save line & try another','primary')+(recorded?button('variance','Compare across sampled deals'):'')+
        '<p>Your points since this step include any riichi deposit paid along the way. Different draws can change the outcome even with the same move.</p>';
    }else if(!branch.hint){
      out='<h2>Your move</h2><p>'+(calls.length?'Call or pass on the latest tile.':'Choose a tile from your hand, then confirm your move.')+'</p>';
    }else if(winning)out='<h2>Declare tsumo</h2><p>Your draw completes a legal win.</p>';
    else if(calls.length)out='<h2>Call or pass?</h2>'+calls.map(c=>'<p><b>'+nameOf(c)+'</b> · '+Match.callAdvice(g,0,c).text+'</p>').join('');
    else if(rows.length){
      const best=rows[0],r=rows.find(a=>a.tile===focus)||best;
      out='<h2>'+(best.declare&&best.plan.wait?.lock?'Riichi on ':'Discard ')+M.name(best.tile)+'</h2><p>'+progress(best)+' · '+best.ukeire+' improving copies · '+M.label(best.danger)+' risk</p><p>'+
        Decision.compare(best,r)+'</p>'+button('outlook','Compare future draws')+forecast(r);
    }
    if(last)out+='<h3>Last decision · '+last.level+'</h3><p>'+original(last)+' · '+last.reason+'</p>';
    if(g.result&&g.notes.length>1)out+='<details><summary>All practice decisions</summary>'+g.notes.map(n=>'<p><b>'+original(n)+' · '+n.level+'</b><br>'+n.reason+'</p>').join('')+'</details>';
    if(g.log.length)out+='<h3>Recent actions</h3><p>'+g.log.slice(-6).join('<br>')+'</p>';
    return out;
  }
  function practiceMove(action,k){
    if(action==='return')return seek(index);
    if(action==='shuffle')return beginPractice(true);
    if(action==='original')return beginPractice();
    if(action==='variance')return SimulationLab.open(branch.start,null,tape.notes.find(n=>n.frame===index),false,branch.firstMove);
    if(action==='fork'&&position.result){
      branch.previous={move:branch.firstMove,score:position.scores[0],outcome:practiceOutcome()};
      branch.undo=[];return resetPractice(branch.start);
    }
    if(action==='hint'){branch.hint=!branch.hint;return paint();}
    if(action==='restart'){branch.undo=[];return resetPractice(branch.start);}
    if(action==='undo'&&branch.undo.length)return resetPractice(branch.undo.pop());
    const g=position;
    if(g.result)return;
    const r=rows.find(a=>a.tile===focus);
    let move;
    if(action==='call'&&calls.length&&(k===99||calls[k]))move=calls[k]||{type:'Pass'};
    else if(action==='tsumo'&&winning)move={type:'Tsumo',tile:g.players[0].hand.at(-1)};
    else if(action==='kan'&&rows.length&&Match.kanOptions(g).includes(k))move={type:'Kan',tile:k};
    else if(r&&(action==='discard'||action==='reach'&&r.declare))move={type:action==='reach'?'Riichi':'Discard',tile:focus};
    else return;
    branch.undo.push(structuredClone(g));
    Match.reviewMove(g,!branch.hint,move,rows,calls);
    if(branch.undo.length===1)branch.firstMove={move:move.type,tile:g.phase==='react'?g.last.tile:move.tile,used:move.tiles};
    if(action==='call')Match.resolve(g,calls[k]||null);
    else if(action==='tsumo')Match.finish(g,0,true);
    else if(action==='kan')Match.kan(g,k);
    else Match.discard(g,focus,action==='reach',rows);
    const random=()=> (g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0)/4294967296;
    while(g.phase!=='result'){
      if(g.phase==='react'){
        if(Match.reactions(g,0).length)break;
        Match.resolve(g);
      }else if(g.turn===0)break;
      else Match.bot(g,random);
    }
    focus=null;
    refresh();
  }
  function source(id){
    const split=id.lastIndexOf('_'),hand=id.slice(0,split),frame=Number(id.slice(split+1));
    const tape=saved.films?.find(f=>f.hands.some(t=>t.id===hand))?.hands.find(t=>t.id===hand);
    const savedItem=saved.redo?.find(q=>q.id===id);
    const note=tape?.notes.find(n=>n.frame===frame);
    // Mastered decisions can still be practised without adding a scheduled item.
    const item=savedItem||(note&&tape.frames[frame]?{id,n:note,snapshot:{...tape,frames:[tape.frames[frame]]}}:null);
    return {item,recorded:!!tape?.frames[frame]};
  }
  function reviewActions({film,n}){
    if(!film||!Number.isInteger(n.frame)||n.frame<0)return '';
    const id=film+'_'+n.frame,{item,recorded}=source(id);
    return (flagged(n)&&item?button('attempt_'+id,'Retry decision','primary'):'')+
      (recorded?button('open_'+id,'Replay this move')+button('compare_'+id,'Estimate point cost'):'');
  }
  function assignment(entries,category='all',order='priority'){
    const ids=new Set(Report.ranked(entries,category,order).filter(e=>e.film&&Number.isInteger(e.n.frame)&&e.n.frame>=0)
      .map(e=>e.film+'_'+e.n.frame));
    const items=[],available=[];
    for(const id of ids){
      const {item,recorded}=source(id);
      if(item)items.push(id);
      if(recorded)available.push(id);
    }
    const estimate=available.length?button('estimates_'+available.join('x'),'Estimate all flagged moves'):'';
    if(!items.length)return estimate;
    const selected=items.slice(0,5);
    return '<section class="assignment"><h3>Practice after this match</h3><p>Try the first '+selected.length+
      ' in this list before seeing the answers.</p>'+
      button('assignment_'+selected.join('x'),'Retry '+selected.length+(selected.length===1?' decision':' decisions'),'primary')+estimate+'</section>';
  }
  function timeline(){
    const end=tape.frames.length-1,ix=film.hands.indexOf(tape);
    const range=(label,step,disabled)=>'<button data-action="film-step_'+step+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
    return `<div class="panel block film-track">
      <div class="film-tools">${range('← Previous','back',!index&&!ix)}<strong>Step ${index+1} / ${end+1}</strong>
      ${range('Next →','next',index===end&&ix===film.hands.length-1)}
      ${button('reveal',reveal?'Hide bot hands':'Show bot hands')}</div>
      <input type="range" id="frame-slider" min="0" max="${end}" value="${index}" aria-label="Replay position">
      <div class="film-marks">${tape.notes.map(n=>'<button style="left:'+100*n.frame/Math.max(1,end)+'%" class="'+(flagged(n)?Report.severity(n)>=90?'flagged major':'flagged':'')+'" title="'+n.level+' · Step '+(n.frame+1)+'" aria-label="'+n.level+' at step '+(n.frame+1)+'" data-action="film-seek_'+n.frame+'"></button>').join('')}</div>
      <div class="film-tools"><small>Green · decision &nbsp; Amber · review &nbsp; Red · critical</small>
      ${tape.notes.filter(flagged).map(n=>button('seek_'+n.frame,n.level+' · '+(n.frame+1))).join('')}</div>
      <details><summary>Hands · ${ix+1} of ${film.hands.length}</summary><div class="film-tools">${film.hands.map((t,j)=>button('open_'+t.id,(j+1)+'. '+t.title,j===ix?'primary':'text-btn')).join('')}</div></details></div>`;
  }
  function board(n){
    const g=position,hand=g.players[0].hand;
    const selected=hand.lastIndexOf(focus),r=rows.find(a=>a.tile===focus);
    const label=g.phase==='result'?(branch?practiceOutcome():tape.outcome):g.phase==='react'?Match.roster(g)[g.last.from]+(g.rob==='concealed'?' declared concealed kan on ':g.rob?' added ':' discarded ')+M.name(g.last.tile):
      (g.turn===0?'Your turn':Match.roster(g)[g.turn]+' to play')+(g.called?' after calling':g.replacement?' · replacement draw':'');
    const actions=(!question&&!branch)||feedback||g.phase==='result'?'':calls.length?calls.map((a,i)=>button('call_'+i,nameOf(a),'gold')).join('')+button('call_99','Pass','ghost'):
      (branch?Match.kanOptions(g).map(t=>button('kan_'+t,(g.players[0].riichi?'Concealed kan ':'Kan ')+M.code(t),'ghost')).join(''):'')+(winning?button('tsumo','Tsumo','gold'):'')+(r?button('discard','Discard '+M.code(focus),'gold')+(r.declare?button('reach','Riichi + '+M.code(focus),'ghost'):''):'Select a discard');
    return `<section class="mat">${Felt.board(g,label,{reveal:reveal&&!question})}
      <div class="my-rack">${hand.map((x,j)=>'<button aria-label="'+M.name(x)+'" data-action="film-tile_'+x+'" class="'+(selected===j?'lift ':'')+(rows.length&&!g.called&&j===hand.length-1?'draw-gap':'')+'" '+(!rows.some(a=>a.tile===x)||feedback?'disabled':'')+'>'+tile(x)+'</button>').join('')}</div>
      <div class="match-moves">${actions}</div></section>`;
  }
  function cutCard({row:r,roles,backfire},g,coach){
    const {future,wait,kept,goals}=r.plan;
    const metric=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
    const copies=list=>list.map(d=>M.code(d.tile)+' × '+d.left).join(', ')||'None';
    const draws=r.tile===coach?'':!backfire?
      '<p>Different shanten. Improving draws have different targets.</p>':
      '<h5>Backfire vs '+M.code(coach)+'</h5><p><b>Lost</b> · '+copies(backfire.lost)+
      '<br><b>Gained</b> · '+copies(backfire.gained)+'</p>';
    const risks=r.risks.map((risk,j)=>'<li>'+Match.roster(g)[j+1]+' · '+M.label(risk.value)+' · '+risk.reason+'</li>').join('');
    const value=wait?metric('Legal ron copies',wait.ron)+metric('Tsumo copies',wait.draw)+
      metric('Average payment',wait.points?number(wait.points)+' pts':'No legal win'):
      future?.points?metric('Avg. winning self-draw',number(future.points)+' pts'):'';
    const route=goals[0];
    return '<article class="review-cut" data-review-cut="'+M.code(r.tile)+'"><div class="cut-heading">'+tile(r.tile)+
      '<h4>'+roles.join(' + ')+'<br><b>'+M.code(r.tile)+'</b></h4></div><dl>'+
      metric('Distance',progress(r))+metric('Improving copies',r.ukeire)+
      (future?metric('Avg. next copies',future.after)+metric('Improve at least once',future.advance+'%')+
        metric('Improve twice',future.twice+'%'):'')+
      metric('Estimated risk',M.label(r.danger))+metric('Dora kept',kept)+value+'</dl>'+
      (r.furiten?'<p>Furiten blocks ron.</p>':'')+
      (wait?.action?'<p>'+wait.action+' · '+wait.reason+'</p>':'')+
      (route?'<p>Possible route · '+route.name+' ('+route.steps+' shanten, '+route.han+' han)</p>':'')+
      draws+'<details><summary>Risk by opponent</summary><ul>'+risks+'</ul></details>'+
      '<details><summary>Improving tiles</summary><p>'+copies(r.draws)+'</p></details></article>';
  }
  function cutPanel(n,g,options,retry){
    const view=Report.cuts(n,options,retry);
    if(!view)return '';
    const {historical,coach,cuts}=view;
    const old=historical==null?'Not recorded':M.code(historical);
    return '<section class="cut-comparison" tabindex="-1"><h3>Compare discards</h3>'+
      '<p class="cut-advice"><span>Historical coach · '+old+'</span><span>Current coach · '+M.code(coach)+'</span></p>'+
      '<p>All cards use the current Balanced evaluation of the recorded position. '+
      (cuts.some(c=>c.row.plan.future)?'Two-draw estimates count unseen tiles without replacement. Improving twice also counts toward improving at least once. ':'')+
      'Risk is an estimate, not a deal-in probability.</p>'+
      '<div class="review-cuts">'+cuts.map(c=>cutCard(c,g,coach)).join('')+'</div></section>';
  }
  function recordedComparison({film,n}){
    if(!film||!Number.isInteger(n.frame)||!['Riichi','Discard'].includes(n.move))return '';
    const {item}=source(film+'_'+n.frame);
    if(!item)return '';
    const g=restore(item.snapshot,0);
    if(g.turn!==0||g.phase!=='turn'||Match.win(g,0,true)?.valid)return '';
    return cutPanel(n,g,Match.analyze(g,0));
  }
  function panel(n,hasComparison){
    if(branch)return practicePanel();
    if(question&&!feedback)return '<h2>What would you do?</h2><p>Use the board to choose a move. Try to balance speed, safety and value.</p><p>'+(mixedStep?mixedStep.label:'Positions left · '+(queue.length+1))+'</p>'+(question.stage==null?'':'<p>Scheduled successes · '+question.stage+' / 5</p>')+button('answer','Reveal answer')+'<small>Revealing skips practice credit.</small>';
    if(!question&&n&&flagged(n)&&!answerShown)return '<h2>Revisit this decision</h2><p>Try the position before checking the original move.</p>'+button('retry','Retry this move','primary')+button('answer','Reveal answer');
    let out=feedback?'<h2>'+(feedback.revealed?'Answer revealed':feedback.ok?'Good choice':'Review this move')+'</h2><p>'+feedback.why+'</p><p>'+feedback.schedule+'</p>'+
      (mixedStep?mixedStep.advance():queue.length?button('next','Next position','primary'):btn('go-stats','Finish practice','primary')):'';
    if(hasComparison)out+=button('cuts','Compare discards ↓','primary');
    if(!mixedStep&&(rows.length||calls.length)&&(!question||feedback))out+=button('simulate','Simulation Lab','text-btn');
    if(!question&&(rows.length||calls.length))out+=button('branch','Play from here','primary')+'<p>Try another move with '+(tape.deal?'the recorded wall':'a shuffled wall for this older replay')+'. Your recording stays unchanged.</p>';
    if(n){
      if(flagged(n))out+='<h3>'+Report.concepts[Report.concept(n)][0]+'</h3><p>'+Report.concepts[Report.concept(n)][1]+'</p>';
      out+='<h3>'+n.level+' · '+(n.independent?'Solo':'Guided')+'</h3><p>You played '+original(n)+'. '+n.reason+'</p>'+Books.related(n);
      // The retry snapshot can outlive its archive. Never borrow the
      // previously viewed hand's result or reveal an unseen outcome.
      if(question||answerShown){
        const id=question?(question.recordId??question.id.slice(0,question.id.lastIndexOf('_'))):tape.id;
        out+=Report.decisionNote(n,saved,id);
      }else if(Report.measurable(n)&&Report.hiddenRecord(saved.match)!==tape.id){
        out+=button('answer','Show hand result');
      }
      if(!question&&flagged(n))out+=button('retry','Retry this move','primary');
    }
    if(rows.length&&!winning){
      const best=rows[0],r=rows.find(x=>x.tile===focus)??rows.find(x=>x.tile===n?.tile)??best;
      out+='<h3>Balanced · '+M.name(best.tile)+'</h3><p>Inspect a tile to compare discards using only public information and your hand.</p>';
      for(const a of new Set([r,best]))out+='<p><b>'+M.code(a.tile)+'</b> · '+progress(a)+' · '+a.ukeire+' improving copies · '+M.label(a.danger)+' risk</p>';
      const next=position.players[0].hand.slice();
      next.splice(next.indexOf(r.tile),1);
      out+='<p>'+Decision.compare(best,r)+'</p><p>After cutting '+M.code(r.tile)+'</p><div class="mini-tiles">'+tiles(next.sort(M.compare))+'</div>'+
        '<p>Improving draws · '+(r.draws.map(d=>M.code(d.tile)+' × '+d.left).join(', ')||'None unseen')+'</p>'+button('outlook','Compare future draws')+forecast(r);
    }else if(!question&&winning)out+='<h3>Winning draw</h3><p>Tsumo is available.</p>';
    else if(!question&&calls.length)out+=calls.map(c=>'<p><b>'+nameOf(c)+'</b> · '+Match.callAdvice(position,0,c).text+'</p>').join('');
    if(!question)out+='<h3>Recent actions</h3><p>'+(tape.log.slice(0,tape.frames[index][14]).slice(-5).join('<br>')||'Starting hand')+'</p>';
    return out;
  }
  function paint(){
    const n=question?.n||tape.notes.find(x=>x.frame===index);
    const comparison=!branch&&!winning&&rows.length&&(question?feedback:answerShown)
      ?cutPanel(n,position,rows,feedback?.retry):'';
    page.innerHTML=`<div class="title game-title"><h1>${branch?'Practice hand':question?'Retry':'Replay'} <small>· ${tape.title}</small></h1>
      <div>${btn('progress-matches','Match stats','text-btn')}${btn('go-play','Back to play','text-btn')}</div></div>
      ${branch?practiceTools():question?'':timeline()}${tape.partial?'<p>Recording begins when this hand was resumed.</p>':''}
      <div class="match-layout"><div>${board(n)}</div><aside class="panel block film-panel">${panel(n,!!comparison)}</aside></div>${comparison}
      ${position.phase==='result'&&!question?Settlement.render(branch?Settlement.summary(position,Match.dealer(position)):tape.settlement,Match.roster(position)):''}`;
  }
  function handle(arg){
    const [action,...parts]=arg.split('_'),[k,i]=parts.map(Number);
    if(action==='cuts')return page.querySelector('.cut-comparison')?.focus();
    if(action==='estimates')return SimulationLab.review(arg.slice(10).split('x'));
    if(action==='attempt'){
      const {item}=source(arg.slice(8));
      if(item)return start([item]);
      return go('stats');
    }
    if(action==='assignment'){
      const items=arg.slice(11).split('x').map(id=>source(id).item).filter(Boolean);
      if(items.length)return start(items);
      return go('stats');
    }
    if(action==='compare'){
      open(k,i,Number(parts[2]));
      if(!tape)return;
    }
    if((action==='simulate'||action==='compare')&&(!question||feedback)){
      const n=question?.n||tape.notes.find(x=>x.frame===index);
      return SimulationLab.open(position,focus,n);
    }
    if(action==='window'&&[10,30,100].includes(k)){
      horizon=k;$('match-patterns').innerHTML=patterns();return;
    }
    if(action==='target'&&Object.hasOwn(Report.concepts,parts[0]))return start(targetSet(parts[0]));
    if(action==='open')return open(k,i,parts[2]===undefined?0:Number(parts[2]));
    if(action==='daily')return start(due().slice(0,5));
    if(action==='next')return start(queue);
    if(action==='outlook'&&rows.length&&(!question||feedback)){
      const n=question?.n||tape.notes.find(x=>x.frame===index);
      return compareDraws(Match.publicState(position,0),rows,rows.find(x=>x.tile===(focus??(branch?undefined:n?.tile)))||rows[0]);
    }
    if(action==='branch'&&!question&&!branch&&(rows.length||calls.length))return beginPractice();
    if(branch&&action!=='tile')return practiceMove(action,k);
    if(action==='tile'){
      if(mixedStep&&!mixedStep.valid())return;
      if(!feedback&&rows.some(r=>r.tile===k)){focus=k;paint();}
      return;
    }
    if(question)return submit(action,k);
    if(action==='answer'){answerShown=true;return paint();}
    if(action==='reveal'){reveal=!reveal;return paint();}
    if(action==='seek')return seek(k);
    if(action==='retry'){
      const {item}=source(tape.id+'_'+index);
      if(item)return start([item]);
    }
    if(action==='step'){
      const j=index+(parts[0]==='back'?-1:1),ix=film.hands.indexOf(tape);
      if(j<0)return open(film.id,ix-1,film.hands[ix-1].frames.length-1);
      if(j>=tape.frames.length)return open(film.id,ix+1);
      return seek(j);
    }
  }
  return {train:(q,step)=>start([q],step),recordedComparison,reviewActions,assignment,capture,restore,originalDeal,handle,dashboard,daily,resultLinks,seek,focusTopics,focusPlan};
})();
