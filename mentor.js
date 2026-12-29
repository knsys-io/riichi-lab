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
    const observations=Report.habits(saved);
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
    return '<div class="section-title"><h2>Personal coach</h2>'+btn('dojo-plan','Weekly plan','text-btn')+'</div><section class="panel block">'+
      '<div class="film-tools">'+btn('mentor-older','← Earlier week','text-btn')+'<strong>'+now.start+' – '+dateAt(now.start,6)+'</strong>'+(offset?btn('mentor-newer','Later week →','text-btn'):'')+'</div>'+
      '<p>'+now.matches.length+' hands · '+now.log.length+' graded exercises · '+now.matches.filter(x=>x.win).length+' wins · '+now.matches.filter(x=>x.deal).length+' deal-ins</p>'+
      '<div class="lookup lookup-scroll"><table><thead><tr><th>Accuracy</th><th>Selected week</th><th>Prior week</th><th>Change</th></tr></thead><tbody>'+table+'</tbody></table></div>'+
      '<small>Match accuracy means agreement with the coach. Changes use percentage points with at least five observations in each week. Exercise history covers up to 500 recent answers.</small></section>'+
      '<div class="section-title"><h2>What to practice next</h2><span>Last '+recent.length+' hands</span></div><div class="drill-grid">'+
      (priorities||'<section class="panel block"><h3>No recurring flags yet</h3><p>Play independently for feedback on your own decisions.</p>'+btn('go-play','Play a hand','primary')+'</section>')+
      '</div><section class="panel block"><h3>Decision habits</h3><div class="drill-grid">'+
      (cards||'<p>A pattern needs at least three affected hands across two completed matches.</p>')+'</div>'+
      (isolated?'<p><b>Critical flags below the recurrence threshold</b> · '+isolated+'</p>':'')+
      '<small>'+observations.hands+' eligible hands across completed matches. Confidence reflects repetition. Percentages require ten graded choices.</small></section>';
  }
  let offset=0;
  function handle(a){offset=Math.min(0,offset+(a==='older'?-1:1));$('mentor').innerHTML=panel(offset);}
  return {panel:()=>panel(offset=0),handle,weeks};
})();
