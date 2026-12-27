// Describe settled payments only. No hand scoring or payment estimates here.
const Settlement=(()=>{
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const seats=[0,1,2,3];
  function summary(g,east){
    const r=g.result;
    if(!r?.before||!r.awards)return;
    const kind=r.aborted?'abort':r.nagashi?'nagashi':!r.awards.length?'draw':r.tsumo?'tsumo':'ron';
    const from=kind==='ron'?g.last.from:null;
    const awards=r.awards.map(({i,score,payer,charges})=>{
      const {base,total,amounts,limit}=score.payment;
      const rounded=seats.map(j=>{
        if(from!==null)return j===from?amounts[0]-300*g.honba:0;
        return j===i?0:amounts[j===east?2:0]-100*g.honba;
      });
      return {i,base,total,limit,rounded,charges:charges.slice(),payer:payer??null,
        pot:total-sum(amounts),han:score.han??5,fu:score.fu??0,units:score.yakuman||0};
    });
    return {kind,east,from,honba:g.honba,carry:1000*g.sticks,leftover:1000*(r.leftover||0),
      delta:g.scores.map((v,i)=>v-r.before[i]),awards};
  }

  const amount=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000;
  const points=v=>amount(v)&&v%100===0;
  const pot=v=>amount(v)&&v%1000===0;
  const four=(xs,test)=>Array.isArray(xs)&&xs.length===4&&xs.every(test);
  function valid(s){
    if(!s||!['ron','tsumo','nagashi','draw','abort'].includes(s.kind)||!seats.includes(s.east)||
       !amount(s.honba)||!pot(s.leftover)||!pot(s.carry)||!four(s.delta,v=>Number.isInteger(v)&&points(Math.abs(v)))||
       !Array.isArray(s.awards)||s.awards.length>4)return false;
    const ron=s.kind==='ron',draw=s.kind==='draw'||s.kind==='abort';
    if(ron?!seats.includes(s.from):s.from!==null)return false;
    if(draw)return !s.awards.length&&sum(s.delta)===s.leftover;
    if(!s.awards.length||s.carry||s.leftover||(!ron&&s.kind!=='nagashi'&&s.awards.length!==1))return false;
    const seen=new Set(),net=[0,0,0,0];
    for(const a of s.awards){
      if(!a||!seats.includes(a.i)||seen.has(a.i)||a.i===s.from||
         !(a.payer===null||seats.includes(a.payer)&&a.payer!==a.i)||
         !amount(a.base)||!a.base||!points(a.total)||!pot(a.pot)||(seen.size&&a.pot)||
         !amount(a.han)||!amount(a.fu)||!amount(a.units)||a.units>16||
         !['','Mangan','Haneman','Baiman','Sanbaiman','Yakuman',a.units+'× yakuman'].includes(a.limit)||
         !four(a.charges,points)||!four(a.rounded,points)||a.charges[a.i]||a.rounded[a.i]||
         sum(a.charges)+a.pot!==a.total||sum(a.rounded)+300*s.honba+a.pot!==a.total)return false;
      seen.add(a.i);
      net[a.i]+=a.total;
      seats.forEach(j=>net[j]-=a.charges[j]);
    }
    return net.every((v,i)=>s.delta[i]===v);
  }

  const fmt=n=>n.toLocaleString('en-US');
  const row=(label,value)=>'<div class="payment-line"><span>'+label+'</span><strong>'+value+'</strong></div>';
  function render(s,names){
    if(!s)return '';
    const ron=s.kind==='ron';
    const grants=s.awards.map(a=>{
      const dealer=a.i===s.east;
      const base=a.limit||a.fu+' fu × 2^('+a.han+' + 2)';
      const transfers=a.rounded.map((v,j)=>{
        if(!v)return '';
        const factor=ron?(dealer?6:4):(dealer||j===s.east?2:1);
        return row(names[j]+' · '+fmt(a.base)+' × '+factor,fmt(a.base*factor)+' → '+fmt(v));
      }).join('');
      const each=ron?300:100;
      return '<article><h3>'+names[a.i]+' · '+(s.kind==='nagashi'?'Nagashi mangan':ron?'Ron':'Tsumo')+'</h3>'+
        row('1. Base points · '+base,fmt(a.base))+
        '<h4>2. Round each payment up to 100</h4>'+transfers+
        row('3. Honba · '+s.honba+' × '+each+(ron?'':' per payer'),'+'+fmt(300*s.honba))+
        row('4. Riichi deposits · '+a.pot/1000+' × 1,000','+'+fmt(a.pot))+
        (a.payer===null?'':'<h4>5. Pao · '+names[a.payer]+'</h4><p>'+(ron&&a.payer!==s.from?
          'The responsible player and discarder split the liable portion. The discarder pays honba.':
          'The responsible player covers the liable portion and honba.')+' Other yakuman keep their usual payments.</p>')+
        '<h4>Final transfers</h4>'+a.charges.map((v,j)=>v?row(names[j]+' pays',fmt(v)):'').join('')+
        row(names[a.i]+' receives including deposits',fmt(a.total))+'</article>';
    }).join('');
    const draw=s.kind==='abort'?'Abortive draw. No tenpai transfers.':'Exhaustive draw. Ready players share 3,000 points when one to three players are ready.';
    return '<details class="payment-steps"><summary>How the points were calculated</summary>'+
      (grants||'<p>'+draw+'</p>'+row(s.leftover?'Deposits paid to the leader':'Deposits carried forward',fmt(s.leftover||s.carry)))+
      '<h4>Net change at settlement</h4>'+s.delta.map((v,i)=>row(names[i],(v>0?'+':'')+fmt(v))).join('')+'</details>';
  }
  return {summary,render,valid};
})();
if(typeof module!=='undefined')module.exports=Settlement;
