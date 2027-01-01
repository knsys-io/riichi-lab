'use strict';
const Desk=(()=>{
  function continueMatch(g){
    const length={1:'Single round',4:'East only',8:'East &amp; South'}[g.length];
    const place=['1st','2nd','3rd','4th'][Match.order(g).indexOf(0)];
    return `<section class="continue-match">
      <div class="eyebrow">Continue match</div>
      <h2>${Match.title(g)} <small>${length} · ${Match.levels[g.difficulty??2]}</small></h2>
      <p><strong>${number(g.scores[0])} pts · ${place}</strong> · ${g.wall.length} draws left</p>
      ${persistent?'':'<p role="alert">Unsaved changes. Export this match before leaving.</p>'}
      <div class="match-actions">${btn('play-resume','Resume','primary')}${btn('backup-exportMatch','Export JSON','text-btn')}${btn('backup-importMatch','Import match','text-btn')}${btn('play-abandon','Abandon match','quiet-link')}</div>
      <small>Match only · Includes hidden tiles and wall order.</small>
    </section>`;
  }
  function home(daily,done,subtitle,cards){
    const g=saved.match,p=saved.paused,k=Advanced.target().k,due=dueNow().length;
    const log=saved.activity||{},today=day(),{days,week,streak}=Profiles.totals(log,today),goal=saved.weeklyGoal||3;
    const [heading,description,action,label]=g?.result?[Match.title(g),'Your hand review is ready.','go-play','View results']:
      p?[titleOf(p.kind),'Question '+(p.i+1)+' of '+p.deck.length,'resume','Resume drill']:
      due?['Spaced review',due+' missed questions ready to revisit.','start-review','Review now']:
      [Advanced.labels[k],Advanced.tips[k],'advanced-auto','Train with coach'];
    const mode=(ico,name,desc,a)=>btn(a,`<span class="desk-icon">${icon(ico)}</span><span><strong>${name}</strong><small>${desc}</small></span>${icon('chevron')}`,'panel desk-mode');
    return `${BeginnerUI.banner()}<div class="desk">
      <section class="summit">
        <div class="eyebrow">${icon(done?'check':'sun')}${done?'Challenge complete':'Daily challenge'}</div>
        <h1>Mixed practice</h1><p>${subtitle} · 3 min</p>
        ${btn(done?'start-mix':'start-daily',(done?'Practice again':daily?'Resume challenge':'Start challenge')+icon('arrow'),'gold')}
      </section>
      <aside class="panel desk-next">
        <button class="desk-week" data-action="progress-plan"><span><strong>Weekly goal · ${days} / ${goal} days</strong><small>${days>=goal?'Goal reached · ':''}${streak} day streak</small></span>
        <span class="desk-days" aria-hidden="true">${week.map((date,i)=>'<span class="'+(log[date]?'trained ':'')+(today===date?'today':'')+'">'+'MTWTFSS'[i]+'</span>').join('')}</span></button>
        ${g&&!g.result?continueMatch(g):`<div class="eyebrow">${icon('target')}${g||p?'Continue':'Recommended next'}</div>
        <h2>${heading}</h2><p>${description}</p>
        <div class="film-tools">${btn(action,label+icon('arrow'),'text-btn')}${btn('advanced-mix','Choose skill','quiet-link')}</div>`}
      </aside></div>
    ${g&&p?'<div class="resume panel">'+titleOf(p.kind)+btn('resume','Resume drill'+icon('arrow'))+'</div>':''}
    <div class="section-title desk-title"><h2>Practice modes</h2><div class="film-tools">${btn('player-open',Profiles.name(),'text-btn')}${btn('prefs-open','Preferences','text-btn')}${btn('jump-drills','Skill drills'+icon('down'),'text-btn')}</div></div>
    <div class="desk-grid">
    ${mode('layers','Play &amp; learn',g?'Return to your table':'Single hand, East or South','go-play')}
    ${mode('balance','Discard puzzles','WWYD · '+WWYD.summary(),'wwyd-open')}
    ${mode('eye','Shape trainer','Recognize waits and patterns','sense-home')}
    ${mode('shield','Defense Academy','Read threats and learn to fold','defense-home')}
    ${mode('target','Table drills','Calls, furiten and opponent reads','dojo-home')}
    ${mode('retry','Mistake lab','Revisit your decisions','mistake-home')}
    ${mode('star','Learning path',Course.count()+' / 10 chapters mastered','course-home')}
    ${mode('book','Study the books',Books.progress(),'ref-Books')}
    ${mode('bars','Hand analyzer','Compare discard options','go-lab')}
    </div>
    <div class="desk-links">${btn('defense-sim','Push or fold','text-btn')}${btn('dojo-read','Read opponents','text-btn')}${btn('progress-matches','Matches &amp; replays','text-btn')}${btn('start-mix','Mixed drill','text-btn')}</div>
    ${Dojo.resumeCard()}${Replay.daily()}${performanceCard()}${due?'':reviews()}
    <div class="section-title" id="drills"><h2 tabindex="-1" id="drill-heading">Skill drills</h2><div class="difficulty">${selectBox('difficulty','Difficulty',['Auto',...Practice.levels],saved.difficulty)}</div></div>
    <div class="drill-grid">${cards}</div>`;
  }
  function handle(arg){
    if(arg!=='find'){
      modal.close();
      if(arg.startsWith('term')){
        ref='Glossary';
        glossaryText=Terms.dictionary[Number(arg.slice(4))].name;
      }else ref=arg;
      return view==='learn'?reference():quickReference();
    }
    const links=[
      ['New to Mahjong? Start Here','beginner-home','Beginner guide','tutorial basics how to play'],
      ['Play & learn','go-play'],['Discard puzzles · WWYD','wwyd-open'],['Shape trainer','sense-home'],
      ['Table drills','dojo-home'],['Defense Academy','defense-home'],['Push or fold','defense-sim'],
      ['Read opponents','dojo-read'],['Advanced WWYD','advanced-mix'],['Mixed practice','start-mix'],
      ['Learning path','course-home'],['Hand analyzer','go-lab'],['Mistake lab','mistake-home'],
      ['Personal Coach','progress-coach'],['Matches & replays','progress-matches'],['Weekly plan','progress-plan'],['Skill ranks','progress-ranks'],
      ['Preferences','prefs-open'],['Player profiles','player-open'],
      ...topicList.map(k=>[Drills.topics[k][0],'start-'+k,'Drill']),
      ...['Shapes','Books','Glossary','Calculator','Yaku'].map(k=>[k,'desk-'+k,'Reference']),
      ...Terms.dictionary.map(({name,aliases},i)=>[name,'desk-term'+i,'Glossary',aliases.join(' ')])
    ];
    show('Find in Riichi Lab','<input id="desk-query" type="search" autocomplete="off" aria-label="Search training and reference" placeholder="Try ryankan, replays or scoring"><div id="desk-list" data-no-hints></div>');
    const input=$('desk-query'),list=$('desk-list');
    function update(){
      const q=searchable(input.value);
      const matches=links.filter(([name,a,group,aliases])=>searchable([name,group,aliases].join(' ')).includes(q));
      matches.sort(([a],[b])=>Number(searchable(b).startsWith(q))-Number(searchable(a).startsWith(q)));
      list.innerHTML=matches.map(([name,a,group])=>btn(a,'<span>'+name+'</span><small>'+(group||'Open')+'</small>')).join('')||'<p>No matches. Try a shorter search.</p>';
      list.scrollTop=0;
    }
    list.onclick=e=>{if(e.target.closest('button'))modal.close()};
    input.value='';input.oninput=update;
    input.onkeydown=e=>{
      if(e.key==='Enter'||e.key==='ArrowDown'){
        e.preventDefault();
        const first=list.querySelector('button');
        if(e.key==='Enter')first?.click();else first?.focus();
      }
    };
    list.onkeydown=e=>{
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();
        (e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling||input)?.focus();
      }
    };
    update();input.focus();
  }
  function summaryCard(s){
    const daily=s.scope==='daily';
    const label=k=>daily?Advanced.labels[k]:titleOf(k);
    const signed=n=>(n>0?'+':'')+number(n);
    const metric=(name,value)=>'<div><span>'+name+'</span><strong>'+value+'</strong></div>';
    const score=s.accuracy===null?'No sets yet':s.accuracy+'% ('+s.right+'/'+s.questions+')';
    const change=s.delta===null?'No comparison yet':signed(s.delta)+' pp';
    const context=s.compared?'Compared with '+s.compared+(daily?' prior-day':' previous same-mode')+
      (s.compared===1?' set':' sets')+', weighted by question count. pp = percentage points.':'';
    const m=s.match;
    const habits=s.recurring.map(c=>Report.concepts[c.k][0]+' ('+c.hands+' hands)').join(' &middot; ');
    const skills=s.skills.map(r=>label(r.key)+' '+r.right+'/'+r.total).join(' &middot; ');
    const range=s.strongest?'Strongest &middot; '+label(s.strongest)+' &middot; Weakest &middot; '+label(s.weakest):
      s.skills.length>1?'Equal accuracy across skills':s.skills.length?'One skill practiced':'No logged attempts today';
    const [type,key]=s.next.split('-');
    const exercise=type==='advanced'?Advanced.labels[key]:type==='film'?'Retry moves':
      type==='resume'?'Resume review':titleOf(key);
    return '<section class="performance'+(daily?' panel':'')+'"><h2>'+(daily?'Daily overview':'Session snapshot')+'</h2>'+
      '<div class="performance-grid">'+metric(daily?'Completed quiz accuracy':'Accuracy',score)+metric('Change',change)+
      metric('Due now',s.due+' ('+s.overdue+' overdue)')+
      (daily?metric('Hands today',m.hands+(m.points!=null&&m.hands?' / '+signed(m.points)+' pts':'')):'')+'</div>'+
      (daily&&m.hands?'<p>Match play &middot; '+m.wins+' wins &middot; '+m.dealIns+' deal-ins</p>':'')+
      '<p><b>'+range+'</b></p>'+
      (skills?'<p>'+(daily?'Today\'s logged attempts':'This set')+' &middot; '+skills+'</p>':'')+
      (habits?'<p>Recurring in the last '+s.recentHands+' hands &middot; '+habits+'</p>':'')+
      (context?'<small>'+context+'</small>':'')+
      '<div class="film-tools">'+btn(s.next,'Next &middot; '+exercise,'primary')+
      btn('summary-'+s.scope,'Export summary (JSON)','text-btn')+'</div></section>';
  }
  return {home,handle,summaryCard};
})();

