const winds=['East','South','West','North'].map((name,i)=>[27+i,name]);
function tradeoff(){
  const fast=M.rank(rows,'Efficiency',true)[0], safe=M.rank(rows,'Defense',true)[0];
  const danger=state.opponents.some((o,i)=>o.riichi && fast.risks[i].value);
  let note;
  if(!danger)note='The fastest discard is genbutsu against every declared riichi. Check the other players before pushing.';
  else if(fast.shanten>=2)note='At least two improvements are needed to reach tenpai. Favor folding unless the score situation requires a win.';
  else if(fast.ukeire<4||fast.furiten)note='Your best shape has few outs or is furiten. Favor a safer discard unless the hand value justifies the risk.';
  else note='Compare your improving draws and potential value with the risk of dealing in. Check the other threats and your placement before pushing.';
  return `<div class="sub"><h3>${icon('balance')}Push or fold?</h3><p>${note}</p>
    <div class="form-foot">${btn('pick-'+fast.tile,'Speed · '+M.code(fast.tile),'text-btn')}${btn('pick-'+safe.tile,'Safety · '+M.code(safe.tile),'text-btn')}</div></div>`;
}
function waitScores(){
  const r=ordered.find(x=>x.tile===selected)||ordered[0];
  const base=state.hand.slice();
  base.splice(base.indexOf(r.tile),1);
  const closed=!state.melds?.length;
  const lines=r.draws.map(d=>{
    const value=(tsumo,riichi=false)=>{
      if(!tsumo&&r.furiten)return 'Furiten';
      const result=Scoring.score({...analyzerPosition(),hand:base.concat(d.tile),tsumo,riichi});
      return result?.valid?number(result.payment.total):'No yaku';
    };
    return `<tr><td>${tile(d.tile)} ×${d.left}</td><td>${value(false)}</td><td>${value(true)}</td>${closed?'<td>'+value(false,true)+'</td>':''}</tr>`;
  });
  show('Wait values after '+M.code(r.tile),`<table class="wait-values"><thead><tr><th>Wait</th><th>Ron</th><th>Tsumo</th>${closed?'<th>Riichi ron</th>':''}</tr></thead><tbody>${lines.join('')}</tbody></table>
    <p>Total points including entered dora. Ron and tsumo assume no riichi. Red fives count automatically. Counters, deposits and situational bonuses are excluded.</p>`);
}
const fields=[['hand','Concealed tiles · winning tile or draw last'],['melds','Open calls · separate groups with spaces'],['indicators','Dora indicators'],['own','Your discards'],['o0','Left discards'],['o1','Across discards'],['o2','Right discards'],['extra','Other visible tiles']];
let target='hand';
function edit(){
  target='hand';
  const values={hand:format(state.hand),melds:(state.melds||[]).map(format).join(' '),indicators:format(state.indicators||[]),own:format(state.own),extra:format(state.extra)};
  state.opponents.forEach((o,i)=>values['o'+i]=format(o.river));
  show('Edit table',`<form id="editor">
    <div class="edit-grid"><section>
      ${fields.map(([id,label])=>`<div class="field"><label for="${id}">${label}</label>
      ${id.startsWith('o')&&id!=='own'?`<label class="toggle"><input type="checkbox" id="r${id[1]}" ${state.opponents[id[1]].riichi?'checked':''}>Riichi</label>`:''}
      <input type="text" id="${id}" value="${values[id]}" autocomplete="off" maxlength="110"></div>`).join('')}
    </section><section>
      <div class="editor-tools"><b id="editing"></b>${btn('erase','Clear row','text-btn')}</div>
      <div class="tray" id="preview"></div>
      <div class="picker">${M.physical.map(t=>btn('add-'+t,tile(t))).join('')}</div>
      <div class="editor-tools">${btn('separate','Next group','text-btn')}${btn('remove',icon('undo')+'Remove last','text-btn')}</div>
      <p>Choose a row, then click tiles to add them. Click a preview tile to remove it. Enter chi in ascending order, pon as three identical tiles or kan as four. Each call replaces three concealed slots.</p>
      <label class="toggle"><input type="checkbox" id="aka-wall" ${analyzerPosition().aka?'checked':''}> Include red fives in unseen draws</label>
      <p>Use 123m for characters, 123p for circles and 123s for bamboo. Use 0m, 0p or 0s for a red five. Honors 1–7z are East, South, West, North, White, Green and Red.</p>
      <div class="controls">${selectBox('seat','Seat wind',winds,state.seat??27)}${selectBox('round','Round wind',winds,state.round??27)}</div>
    </section></div>
    <p id="error" role="alert" class="error"></p>
    <div class="form-foot">${btn('clear','Clear table')}<button type="submit" class="primary">Analyze hand</button></div>
    </form>`);
  modal.className='wide';
  for(const [id] of fields) {
    $(id).onfocus=()=>{target=id;previewRow();};
    $(id).oninput=previewRow;
  }
  previewRow();
  $('editor').onsubmit=e=>{
    e.preventDefault();
    try {
      const read=id=>M.parse($(id).value);
      const melds=$('melds').value.trim().split(/\s+/).filter(Boolean).map(M.parse);
      const edited={aka:$('aka-wall').checked,hand:read('hand'),own:read('own'),extra:read('extra'),indicators:read('indicators'),melds,
        seat:Number($('seat').value),round:Number($('round').value),
        opponents:seats.map((s,i)=>river($('o'+i).value,$('r'+i).checked))};
      if([edited.own,...edited.opponents.map(o=>o.river)].some(a=>a.length>24))throw Error('Enter up to 24 discards per player.');
      if(edited.indicators.length>5) throw Error('Use at most five dora indicators.');
      M.analyze(edited);
      load(edited);
    }catch(err){$('error').textContent=err.message;}
  };
}
function previewRow(){
  const value=$(target).value;
  $('error').textContent='';
  fields.forEach(([id])=>$(id).classList.toggle('editing',id===target));
  $('editing').textContent=fields.find(([id])=>id===target)[1].split(' ·')[0];
  modal.querySelector('[data-action="separate"]').hidden=target!=='melds';
  try{
    const arr=M.parse(value);
    $('editing').textContent+=' · '+arr.length;
    $('preview').innerHTML=arr.map((t,i)=>btn('drop-'+i,tile(t))).join('')||'<span>Click tiles below to add them.</span>';
  }catch{$('preview').textContent='Finish the group with m, p, s or z.';}
}
function modify(id,arg){
  const input=$(target);
  try{
    if(id==='clear'){
      for(const [key] of fields)$(key).value='';
      for(let i=0;i<3;i++)$('r'+i).checked=false;
      target='hand';
    }else if(id==='erase')input.value='';
    else if(id==='separate')input.value=input.value.trim()+' ';
    else{
      const groups=target==='melds'?input.value.trimStart().split(/\s+/).map(M.parse):[M.parse(input.value)];
      if(id==='add'){
        const last=groups.at(-1);
        if(target==='melds'&&(last.length===4||(last.length===3&&(M.base(last[0])!==M.base(last[1])||M.base(Number(arg))!==M.base(last[0])))))groups.push([]);
        groups.at(-1).push(Number(arg));
      }else{
        let index=id==='remove'?groups.flat().length-1:Number(arg);
        for(const g of groups){if(index<g.length){g.splice(index,1);break;} index-=g.length;}
      }
      input.value=groups.filter(g=>g.length).map(format).join(' ');
    }
    previewRow();
  }catch(err){$('error').textContent=err.message;}
}
function finishedHand(){
  const result=Scoring.score({...analyzerPosition(),tsumo:true});
  return `<div class="success">${icon(result.valid?'check':'info')}<h2>${result.valid?'Hand complete':'Complete shape · no yaku'}</h2>
    <p>${result.valid?'Self-draw · '+result.han+' han · '+(result.yakuman?'Yakuman':result.fu+' fu')+' · '+number(result.payment.total)+' points':'An open hand needs at least one qualifying pattern. Dora alone cannot win.'}</p>
    ${btn('breakdown','Score this hand','primary')}</div>`;
}
function breakdown(){
  const open=!!state.melds?.length, held=state.hand.concat((state.melds||[]).flat()), red=held.filter(M.red).length;
  const fives=[4,13,22].filter(t=>held.map(M.base).includes(t)).length;
  show('Score this hand',`<div class="caption">Winning tile · ${M.name(state.hand.at(-1))}</div>
    <div class="controls">${selectBox('method','Win',[[1,'Tsumo'],[0,'Ron']],1)}${selectBox('reds','Red fives',Array.from({length:fives-red+1},(_,i)=>i+red),red)}
      ${selectBox('seat','Seat wind',winds,state.seat??27)}${selectBox('round','Round wind',winds,state.round??27)}</div>
    ${open?'':'<label><input type="checkbox" id="riichi"> Riichi</label>'}
    <div id="breakdown"></div><p>Basic four-player scoring, without situational bonuses, counters, sticks or furiten checks. One yakuman per qualifying pattern.</p>`);
  function update(){
    const tsumo=!!Number($('method').value),seat=Number($('seat').value);
    const r=Scoring.score({...analyzerPosition(),tsumo,seat,round:Number($('round').value),red:Number($('reds').value),riichi:!!$('riichi')?.checked});
    const line=(a,b)=>'<div class="result-row">'+a+'<b>'+b+'</b></div>';
    $('breakdown').innerHTML=r.valid?`
      <div class="numbers"><div><span>${r.payment.limit||'Hand value'}</span><b>${number(r.payment.total)} pts</b></div>
      <div><span>${tsumo&&seat!==27?'Others / East':'Payment'}</span><b>${r.payment.text}</b></div></div>
      <h3>${r.yakuman?'Yakuman':r.han+' han'}</h3>${r.yaku.map(y=>line(y.name,y.han===13?'Yakuman':y.han+' han')).join('')}
      ${!r.yakuman&&r.bonus?line('Indicator dora',(r.bonus-r.red)+' han')+line('Red fives',r.red+' han'):''}
      ${r.yakuman?'':'<h3>'+r.fu+' fu</h3>'+r.parts.map(f=>line(f.reason,'+'+f.points)).join('')}`:'<p class="error">No qualifying yaku for this win.</p>';
  }
  modal.querySelectorAll('select,input').forEach(el=>el.onchange=update);update();
}
function savedHands(){
  show('Saved hands',saved.positions.map((s,i)=>`<div class="result-row"><button data-action="load-${i}">${i+1}. ${format(s.hand)} · Turn ${s.own.length+1}</button>${btn('forget-'+i,'Remove','text-btn')}</div>`).join('')||'<p>Use Save on the table to keep a position for later.</p>');
}
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  const [id,arg]=action.split('-');
  if(['clear','add','erase','remove','drop','separate'].includes(id))return modify(id,arg);
  if(id==='breakdown')return breakdown();
  if(id==='waitscore')return waitScores();
  if(id==='save'){
    saved.positions=[structuredClone(state),...saved.positions.filter(p=>JSON.stringify(p)!==JSON.stringify(state))].slice(0,50);
    persist();return savedHands();
  }
  if(id==='saved')return savedHands();
  if(id==='load')return load(structuredClone(saved.positions[arg]));
  if(id==='forget'){saved.positions.splice(Number(arg),1);persist();savedHands();}
});
