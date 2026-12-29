// Keep the original save slot as the first player. Other slots have stable ids.
const Profiles=(()=>{
  const registry='riichi-lab-players-v1';
  const validName=name=>typeof name==='string'&&/^[\p{L}\p{N}\p{M} ._'’-]{1,24}$/u.test(name)&&!!name.trim();
  const slot=id=>id?'riichi-lab-v2-player-'+id:'riichi-lab-v2';
  function nextId(reserved){
    let id=1;
    for(const value of reserved)if(value>=id)id=value+1;
    if(!Number.isSafeInteger(id))id=1;
    while(reserved.has(id)||localStorage.getItem(slot(id))!=null){
      id=id===Number.MAX_SAFE_INTEGER?1:id+1;
    }
    return id;
  }
  function read(){
    try{
      const x=JSON.parse(localStorage.getItem(registry));
      if(Array.isArray(x?.players)&&x.players.every(p=>validName(p.name)&&Number.isSafeInteger(p.id)&&p.id>=0)&&x.players.some(p=>p.id===x.active)){
        const reserved=new Set(x.players.map(p=>p.id));
        if(reserved.size===x.players.length)return x;
        // The first occurrence owns the existing save, including the active slot.
        const seen=new Set();
        for(const player of x.players){
          if(seen.has(player.id)){
            player.id=nextId(reserved);
            reserved.add(player.id);
          }
          seen.add(player.id);
        }
        try{localStorage.setItem(registry,JSON.stringify(x));}
        catch{ /* Switching retries the registry write before reloading. */ }
        return x;
      }
    }catch{}
    return {active:0,players:[{id:0,name:'Player 1'}]};
  }
  const current=read().active;
  const key=slot(current);
  const name=()=>read().players.find(p=>p.id===current)?.name||'Player 1';
  const shift=(date,days)=>{
    const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);
    return d.toISOString().slice(0,10);
  };
  function track(){
    const today=day();
    const log=saved.activity??={};
    log[today]=(log[today]||0)+1;
  }
  function totals(log,today){
    const weekday=(new Date(today+'T00:00:00Z').getUTCDay()+6)%7;
    const week=Array.from({length:7},(_,i)=>shift(today,i-weekday));
    let streak=0,cursor=log[today]?today:shift(today,-1);
    while(log[cursor]){streak++;cursor=shift(cursor,-1);}
    let best=0,run=0,last;
    for(const date of Object.keys(log).sort()){
      if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date)))continue;
      run=last&&shift(last,1)===date?run+1:1;
      best=Math.max(best,run);last=date;
    }
    return {week,streak,best,days:week.filter(d=>log[d]).length};
  }
  const button=(key,label,style='text-btn')=>btn('player-'+key,label,style);
  function panel(){
    const log=saved.activity||{},today=day(),{week,streak,best,days}=totals(log,today),goal=saved.weeklyGoal||3;
    const badges=[['First hand',saved.results?.length],['25 WWYDs',Object.values(saved.puzzleMarks||{}).filter(Boolean).length>=25],
      ['Five reviews mastered',saved.masteredMoves>=5],['Seven-day streak',best>=7],['All chapters',Course.count()===10],['Final passed',saved.course?.best>=8]];
    return '<section class="panel block player-panel"><div class="player-heading"><h2>'+name()+'</h2>'+button('open','Manage players')+'</div>'+
      '<div class="player-week"><div><b>'+streak+' day streak</b> · Best '+best+'<p>'+days+' / '+goal+' days this week'+(days>=goal?' · Goal met':'')+'</p></div>'+
      '<div class="day-marks">'+week.map((date,i)=>'<span class="'+(log[date]?'done':'')+'" title="'+date+' · '+(log[date]||0)+' activities">'+['Mo','Tu','We','Th','Fr','Sa','Su'][i]+'</span>').join('')+'</div>'+
      selectBox('week-goal','Weekly goal',[1,2,3,4,5,6,7].map(v=>[v,v+' day'+(v===1?'':'s')]),goal)+'</div>'+
      '<small>Answer a question, retry a position or finish a hand to mark a day. Weeks start Monday. Activity tracking starts with this update.</small>'+
      '<div class="milestones">'+badges.map(([label,hit])=>'<span class="'+(hit?'done':'')+'">'+(hit?'✓ ':'○ ')+label+'</span>').join('')+'</div></section>';
  }
  function open(){
    show('Local players','<div class="player-manager"><p>Each player has separate progress, matches, preferences and backups in this browser. Switching reloads the trainer.</p>'+
      read().players.map(p=>'<div class="result-row"><b>'+p.name+'</b>'+(p.id===current?'Current player':button('switch'+p.id,'Switch'))+'</div>').join('')+
      '<label>Player name<input id="player-name" maxlength="24" autocomplete="off" placeholder="Enter a name"></label>'+
      '<p id="player-error" role="status"></p><div class="film-tools">'+button('add','Create and switch','primary')+button('rename','Rename current player')+'</div></div>');
  }
  function handle(a){
    if(a==='open')return open();
    const list=read(),error=text=>$('player-error').textContent=text;
    if(a==='add'||a==='rename'){
      const text=$('player-name').value.trim();
      if(!validName(text))return error('Use a name of up to 24 letters, numbers, spaces or basic punctuation.');
      if(list.players.some(p=>p.name.toLowerCase()===text.toLowerCase()))return error('This name is already in use.');
      if(a==='add'){
        try{list.active=nextId(new Set(list.players.map(p=>p.id)));}
        catch{return error('Could not check available player slots. Check browser storage.');}
        list.players.push({id:list.active,name:text});
      }else{
        list.players.find(p=>p.id===current).name=text;
        list.active=current;
      }
    }else if(a.startsWith('switch')&&list.players.some(p=>p.id===Number(a.slice(6))))list.active=Number(a.slice(6));
    else return;
    try{
      // Switching must not evict replays to make space for a different profile.
      localStorage.setItem(key,JSON.stringify(saved));
      localStorage.setItem(registry,JSON.stringify(list));
    }catch{return error('Could not save the player change. Check browser storage and export your progress.');}
    window.location.reload();
  }
  return {key,name,panel,handle,track,totals,validName,isActive:()=>read().active===current};
})();
if(typeof module!=='undefined')module.exports=Profiles;
