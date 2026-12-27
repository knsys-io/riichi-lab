// Shared table view. Seat zero faces the viewer. Only replay reveal mode
// renders the faces of opponents' concealed tiles.
const Felt=(()=>{
  const themes=['Jade','Midnight','Plum'];
  const layouts=['Coach right','Coach left','Coach below'];
  const faces=['Ivory','Porcelain','Ink'];
  const winds=['東','南','西','北'];
  const pref=()=>saved.felt||{};
  function apply(){
    const root=document.documentElement;
    for(const [key,list] of [['cloth',themes],['face',faces],['layout',layouts]])list.forEach((_,i)=>root.classList.toggle(key+i,(pref()[key]||0)===i));
    root.classList.toggle('read-rivers',!!pref().upright);
    root.classList.toggle('still-table',!!pref().still);
  }
  function settings(){
    const picker=(key,list)=>'<div class="felt-choices">'+list.map((name,i)=>
      '<button data-action="felt-'+key+i+'" aria-pressed="'+((pref()[key]||0)===i)+'"><span class="sample-'+key+i+'">'+(key==='face'?tile(13):'')+'</span>'+name+'</button>').join('')+'</div>';
    const toggle=(key,title,desc)=>'<div class="felt-toggle"><div><b>'+title+'</b><p>'+desc+'</p></div><button class="option-toggle" aria-label="'+title+'" aria-pressed="'+!!pref()[key]+'" data-action="felt-'+key+'">'+(pref()[key]?'On':'Off')+'</button></div>';
    show('Table appearance','<section class="felt-options"><h3>Felt</h3>'+picker('cloth',themes)+'<h3>Tile finish</h3>'+picker('face',faces)+'<h3>Play layout</h3>'+picker('layout',layouts)+'<p>On narrow screens the coach sits below the table.</p>'+ 
      toggle('upright','Upright discards','Read every river from your seat.')+toggle('still','Reduce motion','Skip the draw, discard and call animations.')+
      Stage.avatars()+toggle('voices','Japanese calls',Stage.voice()?'Local Japanese voice · Try turning this on for a preview.':'Captions available. Install a local Japanese system voice for speech.')+
      toggle('sound','Tile sounds','A quiet click when tiles move in Play.')+
      '<div class="form-foot">'+btn('close','Done','primary')+'</div></section>');
  }
  let audio;
  function unlock(){
    if(!pref().sound||!window.AudioContext)return;
    try{
      audio??=new window.AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function clack(soft=false){
    if(!pref().sound||audio?.state!=='running')return;
    // A short noise impulse with two resonances, like hard tiles touching.
    const sr=audio.sampleRate,b=audio.createBuffer(1,Math.ceil(sr*.06),sr),out=b.getChannelData(0);
    for(let i=0;i<out.length;i++){
      const t=i/sr;
      out[i]=(soft ? .035 : .085)*Math.exp(-t*105)*(Math.sin(t*8200)+.6*Math.sin(t*17300)+(Math.random()-.5)*2);
    }
    const source=audio.createBufferSource();source.buffer=b;source.connect(audio.destination);source.start();
  }
  function handle(id){
    if(/^seat[0-3]$/.test(id))return inspect(Number(id.at(-1)));
    if(id!=='open'){
      const s=saved.felt??={};
      if(/^(cloth|face|layout)[012]$/.test(id))s[id.slice(0,-1)]=Number(id.at(-1));
      else if(['upright','still','sound','voices'].includes(id))s[id]=!s[id];
      apply();persist();
      if(id==='voices'&&s.voices)Stage.say('Riichi');
      if(id==='sound'&&s.sound){unlock();clack();}
    }
    settings();
    modal.querySelector?.('[data-action="felt-'+id+'"]')?.focus({preventScroll:true});
  }
  const back='<i class="tile-back" aria-hidden="true"></i>';
  let current;
  function inspect(i){
    const g=current,p=g.players[i],name=Match.roster(g)[i];
    const label=i&&g.preferences?Match.styles[Match.styleOf(g,i)]+' · ':'';
    let dossier='';
    if(i){
      const profile=Match.profiles[Match.styleOf(g,i)],o=Match.readTable(g,0).opponents[i-1];
      const clues=[p.riichi?'Riichi declared':'',o.flush>=0?'Possible flush in '+['characters','circles','bamboo'][o.flush]:'',
        o.exposed?o.exposed+' exposed dora':'',o.yakuhai?o.yakuhai+' value sets':''].filter(Boolean);
      dossier='<section class="op-profile"><h3>'+profile[0]+' · '+Match.levels[g.difficulty??2]+'</h3>'+
        profile.slice(1).map((s,j)=>'<p><b>'+['Calls','Riichi','Risk'][j]+'</b> · '+s+'</p>').join('')+
        '<p><b>Public pressure · '+(o.pressure>=.6?'High':o.pressure>=.3?'Moderate':'Low')+'</b><br>'+
        (clues.join(' · ')||'No strong open-hand clues.')+' · '+p.river.length+' discards</p><small>Style describes tendencies. Beginner bots stay closed. Pressure is a heuristic.</small></section>';
    }
    const seq=p.river.map((t,j)=>{
      const reach=p.declared===j||g.pending&&g.last?.from===i&&j===p.river.length-1;
      const taken=p.taken.includes(j);
      return '<div class="'+(reach?'riichi-mark':'')+'">'+tile(t)+'<small>'+(j+1)+' · '+M.code(t)+'</small>'+
        (reach?'<b>Riichi</b>':'')+(taken?'<b>Called</b>':'')+'</div>';
    }).join('');
    const groups=p.melds.map((a,j)=>'<div>'+meld(p,j,i)+'<small>'+format(a)+'</small></div>').join('');
    show(name+' · '+Match.winds[Match.seat(g,i)],'<p>'+label+number(g.scores[i])+' points</p>'+dossier+
      '<section class="inspect-river"><h3>Discards in order</h3><div class="river-large">'+(seq||'')+'</div>'+
      (!seq?'<p>No discards yet.</p>':'')+(groups?'<h3>Declared groups</h3><div class="declared-large">'+groups+'</div>':'')+
      '<div class="form-foot">'+btn('close','Back to table','primary')+'</div></section>');
  }
  function meld(p,index,seat){
    const tiles=p.melds[index].slice(),call=p.sources?.[index];
    const closed=p.concealedKans.includes(index);
    const kind=closed?'Concealed kan':tiles.length===4?'Kan':M.base(tiles[0])===M.base(tiles[1])?'Pon':'Chi';
    const added=call?.added!=null;
    if(added)tiles.splice(tiles.lastIndexOf(call.added),1);
    let spot=-1,origin='';
    if(call&&!closed){
      const side=(call.from-seat+4)%4;
      spot=side===3?0:side===2?1:tiles.length-1;
      origin=' from '+['','right','across','left'][side];
      tiles.splice(tiles.indexOf(call.tile),1);tiles.splice(spot,0,call.tile);
    }
    const title=kind+origin+' · '+format(p.melds[index]);
    if(closed)tiles.sort((a,b)=>Number(M.red(b))-Number(M.red(a)));
    return '<span class="exposed" title="'+title+'" role="img" aria-label="'+title+'">'+tiles.map((x,j)=>{
      if(closed)return j===0||j===3?back:tile(tiles[j-1]);
      if(j!==spot)return tile(x);
      return '<span class="cross-tile">'+tile(x)+(added?tile(call.added,'stacked'):'')+'</span>';
    }).join('')+'</span>';
  }
  function river(g,i){
    const p=g.players[i],groups=[];
    for(let n=0;n<p.river.length;n+=6){
      const row=p.river.slice(n,n+6).map((t,j)=>{
        const k=n+j,latest=g.last?.from===i&&!g.rob&&k===p.river.length-1;
        const reach=p.declared===k||latest&&g.pending;
        return '<span class="drop'+(reach?' cross-tile reach':'')+(latest?' newest':'')+(p.taken.includes(k)?' claimed':'')+'">'+tile(t)+'</span>';
      });
      groups.push('<div>'+row.join('')+'</div>');
    }
    return '<div class="orbit seat-'+i+'">'+(p.riichi||g.pending&&g.last?.from===i?'<i class="stick-deposit '+(p.riichi?'':'pending')+'" aria-label="Riichi deposit"></i>':'')+'<div class="disc-grid'+(p.river.length>18?' long':'')+'" aria-label="'+Match.roster(g)[i]+' discards">'+groups.join('')+'</div></div>';
  }
  function bench(g,i,reveal){
    const p=g.players[i],calls=p.melds.map((_,j)=>meld(p,j,i)).join('');
    const hidden=i?(reveal?'<span class="bot-rack">'+tiles(p.hand)+'</span>':back.repeat(p.hand.length)):'';
    return '<div class="orbit seat-'+i+'"><div class="bench">'+hidden+calls+'</div></div>';
  }
  function badge(g,i){
    const p=g.players[i],wind=Match.seat(g,i),active=g.phase!=='result'&&g.turn===i;
    const name=Match.roster(g)[i];
    const sub=i&&g.preferences?Match.styles[Match.styleOf(g,i)]:'';
    return '<button data-action="felt-seat'+i+'" title="Inspect discards" aria-label="Inspect '+name+' · '+Match.winds[wind]+' · '+number(g.scores[i])+' points'+(p.riichi?' · Riichi':'')+'" class="nameplate place-'+i+(active?' active':'')+(p.riichi?' locked':'')+'">'+
      (typeof Stage==='undefined'?'':Stage.badge(g,i))+'<span class="wind-seal" title="'+Match.winds[wind]+'">'+winds[wind]+'</span><span class="plate-name">'+name+' · '+Match.winds[wind][0]+'</span>'+
      '<strong>'+number(g.scores[i])+'</strong>'+(p.riichi?'<small>Riichi</small>':sub?'<small>'+sub+'</small>':'')+'</button>';
  }
  function dial(g){
    return '<div class="round-dial">'+[0,1,2,3].map(i=>'<div class="orbit seat-'+i+'"><span class="dial-edge'+(g.turn===i?' lit':'')+'">'+Match.winds[Match.seat(g,i)][0]+'</span></div>').join('')+
      '<strong>'+Match.title(g)+'</strong><b>'+g.wall.length+'</b><small>draws left</small>'+
      '<div class="counters"><span title="Honba" aria-label="'+g.honba+' honba"><i></i>'+g.honba+'</span><span title="Riichi sticks" aria-label="'+g.sticks+' riichi sticks"><i></i>'+g.sticks+'</span></div></div>';
  }
  let lastGame,lastStamp;
  function board(g,status,{reveal=false,live=false}={}){
    current=g;
    const order=[2,3,1,0],ind=Match.indicators(g);
    let motion='';
    if(live){
      const stamp=[g.round,g.honba,g.log.length,g.phase,g.turn,g.wall.length].join('/');
      if(g!==lastGame||stamp!==lastStamp){
        motion=g.phase==='react'?'placing':g.called||g.replacement?'calling':g.turn===0?'drawing':'';
        if(!g.log.length&&g.wall.length===69)motion+=' dealing';
        if(lastGame===g&&motion)clack(motion==='drawing');
        lastGame=g;lastStamp=stamp;
      }
      if(g.turn===0&&!g.called&&g.phase==='turn')motion+=' human-draw';
    }
    const last=g.last;
    const detail=last?Match.roster(g)[last.from]+(g.rob==='concealed'?' declared concealed kan on ':g.rob?' added ':' discarded '):'';
    return '<div class="four-seat '+motion+'">'+
      '<div class="table-field">'+
      (live&&g.physical?'<div class="bonus-tray manual-indicators"><span>Indicator</span>'+ind.map(t=>'<div>'+tile(t)+'</div>').join('')+'</div>':
      '<div class="bonus-tray"><span>Indicator</span><span>Dora</span>'+ind.map(t=>'<div>'+tile(t)+'<b>→</b>'+tile(M.dora(t))+'</div>').join('')+'</div>')+
      order.map(i=>bench(g,i,reveal)).join('')+order.map(i=>river(g,i)).join('')+
      order.map(i=>badge(g,i)).join('')+dial(g)+
      '<div class="last-play">'+(last?'<span>'+detail+'<b>'+M.code(last.tile)+'</b></span>'+tile(last.tile):'<span>Turn <b>'+(g.players[0].river.length+1)+'</b></span>')+'</div>'+
      '</div><div class="wall-meter" aria-hidden="true"><i style="width:'+Math.min(100,g.wall.length/70*100)+'%"></i></div>'+
      '<div class="table-status"><b role="status">'+status+'</b>'+btn('felt-open','Table style','link')+'</div></div>';
  }
  return {board,apply,handle,unlock,meld};
})();
