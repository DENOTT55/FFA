// Add new behaviour here; the engine only looks names up.
window.FFA={};
FFA.effects={
  damage:(g,c,v)=>g.damage(c.foe,c.slot,c.dmg(+v),c.hit),
  all:(g,c,v)=>['c1','c2','heal'].forEach(s=>g.foe(c.p).board[s]&&g.hurt(c.foe,s,c.dmg(+v))),
  status:(g,c,v)=>c.target()&&g.apply(c.target(),v),
  buff:(g,c,v)=>{const x=c.src||g.fighters(c.p)[0];x&&g.apply(x,v)},
  heal:(g,c)=>g.fighters(c.p).forEach(x=>g.cure(x)),
  draw:(g,c,v)=>{for(let i=0;i<+v;i++)g.draw(c.p)},
  king:(g,c,v)=>g.king(c.foe,+v*2),
  immune:(g,c)=>g.side[c.p].kingImmune=1
};
FFA.hooks={
  onTurnStart:{die:(g,p,slot,age,st)=>{if(age>=+st.graceTurns)g.kill(p,slot)}},
  onDamageCalc:{mul:(n,a)=>n*+a}
};
