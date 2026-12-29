// Portable, local-only snapshots. Parsing and preview never write to storage.
const Backup=(()=>{
  const doubleRules=['doubleKokushi','doubleSuuankou','doubleChuuren','doubleDaisuushii'];
  const limit=16*1024*1024;
  function encode(data){
    return JSON.stringify({format:'riichi-lab',version:1,created:new Date().toISOString(),data});
  }
  const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const list=(x,fn)=>Array.isArray(x)&&x.every(fn);
  const natural=x=>Number.isSafeInteger(x)&&x>=0;
  const tile=t=>natural(t)&&t<=36;
  const seat=i=>natural(i)&&i<4;
  const four=(a,fn)=>list(a,fn)&&a.length===4;
  const unique=(a,fn)=>list(a,fn)&&new Set(a).size===a.length;
  const validSeats=a=>a===undefined||unique(a,seat);
  const flags=(o,keys)=>keys.every(k=>o[k]===undefined||typeof o[k]==='boolean');
  const points=n=>Number.isSafeInteger(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER/4&&n%100===0;
  const scores=a=>four(a,points);
  const sum=a=>a.reduce((n,x)=>n+x,0);
  const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
  const seed=n=>n==null||natural(n)&&n<=0xffffffff;
  const validRules=rules=>rules===undefined||record(rules)&&
    flags(rules,[...doubleRules,'firstTurn','double','aborts','nagashi','pao','tobi','agari','west','kiriage'])&&
    ['renhou','ron'].every(k=>rules[k]===undefined||[0,1,2].includes(rules[k]));
  const validSettlement=s=>s===undefined||(typeof module==='undefined'?Settlement:require('./settlement')).valid(s);

  // Packed replay strings use character code 65 + physical tile or index.
  const packed=s=>typeof s==='string'&&/^[A-e]*$/.test(s);
  const pack=a=>a.map(x=>String.fromCharCode(65+x)).join('');
  function validRecording(g,t){
    if(!record(t)||!validSettlement(t.settlement)||!validRules(t.rules)||!validSeats(t.bankrupt)||
       !four(t.seats,a=>list(a,p=>Array.isArray(p)&&packed(p[0])&&packed(p[1])&&
         typeof p[2]==='string'&&list(p[3],packed)&&packed(p[4])&&packed(p[5]))))return false;
    if(['round','length','honba','aka','firstDealer'].some(k=>t[k]!==undefined&&t[k]!==g[k]))return false;
    if(t.deal&&(!packed(t.deal.wall)||!packed(t.deal.dead)||t.deal.dead.length!==14||
       !natural(t.deal.kans)||t.deal.kans>g.kans||t.deal.wall.length>69))return false;
    if(!list(t.frames,f=>Array.isArray(f)&&seat(f[0])&&['turn','react','result'].includes(f[1])&&
       natural(f[2])&&f[2]<=69&&packed(f[3])&&f[3].length>=1&&f[3].length<=5&&
       natural(f[4])&&scores(f[5])&&sum(f[5])+1000*f[4]===100000&&
       (f[6]===-1?f[7]===-1&&f[1]!=='react':seat(f[6])&&tile(f[7]))&&
       packed(f[8])&&[0,1].includes(f[9])&&[0,1,2].includes(f[10])&&[0,1].includes(f[11])&&
       [0,1].includes(f[12])&&four(f[13],(k,i)=>natural(k)&&k<t.seats[i].length)&&seed(f[15]))||!t.frames.length)return false;
    const f=t.frames.at(-1);
    if(f[0]!==g.turn||f[1]!==g.phase||f[2]!==g.wall.length||f[3]!==pack(g.dead.slice(4,5+g.kans))||
       f[4]!==g.sticks||!same(f[5],g.scores)||f[6]!==(g.last?.from??-1)||f[7]!==(g.last?.tile??-1)||
       f[8]!==pack(g.banned)||f[9]!==Number(!!g.called)||f[10]!== (g.rob==='concealed'?2:Number(!!g.rob))||
       f[11]!==Number(!!g.pending)||f[12]!==Number(!!g.replacement)||f[15]!=null&&f[15]!==g.botSeed)return false;
    if(t.deal){
      // Replacement draws consume the front of the live wall, ordinary draws the back.
      const offset=g.kans-t.deal.kans;
      if(t.deal.wall.length!==t.frames[0][2]||t.deal.wall.slice(offset,offset+g.wall.length)!==pack(g.wall)||
         t.deal.dead.slice(0,t.deal.kans)+t.deal.wall.slice(0,offset)+t.deal.dead.slice(g.kans)!==pack(g.dead))return false;
    }
    return g.players.every((p,i)=>{
      const a=t.seats[i][f[13][i]];
      // Manual rearrangement need not create a new frame.
      const hand=pack(p.hand);
      const matches=a[0]===hand||!i&&g.unsorted&&[...a[0]].sort().join('')===[...hand].sort().join('');
      return matches&&a[1]===pack(p.river)&&
        a[2]===pack(p.taken)&&same(a[3],p.melds.map(pack))&&a[4]===pack(p.concealedKans)&&a[5]===pack(p.passed)&&
        a[6]===+!!p.riichi&&a[7]===+!!p.temporary&&a[8]===+!!p.ippatsu&&a[9]===+!!p.locked&&
        a[10]===(p.declared??-1)&&(a[12]===undefined||a[12]===!!p.double);
    });
  }

  function validResult(g){
    const r=g.result,h=g.history.at(-1);
    if(!record(r)||!h||!same(h.scores,g.scores)||h.winner!==r.winner||
       typeof r.end!=='boolean'||typeof r.repeat!=='boolean'||r.end&&r.repeat||
       !validSeats(r.bankrupt)||!validSeats(r.winners)||!scores(r.before)||
       !list(r.ready,x=>typeof x==='boolean')||typeof r.tsumo!=='boolean')return false;
    const winners=r.winners??(r.winner===null?[]:[r.winner]);
    if(h.winners&&!same(h.winners,winners)||r.leftover!==undefined&&!natural(r.leftover))return false;
    if(r.awards!==undefined){
      if(!list(r.awards,a=>record(a)&&winners.includes(a.i)&&scores(a.charges)&&
          list(a.score?.payment?.amounts,points)&&a.score.payment.amounts.length===(r.tsumo?3:1))||
          !same(r.awards.map(a=>a.i),winners)||winners.length&&!r.tsumo&&!g.last)return false;
      // Check recorded transfers against the score delta without rescoring.
      const settlement=typeof module==='undefined'?Settlement:require('./settlement');
      if(!settlement.valid(settlement.summary(g,g.firstDealer??g.round%4)))return false;
    }
    if(r.winner===null)return !winners.length&&!r.score&&!r.tsumo&&
      (r.aborted?r.ready.length===0:!g.wall.length&&r.ready.length===4);
    if(!seat(r.winner)||!winners.includes(r.winner)||r.aborted||r.ready.length)return false;
    if(r.nagashi)return r.tsumo&&!g.wall.length;
    const s=r.score;
    const award=r.awards?.find(a=>a.i===r.winner);
    if(award&&s?.payment?.total!==award.score.payment.total)return false;
    return (r.tsumo?r.winner===g.turn&&winners.length===1:g.last&&!winners.includes(g.last.from))&&
      record(s)&&record(s.payment)&&list(s.payment.amounts,points)&&points(s.payment.total)&&
      list(s.parts,record)&&list(s.groups,a=>list(a,tile))&&list(s.yaku,record);
  }

  // Validate a snapshot in place without dealing, settling or normalizing it.
  function validMatch(g){
    const m=typeof module==='undefined'?Mahjong:require('./engine');
    if(!record(g)||![1,4,8].includes(g.length)||!seat(g.turn)||!natural(g.round)||
       g.round>=(g.length===8?12:g.length)||!['turn','react','result'].includes(g.phase)||
       !validRules(g.rules)||!seed(g.botSeed)||!natural(g.kans)||g.kans>4||
       !natural(g.sticks)||!natural(g.honba)||!scores(g.scores)||sum(g.scores)+1000*g.sticks!==100000||
       !scores(g.start)||!natural((100000-sum(g.start))/1000)||!list(g.log,x=>typeof x==='string')||
       !list(g.history,h=>record(h)&&scores(h.scores)&&validSeats(h.bankrupt)&&validSeats(h.winners)&&
         (h.winner===null||seat(h.winner))&&(h.notes===undefined||list(h.notes,record)))||
       !flags(g,['aka','called','pending','replacement','unsorted','blind','physical'])||
       ![undefined,false,true,'concealed'].includes(g.rob)||
       g.firstDealer!==undefined&&!seat(g.firstDealer)||
       g.lineup!==undefined&&(!four(g.lineup,seat)||!validSeats(g.lineup)||g.lineup[0]!==0)||
       g.difficulty!==undefined&&!seat(g.difficulty)||
       g.styles!==undefined&&(!list(g.styles,n=>natural(n)&&n<=4)||g.styles.length!==3)||
       g.preferences!==undefined&&(!list(g.preferences,n=>Number.isInteger(n)&&n>=-1&&n<=4)||g.preferences.length!==3)||
       !list(g.wall,tile)||g.wall.length>69||!list(g.dead,tile)||g.dead.length!==14||
       !four(g.players,record)||!list(g.banned,t=>tile(t)&&t<34))return false;
    const result=g.phase==='result',react=g.phase==='react',actor=g.players[g.turn],last=g.last;
    if(last!=null&&(!record(last)||!seat(last.from)||!tile(last.tile)))return false;
    if(result?!validResult(g):g.result!=null)return false;
    if(g.notes!==undefined&&!list(g.notes,record)||g.decisions!==undefined&&!list(g.decisions,record))return false;
    if((react||g.rob||g.pending||result&&g.result.winner!==null&&!g.result.tsumo)&&
       (!last||last.from!==g.turn||!g.rob&&(!Array.isArray(actor.river)||actor.river.at(-1)!==last.tile)))return false;
    const extra=g.phase==='turn'||g.rob||result&&(g.result.tsumo&&!g.result.nagashi||
      g.result.aborted==='Nine terminals and honors');
    const stock=Array(37).fill(0),claims=[];
    for(const t of m.wall(!!g.aka))stock[t]++;
    for(const t of [...g.wall,...g.dead])stock[t]--;
    let kans=0,open=0,declarations=0;
    for(const [i,p] of g.players.entries()){
      if(!list(p.hand,tile)||!list(p.river,tile)||!list(p.passed,tile)||
         !unique(p.taken,j=>natural(j)&&j<p.river.length)||
         !list(p.melds,a=>list(a,tile)&&m.validMeld(a))||p.melds.length>4||
         !unique(p.concealedKans,j=>natural(j)&&p.melds[j]?.length===4)||
         p.hand.length!==13-3*p.melds.length+Number(!!extra&&i===g.turn)||
         !flags(p,['riichi','temporary','locked','double','ippatsu'])||
         !p.riichi&&(p.locked||p.double||p.ippatsu||p.passed.length)||
         p.sources!==undefined&&(!Array.isArray(p.sources)||p.sources.length>p.melds.length))return false;
      if(p.riichi){
        declarations++;
        if(p.melds.length!==p.concealedKans.length||!p.river.length||
           p.declared!==undefined&&(!natural(p.declared)||p.declared>=p.river.length))return false;
      }
      for(const t of p.hand)stock[t]--;
      p.river.forEach((t,j)=>{if(p.taken.includes(j))claims.push({from:i,tile:t});else stock[t]--;});
      for(const [j,a] of p.melds.entries()){
        if(a.length===4)kans++;
        if(!p.concealedKans.includes(j))open++;
        for(const t of a)stock[t]--;
      }
    }
    if(stock.some(n=>n!==0)||kans!==g.kans||open!==claims.length)return false;
    for(const [i,p] of g.players.entries()){
      for(const [j,source] of (p.sources||[]).entries()){
        if(source==null)continue;
        const a=p.melds[j],k=claims.findIndex(c=>c.from===source.from&&c.tile===source.tile);
        if(k<0||source.from===i||m.base(a[0])!==m.base(a[1])&&(source.from+1)%4!==i||p.concealedKans.includes(j)||!a.includes(source.tile)||
           source.added!==undefined&&(a.length!==4||!a.includes(source.added)))return false;
        claims.splice(k,1);
      }
    }
    if(g.called&&(!g.banned.length||actor.melds.at(-1)?.length!==3||
        !actor.melds.at(-1).some(t=>m.base(t)===g.banned[0])||g.replacement||g.rob||actor.riichi)||
       !g.called&&g.banned.length||g.replacement&&!actor.melds.some(a=>a.length===4))return false;
    if(react&&actor.taken.includes(actor.river.length-1)&&!g.rob)return false;
    if(g.rob){
      if(g.phase==='turn'||g.pending||!g.wall.length||kans===4||!actor.hand.includes(last.tile))return false;
      const matches=t=>m.base(t)===m.base(last.tile);
      if(g.rob==='concealed'?actor.hand.filter(matches).length!==4:
         actor.riichi||!actor.melds.some(a=>a.length===3&&a.every(matches)))return false;
      if(g.rob==='concealed'){
        const sc=typeof module==='undefined'?Scoring:require('./score');
        const eligible=(p,i)=>i!==g.turn&&!p.temporary&&!p.locked&&!p.melds.length&&
          !p.river.some(matches)&&sc.isKokushi(p.hand.concat(last.tile));
        if(!g.players.some(eligible))return false;
      }
    }
    if(g.pending&&(g.phase==='turn'||g.called||actor.riichi||actor.melds.length!==actor.concealedKans.length||
        g.wall.length<4||(result?g.result.before:g.scores)[g.turn]<1000||
        m.distance(m.counts(actor.hand),actor.melds.length,m.counts(actor.melds.flat()))!==0))return false;
    // Only accepted declarations have paid their deposit before settlement.
    const before=result?g.result.before:g.scores;
    if(!g.players.every((p,i)=>g.start[i]-before[i]===(p.riichi?1000:0)))return false;
    if(!result&&g.sticks<declarations)return false;
    if(g.phase==='turn'&&!g.called&&actor.temporary)return false;
    return g.recording==null||validRecording(g,g.recording);
  }

  const ok=value=>{if(!value)throw Error('Invalid Riichi Lab backup');};
  function inspect(x,depth=0,profile=false){
    ok(depth<48);
    if(typeof x==='string')ok(!/[<"]/.test(x));
    if(typeof x==='number')ok(Number.isFinite(x));
    if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){
      ok(!Object.hasOwn(Object.prototype,k)&&k!=='prototype'&&!/[<"]/.test(k));
      if(profile&&depth===0&&k==='history')continue; // Serialized drill keys, never rendered.
      inspect(v,depth+1);
    }
  }
  const practiceOutcome='Imported practice · No ladder or challenge credit';
  const importedPractice=g=>g.league?.outcome===practiceOutcome;
  function portableMatch(g){
    if(!validMatch(g)||g.replayId!=null&&!natural(g.replayId))return false;
    if(g.league!=null&&(!record(g.league)||typeof g.league.name!=='string'||!['','0','1','2'].includes(g.league.id)))return false;
    return true;
  }
  function encodeMatch(match){
    ok(portableMatch(match));
    return JSON.stringify({format:'riichi-lab-match',version:1,created:new Date().toISOString(),match});
  }
  function decodeMatch(text){
    ok(typeof text==='string'&&text.length<=limit);
    const doc=JSON.parse(text);
    ok(doc?.format==='riichi-lab-match'&&doc.version===1&&Object.keys(doc).length===4&&
       typeof doc.created==='string'&&Number.isFinite(Date.parse(doc.created)));
    inspect(doc);
    ok(portableMatch(doc.match));
    return {match:doc.match,date:new Date(doc.created).toLocaleDateString()};
  }

  function decode(text){
    ok(typeof text==='string'&&text.length<=limit);
    const doc=JSON.parse(text);
    ok(doc?.format==='riichi-lab'&&doc.version===1&&record(doc.data)&&typeof doc.created==='string'&&Number.isFinite(Date.parse(doc.created)));
    const d=doc.data;
    inspect(d,0,true);
    ok(record(d.history)&&record(d.skills)&&record(d.stats));
    for(const [key,value] of Object.entries(d.history))ok(/^[a-z]+$/i.test(key)&&!Object.hasOwn(Object.prototype,key)&&list(value,x=>typeof x==='string'&&!x.includes('<')));
    for(const key of ['positions','missed','sessions'])ok(list(d[key],record));
    for(const key of ['results','films','redo','lastReview'])if(d[key]!=null)ok(list(d[key],record));
    for(const v of Object.values(d.stats))ok(Number.isInteger(v?.right)&&Number.isInteger(v.total)&&v.total>=v.right&&v.right>=0);
    const question=q=>record(q)&&Array.isArray(q.choices)&&Array.isArray(q.answers)&&typeof q.topic==='string';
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
    ok(validRules(d.rules));
    const tape=t=>record(t)&&validSettlement(t.settlement)&&validRules(t.rules)&&validSeats(t.bankrupt)&&Array.isArray(t.frames)&&t.frames.length&&Array.isArray(t.seats)&&t.seats.length===4;
    for(const f of d.films||[])ok(list(f.hands,t=>tape(t)&&Array.isArray(t.notes)));
    for(const q of d.redo||[])ok(tape(q.snapshot)&&record(q.n)&&id(q.id)&&
      (q.recordId===undefined||id(q.recordId))&&date(q.due)&&stage(q.stage));
    if(d.match!=null)ok(validMatch(d.match));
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
  // Keep previews separate from full-profile restores. Opening another file
  // invalidates both the previous confirmation and any slower pending read.
  let pending=null,preview=null,selection=0;
  function resetSelection(){
    pending=preview=null;
    return ++selection;
  }
  function transferDialog(title,content){
    show(title,content);
    modal.className='match-transfer';
  }
  function transferError(title,message,actions){
    transferDialog(title,'<p role="alert">'+message+'</p><div class="film-tools">'+actions+btn('close','Close','text-btn')+'</div>');
  }
  function importFailure(message){
    transferError('Import failed',message+' Your current table and progress are unchanged.',
      (saved.match?btn('backup-exportMatch','Export current match','text-btn'):'')+btn('backup-importMatch','Choose match file','primary'));
  }
  function download(matchOnly=false){
    let url,link;
    try{
      const text=matchOnly?encodeMatch(saved.match):encode(saved);
      const blob=new Blob([text],{type:'application/json'});
      if(matchOnly&&blob.size>limit)return transferError('Match too large',
        'Match files can be up to 16 MB. Keep this tab open while you finish the hand.',btn('backup-export','Export full profile','text-btn'));
      url=URL.createObjectURL(blob);
      link=document.createElement('a');
      link.href=url;link.download=(matchOnly?'riichi-lab-match-':'riichi-lab-'+Profiles.name().replaceAll(' ','-')+'-')+day()+'.json';
      document.body.append(link);link.click();
      const release=url;
      setTimeout(()=>URL.revokeObjectURL(release),30000);
      url=null;
    }catch{
      const retry=matchOnly?'backup-exportMatch':'backup-export';
      transferError('Could not start download',
        'Keep this tab open. Check that your browser allows downloads and that your device has space.',
        btn(retry,'Retry download','primary')+(matchOnly?btn('backup-export','Export full profile','text-btn'):
          saved.match?btn('backup-exportMatch','Export match JSON','text-btn'):''));
    }finally{
      link?.remove();
      if(url)URL.revokeObjectURL(url);
    }
  }
  async function chooseMatch(input){
    const id=resetSelection(),file=input.files?.[0];
    if(!file)return;
    input.value='';
    let old;
    try{old=localStorage.getItem(saveKey);}
    catch(err){return importFailure(storageMessage(err));}
    try{
      if(file.size>limit)return transferError('Match file too large','Choose a match JSON file up to 16 MB. Your current match is unchanged.',btn('backup-importMatch','Choose another file','primary'));
      const text=await file.text();
      if(id!==selection)return;
      const {match:g,date}=decodeMatch(text);
      const previous=saved.match,replace=previous&&!previous.result?.end;
      const length={1:'Single round',4:'East only',8:'East &amp; South'}[g.length];
      const phase={turn:'Turn',react:'Call decision',result:'Hand results'}[g.phase];
      preview={match:g,previous,old,current:JSON.stringify(previous)};
      transferDialog('Import match?',`<section class="match-preview">
        <strong>${Match.title(g)} · ${phase}</strong>
        <span>${length} · ${Match.levels[g.difficulty??2]}</span>
        <span>${number(g.scores[0])} points · ${g.wall.length} draws left</span>
        <small>Saved on ${date}</small></section>
        ${g.league?'<p><strong>Practice only.</strong> Imported ranked and challenge games cannot earn ladder marks or challenge clears.</p>':''}
        <p>${replace?'This replaces your unfinished match. Export it first to keep a copy. ':previous?'This replaces the current results screen. ':''}Only the table for ${Profiles.name()} changes. Progress, preferences and replay archives stay here.</p>
        <div class="film-tools">${previous?btn('backup-exportMatch','Export current match','text-btn'):''}
        ${btn('close','Cancel')}${btn('backup-confirmMatch',replace?'Replace unfinished match':'Import match','primary')}</div>`);
    }catch{
      if(id===selection)transferError('Cannot read match','Choose a Riichi Lab match JSON file. For a full profile, use Progress → Import save. No changes were made.',btn('backup-importMatch','Choose another file','primary'));
    }
  }
  function confirmMatch(){
    if(!preview||!modal.open||!modal.querySelector('[data-action="backup-confirmMatch"]'))return;
    const {match:g,previous,old,current}=preview;
    resetSelection();
    try{
      if(!Profiles.isActive()||localStorage.getItem(saveKey)!==old||previous!==saved.match||current!==JSON.stringify(saved.match))
        return show('Import canceled','<p>The profile or table changed. Reload before importing again.</p>');
    }catch(err){return importFailure(storageMessage(err));}

    // Replays belong to the originating profile. Never append to a local
    // archive or follow a foreign hand link, even on a repeat import.
    for(const hand of g.history)delete hand.film;
    const used=new Set((saved.films||[]).map(f=>f.id));
    for(const item of [...(saved.results||[]),...(saved.redo||[])])
      if(item.recordId)used.add(Number(item.recordId.split('_')[0]));
    if(g.replayId==null||used.has(g.replayId)){
      g.replayId=Date.now();
      while(used.has(g.replayId))g.replayId++;
    }
    // The existing settlement guard treats a recorded outcome as settled.
    if(g.league)g.league={id:g.league.id,name:'Imported practice',outcome:practiceOutcome};
    if(!storeProfile({...saved,match:g}))
      return importFailure(lastWriteError);
    Play.restoreMatch(g);
  }
  async function choose(input){
    const file=input.files?.[0];
    if(!file)return;
    const id=resetSelection();input.value='';
    try{
      if(file.size>limit)throw Error();
      const text=await file.text();
      if(id!==selection)return;
      const {data,date}=decode(text);
      pending=JSON.stringify(data);
      show('Restore your backup?',`<p>Saved on ${date} · ${data.results?.length||0} hands · ${Object.values(data.puzzleMarks||{}).filter(Boolean).length} solved puzzles · ${data.match?'includes a match':'no match in progress'}</p>
        <p>This replaces progress, settings and replays for ${Profiles.name()} only. Close other tabs first. You can export your current progress before continuing.</p>
        <div class="film-tools">${btn('backup-export','Export current save','text-btn')}${btn('close','Cancel')}${btn('backup-confirm','Replace and reload','primary')}</div>`);
    }catch{if(id===selection)show('Cannot read backup','<p>Choose a valid Riichi Lab JSON export under 16 MB. Your current progress is unchanged.</p>');}
  }
  function handle(action){
    if(action==='exportMatch')return download(true);
    if(action==='importMatch')return $('match-file').click();
    if(action==='confirmMatch')return confirmMatch();
    if(action==='export')return download();
    if(action==='import')return $('backup-file').click();
    if(action!=='confirm'||!pending||!modal.open||!modal.querySelector('[data-action="backup-confirm"]'))return;
    try{localStorage.setItem(saveKey,pending);}
    catch{return show('Restore failed','<p>Browser storage is unavailable or full. Your current progress is unchanged.</p>');}
    Dojo.clearDraft();pending=null;window.location.reload();
  }
  return {transferDialog,encode,decode,validMatch,encodeMatch,decodeMatch,chooseMatch,importedPractice,choose,handle};
})();
if(typeof module!=='undefined')module.exports=Backup;
