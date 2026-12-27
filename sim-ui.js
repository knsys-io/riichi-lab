const SimulationLab=(()=>{
  let current;
  const label=a=>a.type+(a.tiles?' '+a.tiles.map(M.code).join(' + '):['Pass','Ron','Tsumo'].includes(a.type)?'':' '+M.code(a.tile));
  const signed=v=>(Math.round(v)>0?'+':'')+number(Math.round(v));
  const percent=v=>(100*v).toFixed(1)+'%';
  const seed=j=>(0x41b36d+Math.imul(j,2654435761))>>>0;
  function prepare(g,selected,n,synthetic=false){
    const moves=Simulation.moves(g);
    if(!moves.length)return null;
    const played=n?moves.find(a=>a.type===n.move&&a.tile===n.tile&&String(a.tiles||'')===String(n.used||'')):null;
    const base=played||moves.find(a=>a.tile===selected)||moves[0];
    const preferred=g.phase==='react'?moves.find(a=>a.type!=='Pass'&&Match.callAdvice(g,0,a).yes)||moves.at(-1):moves[0];
    const alt=preferred!==base?preferred:moves.find(a=>a.tile===base.tile&&a!==base)||moves.find(a=>a!==base);
    return {frame:Simulation.publicFrame(g),moves,base,alt,played,preferred,concept:n&&!Report.good(n)?Report.concept(n):null,synthetic};
  }
  function open(g,selected,n,synthetic=false,branchMove=null){
    current=prepare(g,selected,n,synthetic);
    if(!current)return show('Simulation Lab','<p>No decision available.</p>');
    if(branchMove){
      const match=current.moves.find(a=>a.type===branchMove.move&&a.tile===branchMove.tile&&String(a.tiles||'')===String(branchMove.used||''));
      if(match&&match!==current.base)current.alt=match;
    }
    setup();
  }
  function setup(){
    const {moves,base,alt,played,preferred,synthetic}=current;
    current.running=false;
    const options=moves.map((a,i)=>[i,label(a)+(a===played?' · Played':'')+(a===preferred?' · Coach':'')]);
    show('Simulation Lab','<div class="sim-lab"><p>'+(synthetic?'Practice table with estimated wall length, equal initial scores and sampled missing indicators. ':'')+
      'Each move faces the same sampled opponents, live wall and hidden indicators. Scores include payments, deposits and counters through the end of this hand.</p>'+
      '<div class="sim-controls">'+selectBox('sim-base','Baseline',options,moves.indexOf(base))+
      selectBox('sim-alt','Compare with',options.concat([[-1,'All legal moves']]),moves.indexOf(alt))+
      selectBox('sim-size','Deals per move',[32,128,256,512],256)+'</div>'+
      '<div class="film-tools">'+btn('sim-run','Run comparison','primary')+btn('sim-all','Run all moves','text-btn')+'</div>'+
      '<div id="sim-output" aria-live="polite"></div></div>');
    modal.className='wide';
  }
  function output(run,done){
    const {options,results,played,preferred,concept}=run;
    const n=results[0].length;
    if(!n)return;
    const rows=options.map((a,i)=>({a,...Simulation.summarize(results[i],results[0])}));
    const best=rows.slice(1).sort((a,b)=>b.net-a.net)[0];
    const gap=best?Math.round(best.delta):0;
    const signal=best&&n>=32&&Math.abs(best.delta)>best.error;
    const summary=!best?'Only one legal move.':!signal?'No clear point difference yet.':
      (gap>0?label(best.a):label(rows[0].a))+' leads by about '+number(Math.abs(gap))+' points per hand.';
    const title=a=>label(a)+(a===played?' · Played':'')+(a===preferred?' · Coach':'');
    const chips=rows.map((r,i)=>'<tr class="'+(i?'':'lookup-hit')+'"><th>'+title(r.a)+'</th><td>'+signed(r.net)+'</td><td>'+percent(r.win)+'</td><td>'+percent(r.ready)+'</td><td>'+percent(r.deal)+'</td><td>'+r.place.toFixed(2)+'</td><td>'+(i?signed(r.delta)+' ± '+number(Math.round(r.error)):'Baseline')+'</td></tr>').join('');
    const reference=run.reference;
    const models=reference?[['Epsilon Prism',reference.ep],['NAGA',reference.naga]].filter(([,data])=>data):[];
    const compare=models.length?'<h3>Published simulations · '+reference.id+'</h3><p>The published trials start on turn one and compare discards only. Rules and player models differ. A dash means no matching discard was reported.</p><div class="lookup lookup-scroll"><table><thead><tr><th>Move</th><th>Lab net / win</th>'+
      models.map(([name])=>'<th>'+name+' mean / win</th>').join('')+'</tr></thead><tbody>'+
      rows.map(r=>'<tr><th>'+label(r.a)+'</th><td>'+signed(r.net)+' / '+percent(r.win)+'</td>'+
        models.map(([,data])=>{
          const match=r.a.type==='Discard'&&data.find(x=>M.modelCode(x[0])===M.code(r.a.tile));
          return '<td>'+(match?signed(match[1])+' / '+percent(match[2]):'—')+'</td>';
        }).join('')+'</tr>').join('')+'</tbody></table></div>':'';
    const paired=best&&played===rows[0].a?'<p>Estimated cost of your move vs '+label(best.a)+' · '+(signal?number(Math.max(0,gap))+' points':'uncertain')+'.</p>':'';
    const interpretation=played&&rows[0].a===played&&best&&done?'<p>'+(!signal?'The samples cannot separate these decisions. A single deal-in is weak evidence of a mistake.':gap>0?'The alternative scores better across paired deals. Check the trade-off between win rate and deal-in risk.':'The recorded choice leads across these samples, even if the real outcome was disappointing.')+'</p>':'';
    const examples=best?'<details><summary>Inspect paired deals</summary><p>Net point changes on the first 12 deals. Calls can change who receives later draws.</p>'+
      '<div class="lookup lookup-scroll"><table><thead><tr><th>Deal</th><th>'+label(rows[0].a)+'</th><th>'+label(best.a)+'</th><th>Difference</th></tr></thead><tbody>'+
      results[0].slice(0,12).map((x,j)=>{const y=results[options.indexOf(best.a)][j];return '<tr><td>'+(j+1)+'</td><td>'+signed(x.net)+'</td><td>'+signed(y.net)+'</td><td>'+signed(y.net-x.net)+'</td></tr>';}).join('')+'</tbody></table></div></details>':'';
    $('sim-output').innerHTML='<section class="sim-summary"><small>'+n+' paired deals · '+(done?'Complete':'Stopped early')+'</small><h3>'+summary+'</h3>'+paired+interpretation+'</section>'+
      '<div class="lookup lookup-scroll"><table><thead><tr><th>Move</th><th>Net pts</th><th>Win</th><th>Tenpai</th><th>Deal-in</th><th>Places gained</th><th>Δ pts ± margin</th></tr></thead><tbody>'+chips+'</tbody></table></div>'+
      '<p>Tenpai includes wins and hands that reached ready at any point. Places gained compares seat order before and after settlement. The margin is an approximate 95% paired interval around the difference from the baseline.</p>'+
      compare+examples+'<details><summary>How to read these estimates</summary><p>Repeatable samples favor developed hands later in the round and ready shapes after riichi. Fast simulated players use shanten, connections, bonus tiles, style and riichi pressure. They simplify calls, do not declare later kans and do not model every pass. A silent cut can declare later.</p><p>The interval measures sampling noise only. It can miss rare losses. Selecting the strongest of many options can overstate its advantage. A single result cannot prove a move wrong.</p></details>'+
      (concept?'<p>'+Report.concepts[concept][1]+'</p>'+btn(Report.concepts[concept][2],'Practice this skill','primary'):'');
  }
  function handle(action){
    if(!current||!modal.open)return;
    if(action==='stop'){current.running=false;return;}
    if(current.running)return;
    const run=current={...current,running:true};
    const base=run.moves[Number($('sim-base').value)],idx=Number($('sim-alt').value);
    const size=Number($('sim-size').value);
    if(!base||![32,128,256,512].includes(size))return setup();
    const all=action==='all'||idx===-1;
    if(!all&&run.moves[idx]===base){run.running=false;$('sim-output').innerHTML='<p>Choose two different moves.</p>';return;}
    run.options=[base,...(all?run.moves.filter(a=>a!==base):[run.moves[idx]])];
    run.results=run.options.map(()=>[]);
    $('sim-output').innerHTML='<p id="sim-status">Sampling unseen tiles…</p><progress id="sim-meter" max="'+size+'" value="0"></progress>'+btn('sim-stop','Stop and show results','text-btn');
    const controls=modal.querySelectorAll?.('.sim-controls select,.sim-lab .film-tools button')||[];
    controls.forEach(el=>el.disabled=true);
    let board,j=0,temp=[];
    function batch(){
      if(current!==run||!modal.open||!$('sim-meter')){controls.forEach(el=>el.disabled=false);return;}
      try{
        const time=performance.now();
        do{
          if(!board)board=Simulation.deal(run.frame,seed(j));
          temp.push(Simulation.play(board,run.options[temp.length]));
          if(temp.length===run.options.length){
            temp.forEach((x,k)=>run.results[k].push(x));temp=[];board=null;j++;
          }
        }while(j<size&&performance.now()-time<26&&run.running);
        $('sim-meter').value=j;$('sim-status').textContent=j+' / '+size+' deals · '+run.options.length+' moves';
        if(j<size&&run.running)return setTimeout(batch,0);
        if(j>=2)output(run,j===size);
        else $('sim-output').textContent='Stopped before two deals completed.';
      }catch(err){$('sim-output').textContent='Comparison unavailable. '+err.message;}
      run.running=false;controls.forEach(el=>el.disabled=false);
    }
    setTimeout(batch,0);
  }
  function practice(s,pick,reference){
    if(s.extra?.length||s.opponents.some(o=>o.melds?.length))return show('Simulation Lab','<p>This edited hand includes unassigned visible groups. Use a Play recording to simulate a table with opponent calls.</p>');
    const g=Match.create(4,()=>.4,s.aka??s.hand.concat((s.melds||[]).flat(),s.indicators||[],s.own,...s.opponents.map(o=>o.river)).some(M.red));
    const seat=(s.seat??27)-27;
    g.firstDealer=(4-seat)%4;g.turn=0;g.phase='turn';g.called=!!s.called;
    g.round=s.round===28?4:0;g.length=8;
    g.players[0].hand=s.hand.slice();g.players[0].river=s.own.slice();
    g.players[0].melds=s.melds||[];g.players[0].concealedKans=s.concealedKans||[];
    g.players[0].riichi=!!s.riichi;
    s.opponents.forEach((o,i)=>Object.assign(g.players[i+1],{river:o.river,passed:o.passed||[],riichi:!!o.riichi}));
    g.sticks=g.players.filter(p=>p.riichi).length;
    g.players.forEach((p,i)=>{if(p.riichi)g.scores[i]-=1000;});
    const indicators=s.indicators||[];
    g.kans=indicators.length-1;g.dead=[0,0,0,0,...indicators];
    const pool=M.remaining(s).reduce((a,b)=>a+b,0);
    g.wall={length:pool-39-14+indicators.length};
    g.unknown=Math.max(0,g.wall.length-(s.remaining??g.wall.length));g.wall.length-=g.unknown;
    if(g.wall.length<0)return show('Simulation Lab','<p>There are too many visible tiles to seat three opponents.</p>');
    open(g,pick,null,true);
    if(current&&reference?.ep)current.reference=reference;
  }
  function review(ids){
    const run=current={running:true},count=64;
    const hands=(saved.films||[]).flatMap(f=>f.hands);
    const tasks=ids.map(id=>{
      const split=id.lastIndexOf('_'),t=hands.find(h=>h.id===id.slice(0,split)),i=Number(id.slice(split+1));
      const n=t?.notes.find(note=>note.frame===i);
      return n&&{id,t,i,n};
    }).filter(Boolean).sort((a,b)=>Report.severity(b.n)-Report.severity(a.n));
    show('Match simulation','<p>Comparing your recorded moves with the current coach on 64 sampled deals per decision. Positive differences favor the coach. Estimates overlap within a hand, so do not add them together.</p>'+
      '<p id="review-status" role="status"></p><progress id="review-meter" max="'+tasks.length*count+'" value="0"></progress>'+
      btn('sim-stop','Stop','text-btn')+'<div id="review-estimates"></div><small>Approximate 95% paired margins show sampling noise only. Open a move for more trials and model assumptions.</small>');
    modal.className='wide';
    let k=0,job=null;
    const report=[];
    function batch(){
      if(current!==run||!modal.open||!$('review-meter'))return;
      if(!run.running||k===tasks.length){
        $('review-status').textContent=(run.running?'Finished':'Stopped')+' · '+k+' / '+tasks.length+' decisions';
        run.running=false;return;
      }
      const {id,t,i,n}=tasks[k];
      function append(text){
        report.push('<section class="sim-summary"><b>'+t.title+' · Step '+(i+1)+' · '+Report.concepts[Report.concept(n)][0]+'</b><p>'+text+'</p>'+btn('film-compare_'+id,'Inspect this move','text-btn')+'</section>');
        $('review-estimates').innerHTML=report.join('');
        job=null;k++;$('review-meter').value=k*count;
      }
      try{
        if(!job){
          const g=Replay.restore(t,i);
          job={...prepare(g,null,n),a:[],b:[]};
          if(!job.played)append('Recorded action could not be matched.');
          else if(job.played===job.preferred)append('The current coach agrees with your move.');
        }
        if(job){
          const time=performance.now();
          do{
            const board=Simulation.deal(job.frame,seed(job.a.length));
            job.a.push(Simulation.play(board,job.played));job.b.push(Simulation.play(board,job.preferred));
          }while(job.a.length<count&&performance.now()-time<26);
          $('review-meter').value=k*count+job.a.length;
          $('review-status').textContent='Decision '+(k+1)+' of '+tasks.length+' · '+job.a.length+' / '+count+' deals';
          if(job.a.length===count){
            const s=Simulation.summarize(job.b,job.a);
            append(label(job.played)+' → '+label(job.preferred)+' · '+signed(s.delta)+' ± '+number(Math.round(s.error))+' pts · '+
              (Math.abs(s.delta)<=s.error?'Uncertain':s.delta>0?'Coach ahead':'Your move ahead'));
          }
        }
      }catch{append('Simulation unavailable for this recording.');}
      setTimeout(batch,0);
    }
    setTimeout(batch,0);
  }
  return {open,practice,handle,review};
})();
