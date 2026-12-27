const Drills = ((m,sc)=>{
  const topics={
    efficiency:['Tile efficiency','Choose the discard with the most improving tiles.','345m','bolt'],
    waits:['Wait reading','Find every tile that completes the hand.','46p','eye'],
    defense:['Defense','Spot safe discards against riichi.','19s','shield'],
    yaku:['Yaku recognition','Identify scoring patterns in finished hands.','567z','star'],
    fu:['Counting fu','Work through sets, waits and the winning tile.','333p','layers'],
    score:['Point payments','Calculate ron and tsumo payments.','123z','bars'],
    shanten:['Shanten','Count the steps remaining to tenpai.','28m','balance'],
    dora:['Dora indicators','Read indicators and count bonus tiles.','59p','star'],
    rules:['Table decisions','Practice calls, furiten and when to fold.','14z','book']
  };
  const rules=[
    ['Who can you call chi from?',['Only the player to your left','Any opponent','Only the dealer'],'Chi takes the preceding player’s discard to make a sequence. Pon can use a discard from any opponent.'],
    ['Your waits are 2p and 5p. You discarded 2p earlier. Can you ron a 5p?',['No, but I can tsumo','Yes, on 5p only','Only after riichi'],'Discard furiten applies to the entire wait. To regain ron, change to a wait with no tile in your own discards.'],
    ['Your open hand has three dora but no yaku. Can you win?',['No','Yes, with ron only','Yes, with tsumo only'],'Dora add han only after a hand qualifies with at least one yaku.'],
    ['You passed a winning discard after declaring riichi. When can you ron again?',['Next hand','After my next draw','When another opponent discards'],'Riichi furiten lasts for the rest of the hand. You can still win by self-draw.'],
    ['After an open pon, which yaku can you still earn?',['Yakuhai','Pinfu','Iipeikou','Riichi'],'A triplet of dragons, seat wind or round wind works even when exposed.'],
    ['With no riichi, you pass a legal ron. When does temporary furiten normally end?',['At my next draw','On the next discard','Only at the end of the hand'],'You cannot ron another player before your next draw. This prevents choosing a different payer within the same turn.'],
    ['You are three shanten with a low-value hand. Two opponents declare riichi. What is the usual priority?',['Fold using tiles safe against both','Push the widest draw','Discard all honors first'],'A distant, low-value hand is unlikely to finish in time. Check each threat separately and start with shared genbutsu.'],
    ['An opponent discarded 5m. What does that tell you about 2m?',['A 2m–5m two-sided ron is ruled out','2m is completely safe','All 2m are visible'],'A 13m inside wait or a pair wait on 2m can still win. Suji covers only the corresponding two-sided wait.'],
    ['All four 8s are visible. Which wait for 9s does that rule out?',['A 78s sequence wait','A single pair wait','Every possible wait'],'The wall blocks a 78s shape. A pair or a special hand could still accept 9s.'],
    ['Which call preserves a closed hand?',['Concealed kan','Chi','Open kan','Pon'],'Declaring four copies from your own hand does not open the hand. A replacement draw follows.'],
    ['You have 123m and want to call a 4m using 23m. Under standard swap-call restrictions, can you immediately discard 1m?',['No','Yes, always','Only if 1m is dora'],'Kuikae forbids immediately swapping one end of a run for the other, as well as immediately discarding the called type.'],
    ['What happens to a seat wind set when the seat and round winds match?',['It earns 2 han','It earns 1 han','It earns 4 han'],'The set satisfies two yakuhai roles, each worth one han.'],
    ['Your only yaku plan is riichi. What is the cost of calling chi?',['You lose eligibility for riichi','You must discard a terminal','You cannot tsumo'],'Chi opens the hand. Identify a viable open yaku before calling.'],
    ['Which structure is a legal seven pairs hand?',['Seven different pairs','Five pairs and one quad','Six pairs and two different singletons'],'A quad does not count as two pairs. Seven distinct pairs always score 25 fu.'],
    ['You declared riichi and another player called pon before your next draw. Which bonus is interrupted?',['Ippatsu','Riichi','Dora'],'Ippatsu requires winning within the first uninterrupted turn after riichi. A call breaks that window.']
  ];
  function generate(topic, random=Math.random, index=0, level=1){
    const int=n=>Math.floor(random()*n);
    const pick=arr=>arr[int(arr.length)];
    function shuffle(arr){
      const a=arr.slice();
      for(let i=a.length-1;i>0;i--){const j=int(i+1); [a[i],a[j]]=[a[j],a[i]];}
      return a;
    }
    const sorted=a=>a.slice().sort(m.compare);
    function colorFives(hand){
      for(const id of m.reds){
        const i=hand.indexOf(m.base(id));
        if(i>=0&&(index%2===1||hand.filter(t=>t===m.base(id)).length===4))hand[i]=id;
      }
      return hand;
    }
    const draw=n=>shuffle(m.types.flatMap(t=>[t,t,t,t])).slice(0,n);
    // Build a legal complete hand, then remove or exchange tiles for each exercise.
    function complete(style='mixed'){
      const suit=int(3);
      const tiles=m.types.filter(t=>style==='flush'?Math.floor(t/9)===suit:
        style==='simple'?t<27&&t%9>0&&t%9<8:true);
      if(style==='pairs')return shuffle(tiles).slice(0,7).flatMap(t=>[t,t]);
      const pair=pick(tiles), hand=[pair,pair];
      const runs=tiles.filter(t=>t<27&&t%9<=6&&tiles.includes(t+2)).map(t=>[t,t+1,t+2]);
      const sets=tiles.map(t=>[t,t,t]);
      for(let i=0;i<4;i++){
        const available=g=>g.every(t=>hand.filter(x=>x===t).length+g.filter(x=>x===t).length<=4);
        const prefer=style==='triplets'||random()<0.24?sets:runs;
        const valid=prefer.filter(available);
        hand.push(...pick(valid.length?valid:sets.concat(runs).filter(available)));
      }
      return shuffle(hand);
    }
    function exchange(hand,n){
      const spare=draw(136).filter(t=>!hand.includes(t));
      return sorted(hand.slice(n).concat(spare.slice(0,n)));
    }
    function question(prompt,answers,choices,why,extra={}){
      return {topic,level,prompt,answers,choices,why,...extra};
    }
    function options(prompt,correct,wrong,why,extra) {
      return question(prompt,[correct],shuffle([correct,...shuffle([...new Set(wrong)].filter(v=>v!==correct)).slice(0,3)]),why,extra);
    }
    if(topic==='rules'){
      const wind=['East','South','West','North'];
      if(index%4===0){
        const seat=pick(wind),round=pick(wind.slice(0,2)),set=pick([seat,round,pick(wind)]);
        const han=Number(set===seat)+Number(set===round);
        return options('How many yakuhai han does this triplet earn?',String(han),['0','1','2'],
          'Count one for matching your seat and one for matching the round. '+set+' matches '+han+' of these.',
          {note:seat+' seat · '+round+' round',hand:Array(3).fill(27+wind.indexOf(set))});
      }
      if(index%4===1){
        const a=9*int(3)+int(6), b=a+3, lost=!!int(2);
        const discards=shuffle(m.types.filter(t=>t!==a&&t!==b)).slice(0,level+2);
        if(lost)discards.push(pick([a,b]));
        const waits=[m.code(a),m.code(b)].join(' and ');
        return options('Can you ron '+m.code(b)+'?',lost?'No':'Yes',['Yes','No'],
          lost?'Your river contains a winning tile. Furiten blocks both waits.':'Neither wait appears in your discards and you haven’t passed a win.',
          {note:'You have a yaku and wait on '+waits+'. No wins passed. Your discards are shown below.',hand:shuffle(discards)});
      }
      if(index%4===2||level===2){
        const t=9*int(3)+int(7),from=pick(['left','right','across']),which=int(3);
        const group=[t,t+1,t+2],called=group.splice(which,1)[0];
        return options('Can you call chi on '+m.code(called)+' from '+from+'?',from==='left'?'Yes':'No',['Yes','No'],
          'The tiles make a run, but only a discard from your left is eligible for chi.',{hand:group,note:'These are the two tiles you would use.'});
      }
      const [prompt,[answer,...wrong],why]=rules[index%rules.length];
      return options(prompt,answer,wrong,why);
    }
    if(topic==='dora'){
      if(index%3===1){
        const red=pick(m.reds),five=m.base(red),indicator=[five-1];
        const bag=m.wall(true);
        for(const x of [red,...indicator])bag.splice(bag.indexOf(x),1);
        const hand=sorted([red,...shuffle(bag).slice(0,13)]);
        const aka=hand.filter(m.red).length,matches=hand.filter(x=>m.base(x)===five).length;
        return options('How many bonus han including red fives?',String(aka+matches),
          [aka+matches-1,aka+matches+1,matches,aka,aka+matches+2].map(String),
          'The indicator makes '+m.code(five)+' dora. Count '+matches+' matching copies plus '+aka+' red bonus han. A red five of the indicated suit earns both bonuses.',{indicator,hand});
      }
      const t=int(34), d=m.dora(t);
      const cycle=t<27?'The next rank in the same suit is dora. Nine wraps to one.':t<31?'Winds cycle East → South → West → North → East.':'Dragons cycle White → Green → Red → White.';
      if(level===2){
        const indicator=[t,pick(m.types)], targets=indicator.map(m.dora);
        const bag=m.types.flatMap(x=>Array(4-indicator.filter(i=>i===x).length).fill(x));
        const hand=[];
        for(const x of targets)hand.push(...bag.splice(bag.indexOf(x),1));
        hand.push(...shuffle(bag).slice(0,12));
        const total=targets.reduce((n,x)=>n+hand.filter(v=>v===x).length,0);
        return options('How many dora are in this hand?',String(total),[total-2,total-1,total+1,total+2].map(String),
          'The indicators point to '+targets.map(m.code).join(' and ')+'. Count every matching copy for each indicator, even when both point to the same tile.',{indicator,hand:sorted(hand)});
      }
      if(level===0&&index%2===0) return options('Which tile is dora?',d,[t,m.dora(d),m.dora(m.dora(d))],cycle,{indicator:[t]});
      const count=int(4), pool=draw(136).filter(x=>x!==d&&x!==t);
      const hand=sorted([...pool.slice(0,14-count),...Array(count).fill(d)]);
      return options('How many dora are in this hand?',String(count),['0','1','2','3'],cycle+' There are '+count+' copies of '+m.code(d)+'.',{indicator:[t],hand});
    }
    if(topic==='defense'){
      if(level>0&&(index%5===2||index%5===4)) {
        const suit=9*int(3), high=!!int(2);
        const t=suit+(high?8:0), marker=suit+(high?5:3);
        const wall=suit+(high?7:1), useWall=index%5===4;
        const other=shuffle(m.types.filter(x=>x<27&&Math.floor(x/9)!==suit/9));
        const choices=shuffle([t,...other.slice(0,3)]);
        const fillers=shuffle(m.types.filter(x=>x>=27)).slice(0,4);
        const discards=shuffle(fillers.concat(useWall?[wall,wall,wall,wall]:[marker]));
        const why=useWall?'All four '+m.code(wall)+' are visible. Nobody can use that rank in a run ending at '+m.code(t)+'.':
          'A two-sided wait on '+m.code(t)+' would also accept '+m.code(marker)+', which is in this river. Furiten rules out ron on that wait.';
        return question(useWall?'Which tile is protected by a wall?':'Which tile is protected by suji?',[t],choices,
          why+' A pair wait is still possible.',{rivers:[discards],note:'Look for a blocked two-sided wait. None of these tiles is genbutsu.'});
      }
      const a=shuffle(m.types), shared=a[0], second=level===2||level===1&&index%2===1;
      const rivers=[a.slice(1,8).concat(shared)];
      if(second) rivers.push(a.slice(8,15).concat(shared));
      const choices=second?[shared,a[2],a[11],a[24],...(level===2?[a[4],a[10],a[22],a[14]]:[])]:[shared,a[12],a[18],a[21]];
      return question('Which discard is genbutsu against '+(second?'both riichi players?':'the riichi player?'),[shared],shuffle(choices),
        m.code(shared)+' appears in '+(second?'both discard pools':'the opponent’s own discards')+'. Furiten prevents ron on it. Suji alone cannot guarantee safety.',{rivers:rivers.map(shuffle),note:'Use only the players’ own discards.'});
    }
    if(topic==='score'){
      const dealer=!!int(2),tsumo=level>0&&!!int(2),fu=pick(level===0?[30,40,50]:[30,40,50,60,70]),han=pick(level===0?[1,2,3,4,5]:[1,2,2,3,3,4,5,6,8]),honba=level===2?1+int(4):0;
      const result=sc.payments({han,fu,dealer,tsumo,honba});
      const wrong=[];
      for(let h=1;h<=8;h++)for(let b=0;b<5;b++) wrong.push(sc.payments({han:h,fu,dealer,tsumo,honba:b}).text);
      const note=[dealer?'Dealer':'Non-dealer',tsumo?'Tsumo':'Ron',han+' han',fu+' fu',honba+' honba'].join(' · ');
      const why=(result.limit?result.limit+' gives '+result.base:'Base points are '+fu+' × 2^('+han+' + 2) = '+result.base)+'. '+
        (tsumo?(dealer?'Each player pays twice the base.':'Non-dealers pay the base and East pays twice that.'):('Multiply by '+(dealer?6:4)+' for ron.'))+
        ' Round each payment up to 100 and add '+(tsumo?'100 per player':'300')+' per honba.';
      return options(tsumo&&!dealer?'What does each non-dealer / dealer pay?':'What is the payment?',result.text,wrong,why,{note,points:{dealer,tsumo,han,fu,honba}});
    }
    if(topic==='shanten'){
      const hand=sorted(colorFives(exchange(complete(level===2?pick(['flush','pairs']):'mixed').slice(1),int(2+level*2))));
      const n=m.distance(m.counts(hand));
      const improves=m.types.filter(t=>{const c=m.counts(hand);return c[t]<4&&++c[t]&&m.distance(c)<n;});
      return options('How many shanten is this hand?',String(n),[n-2,n-1,n+1,n+2].filter(v=>v>=0).map(String),
        (n?'It takes '+n+' improving steps to reach tenpai.':'Zero shanten means tenpai.')+' '+(n?'Improving':'Completing')+' tiles include '+improves.slice(0,6).map(m.code).join(', ')+'.',{hand,note:'Count tenpai as zero. Include special hands.'});
    }
    if(topic==='waits'){
      let hand,answers;
      for(let attempt=0;attempt<30;attempt++){
        hand=sorted(complete(level===2?'flush':'mixed').slice(1));
        const c=m.counts(hand);
        answers=m.types.filter(t=>c[t]<4&&sc.score({hand:hand.concat(t),tsumo:true})?.valid);
        if(level===0?answers.length===1:answers.length>=level+1)break;
      }
      return question('Which tiles complete this hand?',answers,m.types,
        'The full wait is '+answers.map(m.code).join(', ')+'. That leaves '+answers.reduce((v,t)=>v+4-m.counts(hand)[t],0)+' unseen copies before discards.',{hand,multi:true,note:'Select every winning shape, ignoring yaku.'});
    }
    if(topic==='efficiency'){
      let hand,rows;
      for(let attempt=0;attempt<30;attempt++){
        hand=sorted(colorFives(exchange(complete(level===2?'flush':'mixed'),1+int(1+level))));
        rows=m.rank(m.analyze({hand,own:[],extra:[],opponents:[{river:[]},{river:[]},{river:[]}]}),'Efficiency',false);
        if(rows.length&&rows.some(r=>r.shanten!==rows[0].shanten||r.ukeire!==rows[0].ukeire))break;
        if(attempt===29)throw Error('Could not generate a discard puzzle.');
      }
      const r=rows[0],answers=rows.filter(a=>a.shanten===r.shanten&&a.ukeire===r.ukeire).map(a=>a.tile);
      return question('What would you discard?',answers,hand,
        answers.map(m.code).join(' or ')+' leaves '+(r.shanten?r.shanten+' shanten':'tenpai')+' with '+r.ukeire+' improving tiles across '+new Set(r.draws.map(d=>m.base(d.tile))).size+' ranks.',{note:'Minimize shanten, then maximize ukeire. Ties count.',rack:true,comparisons:rows.map(x=>[x.tile,x.shanten,x.ukeire]),improves:r.draws.map(d=>d.tile)});
    }
    let hand,result,tsumo;
    for(let attempt=0;attempt<80;attempt++){
      const style=topic==='fu'?pick(level===0?['mixed','simple']:['mixed','triplets','flush']):
        pick(level===0?['simple','pairs','mixed']:level===1?['flush','mixed','triplets']:['flush','triplets','simple']);
      hand=colorFives(complete(style));
      tsumo=!!int(2);
      result=sc.score({hand,seat:28,round:27,tsumo,riichi:topic==='fu'});
      if(attempt===79){
        hand=sc.example('sanshoku').hand;
        result=sc.score({hand,seat:28,round:27,tsumo,riichi:topic==='fu'});
        break;
      }
      if(result.yakuman)continue;
      if(topic==='fu'&&(level!==2||result.parts.length>=4))break;
      if(topic==='yaku'&&new Set(result.yaku.filter(y=>y.id!=='tsumo').map(y=>y.id)).size>=(level===2?2:1))break;
    }
    const display={hand:sorted(hand.slice(0,-1)),win:hand.at(-1),note:'Closed · South seat · East round · '+(tsumo?'Tsumo':'Ron')+(topic==='fu'?' · Riichi':'')};
    const akaNote=result.red?' Red fives add bonus han only. They do not change the yaku or fu.':'';
    if(topic==='fu') {
      return options('How many fu after rounding?',String(result.fu),['20','25','30','40','50','60','70'],
        result.parts.map(p=>p.reason+' +'+p.points).join(' · ')+'. '+(result.fu===25?'Seven pairs stays at 25.':'Round the sum up to the next multiple of ten.')+akaNote,display);
    }
    const ids=result.yaku.filter(y=>y.id!=='tsumo').map(y=>y.id);
    const id=pick(ids);
    const wrong=Object.keys(sc.book).filter(x=>!['tsumo','riichi','kans','iipei'].includes(x)&&!ids.includes(x)&&sc.book[x][1]<13&&(!result.yakuman||['tanyao','pinfu','full','straight','sanshoku'].includes(x)));
    return options('Which yaku does this hand have?',sc.book[id][0],wrong.map(x=>sc.book[x][0]),
      sc.book[id][3]+' Scoring patterns here include '+[...new Set(result.yaku.map(y=>y.name))].join(', ')+'.'+akaNote,display);
  }
  return {topics,generate,rules};
})(typeof module==='undefined'?Mahjong:require('./engine'),typeof module==='undefined'?Scoring:require('./score'));
if(typeof module!=='undefined') module.exports=Drills;
