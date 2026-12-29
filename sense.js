const Sense=(()=>{
  const action=(a,t,c='text-btn')=>btn('sense-'+a,t,c);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const shuffle=a=>{for(let i=a.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const modes={name:'Name the shape',wait:'Find every wait',keep:'Preserve the best shape',weak:'Review weak shapes',sprint:'60-second sprint'};
  const ids=()=>ShapeGuide.cards.map((_,i)=>i);
  let q,run,clock;
  function home(){
    stopClock();go('home',false);
    page.innerHTML='<div class="title"><h1>Shape trainer</h1>'+btn('go-home','Training','text-btn')+'</div><div class="drill-grid">'+Object.entries(modes).map(([k,name],i)=>
      '<section class="panel block"><div class="eyebrow">Exercise 0'+(i+1)+'</div><h2>'+name+'</h2><p>'+[
      'Identify a highlighted block inside a hand. See which tiles belong to more than one shape.',
      'Select every rank that completes a full hand. Include alternative decompositions.',
      'Choose a discard for minimum shanten, then maximum immediate acceptance.',
      'Revisit patterns you missed in quizzes or broke in a flagged play decision.',
      'Identify as many shapes as you can. The timer runs while looking up terms. Best · '+(saved.sprintBest||0)
      ][i]+'</p>'+action(k,'Begin '+icon('arrow'),'primary')+'</section>').join('')+'</div>';
  }
  // Match relative gaps in either direction. Keep physical positions for the overlay.
  function patterns(hand){
    const found=[];
    ShapeGuide.cards.slice(0,10).forEach(([name,,digits],id)=>{
      const ranks=Array.from(digits,Number),span=ranks.at(-1)-ranks[0];
      for(const dir of [1,-1])for(let suit=0;suit<3;suit++)for(let low=0;low+span<9;low++){
        const pos=[],wanted=ranks.map(n=>suit*9+low+(dir===1?n-ranks[0]:ranks.at(-1)-n));
        // A two-sided component must not become an edge after translation.
        if([2,3,9].includes(id)&&(low===0||low+span===8))continue;
        if(id===5&&(dir===1?low!==0:low+span!==8))continue;
        if(id===8&&(low===0||low+span===8))continue;
        if(id===1&&(low===0||low+span===8))continue;
        for(const t of wanted){
          const j=hand.findIndex((x,i)=>M.base(x)===t&&!pos.includes(i));
          if(j===-1)break;
          pos.push(j);
        }
        if(pos.length===ranks.length&&!found.some(x=>x.id===id&&x.low===low+suit*9))
          found.push({id,low:low+suit*9,pos,name,tiles:wanted.sort(M.compare)});
      }
    });
    return found;
  }
  function weak(){
    const mistakes=Object.entries(saved.shapeLog||{}).filter(([,a])=>a.slice(-4).includes(false)).map(([id])=>Number(id));
    for(const x of (saved.redo||[]).slice(-30)){
      const n=x.n;
      if(!n?.hand||!n.other||!['Discard','Riichi'].includes(n.move))continue;
      const rest=t=>{const h=n.hand.slice();h.splice(h.indexOf(t),1);return patterns(h);};
      const a=rest(n.tile);
      for(const b of rest(n.other.tile))if(!a.some(p=>p.low===b.low&&p.id===b.id))mistakes.push(b.id);
    }
    return mistakes;
  }
  function make(mode){
    const [a,b,c]=shuffle(['m','p','s']);
    if(mode==='wait'){
      const base=pick(['1234567','2345678','3345','3456','2233445','23456','3334567','1122334','34567','4567899']);
      const fill=base.length===4?'234'+b+'456789'+c:base.length===5?'23455'+b+'678'+c:'234'+b+'678'+c;
      const hand=M.parse(base+a+fill).sort(M.compare),answer=Match.waits({hand,melds:[]});
      return {hand,answer,choices:M.types.filter(x=>x<27&&hand.some(t=>Math.floor(t/9)===Math.floor(x/9))),text:'Which tiles complete the shape? Ignore yaku and furiten.'};
    }
    if(mode==='keep'){
      const hand=M.parse(pick(['357','334','335','112'])+a+pick(['23445','45567','33456'])+b+pick(['123579','234668','246789'])+c).sort(M.compare);
      const s={hand,own:[],extra:[],melds:[],indicators:[],opponents:[1,2,3].map(()=>({river:[]}))};
      const rows=M.rank(Decision.evaluate(s),'Efficiency',false),best=rows[0];
      return {hand,rows,answer:rows.filter(r=>r.shanten===best.shanten&&r.ukeire===best.ukeire).map(r=>r.tile),text:'Discard one tile. Minimize shanten, then maximize improving copies. Ties count.'};
    }
    const pool=mode==='weak'?weak():[];
    const id=pick(pool.length?pool:ids()),[name,,digits,,why]=ShapeGuide.cards[id];
    const ranks=Array.from(digits,Number);
    const span=ranks.at(-1)-ranks[0],inside=[1,2,3,8,9].includes(id);
    const low=[5,11].includes(id)?1:(inside?2:1)+Math.floor(Math.random()*(9-span-(inside?2:0)));
    const mirror=Math.random()<.5;
    const block=ranks.map(n=>low+n-ranks[0]).map(n=>M.parse(String(mirror?10-n:n)+a)[0]);
    const rest=shuffle(M.parse('2345678'+b+'1234567'+c)).slice(0,13-block.length);
    const hand=block.concat(rest).sort(M.compare);
    return {hand,id,block,answer:[id],choices:shuffle([id,...shuffle(ids().filter(j=>j!==id)).slice(0,3)]),text:'Name the highlighted shape.',why,name};
  }
  function finish(){
    if(!run)return;
    const {right,total}=run;run=null;
    saved.sprintBest=Math.max(saved.sprintBest||0,right);persist();
    if($('sense-time'))page.innerHTML='<section class="panel block"><h1>Time · '+right+' / '+total+' correct</h1><p>Personal best · '+saved.sprintBest+'</p>'+action('sprint','Try again','primary')+action('home','All exercises')+'</section>';
  }
  function tick(){
    if(!run||view!=='home'||!$('sense-time')){run=null;return;}
    const left=Math.ceil((run.end-Date.now())/1000);
    if(left<=0)return finish();
    $('sense-time').textContent=left+'s · '+run.right+' correct';
    clock=setTimeout(tick,250);
  }
  function paint(){
    const {mode,hand,answer,picks,done,block,rows}=q;
    const sprint=mode==='sprint',multi=mode==='wait';
    const overlaps=patterns(hand),shown=q.shown!=null?overlaps[q.shown]:null;
    const rack=hand.map((t,i)=>{
      const hot=shown?shown.pos.includes(i):block?.includes(t);
      return '<button class="'+(hot?'marked ':'')+(picks.includes(t)&&!block?'chosen':'')+'" '+(rows&&!done?'data-action="sense-pick'+t+'"':'disabled')+'>'+tile(t)+'</button>';
    }).join('');
    const options=(q.choices||[]).map(x=>'<button data-action="sense-pick'+x+'" aria-pressed="'+picks.includes(x)+'" '+(done?'disabled':'')+'>'+(multi?tile(x):ShapeGuide.cards[x][0])+'</button>').join('');
    let feedback='';
    if(done){
      const correct=block?q.name:answer.map(M.code).join(' / ');
      const mine=rows?.find(r=>r.tile===picks[0]);
      const why=block?q.why:multi?'Every listed tile completes four groups and a pair, or a special hand.':M.code(rows[0].tile)+' leaves '+rows[0].shanten+' shanten and '+rows[0].ukeire+' improving copies. Your cut leaves '+mine.shanten+' shanten and '+mine.ukeire+' copies. Improving tiles after the first listed cut · '+rows[0].draws.map(d=>M.code(d.tile)).join(', ');
      feedback='<div class="sense-feedback" role="status"><h2>'+(q.ok?'Correct':'Review')+' · '+correct+'</h2><p>'+why+'</p>'+action('next','Next hand','primary')+
        (overlaps.length?'<h3>Explore overlapping blocks</h3><p>Choose a block to highlight its tiles above. Shared tiles can only be used once.</p><div class="film-tools">'+overlaps.map((x,i)=>action('show'+i,x.name+' · '+x.tiles.map(M.code).join(' '),i===q.shown?'primary':'text-btn')).join('')+'</div>':'')+'</div>';
    }
    page.innerHTML='<div class="title"><h1>'+modes[mode]+'</h1>'+(sprint?'<b id="sense-time"></b>':'')+action('home','All exercises')+'</div><section class="panel block session" data-no-hints><h2>'+q.text+'</h2><div class="sense-rack">'+rack+'</div><div class="sense-options '+(multi?'multi-waits':'')+'">'+options+'</div>'+(multi&&!done?action('check','Check waits','primary'):'')+feedback+'</section>';
  }
  function next(mode){q={...make(mode),mode,picks:[]};paint();}
  function handle(a){
    if(a==='home')return home();
    if(Object.hasOwn(modes,a)){
      stopClock();go('home',false);next(a);
      if(a==='sprint'){run={right:0,total:0,end:Date.now()+60000};tick();}
      return;
    }
    if(!q)return;
    if(run&&Date.now()>=run.end)return finish();
    if(a==='next')return next(q.mode);
    if(a.startsWith('show')){q.shown=Number(a.slice(4));return paint();}
    if(q.done)return;
    if(a.startsWith('pick')){
      const v=Number(a.slice(4));
      q.picks=q.picks.includes(v)?q.picks.filter(x=>x!==v):q.picks.concat(v);
      if(q.mode==='wait')return paint();
    }
    if(!q.picks.length)return;
    q.done=true;
    q.ok=q.mode==='wait'?q.picks.length===q.answer.length&&q.picks.every(t=>q.answer.includes(t)):q.answer.includes(q.picks[0]);
    if(q.id!=null){
      const log=saved.shapeLog??={};
      log[q.id]=[...log[q.id]||[],q.ok].slice(-20);
    }
    Ranks.record('speed',q.ok);persist();
    if(run){run.total++;if(q.ok)run.right++;return next('sprint');}
    paint();
  }
  function stopClock(){clearTimeout(clock);run=null;}
  return {handle,patterns,make,weak,stopClock};
})();
