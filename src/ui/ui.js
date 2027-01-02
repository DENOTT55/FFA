(()=>{
const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
let foe='Bot',mode='bot',data=FFA.io.load(),g,sel=null,busy=false,turn=45,match=420,timer,rot=0,logs=[];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>`&#${c.charCodeAt()};`);
const icon=v=>/[./]/.test(v)?`<img src="${esc(v)}" alt="">`:esc(v);
function face(c,cat){
  const combat=+cat.combat;
  return`<s class="band" data-c="${esc(cat.id)}"></s><b class="nm">${esc(c.name)}</b><span class="ic" title="${esc(cat.name)}">${icon(cat.icon)}</span><span class="art">${icon(c.art)}</span>`+
  (combat?`<span class="as">${['A','S','f'].filter(k=>k!=='f'||c.f_effects).map(k=>`<i><b>${k} ${esc(c[k+'_name'])}</b>${esc(c[k+'_text'])}</i>`).join('')}</span>`
  :`<span class="fx"><b>${esc(c.A_name||(c.coverBoth==1?'Guards both':'Guards slot 1'))}</b>${esc(c.A_text||`Blocks ${c.block} damage, 2 uses.`)}</span>`);
}
const view=(c,extra='')=>face(g.def(c),g.catOf(c))+extra;
const tags=(c,more='')=>`<span class="tags">${'♥'.repeat(c.hp)}${Object.keys(c.st).map(x=>icon(g.st[x].icon)).join('')}${more}${c.locked?'🔒':''}</span>`;
function setup(){
  FFA.fx.clear();FFA.net.close();mode='bot';$('#ask').close();searching('');
  clearInterval(timer);g=null;
  $('#game').hidden=true;$('#setup').hidden=false;FFA.presence.set('online');
  FFA.builder.render(data);
}
const named=m=>m.replace(/^You:/,()=>FFA.presence.name()+':').replace(/^Rival:/,()=>foe+':').replace('Your King',()=>FFA.presence.name()+'’s King').replace('Rival King',()=>foe+'’s King').replace('you running',()=>FFA.presence.name()+' running').replace('the rival running',()=>foe+' running');
FFA.builder.init(face,ids=>{$('#count').textContent=`${ids.length}/10 cards in your deck (at least 6)`;$('#play').disabled=$('#online').disabled=ids.length<6});
const skills=()=>$('#skill').innerHTML=data.skills.map(k=>`<option value="${esc(k.id)}">${esc(k.name)}: ${esc(k.text)}</option>`).join('');
const ui={
  log(m){logs=[m,...logs].slice(0,5)},
  render,
  async spin(r=Math.random()*360){
    const key=[[9,'f'],[81,'S'],[99,'f'],[171,'A'],[189,'f'],[261,'S'],[279,'f'],[351,'A'],[360,'f']].find(x=>r<x[0])[1];
    rot+=1440+((360-r-rot%360)+360)%360;$('#wheel').style.transform=`rotate(${rot}deg)`;
    await wait(2100);$('#result').textContent=key==='f'?'f, miss':key;FFA.fx.letter(key);await wait(700);return key;
  },
  askTrap(p,t,attacker){
    return p===1?Promise.resolve(true):prompt_(attacker.name,t);
  }
};
function cooldown(s){
  const max=+g.skill[s.skill].cooldown,done=Math.max(0,Math.min(max,g.full()-s.used)),left=max-done;
  return`<span class="cd ${left?'':'ready'}" title="${esc(g.skill[s.skill].name)}"><i style="width:${max?done/max*100:100}%"></i><em>${left?left+(left>1?' turns':' turn'):'Ready'}</em></span>`;
}
// Trap question: answers itself with "no" after 6 seconds.
function prompt_(name,t){
  const d=$('#ask'),no=d.querySelector('[value=no]');let n=6;
  $('#askText').textContent=`${name} is attacking. Spring ${g.def(t).name}? ${g.def(t).A_text}`;
  const label=()=>no.textContent=`Keep it hidden (${n})`;label();
  d.returnValue='';d.showModal();
  const iv=setInterval(()=>{n--;label();if(n<=0)d.close()},1000);
  return new Promise(r=>d.onclose=()=>{clearInterval(iv);r(d.returnValue==='yes')});
}
function render(){
  if(!g)return;
  g.names=[FFA.presence.name(),foe];
  for(const p of[0,1]){
    const s=g.side[p];
    FFA.fx.set($('#side'+p),['king','heal','trap','def','c1','c2'].map(k=>{
      if(k==='king')return`<div class="slot king"><img src="assets/crown.png" alt="King"><b>${s.hp/2} KHP${s.kingImmune?' 🛡':''}</b><span class="kname">${esc(g.names[p])}</span>${cooldown(s)}</div>`;
      const c=s.board[k],label={heal:'+ heal',trap:'trap',def:'defense',c1:'combat 1',c2:'combat 2'}[k];
      let inner=`<img class="ghost" src="assets/${k==='heal'?'heal':k==='def'?'defense':k==='trap'?'trap':'brawler'}.png" alt="">${label}`;
      if(c)inner=p&&k==='trap'?'<span class="art">❓</span>Hidden trap':view(c,tags(c,/^c/.test(k)&&g.covered(p,k)?icon(g.st.defense_up?.icon||'🛡'):''));
      return`<button class="slot ${k} ${c?'card':''} ${!p&&sel===k?'sel':''}" data-p="${p}" data-k="${k}" ${c?`data-uid="${c.uid}"`:''}>${inner}</button>`}).join(''));
  }
  const s=g.side[0],mine=g.p===0&&!busy&&!g.over;
  FFA.fx.set($('#hand'),s.hand.map((c,i)=>`<button class="card ${sel===i?'sel':''}" data-i="${i}" data-uid="${c.uid}">${view(c,tags(c))}</button>`).join(''));
  $('#a1').disabled=!mine||!g.canAttack(0,'c1');$('#a2').disabled=!mine||!g.canAttack(0,'c2');
  $('#cast').disabled=!mine||!g.ready(0);$('#cast').textContent=g.skill[s.skill].name;
  $('#end').disabled=!mine;
  $('#back').disabled=!mine||typeof sel!=='string'||s.hand.length>=5||!!s.board[sel]?.locked;
  $('#use').disabled=!mine||typeof sel!=='number'||g.def(s.hand[sel]).category!=='item';
  const t=x=>`${x/60|0}:${String(x%60).padStart(2,'0')}`;
  const clock=(label,v,low)=>`<span class="clock ${low?'low':''}"><small>${label}</small>${v}</span>`;
  $('#info').innerHTML=clock(esc(g.names[g.p])+'’s turn',turn+'s',turn<=10)+clock('Match',t(match),match<=60)+`<span class="meta">Round ${g.full()}</span>`;
  const r=g.side[1];
  FFA.fx.set($('#foe'),`<div class="mini ${r.deck.length?'':'empty'}"><small>Deck</small>${r.deck.length}</div><div class="fan">${'<i></i>'.repeat(r.hand.length)}</div><small>Hand ${r.hand.length}</small>`);
  for(const[id,k]of[['#a1','c1'],['#a2','c2']]){const c=s.board[k];if(c){const d=g.def(c);FFA.fx.set($(id),`<span class="thumb" data-c="${esc(d.category)}">${icon(d.art)}<small>${'♥'.repeat(c.hp)}</small></span><span>Attack: ${esc(d.name)}</span>`)}}
  const dk=$('#deck');dk.disabled=!mine||!g.canDraw(0);dk.innerHTML=`<b>Draw</b><span>${s.deck.length}</span>`;
  if(mode==='host')FFA.net.sync();
  FFA.fx.statuses(g);
  FFA.fx.turn(g.p,turn,g.names[g.p]);
  $('#log').innerHTML=logs.map(m=>`<li>${esc(named(m))}</li>`).join('');
  if(g.over){clearInterval(timer);$('#ask').close();FFA.fx.ending(g,setup);$('#info').textContent=`${g.names[g.over.winner]} wins by ${named(g.over.why)}.`;
    if(g.over.why.startsWith('50')&&!g.over.shown){g.over.shown=1;const w=$('#wheel');w.classList.add('coin');w.style.transform=`rotate(${1800+(g.over.winner?270:90)}deg)`;$('#result').textContent='Left half: you. Right half: rival.'}}
}
async function endTurn(){
  if(busy||!g||g.over||g.p!==0)return;
  if(mode==='guest'){sel=null;g.end();return}
  if(mode==='host'){sel=null;g.end();turn=45;render();return}
  const game=g;sel=null;busy=true;g.end();turn=45;render();
  await wait(600);
  if(game===g&&!g.over)await FFA.ai(g,wait);
  if(game!==g)return;
  if(!g.over){g.end();turn=45}busy=false;render();
}
const myIds=()=>FFA.builder.ids();
function board(){FFA.presence.set('playing');$('#setup').hidden=true;$('#game').hidden=false;$('#wheel').classList.remove('coin');logs=[];sel=null;busy=false;searching('')}
function launch(kind,decks,skills_,wire){
  mode=kind;board();turn=45;match=420;
  g=new FFA.Game(data,decks,skills_,ui);wire(g);g.start();render();
  clearInterval(timer);timer=setInterval(()=>{
    if(--match<=0)g.check(true);
    else if(--turn<=0){turn=0;
      if(!busy&&g.p===0){$('#ask').close();endTurn()}
      else if(!busy&&mode==='host'){g.end();turn=45}}
    render()},1000);
}
function start(){
  FFA.net.close();
  const ids=myIds(),cpu=shuffle(data.cards.map(c=>c.id)).slice(0,ids.length);foe='Bot';
  launch('bot',[ids,cpu],[$('#skill').value,data.skills[Math.random()*data.skills.length|0].id],x=>FFA.fx.hook(x,render));
}
function searching(msg){$('#net').textContent=msg;$('#cancel').hidden=!msg}
// What the online module is allowed to touch.
const app={
  get g(){return g},get data(){return data},get deck(){return myIds()},get skill(){return $('#skill').value},
  get name(){return FFA.presence.name()},set foe(n){foe=FFA.presence.clean(n)||'Rival'},
  get busy(){return busy},set busy(v){busy=v},get turn(){return turn},set turn(v){turn=v},get match(){return match},set match(v){match=v},
  render,launch,status:searching,prompt:prompt_,spin:r=>ui.spin(r),log:m=>{ui.log(m)},
  join(x){mode='guest';board();g=x;FFA.fx.reset();render()},
  leave(msg){setup();$('#net').textContent=msg}
};
$('#online').onclick=()=>FFA.net.start(app);
$('#name').value=FFA.presence.saved();$('#name').placeholder=FFA.presence.name();
$('#name').oninput=e=>FFA.presence.setName(e.target.value);
FFA.presence.start();
$('#cancel').onclick=()=>{FFA.net.close();FFA.presence.set('online');searching('')};
$('#eye').onclick=e=>{e.stopPropagation();document.body.classList.toggle('scout')};
$('#game').onclick=async e=>{
  const b=e.target.closest('button');if(!b||!g||g.p!==0||busy||g.over)return;
  const{i,k,p}=b.dataset;
  if(i!==undefined)sel=+i;
  else if(k&&p==='0'){if(sel!==null&&g.move(0,sel,k))sel=null;else sel=g.side[0].board[k]?k:null}
  else if(b.id==='back'){g.move(0,sel,'hand');sel=null}
  else if(b.id==='use'){g.item(0,sel);sel=null}
  else if(b.id==='cast')g.cast(0);
  else if(b.id==='deck'){const n=g.side[0].hand.length;g.manualDraw(0);render();const c=g.side[0].hand[n];if(c)FFA.fx.drawn(c.uid);return}
  else if(b.id==='end')return endTurn();
  else if(b.id==='a1'||b.id==='a2'){const game=g;busy=true;sel=null;render();await g.attack(0,b.id==='a1'?'c1':'c2');if(game!==g)return;busy=false;if(turn<=0)return endTurn()}
  render();
};
let drag=null,dragged=false;
const myTurn=()=>g&&!g.over&&g.p===0&&!busy;
$('#game').addEventListener('pointerdown',e=>{
  dragged=false;
  const c=e.target.closest('#hand .card,#side0 .card');
  if(!c||!myTurn()||e.button>0)return;
  const from=c.dataset.i!==undefined?+c.dataset.i:c.dataset.k;
  drag={c,from,uid:+c.dataset.uid,x:e.clientX,y:e.clientY};
});
function stopDrag(){drag?.ghost?.remove();drag=null;document.body.classList.remove('dragging');document.querySelectorAll('.drop').forEach(n=>n.classList.remove('drop'))}
document.addEventListener('pointermove',e=>{
  if(!drag)return;
  if(!drag.ghost){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
    const h=drag.ghost=drag.c.cloneNode(true);h.classList.remove('new','sel');h.classList.add('ghostcard');document.body.append(h);document.body.classList.add('dragging');
    const card=typeof drag.from==='number'?g.side[0].hand[drag.from]:g.side[0].board[drag.from];
    if(g.def(card).category==='item')$('.board').classList.add('drop');
    else document.querySelectorAll('#side0 button[data-k]').forEach(n=>{const k=n.dataset.k;if(g.side[0].board[k]?g.canSwap(0,drag.from,k):g.canPlace(card,k))n.classList.add('drop')});
    if(typeof drag.from==='string'&&g.side[0].hand.length<5)$('#hand').classList.add('drop');
  }
  drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
});
document.addEventListener('pointerup',e=>{
  if(!drag)return;
  const{ghost,from,uid}=drag;stopDrag();
  if(!ghost)return;
  dragged=true;setTimeout(()=>dragged=false);
  const card=myTurn()&&(typeof from==='number'?g.side[0].hand[from]:g.side[0].board[from]);
  if(!card||card.uid!==uid)return;
  const at=document.elementFromPoint(e.clientX,e.clientY);if(!at)return;
  if(typeof from==='number'&&g.def(card).category==='item'){if(at.closest('.board'))g.item(0,from)}
  else if(at.closest('#hand')){const h=at.closest('#hand [data-i]');if(!(h&&typeof from==='string'&&g.place(0,+h.dataset.i,from)))g.move(0,from,'hand')}
  else{const s=at.closest('#side0 [data-k]');if(s)g.place(0,from,s.dataset.k)}
  sel=null;render();
});
document.addEventListener('pointercancel',stopDrag);
document.addEventListener('dragstart',e=>e.preventDefault());
document.addEventListener('click',e=>{if(dragged){dragged=false;e.stopPropagation()}},true);
$('#play').onclick=start;$('#again').onclick=setup;
const safe=f=>{try{f()}catch(e){alert('Excel tools need the SheetJS script (internet connection). '+e.message)}};
$('#xlsx').onclick=()=>safe(()=>FFA.io.template(data,'xlsx'));
$('#csv').onclick=()=>safe(()=>FFA.io.template(data,'csv'));
$('#file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{data=await FFA.io.import(f,data);FFA.builder.clear();skills();setup();$('#msg').textContent='Data loaded.'}catch(x){$('#msg').textContent=x.message}e.target.value=''};
$('#reset').onclick=()=>{try{localStorage.removeItem(FFA.io.KEY)}catch(e){}data=structuredClone(DEFAULT_DATA);FFA.builder.clear();skills();setup()};
skills();setup();
// Card folders load after the first paint; don't interrupt a match that already began.
FFA.cards.load().then(()=>{if(!g){data=FFA.io.load();skills();setup()}});
})();
