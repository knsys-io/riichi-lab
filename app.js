const M = Mahjong;
const $ = id => document.getElementById(id);
const seats = ['Left','Across','Right'];
const modes = ['Efficiency','Balanced','Defense','Value'];
const modal = $('modal');
const historyStack = [];
const river = (tiles,riichi=false) => ({river:M.parse(tiles),riichi,passed:[]});
function example() {
  return {
    hand:M.parse('23467m34577p349s6m'),
    own:M.parse('1m1p1s1247z3p'), extra:[],
    opponents:[river('12m9p34z2s5m4p'),river('1s6z9m9s1p3m2p8m',true),river('4z1p8s2z9m3s5p6s')]
  };
}
let state=example(), strategy='Balanced', selected=null, rows=null, ordered=[], expanded=false;
const riskTag = value => `<span class="risk ${M.label(value)}">${M.label(value)}</span>`;
const tiles = arr => arr.map(t=>tile(t)).join('');
const progress = r => r.shanten ? r.shanten+' shanten' : 'Tenpai';
const threats = () => state.opponents.some(o=>o.riichi);
const btn = (action,content,cls='') => `<button class="${cls}" data-action="${action}">${content}</button>`;
$('brand').innerHTML=logo+'Riichi Lab';
$('guide').innerHTML=icon('book')+'Guide';
$('fresh').innerHTML=icon('shuffle')+'New hand';

function selectedDiscardRow() {
  return ordered.find(row=>row.tile===selected) || ordered[0];
}

let analyzerCacheKey=null;
function analyzerPosition(settings=analyzerSettings()){
  const rules=state.rules??settings.rules;
  const uninterrupted=!state.own.length&&!state.called&&!state.melds?.length&&
    state.opponents.every(opponent=>!opponent.melds?.length);
  return {
    ...state,
    aka:state.aka??settings.aka,
    kiriage:state.kiriage??!!rules.kiriage,
    firstRiichi:state.firstRiichi??(!!rules.double&&uninterrupted)
  };
}
function render() {
  const settings=analyzerSettings();
  const position=analyzerPosition(settings);
  // Snapshot nested rivers, indicators and physical tiles even when edited in place.
  const key=JSON.stringify([settings,position]);
  if(rows===null||key!==analyzerCacheKey){
    rows=Decision.evaluate(position);
    analyzerCacheKey=key;
  }
  const focus = document.activeElement?.dataset.action;
  ordered=M.rank(rows,strategy,threats());
  const pick=selectedDiscardRow();
  $('strategy').innerHTML=modes.map((m,i)=>`<button data-action="mode-${m}" aria-pressed="${m===strategy}">${icon(['bolt','balance','shield','star'][i])}${m}</button>`).join('');
  const hand=[...state.hand.slice(0,-1).sort(M.compare),state.hand.at(-1)];
  const melds=state.melds||[], indicators=state.indicators||[];
  const wind=state.seat??27;
  const chosen=hand.lastIndexOf(pick?.tile);
  $('table').innerHTML=`
    <div class="board-head"><h2>Opponent discards</h2><span class="turn">Turn ${state.own.length+1}</span>
      ${btn('edit',icon('pencil')+'Edit table','ghost')}</div>
    <div class="opponents">${state.opponents.map((o,i)=>`<section class="seat">
      <div class="player"><span class="wind">${'東南西北'[(wind-27+3-i)%4]}</span>${seats[i]}
      ${o.riichi?'<span class="riichi">Riichi</span>':''}</div>
      <div class="river">${tiles(o.river)||'<span class="empty">No discards</span>'}</div>
    </section>`).join('')}</div>
    <div class="divider"></div>
    <div class="hand-head"><h2>Your hand</h2>${btn('own',icon('eye')+'Your discards ('+state.own.length+')','link')}</div>
    ${melds.length||indicators.length?`<div class="open-row">${melds.map(g=>'<span>'+tiles(g)+'</span>').join('')}${indicators.length?'<span>Indicator '+tiles(indicators)+' → Dora '+tiles(indicators.map(M.dora))+'</span>':''}</div>`:''}
    <div class="hand ${melds.length?'short-hand':''}">${hand.map((t,i)=>`<button class="piece ${i===chosen?'selected':''}" data-action="hand-${i}" aria-label="Inspect ${M.name(t)}${i===hand.length-1?', drawn tile':''}" aria-pressed="${i===chosen}" ${pick?'':'disabled'}>
      ${tile(t)}${i===hand.length-1?'<span class="drawn">Draw</span>':''}</button>`).join('')}</div>
    ${pick?Defense.map(ordered,seats,state.opponents,false,'lab'):''}
    <div class="board-foot"><button class="link" data-action="undo" ${historyStack.length?'':'disabled'}>${icon('undo')}Undo</button>
      ${btn('save',icon('save')+'Save','link')}${btn('saved','Saved hands','link')}
      ${pick ? btn('next','Discard &amp; draw'+icon('arrow'),'gold') : btn('new','New hand'+icon('shuffle'),'gold')}</div>`;
  $('details').innerHTML=pick ? detail(pick) : finishedHand();
  $('ranking').innerHTML=pick?ranking(pick):'';
  $('ranking').hidden=!pick;
  if(focus) document.querySelector('[data-action="'+focus+'"]')?.focus({preventScroll:true});
}

function explain(r) {
  const bySpeed=M.rank(rows,'Efficiency',threats());
  const fast=bySpeed[0];
  const safe=M.rank(rows,'Defense',threats())[0];
  const best=ordered[0];
  const lines=[];
  if(strategy==='Value')lines.push(Decision.valueReason(r));
  if(strategy==='Balanced')lines.push(Decision.compare(best,r===best?ordered[1]:r));
  if (r.shanten>fast.shanten) {
    lines.push(`This leaves you at ${progress(r)}. Discarding ${M.code(fast.tile)} instead leaves you ${fast.shanten?'at '+progress(fast):'in tenpai'}.`);
  } else if (r.ukeire < fast.ukeire) {
    const diff=fast.ukeire-r.ukeire;
    lines.push(`Discarding ${M.code(fast.tile)} keeps the same shanten with ${diff} more improving ${diff===1?'tile':'tiles'}.`);
  } else {
    const other=bySpeed.find(x=>x!==r && x.shanten===r.shanten);
    const n=M.base(r.tile), isolated=!state.hand.map(M.base).some(x=>x!==n && n<27 && Math.floor(x/9)===Math.floor(n/9) && Math.abs(n-x)<=2) && state.hand.filter(x=>M.base(x)===n).length===1;
    const diff=r.ukeire-(other?.ukeire||0);
    const start=isolated ? M.code(n)+' is isolated. ' : '';
    const goal=r.shanten===0?'complete the hand':r.shanten===1?'reach tenpai':'reduce shanten';
    if (!r.ukeire) lines.push('No unseen tile can immediately '+goal+'.');
    else if (!other) lines.push(start+'Only this discard leaves you '+(r.shanten?'at '+progress(r):'in tenpai')+'.');
    else lines.push(start+r.ukeire+' unseen '+(r.ukeire===1?'tile can ':'tiles can ')+goal+', '+
      (diff ? diff+' more than' : 'the same as')+' if you discard '+M.code(other.tile)+'.');
  }
  const covered=seats.filter((s,i)=>state.opponents[i].riichi && !r.risks[i].value);
  const exposed=seats.filter((s,i)=>state.opponents[i].riichi && r.risks[i].value);
  if(covered.length===1) {
    const seat=covered[0], i=seats.indexOf(seat);
    const who=['on your left','across from you','on your right'][i];
    const why=state.opponents[i].river.some(x=>M.base(x)===M.base(r.tile))?'already discarded it':'passed it after declaring riichi';
    lines.push('The riichi player '+who+' '+why+', so they can’t ron it.');
  } else if(covered.length) lines.push('Safe against riichi from '+covered.join(' and ')+' (genbutsu).');
  if(exposed.length) {
    const alt = r.danger>safe.danger ? ' '+M.code(safe.tile)+' has lower overall risk.' : '';
    lines.push('Ron is still possible from '+exposed.join(' and ')+'.'+alt);
  } else if(!threats() && r===safe) lines.push('It also has the lowest estimated risk.');
  if(r!==best && r.danger>best.danger && !exposed.length) lines.push(M.code(best.tile)+' has lower overall risk.');
  if(r.furiten) lines.push('Furiten — one of your waits is in your discards, so you need a self-draw to win on this wait.');
  if(M.red(r.tile)&&rows.some(a=>a.tile===M.base(r.tile)))lines.push('The ordinary five gives the same shape while keeping the red bonus.');
  if(r.bonus) lines.push('This gives up '+r.bonus+' dora. Balanced mode favors keeping them.');
  if(!r.shanten) {
    const next=state.hand.slice();next.splice(next.indexOf(r.tile),1);
    const misses=r.draws.filter(d=>!Scoring.score({...analyzerPosition(),hand:next.concat(d.tile),tsumo:false})?.valid);
    if(misses.length) lines.push('No ron yaku on '+misses.map(d=>M.code(d.tile)).join(', ')+((state.melds||[]).length?'.':' without riichi or a situational yaku.'));
  }
  return lines.join(' ');
}
function detail(r) {
  const suggested=r===ordered[0];
  return `<div class="summary">
    <div class="eyebrow">${icon(suggested?'star':'eye')}${suggested?'Recommended discard':'Comparing discard'}
      ${suggested?'':btn('best','Back to #1','back')}</div>
    <div class="choice">${tile(r.tile)}
      <div><h2>${M.name(r.tile)}</h2><div class="score">${riskTag(r.danger)} ron risk</div></div>
    </div>
    <div class="numbers"><div><span>Shanten</span><b>${r.shanten||'Tenpai'}</b></div><div><span>Ukeire</span><b>${r.ukeire} <small>tiles</small></b></div><div><span>Ranks</span><b>${new Set(r.draws.map(d=>M.base(d.tile))).size}</b></div></div>
    <h3>Why this discard?</h3><p>${explain(r)}</p>
    <div class="film-tools">${btn('blocks','Explore hand shapes'+icon('arrow'),'text-btn')}${btn('outlook','Compare future draws','text-btn')}${btn('simulate','Simulation Lab','text-btn')}</div>
  </div>
  <div class="sub">
    <h3>${r.shanten?'Improving draws':'Completing draws'} <button class="help" data-action="guide" aria-label="About improving draws">${icon('info')}</button></h3>
    <div class="draws">${r.draws.map(d=>`<span>${tile(d.tile)}<small>×${d.left}</small></span>`).join('') || 'No unseen improving tiles.'}</div>
    ${!r.shanten&&r.draws.length?btn('waitscore','Compare wait values'+icon('arrow'),'text-btn'):''}
  </div>
  <div class="sub">${forecast(r)}</div><div class="sub safety"><h3>${icon('shield')} Ron risk by opponent</h3>
    ${r.risks.map((risk,i)=>`<div class="op-risk"><strong>${seats[i]}</strong><span>${risk.reason}</span>${riskTag(risk.value)}</div>`).join('')}
  </div>${threats()?tradeoff():''}`;
}
function ranking(pick) {
  const max=Math.max(...ordered.map(r=>r.ukeire),1);
  const list=expanded?ordered:ordered.slice(0,5);
  return `<div class="rank-head"><h2>Discard ranking</h2><span>${rows.length} options</span></div>
    <div class="rank-line headings"><span>#</span><span>Discard</span><span>Shanten</span><span>Ukeire</span><span>Ron risk</span></div>
    ${list.map((r,i)=>`<button class="rank-line option ${r===pick?'active':''}" aria-pressed="${r===pick}" data-action="pick-${r.tile}">
      <span>${i+1}</span><span class="rank-name">${tile(r.tile)}<span class="long">${M.name(r.tile)}</span><span class="short">${M.code(r.tile)}</span></span>
      <span>${r.shanten||'Tenpai'}</span><span class="bar">${r.ukeire}<i><em style="width:${100*r.ukeire/max}%"></em></i></span>${riskTag(r.danger)}${icon('chevron')}</button>`).join('')}
    ${ordered.length>5 ? btn('expand',(expanded?'Show fewer':'View all '+rows.length+' discards')+icon('down'),'expand '+(expanded?'open':'')):''}`;
}
function show(title,content) {
  cancelForecast();
  modal.className='';
  modal.innerHTML=`<div class="modal-head"><h2 id="modal-title">${title}</h2><button data-action="close" aria-label="Close">${icon('close')}</button></div>${content}`;
  if(!modal.open) modal.showModal();
}
function guide() {
  show('Practice guide',`<div class="guide">
    <p>Hover over a dotted underline, focus it with Tab or tap it to read a definition. Press Escape or tap elsewhere to close it. Quiz answers and table decision prompts get definitions after you answer.</p>
    <p>Training offers adjustable practice sessions and a daily mix. Review missed questions in Progress. Reference includes the scoring calculator, yaku and glossary. In Analyzer, use Edit table to enter concealed tiles, calls and dora indicators. Select any tile or ranked row to inspect the result. The separate tile on the right is your latest draw.</p>
    <h3>Keyboard controls</h3>${btn('keys','View shortcuts (?)','text-btn')}<p>Tab to a tile, then use the left and right arrow keys to move along the rack. Home and End jump to the first and last available tile. Press Enter to select it. During play, confirm the discard separately.</p>
    <h3>Advancing the table</h3><p>Discard &amp; draw lets you pick a draw or take a random one. Each opponent also gets a random discard from the remaining pool. These are practice sequences without simulated wins, calls or opponent hands. Undo steps back one turn.</p>
    <h3>Efficiency</h3><p>Shanten counts how many improvements you need to reach tenpai (one tile from completion). Ukeire counts unseen copies that lower shanten. Some may be in other hands or the dead wall. Standard hands, seven pairs and thirteen orphans are included.</p>
    <h3>Choosing a strategy</h3><p>Efficiency favors lower shanten and more immediate improvements. Defense favors safer discards. Value prioritizes retained dora, reachable yaku and potential payments. Balanced combines speed, the next shape, scoring routes, dora and danger. In the final hand it also considers your position.</p>
    <h3>Looking ahead</h3><p>For the fastest routes before tenpai, explore how each unseen draw can change your options over two draws. In tenpai, compare legal wins by tile and see whether to call riichi. Short walls, forced moves and slower alternatives can skip the search. Analyzer estimates the remaining wall from your discard count.</p>
    <h3>Reading risk</h3><p>Safe means genbutsu against that player. Their own discards are safe, as are tiles passed after their riichi during practice. Suji and walls (four visible copies) rule out specific two-sided waits. Other waits can still win. Risk labels are estimates, weighted toward riichi players. Low risk can still deal in.</p>
    <p>Edited rivers have no cross-player timing, so only each player’s own discards establish safety when you load an edit.</p>
    ${btn('example','Load example hand','primary')}</div>`);
}
const format = arr => arr.map(M.code).join('').replace(/([mpsz])(?=\d\1)/g,'');
function pool() {
  const left=M.remaining(analyzerPosition());
  return M.physical.flatMap(t=>Array(left[t]).fill(t));
}
function take(bag) {
  return bag.splice(Math.floor(Math.random()*bag.length),1)[0];
}
function next() {
  const left=M.remaining(analyzerPosition());
  if(state.own.length>=17 || state.opponents.some(o=>o.river.length>=24) || pool().length<4) {
    show('End of practice hand','<p>This position has reached the practice turn limit or run out of tiles.</p>'+btn('new','New hand','primary'));
    return;
  }
  const r=selectedDiscardRow();
  show('Choose your next draw',`<p>Discard <b>${M.name(r.tile)}</b>, then choose a tile below. Green marks improving draws. Each opponent will add one random discard.</p>
    <div class="picker">${M.physical.filter(t=>!M.red(t)||left[t]).map(t=>`<button data-action="draw-${t}" ${!left[t]?'disabled':''} class="${r.draws.some(d=>d.tile===t)?'good':''}">${tile(t)}<small>×${left[t]}</small></button>`).join('')}</div>
    ${btn('random',icon('shuffle')+'Random draw','primary')}`);
}
function advance(draw) {
  const t=selected??ordered[0].tile;
  const bag=pool();
  bag.splice(bag.indexOf(draw),1);
  const updated=structuredClone(state);
  updated.hand.splice(updated.hand.indexOf(t),1);
  updated.hand.push(draw);
  delete updated.red;
  updated.own.push(t);
  if(updated.remaining!=null)updated.remaining=Math.max(0,updated.remaining-4);
  if(updated.firstRiichi)updated.firstRiichi=false;
  const discards=[t];
  for (const o of updated.opponents) {
    const discarded=take(bag);
    discards.push(discarded);
    o.river.push(discarded);
  }
  for(const o of updated.opponents) if(o.riichi) o.passed.push(...discards);
  load(updated);
}
function load(position,remember=true) {
  if(remember) historyStack.push(state);
  cancelForecast();
  modal.close();
  state=position;
  rows=null;
  selected=null;
  expanded=false;
  if(view==='lab')render();
  else go('lab');
}
function newHand() {
  const bag=M.wall(analyzerSettings().aka);
  load({hand:Array.from({length:14},()=>take(bag)),own:[],opponents:seats.map(()=>river('')),extra:[]});
}
document.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(!action) return;
  event.preventDefault();
  const [id,arg]=action.split('-');
  switch(id) {
    case 'shape':return Shapes.handle(arg);
    case 'simulate':return SimulationLab.practice(analyzerPosition(),selected??ordered[0].tile);
    case 'outlook':return compareDraws(analyzerPosition(),ordered,selectedDiscardRow());
    case 'blocks':return Shapes.open(analyzerPosition(),ordered,selectedDiscardRow());
    case 'mode': strategy=arg;selected=null;break;
    case 'hand': selected=Number(arg)===state.hand.length-1?state.hand.at(-1):state.hand.slice(0,-1).sort(M.compare)[Number(arg)];break;
    case 'pick': selected=Number(arg);break;
    case 'best': selected=null;break;
    case 'expand': expanded=!expanded;break;
    case 'own': return show('Your discards','<div class="tray">'+(tiles(state.own)||'No discards yet.')+'</div>');
    case 'guide': return guide();
    case 'edit': return edit();
    case 'new': return newHand();
    case 'undo': return load(historyStack.pop(),false);
    case 'example': return load(example());
    case 'next': return next();
    case 'draw': return advance(Number(arg));
    case 'random': return advance(take(pool()));
    case 'close': cancelForecast();return modal.close();
    default: return;
  }
  render();
});

// Shared by the analyzer and the live coach. Keep the hypothetical second
// discard separate from the recommendation for the actual table.
function forecast(r){
  const p=r.plan;
  if(!p)return '';
  const f=p.future,w=p.wait;
  const placement=p.lastPlace?'Last place in the final hand. Folding has less placement value.':p.protect?'Final hand lead. More weight goes to safety.':p.chase?'Trailing in the final hand. Look for a placement gain.':'';
  const caution=p.dead?'No unseen improvement or ordinary winning tile remains on this line.':'';
  const goals=p.goals.map(g=>g.name+' ('+g.steps+' shanten)').join(' · ');
  const note=[placement,caution,goals?'Possible routes · '+goals:''].filter(Boolean).join(' ');
  if(w)return `<div class="forecast"><h3>${w.action||'Winning tiles'}</h3>
    <p>${w.reason} ${note}</p><p>${w.ron} ron copies · ${w.draw} tsumo copies</p>
    ${w.reach!==undefined?'<p>Silent '+number(w.silent)+' ('+w.silentRon+' ron copies) · Riichi '+number(w.reach)+' ('+w.reachRon+' ron copies)'+'</p>':''}
    ${w.gap!=null?'<p>Next place · '+number(w.gap)+' point gap. '+(w.placementGain?'Declaring adds placement opportunities.':'Check direct-hit payments below.')+'</p>':''}
    <details><summary>Payments by wait</summary>
    <p>Average points on legal wins, weighted by unseen copies. Ron and tsumo have equal weight. Excludes ura and situational bonuses.</p>
    ${w.waits.map(x=>'<p><b>'+M.code(x.tile)+' × '+x.left+'</b> · Ron '+(x.ron?number(x.ron):'—')+' · Tsumo '+(x.tsumo?number(x.tsumo):'—')+'</p>').join('')}</details></div>`;
  if(!f)return note?'<p>'+note+'</p>':'';
  const lines=f.paths.slice().sort((a,b)=>Number(b.hit)-Number(a.hit)||b.outs-a.outs);
  return `<div class="forecast"><h3>Two draws ahead</h3>
    <p>${f.advance}% improve at least once · ${f.twice}% ${r.shanten===1?'win by self-draw':r.shanten===2?'reach tenpai':'improve twice'}</p>
    ${p.blocks?.patterns?.length?'<p>Overlapping candidates · '+p.blocks.patterns.map(x=>x.name+' '+x.tiles.map(M.code).join(' ')).join(' · ')+'. Shared tiles count once in the draw search.</p>':''}
    ${f.third?'<details><summary>Third draw · '+f.third.copies+' winning-shape copies on average</summary><p>After two consecutive improvements, '+f.third.wide+'% of weighted paths leave at least six copies. The chance of completing the shape on three straight improving draws is '+f.third.percent+'%. This checks the widest structural wait, before yaku and furiten.</p></details>':''}
    ${p.reshape?'<p>Rebuilding from a narrow wait can create a wider next wait. You give up immediate winning chances.</p>':''}
    <p>${f.after} improving copies on average after the first improvement. ${note}</p>
    ${f.points?'<p>Average self-draw win · '+number(f.points)+' points'+(f.reach?' assuming riichi on reaching tenpai':'')+'.</p>':''}
    <details><summary>Explore follow-up discards</summary>
    <p>Assumes two random draws from unseen tiles, no calls or interruptions, and the widest next draw at the best shanten. Future discards ignore danger. These are practice estimates.</p>
    ${lines.map(x=>'<p><b>Draw '+M.code(x.draw)+' → cut '+M.code(x.cut)+'</b><br>'+ (x.hit?'Improves':'Reshapes')+' · '+x.outs+' copies · '+x.improvers.map(M.code).join(' ')+'</p>').join('')}</details></div>`;
}


let pendingForecast=null;
function cancelForecast(){
  if(!pendingForecast)return;
  clearTimeout(pendingForecast.timer);
  pendingForecast=null;
}
function dismissForecast(){
  if(!pendingForecast)return;
  cancelForecast();
  modal.close();
}
modal.addEventListener('cancel',cancelForecast);
modal.addEventListener('close',()=>{
  if(!modal.open)cancelForecast();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)dismissForecast();
});
function compareDraws(s,choices,pick){
  const model=Outlook.create(s,choices,256);
  if(!model.turns)return show('Draw forecast','<p>There are fewer than four tiles in the live wall. Without a call, you will not draw again.</p>');
  const heading='Next '+model.turns+(model.turns===1?' draw':' draws');
  show(heading,'<p role="status">Comparing discards using the same unseen draw sequences…</p><progress id="forecast-progress" max="'+choices.length+'" value="0"></progress>');
  modal.className='wide';
  const results=[];
  const run={timer:null};
  pendingForecast=run;
  function batch(){
    if(pendingForecast!==run)return;
    if(!modal.open||!$('forecast-progress'))return cancelForecast();
    const r=choices[results.length];
    results.push({...model.run(r),r});
    $('forecast-progress').value=results.length;
    if(results.length<choices.length){
      run.timer=setTimeout(batch,0);
      return;
    }
    pendingForecast=null;
    const percent=x=>(100*x).toFixed(1)+'%';
    const best=results.slice().sort((a,b)=>b.gross-a.gross||b.ready-a.ready)[0];
    const selected=results.find(x=>x.tile===pick.tile)||results[0];
    const summary=best.gross?'Highest projected self-draw return · '+M.code(best.tile)+' · '+number(best.gross)+' points per trial.':
      'No self-draw wins projected. Compare the chances of reaching tenpai.';
    const explanation=Math.round(best.gross-selected.gross)===0?'':'The selected cut projects '+number(best.gross-selected.gross)+' fewer gross points per trial.';
    show(heading,'<section class="draw-report"><h3>'+summary+'</h3><p>Selected · '+M.name(selected.tile)+'. '+explanation+'</p>'+
      '<div class="lookup lookup-scroll"><table><thead><tr><th>Discard</th><th>Shanten</th><th>Tenpai or win</th><th>Earlier / later</th><th>Tsumo</th><th>Avg. win</th><th>Gross / trial</th><th>Risk</th></tr></thead><tbody>'+
      results.map(x=>'<tr class="'+(x===selected?'lookup-hit':'')+'"><th>'+tile(x.tile)+' '+M.code(x.tile)+'</th><td>'+x.r.shanten+'</td><td>'+percent(x.ready)+'</td><td>'+(x===selected?'Selected':percent(Outlook.earlier(x,selected))+' / '+percent(Outlook.earlier(selected,x)))+'</td><td>'+percent(x.win)+'</td><td>'+(x.payout===null?'—':number(x.payout))+'</td><td>'+number(x.gross)+'</td><td>'+M.label(x.r.danger)+'</td></tr>').join('')+
      '</tbody></table></div><p>Earlier / later shows how often each cut reaches tenpai before or after your selected cut on identical draws. Ties include sequences where neither gets ready.</p><p>Gross per trial includes zero for misses. Average win counts successful self-draws only. Danger is shown separately. A riskier line may score more here.</p>'+
      '<details><summary>Forecast assumptions</summary><p>256 repeatable samples from unseen tiles without replacement. All cuts use the same draws. Keep draws that lower shanten, then favor wide shapes and retained dora. Keep the first ready shape and calculate its self-draw chance from the remaining copies. Use the coach’s current declaration choice, or assume riichi on later closed tenpai when eligible.</p><p>No calls, opponent wins, ron, hidden indicators or lost deposits. Existing deposits are included. Small differences can reflect sampling noise. A zero estimate does not prove a win is impossible.</p></details></section>');
    modal.className='wide';
  }
  run.timer=setTimeout(batch,0);
}
