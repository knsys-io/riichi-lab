// Portable, local-only snapshots. Parsing and preview never write to storage.
const Backup=(()=>{
  const doubleRules=['doubleKokushi','doubleSuuankou','doubleChuuren','doubleDaisuushii'];
  const limit=16*1024*1024;
  function encode(data){
    return JSON.stringify({format:'riichi-lab',version:1,created:new Date().toISOString(),data});
  }
  function decode(text){
    const ok=value=>{if(!value)throw Error('Invalid Riichi Lab backup');};
    const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
    const tile=t=>Number.isInteger(t)&&t>=0&&t<=36;
    const list=(x,fn)=>Array.isArray(x)&&x.every(fn);
    ok(typeof text==='string'&&text.length<=limit);
    const doc=JSON.parse(text);
    ok(doc?.format==='riichi-lab'&&doc.version===1&&record(doc.data)&&typeof doc.created==='string'&&Number.isFinite(Date.parse(doc.created)));
    const d=doc.data;
    function inspect(x,depth=0){
      ok(depth<48);
      if(typeof x==='string')ok(!/[<"]/.test(x));
      if(typeof x==='number')ok(Number.isFinite(x));
      if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){
        ok(!Object.hasOwn(Object.prototype,k)&&k!=='prototype'&&!/[<"]/.test(k));
        if(depth===0&&k==='history')continue; // Serialized drill keys, never rendered.
        inspect(v,depth+1);
      }
    }
    inspect(d);
    ok(record(d.history)&&record(d.skills)&&record(d.stats));
    for(const [key,value] of Object.entries(d.history))ok(/^[a-z]+$/i.test(key)&&!Object.hasOwn(Object.prototype,key)&&list(value,x=>typeof x==='string'&&!x.includes('<')));
    for(const key of ['positions','missed','sessions'])ok(list(d[key],record));
    for(const key of ['results','films','redo','lastReview'])if(d[key]!=null)ok(list(d[key],record));
    for(const v of Object.values(d.stats))ok(Number.isInteger(v?.right)&&Number.isInteger(v.total)&&v.total>=v.right&&v.right>=0);
    const question=q=>record(q)&&Array.isArray(q.choices)&&Array.isArray(q.answers)&&typeof q.topic==='string';
    const natural=x=>Number.isSafeInteger(x)&&x>=0;
    const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
      Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
    const stage=x=>natural(x)&&x<=4;
    const categories=(typeof module==='undefined'?Report:require('./report')).concepts;
    const known=k=>typeof k==='string'&&Object.hasOwn(categories,k);
    if(d.dojo!==undefined)ok(record(d.dojo)&&Object.values(d.dojo).every(log=>list(log,v=>typeof v==='boolean')));
    if(d.conceptPractice!==undefined)ok(record(d.conceptPractice)&&Object.entries(d.conceptPractice).every(([k,v])=>
      known(k)&&record(v)&&Object.values(v).every(natural)));
    // Old quiz mistakes predate the spaced review schedule.
    ok(d.missed.every(q=>question(q)&&(q.due===undefined||date(q.due))&&(q.stage===undefined||stage(q.stage))));
    for(const session of [d.paused,d.daily,d.personal])if(session)
      ok(list(session.deck,question)&&session.deck.length&&Number.isInteger(session.i)&&session.deck[session.i]&&Array.isArray(session.results)&&Array.isArray(session.picks));
    if(d.mastery)for(const k of ['speed','defense','value','reach','call','score','final'])ok(Array.isArray(d.mastery[k]?.last));
    const pair=x=>list(x,natural)&&x.length===2&&x[0]<=x[1];
    const id=x=>typeof x==='string'&&x.trim().length>0;
    for(const r of d.results||[])ok(list(r.errors,x=>typeof x==='string')&&
      (r.concepts===undefined||list(r.concepts,known))&&(r.recordId===undefined||id(r.recordId))&&
      ['efficient','pressure','reach'].every(k=>pair(r[k]))&&(r.calls===undefined||pair(r.calls)));
    const validRules=rules=>rules===undefined||(record(rules)&&
      doubleRules.every(k=>rules[k]===undefined||typeof rules[k]==='boolean')&&
      (rules.renhou===undefined||[0,1,2].includes(rules.renhou))&&
      (rules.tobi===undefined||typeof rules.tobi==='boolean'));
    const validSeats=a=>a===undefined||(list(a,i=>Number.isInteger(i)&&i>=0&&i<4)&&new Set(a).size===a.length);
    ok(validRules(d.rules));
    const validSettlement=s=>s===undefined||(typeof module==='undefined'?Settlement:require('./settlement')).valid(s);
    const tape=t=>record(t)&&validSettlement(t.settlement)&&validRules(t.rules)&&validSeats(t.bankrupt)&&Array.isArray(t.frames)&&t.frames.length&&Array.isArray(t.seats)&&t.seats.length===4;
    for(const f of d.films||[])ok(list(f.hands,t=>tape(t)&&Array.isArray(t.notes)));
    for(const q of d.redo||[])ok(tape(q.snapshot)&&record(q.n)&&id(q.id)&&
      (q.recordId===undefined||id(q.recordId))&&date(q.due)&&stage(q.stage));
    if(d.match){
      const g=d.match;
      ok(validRules(g.rules)&&validSeats(g.result?.bankrupt));
      if(g.history!=null)ok(list(g.history,h=>record(h)&&validSeats(h.bankrupt)));
      if(g.recording)ok(validSettlement(g.recording.settlement)&&validRules(g.recording.rules)&&validSeats(g.recording.bankrupt));
      ok([1,4,8].includes(g.length)&&['turn','react','result'].includes(g.phase)&&list(g.wall,tile)&&list(g.dead,tile)&&g.dead.length===14);
      ok(list(g.players,p=>list(p.hand,tile)&&list(p.river,tile)&&list(p.melds,a=>list(a,tile)))&&g.players.length===4&&list(g.scores,Number.isFinite)&&g.scores.length===4);
    }
    if(d.puzzleBook!=null)ok(Number.isInteger(d.puzzleBook)&&d.puzzleBook>=0&&d.puzzleBook<=5);
    if(d.puzzleIndex!=null){
      ok(record(d.puzzleIndex));
      const books=typeof module==='undefined'?PuzzleBank:require('./puzzles');
      const community=typeof module==='undefined'?CommunityBank:require('./community');
      const banks=[...books,null,...community];
      for(const [key,index] of Object.entries(d.puzzleIndex)){
        const bank=banks[key];
        ok(Array.isArray(bank)&&Number.isInteger(index)&&index>=0&&index<bank.length);
      }
    }
    if(d.drillSize!=null)ok([5,10,15].includes(d.drillSize));
    if(d.pace!=null)ok([300,530,950].includes(d.pace));
    if(d.weeklyGoal!=null)ok(Number.isInteger(d.weeklyGoal)&&d.weeklyGoal>=1&&d.weeklyGoal<=7);
    if(d.activity)ok(record(d.activity)&&Object.entries(d.activity).every(([k,n])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isFinite(Date.parse(k))&&Number.isInteger(n)&&n>0));
    if(d.course){
      ok(record(d.course.passed)&&Number.isInteger(d.course.best)&&d.course.best>=0&&d.course.best<=10);
      const e=d.course.exam;
      if(e)ok(list(e.sequence,x=>Number.isInteger(x)&&x>=0&&x<10)&&e.sequence.length===10&&new Set(e.sequence).size===10&&
        Number.isInteger(e.i)&&e.i>=0&&e.i<10&&list(e.answers,v=>[0,1,2].includes(v))&&[e.i,e.i+1].includes(e.answers.length)&&
        list(e.order,v=>[0,1,2].includes(v))&&new Set(e.order).size===3&&e.order.length===3);
    }
    return {data:d,date:new Date(doc.created).toLocaleDateString()};
  }
  let pending=null;
  function download(){
    const url=URL.createObjectURL(new Blob([encode(saved)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='riichi-lab-'+Profiles.name().replaceAll(' ','-')+'-'+day()+'.json';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  async function choose(input){
    const file=input.files?.[0];
    if(!file)return;
    pending=null;input.value='';
    try{
      if(file.size>limit)throw Error();
      const {data,date}=decode(await file.text());
      pending=JSON.stringify(data);
      show('Restore your backup?',`<p>Saved on ${date} · ${data.results?.length||0} hands · ${Object.values(data.puzzleMarks||{}).filter(Boolean).length} solved puzzles · ${data.match?'includes a match':'no match in progress'}</p>
        <p>This replaces progress, settings and replays for ${Profiles.name()} only. Close other tabs first. You can export your current progress before continuing.</p>
        <div class="film-tools">${btn('backup-export','Export current save','text-btn')}${btn('close','Cancel')}${btn('backup-confirm','Replace and reload','primary')}</div>`);
    }catch{show('Cannot read backup','<p>Choose a valid Riichi Lab JSON export under 16 MB. Your current progress is unchanged.</p>');}
  }
  function handle(action){
    if(action==='export')return download();
    if(action==='import')return $('backup-file').click();
    if(action!=='confirm'||!pending||!modal.open||!modal.querySelector('[data-action="backup-confirm"]'))return;
    try{localStorage.setItem(saveKey,pending);}
    catch{return show('Restore failed','<p>Browser storage is unavailable or full. Your current progress is unchanged.</p>');}
    Dojo.clearDraft();pending=null;window.location.reload();
  }
  return {encode,decode,choose,handle};
})();
if(typeof module!=='undefined')module.exports=Backup;
