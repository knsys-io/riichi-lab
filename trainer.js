const topicList=Object.keys(Drills.topics);
const pages={home:['Training','home'],play:['Play','layers'],lab:['Analyzer','balance'],learn:['Reference','book'],stats:['Progress','bars']};
const page=$('page');
const lookupPanel=$('quick-reference');
function closeLookup(){
  lookupPanel.close();
  $('quick-body').innerHTML='';
}
lookupPanel.addEventListener('cancel',e=>{e.preventDefault();closeLookup();});
lookupPanel.addEventListener('click',e=>{
  if(e.target===lookupPanel&&e.clientX<lookupPanel.getBoundingClientRect().left)closeLookup();
});
function quickReference(){
  dismissForecast();
  if(lookupPanel.open)return closeLookup();
  if(view==='learn'&&page.querySelector?.('#resource'))return window.scrollTo(0,0);
  lookupPanel.showModal();
  reference();
}
function resourceElement(id){
  const root=lookupPanel.open?$('quick-body'):page;
  return root.querySelector?.('#'+id) || $(id);
}
const day=()=>new Date().toLocaleDateString('sv-SE');
let saved={skills:{},history:{},difficulty:'Auto',stats:{},missed:[],labels:false,sessions:[],positions:[]};
const saveKey=Profiles.key;
let persistent=true, view='home', session, progressTab='ranks', ref='Yaku', yfilter='All';
try {Object.assign(saved,JSON.parse(localStorage.getItem(saveKey)||'{}'));} catch {persistent=false;}
saved.missed=[...new Map(saved.missed.map(q=>[Practice.key(q),q])).values()];
Ranks.init(saved);
const dueNow=()=>Practice.due(saved,day());
const difficultyFor=k=>Practice.levels[Practice.level(saved,k)];
function reviews(){
  const due=dueNow().length, later=saved.missed.filter(q=>q.due>day()).sort((a,b)=>a.due.localeCompare(b.due));
  if(!due&&!later.length)return '';
  return `<div class="resume panel review-banner"><div>Spaced review · ${due} due now
    <p>${later.length?later.length+' scheduled · Next review '+later[0].due:'Retry missed questions now, then after 1, 3, 7 and 14 days.'}</p></div>
    ${due?btn('start-review',icon('retry')+'Review '+Math.min(due,5),'primary'):icon('check')}</div>`;
}
// Explicit save and abandon must not evict archives when the write fails.
let lastWriteError='';
function storageMessage(err){
  if(err.name==='QuotaExceededError')return 'Browser storage is full. Free some space before trying again.';
  if(err.name==='SecurityError')return 'Browser storage is blocked. Check your site storage permissions.';
  return 'Browser storage is unavailable. Try again before leaving this tab.';
}
function storeProfile(snapshot){
  try{localStorage.setItem(saveKey,JSON.stringify(snapshot));persistent=true;return true;}
  catch(err){lastWriteError=storageMessage(err);return false;}
}
function persist(){
  for(;;){
    try{localStorage.setItem(saveKey,JSON.stringify(saved));persistent=true;return;}
    catch(err){
      if(err.name==='QuotaExceededError'&&saved.films?.length>1){saved.films.shift();continue;}
      persistent=false;return;
    }
  }
}
function settings(){
  const dark=!!saved.dark;
  document.documentElement.classList.toggle('dark',dark);
  $('theme').innerHTML=icon(dark?'sun':'moon');
  $('theme').setAttribute('aria-pressed',String(dark));
  $('theme').title=dark?'Switch to light mode':'Switch to dark mode';
  document.body.classList.toggle('labelled',saved.labels);
  $('labels').innerHTML=icon('hash')+'<span>Tile labels</span><i></i>';
  $('labels').setAttribute('aria-pressed',String(saved.labels));
  $('labels').title='Show tile codes';
  $('labels').setAttribute('aria-label','Tile labels');
}
const titleOf=k=>Drills.topics[k]?.[0]||({daily:'Daily mixed drill',personal:'Personal daily set',patterns:'Recurring mistakes',review:'Mistake review',mix:'Mixed practice'})[k];
const rate=s=>s?.total?Math.round(100*s.right/s.total)+'%':'—';
const statsFor=k=>saved.stats[k]||{right:0,total:0};
const strip=arr=>'<div class="strip">'+tiles(arr)+'</div>';
const number=n=>n.toLocaleString('en-US');
function paymentGuide({dealer,tsumo,han,fu,honba=0,sticks=0,kiriage=false}){
  const base=Scoring.payments({dealer,tsumo,han,fu,kiriage});
  const final=Scoring.payments({dealer,tsumo,han,fu,honba,sticks,kiriage});
  const extra=honba*(tsumo?100:300);
  const amount=i=>extra?number(base.amounts[i])+' + '+number(extra)+' = '+number(final.amounts[i]):number(base.amounts[i]);
  const seat=dealer?'dealer':'non-dealer';
  const order=tsumo?(dealer?'Each opponent pays':'Non-dealer / Dealer pays'):'Non-dealer / Dealer wins';
  const explanation=!tsumo?'The discarder pays you '+amount(0)+' points.':
    dealer?'All three opponents pay you '+amount(0)+' points each.':
    'The two other non-dealers each pay '+amount(0)+' points. The dealer pays '+amount(2)+' points.';
  const columns=[...new Set([30,40,fu])].sort((a,b)=>a-b);
  const rows=[...new Set([1,2,3,4,han])];
  function cell(h,f){
    if((f===20&&(!tsumo||h<2))||(f===25&&h<(tsumo?3:2)))return '<td>—</td>';
    const pay=d=>Scoring.payments({han:h,fu:f,tsumo,dealer:d,kiriage});
    const values=tsumo?(dealer?[pay(true).amounts[0]]:[pay(false).amounts[0],pay(false).amounts[2]]):[pay(false).total,pay(true).total];
    const match=h===han&&f===fu;
    const nums=values.map((v,i)=>match&&(tsumo||i===Number(dealer))?'<strong>'+number(v)+'</strong>':number(v));
    return '<td'+(match?' class="lookup-hit"':'')+'>'+nums.join(' / ')+'</td>';
  }
  return `<section class="lookup"><h3>Quick lookup · ${tsumo?'Tsumo':'Ron'}</h3>
    <p>Find <b>${han} han</b> on the left and <b>${fu} fu</b> across the top. You’re the ${seat}.${base.limit?' This hand scores '+base.limit+'.':''}</p>
    <div class="lookup-scroll"><table><caption>${order} · Before honba and deposits</caption>
      <thead><tr><th scope="col">Han</th>${columns.map(f=>'<th scope="col">'+f+' fu</th>').join('')}</tr></thead>
      <tbody>${rows.map(h=>'<tr><th scope="row">'+h+' han</th>'+columns.map(f=>cell(h,f)).join('')+'</tr>').join('')}</tbody>
    </table></div>
    <p>${extra?'Add '+number(extra)+' per payer for '+honba+' honba. ':''}${explanation}${sticks?' The table adds '+number(sticks*1000)+' from riichi sticks.':''} ${tsumo||sticks?'<b>You receive '+number(final.total)+' points.</b>':''}</p>
    ${!tsumo?'<small>With kiriage mangan '+(kiriage?'on':'off')+', 4 han 30 fu pays '+(kiriage?'8,000 / 12,000':'7,700 / 11,600')+'.</small>':''}
  </section>`;
}
function drillGuide(q){
  if(q.topic!=='score')return '';
  // Previously saved reviews stored the scoring inputs only in the question text.
  const [seat,method,h,f,b]=q.note.split(' · ');
  const points=q.points||{dealer:seat==='Dealer',tsumo:method==='Tsumo',han:parseInt(h),fu:parseInt(f),honba:parseInt(b)};
  return paymentGuide(points)+'<h3>Full calculation</h3>';
}
function analyzerSettings(){
  return {profile:saveKey,mode:strategy,aka:saved.aka!==false,rules:saved.rules||{}};
}
// A mixed run owns only the current page. Navigation discards the plan,
// while scheduled progress stays with the existing per-profile queues.
const MistakeRun=(()=>{
  let run;
  function stop(){
    if(run)run.items=[];
    run=null;
    if(session?.mixed)session=null;
  }
  function start(){
    if(!Profiles.isActive())return show('Player changed','<p>Reload before training with the active profile.</p>');
    const items=Coaching.session(saved,day(),{
      report:Report,practice:Practice,restore:Replay.restore,
      variant:(board,random)=>Mistakes.variant(board,random,true)
    });
    if(!items.length)return show('Train my mistakes','<p>Finish a hand with a saved decision to retry first.</p>');
    go('home',false);
    run={items,index:0,right:0,skipped:0,owner:saved};
    present();
  }
  function present(){
    const current=run,{items,index}=current,{kind,q,trial}=items[index];
    const step={
      valid:()=>run===current&&index===current.index&&saved===current.owner&&Profiles.isActive(),
      label:'Train my mistakes · '+(index+1)+' of '+items.length,
      finish(ok){
        if(!step.valid()||current.done)return;
        current.done=true;
        if(ok==null)current.skipped++;
        else if(ok)current.right++;
      },
      advance:()=>btn('mixed-next',index+1===items.length?'See results':'Next exercise','primary')
    };
    cancelForecast();
    current.step=step;
    current.done=false;
    window.scrollTo(0,0);
    if(kind==='retry')return Replay.train(q,step);
    if(kind==='variant')return Mistakes.train(q,trial,step);
    session={kind,deck:[q],i:0,right:0,results:[],picks:[],mixed:step};
    quiz();
  }
  function handle(action){
    if(action==='start')return start();
    if(!run?.step.valid()||run.done)return;
    if(action==='reveal'&&session?.mixed===run.step)return grade(true);
  }
  function next(){
    if(!run?.step.valid()||!run.done)return;
    if(++run.index<run.items.length)return present();
    const {items,right,skipped}=run;
    cancelForecast();
    stop();
    page.innerHTML='<section class="panel session finish"><h1>Train my mistakes</h1><p>'+right+' correct · '+
      (items.length-skipped)+' attempted · '+skipped+' revealed</p>'+btn('go-home','Back to training','primary')+'</section>';
    window.scrollTo(0,0);
  }
  return {stop,handle,next};
})();
function go(where,paintHome=true){
  MistakeRun.stop();
  cancelForecast();
  Blind.pause();
  if(where==='play')Sense.stopClock();
  if(where!=='play')Dojo.exitFocus();
  if(lookupPanel.open)closeLookup();
  view=where;
  modal.close();
  page.hidden=view==='lab';
  $('lab').hidden=!page.hidden;
  $('nav').innerHTML=Object.entries(pages).map(([k,[name,ico]])=>`<button data-action="go-${k}" ${k==='learn'?'aria-haspopup="dialog" aria-controls="quick-reference" title="Quick reference (Shift + R)"':''} ${view===k?'aria-current="page"':''}>${icon(ico)}${name}</button>`).join('');
  document.title='Riichi Lab · '+pages[view][0];
  if(view==='home'&&paintHome)home();
  if(view==='learn')reference();
  if(view==='stats')progressPage();
  if(view==='lab')render();
  if(view==='play')Play.open();
  window.scrollTo(0,0);
}
function preferencesPanel(){
  const option=(key,name,list,current)=>selectBox('pref-'+key,name,list,current);
  const yesNo=[[0,'Off'],[1,'On']];
  show('Training preferences',`<div class="prefs-grid">
    ${option('drillSize','Practice questions',[5,10,15],saved.drillSize||5)}
    ${option('confirmAnswer','Confirm single answers',yesNo,Number(!!saved.confirmAnswer))}
    ${option('compact','Collapse WWYD details',yesNo,Number(!!saved.compact))}
    ${option('pace','Bot turn speed',[[950,'Relaxed'],[530,'Normal'],[300,'Fast']],saved.pace||530)}
    </div><p>Practice length applies to new skill and mixed drills. Daily challenges and personalized sets stay at five. Multi-select questions always require confirmation.</p>
    <div class="film-tools">${btn('felt-open','Table style','text-btn')}${btn('close','Done','primary')}</div>`);
}
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='week-goal'&&[1,2,3,4,5,6,7].includes(Number(el.value))){saved.weeklyGoal=Number(el.value);persist();progressPage();return;}
  if(el.id==='match-file')return Backup.chooseMatch(el);
  if(el.id==='backup-file')return Backup.choose(el);
  if(!el.id?.startsWith('pref-'))return;
  const key=el.id.slice(5),n=Number(el.value);
  if(key==='drillSize'&&[5,10,15].includes(n)||key==='pace'&&[300,530,950].includes(n))saved[key]=n;
  else if(['compact','confirmAnswer'].includes(key))saved[key]=!!n;
  else return;
  persist();
  if(view==='home')home();
});
function home(){
  const daily=saved.daily?.day===day()?saved.daily:null;
  const done=daily?.finished;
  const subtitle=done?'Today’s score · '+daily.right+' of 5 correct':'5 questions across five skills';
  const cards=topicList.map(k=>{
    const [name,desc,art,ico]=Drills.topics[k], st=statsFor(k);
    return `<button class="panel drill ${k}" data-action="start-${k}">
      <span class="topic-icon">${icon(ico)}</span>
      <span class="card-art">${tiles(M.parse(art))}</span>
      <span class="drill-name">${name}</span>
      <span class="desc">${desc}</span>
      <span class="drill-foot">${difficultyFor(k)} · ${st.total?rate(st)+' correct':(saved.drillSize||5)+' questions'}${icon('arrow')}</span>
    </button>`;
  }).join('');
  page.innerHTML=Desk.home(daily,done,subtitle,cards);
}
page.addEventListener('change',e=>{
  if(/^bot-style[012]$/.test(e.target.id))return Play.setStyle(Number(e.target.id.at(-1)),Number(e.target.value));
  if(e.target.id==='ww-compare')return WWYD.changeComparison(Number(e.target.value));
  if(e.target.id==='puzzle-jump')return WWYD.open(saved.puzzleBook,Number(e.target.value));
  if(e.target.id==='frame-slider'){
    Replay.seek(Number(e.target.value));$('frame-slider').focus({preventScroll:true});return;
  }
  if(e.target.id==='difficulty'){
    saved.difficulty=e.target.value;persist();home();
    $('difficulty').focus({preventScroll:true});
  }
});
function start(kind){
  const scheduled=kind==='daily'||kind==='personal';
  if(scheduled && saved[kind]?.day===day()) {
    session=saved[kind];
  } else {
    let seed=Number(day().replaceAll('-',''));
    const rand=scheduled?()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}:Math.random;
    const focus=kind==='personal'?Replay.focusTopics():kind==='patterns'?Replay.focusPlan():null;
    const mix=kind==='mix'||kind==='daily';
    const pool=topicList.slice(),offset=Math.floor(rand()*1800);
    const deck=kind==='review'?dueNow().slice(0,5):[];
    const used=new Set();
    const length=scheduled||focus?5:saved.drillSize||5;
    for(let i=0;kind!=='review'&&i<length;i++){
      if(mix&&!pool.length)pool.push(...topicList);
      const k=focus?focus[i]:mix?pool.splice(Math.floor(rand()*pool.length),1)[0]:kind;
      deck.push(Practice.fresh(saved,k,rand,offset+i,used));
    }
    session={day:day(),kind,deck,i:0,right:0,results:[],picks:[]};
    if(scheduled)saved[kind]=session;
  }
  if(!session.deck.length)return go('stats');
  enterQuiz();
}
function enterQuiz(){
  if(!['daily','personal'].includes(session.kind))saved.paused=session;
  go('home',false);
  persist();
  quiz();
}
function quiz(){
  const s=session, q=s.deck[s.i], graded=s.results.length>s.i;
  const display=t=>typeof t==='number'?M.code(t):t;
  const success=s.results[s.i]?.ok;
  function choice(t,i){
    const active=s.picks.includes(t),correct=q.answers.includes(t);
    const cls=graded?(correct?'correct':active?'wrong':'dim'):active?'chosen':'';
    return `<button class="${cls}" data-action="answer-${i}" aria-pressed="${active}" ${graded?'disabled':''}>${typeof t==='number'?tile(t):t}${graded&&correct?icon('check'):graded&&active?icon('close'):''}</button>`;
  }
  let feedback='';
  if(graded){
    const revealed=s.results[s.i].revealed;
    const yours=q.comparisons?.find(a=>a[0]===s.picks[0]);
    feedback=`<div class="feedback ${success?'':'miss'}" role="status">
      <h3>${icon(success?'check':'retry')}${success?'Correct':revealed?'Revealed · '+q.answers.map(display).join(', '):'Answer · '+q.answers.map(display).join(', ')}</h3>
      ${Ranks.status(Ranks.topics[q.topic],s.results[s.i].promotion)}
      ${drillGuide(q)}
      <p>${q.why}${!success&&yours?' Your discard leaves '+yours[1]+' shanten with '+yours[2]+' improving tiles.':''}</p>
      ${q.improves&&!s.mixed?strip(q.improves)+btn('explore','Compare in analyzer'+icon('arrow'),'text-btn'):''}
      </div>`;
  }
  const visual=q.rivers||q.hand||q.indicator;
  const rack=q.rack;
  page.innerHTML=`<div class="session">
    <div class="section-title">${btn('go-home',icon('back')+'Training','text-btn')} <span>${s.right} correct</span></div>
    <section class="panel task">
      <div class="question-head"><b>${titleOf(q.topic)} · ${s.kind==='review'?'Review':Practice.levels[q.level]||'Practice'}</b><span>${s.mixed?.label||('Question '+(s.i+1)+' of '+s.deck.length)}</span></div>
      <div class="steps">${s.deck.map((_,i)=>'<i class="'+(s.results[i]?s.results[i].ok?'yes':'no':i===s.i?'here':'')+'"></i>').join('')}</div>
      <h1 ${!graded&&q.topic==='rules'?'data-no-hints':''}>${q.prompt}</h1>${q.note?'<p>'+q.note+'</p>':''}
      ${visual?`<div class="felt">
        ${q.indicator?'<div class="caption">Dora indicator</div>'+strip(q.indicator):''}
        ${q.rivers?q.rivers.map((a,i)=>'<div class="caption">Riichi · '+['Across','Right'][i]+'</div>'+strip(a)).join(''):''}
        ${q.hand?'<div class="quiz-hand">'+strip(q.hand)+(q.win!=null?'<div class="win-tile">'+tile(q.win)+'<small>Win</small></div>':'')+'</div>':''}
      </div>`:''}
      <div ${graded?'':'data-no-hints'} class="answers ${rack?'rack felt':q.multi?'multi':typeof q.choices[0]==='number'?'few':'words'}">${q.choices.map(choice).join('')}</div>
      ${feedback}
      <div class="task-foot">
        ${s.mixed&&!graded?btn('mixed-reveal','Reveal without credit','text-btn'):''}
        ${graded?s.mixed?s.mixed.advance():btn('continue',(s.i+1===s.deck.length?'See results':'Next question')+icon('arrow'),'primary'):
          q.multi||saved.confirmAnswer?'<span>'+s.picks.length+' selected</span><button class="primary" data-action="grade" '+(!s.picks.length?'disabled':'')+'>Check answer</button>':
          '<span>Select '+(rack?'a tile':'an answer')+' to check your choice.</span>'}
      </div>
    </section></div>`;
}
function answer(i){
  const s=session, q=s.deck[s.i];
  if(s.results.length>s.i||s.mixed&&!s.mixed.valid())return;
  const t=q.choices[i];
  if(q.multi){
    s.picks=s.picks.includes(t)?s.picks.filter(v=>v!==t):s.picks.concat(t);
    persist();quiz();
  } else {s.picks=[t];if(saved.confirmAnswer){persist();quiz();}else grade();}
}
function grade(reveal=false){
  const s=session,q=s.deck[s.i];
  if(s.results.length>s.i||s.mixed&&!s.mixed.valid())return;
  if(reveal&&s.mixed){
    s.picks=[];s.results.push({revealed:true});s.mixed.finish(null);return quiz();
  }
  if(!s.picks.length)return;
  const ok=q.multi?s.picks.length===q.answers.length&&q.answers.every(t=>s.picks.includes(t)):q.answers.includes(s.picks[0]);
  s.results.push({ok,picks:s.picks});
  if(ok)s.right++;
  s.mixed?.finish(ok);
  if(s.mixed&&s.kind==='fresh')Practice.remember(saved,q.topic,Practice.key(q));
  if(s.kind!=='review'){
    const st=statsFor(q.topic);
    st.total++;if(ok)st.right++;
    saved.stats[q.topic]=st;
    const skill=Ranks.topics[q.topic];
    s.results[s.i].promotion=Ranks.record(skill,ok,skill==='score');
  }
  Practice.record(saved,q,ok,day(),s.kind==='review');
  persist();quiz();
}
let shownSummary;
function performanceCard(finished){
  shownSummary=Report.summary(saved,day(),finished);
  return Desk.summaryCard(shownSummary);
}
function downloadSummary(scope){
  if(shownSummary?.scope!==scope)return;
  const blob=new Blob([JSON.stringify(shownSummary,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;
  link.download='riichi-lab-'+scope+'-'+shownSummary.date+'.json';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function forward(){
  const s=session;
  if(s?.mixed)return MistakeRun.next();
  if(!s||s.finished||s.results.length<=s.i)return;
  if(s.results.length<s.deck.length){s.i++;s.picks=[];persist();quiz();window.scrollTo(0,0);return;}
  s.finished=true;
  if(s===saved.paused)delete saved.paused;
  saved.sessions.unshift({day:day(),kind:s.kind,right:s.right,total:s.deck.length});
  saved.sessions=saved.sessions.slice(0,50);
  persist();
  page.innerHTML=`<section class="panel session finish">
    <div class="eyebrow">${icon('star')}Session complete</div>
    <h1>${s.right} of ${s.deck.length} correct</h1><p>${titleOf(s.kind)}</p>
    ${performanceCard(s)}
    ${s.deck.map((q,i)=>`<div class="result-row">${icon(s.results[i].ok?'check':'retry')}<span>${q.prompt}</span><b>${q.answers.map(t=>typeof t==='number'?M.code(t):t).join(', ')}</b></div>`).join('')}
    <div class="form-foot">${btn('go-home','Back to training')}</div>
    </section>`;
  window.scrollTo(0,0);
}
function progressPage(){
  const sum=Object.values(saved.stats).reduce((a,b)=>({right:a.right+b.right,total:a.total+b.total}),{right:0,total:0});
  const weakest=topicList.filter(k=>statsFor(k).total).sort((a,b)=>parseInt(rate(statsFor(a)))-parseInt(rate(statsFor(b))))[0];
  page.innerHTML=`<div class="title"><h1>Progress</h1>${btn('start-mix','Mixed practice','primary')}</div>
    <div class="section-switch" role="group" aria-label="Progress sections">${[['ranks','Skill ranks'],['plan','Weekly plan'],['coach','Personal Coach'],['mistakes','Mistake lab'],['matches','Matches & replays'],['drills','Drill history']].map(([id,name])=>'<button data-action="progress-'+id+'" aria-pressed="'+(progressTab===id)+'">'+name+'</button>').join('')}</div>
    <div ${progressTab==='ranks'?'':'hidden'}>${Profiles.panel()}${Ranks.panel()}</div>
    ${progressTab==='mistakes'?Mistakes.dashboard():''}
    ${progressTab==='plan'?Dojo.plan():''}
    <div ${progressTab==='coach'?'':'hidden'}>${progressTab==='coach'?'<div id="mentor">'+Mentor.panel()+'</div>':''}${Advanced.dashboard()}${Defense.entry()}</div>
    <div ${progressTab==='matches'?'':'hidden'}>${Replay.dashboard()}</div>
    <div ${progressTab==='drills'?'':'hidden'}>
    ${reviews()}
    <div class="numbers dashboard"><div><span>Answered</span><b>${sum.total}</b></div><div><span>Accuracy</span><b>${rate(sum)}</b></div><div><span>Due now</span><b>${dueNow().length}</b></div></div>
    <div class="columns"><section class="panel block"><h2>Accuracy by skill</h2>
    ${topicList.map(k=>{const st=statsFor(k);return `<button class="stat-row" data-action="start-${k}">${titleOf(k)}<span>${st.right} / ${st.total}</span><strong>${rate(st)}</strong>${icon('chevron')}</button>`;}).join('')}</section>
    <div><section class="panel block"><h2>Practice next</h2><p>${weakest?'Focus on the skill with your lowest accuracy.':'Try a mixed session to find your starting point.'}</p>${btn('start-'+(weakest||'mix'),titleOf(weakest||'mix')+icon('arrow'),'text-btn')}</section>
    <section class="panel block"><h2>Recent sessions</h2>${saved.sessions.slice(0,6).map(s=>`<div class="result-row"><span>${s.day}</span>${titleOf(s.kind)}<b>${s.right} / ${s.total}</b></div>`).join('')||'<p>Completed sessions will appear here.</p>'}</section></div></div>
    <p>${persistent?'Progress and saved hands are stored in this browser.':'Browser storage is full or unavailable. Recent changes may be lost. Export your save before closing or reloading.'} Reviews count as attempts. In Auto mode each skill moves up after 4 or 5 correct in the last five questions and down after 2 or fewer. Reviews and manual difficulty sessions do not affect Auto levels. Correct retries return after 1, 3, 7 and 14 days. A miss restarts the schedule.</p></div>
    <section class="panel block wipe-panel"><div><h2>Saved data · ${Profiles.name()}</h2><p>Keep a local backup of progress, matches, replays and preferences.</p></div>
      <div class="film-tools">${btn('prefs-open','Preferences','text-btn')}${btn('backup-export','Export save','primary')}${btn('backup-import','Import save')}${btn('wipe-open','Wipe data','wipe-button')}</div>
      <div class="film-tools">${saved.match?btn('backup-exportMatch','Export match JSON','text-btn'):''}${btn('backup-importMatch','Import match','text-btn')}</div>
      <input type="file" id="backup-file" accept=".json,application/json" hidden></section>`;
}
function selectBox(id,label,options,selected){
  return `<label>${label}<select id="${id}">${options.map(val=>{
    const [v,n]=Array.isArray(val)?val:[val,val];
    return '<option value="'+v+'" '+(v===selected?'selected':'')+'>'+n+'</option>';
  }).join('')}</select></label>`;
}
const glossary=[
  ['Melds','A run is three consecutive ranks in one numbered suit. A set is three identical tiles, or four for a quad. A standard hand has four groups and a pair.'],
  ['Calls','Chi takes the preceding player’s discard for a run. Pon and open kan use a discard from any seat to make a triplet or quad. A kan requires a replacement draw.'],
  ['Tenpai & shanten','Tenpai means one tile from completion, or zero shanten. One shanten means one more improvement is needed to reach tenpai.'],
  ['Ukeire','Count unseen copies of each improving tile. Subtract your hand, calls, indicators and discards. Unseen copies may be unavailable in other hands or the dead wall.'],
  ['Waits','Ryanmen is two-sided. Kanchan needs the middle tile. Penchan needs 3 after 12 or 7 before 89. Tanki needs a pair. Shanpon needs one of two pairs to become a triplet.'],
  ['Furiten','If your own river contains any tile that completes the shape, you cannot ron on any wait. Self-draw remains possible. Passing a legal ron causes temporary furiten, or lasting furiten after riichi.'],
  ['Genbutsu','An opponent cannot ron a tile they previously discarded. Tiles passed after their riichi are also safe against them. Check other opponents separately.'],
  ['Suji & kabe','Check the 1–4–7, 2–5–8 and 3–6–9 lines. A safe 4 rules out two-sided ron on 1 or 7. A wall of four visible tiles blocks runs using that tile. Other waits may remain.'],
  ['Dora','Each indicator points to the next rank, wrapping 9 to 1. Winds cycle East, South, West, North. Dragons cycle White, Green, Red. Red fives add one han each. Dora alone cannot qualify a win.'],
  ['Fu','Start at 20. Add 10 for closed ron or 2 for tsumo except pinfu. Add 2 per value pair role and 2 for a single, inside or edge wait. Open simple triplets give 2. Double for concealment, double for terminal or honor, multiply by four for a quad. Round up to tens. Seven pairs is fixed at 25.'],
  ['Payments','Multiply fu by 2 raised to han plus two. Apply the limit, multiply by the payer factor and round each payment up to 100. Add 300 per honba for ron or 100 per player for tsumo.']
];
let searchText='',glossaryText='';
function searchable(s){
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
}
function glossaryPage(dest){
  const terms=Terms.dictionary.map(({name,meaning,aliases})=>[name,meaning,aliases]);
  for(const [name,desc] of glossary)if(!Terms.lookup(name))terms.push([name,desc,[]]);
  dest.innerHTML='<div class="filters glossary-search"><input id="term-search" aria-label="Search glossary" type="search" placeholder="Find a term or meaning"><span id="term-count" role="status"></span></div><div class="drill-grid" id="term-list" data-no-hints></div>';
  const input=resourceElement('term-search');
  input.value=glossaryText;
  function update(){
    glossaryText=input.value;
    const needle=searchable(glossaryText);
    const rank=([name,desc,aliases])=>{
      const keys=[name,...aliases].map(searchable);
      if(keys.includes(needle))return 0;
      if(keys.some(k=>k.startsWith(needle)))return 1;
      if(keys.some(k=>k.includes(needle)))return 2;
      return searchable(desc).includes(needle)?3:4;
    };
    const hits=terms.map(entry=>({entry,order:rank(entry)})).filter(x=>x.order<4)
      .sort((a,b)=>a.order-b.order||a.entry[0].localeCompare(b.entry[0]));
    resourceElement('term-count').textContent=hits.length+(hits.length===1?' term':' terms');
    resourceElement('term-list').innerHTML=hits.map(({entry:[name,desc]})=>'<section class="panel block"><h2>'+name+'</h2><p>'+desc+'</p></section>').join('')||
      '<p>No matching terms. Try a different spelling or a shorter phrase.</p>';
  }
  input.oninput=update;update();
}
function reference(){
  const quick=lookupPanel.open;
  const host=quick?$('quick-body'):page;
  if(quick)host.scrollTop=0;
  host.innerHTML=`<div class="title">${quick?'':'<h1>Reference</h1>'}<div class="switch">${['Yaku','Shapes','Calculator','Glossary','Books'].map(k=>btn('ref-'+k,k,ref===k?'on':'')).join('')}</div></div>
    ${BeginnerUI.link()}<div id="resource"></div>`;
  const dest=resourceElement('resource');
  if(ref==='Shapes')return ShapeGuide.render(dest);
  if(ref==='Books'){dest.innerHTML=Books.library();return;}
  if(ref==='Glossary')return glossaryPage(dest);
  if(ref==='Yaku'){
    dest.innerHTML=`<div class="filters">${['All','Closed only','Open allowed','Yakuman'].map(k=>btn('filter-'+k,k,yfilter===k?'on':'')).join('')}<input type="search" id="search" placeholder="Find a pattern" aria-label="Search yaku"></div>
      <div class="drill-grid" id="library"></div><p>Four-player rules with open tanyao. The library covers hand patterns and basic win conditions. Situational bonuses are excluded.</p>`;
    const refresh=()=>{
      searchText=resourceElement('search').value;
      const term=searchable(searchText);
      resourceElement('library').innerHTML=Object.entries(Scoring.book).filter(([id,[name,han,open,desc]])=>
        searchable(name+' '+id+' '+desc).includes(term)&&({'All':true,'Closed only':!open,'Open allowed':!!open,'Yakuman':han===13})[yfilter])
        .map(([id,[name,han,open,desc]])=>`<section class="panel block yaku-card"><h2>${name}</h2><b>${han===13?'Yakuman':han+' han'} · ${!open?'Closed only':open===han?'Open or closed':open+' han open'}</b><p>${desc}</p>${btn('illustrate-'+id,'Example hand'+icon('arrow'),'text-btn')}</section>`).join('')||'<p>No matching yaku.</p>';
    };
    resourceElement('search').value=searchText;
    resourceElement('search').oninput=refresh;refresh();
  }
  if(ref==='Calculator'){
    dest.innerHTML=`<div class="columns"><section class="panel block"><h2>Point calculator</h2>
      <div class="controls">${selectBox('han','Han',[1,2,3,4,5,6,7,8,9,10,11,12,[13,'13+']],3)}
      ${selectBox('fu','Fu',[20,25,30,40,50,60,70,80,90,100,110],30)}
      ${selectBox('dealer','Seat',[[0,'Non-dealer'],[1,'Dealer']],0)}
      ${selectBox('tsumo','Win',[[0,'Ron'],[1,'Tsumo']],0)}
      ${selectBox('honba','Honba',Array.from({length:21},(_,i)=>i),0)}
      ${selectBox('sticks','Riichi sticks',Array.from({length:21},(_,i)=>i),0)}</div>
      <label class="toggle"><input type="checkbox" id="kiriage"> Kiriage mangan</label><p>Kiriage rounds 4 han 30 fu and 3 han 60 fu up to mangan. Counted yakuman starts at 13 han.</p></section>
      <section class="panel block" id="payment" aria-live="polite"></section></div>`;
    function update(){
      const args=Object.fromEntries([...dest.querySelectorAll('select')].map(el=>[el.id,Number(el.value)]));
      const p=Scoring.payments({...args,kiriage:resourceElement('kiriage').checked});
      const impossible=args.fu===20&&(!args.tsumo||args.han<2)||args.fu===25&&args.han<(args.tsumo?3:2);
      resourceElement('payment').innerHTML=impossible?'<h2>Check the combination</h2><p>20 fu requires pinfu tsumo. Seven pairs is 25 fu with at least 2 han for ron or 3 for tsumo.</p>':
        '<div class="eyebrow">'+(p.limit||'Total received')+'</div><h1>'+number(p.total)+' points</h1><p>Base points · '+p.base+'</p>'+
        p.amounts.map((v,i)=>'<div class="result-row">'+(!args.tsumo?'Discarder':!args.dealer&&i===2?'Dealer':'Non-dealer')+'<b>'+number(v)+'</b></div>').join('')+
        '<div class="result-row">Riichi sticks<b>'+number(args.sticks*1000)+'</b></div><p>Honba included in each payment.</p>'+paymentGuide({...args,kiriage:resourceElement('kiriage').checked})+btn('start-score','Practice payments'+icon('arrow'),'text-btn');
    }
    dest.onchange=update;update();
  }
}
function illustrate(id){
  const ex=Scoring.example(id), result=Scoring.score(ex);
  const groups=Scoring.examples[id].split(' ').map(g=>{
    const call=g.startsWith('*');
    return '<span>'+tiles(M.parse(g.replace('*','')))+(call?'<small>Open</small>':'')+'</span>';
  });
  show(Scoring.book[id][0],`<p>${Scoring.book[id][3]}</p>
    <div class="felt sample">${groups.join('')}</div>
    <p>${Match.winds[ex.seat-27]} seat · East round · ${ex.tsumo?'Tsumo':'Ron'} on ${M.code(ex.hand.at(-1))}${ex.riichi?' · Riichi declared':''}</p>
    ${result.yaku.map(y=>'<div class="result-row">'+y.name+'<b>'+(y.han===13?'Yakuman':y.han+' han')+'</b></div>').join('')}
    <div class="result-row">${result.yakuman?'Yakuman':result.han+' han · '+result.fu+' fu'}<b>${number(result.payment.total)} points</b></div>`);
  modal.className='pattern';
}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-action]')?.dataset.action;
  if(!a)return;
  const [id,arg]=a.split('-');
  switch(id){
    case 'beginner':return BeginnerUI.handle(arg);
    case 'mentor':return Mentor.handle(arg);
    case 'sense':return Sense.handle(arg);
    case 'house':return House.handle(arg);
    case 'mixed':return arg==='next'?MistakeRun.next():MistakeRun.handle(arg);
    case 'mistake':return Mistakes.handle(arg);
    case 'desk':return Desk.handle(arg);
    case 'blind':return Blind.handle(arg);
    case 'dojo':return Dojo.handle(arg);
    case 'keys':return shortcuts();
    case 'sim':return SimulationLab.handle(arg);
    case 'player':return Profiles.handle(arg);
    case 'course':return Course.handle(arg);
    case 'prefs':return preferencesPanel();
    case 'backup':return Backup.handle(arg);
    case 'wipe':
      if(arg==='open')return show('Wipe all Riichi Lab data?',`
        <p>This permanently deletes the current player’s progress, skill ranks, saved hands, active match, replays, reviews and settings for ${Profiles.name()} in this browser. Other players keep their saves.</p>
        <p>Close other Riichi Lab tabs first so they cannot save old progress again. This cannot be undone.</p>
        <div class="wipe-actions"><button data-action="close" autofocus>Cancel</button>
        <button class="wipe-button" data-action="wipe-confirm">Permanently wipe data</button></div>`);
      if(arg!=='confirm'||!modal.open||!modal.innerHTML.includes('data-action="wipe-confirm"'))return;
      try{BeginnerUI.clearProgress();localStorage.removeItem(saveKey);Dojo.clearDraft();}
      catch{return show('Could not wipe data','<p>Browser storage is unavailable. Allow site storage and try again.</p>');}
      modal.close();
      window.location.reload();
      return;
    case 'defense':{
      if(arg==='why'){
        const cell=e.target.closest('[data-action]');
        Defense.inspect(cell);
        return;
      }
      return Defense.handle(arg);
    }
    case 'stage':return Stage.choose(arg);
    case 'felt':return Felt.handle(arg);
    case 'advanced':return Advanced.handle(arg);
    case 'wwyd':return WWYD.handle(arg);
    case 'report':return Report.jump(e.target.closest('[data-action]'),Number(arg));
    case 'film':return Replay.handle(arg);
    case 'lookup':closeLookup();if(arg==='full')go('learn');return;
    case 'go':return arg==='learn'?quickReference():go(arg);
    case 'summary':return downloadSummary(arg);
    case 'start':return start(arg);
    case 'resume':if(saved.paused){session=saved.paused;enterQuiz();}return;
    case 'jump':$('drills').scrollIntoView({block:'start'});$('drill-heading').focus({preventScroll:true});return;
    case 'progress':progressTab=arg;go('stats');return;
    case 'answer':return answer(Number(arg));
    case 'illustrate':return illustrate(arg);
    case 'explore':{
      const rack=session.deck[session.i].choices;
      strategy='Efficiency';
      load({hand:rack.slice(),own:[],extra:[],opponents:seats.map(()=>river(''))});
      selected=session.picks[0];render();return;
    }
    case 'grade':return grade();
    case 'continue':return forward();
    case 'labels':saved.labels=!saved.labels;settings();persist();break;
    case 'theme':saved.dark=!saved.dark;settings();persist();break;
    case 'lesson':case 'respond':return Books.open(arg);
    case 'ref':ref=arg;if(lookupPanel.open)return reference();if(view!=='learn')return go('learn');reference();window.scrollTo(0,0);return;
    case 'pattern':return ShapeGuide.handle(arg);
    case 'filter':yfilter=arg;return reference();
  }
});
Felt.apply();
settings();
go('home');

function shortcuts(){
  show('Keyboard shortcuts','<div class="short-keys">'+[
    ['/','Find a drill or term'],['?','Show keyboard shortcuts'],['Shift + T','Training'],['Shift + P','Play'],['Shift + A','Analyzer'],['Shift + R','Toggle quick reference'],['Shift + G','Progress'],['Shift + L','Learning path'],['Shift + D','Light or dark mode'],['Shift + B','Tile labels'],['← / →','Move along a tile rack'],['Home / End','First or last available tile'],['Enter','Activate the focused control'],['Esc','Dismiss an open dialog']
  ].map(([k,label])=>'<kbd>'+k+'</kbd><span>'+label+'</span>').join('')+'</div><p>Shortcuts pause while typing or using a dialog. Discards still need confirmation.</p>');
}
document.addEventListener('keydown',e=>{
  if(e.repeat||e.isComposing||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  const referenceShortcut=e.shiftKey&&e.key.toLowerCase()==='r';
  if(e.target.closest('input,textarea,select,[contenteditable]')&&
    !(referenceShortcut&&e.target.closest('.score-fields')))return;
  if(modal.open&&!(referenceShortcut&&pendingForecast))return;
  if(referenceShortcut){e.preventDefault();return quickReference();}
  if(lookupPanel.open)return;
  if(e.key==='/'){e.preventDefault();return Desk.handle('find');}
  if(e.key==='?'){e.preventDefault();return shortcuts();}
  if(!e.shiftKey)return;
  const k=e.key.toLowerCase(),dest={t:'home',p:'play',a:'lab',g:'stats'}[k];
  if(dest){e.preventDefault();return go(dest);}
  if(k==='l'){e.preventDefault();return Course.handle('home');}
  if(k==='d'||k==='b'){e.preventDefault();$(k==='d'?'theme':'labels').click();}
});

// Arrow keys move focus only. Selection and discard confirmation stay separate.
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['Home','End','ArrowLeft','ArrowRight'].includes(e.key))return;
  const rack=e.target.closest('.my-rack,.hand,.answers.rack,.answers.multi,.shape-draws');
  if(!rack)return;
  const controls=[...rack.querySelectorAll('button:enabled')];
  const i=controls.indexOf(e.target);
  if(i<0)return;
  e.preventDefault();
  const last=controls.length-1;
  const next={Home:0,End:last,ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(last,i+1)};
  controls[next[e.key]].focus();
});
if(typeof queueMicrotask==='function')document.addEventListener('click',e=>{
  if(e.detail!==0)return;
  const button=e.target.closest('button[data-action]');
  if(!button)return;
  const key=button.dataset.action;
  const peers=[...document.querySelectorAll('button[data-action]')].filter(b=>b.dataset.action===key);
  const index=peers.indexOf(button);
  queueMicrotask(()=>{
    if(button.isConnected||document.activeElement!==document.body)return;
    const candidates=[...document.querySelectorAll('button[data-action]')].filter(b=>b.dataset.action===key&&b.getClientRects().length&&!b.disabled);
    const target=candidates[index]||candidates[0]||page.querySelector('.task-foot .primary,.match-moves .gold,.feedback .primary');
    target?.focus({preventScroll:true});
  });
},true);
