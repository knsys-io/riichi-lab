const Books=(()=>{
  const titles=['Tile Efficiency','Riichi Book I'];
  const done=()=>saved.readLessons||{};
  const key=(b,i)=>b+'_'+i;
  const source=(b,p)=>'books/'+(b?'riichi':'efficiency')+'.pdf#page='+(b?p-54:p);
  const link=(b,p,text)=>'<a target="_blank" rel="noopener" href="'+source(b,p)+'">'+text+' ↗</a>';
  const count=b=>StudyLessons[b].filter((_,i)=>done()[key(b,i)]).length;
  const progress=()=>StudyLessons.map((ls,b)=>count(b)).reduce((x,y)=>x+y)+' / '+StudyLessons.flat().length+' lessons passed';
  function library(){
    return '<div class="formats">'+StudyLessons.map((ls,b)=>{
      const last=ls.findIndex((_,j)=>saved.bookPosition===key(b,j));
      const i=last>=0&&!done()[key(b,last)]?last:ls.findIndex((_,j)=>!done()[key(b,j)]);
      return `<section class="panel block study"><div class="eyebrow">${count(b)} / ${ls.length} passed</div>
        <h2>${titles[b]}</h2><p>${b?'Daina Chiba · Parts II, III and Appendix A. Shape, yaku, scoring, defense and live play.':'Uzaku series · English translation by konomu. Blocks, pairs, complex shapes and calling efficiency.'}</p>
        ${btn('lesson-'+key(b,i<0?0:i),i<0?'Revisit lessons':count(b)?'Continue studying':'Start studying','primary')}
        ${btn('wwyd-book'+b,'Practice '+PuzzleBank[b].length+' puzzles','text-btn')}
        ${ls.map(([p,,title],j)=>btn('lesson-'+key(b,j),'<span>'+String(j+1).padStart(2,'0')+'</span>'+title+icon(done()[key(b,j)]?'check':'chevron'),'book-row')).join('')}
        <details><summary>Browse source chapters</summary>${BookIndex[b].map(([p,t])=>'<p>'+link(b,p,t+' · '+p)+'</p>').join('')}</details></section>`;
    }).join('')+'</div><p>Page numbers refer to the original PDFs. Keep the books folder beside Riichi Lab for offline reading.</p>';
  }
  const orders=[];
  function lesson(b,i,pick){
    const ls=StudyLessons[b], [p,topic,title,note,hand,q,right,x,y,why]=ls[i];
    const id=key(b,i),graded=pick!==undefined,correct=pick===0;
    const quick=lookupPanel.open;
    const host=quick?resourceElement('resource'):page;
    const order=graded?orders[+quick]:(orders[+quick]=[0,1,2]);
    if(!graded){
      for(let k=2;k>0;k--){let j=Math.floor(Math.random()*(k+1));[order[k],order[j]]=[order[j],order[k]];}
    }
    if(graded)Profiles.track();
    if(correct)(saved.readLessons??={})[id]=true;
    saved.bookPosition=id;
    persist();
    host.innerHTML=`<div class="section-title">${btn('ref-Books',icon('back')+'Both books','text-btn')}<span>${titles[b]} · ${i+1} / ${ls.length}</span></div>
      <section class="panel block study chapter"><div class="eyebrow">${titleOf(topic)}</div><h1>${title}</h1><p>${note}</p>
      ${hand?strip(M.parse(hand)):''}<h2>${q}</h2>
      ${order.map(k=>'<button class="study-choice '+(graded?(k===0?'right':k===pick?'wrong':''):'')+'" data-action="respond-'+id+'_'+k+'" '+(graded?'disabled':'')+'>'+[right,x,y][k]+(graded&&k===0?icon('check'):'')+'</button>').join('')}
      ${graded?'<div class="study-feedback" role="status"><b>'+(correct?'Correct':'Try this reasoning')+'</b><p>'+why+'</p>'+(!correct?btn('lesson-'+id,'Retry','text-btn'):'')+'</div>':''}
      <div class="form-foot">${btn('start-'+topic,'Practice '+titleOf(topic),'text-btn')}
      ${i+1<ls.length?btn('lesson-'+key(b,i+1),'Next lesson '+icon('arrow'),'primary'):btn('ref-Books','Finish chapter','primary')}</div>
      <details class="source"><summary>Read the source · PDF page ${p}</summary>
      <p>${link(b,p,'Open '+titles[b]+' in a new tab')}</p>
      <div data-reader="${source(b,p)}"></div></details></section>`;
    const reader=host.querySelector?.('.source');
    if(reader)reader.ontoggle=()=>{
      const host=reader.querySelector('[data-reader]');
      if(reader.open&&!host.firstChild)host.innerHTML='<iframe title="'+titles[b]+'" src="'+host.dataset.reader+'"></iframe>';
    };
    if(quick)$('quick-body').scrollTop=0;else window.scrollTo(0,0);
  }
  function open(id){
    const [b,i,pick]=id.split('_').map(Number);
    if(!lookupPanel.open&&view!=='learn'){ref='Books';go('learn');}
    ref='Books';lesson(b,i,pick);
  }
  function related(n){
    const id=({'Risky push':'1_9',Furiten:'1_1','Review call':'1_12',Dora:'1_13',Efficiency:'0_2',Shape:'0_2','Dead wait':'0_9','Riichi choice':'1_8','Hand value':'1_7',Blunder:n.other?'0_0':'1_1'})[n.level];
    if(!id)return '';
    const [b,i]=id.split('_');
    return btn('lesson-'+id,'Study · '+StudyLessons[b][i][2],'text-btn');
  }
  return {library,open,progress,related};
})();
