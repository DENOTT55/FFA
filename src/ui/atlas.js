// Plays Adobe Animate texture atlases (long or "optimized" short key names) on a canvas.
(()=>{
const get=(o,...k)=>{for(const n of k)if(o&&o[n]!==undefined)return o[n]};
function matrix(e){
  const m=get(e,'Matrix3D','M3D','Matrix','MX');
  if(!m){const p=get(get(e,'DecomposedMatrix')||{},'Position')||get(e,'Position');return[1,0,0,1,p?.x||0,p?.y||0]}
  if(Array.isArray(m))return m.length>=16?[m[0],m[1],m[4],m[5],m[12],m[13]]:m;
  return[m.m00,m.m01,m.m10,m.m11,m.m30,m.m31];
}
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const layers=t=>get(t,'LAYERS','L')||[],frames=l=>get(l,'Frames','FR')||[];
const index=f=>get(f,'index','I')||0,duration=f=>get(f,'duration','DU')||1;
const length=t=>Math.max(1,...layers(t).map(l=>frames(l).reduce((n,f)=>Math.max(n,index(f)+duration(f)),0)));

function parse(anim,maps){
  const root=get(get(anim,'ANIMATION','AN'),'TIMELINE','TL');
  const symbols={};
  for(const s of get(get(anim,'SYMBOL_DICTIONARY','SD')||{},'Symbols','S')||[])symbols[get(s,'SYMBOL_name','SN')]=get(s,'TIMELINE','TL');
  const sprites={};
  for(const[json,img]of maps)for(const{SPRITE:s}of json.ATLAS.SPRITES)sprites[s.name]={...s,img};
  // Frame labels mark where each animation starts and how long it lasts.
  const labels={};
  for(const l of layers(root))for(const f of frames(l)){const n=get(f,'name','N');if(n)labels[n]={start:index(f),length:duration(f)}}
  const fps=get(get(anim,'metadata','MD')||{},'framerate','FRT')||24;
  // Calls out(sprite, matrix) for every bitmap of one frame, back to front.
  function walk(tl,frame,m,out,depth=0){
    const ls=layers(tl);
    for(let i=ls.length-1;i>=0;i--){
      const f=frames(ls[i]).find(f=>frame>=index(f)&&frame<index(f)+duration(f));if(!f)continue;
      for(const e of get(f,'elements','E')||[]){
        const bmp=get(e,'ATLAS_SPRITE_instance','ASI');
        if(bmp){const s=sprites[get(bmp,'name','N')];if(s)out(s,mul(m,matrix(bmp)));continue}
        const si=get(e,'SYMBOL_Instance','SI');if(!si||depth>20)continue;
        const sym=symbols[get(si,'SYMBOL_name','SN')];if(!sym)continue;
        const len=length(sym),first=get(si,'firstFrame','FF')||0,loop=get(si,'loop','LP'),t=first+frame-index(f);
        const inner=loop==='loop'||loop==='LP'?t%len:loop==='playonce'||loop==='PO'?Math.min(t,len-1):first;
        walk(sym,inner,mul(m,matrix(si)),out,depth+1);
      }
    }
  }
  return{labels,fps,draw:(frame,m,out)=>walk(root,frame,m,out)};
}
function bounds(atlas,frame){
  let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;
  atlas.draw(frame,[1,0,0,1,0,0],(s,m)=>{
    const w=s.rotated?s.h:s.w,h=s.rotated?s.w:s.h;
    for(const[x,y]of[[0,0],[w,0],[0,h],[w,h]]){
      const X=m[0]*x+m[2]*y+m[4],Y=m[1]*x+m[3]*y+m[5];
      x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);
    }
  });
  return x1>x0?{x0,y0,x1,y1,w:x1-x0,h:y1-y0}:null;
}
function paint(ctx,s,m,base){
  ctx.setTransform(...mul(base,m));
  if(s.rotated){ctx.translate(0,s.w);ctx.rotate(-Math.PI/2)}
  ctx.drawImage(s.img,s.x,s.y,s.w,s.h,0,0,s.w,s.h);
}
const json=url=>fetch(url,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(url);return r.json()});
const image=url=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
const cache={};
async function load(id){
  const dir=`cards/${id}/`,info=await json(dir+id+'.json'),anim=await json(dir+'atlas/Animation.json'),maps=[];
  for(let n=1;n<9;n++){
    try{maps.push([await json(`${dir}atlas/spritemap${n}.json`),await image(`${dir}atlas/spritemap${n}.png`)])}
    catch(e){if(n===1)throw e;break}
  }
  return{info,atlas:parse(anim,maps)};
}
// A character on screen. Its feet (bottom centre of the first idle frame) sit at the element's origin.
async function actor(id,height){
  const{info,atlas}=await(cache[id]||=load(id).catch(e=>{delete cache[id];throw e}));
  const list=Object.fromEntries((info.animations||[]).map(a=>[a.name,a]));
  const label=n=>atlas.labels[list[n]?.prefix||n];
  const box=bounds(atlas,label('idle')?.start||0);if(!box)throw Error('empty atlas: '+id);
  const k=height/box.h*(info.scale||1),W=Math.max(box.w*k*2.6,height*2.4),H=height*2.4,dpr=Math.min(2,devicePixelRatio||1);
  const canvas=document.createElement('canvas');canvas.width=W*dpr;canvas.height=H*dpr;
  canvas.style.cssText=`position:absolute;width:${W}px;height:${H}px;left:${-W/2}px;top:${-H*.8}px`;
  const ctx=canvas.getContext('2d'),flip=info.flipX?-1:1;
  let turn=0;
  function play(name,{loop=false,hold=false}={}){
    const a=label(name),mine=++turn;
    if(!a)return Promise.resolve();
    const g=info.offsets||[0,0],o=list[name]?.offsets||[0,0];
    // Offsets are subtracted, as in Friday Night Funkin' character files.
    const ox=g[0]+o[0],oy=g[1]+o[1],start=performance.now();
    return new Promise(done=>{
      const end=()=>{done();if(mine===turn&&!hold&&!loop)play('idle',{loop:true})};
      let over=false;const finish=()=>{if(!over){over=true;end()}};
      if(!loop)setTimeout(finish,a.length/atlas.fps*1000+150); // hidden tabs pause animation frames
      (function tick(now){
        if(mine!==turn)return done();
        let f=Math.max(0,Math.floor((now-start)/1000*atlas.fps));
        const last=!loop&&f>=a.length;
        f=loop?f%a.length:Math.min(f,a.length-1);
        ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
        const base=[k*dpr*flip,0,0,k*dpr,(W/2-(box.x0+box.w/2)*k*flip-ox*k)*dpr,(H*.8-box.y1*k-oy*k)*dpr];
        atlas.draw(a.start+f,[1,0,0,1,0,0],(s,m)=>paint(ctx,s,m,base));
        if(last)return finish();
        requestAnimationFrame(tick);
      })(start);
    });
  }
  return{canvas,play};
}
FFA.atlas={actor,parse,bounds,paint};
})();
