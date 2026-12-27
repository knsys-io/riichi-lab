const Advanced=(()=>{
  const labels={speed:'Tile efficiency',defense:'Defense',value:'Hand value',call:'Calling',reach:'Riichi judgment',final:'Situational awareness',score:'Scoring'};
  const tips={
    speed:'Compare shanten first, then count unseen improving copies. Check the shape after your next draw.',
    defense:'Find tiles each riichi opponent has discarded. Compare the cost of folding with the speed and value of your hand.',
    value:'Check bonus tiles and possible yaku before breaking a block. Dora alone cannot supply a yaku.',
    call:'Name a yaku and a legal follow-up discard before opening. Check whether the call actually improves your hand.',
    reach:'Compare legal ron copies and value with and without riichi. Consider the cost of locking your hand.',
    final:'Check the gap to the next place. Decide whether you need a bigger win or can afford to defend a lead.',
    score:'Identify the dealer and win method before converting han and fu into payments.'
  };
  const action=(a,t,c='text-btn')=>btn('advanced-'+a,t,c);
  const pct=(a,b)=>b?Math.round(100*a/b)+'%':'—';
  const skills=Object.keys(labels);
  function profile(){
    const data=Object.fromEntries(skills.map(k=>[k,{k,right:0,total:0,flags:0}]));
    function add(k,a=0,b=0){data[k].right+=a;data[k].total+=b;}
    for(const m of (saved.results||[]).slice(-20)){
      for(const [k,field] of [['speed','efficient'],['defense','pressure'],['reach','reach'],['call','calls']]){
        if(m[field])add(k,...m[field]);
      }
      for(const flag of m.errors){
        const k=({'Risky push':'defense','Review call':'call','Riichi choice':'reach','Hand value':'value',Dora:'value','Dead wait':'value',Furiten:'reach'})[flag]||'speed';
        data[k].flags++;
      }
    }
    for(const k of ['score','fu']){
      const s=statsFor(k);add('score',s.right,s.total);
    }
    for(const k of skills){
      const log=saved.advanced?.[k]||[];
      add(k,log.filter(Boolean).length,log.length);
      const d=data[k];
      d.streak=log.length-1-log.lastIndexOf(false);
      d.priority=(d.total-d.right+1)/(d.total+3)+Math.min(.45,d.flags*.09)-Math.min(3,d.streak)*.13;
    }
    return Object.values(data).sort((a,b)=>b.priority-a.priority);
  }
  const target=()=>profile().find(d=>d.k!=='score');
  function dashboard(){
    const data=profile(),top=data[0];
    return `<div class="section-title"><h2>Personal coach</h2></div>
      <section class="panel block"><h2>Practice next · ${labels[top.k]}</h2><p>${tips[top.k]}</p>
      ${data.map(d=>`<div class="result-row"><div>${labels[d.k]} · ${pct(d.right,d.total)} <small>(${d.right}/${d.total})${d.flags?' · '+d.flags+' recent flags':''}</small></div>${action(d.k,'Practice')}</div>
      <progress aria-label="${labels[d.k]}" max="${d.total||1}" value="${d.right}"></progress>`).join('')}
      <details><summary>How your coach adapts</summary><p>Ratings combine up to 20 recent Advanced WWYD or simulator answers per skill with available efficiency, defense, calling and riichi decisions from your last 20 hands. Simulator credit requires matching the plan and selecting a suitable discard. Scoring uses all fu and payment drills. A dash means no samples yet. Repeated match flags and missed answers raise a skill’s priority. Three correct table choices in a row shift practice toward other skills.</p><p>These percentages measure agreement with the trainer’s estimates. Several choices can be reasonable.</p></details></section>`;
  }
  // Simulate legal turns. Round and opening scores are practice scenarios.
  function simulate(k,rand=Math.random,wantCall){
    const g=Match.create(8,rand,saved.aka!==false,1);
    g.round=k==='final'||k==='pressure'&&rand()<.35?7:Math.floor(rand()*7);
    if(g.round){
      for(let i=1;i<4;i++){
        const diff=(Math.floor(rand()*41)-20)*300;
        g.scores[i]+=diff;g.scores[0]-=diff;
      }
    }
    delete g.preferences;
    Match.deal(g,rand);
    const min=2+Math.floor(rand()*5);
    for(let step=0;step<200&&g.phase!=='result';step++){
      const p=g.players[0];
      if(p.riichi)return null;
      if(g.phase==='react'){
        if(k==='call'&&g.last.from!==0&&p.river.length>=2&&!g.pending){
          const calls=Match.reactions(g,0);
          if(calls.length&&!calls.some(a=>a.type==='Ron')){
            const choices=calls.map(a=>({...a,...Match.callAdvice(g,0,a)}));
            if(wantCall===undefined||choices.some(a=>a.yes)===wantCall)return {g,k,choices};
          }
        }
        Match.resolve(g,null,true);
        continue;
      }
      if(g.turn===0&&k!=='call'&&p.river.length>=(k==='reach'?1:min)&&!g.called&&g.wall.length>=4&&!Match.win(g,0,true)?.valid){
        const pressure=g.players.some(o=>o.riichi);
        const hasBonus=p.hand.some(t=>M.red(t)||Match.indicators(g).some(i=>M.dora(i)===M.base(t)));
        const qualifies={
          defense:pressure,pressure,
          reach:!p.melds.length&&M.distance(M.counts(p.hand))===0,
          value:hasBonus&&!pressure,
          final:p.river.length>=7,
          speed:!pressure
        };
        if(qualifies[k]){
          const rows=Match.analyze(g,0);
          const dangers=rows.map(r=>r.danger);
          const viable=rows.filter(r=>r.shanten===rows[0].shanten);
          const meaningful=k==='reach'?rows[0].declare:
            ['defense','pressure'].includes(k)?Math.max(...dangers)-Math.min(...dangers)>30:
            k==='value'?viable.some(r=>r.bonus!==rows[0].bonus):true;
          if(rows.length>1&&meaningful)return {g,k,rows};
        }
      }
      Match.bot(g,rand);
    }
    return null;
  }
  let task,token=0;
  function open(k){
    if(k==='score'){
      const fu=statsFor('fu'),pay=statsFor('score');
      return start((fu.right+1)/(fu.total+2)<(pay.right+1)/(pay.total+2)?'fu':'score');
    }
    if(k==='auto')k=target().k;
    if(!skills.includes(k))return;
    go('home',false);
    const id=++token;
    task=null;
    page.innerHTML='<section class="panel block" id="dealing"><h2>Dealing a practice table…</h2>'+action('mix','Choose another skill')+'</section>';
    const wantCall=Math.random()<.5;
    let tries=0;
    function deal(){
      if(id!==token||view!=='home'||!page.innerHTML.includes('id="dealing"'))return;
      task=simulate(k,Math.random,tries<12?wantCall:undefined);
      if(task){paint();return;}
      if(++tries<30)return setTimeout(deal,0);
      page.innerHTML='<section class="panel block"><h2>No matching position in this batch</h2>'+action(k,'Deal again','primary')+action('mix','Choose skill')+'</section>';
    }
    setTimeout(deal,0);
  }
  function grade(q,pick,declare=false){
    if(q.choices){
      const good=q.choices.filter(a=>a.yes),a=q.choices[pick];
      return {ok:a?a.yes:!good.length,best:good[0],a};
    }
    const a=q.rows.find(r=>r.tile===pick),best=q.rows[0];
    const close=best.plan.rating-a.plan.rating<1.5&&best.plan.dead===a.plan.dead&&a.furiten===best.furiten;
    const lock=!!(a.declare&&a.plan.wait?.lock);
    return {ok:close&&declare===lock,a,best,declare,lock,close};
  }
  function answer(pick,declare){
    if(!task||task.result)return;
    task.result=grade(task,pick,declare);
    const log=((saved.advanced??={})[task.k]??=[]);
    task.promotion=Ranks.record(task.k,task.result.ok,true);
    log.push(task.result.ok);
    if(log.length>20)log.shift();
    persist();paint();
    document.getElementById('verdict')?.scrollIntoView?.({block:'nearest'});
  }
  const callName=a=>a?a.type+' '+format(a.tiles):'Pass';
  function feedback(q){
    const {a,best,ok,declare,lock,close}=q.result;
    const d=profile().find(x=>x.k===q.k);
    let html='<h2 id="verdict" role="status">'+(ok?'Good choice':'Review this move')+'</h2>';
    if(q.choices){
      html+='<p>Your move · '+callName(a)+'<br>Coach · '+callName(best)+'</p>';
      for(const option of q.choices)html+='<h3>'+callName(option)+'</h3><p>'+option.text+'</p>';
    }else{
      const move=(r,reach)=>(reach?'Riichi · ':'')+M.code(r.tile);
      const row=(label,x,y)=>'<tr><th>'+label+'</th><td>'+x+'</td><td>'+y+'</td></tr>';
      html+='<table class="advanced-compare"><thead><tr><th>Decision</th><th>You</th><th>Coach</th></tr></thead><tbody>'+
        row('Discard',move(a,declare),move(best,best.declare&&best.plan.wait?.lock))+
        row('Shanten',a.shanten,best.shanten)+row('Improving copies',a.ukeire,best.ukeire)+
        row('Danger',M.label(a.danger),M.label(best.danger))+row('Dora kept',a.plan.kept,best.plan.kept)+'</tbody></table>';
      html+=action('blocks','Explore hand shapes '+icon('arrow'))+action('outlook','Compare future draws');
      const other=a===best?q.rows[1]:a;
      if(close&&declare!==lock)html+='<p>Your discard works. Reconsider whether to declare riichi.</p>';
      else html+='<p>'+(close&&a!==best?'Both discards rate closely. ':'')+(Decision.compare(best,other)||'The balanced estimate weighs shape, hand value and danger together.')+'</p>';
      if(a!==best&&a.declare&&a.plan.wait)html+='<p>On '+M.code(a.tile)+' · '+a.plan.wait.action+' · '+a.plan.wait.reason+'</p>';
      if(best.plan.wait)html+=forecast(best);
      else if(best.plan.future)html+='<details><summary>Why this shape?</summary>'+forecast(best)+'</details>';
      if(q.k==='final')html+='<p>'+(best.plan.protect?'You lead in South 4. The coach gives extra weight to avoiding a deal-in.':best.plan.chase?'You trail in South 4. The coach rewards winning payments that can improve your placement.':'You are tied for first in South 4. Check seat order before playing for a draw.')+'</p>';
      const after=best.draws.map(x=>x.tile);
      html+='<h3>After discarding '+M.code(best.tile)+'</h3><div class="mini-tiles">'+tiles(after)+'</div><p>'+(best.draws.map(x=>M.code(x.tile)+' × '+x.left).join(' · ')||'No improving copies remain.')+'</p>';
      q.g.players.forEach((p,i)=>{
        if(p.riichi)html+='<h3>Against '+Match.roster(q.g)[i]+'</h3><p>'+[...new Set([a,best])].map(r=>M.code(r.tile)+' · '+r.risks[i-1].reason).join('<br>')+'</p>';
      });
      html+='<details><summary>Compare every discard</summary>'+q.rows.map(r=>'<p>'+M.code(r.tile)+' · '+r.shanten+' shanten · '+r.ukeire+' copies · '+M.label(r.danger)+' danger</p>').join('')+'</details>';
    }
    const next=d.streak>=3?'auto':q.k;
    return html+Ranks.status(q.k,q.promotion)+'<h3>'+labels[q.k]+' · '+d.streak+' in a row</h3><p>'+tips[q.k]+'</p><div class="film-tools">'+action(next,next==='auto'?'Next focus':'Similar situation','primary')+(next==='auto'?action(q.k,'Continue this skill'):action('auto','Coach picks'))+'</div>';
  }
  function paint(){
    const {g,k,rows,choices,pick,result}=task,p=g.players[0],r=rows?.find(x=>x.tile===pick);
    const prompt=choices?Match.roster(g)[g.last.from]+' discarded '+M.code(g.last.tile):
      result?'Your discard · '+M.name(pick):'Choose a discard'+(pick!=null?' · '+M.name(pick):'');
    const moves=choices?choices.map((a,i)=>action('call'+i,callName(a),'gold')).join('')+action('pass','Pass','ghost'):
      r?action('discard','Discard '+M.code(pick),'gold')+(r.declare?action('declare','Riichi + '+M.code(pick),'ghost'):''):'Select a tile to compare your decision';
    const gap=g.scores.slice(1).map(n=>n-g.scores[0]).filter(x=>x>0);
    const place=Match.order(g).indexOf(0)+1;
    page.innerHTML=`<div class="title game-title"><h1>Advanced WWYD <small>· ${Match.title(g)} · Turn ${p.river.length+1}</small></h1>
      <div>${action('mix','Choose skill')}${action(k,result?'Another hand':'Skip')}${btn('go-home','Training','text-btn')}</div></div>
      <div class="match-layout"><section class="mat">
      ${Felt.board(g,prompt)}
      <div class="my-rack">${p.hand.map((t,i)=>'<button class="'+(!choices&&i===p.hand.length-1?'draw-gap ':'')+(result?.best?.tile===t?'coach-cut ':pick===t?'lift ':'')+'" aria-label="'+M.name(t)+'" data-action="advanced-tile'+t+'" '+(result||!rows?.some(x=>x.tile===t)?'disabled':'')+'>'+tile(t)+'</button>').join('')}</div>
      ${result&&rows?Defense.map(rows,Match.roster(g).slice(1),g.players.slice(1)):''}
      <div class="match-moves">${result?(choices?'':'Coach choice highlighted in green'):moves}</div></section>
      <aside class="panel match-coach film-panel">${result?feedback(task):'<h2>'+(choices?'Call or pass?':'What would you discard?')+'</h2><p>Place '+place+' · '+(gap.length?number(Math.min(...gap))+' points to the next score':'Top score')+'</p><p>Choose independently. The coach will compare your decision after you commit.</p>'}
      <small>Generated position · Balanced coach estimates use public tiles and your hand.</small></aside></div>`;
  }
  function handle(a){
    if(a==='mix'){go('home',false);page.innerHTML=dashboard()+btn('go-home','Back to training','text-btn');return;}
    if(a==='auto'||skills.includes(a))return open(a);
    if(a==='outlook'&&task?.result&&task.rows)return compareDraws(Match.publicState(task.g,0),task.rows,task.result.a);
    if(a==='blocks'&&task?.result&&task.rows){
      const {a:played,best}=task.result;
      return Shapes.open(Match.publicState(task.g,0),task.rows,played,played===best?null:best);
    }
    if(!task||task.result)return;
    if(a.startsWith('tile')){task.pick=Number(a.slice(4));return paint();}
    if(a==='pass'||a.startsWith('call'))return answer(a==='pass'?-1:Number(a.slice(4)));
    if(a==='discard'||a==='declare')return answer(task.pick,a==='declare');
  }
  return {handle,profile,target,dashboard,simulate,grade,labels,tips};
})();
