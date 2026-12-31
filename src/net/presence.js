// "Who is online" list. With no server of our own, one visitor's browser acts as the
// directory; if that visitor leaves, another one takes over.
(()=>{
const HUB='ffa-denott55-who-v1',LABEL={online:'Online',searching:'Looking for a match',playing:'In a match'};
const clean=n=>String(n||'').replace(/[<>&"]/g,'').trim().slice(0,16);
const guestName='Player'+(100+Math.random()*900|0);
let peer,hubConn,status='online',others=new Map(),beat,heard=0,gen=0,name='';
try{name=clean(localStorage.getItem('ffa-name'))}catch(e){}
const me=()=>({name:name||guestName,status});
function draw(list){
  const ul=document.querySelector('#who');ul.textContent='';
  for(const u of list){
    const li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');
    li.className=LABEL[u.status]?u.status:'online';b.textContent=clean(u.name)||'Player';s.textContent=LABEL[li.className];
    li.append(b,s);ul.append(li);
  }
}
function publish(){
  if(hubConn){if(hubConn.open)hubConn.send(me());return}
  if(!peer||peer.id!==HUB)return;
  const now=Date.now();for(const[c,u]of others)if(now-u.seen>12000)others.delete(c);
  const list=[me(),...[...others.values()]];
  for(const c of others.keys())if(c.open)c.send(list);
  draw(list);
}
function connect(){
  const id=++gen,retry=()=>{if(id===gen){gen++;setTimeout(connect,500+Math.random()*2000)}};
  peer?.destroy();others=new Map();hubConn=null;heard=Date.now();
  peer=new Peer(HUB);
  peer.on('open',()=>{
    if(id!==gen)return;
    peer.on('connection',c=>{c.on('data',u=>others.set(c,{name:clean(u?.name),status:u?.status,seen:Date.now()}));c.on('close',()=>others.delete(c))});
    publish();
  });
  peer.on('error',e=>{
    if(id!==gen)return;
    if(e.type!=='unavailable-id')return retry();
    peer.destroy();peer=new Peer();
    peer.on('error',retry);
    peer.on('open',()=>{
      if(id!==gen)return;
      hubConn=peer.connect(HUB,{reliable:true});
      hubConn.on('open',publish);
      hubConn.on('data',list=>{heard=Date.now();if(Array.isArray(list))draw(list.slice(0,50))});
      hubConn.on('close',retry);
    });
  });
}
FFA.presence={
  clean,name:()=>me().name,
  setName(n){name=clean(n);try{localStorage.setItem('ffa-name',name)}catch(e){}publish()},
  saved:()=>name,
  set(s){status=s;publish()},
  start(){
    if(!window.Peer)return draw([me()]);
    draw([me()]);connect();
    beat=setInterval(()=>{publish();if(hubConn&&Date.now()-heard>12000)connect()},4000);
    addEventListener('pagehide',()=>{gen++;peer?.destroy()});
    addEventListener('pageshow',e=>{if(e.persisted)connect()});
  }
};
})();
