// Personal reports use only decisions actually graded on this profile.
const Mentor=(()=>{
  const rate=([a,b])=>b?Math.round(100*a/b)+'%':'—';
  const add=(items,key)=>items.reduce(([a,b],x)=>[a+(x[key]?.[0]||0),b+(x[key]?.[1]||0)],[0,0]);
  const dateAt=(date,d)=>Practice.nextDay(date,d);
  function weeks(offset=0){
    const monday=Profiles.totals(saved.activity||{},day()).week[0];
    const start=dateAt(monday,offset*7),end=dateAt(start,7);
    const matches=(saved.results||[]).filter(h=>h.day>=start&&h.day<end);
    const log=(saved.practiceLog||[]).filter(h=>h.date>=start&&h.date<end);
    return {start,matches,log};
  }
  function panel(offset=0){
    const now=weeks(offset),prev=weeks(offset-1);
    const all=saved.results||[],recent=all.slice(-30);
    const focus=Report.history(recent,30).counts.slice(0,3);
    const priorities=focus.map(({k,hands,flags})=>{
      const [label,tip,exercise]=Report.concepts[k];
      const items=(saved.redo||[]).filter(x=>Report.concept(x.n)===k).slice(-5);
      return '<section class="panel block"><div class="eyebrow">'+hands+' hands · '+flags+' flags</div><h3>'+label+'</h3><p>'+tip+'</p><div class="film-tools">'+btn(k==='shape'?'sense-weak':k==='waits'?'sense-wait':exercise,'New exercise','primary')+
        (items.length?btn('film-assignment_'+items.map(x=>x.id).join('x'),'Retry '+items.length+' moves','text-btn'):'')+'</div></section>';
    }).join('');
    const opens=add(recent,'opened'),late=add(recent,'latePush'),passes=add(recent,'missedCall');
    const tendency=(a,title,tip,action)=>'<section><b>'+title+'</b><p>'+(a[1]?a[0]+' of '+a[1]+' · '+rate(a):'No graded chances yet')+'</p>'+
      (a[0]>=2&&a[1]>=4?'<p>'+tip+'</p>'+btn(action,'Practice','text-btn'):'')+'</section>';
    const table=Object.entries({efficient:'Efficiency',pressure:'Push or fold',calls:'Calls',reach:'Riichi',practice:'Graded exercises'}).map(([key,label])=>{
      const get=w=>key==='practice'?[w.log.filter(x=>x.ok).length,w.log.length]:add(w.matches,key);
      const a=get(now),b=get(prev),delta=a[1]>=5&&b[1]>=5?Math.round(100*(a[0]/a[1]-b[0]/b[1])):null;
      const cell=x=>x[1]?rate(x)+' ('+x.join('/')+')':'—';
      return '<tr><th>'+label+'</th><td>'+cell(a)+'</td><td>'+cell(b)+'</td><td>'+(delta===null?'—':(delta>0?'+':'')+delta+' pp')+'</td></tr>';
    }).join('');
    return '<div class="section-title"><h2>Personal coach</h2>'+btn('dojo-plan','Weekly plan','text-btn')+'</div><section class="panel block">'+
      '<div class="film-tools">'+btn('mentor-older','← Earlier week','text-btn')+'<strong>'+now.start+' – '+dateAt(now.start,6)+'</strong>'+(offset?btn('mentor-newer','Later week →','text-btn'):'')+'</div>'+
      '<p>'+now.matches.length+' hands · '+now.log.length+' graded exercises · '+now.matches.filter(x=>x.win).length+' wins · '+now.matches.filter(x=>x.deal).length+' deal-ins</p>'+
      '<div class="lookup lookup-scroll"><table><thead><tr><th>Accuracy</th><th>Selected week</th><th>Prior week</th><th>Change</th></tr></thead><tbody>'+table+'</tbody></table></div>'+
      '<small>Match accuracy means agreement with the coach. Changes use percentage points with at least five observations in each week. Exercise history covers up to 500 recent answers.</small></section>'+
      '<div class="section-title"><h2>What to practice next</h2><span>Last '+recent.length+' hands</span></div><div class="drill-grid">'+
      (priorities||'<section class="panel block"><h3>No recurring flags yet</h3><p>Play independently for feedback on your own decisions.</p>'+btn('go-play','Play a hand','primary')+'</section>')+
      '</div><section class="panel block"><h3>Decision habits</h3><div class="drill-grid">'+
      tendency(opens,'Calls the coach would pass','Name a scoring route before opening.','advanced-call')+
      tendency(passes,'Passes the coach would call','Check whether a call advances a hand with a yaku.','advanced-call')+
      tendency(late,'Risky pushes under late pressure','Start with a safe tile against each threat.','dojo-fold')+
      '</div><small>Tracked on new hands. Call rates use graded calls or passes. Late pressure covers graded defensive decisions with 16 or fewer live draws.</small></section>';
  }
  let offset=0;
  function handle(a){offset=Math.min(0,offset+(a==='older'?-1:1));$('mentor').innerHTML=panel(offset);}
  return {panel:()=>panel(offset=0),handle,weeks};
})();
