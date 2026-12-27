const Defense=(()=>{
  const topics=[
    ['Genbutsu','A player cannot ron a rank they discarded. Red and ordinary fives count as the same rank. Check every opponent separately.'],
    ['Suji','A two-sided wait has ends three ranks apart. If one end is in the opponent’s river, furiten protects the other end against that specific wait. Pairs, closed waits and other shapes may still win.'],
    ['Kabe and one chance','Count visible copies in hands, rivers, calls and indicators. Four copies make a wall for sequences needing that rank. Three leave one unaccounted for. Count a claimed tile only once.'],
    ['Sakigiri','Early in a slow hand, consider releasing an isolated central tile before it becomes dangerous. Keep a safe exit when the cost to your hand is small.'],
    ['Betaori','When folding completely, rank safety ahead of your hand shape. With two riichi opponents, check both rivers before using a safe tile.'],
    ['Reading rivers','Repeatedly discarding two suits while showing calls in a third suggests a possible flush. Treat the remaining suit and honors carefully. This is a clue, never proof.']
  ];
  const action=(id,t,c='text-btn')=>btn('defense-'+id,t,c);
  const stat=i=>saved.defense?.[i]||{right:0,total:0};
  const record=(i,ok)=>{
    const s=stat(i);s.total++;s.right+=Number(ok);
    (saved.defense??={})[i]=s;persist();
  };
  const tally=i=>stat(i).right+' / '+stat(i).total;
  function entry(){
    const done=topics.filter((_,i)=>stat(i).right>0).length;
    return `<div class="resume panel play-entry"><div>Defense Academy<p>${done} / 6 topics answered correctly · Push or fold · ${tally('table')} plans matched</p></div>
      <div class="film-tools">${action('home','Lessons') }${action('sim','Push or fold '+icon('arrow'),'primary')}</div></div>`;
  }
  function map(rows,names,opponents,opened=false,scope=''){
    const sorted=rows.slice().sort((a,b)=>M.compare(a.tile,b.tile));
    const body=names.map((name,i)=>'<tr><th scope="row">'+name+(opponents[i].riichi?' ◉':'')+'</th>'+
      sorted.map(r=>{
        const risk=r.risks[i],label=M.label(risk.value);
        const text=M.name(r.tile)+' against '+name+' · '+label+' · '+risk.reason;
        return '<td><button class="heat-'+label+'" title="'+text+'" aria-label="'+text+'" data-rank="'+M.code(r.tile)+'" data-action="defense-why">'+label+'</button></td>';
      }).join('')+'</tr>').join('');
    return `<details class="heat" ${opened||scope&&saved.heat?.[scope]?'open':''}><summary data-scope="${scope}">Danger heatmap · by opponent</summary>
      <div><table><thead><tr><th>◉ Riichi</th>${sorted.map(r=>'<th scope="col">'+tile(r.tile)+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table></div>
      <output aria-live="polite">Select a rating to see the clue.</output>
      <small>Safe applies only to ron by that player. Other labels are estimates, not probabilities.</small></details>`;
  }
  function inspect(cell){
    const map=cell.closest('.heat'),board=map.parentElement;
    map.querySelector('output').textContent=cell.title;
    for(const button of map.querySelectorAll('button'))button.setAttribute('aria-pressed',button===cell);
    for(const tile of board.querySelectorAll('.hand .tile,.my-rack .tile')){
      tile.classList.toggle('heat-focus',tile.dataset.code===cell.dataset.rank);
    }
  }
  if(typeof document!=='undefined')document.addEventListener('toggle',e=>{
    const map=e.target;
    if(!map.isConnected||!map.matches?.('details.heat'))return;
    const scope=map.querySelector('summary').dataset.scope;
    if(scope&&Boolean(saved.heat?.[scope])!==map.open){
      (saved.heat??={})[scope]=map.open;
      persist();
    }
  },true);
  function home(){
    go('home',false);
    page.innerHTML=`<div class="title game-title"><h1>Defense Academy</h1>${btn('go-home','Training','text-btn')}</div>
      <section class="resume panel play-entry"><div>Push or fold<p>Face riichi at a simulated table. Choose a plan and a discard before seeing the coach.</p></div>
      ${action('sim','Play a situation','primary')}</section>
      <div class="formats">${topics.map(([name,text],i)=>`<section class="panel block"><div class="eyebrow">Lesson ${i+1} · ${tally(i)} correct</div><h2>${name}</h2>
      <p>${text}</p>${action('learn'+i,'Practice '+icon('arrow'),'primary')}</section>`).join('')}</div>`;
  }
  function exercise(i,rand=Math.random){
    const n=x=>Math.floor(rand()*x);
    const shuffle=xs=>{for(let j=xs.length-1;j>0;j--){const k=n(j+1);[xs[j],xs[k]]=[xs[k],xs[j]];}return xs;};
    const [a,b,c]=shuffle([0,9,18]),h=27+n(7),flip=n(2),rank=x=>a+(flip?8-x:x);
    const q={i,lines:[],pick:null};
    function set(prompt,lines,answers,why,text=false){
      return Object.assign(q,{prompt,lines,key:answers[0],options:shuffle(answers),why,text});
    }
    if(i===0){
      const x=a+n(9),y=b+n(9),z=c+n(9);
      return set('Which tile is genbutsu against Aki?', [['Aki · Riichi',shuffle([h,x,b+8-(y-b===8?1:0),c+(z-c+4)%9])],['Ren',shuffle([y,z,27+(h-26)%7])]],
        [x,y,z],M.code(x)+' appears in Aki’s discards. Ren’s discards alone do not establish safety against Aki.');
    }
    if(i===1){
      const x=n(3),end=rank(x),other=rank(x+3);
      return set('Which outer tile is protected by suji against a two-sided wait?', [['Aki · Riichi',shuffle([other,h,b+8,c])]],
        [end,b+x,c+8-x],M.code(end)+' and '+M.code(other)+' are the two ends of '+format([rank(x+1),rank(x+2)].sort(M.compare))+'. Aki discarded one end. A different type of wait can still win.');
    }
    if(i===2){
      const t=rank(1+n(2)),count=3+n(2);
      return set('How strong is the sequence clue for '+M.name(rank(0))+'?', [['Visible tiles',shuffle([h,b+n(9),c+n(9),...Array(count).fill(t)])]],
        [count===4?'Kabe':'One chance',count===4?'One chance':'Kabe','No clue'],count+' copies of '+M.code(t)+' are visible. '+(count===4?'That sequence is impossible.':'One copy could still be in an opponent’s hand.')+' A pair wait is still possible.',true);
    }
    if(i===3){
      const t=a+3+n(3);
      return set('Turn '+(2+n(4))+' · No threats yet. Which isolated tile would you release early to keep a safer exit?', [['Isolated tiles',[t,h]],['Visible in rivers',[h,h,b+n(9),c+n(9)]]],
        [t,h],M.code(t)+' can fit several runs later. Two other copies of '+M.code(h)+' are visible, so keep that honor as a lower-risk exit. This assumes similar hand value and no dora.');
    }
    if(i===4){
      const x=a+n(9),y=b+n(9),z=c+n(9);
      return set('Your hand is far from ready. Which tile is genbutsu against both riichi players?', [['Aki · Riichi',shuffle([x,y,h,b+(y-b+2)%9])],['Ren · Riichi',shuffle([z,x,c+(z-c+2)%9,27+(h-26)%7])]],
        [x,y,z],M.code(x)+' is in both rivers. Each other option appears in only one river. Check the third player separately.');
    }
    const run=x=>[a+x,a+x+1,a+x+2];
    return set('Which suit deserves extra caution against this possible flush?', [['Ren · First call',run(n(3))],['Second call',run(4+n(3))],['Discards',shuffle([b,b+4,b+6,c+2,c+5,c+7])]],
      [a,b,c].map(t=>['Characters','Circles','Bamboo'][t/9]),'Both calls are in the same suit, while the other two suits are being discarded. A half flush can also use honors. Check for genbutsu first.',true);
  }
  let quiz,table,serial=0;
  function lesson(i){
    quiz=exercise(i);showQuiz();window.scrollTo(0,0);
  }
  function showQuiz(){
    const {i,key,lines,prompt,text,pick,options,why}=quiz,done=pick!==null,ok=key===pick;
    page.innerHTML=`<div class="session study"><div class="section-title">${action('home','Defense Academy')}<span>${tally(i)} correct</span></div>
      <section class="panel task"><div class="eyebrow">${topics[i][0]}</div><h1>${prompt}</h1>
      ${lines.map(([name,arr])=>'<h3>'+name+'</h3><div class="felt">'+strip(arr)+'</div>').join('')}
      <div class="answers defense-answers">${options.map((x,j)=>'<button class="'+(done?(x===key?'correct':x===pick?'wrong':'dim'):'')+'" data-action="defense-answer'+j+'" '+(done?'disabled':'')+'>'+(text?x:tile(x)+' '+M.code(x))+'</button>').join('')}</div>
      ${done?`<div role="status" class="feedback ${ok?'':'miss'}"><h3>${ok?'Correct':'Review'} · ${text?key:M.name(key)}</h3><p>${why}</p>${Ranks.status('defense',quiz.promotion)}</div>
      <div class="task-foot">${action('learn'+i,'Try another') }${i===5?action('sim','Push or fold','primary'):action('learn'+(i+1),'Next topic','primary')}</div>`:''}</section></div>`;
  }
  const plans=['Push','Cautious','Fold'];
  function judge(g,rows){
    const threats=[1,2,3].filter(i=>g.players[i].riichi);
    const danger=r=>Math.max(...threats.map(i=>r.risks[i-1].value));
    const safe=rows.slice().sort((a,b)=>danger(a)-danger(b)||a.danger-b.danger||b.plan.rating-a.plan.rating)[0];
    const live=rows.filter(r=>!r.plan.dead);
    const attack=M.rank(live.length?live:rows,'Efficiency',true)[0];
    const viable=rows.filter(r=>!r.plan.dead&&r.shanten===attack.shanten&&r.ukeire>=attack.ukeire*.6);
    const careful=viable.slice().sort((a,b)=>danger(a)-danger(b)||b.plan.rating-a.plan.rating)[0];
    const power=attack.plan.wait?.points||attack.plan.future?.points||0;
    const dealer=Match.dealer(g),place=Match.order(g).indexOf(0)+1;
    const protect=g.round===7&&place===1,chase=g.round===7&&place===4;
    const risk=danger(attack),reserve=rows.filter(r=>!danger(r));
    const strength=(attack.shanten===0?4:attack.shanten===1?1:-2)
      +(power>=7700?2:power>=3900?1:0)+(dealer===0?1:0)
      +(attack.shanten===0&&attack.ukeire>=5?1:0)
      -(threats.includes(dealer)?1:0)-(threats.length-1)*2
      -(g.wall.length<17&&attack.shanten>0?2:0)+(chase?2:protect?-2:0);
    let plan=0;
    if(!live.length)plan=2;
    else if(risk>0){
      if(strength<=0&&danger(safe)<risk)plan=2;
      else if(careful&&danger(careful)<risk&&strength<5)plan=1;
      else if(strength<3&&risk>=40&&danger(safe)<risk)plan=2;
    }
    const best=[attack,careful,safe][plan];
    function accepts(r){
      if(plan===2)return danger(r)===danger(safe)&&r.danger<=safe.danger+5;
      return !r.plan.dead&&r.shanten===best.shanten&&r.ukeire>=best.ukeire*.9&&danger(r)<=danger(best);
    }
    return {plan,best,attack,safe,threats,reserve,place,power,accepts,danger,protect,chase};
  }
  function simulate(){
    go('home',false);table=null;
    const id=++serial;
    page.innerHTML='<section class="panel block" id="pressure-deal"><h2>Finding a riichi decision…</h2>'+action('home','Defense Academy')+'</section>';
    let tries=0;
    function deal(){
      if(id!==serial||view!=='home'||!page.innerHTML.includes('id="pressure-deal"'))return;
      const q=Advanced.simulate('pressure');
      if(q){
        const coach=judge(q.g,q.rows);
        if(coach.danger(coach.attack)>coach.danger(coach.safe)||tries>=5){
          table={...q,coach,pick:null,plan:null};paint();return;
        }
      }
      if(++tries<24)return setTimeout(deal,0);
      page.innerHTML='<section class="panel block">No matching table in this batch. '+action('sim','Deal again','primary')+action('home','Lessons')+'</section>';
    }
    setTimeout(deal,0);
  }
  function breakdown(){
    const {g,rows,pick,plan,coach}=table;
    const {best,attack,safe,threats,reserve,place,power,danger,protect,chase}=coach;
    const chosen=rows.find(r=>r.tile===pick);
    const line=(label,r)=>'<tr><th>'+label+'</th><td>'+M.code(r.tile)+'</td><td>'+r.shanten+'</td><td>'+r.ukeire+'</td><td>'+M.label(danger(r))+'</td></tr>';
    const dealer=Match.dealer(g);
    const reason=[
      danger(attack)===0?'The fastest route is already safe against every riichi player.':'The speed line keeps the most improving copies at the lowest live shanten. This hand has enough potential to consider accepting the risk.',
      'The quieter cut lowers danger while keeping the same shanten and at least 60% of the speed line’s improving copies.',
      attack.plan.dead?'There is no live improvement or ordinary win. Protect your score.':'The extra speed does not justify the danger here. Prioritize safety even if it breaks a group.'
    ][coach.plan];
    return `<h2 role="status">${plan===coach.plan?'Plan matched':'Coach · '+plans[coach.plan]}</h2>
      <p>Your plan · ${plans[plan]} · ${M.code(pick)}<br>Suggested · ${plans[coach.plan]} · ${M.code(best.tile)}</p>
      <p>${reason}</p><p>${coach.accepts(chosen)?'Your tile fits the suggested plan.':'Compare your tile with '+M.code(best.tile)+' for the suggested plan.'}</p>
      <table class="advanced-compare"><thead><tr><th>Line</th><th>Cut</th><th>Shanten</th><th>Outs</th><th>Risk</th></tr></thead>
      <tbody>${line('You',chosen)}${line('Coach',best)}${line('Speed',attack)}${line('Safety',safe)}</tbody></table>
      <p>Outs are unseen improving copies. Risk shows the highest estimate among riichi players.</p>
      ${Ranks.status('defense',table.promotion)}
      <h3>Reading the table</h3>
      ${threats.map(i=>'<p>'+Match.roster(g)[i]+(dealer===i?' · Dealer':'')+' · '+M.code(pick)+' · '+chosen.risks[i-1].reason+(pick!==best.tile?'<br>'+M.code(best.tile)+' · '+best.risks[i-1].reason:'')+'</p>').join('')}
      <p>Safe against all riichi players · ${reserve.map(r=>M.code(r.tile)).join(', ')||'None confirmed'}</p>
      <p>${g.wall.length} draws left in the wall · ${Math.floor(g.wall.length/4)} more of yours if nobody calls. ${g.wall.length<17?'Time is short for a hand still building.':''}</p>
      <p>${dealer===0?'Your dealer wins pay more.':threats.includes(dealer)?'Dealing into the dealer can cost more.':'The dealer has not declared riichi.'} Place ${place}. ${protect?'Protect your South 4 lead.':chase?'Last place in South 4 increases the incentive to attack.':''}</p>
      <p>Speed line · ${attack.plan.kept} dora kept · ${power?number(power)+' average points on '+(attack.plan.wait?'ordinary wins':'modeled two-draw self-draw wins'):'No reliable payment estimate'}. Dora alone cannot supply a yaku.</p>
      <details><summary>How the coach decides</summary><p>This is a practice heuristic. It weighs readiness, hand value, wait size, dealer status, multiple threats, time and final-hand placement. It compares attack with safer cuts. It cannot see concealed tiles or calculate exact deal-in odds. Other plans can be reasonable.</p></details>
      <div class="film-tools">${action('sim','Next situation','primary')}${action('home','Lessons')}</div>`;
  }
  function paint(){
    const {g,rows,plan,pick,done,coach}=table,p=g.players[0];
    const name=Match.roster(g);
    const prompt=done?'Suggested · '+plans[coach.plan]+' · '+M.code(coach.best.tile):'Choose a plan and a discard';
    page.innerHTML=`<div class="title game-title"><h1>Push or fold <small>· ${Match.title(g)} · Turn ${p.river.length+1}</small></h1>
      <div>${action('home','Defense Academy')}${action('sim',done?'Next situation':'Skip')}</div></div>
      <div class="match-layout"><section class="mat">
        ${Felt.board(g,prompt+' · Place '+coach.place)}
        <div class="my-rack">${p.hand.map((t,i)=>'<button data-action="defense-tile'+t+'" aria-label="'+M.name(t)+'" class="'+(i===p.hand.length-1?'draw-gap ':'')+(done&&t===coach.best.tile?'coach-cut':pick===t?'lift':'')+'" '+(done?'disabled':'')+'>'+tile(t)+'</button>').join('')}</div>
        ${done?map(rows,name.slice(1),g.players.slice(1),true):`<div class="match-moves">${plans.map((s,i)=>action('plan'+i,s,plan===i?'gold':'ghost')).join('')}
        ${pick!==null&&plan!==null?action('check','Check '+M.code(pick),'gold'):''}</div>`}
      </section><aside class="panel match-coach">${done?breakdown():`<h2>How far would you push?</h2><p>Choose how to respond to riichi, then select a tile.</p>
      <h3>Push</h3><p>Take the fastest route even if it means accepting danger.</p>
      <h3>Cautious</h3><p>Keep your hand moving with a safer discard.</p>
      <h3>Fold</h3><p>Prioritize safety even if you break your hand.</p>
      <p>Plans matched · ${tally('table')}</p>`}</aside></div>`;
  }
  function handle(a){
    if(a==='home')return home();
    if(a==='sim')return simulate();
    if(a.startsWith('learn'))return lesson(Number(a.slice(5)));
    if(a.startsWith('answer')&&quiz&&quiz.pick===null){
      quiz.pick=quiz.options[Number(a.slice(6))];quiz.promotion=Ranks.record('defense',quiz.pick===quiz.key);record(quiz.i,quiz.pick===quiz.key);return showQuiz();
    }
    if(!table||table.done)return;
    if(a.startsWith('plan'))table.plan=Number(a.slice(4));
    else if(a.startsWith('tile'))table.pick=Number(a.slice(4));
    else if(a==='check'&&table.pick!==null&&table.plan!==null){
      table.done=true;
      const ok=table.plan===table.coach.plan;
      const log=((saved.advanced??={}).defense??=[]);
      log.push(ok&&table.coach.accepts(table.rows.find(r=>r.tile===table.pick)));
      table.promotion=Ranks.record('defense',log.at(-1),true);
      if(log.length>20)log.shift();
      record('table',ok);
    }else return;
    paint();
  }
  return {entry,handle,map,inspect,exercise,judge};
})();
