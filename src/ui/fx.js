// Visual layer only: watches the game and animates it. Rules stay in src/engine.
(()=>{
const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
let trapped=false,seen=new Set(),last=null,run=0,had=new Map(),ended=null;
const COLORS={poison:'#a349a4',atk_up:'#b5e61d',atk_down:'#ed1c24',dizzy:'#99d9ea',defense_up:'#c3c3c3',immune:'#ffd23f'};
function aura(node,st,id){
  const[x,y]=mid(node),c=COLORS[id]||'#fff';
  const e=el('fx aura',`<span>${/[./]/.test(st.icon)?`<img src="${st.icon.replace(/"/g,'')}" alt="">`:''}</span><b></b>`,x,y);
  e.querySelector('b').textContent=st.name;e.style.setProperty('--a',c);setTimeout(()=>e.remove(),1500);
  node.animate([{boxShadow:`0 0 0 0 ${c}`,filter:'brightness(1)'},{boxShadow:`0 0 40px 16px ${c}`,filter:'brightness(1.6)',offset:.3},{boxShadow:`0 0 0 0 ${c}`,filter:'brightness(1)'}],{duration:900,iterations:2});
}
async function trapFx(g,t){
  const d=g.def(t);
  const e=el('fx trapfx','<div class="jaws"></div><div class="trapcard"><span></span><b></b></div><h2>Trap!</h2>');
  if(/[./]/.test(d.art)){const i=document.createElement('img');i.src=d.art;i.style.cssText='width:110px;height:110px';e.querySelector('span').append(i)}else e.querySelector('span').textContent=d.art;e.querySelector('b').textContent=d.name;
  await wait(550);shake();await wait(950);e.remove();
}
function fizzle(p){
  const king=slot(p,'king'),[x,y]=mid(king);
  king.animate([0,-8,8,-6,6,0].map(v=>({rotate:v+'deg',filter:'grayscale(1)'})),{duration:700});
  for(let i=0;i<12;i++){const s=el('fx smoke','',x+Math.random()*60-30,y);s.style.animationDelay=i*50+'ms';setTimeout(()=>s.remove(),1800)}
  el('fx big fizzle','Fizzle...').addEventListener('animationend',e=>e.target.remove());
}
const state=g=>JSON.stringify(g.side.map(s=>[s.hp,s.kingImmune,s.hand.length,Object.entries(s.board).map(([k,c])=>[k,c.uid,c.hp,Object.keys(c.st)])]));
function ending(g,back){
  if(ended===g)return;ended=g;
  const win=g.over.winner===0;
  setTimeout(()=>{
    if(ended!==g)return;
    clear();
    const d=el('over '+(win?'win':'lose'),`<h2>${win?'Victory!':'Defeat'}</h2><p></p><p></p><button>Back to deck selection</button>`);
    const[why,score]=d.querySelectorAll('p');
    why.textContent=`${g.names[g.over.winner]} wins the match.`;
    score.textContent=`${g.names[0]}: ${g.side[0].hp/2} KHP · ${g.names[1]}: ${g.side[1].hp/2} KHP`;
    for(let i=0;i<60;i++){const c=el('confetti','',undefined,undefined,d);c.style.cssText=`left:${Math.random()*100}%;animation-delay:${Math.random()*3}s;background:${win?['#ffd23f','#6dff8d','#2f9bd8','#ff7f84'][i%4]:'#6a7385'}`}
    d.querySelector('button').onclick=back;
  },g.over.why.startsWith('50')?2600:1400);
}
function el(cls,html,x,y,parent=document.body){
  const e=document.createElement('div');e.className=cls;e.innerHTML=html;
  if(x!==undefined){e.style.left=x+'px';e.style.top=y+'px'}
  parent.append(e);return e;
}
const mid=n=>{const r=n.getBoundingClientRect();if(!r.width)return[innerWidth/2,innerHeight*.18];return[r.left+r.width/2,r.top+r.height/2]};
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
      else if(!gone&&Object.keys(o.c.st).some(k=>!o.st.includes(k)))n++;
    });
  });
  if(n)shake();
  return n;
}
// A character standing on its card. Falls back to the card art if its atlas can't be loaded.
async function fighter(g,p,k){
  const node=slot(p,k),card=g.side[p].board[k],art=node?.querySelector('.art');if(!art||!card)return;
  const[x,y]=mid(node),size=parseFloat(getComputedStyle(document.body).getPropertyValue('--cw'))||0;
  const height=(size?node.offsetHeight:150)*(p?.7:.9);
  let actor=null;
  try{actor=await FFA.atlas.actor(card.id,height)}catch(e){console.warn(e)}
  const e=el('fx fighter side'+p,actor?'':`<span>${art.innerHTML}</span>`,x,y+node.offsetHeight*.3);
  if(actor){e.append(actor.canvas);actor.play('jumpOffCard')}
  e.actor=actor;e.card=card;e.k=k;e.hp=card.hp;
  return e;
}
const act=(f,name,opts)=>f?.actor?f.actor.play(name,opts):Promise.resolve();
// Damage and death animations for whoever was affected.
function react(g,p,f){
  if(!f)return Promise.resolve();
  if(g.side[p].board[f.k]!==f.card)return act(f,'death',{hold:true});
  if(f.card.hp<f.hp)return act(f,'damageTaked');
  return Promise.resolve();
}
async function battle(g,render,attack,p,k){
  if(!g.canAttack(p,k))return;
  const id=run;render();document.body.classList.add('battle');await wait(550);
  if(id!==run)return;
  const[me,...foes]=await Promise.all([fighter(g,p,k),fighter(g,1-p,'c1'),fighter(g,1-p,'c2')]);
  if(id!==run)return clear();
  const target=foes[k==='c1'?0:1]||foes[0]||foes[1];
  const before=snap(g);
  trapped=false;
  await attack(p,k);
  if(id!==run)return;
  const key=$('#result').textContent.charAt(0),card=me&&me.card;
  const move=key==='A'?'atackA':key==='S'?'atackS':card&&g.def(card).f_effects?'atackF':'fail';
  const acting=trapped?act(me,'countered'):act(me,move);
  if(trapped){
    // Caught: the attacker never leaves its spot.
    if(me){
      pop(slot(p,k),'TRAPPED!','bad');me.classList.add('caught');
      await me.animate([0,-14,14,-10,10,-5,0].map((v,n)=>({translate:v+'px 0',rotate:v+'deg',scale:n%2?.92:1})),{duration:900}).finished;
    }
    report(g,before);
  }else{
    const foe=g.side[1-p],hurt=foe.hp<before[1-p].hp||before[1-p].cards.some(o=>o.k!=='trap'&&(foe.board[o.k]!==o.c||o.c.hp<o.hp));
    if(me&&hurt){
      me.style.zIndex=24;
      const[x,y]=mid(me),[tx,ty]=target?mid(target):mid(slot(1-p,'king'));
      await me.animate([{translate:'0 0'},{translate:`${(x-tx)*.15}px ${(y-ty)*.15}px`,offset:.4},{translate:`${tx-x}px ${ty-y}px`,scale:1.4}],{duration:520,easing:'ease-in'}).finished;
      el('fx flash','').addEventListener('animationend',e=>e.target.remove());
      target?.classList.add('hit');
    }
    if(!report(g,before))pop(slot(1-p,'c1'),'NO EFFECT','st');
  }
  await acting;
  const after=[...foes.map(f=>react(g,1-p,f)),react(g,p,me)];
  render();await Promise.all([wait(800),...after]);
  if(id===run)clear();
}
function clear(){document.querySelectorAll('.fx.fighter,.fx.pop,.fx.big').forEach(e=>e.remove());document.body.classList.remove('battle')}
FFA.fx={
  letter(key){
    document.querySelectorAll('.letter').forEach(e=>e.remove());
    el('fx letter k'+key,key.toUpperCase()+(key==='f'?'<small>Miss</small>':'')).addEventListener('animationend',e=>e.target.remove());
  },
  drawn(uid){
    const card=$(`#hand [data-uid="${uid}"]`),deck=$('#deck');if(!card)return;
    card.classList.remove('new');
    const[x,y]=mid(card),[dx,dy]=mid(deck);
    deck.animate([{scale:1},{scale:.88,rotate:'-5deg'},{scale:1.1},{scale:1}],{duration:350});
    card.animate([{translate:`${dx-x}px ${dy-y}px`,scale:.7,transform:'perspective(600px) rotateY(180deg)'},{translate:`${(dx-x)/2}px ${(dy-y)/2-110}px`,scale:1.3,transform:'perspective(600px) rotateY(60deg)',offset:.55},{translate:'0 0',scale:1,transform:'none'}],{duration:600,easing:'ease-out'});
  },
  ending,
  statuses(g){
    g.side.forEach((s,p)=>{
      const list=Object.entries(s.board).map(([k,c])=>[c.uid,Object.keys(c.st),slot(p,k)]);
      if(!p)s.hand.forEach(c=>list.push([c.uid,Object.keys(c.st),$(`#hand [data-uid="${c.uid}"]`)]));
      list.push(['king'+p,s.kingImmune?['immune']:[],slot(p,'king')]);
      for(const[id,now,node]of list){
        const old=had.get(id)||[];
        if(node)now.filter(k=>!old.includes(k)).forEach(k=>aura(node,g.st[k]||{name:'Immune',icon:''},k));
        had.set(id,now);
      }
    });
  },
  set(node,html){
    if(node._h===html)return;
    node.innerHTML=node._h=html;
    node.querySelectorAll('[data-uid]').forEach(c=>{const key=node.id+c.dataset.uid;if(!seen.has(key)){seen.add(key);c.classList.add('new')}});
  },
  turn(p,left,name){
    document.body.style.setProperty('--time',left/45);
    if(p===last)return;
    last=p;document.body.classList.remove('scout');document.body.dataset.turn=p?'foe':'me';
    const banner=el('fx banner','');banner.textContent=name+'’s turn';
    banner.addEventListener('animationend',e=>e.target.remove());
  },
  battle,snap,report,fizzle,
  async trap(g,card){trapped=true;await trapFx(g,card)},
  reset(){seen=new Set();had=new Map();last=null;document.body.classList.add('playing');['side0','side1','hand','foe','a1','a2'].forEach(i=>$('#'+i)._h=null)},
  hook(g,render){
    FFA.fx.reset();
    const ask=g.ui.askTrap;
    g.ui={...g.ui,askTrap:async(p,t,d)=>{const yes=await ask(p,t,d);if(yes){trapped=true;await trapFx(g,t)}return yes}};
    const attack=g.attack.bind(g);g.attack=(p,k)=>battle(g,render,attack,p,k);
    for(const name of['item','cast']){const f=g[name].bind(g);g[name]=(...a)=>{
      const p=a[0],ok=name!=='cast'||(g.ready(p)&&!g.over),b=snap(g),before=state(g);
      f(...a);const dud=name==='cast'&&ok&&state(g)===before;render();report(g,b);if(dud)fizzle(p);return dud}}
  },
  clear(){run++;last=null;ended=null;document.querySelectorAll('.over,.trapfx,.aura').forEach(e=>e.remove());clear();document.body.classList.remove('playing');delete document.body.dataset.turn}
};
const peek=el('peek card','');
let shown=null,wait_=0;
function hide(){clearTimeout(wait_);shown=null;peek.classList.remove('show')}
function show(html,delay){
  clearTimeout(wait_);shown=html;
  wait_=setTimeout(()=>{
    peek.innerHTML=shown;
    // Mouse: just left of the board. Touch: centred (see fx.css).
    peek.style.left=Math.max(8,$('.board').getBoundingClientRect().left-270)+'px';
    peek.classList.add('show');
  },delay);
}
const can=()=>{const b=document.body.classList;return b.contains('playing')&&!b.contains('battle')&&!b.contains('dragging')};
document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;
  const c=e.target.closest?.('.card');
  if(c){
    const r=c.getBoundingClientRect();
    c.style.setProperty('--rx',`${(.5-(e.clientY-r.top)/r.height)*18}deg`);
    c.style.setProperty('--ry',`${((e.clientX-r.left)/r.width-.5)*18}deg`);
  }
  if(!c||!can())return hide();
  if(c.innerHTML!==shown)show(c.innerHTML,180);
});
// Touch: hold a card to read it.
let press=null;
document.addEventListener('pointerdown',e=>{
  hide();
  const c=e.target.closest?.('.card');
  if(e.pointerType==='mouse'||!c||!can())return;
  press=[e.clientX,e.clientY];show(c.innerHTML,450);
});
document.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])>10){press=null;hide()}});
for(const n of['pointerup','pointercancel'])document.addEventListener(n,()=>{if(press){press=null;hide()}});
document.addEventListener('contextmenu',e=>{if(e.target.closest('#game,#pool'))e.preventDefault()});
})();
