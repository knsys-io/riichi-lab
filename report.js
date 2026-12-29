// Accuracy is coach agreement on decisions that were actually evaluated.
// A deliberate trade-off receives credit, but missed wins always count.
const Report=(()=>{
  const dimensions={efficient:'Efficiency',pressure:'Push or fold',value:'Hand value',calls:'Calling',reach:'Riichi'};
  const good=n=>['OK','Trade-off'].includes(n.level)&&n.reach!==false&&n.calls!==false;
  const measurable=n=>!!n.actual||typeof n.calls==='boolean'||n.move==='Ron'||n.move==='Tsumo'||n.level!=='OK';
  const percent=(right,total)=>total?Math.round(100*right/total)+'%':'—';
  const concepts={
    win:['Missed wins','Check ron and tsumo before considering a discard.','start-rules'],
    defense:['Push or fold','Check safe tiles before pushing against riichi.','advanced-defense'],
    shanten:['Lost shanten','Find the shortest route to tenpai before comparing value.','start-shanten'],
    waits:['Wait quality','Count live winners and check for furiten.','start-waits'],
    call:['Calling','Name a yaku and your next discard before opening.','advanced-call'],
    reach:['Riichi timing','Compare silent win value, legal outs and the cost of locking in.','advanced-reach'],
    value:['Hand value','Compare scoring routes and the dora each cut retains.','advanced-value'],
    shape:['Block shape','Compare the next wait after an improving draw.','advanced-speed'],
    speed:['Tile efficiency','Count the improving copies each discard gives up.','start-efficiency']
  };
  function concept(n){
    if(n.level==='Blunder'&&/passed a legal ron|declared tsumo/i.test(n.reason||''))return 'win';
    if(n.level==='Risky push')return 'defense';
    if(n.actual?.steps>n.other?.steps)return 'shanten';
    if(n.calls===false)return 'call';
    if(n.reach===false)return 'reach';
    return ({'Review call':'call','Dead wait':'waits',Furiten:'waits','Riichi choice':'reach','Hand value':'value',Dora:'value',Shape:'shape'})[n.level]||'speed';
  }
  // Use only legal rows recomputed for this frame. A recorded recommendation
  // is historical context, never a substitute for a missing current row.
  function cuts(note,rows,retry){
    if(!rows.length||!['Discard','Riichi'].includes(note?.move))return null;
    const decision=typeof module==='undefined'?Decision:require('./decision');
    const best=rows[0],byTile=new Map();
    function add(id,role,reach){
      const row=rows.find(r=>r.tile===id);
      if(!row)return;
      if(!byTile.has(id))byTile.set(id,{row,roles:[],backfire:row===best?null:decision.backfire(row,best)});
      byTile.get(id).roles.push(role+(reach?' (riichi)':''));
    }
    add(note.tile,'Original',note.move==='Riichi');
    if(retry)add(retry.tile,'Retry',retry.move==='Riichi');
    add(best.tile,'Current coach',best.declare&&best.plan.wait?.lock);
    const recorded=note.recommended??note.other?.tile;
    const historical=Number.isInteger(recorded)&&recorded>=0&&recorded<=36?recorded:null;
    return {historical,coach:best.tile,cuts:[...byTile.values()]};
  }
  function severity(n){
    return (concept(n)==='win'?120:({Blunder:100,'Risky push':90,'Dead wait':80,Furiten:75,'Review call':65,'Riichi choice':60})[n.level]||50)+Math.min(9,(n.gap||0)/3);
  }
  const priority=(a,b)=>severity(b.n)-severity(a.n)||(b.n.gap||0)-(a.n.gap||0);
  const band=n=>severity(n)>=90?'Critical':severity(n)>=65?'High':'Review';
  function ranked(entries,category='all',order='priority'){
    const rows=entries.filter(({n})=>measurable(n)&&!good(n)&&
      (category==='all'||(category==='critical'?band(n)==='Critical':concept(n)===category)));
    return order==='time'?rows:rows.sort(priority);
  }
  function filters(entries){
    const topics=new Set(entries.map(e=>concept(e.n)));
    return [['all','All mistakes'],['critical','Critical'],...Object.entries(concepts)
      .filter(([key])=>topics.has(key)).map(([key,[name]])=>[key,name])];
  }
  function mistakeKeys(h){
    if(Array.isArray(h.concepts)&&h.concepts.length)return h.concepts;
    return Array.isArray(h.errors)?h.errors.map(level=>concept({level})):[];
  }
  // Results count hands. Queue entries only tell us whether a mastered
  // concept has become active again, never how often it occurred.
  function training(data,limit=30){
    const topics={win:['rules','waits'],defense:['defense'],shanten:['shanten','efficiency'],waits:['waits','rules'],call:['yaku','rules'],reach:['rules','waits'],value:['dora','yaku','score'],shape:['efficiency','waits'],speed:['efficiency','shanten']};
    const active=new Set((data.redo||[]).map(q=>concept(q.n)));
    const hands=new Map(),counts=new Map();
    for(const h of data.results||[])hands.set(h.recordId??h,h);
    const recent=[...hands.values()].slice(-limit);
    recent.forEach((h,index)=>{
      const errors=Array.isArray(h.errors)?h.errors:[];
      const keys=mistakeKeys(h);
      if(!keys.length&&!Array.isArray(h.concepts)){
        for(const [field,k] of [['pressure','defense'],['efficient','speed'],['reach','reach'],['calls','call']]){
          const [right,total]=Array.isArray(h[field])?h[field]:[];
          if(right<total)keys.push(k);
        }
      }
      keys.forEach((k,i)=>{
        if(!Object.hasOwn(topics,k)||(data.conceptPractice?.[k]?.mastered&&!active.has(k)))return;
        const row=counts.get(k)||{k,hands:0,peak:0,last:-1};
        if(row.last!==index)row.hands++;
        row.last=index;
        row.peak=Math.max(row.peak,k==='win'?120:severity({level:errors[i]}));
        counts.set(k,row);
      });
    });
    const ranked=[...counts.values()].sort((a,b)=>b.hands-a.hands||b.peak-a.peak||b.last-a.last);
    const top=ranked.slice(0,3),seen={};
    const deck=top.length?[0,1,0,2,1].map(i=>{
      const k=top[i%top.length].k,choices=topics[k];
      seen[k]=(seen[k]||0)+1;
      return choices[(seen[k]-1)%choices.length];
    }):['efficiency','defense','rules','efficiency','defense'];
    return {ranked,topics:deck,hands:recent.length};
  }
  function history(data,limit){
    const list=data.slice(-limit),counts={};
    for(const h of list){
      const keys=mistakeKeys(h);
      for(const k of new Set(keys)){
        if(!Object.hasOwn(concepts,k))continue;
        const entry=counts[k]??={k,hands:0,flags:0};
        entry.hands++;entry.flags+=keys.filter(x=>x===k).length;
      }
    }
    const bands=[];
    const size=Math.max(1,Math.ceil(list.length/10));
    for(let i=0;i<list.length;i+=size){
      const items=list.slice(i,i+size);
      bands.push({start:i+1,end:i+items.length,rate:items.filter(h=>!h.errors?.length).length/items.length});
    }
    const span=Math.floor(list.length/2);
    const clean=a=>a.filter(h=>!h.errors?.length).length/a.length;
    const change=span?Math.round(100*(clean(list.slice(-span))-clean(list.slice(0,span)))):null;
    return {hands:list.length,span,change,bands,counts:Object.values(counts).sort((a,b)=>b.hands-a.hands||b.flags-a.flags)};
  }
  function highlights(misses){
    if(!misses.length)return '';
    return '<h3>Critical moves</h3><div class="critical-list">'+misses.slice(0,3).map(({n,id,label},i)=>
      '<button class="review-link" data-action="report-'+id+'"><small>'+(i+1)+' · '+label+'</small><b>'+band(n)+' · '+concepts[concept(n)][0]+'</b></button>'
    ).join('')+'</div>';
  }
  function analyze(entries){
    const samples=entries.filter(e=>measurable(e.n));
    const split=list=>({right:list.filter(e=>good(e.n)).length,total:list.length});
    const skills=Object.entries(dimensions).map(([k,label])=>{
      const list=samples.filter(e=>typeof e.n[k]==='boolean');
      return {k,label,total:list.length,right:list.filter(e=>e.n[k]).length};
    });
    const misses=ranked(samples);
    const strong=samples.filter(({n})=>good(n)&&n.level==='OK'&&(n.actual||n.calls)).sort((a,b)=>{
      const score=n=>Number(n.pressure===true)*4+Number(n.independent)*2+Number(n.reach===true)+Number(n.efficient===true)+Number(n.recommended===n.tile);
      return score(b.n)-score(a.n);
    });
    const trend=samples.map((entry,i)=>({...entry,...split(samples.slice(Math.max(0,i-4),i+1))}));
    const weak=skills.filter(s=>s.total>s.right).sort((a,b)=>(b.total-b.right)-(a.total-a.right))[0];
    const primary=misses[0]?.n;
    const skill=primary?.reach===false?'reach':({'Risky push':'defense','Review call':'call','Riichi choice':'reach',Furiten:'reach','Hand value':'value',Dora:'value','Dead wait':'value'})[primary?.level]||
      (primary?'speed':({efficient:'speed',pressure:'defense',calls:'call',reach:'reach',value:'value'})[weak?.k]);
    return {...split(samples),solo:split(samples.filter(e=>e.n.independent)),skills,trend,misses,best:strong[0],worst:misses[0],skill};
  }
  function panel(entries){
    const r=analyze(entries);
    if(!r.total)return '';
    const card=(title,e)=>e?'<button class="review-link" data-action="report-'+e.id+'"><small>'+title+' · '+e.label+'</small><b>'+e.n.move+' '+M.code(e.n.tile)+' · '+e.n.level+' '+icon('arrow')+'</b></button>':'';
    const trend=r.trend.map(e=>{
      const title=e.label+' · '+(good(e.n)?'Accepted':band(e.n))+' · '+e.right+' / '+e.total;
      return '<button type="button" data-action="report-'+e.id+'" title="'+title+'" aria-label="'+title+'" class="'+(good(e.n)?'hit':severity(e.n)>=90?'miss major':'miss')+'"><i style="height:'+Math.max(6,100*e.right/e.total)+'%"></i></button>';
    }).join('');
    const next=r.skill||Advanced.target().k;
    return `<section class="match-report"><div class="report-summary"><div><b>${percent(r.right,r.total)}</b> coach agreement</div>
      <span>${r.right} / ${r.total} decisions · ${r.solo.total?'Solo '+r.solo.right+' / '+r.solo.total:'Guided only'}</span></div>
      <div class="report-skills">${r.skills.map(d=>'<div><small>'+d.label+'</small><b>'+percent(d.right,d.total)+'</b><small>'+d.right+' / '+d.total+'</small></div>').join('')}</div>
      <h3>Decision history</h3><div class="review-trend">${trend}</div>
      <small>Each bar shows agreement over the last five decisions, or fewer at the start. Amber indicates a review and red marks a critical decision. Select a bar to inspect the move.</small>
      <div class="review-picks">${card('Strong decision',r.best)}</div>${highlights(r.misses)}
      <details><summary>How this report is scored</summary><p>Overall agreement includes reasonable trade-offs. Forced moves and ungraded actions are excluded. Efficiency checks immediate shanten and improving copies. Push or fold, hand value, calling and riichi use the coach’s checks when applicable. A dash means there was no sample. Results use the information available at each turn.</p></details>
      <div class="film-tools">${btn('advanced-'+next,'Practice '+Advanced.labels[next]+icon('arrow'),'text-btn')}</div></section>`;
  }
  function jump(button,id){
    const guide=button.closest('.guide');
    const find=()=>guide?.querySelector('[data-move="'+id+'"]');
    if(!find())guide?.querySelector('[data-review-all]')?.click();
    const target=find();
    if(!target)return;
    if(target.tagName==='DETAILS')target.open=true;
    const group=target.parentElement.closest('details');
    if(group)group.open=true;
    target.querySelector('summary,button')?.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  }
  function standings(g){
    const game=typeof module==='undefined'?Match:require('./match');
    const prior=game.order({...g,scores:g.start});
    const priority=game.order({...g,scores:[0,0,0,0]});
    const pot=1000*(g.sticks||0);
    return game.order(g).map((i,index)=>{
      const gap=g.scores[i]-g.scores[0];
      // The opening seat decides ties. A direct payment changes both
      // scores, while any sticks already on the table change only ours.
      const required=gap+Number(priority.indexOf(i)<priority.indexOf(0));
      const units=amount=>Math.max(0,100*Math.ceil(amount/100));
      return {i,place:index+1,change:prior.indexOf(i)-index,points:g.scores[i]-g.start[i],
        gap,gain:units(required),direct:units((required-pot)/2)};
    });
  }
  function tendencies(g,previous){
    const bots=[1,2,3].map(i=>({i,riichi:0,open:0,wins:0}));
    let hands=0;
    g.history.forEach((h,index)=>{
      const players=index===g.history.length-1?g.players:previous(h.film);
      if(!players)return;
      hands++;
      for(const row of bots){
        const p=players[row.i];
        if(p.riichi)row.riichi++;
        if(p.melds.length>(p.concealedKans?.length||0))row.open++;
        if((h.winners||[h.winner]).includes(row.i))row.wins++;
      }
    });
    return {hands,bots};
  }
  // Completed quiz totals and dated skill attempts overlap. Never add them together.
  function summary(data,date,session=null){
    const valid=r=>Number.isSafeInteger(r?.total)&&r.total>0&&Number.isSafeInteger(r.right)&&r.right>=0&&r.right<=r.total;
    const logs=(data.sessions||[]).filter(valid);
    const current=session?[{right:session.right,total:session.deck.length}]:logs.filter(r=>r.day===date);
    // forward() inserts the just-finished session at the head of the log.
    const prior=(session?logs.slice(1).filter(r=>r.kind===session.kind):
      logs.filter(r=>typeof r.day==='string'&&r.day<date)).slice(0,5);
    const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
    const questions=sum(current,'total'),right=sum(current,'right');
    const pct=x=>Math.round(x*1000)/10;
    const accuracy=questions?pct(right/questions):null;
    const delta=questions&&prior.length?pct(right/questions-sum(prior,'right')/sum(prior,'total')):null;
    const counts=new Map();
    function add(key,ok){
      if(typeof ok!=='boolean')return;
      const row=counts.get(key)||{key,right:0,total:0};
      row.total++;row.right+=Number(ok);counts.set(key,row);
    }
    if(session){
      const topics=(typeof module==='undefined'?Drills:require('./drills')).topics;
      session.deck.forEach((q,i)=>{if(Object.hasOwn(topics,q.topic))add(q.topic,session.results[i]?.ok);});
    }else if(Array.isArray(data.practiceLog)){
      for(const r of data.practiceLog)if(r?.date===date&&['speed','defense','value','call','reach','final','score'].includes(r.k))add(r.k,r.ok);
    }
    const skills=[...counts.values()].sort((a,b)=>b.right/b.total-a.right/a.total||b.total-a.total);
    const top=skills[0],low=skills.at(-1);
    const different=top&&top.right*low.total!==low.right*top.total;
    const strongest=different?top.key:null,weakest=different?low.key:null;
    const hidden=hiddenRecord(data.match);
    const recorded=new Map();
    for(const h of data.results||[]){
      if(hidden&&h.recordId===hidden)continue;
      recorded.set(h.recordId??h,h);
    }
    const hands=[...recorded.values()],today=hands.filter(h=>h.day===date);
    const match={hands:today.length,wins:today.filter(h=>h.win).length,dealIns:today.filter(h=>h.deal).length,
      points:today.every(h=>Number.isFinite(h.delta))?sum(today,'delta'):null};
    const recent=history(hands,30);
    const recurring=recent.counts.filter(c=>c.hands>=2).slice(0,3);
    const queue=reviewQueue(data,date);
    const due=sum(queue,'count'),overdue=sum(queue,'overdue');
    const focus=weakest||(skills.length===1&&top.right<top.total?top.key:null);
    const next=queue[0]?.action||(focus?(session?'start-':'advanced-')+focus:
      recurring.length?concepts[recurring[0].k][2]:'start-mix');
    return {scope:session?'session':'daily',date,sets:current.length,questions,right,accuracy,delta,
      compared:prior.length,skills,strongest,weakest,match,recentHands:recent.hands,recurring,due,overdue,next};
  }
  function reviewQueue(data,date){
    const groups=[];
    function include(entries,action,label){
      const ready=(entries||[]).filter(q=>!q.due||q.due<=date);
      if(!ready.length)return;
      const oldest=ready.reduce((min,q)=>(q.due||'')<min?q.due||'':min,date);
      groups.push({date:oldest,action,label,count:ready.length,overdue:ready.filter(q=>q.due&&q.due<date).length});
    }
    include(data.redo,'film-daily','Retry moves');
    include(data.missed,data.paused?.kind==='review'?'resume':'start-review','Review questions');
    return groups.sort((a,b)=>a.date.localeCompare(b.date));
  }
  function hiddenRecord(g){
    // Do not expose the score of an unanswered manual count via today's net.
    const result=g?.result;
    const manual=g?.physical&&result?.winner===0;
    const counting=result?.score&&!result.revealed&&!result.awards?.some(a=>a.payer!=null)&&
      (manual||(!result.score.yakuman&&(g.length!==1||result.details)));
    const blind=g?.blind&&result&&!result.checked;
    return counting||blind?g.history?.at(-1)?.film:null;
  }
  const coaching=()=>typeof module==='undefined'?Coaching:require('./coaching');
  function habits(data){
    return coaching().analyze(data,Report);
  }
  function decisionNote(n,data,id,hand){
    const hidden=hiddenRecord(data.match);
    if(hidden&&(!id||hidden===id))return '';
    let settlement;
    if(id){
      for(const film of data.films||[]){
        const tape=film.hands.find(t=>t.id===id);
        if(tape){settlement=tape.settlement;break;}
      }
      hand??=data.match?.history?.find(h=>h.film===id)??data.lastReview?.find(h=>h.film===id);
    }
    const result=coaching().assess(n,Report,settlement,hand);
    if(!result)return '';
    return '<div class="decision-outcome"><strong>Original move · '+result.label+'</strong><span>'+result.message+'</span></div>';
  }
  function trends(data,size,today){
    const model=coaching().trends(data,Report,size);
    const pending=data.personal&&data.personal.day===today&&!data.personal.finished;
    const hidden=hiddenRecord(data.match);
    const due=data.redo?.some(q=>q.due<=today&&(!hidden||q.recordId!==hidden&&!q.id.startsWith(hidden+'_')));
    const top=model.observations.habits[0];
    const exercise={efficient:'start-efficiency',pressure:'advanced-defense',reach:'advanced-reach',calls:'advanced-call'};
    model.next=pending?['start-personal','Resume daily set','Your daily set is still in progress.']:
      due?['mixed-start','Train my mistakes','Recorded decisions are due for review.']:
      top?[top.exercise,'Practice '+concepts[top.category][0],top.title+' across '+top.matches+' matches.']:
      model.weakest?[exercise[model.weakest],'Practice '+dimensions[model.weakest],'Your lowest measured skill accuracy.']:
      model.current.matches?['start-mix','Mixed practice','Build a broader sample across skills.']:
      ['go-play','Play a hand','Complete a match to start tracking trends.'];
    return model;
  }
  return {dimensions,trends,decisionNote,measurable,habits,hiddenRecord,summary,reviewQueue,standings,tendencies,training,cuts,ranked,priority,band,filters,analyze,panel,jump,concept,concepts,history,severity,good};
})();
if(typeof module!=='undefined')module.exports=Report;
