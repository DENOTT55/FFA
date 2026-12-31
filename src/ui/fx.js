// Visual layer only: watches the game and animates it. Rules stay in src/engine.
(()=>{
const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
let seen=new Set(),last=null,run=0;
function el(cls,html,x,y,parent=document.body){
  const e=document.createElement('div');e.className=cls;e.innerHTML=html;
  if(x!==undefined){e.style.left=x+'px';e.style.top=y+'px'}
  parent.append(e);return e;
}
const mid=n=>{const r=n.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
const slot=(p,k)=>$(`#side${p} [data-k="${k}"]`)||$(`#side${p} .king`);
function pop(node,text,cls=''){
  const[x,y]=mid(node),e=el('fx pop '+cls,text,x,y);setTimeout(()=>e.remove(),1300);
  for(let i=0;i<14;i++){const d=el('fx bit '+cls,'',x,y),a=Math.random()*7,v=40+Math.random()*80;
    d.animate([{transform:'none',opacity:1},{transform:`translate(${Math.cos(a)*v}px,${Math.sin(a)*v}px) rotate(400deg)`,opacity:0}],{duration:700,easing:'cubic-bezier(.1,.7,.3,1)',fill:'forwards'});setTimeout(()=>d.remove(),720)}
}
const shake=()=>$('.board').animate([0,-14,12,-9,6,-3,0].map(x=>({transform:`translate(${x}px,${-x/2}px)`})),{duration:420,composite:'add'});
const snap=g=>g.side.map((s,p)=>({hp:s.hp,cards:['c1','c2','heal','def','trap'].filter(k=>s.board[k]).map(k=>{const c=s.board[k];return{k,c,hp:c.hp,st:Object.keys(c.st)}})}));
function report(g,before){
  let n=0;
  before.forEach((b,p)=>{
    const s=g.side[p];
    if(s.hp<b.hp){pop(slot(p,'king'),`-${(b.hp-s.hp)/2} KHP`,'bad');n++}
    b.cards.forEach(o=>{
      const gone=s.board[o.k]!==o.c,node=slot(p,o.k);
      if(gone&&o.k!=='trap'){pop(node,'KO!','bad');n++}
      else if(!gone&&o.c.hp!==o.hp){pop(node,(o.c.hp>o.hp?'+':'')+(o.c.hp-o.hp),o.c.hp>o.hp?'good':'bad');n++}
      else if(!gone)Object.keys(o.c.st).filter(k=>!o.st.includes(k)).forEach(k=>{pop(node,g.st[k].name,'st');n++});
    });
  });
  if(n)shake();
  return n;
}
function fighter(p,k){
  const node=slot(p,k),art=node?.querySelector('.art');if(!art)return;
  const[x,y]=mid(node);
  return el('fx fighter side'+p,`<span>${art.innerHTML}</span>`,x,y+node.offsetHeight*.3);
}
async function battle(g,render,attack,p,k){
  if(!g.canAttack(p,k))return;
  const id=run;render();document.body.classList.add('battle');await wait(550);
  if(id!==run)return;
  const me=fighter(p,k),foes=['c1','c2'].map(x=>fighter(1-p,x)),target=foes[k==='c1'?0:1]||foes[0]||foes[1];
  const before=snap(g);
  await attack(p,k);
  if(id!==run)return;
  const word=$('#result').textContent.toUpperCase();
  el('fx big',word).addEventListener('animationend',e=>e.target.remove());
  const hurt=g.side[1-p].hp<before[1-p].hp||before[1-p].cards.some(o=>g.side[1-p].board[o.k]!==o.c||o.c.hp<o.hp);
  if(me&&hurt){
    me.style.zIndex=24;
    const[x,y]=mid(me),[tx,ty]=target?mid(target):mid(slot(1-p,'king'));
    await me.animate([{translate:'0 0'},{translate:`${(x-tx)*.15}px ${(y-ty)*.15}px`,offset:.4},{translate:`${tx-x}px ${ty-y}px`,scale:1.4}],{duration:520,easing:'ease-in'}).finished;
    el('fx flash','').addEventListener('animationend',e=>e.target.remove());
    target?.classList.add('hit');
  }
  if(!report(g,before))pop(slot(1-p,'c1'),'NO EFFECT','st');
  render();await wait(800);
  if(id===run)clear();
}
function clear(){document.querySelectorAll('.fx.fighter,.fx.pop,.fx.big').forEach(e=>e.remove());document.body.classList.remove('battle')}
FFA.fx={
  set(node,html){
    if(node._h===html)return;
    node.innerHTML=node._h=html;
    node.querySelectorAll('[data-uid]').forEach(c=>{const key=node.id+c.dataset.uid;if(!seen.has(key)){seen.add(key);c.classList.add('new')}});
  },
  turn(p,left){
    document.body.style.setProperty('--time',left/45);
    if(p===last)return;
    last=p;document.body.dataset.turn=p?'foe':'me';
    el('fx banner',p?'Rival turn':'Your turn').addEventListener('animationend',e=>e.target.remove());
  },
  hook(g,render){
    seen=new Set();last=null;document.body.classList.add('playing');
    ['side0','side1','hand'].forEach(i=>$('#'+i)._h=null);
    const attack=g.attack.bind(g);g.attack=(p,k)=>battle(g,render,attack,p,k);
    for(const name of['item','cast']){const f=g[name].bind(g);g[name]=(...a)=>{const b=snap(g);f(...a);render();report(g,b)}}
  },
  clear(){run++;last=null;clear();document.body.classList.remove('playing');delete document.body.dataset.turn}
};
const peek=el('peek card','');peek.hidden=true;
document.addEventListener('mousemove',e=>{
  const c=e.target.closest?.('.card');
  peek.hidden=!c||!document.body.classList.contains('playing')||document.body.classList.contains('battle');
  if(!c)return;
  const r=c.getBoundingClientRect();
  c.style.setProperty('--rx',`${(.5-(e.clientY-r.top)/r.height)*18}deg`);
  c.style.setProperty('--ry',`${((e.clientX-r.left)/r.width-.5)*18}deg`);
  if(!peek.hidden){peek.innerHTML=c.innerHTML;peek.classList.toggle('left',e.clientX>innerWidth/2)}
});
})();
