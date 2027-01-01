const BeginnerUI=(()=>{
  const {lessons,groups}=Beginner;
  const guide=Beginner.create(),s=guide.state;
  const action=(key,text,style='text-btn')=>btn('beginner-'+key,text,style);
  const progressKey='riichi-lab-guide-v1-'+Profiles.key;
  let last=null,storageError=false;
  // Phase 1 stored zero-based positions without a version. The first four
  // steps of the old third lesson are Turns, the remaining six are Calls.
  function readProgress(data){
    if(!data||!Array.isArray(data.completed)||!Number.isInteger(data.lesson)||!Number.isInteger(data.step))return null;
    if(data.version===2)return data;
    if(data.version!==undefined)return null;
    const {lesson,step}=data;
    const calls=lesson===2&&step>=4;
    const completed=new Set();
    for(const i of data.completed){
      if(!Number.isInteger(i)||i<0||i>6)continue;
      if(i===2)completed.add(2);
      completed.add(i>=2?i+1:i);
    }
    if(calls)completed.add(2);
    return {lesson:lesson>2||calls?lesson+1:lesson,step:calls?step-4:step,completed:[...completed],alternate:data.alternate};
  }
  try{
    const data=readProgress(JSON.parse(localStorage.getItem(progressKey)));
    if(data&&Array.isArray(data.completed)&&guide.open(data.lesson,data.step)){
      last={lesson:s.lesson,step:s.step,alternate:s.lesson===lessons.length-1&&data.alternate===true};
      for(const i of data.completed)if(Number.isInteger(i)&&i>=0&&i<lessons.length)s.completed.add(i);
    }
  }catch{ /* Missing storage or malformed progress never blocks a lesson. */ }
  function remember(){
    const variant=s.lesson===lessons.length-1&&alternate;
    const completed=s.pick?.ok&&s.step===lessons[s.lesson].steps.length-1;
    if(last?.lesson===s.lesson&&last.step===s.step&&last.alternate===variant&&!completed)return;
    last={lesson:s.lesson,step:s.step,alternate:variant};
    try{
      localStorage.setItem(progressKey,JSON.stringify({version:2,...last,completed:[...s.completed]}));
      storageError=false;
    }catch{storageError=true;}
  }
  function clearProgress(){
    localStorage.removeItem(progressKey);
    last=null;storageError=false;s.completed.clear();guide.open(0);alternate=false;
  }
  const resume=()=>last?action('continue','Continue · Lesson '+(last.lesson+1)+' · Step '+(last.step+1),'primary'):'';
  const link=()=>action('home','Beginner guide '+icon('arrow'),'text-btn bg-link');
  function banner(){
    return `<section class="bg-banner panel${s.collapsed?' compact':''}">
      <button data-no-hints class="bg-toggle" data-action="beginner-toggle" aria-expanded="${!s.collapsed}" aria-controls="bg-intro">
        <span>New to Mahjong? Start Here</span>${icon('down')}</button>
      <div id="bg-intro" ${s.collapsed?'hidden':''}>
        <span class="bg-art" aria-hidden="true">${tiles(M.parse('1s5p7z'))}</span>
        <span>Explore tiles, calls, winning hands, Riichi and safety in eight short lessons.</span>
        ${resume()}${action('home',last?'All lessons':'Start learning '+icon('arrow'),last?'text-btn':'primary')}
      </div></section>`;
  }
  function render(html,focus='h1'){
    page.innerHTML='<div class="bg-guide">'+html+'</div>';
    const el=page.querySelector?.(focus);
    el?.focus({preventScroll:true});
    if(focus==='h1')window.scrollTo(0,0);
    else el?.scrollIntoView({block:'nearest'});
  }
  function menu(){
    render(`<div class="title"><h1 tabindex="-1">Beginner guide</h1>${btn('go-home','Back to Training','text-btn')}</div>
      <p>Choose a lesson. You can try each example as often as you like. Your place and checkmarks are saved separately on this device.</p>
      <div class="bg-progress" data-no-hints>${resume()}${last?action('reset','Reset guide progress'):''}</div>
      ${storageError?'<p role="alert">Browser storage is unavailable. Changes may not survive a reload.</p>':''}
      <div class="bg-lessons">${lessons.map((l,i)=>`<article class="panel block">
        <div class="eyebrow">Lesson ${i+1} · ${l.steps.length} steps${s.completed.has(i)?' · Complete':''}</div>
        <h2>${l.title}</h2><div class="bg-sample" aria-hidden="true">${tiles(M.parse(['1m2p3s1z','456p77z','345m1z','555z','777z','3456m','3m6m9p','123m9p'][i]))}</div>
        <p>${l.summary}</p>${action('lesson_'+i,s.completed.has(i)?'Practice again':'Start lesson '+(i+1),'primary')}</article>`).join('')}</div>
      <div class="film-tools">${btn('course-home','Explore the Learning Path','text-btn')}</div>`);
  }
  function intro(){
    render(`<div class="section-title">${action('home','← All lessons')}<span>Before Lesson 1 · 20 seconds</span></div>
      <section class="panel block chapter bg-goal">
        <h1 tabindex="-1">What’s the goal?</h1>
        <p>Draw a tile, then discard one. Most winning hands have <strong>4 groups + 1 pair</strong> and a scoring pattern called a yaku.</p>
        <div class="bg-table">${Beginner.standard.map((g,i)=>example([i===4?'Pair':'Group '+(i+1),g])).join('')}</div>
        <p>Look for runs of three in one suit or three matching tiles. A pair is two matching tiles. Learning the tile faces helps you spot what fits and what you can discard.</p>
        <div class="bg-controls" data-no-hints>${action('begin','Meet the tiles '+icon('arrow'),'primary')}</div>
      </section>`);
  }
  function example([name,ids,sets=[ids]]){
    return '<div class="bg-example"><strong>'+name+'</strong><div class="bg-faces">'+sets.map(g=>
      '<span class="bg-set'+(g.length>4?' wide':'')+'">'+tiles(g)+'</span>').join('')+'</div></div>';
  }
  function miniature(id,after,b=Beginner.scene(id,after)){
    const won=after&&['dragons','tsumo'].includes(id);
    const winds=Match.winds,labels=['You','Right','Across','Left'];
    const river=(r,i)=>`<div class="bg-seat bg-seat${i}${i===b.turn?' active':''}">
      <strong>${winds[i]}</strong><small>${labels[i]}${i===0?' · Dealer':''}</small>
      <div class="bg-river${i===0&&b.riichi?' bg-marked':''}">${r.length?tiles(r):'—'}</div></div>`;
    const hand=b.hand.slice(),draw=b.drawn?hand.pop():null;
    const status=won?'Hand complete · '+(id==='dragons'?'Ron':'Tsumo'):
      b.last?winds[b.last.from]+' discarded '+M.name(b.last.tile):
      b.replacement?'Replacement draw':b.melds.length?'Your discard':
      b.turn===0?(b.drawn?'Your draw':'East to draw'):winds[b.turn]+' draws';
    return `<div class="bg-mini">
      <div class="bg-compass" aria-label="Seat winds and discard rivers">
        ${b.rivers.map(river).join('')}
        <div class="bg-wall"><strong>${b.remaining}</strong>Live wall<small>tiles left</small></div>
      </div>
      <div class="bg-caption">${status}</div>
      <div class="bg-rack">${[hand.slice(0,7),hand.slice(7)].map(g=>'<span>'+tiles(g)+'</span>').join('')}
        ${draw==null?'':'<span class="bg-draw">'+tile(draw)+'</span>'}</div>
      <small>${b.hand.length} tiles in hand${b.drawn?' · New tile outlined':''}</small>
      ${b.melds.map(g=>'<div class="bg-exposed">Open meld '+tiles(g)+'</div>').join('')}
    </div>`;
  }
  function compareHands(step,after){
    const cards=step.examples.map((id,i)=>{
      const {parts,input,score}=Beginner.example(id);
      const title=step.examples.length===2?'Hand '+(i?'B':'A'):step.bonus?'Hand A':'Example';
      const source=input.tsumo?'Own draw':'Discard';
      const context=input.riichi?'Riichi':input.melds.length?'Open':'Closed';
      const groups=parts.map((g,j)=>'<span class="bg-set'+(j===2&&step.examples.length===2?' bg-difference':'')+'">'+tiles(g)+'</span>').join('');
      const label=score.valid?score.yaku.map(y=>y.name).join(' + '):'No yaku';
      return `<div class="bg-hand"><strong>${title} · ${context}</strong>
        <div class="bg-faces">${groups}</div>
        <small>${source} · ${M.name(input.hand.at(-1))}</small>
        ${after?'<p>'+label+' · '+(score.valid?'Legal win':'Cannot win')+'</p>':''}</div>`;
    }).join('');
    return (step.bonus?'<p class="bg-warning"><b>Dora alone cannot satisfy the yaku requirement.</b></p>':'')+
      '<div class="bg-comparison">'+cards+'</div>'+
      (step.bonus?'<div class="bg-bonus">Indicator '+tile(M.parse('3p')[0])+' → Dora '+tile(M.parse('4p')[0])+'</div>':'');
  }
  function declaration(){
    const g=Beginner.practiceTable('declare','accepted'),p=g.players[0];
    return `<div class="bg-declaration">
      <strong>Riichi · ${g.scores[0].toLocaleString('en-US')} points</strong>
      <span class="bg-sideways">${tile(p.river[p.declared])}</span>
      <span class="bg-stick" aria-hidden="true"></span>
      <small>9p sideways · 1,000 points deposited</small>
    </div>`;
  }
  let alternate=false;
  function walkthrough(step,after){
    const stage=after&&step.after||step.stage;
    const g=Beginner.guidedHand(stage,alternate);
    if(stage==='score'){
      const {score,before,awards}=g.result;
      const fmt=n=>n.toLocaleString('en-US');
      const paid=awards[0].charges[2],raw=score.parts.reduce((sum,x)=>sum+x.points,0);
      return `<div class="bg-table">${example(['Ron · '+M.code(g.last.tile),[],score.groups])}</div>
        <div class="bg-celebrate"><strong>+ ${fmt(paid)} points</strong> · You finish with ${fmt(g.scores[0])}</div>
        <details class="bg-score"><summary data-no-hints>How was this scored?</summary>
        <div class="bg-tally">
          <span>Han count scoring patterns and bonuses. Fu measure details of the hand. Round fu up to the next ten.</span>
          <strong>Dealer ${score.payment.limit} · ${score.han} han · ${score.fu} fu</strong>
          <span>${score.yaku.map(y=>y.name+' +'+y.han).join(' · ')} · Bonuses +${score.bonus}</span>
          <span>3p points to 4p as dora. The hidden 4p points to 5p as ura-dora. You have one of each.</span>
          <span>${score.parts.map(x=>x.reason+' '+x.points).join(' + ')} = ${raw} → ${score.fu} fu</span>
          <strong>${fmt(before[0])} + ${fmt(paid)} Ron + ${fmt(score.payment.total-paid)} stick = ${fmt(g.scores[0])}</strong>
        </div></details>`;
    }
    if(step.preview&&(step.multi||after)){
      const hand=g.players[0].hand.slice(0,-1);
      return '<div class="bg-table">'+example(['Preview · 13 tiles',hand,[hand.slice(0,3),hand.slice(3,5),hand.slice(5,8),hand.slice(8,11),hand.slice(11)]])+
        example(['Set aside',g.players[0].hand.slice(-1)])+'</div>';
    }
    return miniature(null,false,Beginner.publicScene(g));
  }
  function handoffs(){
    return `<div class="bg-handoff">
      <p>${saved.match?'Your existing match is safe. Play returns to that table.':'Start a single hand against Beginner bots. Your usual difficulty stays the same.'}</p>
      ${action('real','Play my first real hand','primary')}
      ${action('again','Try another guided example')}
      ${btn('course-home','Continue to the Learning Path','text-btn')}
      ${action('drills','Explore beginner drills')}
    </div>`;
  }
  function lesson(focus){
    remember();
    const l=lessons[s.lesson],step=guide.current(),n=s.step+1,last=n===l.steps.length,done=last&&s.lesson===lessons.length-1;
    const result=s.pick;
    const show=step.kind==='finish'&&result?.ok?step.show.concat([['Fourth meld',groups(step.choices)[result.i]]]):step.show;
    const choices=Beginner.options(step).map((g,i)=>{
      const chosen=step.multi?s.selected.includes(g[0]):result?.i===i;
      const pressed=step.multi?'aria-pressed="'+chosen+'"':'';
      return `<button data-action="beginner-pick_${i}" ${pressed} class="bg-option${chosen&&result&&!step.multi?result.ok?' correct':' wrong':''}" ${result?.ok?'disabled':''}>
        ${typeof g==='string'?g:tiles(g)}${chosen?icon(result&&!result.ok&&!step.multi?'close':'check'):''}</button>`;
    }).join('');
    const advance=done&&result?.ok?handoffs():action('next',last?'Start lesson '+(s.lesson+2):'Next step '+icon('arrow'),'primary');
    render(`<div class="section-title">${action('home','← Beginner guide')}<span>Lesson ${s.lesson+1} · Step ${n} of ${l.steps.length}</span></div>
      <section class="panel block chapter"><progress max="${l.steps.length}" value="${s.step+Number(!!result?.ok)}" aria-label="Lesson progress"></progress>
      <h1 tabindex="-1">${step.title}</h1><p>${step.text}</p>
      ${s.lesson===0&&s.step===0?'<p class="bg-label-tip">For reading help, turn on <strong>Tile labels</strong> at the top (<strong>#</strong> on phones).</p>':''}
      ${step.stage?walkthrough(step,result?.ok):step.scene?miniature(step.scene,result?.ok):step.examples?compareHands(step,result?.ok):
        '<div class="bg-table">'+(step.declaration&&result?.ok?show.slice(0,1):show).map(example).join('')+'</div>'}
      ${step.declaration&&result?.ok?declaration():''}
      <h2 id="bg-question">${step.ask}</h2>
      <div class="bg-options" data-no-hints role="group" aria-labelledby="bg-question">${choices}</div>
      ${step.multi&&!result?.ok?'<div class="bg-check" data-no-hints>'+action('check','Check waits','primary')+'</div>':''}
      ${s.hint&&!result?.ok?'<p id="bg-hint" tabindex="-1"><b>Hint</b> · '+step.hint+'</p>':''}
      ${result?`<div class="study-feedback${result.ok?'':' bg-error'}" role="status" tabindex="-1"><b>${result.ok?'Correct':'Try another choice'}</b><p>${result.text}</p></div>`:''}
      <div class="bg-controls" data-no-hints>${s.step?action('back','Previous'):action('home','All lessons')}
        ${result?.ok?advance:'<button class="text-btn" data-action="beginner-hint" aria-expanded="'+s.hint+'">'+(s.hint?'Hide hint':'Show hint')+'</button>'}</div></section>`,focus);
  }
  function handle(arg){
    if(arg==='continue'&&last&&guide.open(last.lesson,last.step)){
      alternate=last.alternate;go('home',false);return lesson();
    }
    if(arg==='reset'&&last){
      try{clearProgress();}catch{storageError=true;}
      return menu();
    }
    if(arg==='toggle'){
      s.collapsed=!s.collapsed;home();
      page.querySelector?.('.bg-toggle')?.focus({preventScroll:true});return;
    }
    if(arg==='home'){go('home',false);return menu();}
    if(arg==='lesson_0')return intro();
    if(arg==='begin'){alternate=false;guide.open(0);return lesson();}
    if(/^lesson_[0-9]+$/.test(arg)&&guide.open(Number(arg.slice(7)))){alternate=false;return lesson();}
    if(['again','real','drills'].includes(arg)){
      if(view!=='home'||!s.pick?.ok||guide.current()!==lessons.at(-1).steps.at(-1))return;
      if(arg==='again'){alternate=!alternate;guide.open(s.lesson);return lesson();}
      if(arg==='drills'){
        go('home');
        $('drills').scrollIntoView?.({block:'start'});
        return $('drill-heading').focus({preventScroll:true});
      }
      if(saved.match)return Play.handle('resume');
      go('play');
      return Play.handle('firstHand');
    }
    if(arg==='back'&&guide.open(s.lesson,s.step-1))return lesson();
    if(arg==='next'&&guide.next())return lesson();
    if(arg==='hint'){s.hint=!s.hint;return lesson(s.hint?'#bg-hint':'[data-action="beginner-hint"]');}
    if(arg==='check'){guide.checkWaits();return lesson('.study-feedback');}
    if(/^pick_\d+$/.test(arg)){
      guide.choose(Number(arg.slice(5)));
      lesson(s.pick?'.study-feedback':'[data-action="beginner-'+arg+'"]');
    }
  }
  return {handle,banner,link,clearProgress};
})();
