// Personal reports use only decisions actually graded on this profile.
const Mentor=(()=>{
  const rate=([a,b])=>b?Math.round(100*a/b)+'%':'—';
  const add=(items,key)=>items.reduce(([a,b],x)=>[a+(x[key]?.[0]||0),b+(x[key]?.[1]||0)],[0,0]);
  const dateAt=(date,d)=>Practice.nextDay(date,d);
  let size=10;
  const percent=m=>m.percent==null?'—':m.percent+'%';
  const change=m=>m.delta==null?'':(m.delta>0?'+':'')+m.delta+' pp';
  function chart(points,k){
    const values=points.map(p=>p[k]);
    if(!values.some(v=>v.total))return '';
    const step=250/values.length;
    const bars=values.map((v,i)=>{
      if(!v.total)return '';
      const height=1+v.percent*.39;
      return '<rect x="'+(i*step+step*.12)+'" y="'+(42-height)+'" width="'+(step*.76)+'" height="'+height+'" rx="1"><title>Match '+(i+1)+' · '+v.right+' of '+v.total+'</title></rect>';
    }).join('');
    const label=Report.dimensions[k]+', oldest to newest. '+values.map(v=>v.total?v.right+' of '+v.total:'no checks').join(', ');
    return '<svg viewBox="0 0 250 44" role="img" aria-label="'+label+'"><path d="M0 22H250 M0 43H250" stroke="var(--line)" stroke-dasharray="3 3"/>'+bars+'</svg>';
  }
  function matchPanel(model){
    const {current:c,prior,chart:points,next,available}=model;
    const filters=[10,25,50].map(n=>'<button type="button" data-action="mentor-window'+n+'" aria-pressed="'+(n===size)+'">'+n+' matches</button>').join('');
    const sample=(m,unit)=>m.right+' of '+m.total+' '+unit;
    const metric=(title,m,unit)=>'<div><span>'+title+'</span><strong>'+percent(m)+'</strong><small>'+sample(m,unit)+(change(m)?' · '+change(m):'')+'</small></div>';
    const skills=Object.entries(c.skills).map(([k,m])=>{
      const tag=k===model.strongest?'Strongest':k===model.weakest?'Weakest':'';
      const before=prior?.skills[k];
      return '<div><span>'+Report.dimensions[k]+(tag?' · '+tag:'')+'</span><strong>'+percent(m)+'</strong>'+
        '<small>'+sample(m,'checks')+(change(m)?' · '+change(m):'')+'</small>'+chart(points,k)+
        (before?'<small>Prior '+percent(before)+' · '+sample(before,'checks')+'</small>':'')+'</div>';
    }).join('');
    const shifts=Object.entries(c.flags).filter(([,m])=>m.delta).sort((a,b)=>Math.abs(b[1].delta)-Math.abs(a[1].delta));
    const movement=shifts.map(([k,m])=>{
      const previous=prior.flags[k];
      return '<li><b>'+(m.delta<0?'Improving':'Declining')+' · '+Report.concepts[k][0]+'</b><br>'+
        previous.right+'/'+previous.total+' → '+m.right+'/'+m.total+' hands flagged ('+change(m)+')</li>';
    }).join('');
    const warning=prior?'Compared with the preceding '+size+' matches ('+prior.hands+' hands). Changes are in percentage points.':
      'Play '+(2*size-available)+' more completed matches to compare two separate groups of '+size+'.';
    return `<section class="panel block coach-window">
      <div class="film-tools"><h3>Match trends</h3><div class="review-options" role="group" aria-label="Completed match window">${filters}</div></div>
      <p aria-live="polite"><b>${c.matches} of ${size} matches · ${c.hands} eligible hands</b> · ${model.short?'Limited sample. ':''}${warning}</p>
      <div class="coach-next"><div><h3>Recommended next session</h3><small>${next[2]}</small></div>${btn(next[0],next[1],'primary')}</div>
      <div class="coach-metrics">${metric('Decision accuracy',c.decisions,'graded moves')}${metric('Win rate',c.wins,'hands')}${metric('Deal-in rate',c.deals,'hands')}</div>
      <small>Decision accuracy covers ${c.replayMatches} of ${c.matches} matches with retained graded moves. Accepted trade-offs count as correct. Hand outcomes use saved results. Rates need at least 10 samples.</small>
      <h3>Skill accuracy</h3><div class="coach-skills">${skills}</div>
      <small>Each bar is one match, oldest first. Gaps mean no checks. A move can test several skills. Small samples can swing sharply.</small>
      ${prior?'<h3>Changes in habits</h3>'+(movement?'<ul>'+movement+'</ul>':'<p>No measurable change in the share of hands flagged. Each period needs 10 categorized hands.</p>'):''}
    </section>`;
  }
  function weeks(offset=0){
    const monday=Profiles.totals(saved.activity||{},day()).week[0];
    const start=dateAt(monday,offset*7),end=dateAt(start,7);
    const hidden=Report.hiddenRecord(saved.match);
    const matches=(saved.results||[]).filter(h=>(!hidden||h.recordId!==hidden)&&h.day>=start&&h.day<end);
    const log=(saved.practiceLog||[]).filter(h=>h.date>=start&&h.date<end);
    return {start,matches,log};
  }
  function panel(offset=0){
    const now=weeks(offset),prev=weeks(offset-1);
    const hidden=Report.hiddenRecord(saved.match);
    const recent=(saved.results||[]).filter(h=>!hidden||h.recordId!==hidden).slice(-30);
    const focus=Report.history(recent,30).counts.slice(0,3);
    const priorities=focus.map(({k,hands,flags})=>{
      const [label,tip,exercise]=Report.concepts[k];
      const items=(saved.redo||[]).filter(x=>(!hidden||x.recordId!==hidden)&&Report.concept(x.n)===k).slice(-5);
      return '<section class="panel block"><div class="eyebrow">'+hands+' hands · '+flags+' flags</div><h3>'+label+'</h3><p>'+tip+'</p><div class="film-tools">'+btn(k==='shape'?'sense-weak':k==='waits'?'sense-wait':exercise,'New exercise','primary')+
        (items.length?btn('film-assignment_'+items.map(x=>x.id).join('x'),'Retry '+items.length+' moves','text-btn'):'')+'</div></section>';
    }).join('');
    const model=Report.trends(saved,size,day()),observations=model.observations;
    const seen=new Set();
    const cards=observations.habits.filter(x=>{
      if(seen.has(x.category))return false;
      seen.add(x.category);return true;
    }).slice(0,3).map(x=>{
      const tip=x.id==='fold'?'Compare the live wait and hand value before folding.':Report.concepts[x.category][1];
      const count=x.opportunities===null?x.frequency+' flags':x.frequency+' of '+x.opportunities+' graded choices';
      const rateText=x.percent===null?'':' ('+x.percent+'%)';
      const severity=x.severity>=90?'Critical':x.severity>=65?'High':'Review';
      return '<section><h4>'+x.title+'</h4><p>'+count+rateText+' · '+x.hands+' hands across '+x.matches+' matches</p>'+
        '<small>'+severity+' priority · '+x.confidence+' confidence</small><p>'+tip+'</p>'+btn(x.exercise,'Practice','text-btn')+'</section>';
    }).join('');
    const isolated=observations.critical.map(x=>x.title+' ('+x.hands+(x.hands===1?' hand)':' hands)')).join(' · ');
    const table=Object.entries({efficient:'Efficiency',pressure:'Push or fold',calls:'Calls',reach:'Riichi',practice:'Graded exercises'}).map(([key,label])=>{
      const get=w=>key==='practice'?[w.log.filter(x=>x.ok).length,w.log.length]:add(w.matches,key);
      const a=get(now),b=get(prev),delta=a[1]>=5&&b[1]>=5?Math.round(100*(a[0]/a[1]-b[0]/b[1])):null;
      const cell=x=>x[1]?rate(x)+' ('+x.join('/')+')':'—';
      return '<tr><th>'+label+'</th><td>'+cell(a)+'</td><td>'+cell(b)+'</td><td>'+(delta===null?'—':(delta>0?'+':'')+delta+' pp')+'</td></tr>';
    }).join('');
    return '<div class="section-title"><h2>Personal Coach</h2>'+btn('dojo-plan','Weekly plan','text-btn')+'</div>'+matchPanel(model)+
      '<section class="panel block"><h3>Decision habits · Highest severity first</h3><div class="drill-grid">'+
      (cards||'<p>A pattern needs at least three affected hands across two completed matches.</p>')+'</div>'+
      (isolated?'<p><b>Critical flags below the recurrence threshold</b> · '+isolated+'</p>':'')+
      '<small>'+observations.hands+' eligible hands in this window. Confidence reflects repetition. Percentages require ten graded choices.</small></section>'+
      '<section class="panel block"><h3>Weekly activity</h3>'+
      '<div class="film-tools">'+btn('mentor-older','← Earlier week','text-btn')+'<strong>'+now.start+' – '+dateAt(now.start,6)+'</strong>'+(offset?btn('mentor-newer','Later week →','text-btn'):'')+'</div>'+
      '<p>'+now.matches.length+' hands · '+now.log.length+' graded exercises · '+now.matches.filter(x=>x.win).length+' wins · '+now.matches.filter(x=>x.deal).length+' deal-ins</p>'+
      '<div class="lookup lookup-scroll"><table><thead><tr><th>Accuracy</th><th>Selected week</th><th>Prior week</th><th>Change</th></tr></thead><tbody>'+table+'</tbody></table></div>'+
      '<small>Match accuracy means agreement with the coach. Changes use percentage points with at least five observations in each week. Exercise history covers up to 500 recent answers.</small></section>'+
      '<div class="section-title"><h2>Recent hand practice</h2><span>Last '+recent.length+' hands</span></div><div class="drill-grid">'+
      (priorities||'<section class="panel block"><h3>No recurring flags yet</h3><p>Play independently for feedback on your own decisions.</p>'+btn('go-play','Play a hand','primary')+'</section>')+
      '</div>';
  }
  let offset=0;
  function handle(a){
    if(['window10','window25','window50'].includes(a))size=Number(a.slice(6));
    else offset=Math.min(0,offset+(a==='older'?-1:1));
    const root=$('mentor');
    root.innerHTML=panel(offset);
    root.querySelector?.('[data-action="mentor-'+a+'"]')?.focus({preventScroll:true});
  }
  return {panel:()=>panel(offset=0),handle,weeks};
})();
