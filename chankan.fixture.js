// Build a complete 136-tile position with the fourth copy in the draw slot.
const Match=require('./match'),M=require('./engine');
module.exports=function robberyTable({winner=0,rank=0,seed=51,priorKans=0}={}){
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const g=Match.create(8,random,false);
  g.turn=3;
  g.kans=priorKans;
  g.rules={aborts:true};
  const bag=g.wall.concat(g.dead,...g.players.map(p=>p.hand));
  function take(tiles){
    for(const t of tiles){
      const index=bag.indexOf(t);
      if(index<0)throw Error('Fixture exceeds tile supply');
      bag.splice(index,1);
    }
    return tiles;
  }
  const terminals=M.parse('19m19p19s1234567z').filter(t=>t!==rank);
  g.players[winner].hand=take([...terminals,27]);
  g.players[3].hand=take([rank,rank,rank,...M.parse('234p678s34m22z'),rank]);
  const other=[0,1,2].filter(i=>i!==winner);
  for(let i=0;i<priorKans;i++){
    const p=g.players[other[i%2]];
    p.concealedKans.push(p.melds.length);
    p.melds.push(take(Array(4).fill([5,6,7][i])));
  }
  for(const i of other){
    const p=g.players[i];
    p.hand=bag.splice(0,13-3*p.melds.length);
  }
  g.dead=bag.splice(0,14);
  g.wall=bag;
  return g;
};
