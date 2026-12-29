const Blind=(()=>{
  const act=(id,label,c='text-btn')=>btn('blind-'+id,label,c);
  const play=(id,label,c='ghost')=>btn('play-'+id,label,c);
  const limits=[0,5,10,20];
  let turn,timeout,arranging=false,source=null;
  function setup(){
    return '<section class="panel block blind-panel"><div class="section-title"><h2>Blind training</h2><button class="option-toggle" data-action="blind-toggle" aria-pressed="'+!!saved.blind+'">'+(saved.blind?'On':'Off')+'</button></div>'+
      '<p>Overrides the coach and physical-table settings for new regular games. Arrange your tiles, declare calls and wins, then flag your own mistakes before feedback.</p>'+
      '<h3>Decision timer</h3><div class="film-tools">'+limits.map(n=>act('time'+n,n?n+' seconds':'Untimed',(saved.limit||0)===n?'primary':'text-btn')).join('')+'</div>'+
      '<small>Time starts on each draw or opposing discard. Expiry passes a call or discards the draw, otherwise the rightmost legal tile. Dialogs and leaving Play pause the timer.</small></section>';
  }
  function configure(g,settings=saved){
    g.blind=!!settings.blind;
    if(g.blind){g.unsorted=true;g.physical=true;g.limit=settings.limit||0;}
  }
  function actions(g,own,chosen){
    if(!own&&g.rob)return play('ron','Ron')+play('pass','Pass','gold');
    if(!own)return ['Chi','Pon','Kan'].map(x=>play('try'+x,x)).join('')+play('ron','Ron')+play('pass','Pass','gold');
    return play('tsumo','Tsumo')+play('tryKan','Kan')+play('reach','Riichi')+
      (g.rules?.aborts?play('nine','Nine terminals'):'')+
      (chosen==null?'<span>Select a discard</span>':play('discard','Discard '+M.code(chosen),'gold'));
  }
  function prompt(g){
    return '<h2>Blind training</h2><p>Declare a call yourself. For a kan on your turn, select its tile first. For riichi, select the discard first.</p>'+
      '<p>Drag tiles or choose Arrange and tap two positions. Keep the draw separate.</p><div id="turn-time" role="timer"></div>'+
      (g.lastTimeout?'<small>Time expired · '+g.lastTimeout+'</small>':'');
  }
  function invalid(reason){show('Check your declaration','<p>'+reason+'</p>'+btn('close','Try again','primary'));}
  function resolve(a,g,chosen,choices,options){
    if(a==='nine'&&!Match.nine(g))return invalid('Check that you have nine distinct terminals or honors on your first uninterrupted turn.');
    if(a==='reach'&&!options.some(r=>r.tile===chosen&&r.declare))return invalid('Select a legal discard that leaves a closed hand in tenpai. You need 1,000 points and at least four live draws.');
    if(a.startsWith('try')){
      const name=a.slice(3);
      if(g.phase==='turn'){
        const t=Match.kanOptions(g).find(x=>chosen!=null&&M.base(x)===M.base(chosen));
        if(t==null)return invalid(g.players[0].riichi
          ?'After riichi, select the drawn fourth copy of a fixed triplet. Every wait and grouping must stay possible, and a replacement draw must remain.'
          :'Select a tile for a concealed or added kan.');
        return 'kan'+t;
      }
      const matches=choices.flatMap((c,i)=>c.type===name?[i]:[]);
      if(!matches.length)return invalid('That '+name+' is unavailable. Check the tiles, the discarder, riichi and the remaining wall.');
      if(matches.length>1){
        show('Choose tiles for '+name,'<div class="film-tools">'+matches.map(i=>act('call'+i,format(choices[i].tiles),'primary')).join('')+'</div>');
        return;
      }
      return 'call'+matches[0];
    }
    return a;
  }
  function move(g,from,to){
    const h=g.players[0].hand,end=h.length-Number(!g.called&&g.turn===0&&g.phase==='turn');
    if(![from,to].every(x=>Number.isInteger(x)&&x>=0&&x<end)||g.players[0].riichi)return;
    h.splice(to,0,h.splice(from,1)[0]);source=null;persist();Play.open();
  }
  function rack(g,own){
    const root=page.querySelector?.('.live-table .my-rack');
    if(!root||!g.unsorted||!own||g.players[0].riichi)return;
    let drag=null;
    const buttons=[...root.querySelectorAll('button')];
    for(const [i,b] of buttons.entries()){
      if(i===buttons.length-1&&!g.called)continue;
      b.draggable=true;
      b.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i));};
      b.ondragover=e=>e.preventDefault();
      b.ondrop=e=>{e.preventDefault();move(g,drag,i);};
      if(arranging){
        b.disabled=false;b.dataset.action='blind-slot'+i;
        b.classList.toggle('lift',source===i);
      }
    }
  }
  // Only the elapsed clock belongs to this tab. The profile holds the decision.
  let clockVersion=0;
  const clockKey=()=>saveKey+':blind-clock';
  const stamp=g=>[g.replayId,g.round,g.honba,g.log.length,g.phase,g.turn,g.limit,g.botSeed].join('/');
  function checkpoint(g){
    if(turn?.g!==g||!g.limit)return;
    try{sessionStorage.setItem(clockKey(),JSON.stringify({stamp:stamp(g),elapsed:turn.elapsed}));}
    catch{} // The in-memory clock still resumes if tab storage is disabled.
  }
  function elapsed(g){
    try{
      const clock=JSON.parse(sessionStorage.getItem(clockKey()));
      if(clock?.stamp===stamp(g)&&Number.isFinite(clock.elapsed)&&clock.elapsed>=0&&clock.elapsed<g.limit*1000)return clock.elapsed;
    }catch{}
    return 0;
  }
  function resetClock(){
    pause();turn=null;source=null;arranging=false;
    try{sessionStorage.removeItem(clockKey());}catch{}
  }
  function pause(){
    clockVersion++;
    clearTimeout(timeout);
    if(turn)turn.last=null;
  }
  function start(g,own,waiting,options,handle){
    pause();
    if(!g.blind||(!own&&!waiting))return;
    if(!turn||turn.g!==g||turn.log!==g.log||turn.step!==g.log.length||turn.phase!==g.phase){
      turn={g,log:g.log,step:g.log.length,phase:g.phase,last:null,elapsed:elapsed(g),own,miss:false};
    }
    const t=turn,version=clockVersion;
    function tick(){
      if(version!==clockVersion||turn!==t||saved.match!==g||view!=='play'||g.phase!==t.phase)return;
      const now=performance.now();
      if(document.hidden||modal.open||lookupPanel.open)t.last=null;
      else{
        if(t.last!=null)t.elapsed+=now-t.last;
        t.last=now;
        const left=g.limit*1000-t.elapsed,el=$('turn-time');
        if(el)el.textContent=g.limit?Math.ceil(Math.max(0,left)/1000)+' seconds left':'Untimed';
        if(g.limit&&left<=0){
          t.miss=true;
          if(own){
            const tile=g.players[0].hand.slice().reverse().find(x=>options.some(r=>r.tile===x));
            g.lastTimeout='Discarded '+M.code(tile);handle('expired'+tile);
          }else{g.lastTimeout='Passed';handle('pass');}
          return;
        }
      }
      timeout=setTimeout(tick,100);
    }
    tick();
  }
  function finish(g){
    const t=turn;
    if(t)resetClock();
    else{pause();source=null;arranging=false;}
    if(!g||t?.g!==g)return;
    const n=g.notes.at(-1);
    const stat=(saved.timed??={})[g.limit]??={count:0,expired:0,ms:0,graded:0,right:0};
    stat.count++;stat.expired+=Number(t.miss);stat.ms+=Math.round(t.elapsed);
    if(!t.miss)delete g.lastTimeout;
    if(n&&n.frame===g.recording?.frames.length-1){
      n.elapsed=Math.round(t.elapsed);n.expired=t.miss;
      stat.graded++;stat.right+=Number(Report.good(n));
    }
  }
  function review(g){
    if(!g.blind||g.result.checked)return false;
    const r=g.result,p=g.players[0];
    if(r.ready.length&&r.declared==null){
      page.innerHTML='<section class="panel block session"><h1>Exhaustive draw</h1>'+strip(p.hand)+p.melds.map(strip).join('')+'<p>Declare your hand before seeing the table. Settlement uses your actual shape.</p><div class="film-tools">'+act('ready','Tenpai','primary')+act('away','Noten')+'</div></section>';
      return true;
    }
    const marks=r.marks??=[];
    page.innerHTML='<div class="title"><h1>Review your decisions</h1>'+act('reveal','Compare with coach','primary')+'</div><section class="panel block session"><p>Mark any moves you would reconsider. Leave all unmarked if you stand by them.</p>'+
      g.notes.map((n,i)=>'<div class="blind-note"><div><b>'+(i+1)+' · '+n.move+' '+M.code(n.tile)+'</b> '+(n.expired?'Time expired':'')+strip(n.hand)+'</div>'+act('mark'+i,marks.includes(i)?'Flagged':'Flag move',marks.includes(i)?'primary':'text-btn')+'</div>').join('')+
      (!g.notes.length?'<p>No discretionary moves recorded.</p>':'')+act('reveal','Compare with coach','primary')+'</section>';
    return true;
  }
  function feedback(g){
    const r=g.result;
    if(!r.checked)return '';
    const flagged=g.notes.filter(n=>!Report.good(n)),hits=r.marks.filter(i=>!Report.good(g.notes[i])).length;
    return '<section class="panel block"><h2>Self-review</h2><p>'+(r.ready.length?'Your declaration was '+(r.declared===r.ready[0]?'correct':'incorrect')+' · '+(r.ready[0]?'Tenpai':'Noten')+'. ':'')+'You spotted '+hits+' of '+flagged.length+' coach flags. You marked '+r.marks.length+' moves.</p>'+
      g.notes.map((n,i)=>!Report.good(n)||r.marks.includes(i)?'<details><summary>Move '+(i+1)+' · '+(r.marks.includes(i)?'You flagged':'Missed')+' · '+n.level+'</summary>'+strip(n.hand)+'<p>'+n.reason+'</p></details>':'').join('')+'</section>';
  }
  function stats(){
    return '<section class="panel block"><h2>Decision pressure</h2><p>All blind decisions count toward timing. Agreement covers graded decisions only.</p>'+limits.map(n=>{
      const s=saved.timed?.[n];
      return s?'<div class="result-row"><b>'+(n?n+'s':'Untimed')+'</b><span>'+s.count+' decisions · '+(s.ms/s.count/1000).toFixed(1)+'s average · '+s.expired+' expired · '+s.right+'/'+s.graded+' agree</span></div>':'';
    }).join('')+'</section>';
  }
  function handle(a){
    const g=saved.match;
    if(a==='toggle')saved.blind=!saved.blind;
    if(a.startsWith('time')){saved.limit=Number(a.slice(4));saved.blind=true;}
    if(a.startsWith('call')){modal.close();return Play.handle(a);}
    if(a==='arrange'){arranging=!arranging;source=null;}
    if(a.startsWith('slot')){
      const i=Number(a.slice(4));
      if(source!=null)return move(g,source,i);
      source=i;
    }
    if(a==='ready'||a==='away')g.result.declared=a==='ready';
    if(a.startsWith('mark')){
      const marks=g.result.marks,i=Number(a.slice(4));
      if(marks.includes(i))marks.splice(marks.indexOf(i),1);else marks.push(i);
    }
    if(a==='reveal'){g.result.checked=true;window.scrollTo(0,0);}
    persist();Play.open();
  }
  return {setup,configure,actions,prompt,resolve,move,rack,pause,checkpoint,resetClock,start,finish,review,feedback,stats,handle,arrange:()=>act('arrange',arranging?'Done arranging':'Arrange','link')};
})();
