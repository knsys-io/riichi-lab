const WWYD=(()=>{
  const banks=[...PuzzleBank,null,...(typeof CommunityBank==='undefined'?[]:CommunityBank)];
  const labels=['Tile Efficiency','Riichi Book I','Unlimited','Uzaku','Nanikiru','/mjg/'];
  const total=banks.filter(Boolean).flat().length;
  const summary=()=>Object.values(saved.puzzleMarks||{}).filter(Boolean).length+' / '+total+' solved';
  const action=(id,t,cls='text-btn')=>btn('wwyd-'+id,t,cls);
  const kind=q=>q.calls?'Call':q.kan?'Kan':q.riichi?'Riichi':q.answer==='?'?'Waits':q.answer==='+'?'Improving draws':'Discard';
  const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  function prose(parts){
    if(Array.isArray(parts)){
      if(parts.length&&parts.every(t=>typeof t==='string'&&/^(?:[0-9][mps]|[1-7]z)$/.test(t)))
        return '<span class="ww-tiles">'+tiles(M.parse(parts.join('')))+'</span>';
      return parts.map(prose).join('');
    }
    return ['<g>','<b>'].includes(parts)?'':escape(parts).replaceAll('\n','<br>');
  }
  const link=(url,title)=>'<a href="'+url+'" rel="noopener noreferrer" target="_blank">'+title+' ↗</a>';
  const repo='https://github.com/Sevoii/wwyd-bot',mjg='https://github.com/vg-mjg/mjg-repo/blob/master/wwyd/wwyd.json';
  function benchmark(){
    const groups=Object.entries(BenchData.groups);
    show('Coach benchmark','<p>'+ (BenchData.total-BenchData.excluded)+' comparable discards across '+BenchData.total+' exercises. Wait lists, draw counts, calls and kan decisions are excluded. Riichi problems compare the cut only.</p>'+
      '<details><summary>Independent wait check · 500 hands</summary><p>4,879 discard choices checked against separate complete-hand enumeration. No discrepancies in tenpai, wait tiles, remaining copies or discard furiten. Efficiency found the widest ready wait in all 500 hands. Balanced chose it 492 times, favored higher payments seven times and rebuilt once.</p><p>This tests closed hands near tenpai. It does not establish strategy strength. Close scores are less than 1.5 coach units apart.</p></details>'+
      '<p>Open a row to practice a disagreement. The first tile is the coach pick, the second is the reference. The solution stays hidden in practice until grading.</p>'+
      groups.map(([name,g])=>'<details class="bench-row"><summary>'+name+' · '+g.right+' / '+g.n+' agree ('+Math.round(g.right/g.n*100)+'%)</summary>'+
        (g.missing?'<p>'+g.missing+' additional cases omitted because the model did not simulate the coach’s cut.</p>':'')+
        '<div class="bench-list">'+g.diffs.map(([bank,j,id,cut,key,why])=>action('case'+bank+'_'+j,id+' · '+cut+' / '+key+' · '+why)).join('')+'</div></details>').join('')+
      '<p>Riichi Book I uses trainer efficiency targets. Simulation rows compare the highest mean points among tested cuts and overlap with puzzle rows. Engine 4.0 adds a third-draw shape search for close two-shanten choices and adjusts risk for final placement. It uses a blend calibrated on 843 Uzaku and Nanikiru examples. These collections include fitting examples. Agreement alone cannot measure playing strength.</p>');
  }
  function credits(){
    return '<details class="panel block ww-credits"><summary>Sources and credits</summary><p>'+
      link(repo,'Sevoii’s WWYD bot')+' · '+link(mjg,'/mjg/ Uzaku collection')+' · '+link('books/wwyd-license.md','PolyForm Noncommercial license')+'</p>'+
      '<p>Uzaku problems from the /mjg/ community. Zihao Huang added source references. Hue edited and proofread Nanikiru. Navitas, Hue and Fumsa advised on the problems.</p>'+
      '<p>NAGA simulations contributed by Atlas, Kodomius, Navitas, zarile and others. Epsilon Prism simulations by Alec. PyStyle estimates are from the bot dataset.</p>'+
      '<p>Matching /mjg/ records appear under Uzaku with their original dates. The /mjg/ tab contains additional positions and variants.</p></details>';
  }
  function commentary(){
    if(!q.comment)return '';
    const source=q.py?link(repo,'WWYD bot')+' · '+q.id:link(mjg,'/mjg/')+' · '+q.id;
    return '<div class="ww-comment"><b>Source explanation</b><p>'+prose(q.comment)+'</p><small>'+source+
      (q.dates?' · '+link(mjg,'/mjg/')+' '+q.dates.join(', '):'')+'</small></div>';
  }
  function simulations(){
    if(!q.ep)return '';
    const pc=n=>(100*n).toFixed(1)+'%';
    const choice=M.code(picks[0]),answers=solution.answers.map(M.code);
    function grid(title,rows,columns,render,caption,open=false){
      const ordered=rows.map(([t,...rest])=>[M.modelCode(t),...rest]).sort((a,b)=>b[1]-a[1]);
      return '<details class="ww-model" '+(open?'open':'')+'><summary>'+title+' · '+ordered[0][0]+' leads by points</summary><div class="lookup lookup-scroll"><table><thead><tr><th>Cut</th>'+
        columns.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
        ordered.map(([id,...values])=>'<tr class="'+(id===choice?'lookup-hit':'')+'"><th>'+escape(id)+(answers.includes(id)?' ✓':'')+(id===choice?' · You':'')+'</th>'+
          render(...values).map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><small>'+caption+
        (rows.some(r=>M.modelCode(r[0])===choice)?'':' Your cut was not evaluated here.')+'</small></details>';
    }
    return '<div class="ww-models"><h3>Simulation comparison</h3><p>✓ marks the source answer. Each model uses its own assumptions. Small differences can be sampling noise.</p>'+
      grid('Epsilon Prism v760',q.ep,['Mean pts','Win','Deal-in','Trials'],(v,w,n,d)=>[number(Math.round(v)),pc(w),pc(d),number(n)],'Starts on turn 1. Only the listed cuts were simulated.',!saved.compact)+
      (q.naga?grid('NAGA',q.naga,['Mean pts','Win','Trials'],(v,w,n)=>[number(Math.round(v)),pc(w),number(n)],'Starts in East 1 on turn 1. '+link(q.url,'View NAGA report')):'')+
      grid('PyStyle',q.py,['Value','Win','Tenpai','Copies'],(v,w,t,c)=>[number(Math.round(v)),pc(w),pc(t),c],'Estimates supplied with the puzzle. Copies count immediate improving draws.')+'</div>';
  }
  function contrast(target,rival){
    const diff=Decision.backfire(rival,target);
    if(!diff||!diff.loss&&!diff.gain)return '';
    const describe=(a,b,list,count)=>'<p>Cutting <b>'+M.code(a.tile)+'</b> gives up '+count+' improving '+(count===1?'copy':'copies')+' compared with '+M.code(b.tile)+' · '+
      list.map(d=>'<span class="ww-draw">'+tile(d.tile)+M.code(d.tile)+' × '+d.left+'</span>').join(' ')+'</p>';
    return '<section class="ww-back"><b>Backfire · '+M.code(target.tile)+' vs '+M.code(rival.tile)+'</b>'+
      (diff.loss?describe(rival,target,diff.lost,diff.loss):'')+(diff.gain?describe(target,rival,diff.gained,diff.gain):'')+
      (!diff.gain||!diff.loss?'<small>The narrower choice adds no new improving draws.</small>':'')+'</section>';
  }
  function summaryOf(report){
    if(!report)return '';
    return '<p><b>'+escape(report.heading)+'</b></p><ul>'+
      report.facts.map(f=>'<li>'+escape(f)+'</li>').join('')+'</ul>';
  }
  function comparison(target,rival){
    if(!rival)return '';
    const info=r=>'<tr><th>'+M.code(r.tile)+'</th><td>'+r.shanten+'</td><td>'+r.ukeire+'</td><td>'+(r.plan.future?.after??'—')+'</td><td>'+r.plan.kept+'</td></tr>';
    const pairs=Decision.orderedBackfire(rival,target);
    const sequences=pairs?'<p>Two consecutive improvements · '+number(pairs.shared)+' ordered tile pairs work for both cuts, '+number(pairs.lost)+' only after cutting '+M.code(target.tile)+' and '+number(pairs.gained)+' only after cutting '+M.code(rival.tile)+'. Counts use physical copies without replacement.</p>':'';
    const report=Decision.comparison(target,rival);
    const detail=summaryOf(report)+contrast(target,rival);
    return '<div class="lookup lookup-scroll"><table><thead><tr><th>Cut</th><th>Shanten</th><th>Copies</th><th>Avg. next copies</th><th>Dora kept</th></tr></thead><tbody>'+
      (report.leader===rival.tile?info(rival)+info(target):info(target)+info(rival))+'</tbody></table></div>'+detail+sequences+Shapes.together(solution.s,target,rival);
  }
  function changeComparison(id){
    if(!graded||!solution.opts)return;
    const target=solution.opts.find(r=>r.tile===solution.answers[0]);
    const rival=solution.opts.find(r=>r.tile===id);
    if(target&&rival&&target!==rival)$('ww-result').innerHTML=comparison(target,rival);
  }
  function comparePanel(target,rival){
    if(!rival)return '';
    const alternatives=solution.opts.filter(r=>r!==target).map(r=>[r.tile,M.code(r.tile)]);
    return '<details class="ww-compare" '+(saved.compact?'':'open')+'><summary>Compare discards</summary><div class="film-tools">'+selectBox('ww-compare','Compare '+M.code(target.tile)+' with',alternatives,rival.tile)+
      '</div><div id="ww-result" aria-live="polite">'+comparison(target,rival)+'</div></details>';
  }
  function prohibited(t){
    if(!q.calls||callIndex<0)return false;
    const [type,used]=q.calls[callIndex],x=M.base(M.parse(q.draw)[0]);
    const others=M.parse(used.join('')).map(M.base);
    return M.base(t)===x||type==='chii'&&(
      (Math.min(...others)>x&&x%9<=5&&M.base(t)===x+3)||
      (Math.max(...others)<x&&x%9>=3&&M.base(t)===x-3));
  }
  let callIndex=-1,mode='discard';
  const callName=([type,used])=>type==='skip'?'Pass':({pon:'Pon',chii:'Chi',kan:'Kan'})[type]+' with '+used.join(' + ');
  function available(){
    const hand=solution.s.hand.slice();
    if(q.calls&&callIndex>=0)for(const t of M.parse(q.calls[callIndex][1].join('')))hand.splice(hand.indexOf(t),1);
    return hand;
  }
  function needsCut(){
    return q.calls?['pon','chii'].includes(q.calls[callIndex]?.[0]):mode!=='kan';
  }
  const ready=()=>q.calls&&callIndex<0?false:!needsCut()||picks.length>0;
  function moveLabel(actual){
    const type=actual?q.action:mode;
    const cut=actual?solution.answers.map(M.code).join(' or '):picks.map(M.code).join(', ');
    if(q.calls)return callName(q.calls[actual?q.correct:callIndex])+(cut?' then cut '+cut:'');
    if(type==='kan')return 'Kan '+q.kan;
    return (type==='riichi'?'Riichi on ':q.action?'Discard ':'')+cut;
  }
  function options(){
    if(!q.action||graded)return '';
    const chip=(id,label,on)=>action('move'+id,label,on?'primary':'text-btn');
    return '<div class="film-tools ww-actions">'+(q.calls?q.calls.map((c,i)=>chip(i,callName(c),i===callIndex)).join(''):
      chip('discard','Discard',mode==='discard')+(q.riichi?chip('riichi','Riichi',mode==='riichi'):'')+
      (q.kan?chip('kan','Kan '+q.kan,mode==='kan'):''))+'</div>';
  }
  const detail={'04A':'West seat · Turn 2','17A':'West seat · Turn 1','53A':'East seat · Turn 11','62A':'Turn 4','77A':'Turn 5','80A':'Any win puts you first','80B':'Any win puts you first'};
  function table(q){
    return {hand:M.parse(q.h),melds:q.meld?[M.parse(q.meld).sort(M.compare)]:[],indicators:M.parse(q.ind||''),seat:q.seat?27+'ESWN'.indexOf(q.seat):q.id==='53A'?27:29,round:q.round==='South 4'?28:27,
      remaining:q.turn?70-4*(q.turn-1)-'ESWN'.indexOf(q.seat)-1:undefined,concealedKans:q.closed?[0]:[],
      allowComplete:!!q.comment,own:q.context?.includes(' is in your discard pile.')?M.parse('4p'):[],extra:[],opponents:seats.map(()=>river(''))};
  }
  function solve(q){
    const s=table(q);
    if(q.calls)return {s,answers:M.parse(q.answer)};
    if(q.action||kind(q)==='Discard'){
      const opts=M.rank(Decision.evaluate(s),'Efficiency',false),fast=opts[0];
      const answers=q.answer==='='?opts.filter(a=>a.shanten===fast.shanten&&a.ukeire===fast.ukeire).map(a=>a.tile):M.parse(q.answer);
      return {s,opts,answers,fast};
    }
    const used=M.counts(s.hand.concat(s.melds.flat())),c=M.counts(s.hand),fixed=M.counts(s.melds.flat());
    const steps=()=>M.distance(c,s.melds.length,fixed),before=steps();
    const answers=M.types.filter(t=>{
      if(used[t]>=4)return false;
      c[t]++;const hit=steps()<before;c[t]--;return hit;
    });
    return {s,answers,before,copies:answers.reduce((n,t)=>n+4-used[t],0)};
  }
  let book=0,index=0,q,solution,picks=[],graded=false,correct=false;
  const marks=()=>saved.puzzleMarks??={};
  // Give Unlimited one turn per rotation, just like each finite collection.
  let mixed=false,rotation=[],remaining=[];
  function draw(pool){
    return pool.splice(Math.floor(Math.random()*pool.length),1)[0];
  }
  function randomProblem(){
    if(!rotation.length)rotation=banks.map((bank,b)=>b).filter(b=>b===2||banks[b]?.length);
    const b=draw(rotation.length>1?rotation.filter(n=>n!==book):rotation.slice());
    rotation.splice(rotation.indexOf(b),1);
    if(b===2)return open(b,0,true);
    if(!remaining[b]?.length)remaining[b]=banks[b].map((_,i)=>i);
    return open(b,draw(remaining[b]),true);
  }
  function open(b,i,random=false){
    mixed=random;
    if(view!=='home')go('home');
    book=b;
    if(b===2){
      const drill=Practice.fresh(saved,'efficiency',Math.random,Math.floor(Math.random()*100000),new Set());
      q={id:'Fresh hand',h:format(drill.choices),answer:'='};
    }else{
      index=i??saved.puzzleIndex?.[book]??0;
      q=banks[book][index];
      (saved.puzzleIndex??={})[book]=index;
    }
    saved.puzzleBook=book;persist();
    mode="discard";callIndex=-1;solution=solve(q);picks=[];graded=false;paint();window.scrollTo(0,0);
  }
  function check(){
    if(graded||!ready())return;
    graded=true;
    const {answers,opts}=solution;
    correct=q.action?(q.calls?callIndex===q.correct:mode===q.action)&&(!needsCut()||answers.includes(picks[0])):opts?answers.includes(picks[0]):answers.length===picks.length&&answers.every(t=>picks.includes(t));
    if(book!==2)marks()[q.id]=correct;
    const st=saved.wwydStats??={attempts:0,right:0,streak:0};
    solution.skill=q.calls?'call':q.riichi?'reach':'speed';
    solution.promotion=Ranks.record(solution.skill,correct);
    st.attempts++;st.right+=Number(correct);st.streak=correct?st.streak+1:0;
    persist();paint();
  }
  function feedback(){
    const {answers,opts,fast,before,copies}=solution;
    const source=book>=2?'':'<p><a target="_blank" rel="noopener" href="books/'+(book?'riichi':'efficiency')+'.pdf#page='+(book?q.page-54:q.page)+'">Read the source · Original PDF page '+q.page+' ↗</a></p>';
    const answer=q.action?moveLabel(true):answers.map(M.code).join(opts?' or ':', ');
    const head='<h3>'+(correct?'Correct':'Review this choice')+' · '+answer+'</h3>';
    const mine=q.action?'<p>Your move · '+moveLabel(false)+'</p>':'';
    if(q.calls||q.action==='kan'||mode==='kan')return head+mine+commentary();
    if(!opts)return head+strip(answers)+'<p>'+answers.length+' ranks · '+copies+' unseen copies. '+(before?'Each lowers shanten from '+before+' to '+(before-1)+'.':'Each completes a winning shape. Check yaku and furiten separately.')+'</p>'+source;
    const picked=opts.find(a=>a.tile===picks[0]),target=opts.find(a=>a.tile===answers[0]),balanced=M.rank(opts,'Balanced',false)[0];
    const line=(label,r)=>'<p><b>'+label+' · '+M.code(r.tile)+'</b> · '+progress(r)+' · '+r.ukeire+' improving copies'+(r.plan.future?' · '+r.plan.future.after+' follow-up copies':'')+(r.bonus?' · Loses '+r.bonus+' dora':'')+'</p>';
    const rival=picked!==target?picked:balanced!==target?balanced:M.rank(opts,'Balanced',false).find(r=>r!==target&&r.shanten===target.shanten)??opts.find(r=>r!==target);
    const explanation=q.id==='02A'?'Keep all five blocks. Removing the spare 4p leaves 234p complete. With 779p, an 8p draw completes 789p and leaves a spare 7p. Cutting 9p makes tanyao easier but loses all four 8p draws.':q.comment?'':q.id==='05A'?'This problem compares two strategies. Cutting from 23m trims a block. Cutting 7m keeps six candidates for longer.':
      book===0&&target.shanten>fast.shanten?'The book gives up immediate progress here. Look at possible upgrades, yaku and the quality of your eventual wait.':
      book===0&&target.ukeire<fast.ukeire?'The book accepts fewer immediate draws. Compare the shapes left after improving and read the source for the author’s reasoning.':
      target.shanten===fast.shanten&&target.ukeire===fast.ukeire?'This choice minimizes shanten and keeps the widest immediate acceptance.':
      'The source cut leaves '+target.shanten+' shanten and '+target.ukeire+' improving copies. The fastest cut, '+M.code(fast.tile)+', leaves '+fast.shanten+' shanten and '+fast.ukeire+' improving copies.';
    const agrees=answers.includes(balanced.tile);
    const report=Decision.comparison(balanced,balanced===target?rival:target);
    const verdict=agrees?'agrees on the cut':report.tied?'tied with '+M.code(target.tile):report.gap<1.5?'close alternative':'different cut';
    const reports=[['NAGA',q.naga],['Epsilon Prism',q.ep]].flatMap(([name,rows])=>{
      if(!rows?.length)return [];
      const lead=rows.reduce((a,b)=>a[1]>=b[1]?a:b),ours=rows.find(r=>M.modelCode(r[0])===M.code(balanced.tile));
      if(ours?.[1]===lead[1])return [];
      return ['<p>'+name+' favors '+escape(lead[0])+' by mean points. '+(ours?'The coach cut trails by '+number(Math.round(lead[1]-ours[1]))+' mean points. '+(lead[2]<ours[2]?'It wins less often, so the advantage comes from the point outcomes.':'The published top cut also wins at least as often.'):'The coach cut was not tested in this report.')+'</p>'];
    }).join('');
    const debate=!agrees||reports?'<details><summary>Where the recommendations differ</summary>'+(!agrees?'<p>Source · '+M.code(target.tile)+' · Coach · '+M.code(balanced.tile)+'</p>'+summaryOf(report)+contrast(target,balanced):'')+reports+'<small>Published trials use different assumptions. Small mean differences may be noise.</small></details>':'';
    return head+mine+commentary()+debate+(explanation?'<p>'+explanation+'</p>':'')+
      comparePanel(target,rival)+line('Your cut',picked)+(picked===target?'':line(q.comment?'Source':book===0?'Book':'Efficiency',target))+
      (fast!==target&&fast!==picked&&fast.ukeire!==target.ukeire?line('Fastest',fast):'')+
      '<p>After cutting '+M.code(target.tile)+', improves on '+(target.draws.map(d=>M.code(d.tile)+' × '+d.left).join(', ')||'no unseen tiles')+'.</p>'+
      '<details><summary>Balanced coach · '+M.code(balanced.tile)+' · '+verdict+'</summary>'+summaryOf(report)+'<small>'+Decision.confidence(opts)+'</small>'+forecast(balanced)+'</details>'+simulations()+
      source+action('simulation','Simulation Lab')+action('future','Compare future draws')+action('blocks','Explore hand shapes')+action('analyze','Compare in analyzer');
  }
  function paint(){
    const {s,answers,opts}=solution,bank=banks[book],st=saved.wwydStats||{};
    const wrong=bank?.filter(x=>marks()[x.id]===false)||[];
    const pick=t=>'<button aria-label="'+M.name(t)+'" aria-pressed="'+picks.includes(t)+'" class="'+
      (graded?(answers.includes(t)?'correct':picks.includes(t)?'wrong':'dim'):picks.includes(t)?'chosen':'')+
      '" data-action="wwyd-tile'+t+'" '+(graded||prohibited(t)?'disabled':'')+'>'+tile(t)+'</button>';
    const title=q.calls?'Would you call?':q.action?'What would you do?':opts?'What would you discard?':q.answer==='?'?'Find every winning shape':'Which draws lower shanten?';
    const prompt=q.calls?'Choose a call or pass. After chi or pon, choose your discard. Kuikae discards are disabled.':q.comment?'Choose the source’s recommended move. Simulation results are shown after grading when available.':opts?(book===0?'Choose the book’s recommended discard. Parenthesized alternatives also count.':'Minimize shanten, then maximize immediate ukeire. Ties count.'):'Select all matching ranks, then check your answer. Count red fives as fives.';
    page.innerHTML=`<div class="session study">
      <div class="section-title">${btn('go-home',icon('back')+'Training','text-btn')}<span>${summary()} · Streak ${st.streak||0}</span></div>
      <div class="switch bot-level ww-tabs">${labels.map((l,i)=>action('book'+i,l,i===book?'on':'')).join('')}</div>
      <div class="film-tools puzzle-index">
        ${action('random',icon('shuffle')+(mixed?'Stop randomizing':'Randomize all'),mixed?'primary':'text-btn')}
        ${mixed?'<span>All sources · '+rotation.length+' left in rotation</span>':''}
        ${bank?''+selectBox('puzzle-jump','Problem',bank.map((a,j)=>[j,(marks()[a.id]===true?'✓ ':marks()[a.id]===false?'↻ ':'')+a.id+' · '+kind(a)+(a.page?' · p. '+a.page:a.naga?' · NAGA':'')]),index)+
        action('shuffle','Shuffle this source')+(wrong.length?action('missed','Retry missed ('+wrong.length+')'):''):''}</div>
      <section class="panel task">
        <div class="question-head"><b>${labels[book]} · ${q.id}</b><span>${bank?(index+1)+' / '+bank.length:'Generated practice'}</span></div>
        <h1>${title}</h1><p>${prompt}</p>
        ${book===1?'<p>Trainer exercise adapted from a book position. Graded on tile shape only.</p>':''}
        ${q.comment?'<p>'+q.round+' · '+['East','South','West','North']['ESWN'.indexOf(q.seat)]+' seat · Turn '+q.turn+(q.context?'<br>'+prose(q.context):'')+'</p>':''}
        ${detail[q.id]?'<p>'+detail[q.id]+'</p>':''}
        ${q.ind||q.meld?'<div class="mini-tiles">'+(q.ind?'Indicator '+tiles(s.indicators):'')+(q.draw?(q.calls?' Offered ':' Draw ')+tiles(M.parse(q.draw)):'')+(q.meld?(q.closed?' Concealed kan ':' Open call ')+tiles(s.melds[0]):'')+'</div>':''}
        ${options()}
        ${q.calls&&(graded||!needsCut())||mode==='kan'?'<div class="felt">'+strip(s.hand)+'</div>':opts||q.calls?'<div class="answers rack felt">'+available().map(pick).join('')+'</div>':'<div class="felt">'+strip(s.hand)+'</div><div class="answers multi">'+M.types.map(pick).join('')+'</div>'}
        ${graded?'<div role="status" class="feedback '+(correct?'':'miss')+'">'+feedback()+Ranks.status(solution.skill,solution.promotion)+'</div>':''}
        <div class="task-foot"><span>${graded?(st.right||0)+' / '+st.attempts+' correct':ready()?(solution.opts||q.calls?moveLabel(false):picks.map(M.code).join(' · ')):q.calls&&callIndex<0?'Choose an action':'Choose a tile'}</span>
        ${!graded&&ready()?action('check','Check answer','primary'):''}
        ${action('next',graded?'Next problem':'Skip',graded?'primary':'text-btn')}</div>
      </section>${action('benchmark','Coach benchmark')}${credits()}</div>`;
  }
  function handle(a){
    if(a==='benchmark')return benchmark();
    if(a.startsWith('case')){modal.close();return open(...a.slice(4).split('_').map(Number));}
    if(a==='simulation'&&graded&&solution.opts)return SimulationLab.practice(solution.s,picks[0],q);
    if(a==='future'&&graded&&solution.opts)return compareDraws(solution.s,solution.opts,solution.opts.find(r=>r.tile===picks[0]));
    if(a==='open')return open(saved.puzzleBook??0);
    if(a.startsWith('book'))return open(Number(a.slice(4)));
    if(a==='blocks'&&graded&&solution.opts){
      const opts=solution.opts,chosen=opts.find(r=>r.tile===picks[0]);
      return Shapes.open(solution.s,opts,chosen,opts.find(r=>r.tile===solution.answers[0]&&r!==chosen));
    }
    if(a==='analyze'){strategy='Balanced';load(solution.s);selected=picks[0];render();return;}
    if(a==='random'){
      if(mixed){mixed=false;return paint();}
      rotation=[];remaining=[];
      if(banks[book])remaining[book]=banks[book].map((_,i)=>i).filter(i=>i!==index);
      return randomProblem();
    }
    if(a==='next'&&mixed)return randomProblem();
    if(a==='next')return open(book,book===2?0:(index+1)%banks[book].length);
    if(a==='shuffle'||a==='missed'){
      const bank=banks[book],pool=bank.filter(x=>a==='missed'?marks()[x.id]===false:!marks()[x.id]&&x!==q);
      const list=pool.length?pool:bank.filter(x=>x!==q);
      return open(book,bank.indexOf(list[Math.floor(Math.random()*list.length)]));
    }
    if(!graded&&a.startsWith('move')){
      if(q.calls)callIndex=Number(a.slice(4));
      else mode=a.slice(4);
      picks=[];return paint();
    }
    if(a==='check')return check();
    if(!graded&&a.startsWith('tile')){
      const t=Number(a.slice(4));
      if(prohibited(t))return;
      if(mode==='riichi'&&!q.riichi.includes(M.code(t)))return show('Riichi unavailable','<p>Choose a discard that leaves this hand in tenpai, or select Discard.</p>');
      picks=solution.opts||q.calls?[t]:picks.includes(t)?picks.filter(x=>x!==t):picks.concat(t);
      paint();
    }
  }
  return {open,handle,solve,summary,changeComparison};
})();


