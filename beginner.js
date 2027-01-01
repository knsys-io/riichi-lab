// The guide uses isolated examples with physical tile IDs and no profile or timers.
const Beginner=((m,match,sc)=>{
  const groups=text=>text.split(' ').map(m.parse);
  const standard=groups('123m 456p 789s 555z 22p');
  const pairs=groups('11m 66m 22p 44p 88s 33z 77z');
  const orphans=groups('19m 19p 19s 1234z 567z 1m');
  const suits=['Characters · Manzu','Circles · Pinzu','Bamboo · Souzu'];
  const examples=[
    ...suits.map((name,i)=>[name,m.types.slice(i*9,i*9+9)]),
    ['Winds · East, South, West, North',m.parse('1234z')],
    ['Dragons · White, Green, Red',m.parse('567z')]
  ];
  function groupKind(tiles){
    const sorted=tiles.slice().sort(m.compare);
    if(sorted.length===2&&m.base(sorted[0])===m.base(sorted[1]))return 'pair';
    if(!m.validMeld(sorted))return 'invalid';
    return sorted.length===4?'quad':m.base(sorted[0])===m.base(sorted[1])?'triplet':'sequence';
  }
  function standardShape(parts){
    try{m.counts(parts.flat());}catch{return false;}
    const kinds=parts.map(groupKind);
    return kinds.length===5&&!kinds.includes('invalid')&&kinds.filter(k=>k==='pair').length===1;
  }
  const lessons=[
    {title:'Meet the tiles',summary:'Recognize suits, honors and red fives. Read a hand in shorthand.',steps:[
      {title:'Three numbered suits',text:'Each suit runs from 1 to 9. Look for the red character below the number, the circles, or the bamboo stalks. The bird is the 1 of Bamboo.',
        show:examples.slice(0,3),ask:'Which tile is the 3 of Circles?',choices:'3s 3p 3m',target:'3p',
        hint:'Count the round dots.',why:'Three dots make the 3 of Circles. The other tiles show the same number in different suits.'},
      {title:'Winds and dragons',text:'These seven tiles are called honors. There are four copies of each of the 34 tile types, making 136 tiles altogether.',
        show:examples.slice(3),ask:'Find the White dragon.',choices:'1z 7z 5z',target:'5z',
        hint:'Look for a frame with an empty center.',why:'The empty frame is White. The other two dragons have green and red characters.'},
      {title:'Ends and middles',text:'The 1 and 9 of each suit are terminals. Numbers 2 through 8 are simples. Honors belong to neither group.',
        show:[['Terminals',m.parse('19m19p19s')],['Simples in Bamboo',m.parse('2345678s')]],
        ask:'Which tile is a terminal?',choices:'9s 5m 4z',target:'9s',hint:'Find an end of a numbered suit.',why:'9 Bamboo is at the end of its suit. 5 Characters is a simple and North is an honor.'},
      {title:'Read the shorthand',text:'Write the ranks first, then the suit. Use m for characters, p for circles, s for bamboo and z for honors. Winds are 1–4z and dragons are 5–7z, in the order you saw earlier.',
        show:[['123m',m.parse('123m')],['46p',m.parse('46p')],['8s',m.parse('8s')],['1z',m.parse('1z')]],
        ask:'Which group reads 234s?',choices:'234p 234s 345s',target:'234s',
        hint:'The s stands for souzu, the bamboo suit.',why:'The final letter applies to all three ranks. 234s means 2, 3 and 4 of Bamboo.'},
      {title:'Spot a red five',text:'With red fives enabled, a red tile replaces one ordinary five in each suit. It still works as a five and can add bonus value. The code uses 0 for red.',
        show:[['5m and 0m',m.parse('50m')],['5p and 0p',m.parse('50p')],['5s and 0s',m.parse('50s')]],
        ask:'Which tile is 0p?',choices:'5p 0s 0p',target:'0p',hint:'Find five circles with a small red corner mark.',why:'0p is the red 5 of Circles. Read 406p as 4, red 5, 6 of Circles.'}
    ]},
    {title:'Build a winning hand',summary:'Make four groups and a pair, then meet two special shapes.',steps:[
      {title:'Four melds and one pair',text:'A meld is a group that fits together. A standard winning shape has four melds plus a pair of identical tiles. This example uses 14 tiles. You also need a qualifying pattern called a yaku to win.',
        show:standard.map((g,i)=>[i<4?'Meld '+(i+1):'Pair',g]),ask:'Which two tiles form the pair?',choices:'12m 22p 56p',kind:'pair',
        hint:'Match both the number and the suit.',why:'Both tiles are the 2 of Circles. The pair is separate from the four melds.'},
      {title:'A run of three',text:'A sequence (shuntsu) uses three consecutive ranks in one suit. Honors cannot form a sequence.',
        show:[['Sequence',m.parse('345p')],['Sequence with a red five',m.parse('406s')]],
        ask:'Which group is a sequence?',choices:'2m3p4s 123z 678s 347m',kind:'sequence',
        hint:'Check the suit first, then look for gaps.',why:'6, 7 and 8 are consecutive and all three belong to Bamboo.'},
      {title:'Three or four alike',text:'Three identical tiles form a triplet (koutsu). A declared group of four identical tiles is a quad (kantsu). Each counts as one meld. Honors can form both.',
        show:[['Triplet',m.parse('222z')],['Quad',m.parse('8888m')]],
        ask:'Which group is a triplet?',choices:'5555s 777z 789p',kind:'triplet',
        hint:'Look for exactly three copies of one tile.',why:'Three Red dragons form a triplet. Four identical tiles would be a quad.'},
      {title:'Finish the shape',text:'Here are three melds and a pair. One more meld completes the standard shape.',
        show:[standard[0],standard[2],standard[3]].map((g,i)=>['Meld '+(i+1),g]).concat([['Pair',standard[4]]]),
        ask:'Which group fills the missing slot?',choices:'456p 22s 6p7s8p',kind:'finish',
        hint:'The pair is already there. Find a complete group of three.',why:'456p adds the fourth meld. Count the groups again, then find the pair.'},
      {title:'Two special shapes',text:'Seven Pairs uses seven distinct pairs. Thirteen Orphans uses all six terminals and all seven honors, with one of those tiles repeated. Both require a closed hand.',
        show:[['Seven Pairs',pairs.flat(),pairs],['Thirteen Orphans',orphans.flat(),orphans]],
        ask:'Which tile appears twice in the Thirteen Orphans example?',choices:'1z 1m 9s',target:'1m',
        hint:'Compare the first and last tiles.',why:'The 1 of Characters appears twice. All twelve other terminal and honor types appear once.'}
    ]}
  ];
  // All examples use separate, deterministic tables. Only the public rivers,
  // the player's own tiles and the current prompt are sent to the renderer.
  const shapes={
    plain:'123m 456p 789s 55z 456m',
    dragons:'123m 456p 777z 55z 456m',
    simples:'234m 345p 678s 66p 456m',
    seven:'11m 66m 22p 44p 88s 33z 77z'
  };
  const cases={
    plain:{shape:'plain'},dragons:{shape:'dragons'},riichi:{shape:'plain',riichi:true},
    tsumo:{shape:'plain',tsumo:true},simples:{shape:'simples',open:true},seven:{shape:'seven'}
  };
  const indicator=m.parse('3p')[0];
  function example(id){
    const {shape,open,riichi=false,tsumo=false}=cases[id];
    const parts=groups(shapes[shape]),melds=open?[parts[0]]:[],hand=parts.slice(melds.length).flat();
    const input={hand,melds,riichi,tsumo,indicators:[indicator]};
    return {parts,input,score:sc.score(input)};
  }
  const calls={
    chi:['349m678p234s1155z','5m',3],
    pass:['349m678p234s1155z','5m',2],
    pon:['123m456p789s77z24s','7z',2],
    kan:['123m456p789s777z2s','7z',1]
  };
  function table(id){
    const g=match.create(4,()=>0.42,false),p=g.players[0],bag=m.wall(false);
    function take(t){
      const i=bag.indexOf(t);
      if(i<0)throw Error('Invalid lesson tile inventory');
      return bag.splice(i,1)[0];
    }
    const call=calls[id],demo=cases[id]?example(id).input:null;
    const from=call?call[2]:demo&&!demo.tsumo?2:0;
    const practice=['practice','river','lockDraw'].includes(id);
    const hand=practice?rack[1].concat(tile(id==='river'?'3m':'9p')):call?m.parse(call[0]):demo?demo.hand.slice():m.parse('12345m456p789s55z9p');
    const offered=call?m.parse(call[1])[0]:from?hand.pop():null;
    p.hand=hand.map(take);
    p.melds=demo?.melds.map(g=>g.map(take))||[];
    p.riichi=!!demo?.riichi;
    if(p.riichi){p.declared=0;g.scores[0]-=1000;g.sticks=1;}
    if(from){
      for(let i=0;i<from;i++)g.players[i].river.push(take(m.parse('19s1p')[i]));
      g.players[from].river.push(take(offered));
      g.last={from,tile:offered};g.turn=from;g.phase='react';
    }
    const visible=take(indicator);
    const script={guidedSix:'2s6m',guidedThree:'8p3m'}[id];
    const ura=script?take(tile('4p')):null;
    const draws=script?m.parse(script).map(take):practice?m.parse(id==='river'?'6m8p1s6m':id==='lockDraw'?'7p8s1s8p':'36m1s6m').map(take):[];
    for(const opponent of g.players.slice(1))opponent.hand=bag.splice(0,13);
    g.dead=bag.splice(0,script?12:13);g.dead.splice(4,0,visible);
    if(script)g.dead.splice(9,0,ura);
    g.wall=bag.concat(draws.reverse());
    if(id==='start'){g.wall.push(p.hand.pop());g.phase='beforeDraw';}
    if(id==='response')match.discard(g,p.hand.at(-1));
    return g;
  }
  function scene(id,after=false){
    const g=table(id);
    const legal=g.phase==='react'&&g.last.from!==0?match.reactions(g,0):[];
    if(after){
      if(id==='start')return scene('check');
      if(id==='discard')return scene('response');
      if(id==='response'||calls[id]){
        const choice=legal.find(a=>a.type===({chi:'Chi',pon:'Pon',kan:'Kan'})[id]);
        match.resolve(g,choice,false,()=>null);
      }
    }
    return publicScene(g);
  }
  function publicScene(g){
    const p=g.players[0];
    return {riichi:p.riichi,seat:match.winds[match.seat(g,0)],turn:g.turn,phase:g.phase,remaining:g.wall.length,
      rivers:g.players.map(p=>p.river.filter((t,i)=>!p.taken.includes(i))),
      hand:p.hand,melds:p.melds,last:g.phase==='react'?g.last:null,replacement:g.replacement,
      drawn:g.phase==='turn'&&g.turn===0&&!g.called};
  }
  const turns=[
    {title:'Take your seat',scene:'start',
      text:'Each player starts with 13 tiles. East is the dealer and draws first. Turns run counterclockwise, from East to South, West, North and back to East.',
      ask:'You are East. What do you do first?',answers:['Discard','Draw'],answer:'Draw',
      hint:'A normal turn adds one tile before you choose a discard.',why:'Draw from the live wall, the stack of tiles for ordinary draws. You now have 14 tiles.'},
    {title:'Check for a win',scene:'check',
      text:'Look at the new tile before discarding. If your own draw completes a legal winning hand, you can declare Tsumo and end the hand.',
      ask:'Does the drawn 9 of Circles give you a legal win?',answers:['Tsumo','No, choose a discard'],answer:'No, choose a discard',
      hint:'Can the new tile fit into a complete hand?',why:'The 9 of Circles is isolated. You still need a fourth meld, so you cannot declare Tsumo.'},
    {title:'Make a discard',scene:'discard',
      text:'Choose one tile to put face up in front of you. This row of discards is your river. Keep the two White dragons together as a pair.',
      ask:'Which tile can you return without breaking the pair or the 4–5 of Characters?',choices:'5z 9p 4m',target:'9p',
      hint:'Look for the new tile that does not connect to the others.',why:'The 9 of Circles goes into your river. You have 13 tiles again. Opponents can now respond.'},
    {title:'Wait for responses',scene:'response',
      text:'Other players can claim your discard. A legal Ron takes priority over Pon or Kan, which take priority over Chii. If nobody calls, play continues in seat order.',
      ask:'Everyone passes. Who draws next?',answers:['West','East','South'],answer:'South',
      hint:'Follow East → South → West → North.',why:'South draws from the live wall. Each normal turn repeats the same cycle.'},
    {title:'Chii from the left',scene:'chi',
      text:'Chii (also written Chi) takes a discard from the player to your left to make a sequence. A discard call opens your hand. After Chii, discard without drawing.',
      ask:'North discards 5 Characters. Which call joins it to your 3 and 4?',answers:['Pon','Chii','Kan'],answer:'Chii',
      hint:'Three consecutive ranks in one suit form a sequence.',why:'Show 3–4–5 Characters as one open meld. You must now discard.'},
    {title:'When to pass',scene:'pass',
      text:'The same 5 Characters now comes from West, across the table. You can pass on a discard and keep your hand closed.',
      ask:'Can you claim this discard?',answers:['Chii','Pon','Pass'],answer:'Pass',
      hint:'Only North sits immediately to your left here.',why:'Chii is unavailable across the table. You have no matching pair for Pon. After everyone passes, North draws.'},
    {title:'Pon from any opponent',scene:'pon',
      text:'With two matching tiles, you can take a third from any opponent for Pon. You take the turn immediately and discard without drawing. Players in between are skipped.',
      ask:'West discards a Red dragon. Which call makes a triplet?',answers:['Kan','Pass','Pon'],answer:'Pon',
      hint:'You hold two Red dragons and need one more.',why:'Your three Red dragons are now open. North was skipped. Discard, then South is next if nobody calls.'},
    {title:'Kan and the replacement draw',scene:'kan',
      text:'With three identical tiles, an open Kan can take the fourth from any opponent. Four tiles still count as one meld. You take a replacement tile from the dead wall, a separate reserve.',
      ask:'South discards the fourth Red dragon. Which call makes a quad?',answers:['Kan','Pon','Chii'],answer:'Kan',
      hint:'Pon would use only two of your three dragons.',why:'Kan interrupts the usual turn order. A live tile replenishes the reserve. Check your replacement draw for a win before discarding.'},
    {title:'Win on a discard',scene:'dragons',
      text:'Ron claims a winning discard from any opponent. The hand needs a complete shape and a qualifying pattern called a yaku. Here your three Red dragons provide one.',
      ask:'West discards the 6 of Characters that completes your hand. What declares the win?',answers:['Tsumo','Ron','Chii'],answer:'Ron',
      hint:'Another player supplied the winning tile.',why:'Ron ends the hand immediately. You do not take a normal draw or discard again.'},
    {title:'Win on your own draw',scene:'tsumo',
      text:'Here the winning 6 of Characters came from the live wall. Your hand is closed and complete.',
      ask:'Which declaration ends the hand?',answers:['Tsumo','Ron','Pon'],answer:'Tsumo',
      hint:'Ron requires another player’s discard.',why:'Tsumo declares a self-drawn win. A closed self-draw is itself a yaku.'}
  ];
  const yaku=[
    {title:'A shape still needs a yaku',examples:['plain','dragons'],
      text:'A yaku is a scoring pattern or a qualifying way to win. These closed hands both finish on a discarded 6 of Characters without a declaration. Compare their third melds.',
      ask:'Which hand can win by Ron?',answers:['Hand A','Hand B','Both'],answer:'Hand B',
      hint:'Look for a triplet of dragons. A pair alone does not qualify.',why:'Only B has Yakuhai from the three Red dragons. A has a White dragon pair and four sequences but no qualifying yaku.'},
    {title:'Dora is a bonus',examples:['plain'],bonus:true,
      text:'The indicator is 3 Circles, so each 4 Circles is dora. Hand A has one. You are still claiming a discard without a qualifying pattern.',
      ask:'Can that one dora make Ron legal?',answers:['Yes','No'],answer:'No',
      hint:'A bonus adds value only after the hand qualifies.',why:'The 4 of Circles adds a bonus only to a legal win. This hand still has zero yaku.'},
    {title:'Riichi',examples:['riichi'],
      text:'With a closed hand one tile from completion, you can declare Riichi when eligible. Riichi gives you a yaku. Here you already declared before the 6 of Characters was discarded.',
      ask:'Which yaku makes this Ron legal?',answers:['Tanyao','Riichi','Yakuhai'],answer:'Riichi',
      hint:'The same hand had no yaku before the declaration.',why:'The accepted Riichi declaration qualifies the hand. The dora adds value afterward.'},
    {title:'Menzen Tsumo',examples:['tsumo'],
      text:'Menzen means closed. Drawing your own winning tile with a closed hand earns Menzen Tsumo, even without declaring Riichi.',
      ask:'What earns the yaku in this example?',answers:['A closed self-draw','A dragon pair','The dora'],answer:'A closed self-draw',
      hint:'Look at the source of the last tile.',why:'You drew the 6 of Characters yourself. An open hand can still win by Tsumo with another yaku, but it cannot earn Menzen Tsumo.'},
    {title:'Tanyao · All simples',examples:['simples'],
      text:'Every tile must be a number from 2 through 8. No terminals or honors. Riichi Lab allows open Tanyao. Some tables require the hand to be closed.',
      ask:'The first group is open. Does this hand qualify here?',answers:['No','Yes'],answer:'Yes',
      hint:'Check every group, including the pair.',why:'Every tile is a simple. The open 2–3–4 of Characters is allowed here.'},
    {title:'Yakuhai · Value tiles',examples:['dragons'],
      text:'A triplet or quad of any dragon, your seat wind or the round wind earns Yakuhai. The group can be open or closed.',
      ask:'Which group supplies Yakuhai?',choices:'55z 456m 777z',target:'777z',
      hint:'The White dragons are only a pair.',why:'Three Red dragons earn Yakuhai. A sequence or a pair cannot earn this yaku.'},
    {title:'Chiitoitsu · Seven Pairs',examples:['seven'],
      text:'Seven distinct pairs form a special closed hand and give you a yaku. Four identical tiles cannot count as two separate pairs.',
      ask:'Does this hand need four melds to win?',answers:['Yes','No'],answer:'No',
      hint:'Count the different pairs in the hand.',why:'Seven Pairs is both a complete shape and a yaku. You can win without a standard four-meld hand.'}
  ];
  lessons.push({title:'Turns',summary:'Take a seat, draw, check for a win and discard.',steps:turns.slice(0,4)},
    {title:'Calls',summary:'Decide when to call, pass or claim a win.',steps:turns.slice(4)},
    {title:'Why can’t I win? Understanding Yaku',summary:'Compare complete hands and find five ways to qualify for a win.',steps:yaku});
  // The same ready shape runs through both lessons. Script the draws, then let
  // the normal discard/response loop handle deposits and furiten.
  const ready=groups('45m 123p 789s 777z 22s');
  const rack=['Your hand',ready.flat(),ready];
  const waits=match.waits({hand:rack[1],melds:[]});
  const tile=code=>m.parse(code)[0];
  function practiceTable(id,stage='turn'){
    const g=table(['river','lockDraw'].includes(id)?id:'practice'),p=g.players[0];
    if(id==='open'){
      p.melds.push(p.hand.splice(p.hand.indexOf(tile('7z')),3));
      return g;
    }
    if(stage==='turn')return g;
    const pass=()=>match.resolve(g,null,false,()=>null);
    const discardDraw=()=>match.discard(g,g.players[g.turn].hand.at(-1));
    match.discard(g,p.hand.at(-1),id==='declare'||id==='lockDraw');
    pass();
    if(stage==='accepted')return g;
    discardDraw();
    if(stage==='south')return g;
    pass();
    discardDraw();
    if(stage==='west')return g;
    pass();
    discardDraw();
    pass(); // East draws again.
    return g;
  }
  const readySteps=[
    {title:'One tile from winning',show:[rack],
      text:'Shanten counts how many improvements you need to reach a ready hand. At one shanten you need one more improvement. At zero you are in tenpai. Here only the 4–5 of Characters needs finishing.',
      ask:'What is this hand’s shanten?',answers:['Zero · tenpai','One','Two'],answer:'Zero · tenpai',
      hint:'One more tile can finish the whole hand.',why:'Zero means ready. You still need a winning tile and a yaku. The red dragon triplet gives this hand Yakuhai.'},
    {title:'Find both ends',show:[rack],multi:true,choices:'2m 3m 4m 6m 7m',
      text:'A wait is a tile that completes your shape. Try adding one tile at a time to 4–5. Tap again to undo a choice.',
      ask:'Select all winning tiles, then check your waits.',
      hint:'Build three consecutive numbers ending at 5 or starting at 4.',why:'3m makes 3–4–5 and 6m makes 4–5–6. This is a two-sided wait.'},
    {title:'Can you declare Riichi?',show:[rack,['Draw',m.parse('9p')]],
      text:'Riichi gives a closed hand a yaku. Your discard must leave tenpai. You need at least 1,000 points and four tiles left in the live wall. You have 25,000 points and 69 draws left.',
      ask:'Can you declare with this closed hand?',answers:['Yes','No'],answer:'Yes',
      hint:'Look for a tile outside the ready shape.',why:'Yes. You can discard the extra tile and keep both waits. Declaring is optional.'},
    {title:'What counts as closed?',show:[['Concealed tiles',[],ready.filter((_,i)=>i!==3)],['Open Pon',ready[3]],['Draw',m.parse('9p')]],
      text:'Imagine you called Pon for the red dragons. Chii, Pon and open Kan open your hand. A concealed Kan made entirely from your own tiles keeps it closed.',
      ask:'Can this hand declare Riichi after the Pon?',answers:['Yes','No'],answer:'No',
      hint:'The dragons came from a call.',why:'The open Pon rules out Riichi. You still have Yakuhai and can win with that yaku.'},
    {title:'Place your Riichi stick',show:[rack,['Draw',m.parse('9p')]],declaration:true,
      text:'Say “Riichi” and turn the declaration discard sideways. If nobody wins on it, put a 1,000-point stick on the table. The next winner collects the deposits.',
      ask:'Which discard keeps both winning tiles?',choices:'4m 9p 2s',target:'9p',
      hint:'Keep 4–5 and the pair of Bamboo.',why:'9p goes sideways. The declaration stands and your score drops from 25,000 to 24,000. You still wait on 3m and 6m.'},
    {title:'Your hand is locked',show:[rack,['Next draw',m.parse('8p')]],
      text:'After Riichi you cannot call Chii, Pon or open Kan. Normally you win or discard exactly what you draw. A concealed Kan is possible only under strict conditions that preserve the waits and hand structure.',
      ask:'You draw 8p. What must you discard?',choices:'5m 8p 2s',target:'8p',
      hint:'8p cannot win here or complete a quad.',why:'Return the new 8p. You cannot switch to a different wait.'},
    {title:'Two possible bonuses',show:[rack,['South discards',m.parse('3m')]],
      text:'Ippatsu adds one han for winning within the first uninterrupted turn after Riichi, through your next draw. A call or Kan cancels it. On a Riichi win, reveal the hidden indicators under the visible ones to count extra bonuses called ura-dora.',
      ask:'South discards 3m immediately after your Riichi. No calls occurred. Which bonus is certain if you win?',
      answers:['Ippatsu','An extra ura-dora'],answer:'Ippatsu',
      hint:'A hidden indicator might point to a tile you do not hold.',why:'The timing earns Ippatsu. You check ura-dora after winning, but they may add nothing.'}
  ];
  const safety=[
    {title:'You discarded one of your waits',show:[rack,['Your river',m.parse('3m')],['South discards',m.parse('6m')]],
      text:'You wait on 3m and 6m. Earlier you discarded 3m. This puts you in discard furiten. If any current winning tile is in your own river, you cannot win by Ron on any of your waits.',
      ask:'Can you call Ron on South’s 6m?',answers:['Ron','Pass'],answer:'Pass',
      hint:'Check both waits against your entire discard history.',why:'Even 6m is blocked. Before Riichi you may change your hand to a wait that no longer overlaps your discards.'},
    {title:'A draw still counts',show:[rack,['Your river',m.parse('3m')],['Your draw',m.parse('6m')]],
      text:'Same wait and same river. This time you draw the 6m yourself.',
      ask:'Which win is legal?',answers:['Ron','Tsumo','Neither'],answer:'Tsumo',
      hint:'Furiten restricts winning on someone else’s discard.',why:'Tsumo stays legal in furiten. The dragons already give you a yaku.'},
    ...[false,true].map(locked=>({
      title:locked?'Passing after Riichi':'Passing before Riichi',
      show:[rack,['South · you passed',m.parse('3m')],['West discards',m.parse('6m')]],
      text:'New hand. Your only discard was 9p. '+(locked?'You declared Riichi on it.':'You have not declared Riichi.')+' You pass a legal Ron on 3m. Before your next draw West discards 6m.',
      ask:'How long is Ron blocked?',answers:['Only on 3m','Until your next draw','For the rest of this hand'],
      answer:locked?'For the rest of this hand':'Until your next draw',
      hint:locked?'Riichi locks in a missed win.':'Your next draw clears temporary furiten.',
      why:locked?'Riichi furiten lasts through the hand, even after your next draw. You can still win by Tsumo.':'Temporary furiten blocks both waits until your next draw. West’s discard comes too early.'
    })),
    {title:'Look for genbutsu',show:[['South’s river',m.parse('38m1s')],['West’s river',m.parse('9p4s')]],
      text:'A tile an opponent already discarded is genbutsu against that player. Their own discard would put them in furiten if they waited on it.',
      ask:'Which tile is confirmed safe against South?',choices:'6m 3m 9p',target:'3m',
      hint:'Find an exact match in South’s river.',why:'South discarded 3m. Another 3m cannot deal into South.'},
    {title:'Check each opponent separately',show:[['South’s river',m.parse('38m1s')],['West’s river',m.parse('9p4s')]],
      text:'South and West are both in Riichi. You have another 3m. South discarded one, but West did not. You have no other safety information.',
      ask:'Who might still win on your 3m?',answers:['South','West','Neither'],answer:'West',
      hint:'Each player has a separate discard history.',why:'West could still be waiting for 3m. Check each threat separately. The Defense Academy covers more advanced reads.'}
  ];
  lessons.push({title:'Tenpai and Riichi',summary:'Find your waits and make a sideways declaration discard.',steps:readySteps},
    {title:'Furiten and basic safety',summary:'Know when Ron is blocked and find safe discards.',steps:safety});
  // Rebuild each checkpoint from a fresh deal. Back and retry never advance a live game.
  function guidedHand(stage,alternate=false){
    const g=table(alternate?'guidedThree':'guidedSix'),p=g.players[0];
    if(stage==='start'){g.wall.push(p.hand.pop());g.phase='beforeDraw';return g;}
    if(stage==='draw')return g;
    const resolve=claim=>match.resolve(g,claim,false,()=>null);
    match.discard(g,tile('9p'),true);
    if(stage==='pending')return g;
    resolve();
    if(stage==='accepted')return g;
    for(const seat of [1,2]){
      match.discard(g,g.players[seat].hand.at(-1));
      if(stage===(seat===1?'south':'west'))return g;
      if(seat===1)resolve();
    }
    const ron=match.reactions(g,0).find(a=>a.type==='Ron');
    if(stage!=='score'||!ron)throw Error('Invalid guided hand checkpoint');
    resolve(ron);
    return g;
  }
  const firstHand=[
    {title:'Sit down as East',stage:'start',after:'draw',
      text:'This practice hand stays separate from your matches. You are the dealer. Start by looking for sets you can keep.',
      ask:'Which three tiles already form a meld?',choices:'456p 12m5z 79s5z',target:'456p',
      hint:'Look for consecutive ranks in one suit.',why:'4–5–6 of Circles is complete. Now draw the first tile from the wall.'},
    {title:'Find your pair',stage:'draw',
      text:'You drew 9p. The new tile sits apart from your starting hand. Look for two identical tiles to keep as your pair.',
      ask:'Which pair do you have?',choices:'55z 45m 79s',target:'55z',
      hint:'A pair needs the same face twice. The two blank frames are white dragons.',why:'The two white dragons form your pair. You need a third dragon to earn Yakuhai.'},
    {title:'Plan your discard',stage:'draw',preview:true,
      text:'Keep 123m, 456p, 789s and the two white dragons. Leave 4m and 5m together so either end can grow into a sequence.',
      ask:'Which tile would you set aside?',choices:'5z 9p 4m',target:'9p',
      hint:'Breaking the pair or separating 4m and 5m costs you the ready shape.',why:'9p is isolated. Preview the 13 tiles left after that cut before committing to Riichi.'},
    {title:'Read your waits',stage:'draw',preview:true,multi:true,choices:'2m 3m 4m 6m 7m',
      text:'With 9p set aside, you are in tenpai. Count every tile that can finish 4m and 5m.',
      ask:'Select all winning tiles.',hint:'Check the number just below 4 and just above 5. Do not include tiles that leave a gap.',
      why:'3m works even though you already hold one. A second copy finishes 345m. A 6m finishes 456m.'},
    {title:'Commit to the discard',stage:'draw',after:'accepted',
      text:'You have a closed ready hand and 25,000 points. Without a yaku you cannot win by ordinary Ron here. Declare before releasing 9p.',
      ask:'Which action gives you a yaku?',answers:['Discard quietly','Declare Riichi'],answer:'Declare Riichi',
      hint:'A quiet discard keeps the shape, but a dragon pair and dora alone give no yaku.',why:'Nobody wins on 9p. Your sideways discard marks Riichi and the deposit leaves you with 24,000 points. South draws next.'},
    {title:'Watch South discard',stage:'south',after:'west',
      text:'South draws and discards. Compare that tile with your two waits before you respond.',
      ask:'What do you do?',answers:['Ron','Pass'],answer:'Pass',
      hint:'Only 3m or 6m completes this hand. You cannot declare Ron on a different tile.',why:'South did not offer a winning tile. Passing causes no furiten. West now draws and discards.'},
    {title:'Claim the winning tile',stage:'west',after:'score',
      text:'Check West’s discard. Your only discard was 9p and you have not passed a legal win.',
      ask:'How do you win on this discard?',answers:['Tsumo','Ron','Pass'],answer:'Ron',
      hint:'Tsumo needs your own draw. Passing a winning tile after Riichi would block later Ron.',why:'Ron completes your fourth meld. You won before your next draw with no calls, so Ippatsu adds one han.'},
    {title:'You won your first guided hand!',stage:'score',
      text:'You won on another player’s discard. One last question before you take your seat at the table.',
      ask:'Who pays the Ron amount?',answers:['All three opponents','West','South'],answer:'West',
      hint:'Only the player who discarded your winning tile pays for this Ron. The table returns your stick separately.',
      why:'West pays 12,000 points. You also get your own Riichi stick back.'}
  ];
  lessons.push({title:'Play your first guided hand',summary:'Take the dealer seat, call Ron and see where the points come from.',steps:firstHand});
  const options=step=>step.answers||groups(step.choices);
  function check(step,group){
    if(step.multi){
      const winning=step.stage?match.waits(guidedHand('pending').players[0]):waits;
      const ok=group.length===winning.length&&winning.every(t=>group.includes(t));
      return {ok,text:ok?step.why:step.hint};
    }
    if(step.answers){
      const ok=group===step.answer;
      return {ok,text:ok?step.why:step.hint};
    }
    const kind=groupKind(group);
    if(step.target){
      const wanted=m.parse(step.target);
      if(wanted.length===group.length&&wanted.every((t,i)=>group[i]===t))return {ok:true,text:step.why};
      return {ok:false,text:'You chose '+group.map(m.name).join(', ')+'. '+step.hint};
    }
    const ok=step.kind==='finish'?standardShape([...step.show.map(x=>x[1]),group]):kind===step.kind;
    if(ok)return {ok,text:step.why};
    let text;
    if(kind!=='invalid')text='That group is a '+kind+'. '+step.hint;
    else if(group.some(t=>m.base(t)>=27))text='Honors cannot form runs. Look for identical winds or identical dragons.';
    else if(new Set(group.map(t=>Math.floor(m.base(t)/9))).size>1)text='These tiles mix suits. A sequence needs one suit.';
    else text='There is a gap in the ranks. A sequence needs three consecutive numbers.';
    return {ok,text};
  }
  function create(){
    const state={lesson:0,step:0,hint:false,pick:null,selected:[],completed:new Set(),collapsed:false};
    const current=()=>lessons[state.lesson].steps[state.step];
    function open(lesson,step=0){
      if(!Number.isInteger(lesson)||!Number.isInteger(step)||!lessons[lesson]?.steps[step])return false;
      Object.assign(state,{lesson,step,hint:false,pick:null,selected:[]});return true;
    }
    function choose(i){
      const choices=options(current());
      if(state.pick?.ok||!Number.isInteger(i)||!choices[i])return;
      if(current().multi){
        const t=choices[i][0];
        state.selected=state.selected.includes(t)?state.selected.filter(x=>x!==t):state.selected.concat(t);
        state.pick=null;
        return;
      }
      submit(i,choices[i]);
    }
    function checkWaits(){
      if(current().multi&&!state.pick?.ok)submit(null,state.selected);
    }
    function submit(i,group){
      state.pick={i,...check(current(),group)};
      if(state.pick.ok&&state.step===lessons[state.lesson].steps.length-1)state.completed.add(state.lesson);
    }
    function next(){
      if(!state.pick?.ok)return false;
      return open(state.lesson,state.step+1)||open(state.lesson+1);
    }
    return {state,current,open,choose,checkWaits,next};
  }
  return {options,guidedHand,publicScene,practiceTable,example,table,scene,lessons,examples,standard,pairs,orphans,groups,groupKind,standardShape,check,create};
})(typeof module==='undefined'?Mahjong:require('./engine'),
  typeof module==='undefined'?Match:require('./match'),
  typeof module==='undefined'?Scoring:require('./score'));
if(typeof module!=='undefined')module.exports=Beginner;
