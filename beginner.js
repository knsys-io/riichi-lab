// The guide has no profile, timers or match. Examples use physical tile IDs.
const Beginner=((m)=>{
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
  function check(step,group){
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
    const state={lesson:0,step:0,hint:false,pick:null,completed:new Set(),collapsed:false};
    const current=()=>lessons[state.lesson].steps[state.step];
    function open(lesson,step=0){
      if(!Number.isInteger(lesson)||!Number.isInteger(step)||!lessons[lesson]?.steps[step])return false;
      Object.assign(state,{lesson,step,hint:false,pick:null});return true;
    }
    function choose(i){
      const options=groups(current().choices);
      if(state.pick?.ok||!Number.isInteger(i)||!options[i])return;
      state.pick={i,...check(current(),options[i])};
      if(state.pick.ok&&state.step===lessons[state.lesson].steps.length-1)state.completed.add(state.lesson);
    }
    function next(){
      if(!state.pick?.ok)return false;
      return open(state.lesson,state.step+1)||open(state.lesson+1);
    }
    return {state,current,open,choose,next};
  }
  return {lessons,examples,standard,pairs,orphans,groups,groupKind,standardShape,check,create};
})(typeof module==='undefined'?Mahjong:require('./engine'));
if(typeof module!=='undefined')module.exports=Beginner;
