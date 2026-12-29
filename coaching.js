// Pure observations from completed local results. Replays can refine a label,
// but neither retry frequency nor the eventual winner grades a decision.
const Coaching=(()=>{
  const list=x=>Array.isArray(x)?x:[];
  const pair=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger)&&x[0]>=0&&x[0]<=x[1];
  const labels={
    win:'Missed legal wins',defense:'Risky pushes against riichi',shanten:'Unnecessary shanten loss',
    waits:'Dead or furiten waits',call:'Calls and passes to review',reach:'Riichi timing',
    value:'Missed value or discarded bonuses',shape:'Weaker follow-up shapes',speed:'Lost improving tiles',
    latePush:'Risky pushes with 16 or fewer draws',opened:'Calls the coach would pass',
    missedCall:'Passes the coach would call',openYaku:'Calls with an uncertain open yaku',
    fold:'Safer cuts when the coach favored pushing'
  };

  function completed(data,hidden){
    const groups=new Map(),films=new Map(list(data.films).filter(Boolean).map(f=>[String(f.id),f]));
    for(const h of list(data.results)){
      const id=h?.recordId;
      if(typeof id!=='string'||!/^([1-9]\d*)_(0|[1-9]\d*)$/.test(id))continue;
      const [key,index]=id.split('_');
      if(!Number.isSafeInteger(+key)||!Number.isSafeInteger(+index))continue;
      if(!groups.has(key))groups.set(key,new Map());
      const group=groups.get(key);
      if(!group.has(+index))group.set(+index,h);
      else if(JSON.stringify(group.get(+index))!==JSON.stringify(h))group.set(+index,null);
    }
    const rows=[];
    for(const [key,group] of groups){
      const film=films.get(key),tapes=list(film?.hands),first=tapes[0];
      if(data.match?.replayId===Number(key)&&list(data.match.history).some(h=>!h?.film))continue;
      if(film&&(film.place===null||film.partial||tapes.length!==group.size||first?.round>0||first?.honba>0))continue;
      const hands=Array.from({length:group.size},(_,i)=>group.get(i));
      if(hands.some((h,i)=>!h||h.recordId===hidden||h.partial||tapes[i]?.partial||tapes[i]?.firstNote>0||
        (film&&tapes[i]?.id!==h.recordId)||
        (i===hands.length-1?![1,2,3,4].includes(h.place):h.place!=null)))continue;
      hands.forEach((h,i)=>{
        const t=tapes[i],s=t?.settlement;
        if(h.errors!=null&&!Array.isArray(h.errors)||h.concepts!=null&&!Array.isArray(h.concepts))return;
        if(s?.kind==='ron'&&s.awards?.length>1||h.winners?.length>1||
          (!s&&typeof t?.outcome==='string'&&t.outcome.includes(' + ')))return;
        rows.push({key,h,notes:list(t?.notes).filter(Boolean)});
      });
    }
    return rows;
  }

  function analyze(data,report){
    const rows=completed(data,report.hiddenRecord(data.match));
    const ids=new Set(rows.map(r=>r.h.recordId));
    const active=new Set(list(data.redo).filter(q=>q?.n&&ids.has(q.recordId)).map(q=>report.concept(q.n)));
    const groups=new Map();
    const gradedReach=rows.some(({h})=>pair(h.reach));
    const gradedCalls=rows.some(({h})=>pair(h.opened)||pair(h.missedCall));
    for(const {key,h,notes} of rows){
      function add(id,category,count,total,level){
        if(data.conceptPractice?.[category]?.mastered&&!active.has(category))return;
        if(!groups.has(id))groups.set(id,{id,category,title:labels[id]||labels[category],frequency:0,opportunities:null,
          affected:new Set(),games:new Set(),severity:0,exercise:report.concepts[category][2]});
        const g=groups.get(id);
        if(total!=null)g.opportunities=(g.opportunities||0)+total;
        if(!count)return;
        g.frequency+=count;
        g.affected.add(h.recordId);
        g.games.add(key);
        g.severity=Math.max(g.severity,category==='win'?120:report.severity({level}));
      }
      // These three pairs count disagreements. Reach counts agreements.
      for(const id of ['opened','missedCall','latePush']){
        if(!pair(h[id]))continue;
        const late=id==='latePush';
        add(id,late?'defense':'call',h[id][0],h[id][1],late?'Risky push':'Review call');
      }
      if(pair(h.reach))add('reach','reach',h.reach[1]-h.reach[0],h.reach[1],'Riichi choice');
      const errors=list(h.errors);
      // Late pushes are a subset of the general risky-push flags.
      let lateCount=pair(h.latePush)?h.latePush[0]:0;
      list(h.concepts).forEach((k,i)=>{
        if(typeof k!=='string'||!Object.hasOwn(report.concepts,k)||typeof errors[i]!=='string')return;
        if(k==='reach'&&gradedReach)return;
        if(k==='call'&&gradedCalls)return;
        if(k==='defense'){
          if(errors[i]!=='Risky push')return;
          if(lateCount>0){lateCount--;return;}
        }
        if(['OK','Trade-off'].includes(errors[i]))return;
        add(k,k,1,null,errors[i]);
      });
      for(const n of notes){
        // A low aggregate risk can still hide a threat. Require a safe
        // chosen cut and a graded pressure disagreement with a riskier cut.
        if(typeof n.pressure==='boolean'&&n.actual?.risk==='Safe'){
          const fold=!n.pressure&&n.level!=='Trade-off'&&n.level!=='Risky push'&&
            ['Medium','High'].includes(n.other?.risk);
          add('fold','defense',Number(fold),1,'Review');
        }
        if(typeof n.calls==='boolean'&&typeof n.reason==='string'&&['Chi','Pon','Kan'].includes(n.move)){
          const uncertain=!n.calls&&n.reason.includes('Check for a reliable open yaku');
          add('openYaku','call',Number(uncertain),1,'Review call');
        }
      }
    }
    const habits=[],critical=[];
    for(const g of groups.values()){
      const {affected,games,...fields}=g;
      const hands=affected.size,matches=games.size;
      if(!hands)continue;
      const recurring=hands>=3&&matches>=2;
      if(!recurring&&g.severity<90)continue;
      const percent=g.opportunities>=10?Math.round(100*g.frequency/g.opportunities):null;
      const confidence=matches>=5&&hands>=8?'High':matches>=3&&hands>=5?'Moderate':'Limited';
      (recurring?habits:critical).push({...fields,hands,matches,percent,confidence});
    }
    const rank=(a,b)=>b.matches-a.matches||b.hands-a.hands||b.severity-a.severity||(a.id<b.id?-1:a.id>b.id?1:0);
    return {habits:habits.sort(rank),critical:critical.sort(rank),hands:rows.length};
  }
  return {analyze};
})();
if(typeof module!=='undefined')module.exports=Coaching;
