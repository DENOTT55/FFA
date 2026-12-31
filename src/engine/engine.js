FFA.Game=class{
  constructor(data,decks,skills,ui){
    this.ui=ui;this.over=null;this.p=0;this.half=0;this.uid=0;
    const by=a=>Object.fromEntries(a.map(x=>[x.id,x]));
    this.cat=by(data.categories);this.st=by(data.statuses);this.card=by(data.cards);this.skill=by(data.skills);
    this.side=[0,1].map(p=>({deck:shuffle(decks[p].map(id=>this.make(id))),hand:[],discard:[],board:{},hp:14,kingImmune:0,skill:skills[p],used:-99}));
    this.side.forEach((s,p)=>{for(let i=0;i<3;i++)this.draw(p)});
  }
  make(id){return{uid:++this.uid,id,hp:2,st:{}}}
  def(c){return this.card[c.id]}
  catOf(c){return this.cat[this.def(c).category]}
  foe(p){return this.side[1-p]}
  full(){return Math.floor(this.half/2)+1}
  log(m){this.ui.log(m)}
  fighters(p){return['c1','c2'].map(s=>this.side[p].board[s]).filter(Boolean)}
  draw(p){const s=this.side[p];if(s.hand.length<4&&s.deck.length)s.hand.push(s.deck.shift())}
  cure(c){c.hp=2;for(const k in c.st)if(+this.st[k].cleansable)delete c.st[k]}
  has(c,fx){return Object.keys(c.st).some(k=>this.st[k].onBoardEffect===fx)}
  apply(c,id){if(this.st[id]&&!this.has(c,'immune'))c.st[id]=0}
  start(){
    const p=this.p,s=this.side[p];
    if(s.kingImmune)s.kingImmune--;
    [...s.hand,s.board.heal].filter(Boolean).forEach(c=>this.cure(c));
    for(const[slot,c]of Object.entries(s.board))for(const k in c.st){
      const st=this.st[k],h=FFA.hooks.onTurnStart[st.onTurnStart];
      if(h)h(this,p,slot,c.st[k],st);
      if(s.board[slot]!==c)break;
      c.st[k]++;if(+st.duration&&c.st[k]>=+st.duration)delete c.st[k];
    }
    this.attacked=false;
  }
  end(){if(this.over)return;this.side.forEach(s=>Object.values(s.board).forEach(c=>delete c.locked));this.p=1-this.p;this.half++;this.start()}
  canPlace(c,slot){const k=this.catOf(c);return slot==='heal'?c&&k.id!=='item':String(k.slots).split('|').includes(slot)}
  // A card that attacked stays in the combat slots until the turn ends.
  stuck(c,to){return!!c.locked&&to!=='c1'&&to!=='c2'}
  move(p,from,to){
    const s=this.side[p],h=typeof from==='number',c=h?s.hand[from]:s.board[from];
    if(!c||this.over||this.stuck(c,to))return false;
    if(to==='hand'){if(h||s.hand.length>=5)return false}
    else if(s.board[to]||!this.canPlace(c,to))return false;
    this.shift(c,from,to);
    h?s.hand.splice(from,1):delete s.board[from];
    to==='hand'?s.hand.push(c):s.board[to]=c;this.check();return true;
  }
  // Only a direct move between combat slots shakes off clearOnMove statuses (no hand or heal shortcut).
  shift(c,from,to){const f=k=>k==='c1'||k==='c2';if(f(from)&&f(to))for(const k in c.st)if(+this.st[k].clearOnMove)delete c.st[k]}
  canSwap(p,from,to){const s=this.side[p],h=typeof from==='number',a=h?s.hand[from]:s.board[from],b=s.board[to];return!this.over&&!!a&&!!b&&a!==b&&!this.stuck(a,to)&&!this.stuck(b,h?'hand':from)&&this.canPlace(a,to)&&(h||this.canPlace(b,from))}
  place(p,from,to){
    if(to==='hand'||!this.side[p].board[to])return this.move(p,from,to);
    if(!this.canSwap(p,from,to))return false;
    const s=this.side[p],h=typeof from==='number',a=h?s.hand[from]:s.board[from],b=s.board[to];
    this.shift(a,from,to);this.shift(b,to,from);
    s.board[to]=a;h?s.hand[from]=b:s.board[from]=b;return true;
  }
  canDraw(p){const s=this.side[p];return!this.over&&p===this.p&&s.hand.length<4&&s.deck.length>0}
  manualDraw(p){if(this.canDraw(p))this.draw(p)}
  covered(p,slot){const d=this.side[p].board.def;return!!d&&(slot==='c1'||slot==='c2'&&+this.def(d).coverBoth)}
  kill(p,slot){
    const c=this.side[p].board[slot];if(!c)return;
    delete this.side[p].board[slot];delete c.locked;c.hp=2;c.st={};this.foe(p).deck.push(c);
    this.log(`${this.def(c).name} falls and joins the other deck.`);
  }
  hurt(p,slot,n){
    const c=this.side[p].board[slot];if(!c||n<1||this.has(c,'immune'))return 0;
    const t=Math.min(n,c.hp);c.hp-=t;if(c.hp<=0)this.kill(p,slot);return t;
  }
  king(p,hp){const s=this.side[p];if(s.kingImmune)return;s.hp=Math.max(0,s.hp-hp);this.log(`${p?'Rival':'Your'} King loses ${hp/2} KHP.`);this.check()}
  damage(p,slot,n,hit){
    const b=this.side[p].board,order=[slot,slot==='c1'?'c2':'c1'].filter(s=>b[s]);
    if(!order.length){if(n>2)this.king(p,n);else this.log('No target: the hit fades.');return}
    if(this.covered(p,order[0])){const d=b.def;n-=+this.def(d).block;if(--d.hp<=0)this.kill(p,'def')}
    if(n<1){this.log('Blocked. The attack misses.');return}
    hit.card=b[order[0]];let rest=n;
    for(const s of order){if(rest<1)break;if(this.has(b[s],'immune'))return;rest-=this.hurt(p,s,rest)}
    if(rest>0&&n>2&&!this.fighters(p).length)this.king(p,rest);
  }
  run(p,list,src,slot){
    const hit={},foe=1-p;
    const mul=n=>{for(const k in(src?src.st:{})){const[h,a]=String(this.st[k].onDamageCalc).split(':');if(h)n=FFA.hooks.onDamageCalc[h](n,a)}return Math.floor(n)};
    const c={p,foe,src,slot,hit,dmg:mul,target:()=>{const b=this.side[foe].board,x=hit.card||b[slot]||b.c1||b.c2;return x&&x.hp>0&&Object.values(b).includes(x)?x:null}};
    for(const e of String(list).split(';').filter(Boolean)){const[t,v]=e.split(':');FFA.effects[t](this,c,v)}
    this.check();
  }
  canAttack(p,slot){const c=this.side[p].board[slot];return!this.over&&p===this.p&&!this.attacked&&!!c&&!this.has(c,'noAttack')}
  async attack(p,slot){
    if(!this.canAttack(p,slot))return;
    this.attacked=true;
    const c=this.side[p].board[slot];c.locked=true;
    const d=this.def(c),key=await this.ui.spin(),list=d[key+'_effects'];
    const who=`${d.name}: ${key}`;
    if(!list)return this.log(`${who}, miss.`);
    const dm=String(list).match(/damage:(\d+)/);
    if(dm){let n=+dm[1];for(const k in c.st){const[h,a]=String(this.st[k].onDamageCalc).split(':');if(h)n=FFA.hooks.onDamageCalc[h](n,a)}
      if(n<1)return this.log(`${who}, too weak. Miss.`)}
    this.log(`${who}, ${d[key+'_name']}.`);
    const f=1-p,t=this.side[f].board.trap;
    if(t&&await this.ui.askTrap(f,t,d)){
      delete this.side[f].board.trap;this.side[f].discard.push(t);
      this.log(`${this.def(t).name} stops the attack!`);
      const b=this.side[p].board,fx={card:c};
      for(const e of String(this.def(t).A_effects).split(';')){const[type,v]=e.split(':');
        if(type==='damage')this.hurt(p,slot,+v);else FFA.effects[type](this,{p:f,foe:p,src:null,slot,hit:fx,dmg:n=>n,target:()=>b[slot]},v)}
      return this.check();
    }
    this.run(p,list,c,slot);
  }
  item(p,i){const s=this.side[p],c=s.hand[i];if(p!==this.p||this.def(c).category!=='item')return;s.hand.splice(i,1);s.discard.push(c);this.log(`${this.def(c).name} used.`);this.run(p,this.def(c).A_effects,null,'c1')}
  ready(p){const s=this.side[p];return p===this.p&&this.full()-s.used>=+this.skill[s.skill].cooldown}
  cast(p){if(!this.ready(p)||this.over)return;const s=this.side[p],k=this.skill[s.skill];s.used=this.full();this.log(`${p?'Rival':'You'}: ${k.name}.`);this.run(p,k.effects,null,'c1')}
  score(p){const s=this.side[p];return[s.hp,s.deck.length,Object.keys(s.board).length,s.hand.length]}
  check(timeUp){
    if(this.over)return;
    const dry=this.side.map(s=>!s.deck.length&&!s.hand.length),kings=this.side.every(s=>s.hp>0);
    if(kings&&dry[0]!==dry[1]){this.over={winner:dry[0]?1:0,why:dry[0]?'you running out of cards':'the rival running out of cards'};return}
    if(!timeUp&&kings&&!dry[0])return;
    const a=this.score(0),b=this.score(1),i=a.findIndex((v,i)=>v!==b[i]);
    this.over=i<0?{winner:Math.random()<.5?0:1,why:'50/50 roulette'}:{winner:a[i]>b[i]?0:1,why:['King health','cards in deck','cards on board','cards in hand'][i]};
  }
};
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}
