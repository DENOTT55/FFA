FFA.ai=async function(g,pause){
  const p=1,s=g.side[p];
  while(g.canDraw(p))g.manualDraw(p);
  g.cast(p);
  const last=()=>!s.deck.length&&s.hand.length<2; // playing the last card would lose
  for(let i=s.hand.length-1;i>=0;i--)if(!last()&&g.def(s.hand[i]).category==='item'&&g.fighters(p).length)g.item(p,i);
  for(const from of['c1','c2']){const c=s.board[from];if(c&&(c.st.poison!==undefined||c.hp<2))g.move(p,from,'heal')||g.move(p,from,'hand')}
  const h=s.board.heal;if(h&&h.hp===2&&!Object.keys(h.st).length)['c1','c2','def','trap'].some(t=>g.move(p,'heal',t));
  for(const to of['c1','c2','def','trap']){const i=s.hand.findIndex(c=>g.canPlace(c,to));if(i>=0&&!last())g.move(p,i,to)}
  g.ui.render();await pause(700);
  const slot=['c1','c2'].find(x=>g.canAttack(p,x));
  if(slot&&!g.over)await g.attack(p,slot);
  g.ui.render();await pause(900);
};
