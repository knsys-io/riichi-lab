// Each branch gives one grouping after adding the indicated rank.
const ShapeGuide=(()=>{
  const cards=[
    ['Ryankan','Double gap','357',{4:'345 7',6:'567 3'},'Draw either gap to make one run. The two gaps compete for the 5, so you cannot count them as two independent blocks.'],
    ['Nakabukure','Doubled middle','3445',{2:'234 45',3:'345 34',5:'345 45',6:'456 34'},'These four draws leave a run and a ryanmen. Cutting the extra 4 early gives up that flexibility.'],
    ['Aryanmen','Doubled end','3345',{3:'33 345',6:'33 456'},'Keep 33 as your pair and read 45 as a two-sided wait. If another pair forms, you can use 345 as a run instead.'],
    ['Ryanmen toitsu','Pair + two sides','334',{2:'234 3',3:'333 4',5:'345 3'},'The repeated 3 gives you a triplet option alongside both sequence draws.'],
    ['Kanchan toitsu','Pair + gap','335',{3:'333 5',4:'345 3'},'Keep both options until you know whether you need the pair. A 4 fills the gap.'],
    ['Penchan toitsu','Pair + edge','112',{1:'111 2',3:'123 1'},'The edge can only complete on 3, but the extra 1 also allows a triplet.'],
    ['Nobetan','Stretched single','3456',{3:'33 456',6:'345 66'},'Either end becomes the pair. Both finishes are tanki for this grouping, so neither qualifies for pinfu.'],
    ['Sanmen nobetan','Three possible pairs','1234567',{1:'11 234 567',4:'123 44 567',7:'123 456 77'},'Slide the two runs around the pair. The middle rank can pair up too.'],
    ['Sanmenchan','Three-sided wait','34567',{2:'234 567',5:'345 567',8:'345 678'},'Try splitting off 345, then 567. Combining the two remaining waits gives three ranks. Count 5 just once.'],
    ['Ryanmen','Two-sided wait','45',{3:'345',6:'456'},'Both ends complete a run. This wait can qualify for pinfu if the rest of the hand fits.'],
    ['Kanchan','Inside wait','46',{5:'456'},'Only the missing middle rank completes a run. Finishing this way adds 2 fu.'],
    ['Penchan','Edge wait','12',{3:'123'},'There is no rank below 1. The mirror shape is 89 waiting for 7. Both edge finishes add 2 fu.'],
    ['Tanki','Single wait','5',{5:'55'},'The winning tile completes the pair. In a standard hand this wait adds 2 fu.'],
    ['Shanpon','Double pair wait','3377',{3:'333 77',7:'33 777'},'One pair becomes a triplet and the other stays the pair. On ron, score the completed triplet as open for fu.']
  ];
  let query='',suit='s';
  function render(dest){
    dest.innerHTML='<div class="filters shape-search"><input id="shape-query" type="search" aria-label="Search shapes" placeholder="Try ryankan, 357 or pair"><div class="switch" role="group" aria-label="Example suit">'+
      ['Characters','Circles','Bamboo'].map((name,i)=>'<button data-action="pattern-'+i+'" aria-pressed="'+(suit==='mps'[i])+'" class="'+(suit==='mps'[i]?'on':'')+'">'+name+'</button>').join('')+'</div></div>'+
      '<p>Choose a draw to see one possible grouping. These examples show part of a hand. A useful draw may still leave a loose tile.</p><div class="pattern-list" id="shape-list"></div>';
    const input=resourceElement('shape-query'),list=resourceElement('shape-list');
    const rack=digits=>tiles(M.parse(digits+suit));
    function refresh(){
      query=input.value;
      const q=searchable(query);
      list.innerHTML=cards.map(([name,label,digits,branches,reason],i)=>{
        const entry=Terms.dictionary.find(t=>t.name===name);
        const keys=[...entry.aliases,label,digits,...Array.from('mps',s=>digits+s),reason,i<6?'developing':'wait',i>=9&&i<=11?'taatsu':''];
        if(!keys.some(k=>searchable(k).includes(q)))return '';
        return '<section class="panel block pattern-card"><div class="eyebrow">'+(i<6?'Developing shape':'Wait')+' · '+label+'</div><h2>'+name+'</h2>'+
          '<div class="pattern-rack">'+rack(digits)+'<b>'+digits+suit+'</b></div><div class="pattern-buttons">Draw '+Object.keys(branches).map(d=>'<button aria-pressed="false" data-action="pattern-'+i+'_'+d+'">'+d+suit+'</button>').join('')+
          '</div><div class="pattern-output" aria-live="polite" id="branch-'+i+'"></div><p>'+reason+'</p></section>';
      }).join('')||'<p>No matching shapes. Try a tile sequence such as 3456.</p>';
    }
    input.value=query;input.oninput=refresh;refresh();
  }
  function handle(arg){
    const [index,d]=arg.split('_');
    if(!d){suit='mps'[Number(index)];return render(resourceElement('resource'));}
    const output=resourceElement('branch-'+index);
    const groups=cards[index][3][d].split(' ');
    output.innerHTML='<small>After drawing '+d+suit+'</small><div class="pattern-rack">'+groups.map(g=>'<span class="pattern-part">'+tiles(M.parse(g+suit))+'</span>').join('<b>+</b>')+'</div>';
    const card=output.closest?.('.pattern-card');
    card?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action==='pattern-'+arg)));
  }
  return {cards,render,handle};
})();
