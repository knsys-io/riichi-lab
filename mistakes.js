const Mistakes=(()=>{
  const act=(a,t,c='text-btn')=>btn('mistake-'+a,t,c);
  const name=k=>Report.concepts[k][0];
  const stats=k=>(saved.conceptPractice??={})[k]??={attempts:0,right:0,mastered:0,variants:0,solved:0};
  function schedule(q,ok){
    if(!saved.redo?.includes(q)||q.due>day())return 'Extra practice · schedule unchanged.';
    const d=stats(Report.concept(q.n));
    d.attempts++;d.right+=Number(ok);
    q.stage=ok?q.stage+1:0;
    if(q.stage>=5){
      d.mastered++;saved.masteredMoves=(saved.masteredMoves||0)+1;
      saved.redo=saved.redo.filter(x=>x!==q);persist();
      return 'Mastered after the 30-day review.';
    }
    q.due=Practice.nextDay(day(),[0,1,3,7,30][q.stage]);
    persist();return ok?'Next review · '+q.due:'This move stays due. The interval resets.';
  }
  let active,filter='all',offset=0;
  function dashboard(){
    const all=saved.redo||[],due=all.filter(q=>q.due<=day());
    const keys=Object.keys(Report.concepts).filter(k=>saved.conceptPractice?.[k]||all.some(q=>Report.concept(q.n)===k));
    const items=all.map((q,i)=>({q,i})).filter(({q})=>filter==='all'||Report.concept(q.n)===filter).sort((a,b)=>a.q.due.localeCompare(b.q.due));
    if(offset>=items.length)offset=0;
    return '<section class="panel block mistake-head"><div class="eyebrow">Mistake laboratory</div><h2>'+due.length+' due · '+(saved.masteredMoves||0)+' mastered</h2><p>Retry the recorded decision now, then after gaps of 1, 3, 7 and 30 days. A miss restarts the schedule. One-tile variations have their own scores.</p>'+
      (all.length?btn('mixed-start','Train my mistakes','primary'):'')+(due.length?btn('film-daily','Review due moves','primary'):btn('go-play','Play a hand','primary'))+'</section>'+
      '<div class="film-tools">'+act('filter_all','All topics',filter==='all'?'primary':'text-btn')+keys.map(k=>act('filter_'+k,name(k),k===filter?'primary':'text-btn')).join('')+'</div>'+
      '<div class="drill-grid">'+keys.filter(k=>filter==='all'||filter===k).map(k=>{
        const d=saved.conceptPractice?.[k];
        return '<section class="panel block"><h3>'+name(k)+'</h3><p>'+Report.concepts[k][1]+'</p><b>'+(d?.mastered||0)+' mastered · '+all.filter(q=>Report.concept(q.n)===k).length+' active</b><p>Scheduled '+(d?.right||0)+' / '+(d?.attempts||0)+' · Variations '+(d?.solved||0)+' / '+(d?.variants||0)+'</p>'+btn(Report.concepts[k][2],'Train this skill','text-btn')+'</section>';
      }).join('')+'</div><div class="section-title"><h2>Saved decisions</h2><span>'+items.length+' positions</span></div>'+
      (items.slice(offset,offset+8).map(({q,i})=>'<section class="panel block blind-note"><div><b>'+q.snapshot.title+' · '+name(Report.concept(q.n))+'</b><p>'+(q.due<=day()?'Due now':'Next · '+q.due)+' · '+q.stage+' / 5 successes</p>'+strip(q.n.hand)+'</div><div class="film-tools">'+btn('film-assignment_'+q.id,'Retry','text-btn')+act('vary_'+i,'Change one tile','primary')+'</div></section>').join('')||'<p>Flagged match decisions will appear here. Try a single round to get started.</p>')+
      '<div class="film-tools">'+(offset?act('prev','Previous'):'')+(offset+8<items.length?act('next','More decisions'):'')+'</div>'+Blind.stats();
  }
  function analyze(g){
    if(g.phase==='react'){
      const calls=Match.reactions(g,0);
      const choices=calls.map(a=>({label:a.type+(a.tiles?' '+format(a.tiles):''),...Match.callAdvice(g,0,a)}));
      const ron=choices.find(x=>x.label==='Ron');
      if(ron)choices.forEach(x=>x.yes=x===ron);
      choices.push({label:'Pass',yes:!choices.some(x=>x.yes),text:choices.find(x=>x.yes)?.text||choices[0]?.text||'No legal call remains.'});
      return {choices,best:choices.find(x=>x.yes)};
    }
    const rows=Match.analyze(g,0);
    const choices=[];
    if(Match.win(g,0,true)?.valid)choices.push({label:'Tsumo',yes:true,text:'A legal self-draw wins immediately.'});
    for(const r of rows){
      const close=rows[0].plan.rating-r.plan.rating<1.5&&r.plan.dead===rows[0].plan.dead&&r.furiten===rows[0].furiten;
      for(const reach of r.declare?[false,true]:[]){
        choices.push({label:(reach?'Riichi ':'Discard ')+M.code(r.tile),r,yes:close&&!!r.plan.wait.lock===reach,text:r.plan.wait.reason});
      }
      if(!r.declare)choices.push({label:'Discard '+M.code(r.tile),r,yes:close});
    }
    if(choices[0]?.label==='Tsumo')choices.slice(1).forEach(x=>x.yes=false);
    return {rows,choices,best:choices.find(x=>x.yes)};
  }
  function variant(g,random=Math.random,firstValid=false){
    const base=analyze(g),p=g.players[0];
    if(!base.best)return;
    const bag=M.remaining(Match.publicState(g,0));
    const changes=[];
    for(let i=0;i<p.hand.length;i++){
      if(p.riichi&&(g.phase==='react'||i!==p.hand.length-1))continue;
      for(const x of M.physical)if(bag[x]&&M.base(x)!==M.base(p.hand[i]))changes.push([i,x]);
    }
    let trial;
    for(let n=0;n<8&&changes.length;n++){
      const [i,x]=changes.splice(Math.floor(random()*changes.length),1)[0];
      const board=structuredClone(g),old=p.hand[i];
      board.players[0].hand[i]=x;
      const next=analyze(board);
      if(!next.best||next.choices.length<2)continue;
      trial={board,old,x,base,next};
      if(firstValid||next.best.label!==base.best.label&&next.choices.some(c=>c.label===base.best.label))break;
    }
    return trial;
  }
  function compare(a){
    if(!a.rows?.length)return '<p>'+a.best.text+'</p>';
    const show=(label,r)=>'<div class="result-row"><b>'+label+' · '+M.code(r.tile)+'</b><span>'+r.shanten+' shanten · '+r.ukeire+' copies · '+M.label(r.danger)+' risk</span></div>';
    return show('Speed',M.rank(a.rows,'Efficiency',false)[0])+show('Defense',M.rank(a.rows,'Defense',true)[0])+'<p>'+Decision.confidence(a.rows)+'</p>';
  }
  function explainChange(base,next){
    const a=base.best,b=next.best;
    if(!a.r||!b.r)return '<p>'+b.text+'</p>';
    const old=next.choices.find(c=>c.label===a.label);
    const row=next.rows.find(x=>x.tile===a.r.tile);
    if(!row)return '<p>The previous discard is no longer available. Compare the remaining shapes below.</p>';
    const detail=Decision.compare(b.r,row);
    const delta=Decision.backfire(row,b.r);
    const lost=delta?.lost.map(d=>M.code(d.tile)+' × '+d.left).join(', ');
    const risk=row.danger-b.r.danger;
    return '<p>Keeping the original discard here would leave '+row.shanten+' shanten and '+row.ukeire+' improving copies. '+(old?'':'The original declaration is unavailable. ')+(detail||b.r.plan.wait?.reason||'')+'</p>'+
      (lost?'<p>Draws lost with the original cut · '+lost+'</p>':'')+
      (Math.abs(risk)>=5?'<p>Estimated danger · '+M.code(row.tile)+' '+Math.round(row.danger)+' / 100 · '+M.code(b.r.tile)+' '+Math.round(b.r.danger)+' / 100. These are relative ratings.</p>':'');
  }
  function paint(){
    const {q,board,base,next,old,x,answer,index}=active;
    const {step}=active,after=answer!=null,mine=next.choices[answer];
    const result=after?'<h2>'+(mine?(mine.yes?'Good choice':'Review'):'Revealed')+' · '+next.best.label+'</h2><p>'+(mine?'Your move · '+mine.label:'No practice credit.')+'</p><p>'+((next.best.r&&mine?.r&&Decision.compare(next.best.r,mine.r))||next.best.text||'This is the balanced choice.')+'</p>'+
      '<h3>What changed?</h3>'+strip(q.n.hand)+'<p>Original · '+base.best.label+'. '+q.n.reason+'</p>'+compare(base)+
      '<p>With '+M.code(x)+' instead of '+M.code(old)+' the recommendation '+(base.best.label===next.best.label?'stays the same.':'changes to '+next.best.label+'.')+'</p>'+explainChange(base,next)+compare(next)+
      (next.best.r?forecast(next.best.r):'')+(step?step.advance():act('vary_'+index,'Another variation','primary')):'<h2>What would you do?</h2><p>The other public tiles and scores are unchanged. This is a new practice position.</p>';
    page.innerHTML='<div class="title"><h1>'+(step?step.label:'Change one tile')+'</h1>'+act('home','Mistake laboratory')+'</div><div class="match-layout"><section class="mat">'+Felt.board(board,'Swap · '+M.code(old)+' → '+M.code(x))+'<div class="my-rack">'+board.players[0].hand.map(t=>'<button disabled>'+tile(t)+'</button>').join('')+'</div>'+
      (!after?'<div class="match-moves">'+next.choices.map((c,i)=>act('answer_'+i,c.label,'ghost')).join('')+'</div>':'')+'</section><aside class="panel match-coach">'+result+(step&&!after?act('reveal','Reveal without credit'):'')+'</aside></div>';
  }
  function handle(a){
    const [id,arg]=a.split('_');
    if(id==='vary'){
      const q=saved.redo?.[+arg];if(!q)return;
      const v=variant(Replay.restore(q.snapshot,0));
      if(!v)return show('No alternate decision','<p>There is no suitable one-tile choice here. Try the original position.</p>'+btn('film-assignment_'+q.id,'Retry position','primary'));
      active={...v,q,index:+arg};paint();window.scrollTo(0,0);return;
    }
    if(active?.step&&['answer','reveal'].includes(id)){
      if(!active.step.valid()||active.answer!=null)return;
      if(id==='reveal'){
        active.answer=-1;active.step.finish(null);return paint();
      }
      const choice=active.next.choices[+arg];
      if(!choice)return;
      active.step.finish(choice.yes);
    }
    if(id==='answer'&&active&&active.answer==null){
      const d=stats(Report.concept(active.q.n));
      active.answer=+arg;d.variants++;d.solved+=Number(active.next.choices[+arg].yes);
      Profiles.track();persist();return paint();
    }
    if(id==='filter'||id==='home'){filter=arg||'all';offset=0;}
    if(id==='next')offset+=8;
    if(id==='prev')offset=Math.max(0,offset-8);
    progressTab='mistakes';go('stats');
  }
  function train(q,trial,step){active={...trial,q,step};paint();}
  return {dashboard,handle,schedule,variant,train};
})();
