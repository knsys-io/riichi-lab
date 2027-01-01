const Course=(()=>{
  // Chapter title, two worked examples, extra practice, independent exam question.
  const units=[
    ['Hand building',['1_0','1_2'],'start-shanten','123m456p789s444z66s','Which part of this hand is the pair?','66s','444z','789s','The four sets use twelve tiles. The two identical 6s complete the standard hand.'],
    ['Five-block efficiency',['0_0','0_1'],'start-efficiency','123m456p45s34m77z9p','Keeping four group candidates and a pair, which tile is extra?','9p','7z','3m','123m, 456p, 45s and 34m can form the groups. Removing 9p preserves both sides of the unfinished sequences and the red dragon pair.'],
    ['Complex shapes and backfire',['0_3','0_6'],'wwyd-book0','779p','You cut 9p. Which draw would have completed a sequence using that tile?','8p','6p','7p','The lost sequence is 789p. A 7p draw still completes a triplet after discarding 9p.'],
    ['Yaku and hand value',['1_3','1_4'],'start-yaku','123m456p789s45m22p','Closed ron on 6m with no dora or declarations. Which yaku applies?','Pinfu','Tanyao','Yakuhai','All four groups are sequences, the pair is a simple tile and 45m waits on both sides. Terminals rule out tanyao.'],
    ['Calling decisions',['0_11','1_12'],'advanced-call','34m','Who can supply a 5m discard for chi?','Player on your left','Player across','Player on your right','Only the previous player in turn order can supply a chi. Pon and ron can use any opponent’s discard.'],
    ['Riichi judgment',['1_8','1_1'],'advanced-reach','123m456p789s45m22p','You discarded 3m earlier. Can declaring riichi let you ron 6m on this wait?','No, both ends are furiten','Yes, only 3m is blocked','Yes, riichi clears furiten','3m also completes the shape. An own discard on any winning rank blocks ron across the entire wait. Tsumo is still possible.'],
    ['Reading opponents',['1_10','1_11'],'defense-home','4p','An opponent in riichi discarded 4p. Which tile is guaranteed safe against their ron?','4p','1p','7p','Their own discard is genbutsu. Suji cannot exclude a pair or closed wait.'],
    ['Push or fold',['1_9','1_13'],'defense-sim','7s','You have a cheap hand three steps from ready. Two opponents declared riichi and both discarded 7s. What is the defensive play?','Fold with 7s','Push an unseen 5p','Declare a kan for extra dora','7s is safe against both declarations. A distant, low-value hand rarely justifies taking a fresh risk.'],
    ['Placement strategy',['1_7','1_14'],'advanced-final','','You trail the leader by 5,000. You ron the leader for 3,900 with no bonuses. What is your new margin?','Ahead by 2,800','Behind by 1,100','Ahead by 3,900','You gain 3,900 and the leader loses 3,900. The 7,800 swing erases the 5,000 gap.'],
    ['Practical decisions',['0_10','0_12'],'advanced-auto','45p','You need a quick win. Three 3p and two 6p are visible elsewhere. How many unseen copies complete this block?','3','5','8','One 3p and two 6p remain unseen. They could be in opponents’ hands or the dead wall.']
  ];
  const button=(key,name,cls='text-btn')=>btn('course-'+key,name,cls);
  const state=()=>saved.course??={passed:{},best:0};
  const mastered=i=>units[i][1].every(k=>state().passed[k]);
  const count=()=>units.filter((_,i)=>mastered(i)).length;
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  function banner(){
    const n=count(),next=units.findIndex((_,i)=>!mastered(i));
    return '<section class="panel path-intro"><div><span class="eyebrow">Learning path · '+n+' / 10 chapters</span><h2>'+
      (state().exam?'Resume final assessment':n===10?(state().best>=8?'Course complete':'Ready for the final assessment'):units[next][0])+
      '</h2></div><progress value="'+n+'" max="10" aria-label="Chapters mastered"></progress>'+button('home','View path '+icon('arrow'),'primary')+'</section>';
  }
  function overview(){
    const n=count();
    page.innerHTML='<div class="title"><h1>Learning path</h1>'+btn('go-home','Training','text-btn')+'</div>'+
      BeginnerUI.link()+'<p>Explore in any order. Solve both examples in each chapter to unlock a ten-question final. Score 8 or more to complete the course.</p>'+
      '<div class="path-grid">'+units.map(([title,keys,extra],i)=>{
        const hits=keys.filter(k=>state().passed[k]).length;
        return '<section class="panel block"><div class="eyebrow">Chapter '+(i+1)+' · '+(hits===2?'Mastered':hits+' / 2')+'</div><h2>'+title+'</h2>'+
          keys.map(k=>button('lesson_'+k,(state().passed[k]?'✓ ':'')+lesson(k)[2],'book-row')).join('')+
          btn(extra,'Extra practice '+icon('arrow'),'text-btn')+'</section>';
      }).join('')+'</div><section class="panel block path-final"><h2>Final assessment · '+n+' / 10 chapters</h2>'+
      (n<10?'<p>Finish the remaining examples to unlock the final.</p>':button('exam',state().exam?'Resume assessment':'Start assessment','primary'))+
      '<p>Best score · '+state().best+' / 10</p></section>';
  }
  const lesson=k=>{const [b,i]=k.split('_');return StudyLessons[b][i];};
  let key,order,pick;
  function paint(){
    const d=state(),exam=!key&&d.exam;
    const i=exam?exam.sequence[exam.i]:units.findIndex(u=>u[1].includes(key));
    const [title,keys,,...final]=units[i];
    const [note,hand,prompt,a,b,c,reason]=exam?['',...final]:lesson(key).slice(3);
    const checked=pick!==null;
    page.innerHTML='<div class="session study"><div class="section-title">'+button('home','← Learning path')+
      '<span>'+(exam?'Final · '+(exam.i+1)+' / 10':'Chapter '+(i+1))+'</span></div><section class="panel block chapter"><h1>'+title+'</h1>'+
      (note?'<p>'+note+'</p>':'')+(hand?'<div class="felt">'+strip(M.parse(hand))+'</div>':'')+'<h2>'+prompt+'</h2>'+
      order.map(v=>'<button class="study-choice '+(checked?(v===0?'right':pick===v?'wrong':''):'')+'" data-action="course-pick_'+v+'" '+(checked?'disabled':'')+'>'+[a,b,c][v]+'</button>').join('')+
      (checked?'<div class="study-feedback" role="status"><strong>'+(pick===0?'Correct':'Review this choice')+'</strong><p>'+reason+'</p></div>'+
        (exam?button('next',exam.i===9?'See results':'Next question','primary'):pick!==0?button('lesson_'+key,'Try again','primary'):
          keys[0]===key?button('lesson_'+keys[1],'Next example','primary'):button('home','Back to path','primary')):'')+'</section></div>';
  }
  function handle(a){
    go('home',false);
    const d=state();
    if(a==='home')return overview();
    if(a.startsWith('lesson_')){
      key=a.slice(7);pick=null;order=shuffle([0,1,2]);
    }else if(a==='exam'&&count()===10){
      key=null;
      const e=d.exam??={sequence:shuffle(units.map((_,i)=>i)),i:0,answers:[],order:shuffle([0,1,2])};
      order=e.order;pick=e.answers[e.i]??null;
    }else if(a.startsWith('pick_')&&pick===null){
      pick=Number(a.slice(5));
      if(!key)d.exam.answers.push(pick);
      else if(!pick)d.passed[key]=true;
      if(typeof Profiles!=='undefined')Profiles.track();
    }else if(a==='next'&&d.exam&&pick!==null){
      const e=d.exam;
      if(++e.i===10){
        const total=e.answers.filter(v=>v===0).length;
        d.best=Math.max(total,d.best);delete d.exam;persist();
        page.innerHTML='<section class="panel session block"><h1>'+total+' / 10 · '+(total>=8?'Course complete':'Review and retry')+'</h1>'+
          e.sequence.map((j,i)=>button('lesson_'+units[j][1][0],(e.answers[i]?'Review · ':'✓ ')+units[j][0],'book-row')).join('')+button('home','Learning path','primary')+'</section>';
        return;
      }
      pick=null;order=e.order=shuffle([0,1,2]);
    }else return overview();
    persist();paint();
  }
  return {banner,handle,count};
})();
