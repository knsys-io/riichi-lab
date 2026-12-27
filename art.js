const paths = {
  moon:'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z',
  home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  back:'M20 12H4m6-6-6 6 6 6',
  target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 7-7m-2 2V4l3-2v3h3l-3 2z',
  hash:'M10 3 6 21m12-18-4 18M4 9h17M3 15h17',
  retry:'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  save:'M5 3h14v18l-7-5-7 5z',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  shuffle:'M3 6h2c7 0 7 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-4M14 9q2-3 5-3h2m-3-3 3 3-3 3',
  pencil:'m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z',
  undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  chevron:'m9 6 6 6-6 6',
  close:'M6 6l12 12M6 18 18 6',
  shield:'M12 2q4 3 9 4v5c0 6-6 10-9 11-3-1-9-5-9-11V6q5-1 9-4ZM8 12l3 3 5-6',
  star:'m12 2 2.9 6.4L22 9l-5.4 4.8L18 21l-6-3.7L6 21l1.4-7.2L2 9l7.1-.6Z',
  bars:'M4 20v-5h3v5zm7 0V9h3v11zm7 0V4h3v16z',
  bolt:'m14 2-11 12h8l-1 8L21 9h-9z',
  balance:'M12 3v17m-5 1h10M3 7l18-2M5 7l-4 8q4 4 8 0L5 7M19 6l-4 8q4 4 8 0L19 6',
  check:'m4 13 5 5L20 6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5',
  layers:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  down:'m6 9 6 6 6-6'
};
function icon(id) {
  return '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>';
}
const logo = `<svg width="39" height="43" viewBox="0 0 39 43" aria-hidden="true">
  <rect x="3" y="5" width="26" height="34" rx="5" fill="#81b3a2" transform="rotate(-13 16 22)"/>
  <rect x="10" y="3" width="27" height="37" rx="5" fill="#075d4e" stroke="white" stroke-width="2"/>
  <circle cx="27" cy="13" r="4" fill="#ffcc73"/>
  <path d="M14 26l6-11 10 15h-5l-5-8-2 4zm10-4 4-4 5 9v3h-2z" fill="#fff"/>
  <path d="M15 32h17" stroke="#fff" stroke-linecap="round" stroke-width="1.6"/>
</svg>`;

const face = (() => {
  const green='#087054', red='#c22d2a', navy='#162e53';
  const positions = [[],[[24,32]],[[24,18],[24,46]],[[12,13],[24,32],[36,51]],
    [[13,17],[35,17],[13,47],[35,47]],
    [[12,13],[36,13],[24,32],[12,51],[36,51]],
    [[13,12],[35,12],[13,32],[35,32],[13,52],[35,52]],
    [[10,10],[24,17],[38,24],[14,37],[34,37],[14,53],[34,53]],
    [10,25,39,54].flatMap(y=>[[15,y],[33,y]]),
    [13,32,51].flatMap(y=>[[10,y],[24,y],[38,y]])];
  function dot(x,y,r,c) {
    return `<g transform="translate(${x} ${y}) scale(${r/10})" fill="${c}">
      <circle r="10"/><path d="M-8 0A8 8 0 0 1 6-5" fill="none" stroke="white" stroke-width="1.3" opacity=".36"/><circle r="7.4" fill="none" stroke="#fffae7" stroke-width="1.15"/>
      <circle r="4.6" stroke="#fffae7" stroke-width="2.4" stroke-dasharray="1.1 2.51"/>
      <circle r="2" fill="#fff8ea"/></g>`;
  }
  function circles(n) {
    if(n===1) return dot(24,32,21,green)+dot(24,32,11,red);
    return positions[n].map(([x,y],i) => dot(x,y,[0,0,11.7,9,9.8,8.7,9,7.4,7.1,6.8][n],
      [[],[],[green,navy],[navy,red,green],[navy,green,green,navy],[green,navy,red,navy,green],
      [green,green,red,red,red,red],[green,green,green,red,red,red,red],Array(8).fill(navy),
      [green,green,green,red,red,red,navy,navy,navy]][n][i])).join('');
  }
  function stick(x,y,c,height,angle=0) {
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(1 ${height/20})" fill="${c}">
      <rect x="-3.9" y="-9.6" width="7.8" height="19.2" rx="2.7"/>
      <path stroke="${c}" stroke-width="3.2" stroke-linecap="round" d="M-3.5-7h7m-7 7h7m-7 7h7"/>
      <path stroke="#fff" opacity=".72" stroke-width="1.25" d="M-1-7v5m0 4v5"/></g>`;
  }
  function bamboo(n) {
    if(n===1) return `<path fill="${green}" d="M30 4q-9 1-8 13C7 21 6 35 4 44l10-6-7 21 17-15 14 12-5-15q11-11-3-23Q24 9 38 14L44 9l-8-1Z"/>
      <path fill="${red}" d="M20 31q8-16 16-5L24 41Z"/><path fill="none" stroke="#fff" stroke-width="1.6" d="M10 39l11-16m-7 13 8-11m-7 22 10-10 5 6"/>
      <path d="M11 52l12-12 8 7M18 28l6-7M25 16q3 4 9 3" fill="none" stroke="#eac56e" stroke-width="1.7"/><circle cx="30" cy="9" r="2.4" fill="white"/><circle cx="30.6" cy="9" r="1.15" fill="#152637"/>`;
    if(n===8) return [18,46].flatMap(y=>[9,19,29,39].map((x,i)=>stick(x,y,i%3?green:navy,24,(i%2?-1:1)*(y===18?12:-12)))).join('');
    const coords = n===3 ? [[24,18],[12,46],[36,46]] :
      n===7 ? [[24,12],...[32,52].flatMap(y=>[[10,y],[24,y],[38,y]])] :
      n===6 ? [18,46].flatMap(y=>[[10,y],[24,y],[38,y]]) : positions[n];
    return coords.map(([x,y],i)=>stick(x,y,(n===9 && x===24 || n===7 && !i || n===5 && i===2)?red:
      (n===6 && x===24 || n===3 && !i || n===9 && x===10 ?navy:green),[0,0,25,25,25,19,24,18,0,18][n])).join('');
  }
  const glyph=(text,y,size,color)=>`<text x="24" y="${y}" text-anchor="middle" font-family="Yu Mincho, SimSun, MS Mincho, Noto Serif CJK JP, serif" font-weight="bold" font-size="${size}" fill="${color}" stroke="${color}" stroke-width=".85">${text}</text>`;
  const faces=Mahjong.types.map(t=>{
    const n=t%9+1;
    const art=t<9 ? glyph('一二三四五六七八九'[t],28,30,'#151f2a')+glyph('萬',57,31,red)
      : t<18 ? circles(n) : t<27 ? bamboo(n)
      : t===31 ? '<rect x="7" y="7" width="34" height="50" rx="3" fill="none" stroke="#314877" stroke-width="4"/><path d="M11 18v-7h7m12 0h7v7m0 28v7h-7m-12 0h-7v-7" fill="none" stroke="#314877" stroke-width="1.5"/>'
      : glyph('東南西北白發中'[t-27],46,39,t===32?green:t===33?red:'#182232');
    return '<svg aria-hidden="true" viewBox="0 0 48 64">'+art+'</svg>';
  });
  for(const id of Mahjong.reds){
    faces[id]=faces[Mahjong.base(id)].replace(/#151f2a|#087054|#162e53|#c22d2a/g,'#d21e26')
      .replace('</svg>','<circle cx="43" cy="5" r="3.1" fill="#d21e26"/></svg>');
  }
  return faces;
})();
function tile(t, cls='') {
  const title=Mahjong.name(t)+' ('+Mahjong.code(t)+')';
  return `<span class="tile ${cls}" data-code="${Mahjong.code(t)}" title="${title}" role="img" aria-label="${title}">${face[t]}</span>`;
}
