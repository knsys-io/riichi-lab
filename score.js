const Scoring = ((m)=>{
  // Name, closed han, open han, condition. A value of 13 marks a natural yakuman.
  const book = {
    riichi:['Riichi',1,0,'Declare with a closed hand in tenpai. You must keep the same waits.'],
    tsumo:['Menzen tsumo',1,0,'Draw your own winning tile with a closed hand.'],
    tanyao:['Tanyao',1,1,'All simples. Every tile is numbered 2 through 8.'],
    pinfu:['Pinfu',1,0,'Four runs, a non-value pair and a two-sided wait.'],
    value:['Yakuhai',1,1,'A set of dragons, your seat wind or the round wind. Each role counts separately.'],
    iipei:['Iipeikou',1,0,'Two identical runs in the same suit.'],
    pairs:['Chiitoitsu',2,0,'Seven distinct pairs. Always 25 fu.'],
    sanshoku:['Sanshoku doujun',2,1,'The same numbered run in each of the three suits.'],
    straight:['Ittsu',2,1,'123, 456 and 789 in one suit.'],
    chanta:['Chanta',2,1,'Every group and the pair contain a terminal or honor. Include a run and an honor.'],
    junchan:['Junchan',3,2,'Every group and the pair contain a 1 or 9. Include a run and no honors.'],
    toitoi:['Toitoi',2,2,'Four triplets or quads and a pair.'],
    concealed:['Sanankou',2,2,'Three concealed triplets or quads. A triplet completed by ron is exposed for this purpose.'],
    kans:['Sankantsu',2,2,'Three declared quads.'],
    triples:['Sanshoku doukou',2,2,'Triplets or quads of the same rank in all three suits.'],
    small:['Shousangen',2,2,'Two dragon sets and a pair of the third dragon. The sets also earn yakuhai.'],
    mixed:['Honroutou',2,2,'Only terminals and honors, arranged as sets and a pair or seven pairs.'],
    half:['Honitsu',3,2,'A single numbered suit mixed with honors.'],
    twice:['Ryanpeikou',3,0,'Two pairs of identical runs. Count this instead of iipeikou.'],
    full:['Chinitsu',6,5,'One numbered suit, with no honors.'],
    tenhou:['Tenhou',13,0,'Blessing of Heaven. The dealer wins with the initial fourteen tiles before any discard or call.'],
    chiihou:['Chiihou',13,0,'Blessing of Earth. A non-dealer wins on their first self-draw before anyone calls or declares a kan.'],
    orphans:['Kokushi musou',13,0,'All 13 distinct terminals and honors, plus one duplicate.'],
    dragons:['Daisangen',13,13,'Sets of all three dragons.'],
    bigwinds:['Daisuushii',13,13,'Sets of all four winds.'],
    winds:['Shousuushii',13,13,'Three wind sets and a pair of the fourth wind.'],
    four:['Suuankou',13,0,'Four concealed triplets. Ron is possible only on the pair wait.'],
    honors:['Tsuuiisou',13,13,'Only winds and dragons.'],
    terminals:['Chinroutou',13,13,'Only 1s and 9s.'],
    green:['Ryuuiisou',13,13,'Only 2, 3, 4, 6 and 8 bamboo and green dragons.'],
    gates:['Chuuren poutou',13,0,'1112345678999 plus one more tile in the same numbered suit.'],
    fourkans:['Suukantsu',13,13,'Four declared quads.']
  };
  // Examples use South seat in East round, with the winning tile last.
  const examples={
    riichi:'123m 456s 678p 11z 678m',
    tsumo:'123m 456s 678p 11z 678m',
    tanyao:'234m 456m 678p 22s 567s',
    pinfu:'123m 456s 678p 33z 678m',
    value:'777z 234m 345p 456s 66m',
    iipei:'123m 123m 456p 55s 678s',
    pairs:'11m 22m 33p 55p 66s 77s 44z',
    sanshoku:'234m 234p 234s 678s 55p',
    straight:'123m 456m 789m 22p 345s',
    chanta:'123m 123p 123s 77z 789s',
    junchan:'123m 789m 123p 99s 123s',
    toitoi:'222m 555m 777p 11z 999s',
    concealed:'222m 555m 777p 11z 789s',
    kans:'*1111m *2222p *3333s 456m 55z',
    triples:'222m 222p 222s 789s 44z',
    small:'555z 666z 77z 123m 456p',
    mixed:'11m 99m 11s 99s 11z 33z 77z',
    half:'123m 456m 789m 111z 55m',
    twice:'123m 123m 789p 789p 11s',
    full:'123m 345m 567m 789m 22m',
    tenhou:'234m 456m 678p 22s 567s',
    chiihou:'234m 456m 678p 22s 567s',
    orphans:'19m 19p 19s 1234567z 1m',
    dragons:'555z 666z 777z 234s 44m',
    bigwinds:'*111z 222z 333z 444z 99p',
    winds:'111z 222z 333z 44z 123m',
    four:'222m 555m 777p 999s 11z',
    honors:'11z 22z 33z 44z 55z 66z 77z',
    terminals:'*111m 999m 111p 999s 11s',
    green:'234s 234s 666s 888s 66z',
    gates:'1112345678999m 5m',
    fourkans:'*1111m *2222p *3333s *5555z 66s'
  };
  function example(id){
    const groups=examples[id].split(' '),opening=id==='tenhou'||id==='chiihou';
    return {hand:groups.filter(g=>!g.startsWith('*')).flatMap(m.parse),
      melds:groups.filter(g=>g.startsWith('*')).map(g=>m.parse(g.slice(1))),
      seat:id==='tenhou'?27:28,round:27,riichi:id==='riichi',tsumo:opening||id==='tsumo',firstTurnYakuman:opening?id:null};
  }
  function payments({han,fu,dealer=false,tsumo=false,honba=0,sticks=0,kiriage=false,yakuman=0}) {
    const raw=fu*2**(han+2);
    const base=yakuman?8000*yakuman:han>=13?8000:han>=11?6000:han>=8?4000:han>=6?3000:
      han===5||raw>=2000||(kiriage&&raw===1920)?2000:raw;
    const limit=yakuman>1?yakuman+'× yakuman':({2000:'Mangan',3000:'Haneman',4000:'Baiman',6000:'Sanbaiman',8000:'Yakuman'})[base]||'';
    const pay=factor=>Math.ceil(base*factor/100)*100+honba*(tsumo?100:300);
    const amounts=tsumo?[pay(dealer?2:1),pay(dealer?2:1),pay(2)]:[pay(dealer?6:4)];
    const total=amounts.reduce((a,b)=>a+b,0)+sticks*1000;
    const text=!tsumo?amounts[0]+' ron':dealer?amounts[0]+' each':amounts[0]+' / '+amounts[2];
    return {limit,base,total,amounts,text};
  }
  const outside=t=>t>=27||t%9===0||t%9===8;
  function isKokushi(hand){
    return hand.length===14&&hand.every(outside)&&new Set(hand).size===13;
  }
  function decompositions(c, groups, pair, visit) {
    const i=c.findIndex(n=>n);
    if(i<0) { if(pair!==null && groups.length===4) visit(groups,pair); return; }
    if(pair===null && c[i]>=2) {
      c[i]-=2;
      decompositions(c,groups,i,visit);
      c[i]+=2;
    }
    if(groups.length>=4) return;
    function add(g){
      g.forEach(t=>c[t]--);
      decompositions(c,[...groups,g],pair,visit);
      g.forEach(t=>c[t]++);
    }
    if(c[i]>=3) add([i,i,i]);
    if(i<27 && i%9<=6 && c[i+1] && c[i+2]) add([i,i+1,i+2]);
  }
  function doubles(id,rules,tenhou,hand,win){
    if(id==='bigwinds')return rules.doubleDaisuushii===true;
    // The initial dealer hand has no reliable winning tile for wait upgrades.
    if(tenhou)return false;
    if(id==='four')return rules.doubleSuuankou===true&&win===-1;
    if(id==='orphans')return rules.doubleKokushi===true&&new Set(hand.slice(0,-1)).size===13;
    if(id==='gates'&&rules.doubleChuuren===true&&hand.length===14){
      // Nine Gates already guarantees one numbered suit. Compare normalized ranks.
      const before=m.counts(hand.slice(0,-1)),start=9*Math.floor(hand[0]/9);
      return [3,1,1,1,1,1,1,1,3].every((n,i)=>before[start+i]===n);
    }
    return false;
  }
  function score({hand,melds=[],indicators=[],red=0,seat=27,round=27,riichi=false,tsumo=false,...opts}) {
    const concealedKans=opts.concealedKans||[];
    const physicalMelds=melds,aka=hand.concat(melds.flat()).filter(m.red);
    if(new Set(aka).size!==aka.length)throw Error('Only one red five per suit.');
    red=Math.max(Number(red),aka.length);
    const hiddenReds=hand.filter(m.red);
    hand=hand.map(m.base);melds=melds.map(g=>g.map(m.base));
    const all=hand.concat(melds.flat()), last=hand.at(-1), closed=melds.every((g,i)=>concealedKans.includes(i));
    const c=m.counts(hand), counts=m.counts(all);
    if(hand.length+3*melds.length!==14||!melds.every(m.validMeld)) throw Error('Check the hand and its called groups.');
    if(riichi&&!closed) throw Error('Riichi requires a closed hand.');
    if(red>Math.min(3,[4,13,22].filter(t=>counts[t]).length)) throw Error('Use at most one red five per suit in the hand.');
    const suits=new Set(all.filter(t=>t<27).map(t=>Math.floor(t/9))).size;
    const honors=all.some(t=>t>=27);
    const values=t=>Number(t===seat)+Number(t===round)+Number(t>=31);
    const renhou=!tsumo&&!riichi&&!melds.length&&seat!==27?opts.renhou:0;
    const results=[];
    function evaluate(groups,pair,win,kind='normal'){
      const y=[], parts=[];
      const add=(id,n=1)=>{if(n) y.push({id,name:book[id][0],han:book[id][closed?1:2]*n});};
      const fu=(reason,points)=>{if(points) parts.push({reason,points});};
      if(riichi&&opts.doubleRiichi)y.push({name:'Double riichi',han:2});else if(riichi)add('riichi');
      for(const name of opts.events||[])y.push({name,han:1});
      if(tsumo&&!riichi&&!melds.length&&opts.firstTurnYakuman===(seat===27?'tenhou':'chiihou'))add(opts.firstTurnYakuman);
      if(closed&&tsumo) add('tsumo');
      if(!all.some(outside)) add('tanyao');
      if(suits===1) add(honors?'half':'full');
      if(!suits) add('honors');
      if(all.every(t=>[19,20,21,23,25,32].includes(t))) add('green');
      if(kind==='orphans') add('orphans');
      else if(all.every(outside)&&suits) add(honors?'mixed':'terminals');
      if(kind==='pairs') { add('pairs');fu('Seven pairs',25); }
      if(kind==='normal'){
        const runs=[], sets=[];
        let concealed=0,kans=0,wait='Pair wait';
        fu('Base',20);
        if(closed&&!tsumo) fu('Closed ron',10);
        fu('Value pair',2*values(pair));
        groups.forEach((g,i)=>{
          const t=g[0], open=i<melds.length&&!concealedKans.includes(i);
          if(g[0]!==g[1]) {
            runs.push(t);
            if(i===win) wait=last===g[1]?'Inside wait':(last===g[2]&&t%9===0 || last===t&&t%9===6)?'Edge wait':'Two-sided wait';
          } else {
            if(i===win) wait='Double pair wait';
            sets.push(t);
            const exposed=open||(!tsumo&&i===win), kan=g.length===4;
            if(!exposed) concealed++;
            if(kan) kans++;
            fu((exposed?'Open ':'Concealed ')+(kan?'quad ':'triplet ')+m.code(t),(exposed?2:4)*(kan?4:1)*(outside(t)?2:1));
            add('value',values(t));
          }
        });
        if(['Pair wait','Inside wait','Edge wait'].includes(wait)) fu(wait,2);
        const pinfu=closed&&runs.length===4&&!values(pair)&&wait==='Two-sided wait';
        if(pinfu) add('pinfu');
        if(tsumo&&!pinfu) fu('Self-draw',2);
        if(!closed&&parts.length===1) fu('Open ron minimum',10);
        if(!runs.length) add('toitoi');
        if(concealed>=3) add(concealed===4?'four':'concealed');
        if(kans>=3) add(kans===4?'fourkans':'kans');
        const dragons=sets.filter(t=>t>=31).length,winds=sets.filter(t=>t>=27&&t<31).length;
        if(dragons===3) add('dragons');
        if(dragons===2&&pair>=31) add('small');
        if(winds===4) add('bigwinds');
        if(winds===3&&pair>=27&&pair<31) add('winds');
        const across=arr=>arr.some(t=>t<9&&arr.includes(t+9)&&arr.includes(t+18));
        if(across(runs)) add('sanshoku');
        if(across(sets)) add('triples');
        if(runs.some(t=>t%9===0&&runs.includes(t+3)&&runs.includes(t+6))) add('straight');
        if(runs.length&&outside(pair)&&groups.every(g=>g.some(outside))) add(honors?'chanta':'junchan');
        if(closed) {
          const doubles=m.counts(runs).reduce((a,b)=>a+Math.floor(b/2),0);
          if(doubles) add(doubles===2?'twice':'iipei');
          if(suits===1&&!honors&&[0,9,18].some(s=>[3,1,1,1,1,1,1,1,3].every((n,i)=>counts[s+i]>=n))) add('gates');
        }
      }
      const ordinary=y.length>0;
      if(renhou===1||renhou===2)y.push({id:'renhou',name:'Renhou',han:renhou===2?13:0});
      const natural=y.filter(a=>a.han===13);
      const tenhou=natural.some(a=>a.id==='tenhou');
      let yakuman=0;
      for(const item of natural){
        item.yakumanUnits=doubles(item.id,opts.rules||{},tenhou,hand,win)?2:1;
        yakuman+=item.yakumanUnits;
      }
      const bonus=indicators.reduce((v,t)=>v+counts[m.dora(t)],Number(red));
      const valid=y.length>0;
      const sum=parts.reduce((v,f)=>v+f.points,0);
      const rounded=kind==='pairs'?25:Math.ceil(sum/10)*10;
      const han=yakuman?13*yakuman:y.reduce((v,a)=>v+a.han,0)+(ordinary?bonus:0);
      let payment=valid?payments({...opts,han,fu:rounded,dealer:seat===27,tsumo,yakuman}):null;
      // Price the minimum independently so Renhou never adds han or unlocks dora.
      if(renhou===1&&(!ordinary||payment.base<2000)){
        payment=payments({...opts,han:5,fu:0,dealer:false,tsumo:false,yakuman:0});
      }
      results.push({valid,han,fu:rounded,parts,yaku:yakuman?natural:y,bonus,payment,yakuman,
        groups:kind==='normal'?[...groups,[pair,pair]]:kind==='pairs'?m.types.filter(t=>counts[t]===2).map(t=>[t,t]):[all]});
    }
    if(closed&&c.filter(n=>n===2).length===7) evaluate([],null,null,'pairs');
    if(closed&&isKokushi(all)) evaluate([],null,null,'orphans');
    decompositions(c,melds,null,(groups,pair)=>{
      if(last===pair) evaluate(groups,pair,-1);
      groups.forEach((g,i)=>{if(i>=melds.length&&g.includes(last)) evaluate(groups,pair,i);});
    });
    const result=results.sort((a,b)=>(b.payment?.total||0)-(a.payment?.total||0)||b.han-a.han||b.fu-a.fu)[0]||null;
    if(result){
      result.red=red;
      result.groups=result.groups.map((g,i)=>i<physicalMelds.length?physicalMelds[i].slice():g.slice());
      for(const x of hiddenReds){
        const group=result.groups.slice(melds.length).find(g=>g.includes(m.base(x)));
        group[group.indexOf(m.base(x))]=x;
      }
    }
    return result;
  }
  return {payments,score,isKokushi,decompositions,book,example,examples};
})(typeof module==='undefined'?Mahjong:require('./engine'));
if(typeof module!=='undefined') module.exports=Scoring;
