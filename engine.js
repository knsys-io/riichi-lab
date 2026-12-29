// Tile types run from 1m to 9m, 1p to 9p, 1s to 9s, then ESWN and dragons.
const Mahjong = (() => {
  const types = Array.from({length: 34}, (_, i) => i);
  const orphans = [0,8,9,17,18,26,27,28,29,30,31,32,33];
  // Physical IDs 34–36 retain color. Shape calculations use the 34 base ranks.
  const reds=[34,35,36],physical=types.concat(reds);
  const red=t=>reds.includes(t);
  const base=t=>red(t)?4+9*(t-34):t;
  const compare=(a,b)=>base(a)-base(b)||a-b;
  const wall=aka=>types.flatMap(t=>[t,t,t,aka&&t<27&&t%9===4?34+Math.floor(t/9):t]);
  const code = t => red(t)?'0'+'mps'[t-34]: (t % 9 + 1) + 'mpsz'[Math.floor(t / 9)];
  const name = t => red(t)?'Red '+name(base(t)):t < 27 ? (t % 9 + 1) + ' ' + [t===0?'Character':'Characters',t===9?'Circle':'Circles','Bamboo'][Math.floor(t / 9)]
    : ['East wind','South wind','West wind','North wind','White dragon','Green dragon','Red dragon'][t - 27];

  function parse(input) {
    const s = input.toLowerCase().replace(/[\s,]+/g, '');
    if (!/^(?:[0-9]+[mps]|[1-7]+z)*$/.test(s)) throw Error('Use groups like 123m, 456p, 789s or 123z.');
    return (s.match(/\d+[mpsz]/g) || []).flatMap(group =>
      [...group.slice(0,-1)].map(n => n==='0'?34+'mps'.indexOf(group.at(-1)):9 * 'mpsz'.indexOf(group.at(-1)) + Number(n) - 1));
  }

  function counts(tiles) {
    const c = Array(34).fill(0);
    for (const t of tiles) {
      if (!physical.includes(t)) throw Error('Invalid tile.');
      if (++c[base(t)] > 4) throw Error('More than four copies of ' + code(t) + ' on the table.');
    }
    return c;
  }

  // Minimum missing tiles for each target (0..4 melds, with or without a pair).
  // Carry runs started on the previous two ranks. A target can use at most
  // four of any tile, even when multiple overlapping runs would fit.
  const cache = new Map();
  function suitCosts(suit, fixed) {
    const key = suit.join('') + (fixed ? ':'+fixed.join('') : '');
    if (cache.has(key)) return cache.get(key);
    const memo = new Map();
    function cost(i, melds, pair, prev, older) {
      if (i === suit.length) return melds || pair || prev ? 99 : 0;
      if (!melds && !pair && !prev && !older) return 0;
      const id = (((i * 5 + melds) * 2 + pair) * 5 + prev) * 5 + older;
      if (memo.has(id)) return memo.get(id);
      let best = 99;
      const runs = suit.length === 9 && i <= 6 ? melds : 0;
      for (let r = 0; r <= runs; r++) {
        for (let trip = 0; trip <= Math.min(1, melds - r); trip++) {
          for (let p = 0; p <= pair; p++) {
            const need = prev + older + r + 3 * trip + 2 * p;
            if (need + (fixed?.[i] || 0) > 4) continue;
            best = Math.min(best, Math.max(0, need - suit[i]) +
              cost(i+1, melds-r-trip, pair-p, r, prev));
          }
        }
      }
      memo.set(id, best);
      return best;
    }
    const result = Array.from({length:10}, (_, j) => cost(0, j >> 1, j % 2, 0, 0));
    if (cache.size > 50000) cache.clear();
    cache.set(key, result);
    return result;
  }

  function distance(c, melds=0, fixed, standardOnly=false) {
    let costs = suitCosts(c.slice(0,9),fixed?.slice(0,9));
    for (let s = 9; s < 34; s += 9) {
      const current = suitCosts(c.slice(s,s+9),fixed?.slice(s,s+9));
      const next = Array(10).fill(99);
      for (let a=0; a<10; a++) for (let b=0; a+b<10; b++) {
        if (a & b & 1) continue;
        next[a+b] = Math.min(next[a+b], costs[a] + current[b]);
      }
      costs = next;
    }
    if (melds||standardOnly) return costs[9-2*melds]-1;
    const pairs = 6 - c.filter(x => x >= 2).length + Math.max(0, 7 - c.filter(Boolean).length);
    const kokushi = 13 - orphans.filter(t => c[t]).length - Number(orphans.some(t => c[t] > 1));
    return Math.min(costs[9] - 1, pairs, kokushi);
  }

  function risk(t, opponent, visible) {
    const {river, passed = []} = opponent;
    t=base(t);
    const safe = x => river.some(v=>base(v)===x) || passed.some(v=>base(v)===x);
    if (safe(t)) return {value:0, reason: river.some(v=>base(v)===t) ? 'Already discarded' : 'Passed after riichi'};
    if (t >= 27) return {value:[0,52,32,15,4][visible[t]], reason:visible[t] + ' of 4 visible'};
    const rank = t % 9 + 1;
    const sides = [1,-1].filter(d => rank + d*3 >= 1 && rank + d*3 <= 9);
    const suji = sides.filter(d => safe(t+d*3));
    const walls = sides.filter(d => !suji.includes(d) && (visible[t+d] === 4 || visible[t+2*d] === 4));
    const thin=sides.filter(d=>!suji.includes(d)&&!walls.includes(d)&&(visible[t+d]===3||visible[t+2*d]===3));
    const blocked = suji.length + walls.length;
    const terminal = rank === 1 || rank === 9;
    const initial = [0,56,72,86,94,94,94,86,72,56][rank];
    const value = blocked === sides.length ? (terminal ? 16 : 39) : initial - 24*blocked - 9*thin.length;
    let reason = [suji.length && 'Suji', walls.length && 'Wall'].filter(Boolean).join(' + ');
    if (blocked && blocked < sides.length) reason = 'Partial ' + reason.toLowerCase();
    if(thin.length)reason+=(reason?' + ':'')+'One chance';
    return {value, reason:reason || (terminal ? 'Exposed terminal' : 'No safety clues')};
  }

  const label = value => value === 0 ? 'Safe' : value < 40 ? 'Low' : value < 70 ? 'Medium' : 'High';
  function validMeld(g) {
    g=g.map(base);
    return (g.length===3 || g.length===4) && (g.every(t=>t===g[0]) ||
      (g.length===3 && g[0]<27 && g[0]%9<7 && g[1]===g[0]+1 && g[2]===g[0]+2));
  }
  function dora(t) {
    t=base(t);
    if(t<27) return t%9===8 ? t-8 : t+1;
    return t===30 ? 27 : t===33 ? 31 : t+1;
  }
  function visibleTiles({hand, opponents, own, extra, melds=[], indicators=[],rivers}) {
    return [...hand, ...extra, ...melds.flat(), ...indicators, ...(rivers??[...own,...opponents.flatMap(o => o.river)])];
  }

  function visibility(state){
    const seen=visibleTiles(state);
    for(const x of reds)if(seen.indexOf(x)!==seen.lastIndexOf(x))throw Error('Only one red five per suit.');
    return counts(seen);
  }
  function remaining(state){
    const left=visibility(state).map(n=>4-n).concat(0,0,0),seen=visibleTiles(state);
    if(state.aka??seen.some(red))for(const x of reds){
      if(!seen.includes(x)&&left[base(x)]){left[base(x)]--;left[x]++;}
    }
    return left;
  }
  function analyze(state) {
    const visible = visibility(state);
    const c = counts(state.hand);
    const melds=state.melds || [];
    if(melds.length>4 || !melds.every(validMeld)) throw Error('Use up to four valid chi, pon or kan groups.');
    const size=14-3*melds.length;
    if (state.hand.length !== size) throw Error('Enter '+size+' concealed tiles, including the draw.');
    const fixed=melds.length ? counts(melds.flat()) : undefined;
    const steps=()=>distance(c,melds.length,fixed);
    if (steps() === -1&&!state.allowComplete) return [];
    const threats = state.opponents.some(o => o.riichi);
    // A low risk estimate alone cannot certify safety for a placement push.
    const active=state.final ? state.opponents.filter(o=>o.riichi||o.melds?.length>=2) : [];
    const copies=remaining(state);
    return physical.filter(x=>state.hand.includes(x)).map(id=>{
      const t=base(id);
      c[t]--;
      const shanten = steps();
      const draws = [];
      let ukeire = 0, furiten = false;
      for (const x of types) {
        if (c[x]+(fixed?.[x]||0) === 4) continue;
        c[x]++;
        if (steps() < shanten) {
          if (shanten === 0 && (x === t || state.own.some(v=>base(v)===x))) furiten = true;
          if (visible[x] < 4) {
            if(copies[x])draws.push({tile:x,left:copies[x]});
            if(x<27&&x%9===4){const aka=34+Math.floor(x/9);if(copies[aka])draws.push({tile:aka,left:1});}
            ukeire += 4-visible[x];
          }
        }
        c[x]--;
      }
      c[t]++;
      const risks = state.opponents.map(o => risk(t,o,visible));
      const weighted = risks.map((r,i) => r.value * (threats && !state.opponents[i].riichi ? 0.16 : 1));
      const danger = 0.7*Math.max(...weighted) + 0.3*weighted.reduce((a,b) => a+b,0)/weighted.length;
      const bonus=Number(red(id))+(state.indicators||[]).filter(x=>dora(x)===t).length;
      const row={tile:id, shanten, draws, ukeire, risks, danger, furiten, bonus};
      if(active.length)row.placementSafe=active.every(o=>o.river.some(x=>base(x)===t)||
        !!(o.riichi&&o.passed?.some(x=>base(x)===t)));
      return row;
    });
  }

  function rank(rows, strategy, threats) {
    const speed = (a,b) => a.shanten-b.shanten || b.ukeire-a.ukeire || Number(a.furiten)-Number(b.furiten) || a.danger-b.danger;
    const best = Math.min(...rows.map(r => r.shanten));
    const penalty = threats ? [12,30,65][Math.min(best,2)] : 3;
    // Diminishing returns avoid favoring a step backwards just because
    // more draws can restore the previous shanten.
    const benefit = n => n <= 24 ? n : 24 + 8*(n-24)/(n-16);
    const score = r => (r.shanten-best)*36 - benefit(r.ukeire) + penalty*r.danger/100 + (r.furiten ? 4 : 0) + 3*r.bonus;
    const ranked=rows.slice().sort((a,b) => {
      if (strategy === 'Defense') return a.danger-b.danger || speed(a,b);
      if (strategy === 'Efficiency') return speed(a,b);
      if (strategy === 'Value'&&a.plan&&b.plan)return b.plan.valueRating-a.plan.valueRating||speed(a,b);
      if (a.plan && b.plan) return b.plan.rating-a.plan.rating || speed(a,b) || a.tile-b.tile;
      return score(a)-score(b) || speed(a,b);
    });
    // Compare once against the danger minimum, keeping the original
    // danger order for equal shanten. Never chain multiple allowances.
    const first=ranked[0],p=first?.plan;
    if(strategy==='Defense'&&first?.placementSafe&&p?.remaining<=8&&(p.protect||p.lastPlace)){
      const ceiling=first.danger+(p.protect?5:15);
      let bestIndex=0;
      for(let i=1;i<ranked.length;i++){
        const r=ranked[i];
        if(r.danger>ceiling)break;
        if(r.placementSafe&&r.shanten<ranked[bestIndex].shanten&&r.ukeire>0&&
           r.plan&&!r.plan.dead&&!r.furiten&&r.bonus<=first.bonus)bestIndex=i;
      }
      if(bestIndex)ranked.unshift(ranked.splice(bestIndex,1)[0]);
    }
    return ranked;
  }
  // A local table for many neighboring hands with the same fixed melds.
  // Encode a suit in base five. Two such suit keys fit exactly in a JS number.
  function neighborhood(c, melds=[]) {
    const fixed=counts(melds.flat()), target=9-2*melds.length;
    const tables=[new Map(),new Map(),new Map(),new Map()], halves=[new Map(),new Map()];
    const keys=[0,0,0,0], weight=types.map(t=>5**(t%9));
    let pairs=0,unique=0,edges=0,double=0;
    const edge=types.map(t=>orphans.includes(t));
    function change(t,d){
      const before=c[t],after=c[t]+=d;
      keys[Math.floor(t/9)]+=d*weight[t];
      const dp=Number(after>=2)-Number(before>=2),du=Number(after>0)-Number(before>0);
      pairs+=dp;unique+=du;
      if(edge[t]){edges+=du;double+=dp;}
    }
    for(const t of types){const n=c[t];c[t]=0;change(t,n);}
    function suit(i){
      const key=keys[i],table=tables[i];
      let out=table.get(key);
      if(!out){
        const pos=9*i,block=fixed.slice(pos,pos+9);
        out=suitCosts(c.slice(pos,pos+9),block.some(Boolean)?block:undefined);
        table.set(key,out);
      }
      return out;
    }
    function half(i){
      const key=keys[i]*1953125+keys[i+1],table=halves[i/2];
      let out=table.get(key);
      if(!out){
        const a=suit(i),b=suit(i+1);
        out=Array(target+1).fill(99);
        for(let j=0;j<=target;j++)for(let k=0;k+j<=target;k++){
          if(!(j&k&1))out[j+k]=Math.min(out[j+k],a[j]+b[k]);
        }
        table.set(key,out);
      }
      return out;
    }
    function steps(){
      const a=half(0),b=half(2);
      let n=melds.length?99:Math.min(6-pairs+Math.max(0,7-unique),13-edges-Number(double>0));
      for(let j=0;j<=target;j++)n=Math.min(n,a[j]+b[target-j]-1);
      return n;
    }
    return {change,steps};
  }
  const modelCode=s=>({N:'4z',C:'7z',E:'1z',S:'2z',W:'3z',P:'5z',F:'6z'})[s]||s;
  return {modelCode,types,physical,reds,red,base,compare,wall,remaining, code, name, parse, counts, distance, visibility, analyze, rank, label, risk, dora, validMeld,neighborhood};
})();
if (typeof module !== 'undefined') module.exports = Mahjong;
