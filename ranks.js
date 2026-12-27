const Ranks=(()=>{
  const names=['Beginner','Intermediate','Advanced','Expert'];
  const goals=[{wins:5,hits:0},{wins:15,hits:4},{wins:30,hits:5}];
  const topics={efficiency:'speed',shanten:'speed',waits:'speed',defense:'defense',yaku:'value',dora:'value',score:'score',fu:'score',rules:'final'};
  const matchFields={efficient:'speed',pressure:'defense',calls:'call',reach:'reach'};
  const skills=['speed','defense','value','call','reach','final','score'];
  function add(d,k,correct,exam=false){
    if(!k||!skills.includes(k))return;
    const skill=d.mastery[k];
    if(exam)skill.last=skill.last.concat(!!correct).slice(-5);
    skill.wins+=Number(correct);
    const before=skill.level;
    while(goals[skill.level]){
      const goal=goals[skill.level];
      if(skill.wins<goal.wins||goal.hits&&(skill.last.length<5||skill.last.filter(Boolean).length<goal.hits))break;
      skill.level++;
    }
    return skill.level>before?skill.level:0;
  }
  function matches(d){
    const results=d.results||[],prev=d.mastery.hands;
    for(const m of results.slice(prev))for(const [field,k] of Object.entries(matchFields)){
      if(m[field]?.[0])add(d,k,m[field][0]);
    }
    d.mastery.hands=results.length;
  }
  function init(d){
    if(d.mastery)return matches(d);
    d.mastery={hands:0};
    for(const k of skills)d.mastery[k]={wins:0,last:[],level:0};
    for(const [topic,s] of Object.entries(d.stats||{}))add(d,topics[topic],s.right);
    add(d,'speed',d.wwydStats?.right||0);
    for(let i=0;i<6;i++)add(d,'defense',d.defense?.[i]?.right||0);
    matches(d);
    for(const k of skills)for(const ok of d.advanced?.[k]||[])add(d,k,ok,true);
  }
  function record(k,ok,exam=false){
    if(typeof Profiles!=='undefined')Profiles.track();
    if(typeof Dojo!=='undefined')Dojo.track(k,ok);
    return add(saved,k,ok,exam);
  }
  function status(k,promotion){
    if(!k)return '';
    const s=saved.mastery[k],goal=goals[s.level];
    return '<p class="rank-note">'+(promotion?'Rank up · ':'')+Advanced.labels[k]+' · <b>'+names[s.level]+'</b> · '+s.wins+' correct'+
      (goal?.hits?' · Recent challenge '+s.last.filter(Boolean).length+'/'+s.last.length:'')+'</p>';
  }
  function panel(){
    const mastered=skills.filter(k=>saved.mastery[k].level===3).length;
    const suggestion=Advanced.profile().find(d=>saved.mastery[d.k].level<3);
    const card=k=>{
      const s=saved.mastery[k],goal=goals[s.level],label=Advanced.labels[k];
      const hits=s.last.filter(Boolean).length;
      const detail=goal?(s.wins>=goal.wins?'Practice goal met':(goal.wins-s.wins)+' more correct')+
        (goal.hits?' · Need '+goal.hits+' of 5 challenge answers':''):'All milestones reached';
      const marks=s.last.map(x=>x?'✓':'×').concat(Array(5-s.last.length).fill('·'));
      return '<section class="panel block rank-card"><div class="rank-top"><h3>'+label+'</h3><b class="tier tier-'+s.level+'">'+names[s.level]+'</b></div>'+
        '<p>'+s.wins+' correct'+(goal?' · Next up · '+names[s.level]:'')+'</p>'+
        '<progress aria-label="'+label+' practice goal" value="'+Math.min(s.wins,goal?.wins||30)+'" max="'+(goal?.wins||30)+'"></progress>'+
        '<p>'+detail+'</p><div class="rank-top"><span class="rank-marks" aria-label="'+hits+' correct in '+s.last.length+' challenge answers">'+marks.join(' ')+'</span>'+
        btn('advanced-'+k,'Challenge '+icon('arrow'),'text-btn')+'</div></section>';
    };
    return '<div class="section-title"><h2>Skill ranks</h2><span>'+mastered+' / 7 Expert</span></div>'+
      '<div class="rank-grid">'+skills.map(card).join('')+
      '<section class="panel block rank-card"><h3>Personal challenge</h3><p>'+(suggestion?Advanced.tips[suggestion.k]:'All seven skills are at Expert. Keep practicing to stay sharp.')+'</p>'+
      (suggestion?btn('advanced-'+suggestion.k,'Train '+Advanced.labels[suggestion.k],'primary'):'')+'</section></div>'+
      '<details class="rank-guide"><summary>How promotions work</summary><p>Intermediate takes 5 correct decisions. Advanced takes 15 plus 4 correct in the last 5 challenges. Expert takes 30 plus 5 out of 5. Earned ranks stay unlocked. These are training milestones independent of bot difficulty.</p>'+
      '<p>Each mark is one challenge answer, newest on the right of the completed marks. Advanced WWYD counts for its focus skill. Push or fold counts for Defense when both the plan and cut match. Fu and payment drills count for Scoring.</p>'+
      '<p>Practice totals also include drills, WWYD book and generated problems, Defense Academy and tracked match decisions. Waits and shanten count toward efficiency, dora and yaku toward hand value, and table rules toward awareness. Earlier attempts count where browser history is available. Older scoring totals lack an answer sequence, so new drills fill those marks.</p></details>';
  }
  return {init,add,matches,record,panel,status,topics,names};
})();
if(typeof module!=='undefined')module.exports=Ranks;
