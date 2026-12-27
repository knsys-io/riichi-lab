const Dojo=(()=>{
  const modes={win:'Recognize a win',furiten:'Furiten check',manners:'Table etiquette',read:'Read the calls',suit:'Dangerous suits',fold:'Late-game folding'};
  const act=(a,t,c='text-btn')=>btn('dojo-'+a,t,c);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  function shuffle(a){
    for(let i=a.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    return a;
  }
  const manners=[
    ['You want to chi. Who can supply the discard?','Player to your left','Any opponent','Player opposite','Only the preceding player in turn order can supply a chi. Announce it before touching the tile.'],
    ['You have just called pon and exposed the group. What next?','Discard without drawing','Draw from the live wall','Take a replacement draw','Chi and pon replace your draw. Keep the claimed tile sideways to show its source.'],
    ['Someone calls ron as you announce pon. What takes priority?','Ron','Pon','The louder call','Wait for the winning claim to resolve before moving any tiles.'],
    ['You draw your winning tile. How should you present it?','Say tsumo and keep it separate','Mix it into your hand','Put it in the river','The winning tile identifies the wait for fu and pinfu. Let the other players verify it.'],
    ['Your closed hand is ready and you can declare riichi. What comes first?','Announce riichi, then discard sideways','Discard normally, then announce','Put the deposit in the river','Announce before discarding. Place the 1,000-point deposit once the discard passes.'],
    ['After an accepted open kan, where do you draw?','Replacement tile from the dead wall','Next live draw','No draw','Take the replacement and check the new indicator according to table rules.'],
    ['A player is still counting a win. What should you do?','Wait until everyone confirms payment','Mix the tiles immediately','Reveal the hidden indicators yourself','Keep the evidence in place. Only a riichi winner gets ura dora.'],
    ['Where does your seventh discard go?','Start a second row on the left','Stack it on the first','Extend the first row','Use rows of six in order so others can read the river.'],
    ['How should you handle a possible call?','Speak clearly before reaching','Take the tile before speaking','Ask a neighbor for advice','Announce clearly and promptly. Leave strategic discussion until after the hand.']
  ];
  function recognition(mode){
    const suit=shuffle(['m','p','s']),[a,b,c]=suit;
    const rank=pick([3,4,5]);
    const hand=M.parse('234'+b+'678'+c+'444'+b+'55'+c+rank+(rank+1)+a).sort(M.compare);
    const waits=Match.waits({hand,melds:[]});
    const win=pick(waits),other=waits.find(t=>t!==win);
    if(mode==='furiten'){
      const state=pick([0,1,2,3,4]);
      const river=M.parse('19'+c+'1z').concat(state===1?other:state===2?win:28);
      const note=['No missed wins.', 'No missed wins.', 'No missed wins.', 'You passed a legal ron since your last draw.', 'You passed a legal ron after riichi and have since drawn again.'][state];
      return ['Can you call ron?',strip(hand)+'<p>Your discards</p>'+strip(river)+'<p>'+note+' Offered tile</p>'+strip([win]),
        state?'Furiten':'Ron',state?'Ron':'Furiten','No qualifying yaku',
        'Your closed all-simples hand waits on '+waits.map(M.code).join(' and ')+'. '+['Neither wait is in your river. You have a yaku and can win by ron.','Discarding either wait blocks ron on both.','You previously discarded the offered tile.','Temporary furiten lasts until your next draw.','Passing after riichi blocks ron for the rest of the hand.'][state]+' Furiten never prevents tsumo.'];
    }
    const self=Math.random()<.5;
    const ex=Scoring.example(pick(['pinfu','tanyao','value','pairs','iipei','straight','chanta','tsumo','sanshoku','full','half']));
    const last=ex.hand.pop(),counts=M.counts(ex.hand.concat(ex.melds.flat()));
    const offered=Math.random()<.52?last:pick(M.types.filter(t=>counts[t]<4&&t!==last));
    const s=Scoring.score({...ex,hand:ex.hand.concat(offered),tsumo:self,riichi:false});
    const method=self?'Tsumo':'Ron';
    return [self?'You drew this tile. What do you say?':'An opponent discarded this. What do you say?',
      '<p>South seat · East round · No furiten or riichi · Ordinary turn</p>'+strip(ex.hand.sort(M.compare))+
      ex.melds.map(group=>'<p>Open group</p>'+strip(group)).join('')+'<p>'+(self?'Draw':'Discard')+'</p>'+strip([offered]),
      s?.valid?method:'No win',s?.valid?'No win':method,self?'Ron':'Tsumo',
      s?.valid?'Announce '+method+' with '+s.yaku.map(y=>y.name).join(', ')+'. '+(self?'Keep the draw separate.':'Leave the discard visible until the table verifies your win.'):
        s?'Complete shape, but there is no qualifying yaku.':'The offered tile does not complete this hand. Shape waits · '+Match.waits(ex).map(M.code).join(', ')+'.'];
  }
  const yakuNames=[...Object.values(Scoring.book).map(x=>x[0]),'Double riichi','Ippatsu','Haitei','Houtei','Chankan','Rinshan kaihou','Renhou'].sort();
  function checks(){
    return '<fieldset class="yaku-pick"><legend>Declare every yaku</legend><p>Mark each name once, even for double yakuman. Count repeated yakuhai in total han. Dora are bonuses.</p>'+yakuNames.map((n,i)=>'<label><input type="checkbox" name="yaku" value="'+i+'">'+n+'</label>').join('')+'</fieldset>';
  }
  function count(s,data,split){
    const answer=[...new Set(s.yaku.map(y=>y.name))],picked=data.getAll('yaku').map(i=>yakuNames[i]);
    const missing=answer.filter(n=>!picked.includes(n)),extra=picked.filter(n=>!answer.includes(n));
    const correct=!missing.length&&!extra.length;
    const fields={pay:s.payment.amounts[0]};
    if(!s.yakuman)Object.assign(fields,{han:s.han,fu:s.fu});
    if(split)fields.east=s.payment.amounts[2];
    const ok=correct&&Object.entries(fields).every(([k,v])=>data.get(k)&&Number(data.get(k))===v);
    return {ok,text:'<p><b>'+(correct?'Yaku correct':'Check your yaku')+'</b>'+(missing.length?' · Missed '+missing.join(', '):'')+(extra.length?' · Remove '+extra.join(', '):'')+'</p>'};
  }

  const suits=['Characters','Circles','Bamboo'];
  const suitOf=t=>Math.floor(M.base(t)/9);
  const simple=t=>t<27&&t%9!==0&&t%9!==8;
  function infer(p,seat,round){
    const open=p.melds.flat().map(M.base),river=p.river.map(M.base);
    const used=[...new Set(open.filter(t=>t<27).map(suitOf))];
    const hints=[];
    const value=p.melds.filter(g=>g[0]>=31&&g[0]<34||[seat,round].includes(g[0]));
    if(value.length)hints.push('Yakuhai confirmed by '+value.map(g=>M.code(g[0])).join(', ')+'.');
    const honors=open.some(t=>t>=27);
    const off=river.filter(t=>t<27&&suitOf(t)!==used[0]).length;
    const kept=river.filter(t=>suitOf(t)===used[0]).length;
    if(used.length===1&&(p.melds.length>=2||off>=5&&!kept)){
      const suit=suits[used[0]];
      hints.push((honors?'Honitsu possible. An exposed honor rules out chinitsu.':'Chinitsu or honitsu possible. Hidden honors could distinguish them.')+' Watch '+suit.toLowerCase()+' · '+off+' other-suit cuts, '+kept+' in this suit.');
    }
    if(open.length&&open.every(simple))hints.push('Tanyao possible. Every exposed tile is a simple. Check the central ranks.');
    if(p.melds.length>=2&&p.melds.every(g=>g.every(t=>M.base(t)===M.base(g[0]))))hints.push('Repeated sets also suggest toitoi.');
    if(p.riichi)hints.unshift('Riichi confirms tenpai. Start with their own discards.');
    return hints.join(' ')||'No clear pattern yet. An early discard alone is weak evidence.';
  }
  function observe(g){
    if(g.rob||g.phase!=='react')return;
    const {from,tile:t}=g.last,p=g.players[from],v=M.base(t),names=Match.roster(g);
    const safe=[],pending=[];
    for(let i=1;i<4;i++){
      const o=g.players[i];
      if(o.river.concat(o.passed).some(x=>M.base(x)===v))safe.push(names[i]);
      else if(o.riichi)pending.push(names[i]);
    }
    let note=(safe.length?'Safe for ron against '+safe.join(', ')+'. ':'')+
      (pending.length?'If it passes, also safe against '+pending.join(', ')+' after riichi. ':'');
    const suji=[v-3,v+3].filter(x=>v<27&&x>=0&&suitOf(x)===suitOf(v));
    if(from&&suji.length)note+='Suji clue against '+names[from]+' · '+suji.map(M.code).join(' / ')+'. Other waits still work. ';
    if(from&&p.melds.length)note+=infer(p,27+Match.seat(g,from),27+Math.floor(g.round/4));
    if(g.pending)note+=' Riichi announced. Recheck safe tiles before pushing.';
    (g.reads??=[]).push({from,t,number:p.river.length,note:note||'No new guaranteed safety against opponents.'});
  }
  function feed(g){
    return '<details class="read-feed" '+(saved.feedOpen?'open':'')+'><summary>Read the table · '+(g.reads?.length||0)+' discards</summary>'+
      g.players.slice(1).map((o,j)=>'<p><b>'+Match.roster(g)[j+1]+'</b> · '+infer(o,27+Match.seat(g,j+1),27+Math.floor(g.round/4))+'</p>').join('')+
      '<h3>Changes by discard</h3><div class="read-log">'+(g.reads||[]).slice().reverse().map(x=>'<p><b>'+Match.roster(g)[x.from]+' #'+x.number+' · '+M.code(x.t)+'</b><br>'+x.note+'</p>').join('')+'</div></details>';
  }
  function reading(mode){
    const [a,b,c]=shuffle([0,1,2]),A='mps'[a],B='mps'[b],C='mps'[c];
    const recent=saved.dojo?.[mode]?.slice(-5)||[];
    const hard=recent.filter(Boolean).length>=4;
    if(mode==='fold'){
      const [safe,x,y,...pool]=shuffle(M.types.slice());
      const river=(keep,rest)=>shuffle([safe,keep,...rest.slice(0,12)]).concat(rest[12]);
      const east=river(x,pool.slice(0,13)),west=river(y,pool.slice(13,26));
      const code=M.code;
      return ['Six draws left. Which tile is genbutsu against '+(hard?'both riichi players?':'East’s riichi?'),
        '<p>East · riichi on the last tile</p>'+strip(east)+(hard?'<p>West · riichi on the last tile</p>'+strip(west):'')+
        '<p>Choose from these three tiles</p>'+strip(shuffle([safe,hard?x:pool[29],y])),
        code(safe),code(hard?x:pool[29]),code(y),
        code(safe)+' is in '+(hard?'both rivers. '+code(x)+' covers only East and '+code(y)+' covers only West.':'East’s river. The others are absent from it.')+' Furiten blocks ron on a player’s own discards. Check every other threat separately.'];
    }
    const kind=mode==='suit'?pick([0,1]):pick([0,1,2]);
    const melds=[M.parse(kind===2?'234'+A:'123'+A),M.parse(kind===0?'555z':kind===1?'789'+A:'567'+B)];
    const river=shuffle(M.parse(kind===2?'19'+B+'91'+C+'1234z':'189'+B+'269'+C+'1234z'));
    if(hard)river.splice(4,0,a*9+3);
    const body='<p>West seat · Exposed groups</p><div class="read-groups">'+melds.map(g=>strip(g)).join('')+'</div><p>Discards in order</p>'+strip(river);
    const why=infer({melds,river},29,27)+' These are possible routes. Calls cannot reveal the exact wait.';
    if(mode==='suit')return ['Which suit looks most dangerous for a flush?',body,suits[a],suits[b],suits[c],why];
    const options=['Honitsu','Chinitsu','Tanyao'];
    return [kind===1?'Which highest-value flush is still possible?':'Which route fits these calls?',body,options[kind],...options.filter((_,i)=>i!==kind),why];
  }

  function events(g){
    const r=g.result;
    const opening=r.score?.yaku?.find(y=>y.id==='tenhou'||y.id==='chiihou');
    return [opening&&(opening.id==='tenhou'?'Dealer’s initial hand.':'First uninterrupted self-draw as a non-dealer.'),g.players[0].ippatsu&&'First uninterrupted turn after declaring riichi.',g.replacement&&r.tsumo&&'Replacement draw.',g.rob&&(g.rob==='concealed'?'Concealed kan by an opponent.':'Added kan by an opponent.'),!g.wall.length&&!g.replacement&&'Live wall empty.'].filter(Boolean).join(' ');
  }
  function invalid(s){
    show('Check the declaration','<p>'+(s?.blocked?'Furiten prevents ron. Check all your waits against your discards and any missed wins.':s?'The shape is complete but has no yaku. Dora alone cannot qualify.':'The tile does not complete your hand. Check your groups, pair and special shapes.')+'</p>'+btn('close','Return to the table','primary'));
  }
  function settings(){
    const toggle=(id,title,note)=>'<div class="felt-toggle"><div><b>'+title+'</b><p>'+note+'</p></div><button class="option-toggle" aria-label="'+title+'" aria-pressed="'+!!saved[id]+'" data-action="play-'+id+'">'+(saved[id]?'On':'Off')+'</button></div>';
    return '<section class="panel block dojo-settings"><h2>In-person practice</h2>'+toggle('physical','Physical table','Hide the coach, check each discard for ron, declare your own wins and score before seeing results. Legal group calls still appear.')+toggle('unsorted','Keep deal order','Turn off automatic sorting. New tiles stay on the right.')+act('home','Practice table skills '+icon('arrow'))+'</section>';
  }
  const groups={win:'value',furiten:'reach',manners:'call',read:'defense',suit:'defense',fold:'defense',score:'score'};
  function record(mode,ok){
    const k=groups[mode];
    Ranks.record(k,ok);
    const log=saved.dojo??={};
    log[mode]=[...log[mode]||[],!!ok].slice(-30);
    persist();
  }
  function entry(){
    return '<section class="dojo-entry panel block"><div><div class="eyebrow">道場 · Table practice</div><h2>From the rack to the river</h2><p>Declare a win, read an opponent or practice folding.</p></div><div class="film-tools">'+act('home','Table drills','primary')+btn('sense-home','Shape trainer','text-btn')+btn('mistake-home','Mistake lab','text-btn')+act('read','Read opponents')+act('plan','Weekly plan')+'</div></section>';
  }
  let current;
  function home(){
    go('home',false);
    page.innerHTML='<div class="title"><h1>Table drills</h1>'+btn('go-home','Back to training','text-btn')+'</div>'+[0,3].map(i=>'<h2>'+(i?'Opponent reading':'Physical table')+'</h2><div class="drill-grid">'+Object.keys(modes).slice(i,i+3).map(m=>{
      const log=saved.dojo?.[m]||[];
      return '<section class="panel block"><div class="eyebrow">'+(log.length?log.filter(Boolean).length+' / '+log.length+' recent':'New drill')+'</div><h2>'+modes[m]+'</h2><p>'+({win:'Choose ron, tsumo or no win.',furiten:'Check every wait and missed declaration.',manners:'Calls, turn order and handling tiles.',read:'Infer possible yaku from exposed groups.',suit:'Spot the suit an opponent may be collecting.',fold:'Find a safe discard against late threats.'})[m]+'</p>'+act(m,'Practice '+icon('arrow'),'primary')+'</section>';
    }).join('')+'</div>').join('')+'<p>For manual scoring after a win, enable Physical table in Play.</p>'+btn('go-play','Play & learn','text-btn');
  }
  function generate(mode){
    if(mode==='manners'){const [title,...rest]=pick(manners);return [title,'',...rest];}
    if(mode==='win'||mode==='furiten')return recognition(mode);
    return reading(mode);
  }
  function exercise(mode){
    const [prompt,body,answer,b,c,why]=generate(mode);
    current={mode,answer,why,choices:shuffle([answer,b,c])};
    go('home',false);
    page.innerHTML='<div class="title"><h1>'+modes[mode]+'</h1>'+act('home','All table drills')+'</div><section class="panel block session"><h2>'+prompt+'</h2>'+body+'<div id="dojo-answers" class="film-tools">'+current.choices.map((v,i)=>act('pick'+i,v,'primary')).join('')+'</div><div id="dojo-feedback" aria-live="polite"></div></section>';
  }
  function handle(a){
    if(a==='full')return full();
    if(a==='home')return home();
    if(a==='plan'){progressTab='plan';return go('stats');}
    if(a.startsWith('ladder'))return launch(a.slice(6));
    if(Object.hasOwn(modes,a))return exercise(a);
    if(!current||current.done||!a.startsWith('pick'))return;
    const {answer,mode,choices,why}=current,choice=choices[Number(a.slice(4))],ok=choice===answer;
    current.done=true;
    record(mode,ok);
    $('dojo-answers').innerHTML='<p>Your answer · '+choice+'</p>';
    $('dojo-feedback').innerHTML='<h2>'+(ok?'Correct':'Review')+' · '+answer+'</h2><p>'+why+'</p>'+act(mode,'Next question','primary');
  }

  const keys=['speed','defense','value','call','reach','final','score'];
  const short=['Speed','Defense','Value','Calls','Riichi','Awareness','Scoring'];
  function profile(){
    const data=Advanced.profile();
    for(const d of data){
      for(const [topic,k] of Object.entries(Ranks.topics)){
        if(d.k!==k||k==='score')continue;
        const stat=saved.stats[topic];
        if(stat){d.right+=stat.right;d.total+=stat.total;}
      }
      for(const [mode,k] of Object.entries(groups)){
        if(d.k!==k)continue;
        const log=saved.dojo?.[mode]||[];
        d.total+=log.length;d.right+=log.filter(Boolean).length;
      }
      const recent=(saved.practiceLog||[]).filter(r=>r.k===d.k).slice(-12);
      d.priority=(d.total-d.right+1)/(d.total+2)+Math.min(.35,d.flags*.08);
      if(recent.length>=4)d.priority=.5*d.priority+.5*recent.filter(r=>!r.ok).length/recent.length;
    }
    return data.sort((a,b)=>b.priority-a.priority);
  }
  function week(){
    const {week}=Profiles.totals(saved.activity||{},day());
    if(saved.schedule?.start===week[0])return saved.schedule;
    const focus=profile().map(d=>d.k);
    return {start:week[0],skills:[0,1,2,0,3,1,4].map(i=>focus[i]),done:Array(7).fill(0)};
  }
  function track(k,ok){
    if(!keys.includes(k))return;
    const plan=saved.schedule=week();
    const i=plan.skills.findIndex((s,i)=>s===k&&plan.done[i]<5);
    if(i>=0)plan.done[i]++;
    saved.practiceLog=[...saved.practiceLog||[],{k,ok:!!ok,date:day()}].slice(-500);
  }
  function radar(data){
    const point=(i,r)=>[173+r*Math.sin(i*Math.PI*2/7),146-r*Math.cos(i*Math.PI*2/7)];
    const shape=f=>keys.map((k,i)=>point(i,f(k)).join(',')).join(' ');
    const stats=keys.map(k=>data.find(d=>d.k===k));
    const rate=d=>d.total?Math.round(100*d.right/d.total):null;
    return '<svg class="radar" viewBox="0 0 346 294" role="img" aria-label="Skill accuracy, from zero in the center to 100 percent at the edge">'+
      [25,50,75,100].map(r=>'<polygon fill="none" stroke="currentColor" opacity=".18" points="'+shape(()=>r)+'"/>').join('')+
      keys.map((k,i)=>{const [x,y]=point(i,100),[tx,ty]=point(i,128);return '<path d="M173 146 L'+x+' '+y+'" stroke="currentColor" opacity=".17"/><text x="'+tx+'" y="'+ty+'" text-anchor="middle" fill="currentColor" font-size="12">'+short[i]+'</text>';}).join('')+
      '<polygon fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="2.5" points="'+shape(k=>rate(data.find(d=>d.k===k))||0)+'"/></svg>'+
      stats.map((d,i)=>'<div class="result-row">'+short[i]+'<b>'+(d.total?rate(d)+'% · '+d.right+'/'+d.total:'No samples')+'</b></div>').join('');
  }
  function graph(title,series,empty){
    return '<section class="panel block"><h3>'+title+'</h3>'+(series.length?'<div class="trend-bars">'+series.map(([label,value])=>'<div title="'+label+' · '+value+'%"><span>'+value+'%</span><i style="height:'+Math.max(2,value)+'%"></i><small>'+label+'</small></div>').join('')+'</div><small>Oldest to newest · Up to ten samples</small>':'<p>'+empty+'</p>')+'</section>';
  }
  function plan(){
    const p=week(),goal=saved.weeklyGoal||3,stats=profile(),matches=(saved.results||[]).slice(-100);
    const blocks=[];
    for(let i=0;i<matches.length;i+=10){
      const block=matches.slice(i,i+10);
      blocks.push([(i+1)+'–'+(i+block.length),Math.round(100*block.filter(h=>h.deal).length/block.length)]);
    }
    const sessions=saved.sessions.slice(0,10).reverse().map(s=>[s.day.slice(5),Math.round(100*s.right/s.total)]);
    return '<div class="columns plan"><section class="panel block"><div class="eyebrow">Week of '+p.start+'</div><h2>Your training plan</h2><p>Five graded answers per session. Work in any order. The plan uses your weekly goal and prioritizes missed skills, recent answers and match flags. It locks on your first answer each week.</p>'+
      p.skills.slice(0,goal).map((k,i)=>'<div class="plan-task"><span>'+(i+1)+'</span><div><b>'+Advanced.labels[k]+'</b><br><small>'+p.done[i]+' / 5 answers</small></div>'+btn('advanced-'+k,p.done[i]>=5?'Complete ✓':'Train','text-btn')+'</div>').join('')+
      '<h3>Current focus</h3><p>'+Advanced.tips[stats[0].k]+'</p>'+act('home','Try table drills')+
      '</section><section class="panel block"><h2>Skill accuracy</h2>'+radar(stats)+'<small>Includes drill totals, recent challenges, table exercises and the last 20 hands. Empty axes have no samples.</small></section></div>'+
      '<div class="columns plan">'+graph('Accuracy by drill session',sessions,'Complete a drill session to plot your accuracy.')+graph('Deal-in rate by hand group',blocks,'Finish a hand to track deal-ins. Each group covers up to ten hands.')+'</div>'+ladder();
  }
  const trials=[
    ['Quick currents',4,1,[3,3,1],'Top two against fast opponents'],
    ['Stone garden',4,2,[2,2,4],'First against defensive and value players'],
    ['South wind',8,3,[1,4,3],'First in an Expert East–South match']
  ];
  function ladder(){
    const l=saved.league||{tier:0,marks:0,games:0},busy=!!saved.match;
    return '<section class="panel block dojo-league"><div class="eyebrow">Local bot ladder · '+l.games+' matches</div><h2>'+Match.levels[l.tier]+' · '+l.marks+' / 4 marks</h2>'+
      '<p>Play East without hints. First earns two marks, second earns one, third holds and fourth loses one. Four marks promote you and unlock a challenge. Your tier is permanent.</p>'+
      (busy?'<p>Finish or leave the current match to start another from the Play lobby.</p>':act('ladder','Play ranked East','primary'))+
      '<h3>Challenge matches</h3>'+trials.map(([name,,,styles,desc],i)=>'<div class="plan-task"><div><b>'+name+'</b><br><small>'+desc+'</small></div>'+
      (l.tier<=i?'<small>Reach '+Match.levels[i+1]+'</small>':busy?'<small>Unlocked</small>':act('ladder'+i,l.cleared?.[i]?'Replay ✓':'Start challenge'))+'</div>').join('')+'</section>';
  }
  function launch(id){
    if(saved.match)return;
    const l=saved.league??={tier:0,marks:0,games:0,cleared:[]};
    if(id!==''&&(!trials[id]||Number(id)>=l.tier))return;
    const [name,length,difficulty,styles]=id===''?['Ranked East',4,l.tier,[0,1,2]]:trials[id];
    const g=saved.match=Match.create(length,Math.random,true,difficulty,styles,!!saved.unsorted);
    g.league={name,id};g.physical=!!saved.physical;
    persist();go('play');
  }
  function settle(g){
    if(!g?.league||!g.result?.end||g.league.outcome)return;
    const l=saved.league,place=Match.order(g).indexOf(0)+1,id=g.league.id;
    if(id!==''){
      const clear=place<=(id==='0'?2:1);
      if(clear)l.cleared[id]=true;
      g.league.outcome=clear?'Challenge cleared':'Challenge missed';
    }else{
      l.games++;
      const before=l.marks;
      l.marks=Math.min(4,Math.max(0,before+[0,2,1,0,-1][place]));
      if(l.marks===4&&l.tier<3){
        l.tier++;l.marks=0;
        g.league.outcome='Promoted to '+Match.levels[l.tier]+' · Unlocked '+trials[l.tier-1][0];
      }else g.league.outcome=Match.levels[l.tier]+' · '+l.marks+' / 4 marks';
    }
  }

  let focused=false;
  function syncFocus(on){
    focused=on;
    document.documentElement.classList.toggle('table-focus',on);
    const b=$('focus-toggle');
    if(b){b.textContent=on?'Exit fullscreen':'Fullscreen';b.setAttribute('aria-pressed',String(on));}
  }
  function exitFocus(){
    if(!focused)return;
    syncFocus(false);
    if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
  }
  function full(){
    if(focused)return exitFocus();
    syncFocus(true);
    window.scrollTo(0,0);
    document.documentElement.requestFullscreen?.().catch(()=>{});
  }
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)syncFocus(false);});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&focused&&!modal.open&&!lookupPanel.open&&!e.defaultPrevented)exitFocus();
  });
  function tools(){
    return '<button class="text-btn" data-action="go-learn">Reference</button><button id="focus-toggle" aria-pressed="'+focused+'" data-action="dojo-full" class="text-btn">'+(focused?'Exit fullscreen':'Fullscreen')+'</button>';
  }

  return {handle,entry,invalid,settings,checks,count,events,record,tools,exitFocus,ladder,plan,track,settle,generate,observe,infer,feed};
})();
