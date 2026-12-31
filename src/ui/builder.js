// Deck screen: 10 slots, one copy of each card, drag and drop (a tap also works).
(()=>{
const $=s=>document.querySelector(s);
let slots=Array(10).fill(null),data,face,changed,drag=null,dragged=false;
const esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt()};`);
function card(id,attr){
  const c=data.cards.find(x=>x.id===id);
  return`<button class="card ${attr.startsWith('data-id')&&slots.includes(id)?'used':''}" ${attr}>${face(c,data.categories.find(k=>k.id===c.category))}</button>`;
}
function draw(){
  slots=slots.map(id=>data.cards.some(c=>c.id===id)?id:null);
  $('#slots').innerHTML=slots.map((id,i)=>id?card(id,`data-slot="${i}"`):`<div class="empty" data-slot="${i}">${i+1}</div>`).join('');
  $('#pool').innerHTML=data.cards.map(c=>card(c.id,`data-id="${esc(c.id)}"`)).join('');
  changed(slots.filter(Boolean));
}
// src is a slot number or a card id from the list; to is a slot number or null (outside the deck).
function drop(src,to){
  if(typeof src==='number'){
    if(to===null)slots[src]=null;else[slots[src],slots[to]]=[slots[to],slots[src]];
  }else if(to!==null){
    const at=slots.indexOf(src);
    if(at>=0)[slots[at],slots[to]]=[slots[to],slots[at]];else slots[to]=src; // the replaced card returns to the list
  }
  draw();
}
const source=c=>c.dataset.slot!==undefined?+c.dataset.slot:c.dataset.id;
const stop=()=>{drag?.ghost?.remove();drag=null;document.querySelectorAll('#slots .over-slot').forEach(n=>n.classList.remove('over-slot'))};
document.addEventListener('pointerdown',e=>{
  dragged=false;const c=e.target.closest('#setup .card');
  if(c&&!(e.button>0))drag={c,x:e.clientX,y:e.clientY};
});
document.addEventListener('pointermove',e=>{
  if(!drag)return;
  if(!drag.ghost){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
    drag.ghost=drag.c.cloneNode(true);drag.ghost.classList.add('flying');document.body.append(drag.ghost);
  }
  drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
  document.querySelectorAll('#slots [data-slot]').forEach(n=>n.classList.toggle('over-slot',n===document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-slot]')));
});
document.addEventListener('pointerup',e=>{
  if(!drag)return;
  const{c,ghost}=drag;stop();if(!ghost)return;
  dragged=true;setTimeout(()=>dragged=false);
  const at=document.elementFromPoint(e.clientX,e.clientY)?.closest('#slots [data-slot]');
  drop(source(c),at?+at.dataset.slot:null);
});
document.addEventListener('pointercancel',stop);
document.addEventListener('click',e=>{
  const c=e.target.closest('#setup .card');if(!c||dragged)return;
  const src=source(c);
  if(typeof src==='number')drop(src,null);
  else if(!slots.includes(src)&&slots.includes(null))drop(src,slots.indexOf(null));
});
FFA.builder={
  init(f,onChange){face=f;changed=onChange},
  render(d){data=d;draw()},
  clear(){slots=Array(10).fill(null)},
  ids:()=>slots.filter(Boolean)
};
})();
