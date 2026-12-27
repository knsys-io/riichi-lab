const Stage=(()=>{
  const names=['Fox','Cat','Owl','Rabbit'];
  const colors=['#d87140','#535d79','#8b5b44','#b76a89'];
  const bodies=[
    '<path fill="#ffaf53" d="M6 5 24 14 42 5 39 29 24 43 9 29Z"/><path fill="#fff4d5" d="M8 23Q22 25 24 33Q26 25 40 23L24 43Z"/><path fill="#922f2d" d="M11 11 19 16 13 18M37 11 29 16 35 18"/>',
    '<path fill="#f6e3c4" d="M8 8L19 14Q24 12 29 14L40 8V29Q36 42 24 41Q12 42 8 29Z"/><path fill="#555473" d="M24 13L35 10 32 21 26 25Z"/><path d="M5 27l11 2M5 33l11-2M43 27l-11 2M43 33l-11-2" stroke="#31243b"/>',
    '<path fill="#c48554" d="M5 10Q24 19 43 10L39 33Q24 49 9 33Z"/><g fill="#ffe6ae"><circle cx="16" cy="24" r="9"/><circle cx="32" cy="24" r="9"/></g><path fill="#774536" d="M8 12L24 17 40 12 24 23Z"/>',
    '<g fill="#fff0e2"><ellipse cx="15" cy="14" rx="6" ry="13"/><ellipse cx="33" cy="14" rx="6" ry="13"/><ellipse cx="24" cy="29" rx="17" ry="13"/></g><path d="M15 5v10M33 5v10" stroke="#e498a0" stroke-width="4" stroke-linecap="round"/>'
  ];
  function portrait(id){
    return '<svg class="crest" role="img" aria-label="'+names[id]+'" viewBox="0 0 48 48"><circle cx="24" cy="24" r="23" fill="'+colors[id]+'" stroke="#ffdc91" stroke-width="1.5"/>'+bodies[id]+'<g fill="#282139"><circle cx="16" cy="25" r="2.5"/><circle cx="32" cy="25" r="2.5"/><path d="M21 30h6l-3 4Z"/></g></svg>';
  }
  const selected=i=>saved.portraits?.[i]??i-1;
  function avatars(){
    return '<h3>Opponent portraits</h3>'+[1,2,3].map(i=>'<div class="portrait-row"><b>'+Match.names[i]+'</b>'+names.map((n,j)=>'<button data-action="stage-'+i+'_'+j+'" aria-label="'+Match.names[i]+' · '+n+'" aria-pressed="'+(selected(i)===j)+'">'+portrait(j)+'</button>').join('')+'</div>').join('');
  }
  function choose(id){
    const [i,j]=id.split('_').map(Number);
    (saved.portraits??={})[i]=j;persist();
    document.querySelectorAll?.('[data-portrait="'+i+'"]').forEach(el=>el.innerHTML=portrait(j));
    Felt.handle('open');
    modal.querySelector?.('[data-action="stage-'+id+'"]')?.focus();
  }
  function badge(g,i){
    const n=g.lineup?.[i]??i;
    return i?'<span class="badge-portrait" data-portrait="'+n+'">'+portrait(selected(n))+'</span>':'';
  }
  const calls={Ron:'ロン',Tsumo:'ツモ',Riichi:'リーチ',Chi:'チー',Pon:'ポン',Kan:'カン'};
  const voice=()=>window.speechSynthesis?.getVoices().find(v=>v.localService&&/^ja\b/i.test(v.lang));
  function say(key){
    const v=voice();
    if(!v||!window.SpeechSynthesisUtterance)return;
    const u=new window.SpeechSynthesisUtterance(calls[key]);
    u.voice=v;u.lang=v.lang;window.speechSynthesis.speak(u);
  }
  let game,log,win;
  function cue(g){
    if(game!==g||log!==g.log){game=g;log=g.log;win=false;lastCount=0;}
    const ended=g.result&&g.result.winner!==null&&!g.result.nagashi;
    const latest=g.log.at(-1)||'';
    const key=ended?(g.result.tsumo?'Tsumo':'Ron'):latest.match(/\b(Riichi|Chi|Pon|Kan)\b/i)?.[0];
    const call=key&&key[0].toUpperCase()+key.slice(1);
    const changed=ended?!win:lastCount!==g.log.length;
    lastCount=g.log.length;win=ended;
    if(!call||!changed)return;
    if(saved.felt?.voices)say(call);
    if(ended)return;
    const field=page.querySelector?.('.live-table .table-field');
    if(!field)return;
    const banner=document.createElement('div');banner.className='call-caption';
    banner.setAttribute('role','status');banner.textContent=latest.split(' · ')[0]+' · '+calls[call]+' '+call;
    field.append(banner);setTimeout(()=>banner.remove(),1050);
  }
  let lastCount=0;
  function reveal(g){
    const {winner,tsumo}=g.result;
    if(winner===null||g.result.nagashi)return '';
    const p=g.players[winner],hand=tsumo?p.hand.slice(0,-1):p.hand.slice(),end=tsumo?p.hand.at(-1):g.last.tile;
    return '<section class="win-stage"><div><div class="eyebrow">'+Match.title(g)+' · '+Match.roster(g)[winner]+'</div><h2><span lang="ja">'+calls[tsumo?'Tsumo':'Ron']+'</span> '+(tsumo?'Tsumo':'Ron')+'</h2></div><div class="win-rack">'+tiles(hand.sort(M.compare))+p.melds.map(a=>'<span class="win-meld">'+tiles(a)+'</span>').join('')+'<span class="win-last">'+tile(end)+'</span></div></section>';
  }
  return {avatars,choose,badge,voice,say,cue,reveal};
})();
