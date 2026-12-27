const Shapes=((m)=>{
  const targets=m.types.flatMap(t=>[[t,t,t],...(t<27&&t%9<7?[[t,t+1,t+2]]:[])]);
  // Peel off only groups that preserve the exact minimum number of missing
  // tiles. Reserve even the missing ranks so no target requires a fifth copy.
  function split(hand,melds=[]){
    const pool=hand.slice().sort(m.compare),blocks=melds.map(a=>({label:'Fixed',tiles:a.slice()}));
    const c=m.counts(hand),fixed=m.counts(melds.flat());
    const distance=m.distance(c,melds.length,fixed);
    let missing=m.distance(c,melds.length,fixed,true)+1;
    const take=t=>pool.splice(pool.findIndex(x=>m.base(x)===t),1)[0];
    let route='Four groups and a pair';
    if(distance<missing-1){
      const pairs=6-c.filter(x=>x>=2).length+Math.max(0,7-c.filter(Boolean).length);
      if(pairs===distance){
        route='Seven pairs';
        for(const t of m.types)if(c[t])blocks.push(c[t]>1?{label:'Pair',tiles:[take(t),take(t)]}:{label:'Singleton',tiles:[take(t)]});
      }else{
        route='Thirteen orphans';
        const ranks=m.types.filter(t=>t>=27||t%9===0||t%9===8);
        const pair=ranks.find(t=>c[t]>1);
        if(pair!==undefined)blocks.push({label:'Pair',tiles:[take(pair),take(pair)]});
        blocks.push({label:'Terminals and honors',tiles:ranks.filter(t=>t!==pair&&c[t]).map(take)});
      }
    }else{
      for(let n=melds.length;n<4;n++){
        const options=[];
        for(const target of targets){
          const rest=m.counts(pool),held=[],reserved=fixed.slice();
          for(const t of target){
            if(rest[t]){rest[t]--;held.push(t);}
            reserved[t]++;
          }
          if(target.some(t=>reserved[t]>4))continue;
          const [a,b]=held;
          const wide=held.length===2&&b===a+1&&a%9>0&&b%9<8;
          options.push({target,rest,held,reserved,score:held.length*2+Number(wide)});
        }
        const best=options.sort((a,b)=>b.score-a.score).find(x=>
          3-x.held.length+m.distance(x.rest,n+1,x.reserved,true)+1===missing);
        const {target,held}=best;
        const [a,b]=held;
        const label=held.length===3?(a===b?'Triplet':'Sequence'):held.length===1?'Single':
          held.length===0?'Missing group':a===b?'Pair to triplet':b===a+2?'Closed wait':best.score===5?'Two-sided':'Edge wait';
        if(held.length)blocks.push({label,tiles:held.map(take)});
        for(const t of target)fixed[t]++;
        missing-=3-held.length;
      }
      const pair=m.types.find(t=>fixed[t]<=2&&pool.filter(x=>m.base(x)===t).length>=2-missing);
      if(missing<2)blocks.push({label:missing?'Pair wait':'Pair',tiles:Array.from({length:2-missing},()=>take(pair))});
    }
    if(pool.length)blocks.push({label:'Outside this shape',tiles:pool});
    return {blocks,route,distance};
  }
  function remove(hand,t){
    const copy=hand.slice();
    copy.splice(copy.indexOf(t),1);
    return copy;
  }
  function preview(s,r,draw){
    const hand=remove(s.hand,r.tile).concat(draw);
    if(!r.shanten)return {hand};
    const next={...s,hand,own:s.own.concat(r.tile),allowComplete:true};
    if(s.rivers)next.rivers=s.rivers.concat(r.tile);
    const cut=m.rank(m.analyze(next),'Efficiency',false)[0];
    return {cut,hand:remove(hand,cut.tile)};
  }
  let source,choices,index,draw;
  function open(s,rows,pick,alternative){
    source=s;
    choices=[pick,alternative||rows.find(x=>x!==pick)].filter((r,i,a)=>r&&a.indexOf(r)===i);
    index=0;draw=null;paint();
  }
  function diagram(hand,highlight,melds=source.melds){
    const {blocks,route,distance}=split(hand,melds);
    let marked=false;
    const groups=blocks.map(b=>'<div class="shape-block" data-block="'+b.label+'"><div>'+b.tiles.map(t=>{
      if(t!==highlight||marked||b.label==='Fixed')return tile(t);
      marked=true;return '<span class="shape-hit">'+tile(t)+'</span>';
    }).join('')+'</div><small>'+b.label+'</small></div>').join('');
    return '<h3>'+route+' · '+(distance<0?'Complete shape':distance===0?'Tenpai':distance+' shanten')+'</h3><div class="shape-groups">'+groups+'</div>';
  }
  function breakdown(s,r){
    const b=r.plan?.blocks;
    let note='';
    if(b?.regular){
      note=b.wide+' two-sided · '+b.pairs+' paired blocks · '+b.weak+' edge or closed';
      if(b.overlap)note+=' · Blocks compete for '+b.overlap+' shared rank'+(b.overlap===1?'':'s');
      if(r.shanten===1)note+='. '+Math.round(100*b.broad)+'% of improving copies leave at least six winning copies.';
    }
    const layout=r.plan?.inventory;
    if(layout?.before.blocks>=6)note+=' · '+layout.before.blocks+' candidates before, '+layout.after.blocks+' after. Compare which block you can spare.';
    if(layout?.after.pairs===2)note+=' · Two pairs can trade roles as head and triplet.';
    return '<section class="cut-view"><h3>Cut '+m.code(r.tile)+' · '+r.ukeire+' improving copies</h3>'+
      diagram(remove(s.hand,r.tile),undefined,s.melds||[])+(note?'<p>'+note+'</p>':'')+'</section>';
  }
  function together(s,a,b){
    function branch(x,y){
      const paths=Decision.secondLoss(x,y);
      if(!paths.length)return '';
      const p=paths[0];
      return '<p>Draw '+tile(p.draw)+' after cutting '+m.code(y.tile)+', then cut '+tile(p.cut)+'. Now '+
        p.lost.map(t=>tile(t)).join(' ')+' improves again ('+p.copies+' copies). After cutting '+m.code(x.tile)+' instead, the same first draw and a '+m.code(p.otherCut)+' discard miss that improvement.</p>';
    }
    const lines=branch(a,b)+branch(b,a);
    return '<details class="cut-pair" '+(saved.compact?'':'open')+'><summary>Compare the blocks</summary>'+breakdown(s,a)+breakdown(s,b)+
      '<small>One possible grouping per cut. Amber marks narrow shapes, pink marks unused tiles and blue marks the pair.</small>'+
      (lines?'<div class="second-loss"><h3>Backfire on the second draw</h3>'+lines+'<small>Examples use the widest continuation after a shared improving draw. Other continuations may differ.</small></div>':'')+'</details>';
  }
  function paint(){
    const r=choices[index],hand=remove(source.hand,r.tile);
    const other=choices[1-index];
    const lost=other?.draws.filter(x=>!r.draws.some(d=>d.tile===x.tile))||[];
    const desc=lost.length?'<p>Only after cutting '+m.code(other.tile)+' · '+lost.map(x=>m.code(x.tile)+' × '+x.left).join(', ')+'</p>':'';
    let result='';
    if(draw!==null){
      const {hand:after,cut}=preview(source,r,draw);
      result='<div class="shape-result" aria-live="polite"><h3>Draw '+m.code(draw)+(cut?' → discard '+m.code(cut.tile):'')+'</h3>'+
        diagram(after,draw)+(cut?'<p>'+cut.ukeire+' improving copies after the next discard. This example maximizes immediate efficiency and ignores danger.</p>':
        '<p>A complete shape still needs a yaku. Furiten can block ron.</p>')+'</div>';
    }
    show('Explore hand shapes',`<div class="shape-view">
      <div class="shape-options">${choices.map((x,i)=>'<button data-action="shape-cut'+i+'" aria-pressed="'+(i===index)+'">'+tile(x.tile)+'<span>Discard '+m.code(x.tile)+'<small>'+progress(x)+' · '+x.ukeire+' copies</small></span></button>').join('')}</div>
      ${diagram(hand)}
      <p>One possible grouping. Tiles can change roles when you draw. Block labels describe shape only.</p>
      <h3>Try an improving draw</h3>
      <div class="shape-draws">${r.draws.map(d=>'<button aria-label="Draw '+m.name(d.tile)+'" aria-pressed="'+(draw===d.tile)+'" data-action="shape-draw'+d.tile+'">'+tile(d.tile)+'<small>×'+d.left+'</small></button>').join('')||'No unseen improving draws.'}</div>
      ${desc}${result}
      <details><summary>Reading the blocks</summary><p>Two-sided blocks such as 45 can become a sequence at either end. An edge like 12 needs 3. A closed wait like 46 needs the tile in the middle. A pair can stay as the head or grow into a triplet. Outside tiles are unused in this grouping and may be valuable in another.</p></details>
    </div>`);
    modal.className='shapes';
    if(draw!==null)modal.querySelector?.('.shape-result')?.scrollIntoView({block:'nearest'});
    else modal.scrollTop=0;
  }
  function handle(a){
    if(a.startsWith('cut')){index=Number(a.slice(3));draw=null;}
    else draw=Number(a.slice(4));
    paint();
  }
  return {split,preview,open,handle,together};
})(typeof module==='undefined'?Mahjong:require('./engine'));
if(typeof module!=='undefined')module.exports=Shapes;
