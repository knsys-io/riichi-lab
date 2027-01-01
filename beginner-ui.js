const BeginnerUI=(()=>{
  const {lessons,groups}=Beginner;
  const guide=Beginner.create(),s=guide.state;
  const action=(key,text,style='text-btn')=>btn('beginner-'+key,text,style);
  const link=()=>action('home','Beginner guide '+icon('arrow'),'text-btn bg-link');
  function banner(){
    return `<section class="bg-banner panel${s.collapsed?' compact':''}">
      <button class="bg-toggle" data-action="beginner-toggle" aria-expanded="${!s.collapsed}" aria-controls="bg-intro">
        <span>New to Mahjong? Start Here</span>${icon('down')}</button>
      <div id="bg-intro" ${s.collapsed?'hidden':''}>
        <span class="bg-art" aria-hidden="true">${tiles(M.parse('1s5p7z'))}</span>
        <span>Learn the tiles and build your first hand in two short lessons.</span>
        ${action('home','Start learning '+icon('arrow'),'primary')}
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
      <p>Choose a lesson. You can try each example as often as you like. Checkmarks last until you reload.</p>
      <div class="bg-lessons">${lessons.map((l,i)=>`<article class="panel block">
        <div class="eyebrow">Lesson ${i+1} · ${l.steps.length} steps${s.completed.has(i)?' · Complete':''}</div>
        <h2>${l.title}</h2><div class="bg-sample" aria-hidden="true">${tiles(M.parse(i?'456p77z':'1m2p3s1z'))}</div>
        <p>${l.summary}</p>${action('lesson_'+i,s.completed.has(i)?'Practice again':'Start lesson '+(i+1),'primary')}</article>`).join('')}</div>
      <div class="film-tools">${btn('course-home','Explore the Learning Path','text-btn')}</div>`);
  }
  function example([name,ids,sets=[ids]]){
    return '<div class="bg-example"><strong>'+name+'</strong><div class="bg-faces">'+sets.map(g=>
      '<span class="bg-set'+(g.length>4?' wide':'')+'">'+tiles(g)+'</span>').join('')+'</div></div>';
  }
  function lesson(focus){
    const l=lessons[s.lesson],step=guide.current(),n=s.step+1,last=n===l.steps.length,done=last&&s.lesson===lessons.length-1;
    const result=s.pick;
    const show=step.kind==='finish'&&result?.ok?step.show.concat([['Fourth meld',groups(step.choices)[result.i]]]):step.show;
    const choices=groups(step.choices).map((g,i)=>{
      const chosen=result?.i===i;
      return `<button data-action="beginner-pick_${i}" class="bg-option${chosen?result.ok?' correct':' wrong':''}" ${result?.ok?'disabled':''}>
        ${tiles(g)}${chosen?icon(result.ok?'check':'close'):''}</button>`;
    }).join('');
    const advance=done?btn('course-home','Continue to Learning Path','primary'):action('next',last?'Start lesson 2':'Next step '+icon('arrow'),'primary');
    render(`<div class="section-title">${action('home','← Beginner guide')}<span>Lesson ${s.lesson+1} · Step ${n} of ${l.steps.length}</span></div>
      <section class="panel block chapter"><progress max="${l.steps.length}" value="${s.step+Number(!!result?.ok)}" aria-label="Lesson progress"></progress>
      <h1 tabindex="-1">${step.title}</h1><p>${step.text}</p>
      <div class="bg-table">${show.map(example).join('')}</div>
      <h2 id="bg-question">${step.ask}</h2>
      <div class="bg-options" data-no-hints role="group" aria-labelledby="bg-question">${choices}</div>
      ${s.hint&&!result?.ok?'<p id="bg-hint" tabindex="-1"><b>Hint</b> · '+step.hint+'</p>':''}
      ${result?`<div class="study-feedback${result.ok?'':' bg-error'}" role="status" tabindex="-1"><b>${result.ok?'Correct':'Try another choice'}</b><p>${result.text}</p></div>`:''}
      <div class="bg-controls">${s.step?action('back','Previous'):action('home','All lessons')}
        ${result?.ok?advance:action('hint',s.hint?'Hide hint':'Show hint')}</div></section>`,focus);
  }
  function handle(arg){
    if(arg==='toggle'){
      s.collapsed=!s.collapsed;home();
      page.querySelector?.('.bg-toggle')?.focus({preventScroll:true});return;
    }
    if(arg==='home'){go('home',false);return menu();}
    if(/^lesson_[01]$/.test(arg)){guide.open(Number(arg.slice(7)));return lesson();}
    if(arg==='back'&&guide.open(s.lesson,s.step-1))return lesson();
    if(arg==='next'&&guide.next())return lesson();
    if(arg==='hint'){s.hint=!s.hint;return lesson(s.hint?'#bg-hint':'[data-action="beginner-hint"]');}
    if(/^pick_\d+$/.test(arg)){guide.choose(Number(arg.slice(5)));lesson('.study-feedback');}
  }
  return {handle,banner,link};
})();
