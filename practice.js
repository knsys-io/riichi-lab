const Practice = ((drills)=>{
  const levels=['Beginner','Intermediate','Advanced'];
  const intervals=[1,3,7,14];
  // Use the visible problem, ignoring option order, feedback and review metadata.
  function key(q){
    const parts=[q.topic,q.prompt,q.note,q.hand,q.win,q.rivers,q.indicator,q.rack?q.choices:null];
    if(q.context)parts.push(q.context);
    return JSON.stringify(parts);
  }
  function level(data,topic){
    if(data.difficulty!=='Auto')return Math.max(0,levels.indexOf(data.difficulty));
    return data.skills[topic]?.level??0;
  }
  function due(data,today){
    return data.missed.filter(q=>!q.due||q.due<=today)
      .sort((a,b)=>(a.due||'').localeCompare(b.due||''));
  }
  function nextDay(today,days){
    const date=new Date(today+'T00:00:00Z');
    date.setUTCDate(date.getUTCDate()+days);
    return date.toISOString().slice(0,10);
  }
  function record(data,q,ok,today,review){
    const topic=q.topic,id=key(q);
    const skill=data.skills[topic]??={level:0,recent:[]};
    if(!review&&data.difficulty==='Auto'&&q.level===skill.level){
      skill.recent.push(Number(ok));
      skill.recent=skill.recent.slice(-5);
      if(skill.recent.length===5){
        const hits=skill.recent.reduce((a,b)=>a+b,0);
        const next=Math.max(0,Math.min(2,skill.level+(hits>=4?1:hits<=2?-1:0)));
        if(next!==skill.level){skill.level=next;skill.recent=[];}
      }
    }
    const old=data.missed.find(item=>key(item)===id);
    if(review&&(!old||old.due>today))return;
    if(ok&&(!old||!review))return;
    data.missed=data.missed.filter(item=>key(item)!==id);
    const stage=ok?(old.stage||0)+1:0;
    if(stage<=intervals.length){
      data.missed.push({...q,stage,due:stage?nextDay(today,intervals[stage-1]):today});
    }else{
      // Keep graduated items at the back of the existing repeat rotation.
      remember(data,topic,id);
    }
    data.missed=data.missed.slice(-100);
  }
  function remember(data,topic,id){
    const history=data.history[topic]||[];
    data.history[topic]=history.filter(x=>x!==id).concat(id).slice(-100);
  }
  function fresh(data,topic,random,index,used,previewOnly=false){
    const history=data.history[topic]||[];
    const pending=new Set(data.missed.map(key));
    let best,oldest=Infinity;
    for(let j=0;j<50;j++){
      const q=drills.generate(topic,random,index+j,level(data,topic)),id=key(q);
      if(used.has(id))continue;
      const age=history.indexOf(id)+(pending.has(id)?1000:0);
      if(age<oldest){best=q;oldest=age;}
      if(age===-1)break;
    }
    if(!best&&previewOnly)return null;
    if(!best)throw Error('No distinct question available.');
    const id=key(best);
    if(!previewOnly)remember(data,topic,id);
    used.add(id);
    return best;
  }
  const preview=(data,topic,random,index,used)=>fresh(data,topic,random,index,used,true);
  return {preview,key,remember,levels,level,due,record,fresh,nextDay};
})(typeof module==='undefined'?Drills:require('./drills'));
if(typeof module!=='undefined')module.exports=Practice;
