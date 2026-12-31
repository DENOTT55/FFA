// Online play over PeerJS (WebRTC). The waiting player hosts and runs the engine;
// the other sends actions and mirrors the state it receives.
(()=>{
const PREFIX='ffa-denott55-v1-',SLOTS=['c1','c2','heal','def','trap'];
let app,peer,conn,queue=[],wake,reply,cancelled=false;
const send=m=>{try{conn?.open&&conn.send(m)}catch(e){console.error(e)}};
const next=()=>new Promise(r=>{queue.length?r(queue.shift()):wake=r});
const push=m=>{if(wake){const w=wake;wake=null;w(m)}else queue.push(m)};
const flip=m=>m.replace(/^You:|^Rival:|Your King|Rival King/,x=>({'You:':'Rival:','Rival:':'You:','Your King':'Rival King','Rival King':'Your King'})[x]);
function close(){cancelled=true;const p=peer;peer=conn=null;queue=[];wake=reply=null;p?.destroy()}
const open=id=>new Promise((res,rej)=>{const p=new Peer(id);peer=p;p.on('open',()=>res(p));p.on('error',e=>{rej(e)})});
async function find(){
  close();cancelled=false;
  for(let i=0;i<30&&!cancelled;i++){
    try{
      const p=await open(PREFIX+i);
      app.status('Waiting for another player...');
      return await new Promise(res=>{let taken=false;p.on('connection',c=>c.on('open',()=>{
        if(taken){c.send({t:'busy'});return}
        taken=true;c.send({t:'welcome'});res({c,host:true});
      }))});
    }catch(e){if(e.type!=='unavailable-id')throw e;peer.destroy()}
    const p=await open();
    const c=p.connect(PREFIX+i,{reliable:true});
    const ok=await new Promise(res=>{const t=setTimeout(()=>res(false),6000);c.once('data',m=>{clearTimeout(t);res(m.t==='welcome')})});
    if(ok)return{c,host:false};
    p.destroy();
  }
  throw Error(cancelled?'':'All match slots are busy. Try again.');
}
// Hidden cards (rival hand, decks, rival trap) are sent without their identity.
function state(){
  const g=app.g,hide=c=>({uid:c.uid,id:'?',hp:2,st:{}});
  return{p:g.p,half:g.half,attacked:g.attacked,over:g.over,turn:app.turn,match:app.match,side:g.side.map((s,p)=>({...s,discard:[],deck:s.deck.map(hide),hand:p?s.hand:s.hand.map(hide),
    board:Object.fromEntries(Object.entries(s.board).map(([k,c])=>[k,!p&&k==='trap'?hide(c):c]))}))};
}
const sync=(extra)=>app.g&&send({t:'state',s:state(),...extra});
function host(join){
  const data=app.data,ids=[...new Set(join.deck)].filter(id=>data.cards.some(c=>c.id===id)).slice(0,10);
  if(ids.length<6){send({t:'no'});return app.leave('The other player uses different card data.')}
  const skill=data.skills.some(k=>k.id===join.skill)?join.skill:data.skills[0].id;
  app.foe=join.name;send({t:'start',data,name:app.name});
  app.launch('host',[app.deck,ids],[app.skill,skill],g=>{
    const{spin,askTrap,log}=g.ui,engine=g.attack.bind(g);
    g.ui={...g.ui,
      log:m=>{log(m);send({t:'log',m:flip(m)})},
      spin:()=>{const r=Math.random()*360;send({t:'spin',r});return spin(r)},
      askTrap:async(p,t,d)=>{
        let yes;
        if(p){send({t:'ask',card:t,name:d.name});yes=await new Promise(res=>{reply=res;setTimeout(()=>res(false),8000)})}
        else yes=await askTrap(p,t,d);
        if(yes)send({t:'trap',card:t});return yes}};
    g.attack=async(p,k)=>{await engine(p,k);send({t:'attackDone',s:state()})};
    FFA.fx.hook(g,app.render);
    const attack=g.attack;
    g.attack=(p,k)=>{if(!g.canAttack(p,k))return;sync();send({t:'attack',p:1-p,k});return attack(p,k)};
    for(const n of['item','cast']){const f=g[n];g[n]=(...a)=>{send({t:'mark'});const dud=f(...a);sync({fx:true,dud,by:1-a[0]})}}
  });
}
// An action requested by the guest (player 1). Everything is validated here.
async function act({a,args}){
  const g=app.g;if(!g||g.over||g.p!==1||app.busy)return;
  const[x,y]=args,from=Number.isInteger(x)?x>=0&&x<g.side[1].hand.length:SLOTS.includes(x);
  if((a==='move'||a==='place')&&from&&(y==='hand'||SLOTS.includes(y)))g[a](1,x,y);
  else if(a==='item'&&Number.isInteger(x)&&from)g.item(1,x);
  else if(a==='cast')g.cast(1);
  else if(a==='manualDraw')g.manualDraw(1);
  else if(a==='end'){g.end();app.turn=45}
  else if(a==='attack'&&(x==='c1'||x==='c2')){app.busy=true;await g.attack(1,x);app.busy=false}
  app.render();
}
function guest(data){
  if(FFA.io.validate(data).length)return app.leave('Invalid card data from the other player.');
  const by=a=>Object.fromEntries(a.map(x=>[x.id,x])),cards=new Map(),g=Object.create(FFA.Game.prototype);
  Object.assign(g,{cat:by(data.categories),st:by(data.statuses),card:by(data.cards),skill:by(data.skills),over:null,ui:{log(){}}});
  const keep=c=>{let o=cards.get(c.uid);if(!o)cards.set(c.uid,o={});delete o.locked;return Object.assign(o,c)};
  g.apply_=s=>{
    g.side=[s.side[1],s.side[0]].map(x=>({...x,hand:x.hand.map(keep),board:Object.fromEntries(Object.entries(x.board).map(([k,c])=>[k,keep(c)]))}));
    g.p=1-s.p;g.half=s.half;g.attacked=s.attacked;app.turn=s.turn;app.match=s.match;
    if(s.over){const why=s.over.why.replace(/^(you|the rival) running/,(m,w)=>(w==='you'?'the rival':'you')+' running');g.over=Object.assign(g.over||{},{winner:1-s.over.winner,why})}
  };
  const ask=(a,args)=>send({t:'act',a,args});
  for(const n of['item','cast','manualDraw','attack'])g[n]=(p,...args)=>{ask(n,args);return true};
  g.end=()=>ask('end',[]);
  // Check moves locally too, so the screen knows whether to keep the selection.
  const fits=(from,to)=>{const s=g.side[0],c=typeof from==='number'?s.hand[from]:s.board[from];
    return!!c&&!g.stuck(c,to)&&(to==='hand'?typeof from==='string'&&s.hand.length<5:!s.board[to]&&g.canPlace(c,to))};
  g.move=(p,from,to)=>{const ok=fits(from,to);if(ok)ask('move',[from,to]);return ok};
  g.place=(p,from,to)=>{const ok=to==='hand'||!g.side[0].board[to]?fits(from,to):g.canSwap(0,from,to);if(ok)ask('place',[from,to]);return ok};
  return g;
}
async function run(isHost){
  let g,mark;const mine=conn;
  conn.on('data',m=>{
    if(mine!==conn)return;
    if(m.t==='trapReply'){reply?.(!!m.yes);reply=null}
    else if(m.t==='ask')app.prompt(m.name,m.card).then(yes=>send({t:'trapReply',yes}));
    else push(m);
  });
  conn.on('close',()=>{if(mine===conn)push({t:'bye'})});
  if(!isHost)send({t:'join',name:app.name,deck:app.deck,skill:app.skill});
  for(;;){
    const c=conn,m=await next();if(c!==conn)return;
    if(m.t==='bye'){if(!app.g?.over)app.leave('The other player left the match.');return}
    if(isHost){if(m.t==='join'&&!app.g)host(m);else if(m.t==='act')act(m);continue}
    if(m.t==='no')return app.leave('Your card data differs from the other player’s.');
    if(m.t==='start'){app.foe=m.name;g=guest(m.data);continue}
    if(!g)continue;
    if(m.t==='log')app.log(m.m);
    else if(m.t==='mark')mark=app.g&&FFA.fx.snap(g);
    else if(m.t==='state'){
      const first=!app.g;
      g.apply_(m.s);
      if(first)app.join(g);else app.render();
      if(m.fx&&mark){FFA.fx.report(g,mark);mark=null;if(m.dud)FFA.fx.fizzle(m.by)}
    }else if(m.t==='attack'){
      app.busy=true;
      await FFA.fx.battle(g,app.render,async()=>{
        g.attacked=true;const card=g.side[m.p].board[m.k];if(card)card.locked=true;
        for(;;){
          const n=await next();
          if(n.t==='spin')await app.spin(n.r);
          else if(n.t==='trap')await FFA.fx.trap(g,n.card);
          else if(n.t==='log')app.log(n.m);
          else if(n.t==='attackDone')return g.apply_(n.s);
          else if(n.t==='bye')return push(n);
        }
      },m.p,m.k);
      app.busy=false;app.render();
    }
  }
}
FFA.net={
  close,sync,
  async start(a){
    app=a;
    if(!window.Peer)return app.status('Online play needs the PeerJS script (check your internet connection).');
    app.status('Searching for a match...');FFA.presence.set('searching');
    try{const r=await find();if(cancelled)return;conn=r.c;app.status('Player found!');run(r.host)}
    catch(e){if(!cancelled){close();FFA.presence.set('online');app.status(e.message||'Could not connect. Try again.')}}
  }
};
})();
