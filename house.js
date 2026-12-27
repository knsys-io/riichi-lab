const House=(()=>{
  const toggles={
    firstTurn:['First-turn yakuman','Tenhou for the dealer’s winning starting hand or Chiihou for a non-dealer’s first self-draw. Any call or kan interrupts eligibility.'],
    doubleKokushi:['Kokushi 13-sided wait','Double Kokushi musou when all thirteen terminals and honors were held before winning.'],
    doubleSuuankou:['Suuankou Tanki','Double Suuankou when the winning tile completes the pair.'],
    doubleChuuren:['Junsei Chuuren Poutou','Double Nine Gates when all nine ranks could complete the hand.'],
    doubleDaisuushii:['Double Daisuushii','Four wind sets count twice. Pao applies to both units when enabled.'],
    double:['Double riichi','Declare on your first uninterrupted discard for two han instead of one.'],
    aborts:['Abortive draws','Nine different terminals and honors on the first draw is optional. Four identical first winds, four accepted riichi or a fourth kan by multiple players end the hand after win claims.'],
    nagashi:['Nagashi mangan','At exhaustion, an unclaimed river of only terminals and honors earns a mangan self-draw. Each eligible player collects.'],
    pao:['Responsibility payments','Feeding the last exposed dragon or wind set makes that player liable for that yakuman. Split it on third-party ron.'],
    tobi:['Bankruptcy cutoff (Tobi)','End the match after all hand payments if anyone falls below 0 points. Exactly 0 is allowed. This overrides dealer repeats and West extension.'],
    agari:['Agari-yame','Automatically end after a final dealer win in first place with at least 30,000 points.'],
    west:['West extension','East–South only. If nobody reaches 30,000 on rotation, play West until someone qualifies or West 4 rotates.'],
    kiriage:['Kiriage mangan','Round 4 han 30 fu and 3 han 60 fu up to mangan.']
  };
  const renhou=['Off','Mangan','Yakuman'];
  const ron=['Nearest winner','Double and triple ron','Double ron · Abort triple'];
  function panel(){
    const rules=saved.rules||{};
    return '<section class="panel block dojo-settings"><div class="section-title"><h2>House rules</h2>'+btn('house-open','Customize','text-btn')+'</div><p>'+ron[rules.ron||0]+(rules.renhou?' / Renhou '+renhou[rules.renhou]:'')+' · '+(Object.keys(toggles).filter(k=>rules[k]).map(k=>toggles[k][0]).join(' · ')||'Classic defaults')+'</p><small>Applies to new regular matches. Ranked and challenge tables keep their fixed rules.</small></section>';
  }
  function handle(a){
    if(saved.match)return;
    if(a==='classic')saved.rules={renhou:0};
    if(a==='extended')saved.rules={...Object.fromEntries(Object.keys(toggles).map(k=>[k,true])),ron:2,renhou:0};
    const r=saved.rules??={};
    if(Object.hasOwn(toggles,a))r[a]=!r[a];
    if(/^renhou[012]$/.test(a))r.renhou=Number(a.at(-1));
    if(/^ron[012]$/.test(a))r.ron=Number(a.at(-1));
    persist();
    if(a==='done'){modal.close();return Play.open();}
    if(a!=='open')Play.open();
    const toggle=(id,name,on)=>'<button data-action="house-'+id+'" aria-pressed="'+on+'" class="'+(on?'primary':'text-btn')+'">'+name+'</button>';
    show('House rules','<div class="film-tools">'+btn('house-classic','Classic','text-btn')+btn('house-extended','Extended preset','text-btn')+'</div><h3>Simultaneous ron</h3><div class="film-tools">'+ron.map((name,i)=>toggle('ron'+i,name,(r.ron||0)===i)).join('')+'</div><p>Each winner earns honba. Deposits go to the nearest winner. A winning dealer repeats unless the match ends.</p>'+
      '<h3>Renhou (Blessing of Man)</h3><div class="film-tools">'+renhou.map((name,i)=>toggle('renhou'+i,name,(r.renhou??0)===i)).join('')+'</div><p>A non-dealer wins by ron before their first draw, without any call or kan. Mangan guarantees at least 8,000 points. Yakuman stacks with other natural yakuman.</p>'+
      Object.entries(toggles).map(([k,[name,note]])=>(k==='doubleKokushi'?'<h3>Double yakuman</h3><p>Wait upgrades do not apply to Tenhou.</p>':k==='double'?'<h3>Other rules</h3>':'')+'<div class="felt-toggle"><div><b>'+name+'</b><p>'+note+'</p></div>'+toggle(k,r[k]?'On':'Off',!!r[k])+'</div>').join('')+btn('house-done','Done','primary'));
    modal.querySelector?.('[data-action="house-'+a+'"]')?.focus();
  }
  function statement(g){
    const r=g.result,names=Match.roster(g);
    if(r.aborted)return '<section class="panel block"><h2>'+r.aborted+'</h2><p>Abortive draw. No tenpai payments. '+(r.end?'The single round is over.':'The dealer stays. Deposits carry forward and honba increases.')+'</p></section>';
    if(!r.awards?.length||!r.nagashi&&r.awards.length===1&&r.awards[0].payer==null)return '';
    return '<section class="panel block"><h2>'+(r.nagashi?'Nagashi mangan':r.awards.length>1?'Multiple ron':'Responsibility payment')+'</h2>'+r.awards.map(a=>'<h3>'+names[a.i]+' · '+number(a.score.payment.total)+'</h3><p>'+(a.payer!=null?'Pao · '+names[a.payer]+'. ':'')+(r.nagashi?'All discards were unclaimed terminals or honors.':a.score.yaku.map(y=>y.name+(y.yakumanUnits===2?' (double)':'')).join(', '))+'</p>'+a.charges.map((v,i)=>v?'<div class="result-row">'+names[i]+' pays<b>'+number(v)+'</b></div>':'').join('')).join('')+'</section>';
  }
  return {handle,panel,statement};
})();
