// One dictionary for all screens, including dynamically generated analysis and drills.
const Terms = ((book)=>{
  const entries=new Map();
  define('Backfire','A draw that would have helped if you had made a different discard. Here we count unseen copies that lower shanten after one cut but not the other.');
  function define(name,meaning,...aliases){
    const entry={name,meaning};
    for(const key of [name,...aliases]) entries.set(key.toLowerCase(),entry);
  }
  for(const [name,closed,open,description] of Object.values(book)){
    const value=closed===13?'Yakuman':closed+' han';
    const access=!open?'closed only':open===closed?'open or closed':open+' han when open';
    define(name,description+' '+value+', '+access+'.');
  }
  define('Kokushi 13-sided wait','All thirteen distinct terminals and honors were held before winning. Any of them could complete the pair.');
  define('Suuankou Tanki','Four concealed triplets or quads with the winning tile completing the pair.');
  define('Junsei Chuuren Poutou','Pure Nine Gates. Before winning you held 1112345678999 in one suit and could win on any rank in that suit.');
  define('Double Daisuushii','Optional rule awarding two yakuman for four wind sets, open or closed.');
  define('Renhou','Blessing of Man. A non-dealer wins by ron before their first draw, before any call or kan. House rules can award a mangan minimum or one stackable yakuman.','Blessing of Man');
  define('Tobi','Bankruptcy cutoff. If enabled, the match ends when any player has fewer than 0 points after all hand payments. Exactly 0 is safe.','Bankruptcy');
  define('First-turn yakuman','Optional rule for Tenhou and Chiihou. Win on the initial deal as dealer or your first draw as a non-dealer. A chi, pon or kan interrupts the opening turns. Riichi alone does not.');
  define('Tenpai','Ready hand. One more tile can complete your hand. You still need a yaku to win.','tempai');
  define('Shanten','How many improvements you need to reach a ready hand. At 1 shanten you need one improvement. At 0 you’re ready.');
  define('Ukeire','The number of unseen tiles that improve your hand. For example, three unseen 2s and four unseen 5s give seven improving tiles.');
  define('Riichi','A declaration that your closed hand is ready. It costs a 1,000-point deposit, locks your hand and gives you a scoring pattern worth 1 han.');
  define('Riichi stick','A 1,000-point deposit for declaring riichi. The next winner collects the outstanding deposits.','riichi sticks');
  define('Ron','Winning on a tile another player discards. That player pays the hand’s value.');
  define('Tsumo','Winning on a tile you draw yourself. All three opponents pay.','self-draw');
  define('Furiten','You can’t win on a discard, but you can still win by drawing the tile yourself. One winning tile in your own discards blocks ron on every wait.');
  define('Temporary furiten','After passing a legal win on a discard, you normally can’t claim another discard until your next draw.');
  define('Riichi furiten','Passing a winning discard after declaring riichi blocks wins on discards for the rest of the hand.');
  define('One chance','Three copies of a needed tile are visible. One remains unaccounted for, so the sequence is still possible.','one-chance');
  define('Sakigiri','Discarding a potentially dangerous tile early, before another player becomes a bigger threat.');
  define('Betaori','Fully folding. Choose discards for safety even when this breaks your hand.');
  define('Genbutsu','A tile a particular opponent can’t win on by discard, such as one they discarded earlier. Other opponents may still be able to win on it.');
  define('Suji','A safety clue based on ranks three apart. For example, a discarded 4 makes 1 and 7 safer against two-sided waits. Other waits can still win.','partial suji');
  define('Kabe','A wall of four visible copies. No opponent can hold that rank in that suit to form a run, so some nearby tiles become safer.','wall','walls','partial wall');
  define('Dead wall','The 14 tiles set apart from normal draws. These include the bonus indicators and replacement tiles for kan.');
  define('Wait','A tile that would complete your hand, or the shape that needs it. For example, 4 and 5 can wait on 3 or 6.','waits');
  define('Ryankan','Two inside waits sharing a middle tile. With 357, drawing 4 makes 345 and drawing 6 makes 567. One tile is left over.','double gap','double kanchan','double closed','ryan kan');
  define('Nakabukure','A run with its middle tile doubled, like 3445. Several draws leave a complete run plus a two-sided shape.','bulging float','doubled middle');
  define('Aryanmen','A run with a repeated end, like 3345. You can read it as 345 plus 3 or as a pair of 3s plus 45.','aryanmen shape','doubled end','a ryanmen');
  define('Nobetan','Four consecutive tiles waiting to form a run and a pair. With 3456, either 3 or 6 can form the pair.','stretched single','extended tanki');
  define('Sanmenchan','A three-sided sequence wait. The five consecutive tiles 34567 can become two runs with 2, 5 or 8.','sanmen','three-sided wait','three-way wait');
  define('Sanmen nobetan','Seven consecutive tiles that can form two runs and a pair. With 1234567, a 1, 4 or 7 makes the pair.','three-way nobetan');
  define('Taatsu','Two tiles that need one more tile to form a sequence. Ryanmen, kanchan and penchan are the three basic types.','tatsu','protorun');
  define('Toitsu','Two identical tiles. A pair can become the head of the hand or grow into a triplet.','toitsuu');
  define('Shuntsu','Three consecutive ranks in one numbered suit, such as 345 of bamboo.','shuntsuu');
  define('Koutsu','Three tiles of the same rank and suit, or three identical honors.','kotsu');
  define('Ryanmen toitsu','An overlapping pair and two-sided shape, like 334. A 2 or 5 makes a run and another 3 makes a triplet.','ryanmen pair');
  define('Kanchan toitsu','An overlapping pair and inside shape, like 335. Draw 4 for a run or 3 for a triplet.','kanchan pair');
  define('Penchan toitsu','An overlapping pair and edge shape, like 112. A 3 completes the run and a 1 completes the triplet.','penchan pair');
  define('Ryanmen','A two-sided wait. Holding 4 and 5 in one suit lets you complete a run with 3 or 6.','two-sided wait','two-sided waits');
  define('Kanchan','An inside wait. You need the middle tile, like 5 between 4 and 6.','inside wait');
  define('Penchan','An edge wait. You need 3 to complete 1–2, or 7 to complete 8–9.','edge wait');
  define('Tanki','A single-tile wait to finish your pair. For example, you have one East and need a second East.','pair wait','single wait');
  define('Shanpon','A double pair wait. You have two pairs and need a third copy of either to make a triplet.','double pair wait','shabo');
  define('Chi','Take a discard from the player to your left to complete three consecutive numbers in the same suit. This opens your hand.','chii');
  define('Pon','Take a discard from any opponent to complete three identical tiles. This opens your hand.');
  define('Kan','A declared group of four identical tiles. You draw a replacement tile. A kan made entirely from your own tiles can keep your hand closed.','kans','quad','quads');
  define('Kuikae','A restriction on immediately discarding the tile type you just called or swapping one end of a run for the other.');
  define('Meld','A group of three consecutive tiles in one suit, three identical tiles, or a declared group of four identical tiles.','melds');
  define('Closed hand','A hand with no open calls. A concealed kan made from your own tiles keeps it closed.');
  define('Open hand','A hand containing a group made by calling chi, pon or open kan. Some scoring patterns then lose value or stop qualifying.');
  define('Terminal','A 1 or 9 in any numbered suit.','terminals');
  define('Honor','A wind or dragon tile. These tiles have no number and can’t form runs.','honors','honours');
  define('Seat wind','Your current seat, East, South, West or North. East is the dealer. A triplet or quad of your seat wind scores 1 han.');
  define('Round wind','The wind for the current round, usually East or South. A triplet or quad of that wind scores 1 han for any player.');
  define('Yaku','A scoring pattern or win condition. You need at least one to win. Bonus tiles alone don’t qualify.');
  define('Han','A unit of hand value earned from scoring patterns and bonus tiles. Each extra han doubles the base points until a scoring limit applies.');
  define('Fu','Minipoints for the shape of a hand and how you win. Combine them with han to calculate the score.');
  define('Dora','A bonus tile worth 1 extra han per copy. It adds value only if your hand already has a scoring pattern.');
  define('Dora indicator','The visible tile that points to the bonus tile. For example, a 4 of circles makes each 5 of circles worth one extra han.','dora indicators');
  define('Red five','A special 5 that adds 1 bonus han. It still counts as an ordinary 5 when forming groups. It can also earn indicator dora.','red fives','aka dora','akadora');
  define('Honba','A repeat counter that adds 300 points to a win. For a self-draw, each opponent pays an extra 100 per counter.');
  define('Ippatsu','A 1-han bonus for winning within the first uninterrupted turn after declaring riichi, including your next draw.');
  define('Tonpuusen','An East-only match. Each player deals once, plus any dealer repeats.');
  define('Hanchan','A match covering the East and South rounds, with dealer repeats.');
  define('Haitei','One extra han for winning on the last live-wall draw.');
  define('Houtei','One extra han for winning on the discard after the final live-wall draw.');
  define('Chankan','Robbing a kan. Declare ron on a tile being added to an exposed triplet for one extra han. Only Kokushi Musou can rob a concealed kan, for yakuman alone.');
  define('Rinshan kaihou','One extra han for winning on the replacement draw after a kan.');
  define('Ura','Hidden indicators below the visible ones. A riichi winner checks them for additional bonus tiles.');
  define('Kiriage mangan','An optional rule that rounds 4 han 30 fu or 3 han 60 fu up to mangan.');
  define('Mangan','A scoring limit reached at 5 han or enough minipoints. A non-dealer wins 8,000 points and the dealer wins 12,000 before counters.');
  define('Haneman','A 6–7 han hand worth 12,000 points for a non-dealer or 18,000 for the dealer.');
  define('Baiman','An 8–10 han hand worth 16,000 points for a non-dealer or 24,000 for the dealer.');
  define('Sanbaiman','An 11–12 han hand worth 24,000 points for a non-dealer or 36,000 for the dealer.');
  define('Yakuman','A top-tier scoring pattern worth 32,000 points for a non-dealer or 48,000 for the dealer. This trainer also counts 13 or more han as one yakuman.');
  define('Seven pairs',entries.get('chiitoitsu').meaning);
  define('Thirteen orphans',entries.get('kokushi musou').meaning);

  // Match full names before individual words, e.g. "Menzen tsumo" before "tsumo".
  const names=[...entries.keys()].sort((a,b)=>b.length-a.length);
  const pattern=new RegExp('\\b(?:'+names.join('|')+')\\b','gi');
  const lookup=word=>entries.get(word.toLowerCase());
  const matches=text=>text.matchAll(pattern);
  const dictionary=[...new Set(entries.values())].map(entry=>({
    ...entry,aliases:[...entries].filter(([,e])=>e===entry).map(([alias])=>alias)
  })).sort((a,b)=>a.name.localeCompare(b.name));
  return {lookup,matches,dictionary};
})(typeof module==='undefined'?Scoring.book:require('./score').book);

function installTerms(){
  const tip=document.createElement('div');
  tip.id='term-tip';
  tip.setAttribute('role','tooltip');
  tip.hidden=true;
  const title=document.createElement('strong'), meaning=document.createElement('div');
  tip.append(title,meaning);
  let active=null, timer, touch=false;
  const skip='svg,script,style,textarea,select,input,option,abbr,.tile,.term-copy,[data-no-hints],#term-tip,#brand,[aria-hidden="true"]';
  function annotate(node){
    if(node.nodeType===Node.ELEMENT_NODE){
      if(!node.matches(skip))for(const child of [...node.childNodes])annotate(child);
      return;
    }
    if(node.nodeType!==Node.TEXT_NODE)return;
    const text=node.data, parent=node.parentElement;
    if(!parent||!/[a-z]/i.test(text))return;
    let copy,offset=0;
    for(const match of Terms.matches(text)){
      if(!copy){
        // Keep all fragments of a label in one item in flex and grid layouts.
        copy=document.createElement('span');
        copy.className='term-copy';
      }
      const word=document.createElement('abbr');
      word.className='term';
      word.textContent=match[0];
      if(!parent.closest('button:not(:disabled),label,a'))word.tabIndex=0;
      copy.append(text.slice(offset,match.index),word);
      offset=match.index+match[0].length;
    }
    if(copy){copy.append(text.slice(offset));node.replaceWith(copy);}
  }
  function hide(){
    clearTimeout(timer);
    if(active)active.removeAttribute('aria-describedby');
    active=null;
    tip.hidden=true;
  }
  function showTerm(word){
    clearTimeout(timer);
    if(active===word)return;
    hide();
    const info=Terms.lookup(word.textContent);
    active=word;
    title.textContent=info.name;
    meaning.textContent=info.meaning;
    // A modal dialog sits in the browser's top layer, above body-level tooltips.
    const host=word.closest('dialog')||document.body;
    if(tip.parentElement!==host)host.append(tip);
    word.setAttribute('aria-describedby',tip.id);
    tip.hidden=false;
    const box=word.getBoundingClientRect(), gap=9;
    const bound=(x,max)=>Math.max(gap,Math.min(x,max-gap));
    const x=bound(box.left+(box.width-tip.offsetWidth)/2,document.documentElement.clientWidth-tip.offsetWidth);
    const y=box.top>=tip.offsetHeight+gap*2?box.top-tip.offsetHeight-gap:box.bottom+gap;
    tip.style.left=x+'px';
    tip.style.top=bound(y,innerHeight-tip.offsetHeight)+'px';
  }
  const termAt=target=>target?.closest?.('.term');
  const leave=()=>{clearTimeout(timer);timer=setTimeout(hide,160);};
  document.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    if(tip.contains(e.target)){clearTimeout(timer);return;}
    const word=termAt(e.target);
    if(word)showTerm(word);
  });
  document.addEventListener('pointerout',e=>{
    if(active&&e.pointerType!=='touch'&&(termAt(e.target)===active||tip.contains(e.target)))leave();
  });
  document.addEventListener('focusin',e=>{
    const word=termAt(e.target);
    if(word&&word.matches(':focus-visible'))showTerm(word);
  });
  document.addEventListener('focusout',e=>{if(active===e.target)leave();});
  document.addEventListener('pointerdown',e=>{
    touch=e.pointerType==='touch'||e.pointerType==='pen';
    if(!termAt(e.target)&&!tip.contains(e.target))hide();
  },true);
  document.addEventListener('click',e=>{
    const word=termAt(e.target);
    if(!word)return;
    const control=word.closest('button:not(:disabled),label,a');
    if(control&&(!touch||active===word)){hide();return;}
    // A first tap on an underlined word inside a drill card should not start the drill.
    e.preventDefault();
    e.stopPropagation();
    if(active===word)hide();else showTerm(word);
  },true);
  document.addEventListener('keydown',e=>{
    touch=false;
    if(e.key==='Escape'&&active){
      e.preventDefault();hide();
    }else if(termAt(e.target)&&(e.key==='Enter'||e.key===' ')){
      e.preventDefault();showTerm(e.target);
    }
  },true);
  document.addEventListener('scroll',e=>{if(!tip.contains(e.target))hide();},true);
  window.addEventListener('resize',hide);
  document.addEventListener('close',hide,true);
  annotate(document.body);
  const observer=new MutationObserver(records=>{
    if(active&&(!active.isConnected||!active.getClientRects().length))hide();
    for(const record of records){
      if(record.target.closest(skip))continue;
      for(const child of record.addedNodes)if(child.isConnected)annotate(child);
    }
  });
  observer.observe(document.body,{childList:true,subtree:true});
}
if(typeof module!=='undefined')module.exports=Terms;
else document.addEventListener('DOMContentLoaded',installTerms);
