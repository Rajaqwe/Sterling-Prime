/* hero background butterfly: WebGL particle field formed from dots */
(()=>{'use strict';
const hero=document.getElementById('top');if(!hero)return;
if(window.innerWidth<=768||matchMedia('(pointer:coarse)').matches)return;

const scriptSrc=document.currentScript&&document.currentScript.src;
const spriteUrl=scriptSrc?new URL('butterfly-sprite.webp',scriptSrc).href:'assets/chat/butterfly-sprite.webp';

const canvas=document.createElement('canvas');canvas.id='dust-bf';canvas.setAttribute('aria-hidden','true');hero.prepend(canvas);
const hint=document.createElement('span');hint.id='bfhint';hint.className='bfh gone';hero.appendChild(hint);

function cleanup(){
  if(canvas.parentNode)canvas.remove();
  if(hint.parentNode)hint.remove();
}

function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

async function loadSprite(url){
  if(typeof fetch==='function'&&typeof createImageBitmap==='function'){
    try{
      const res=await fetch(url);
      if(!res.ok)throw new Error('HTTP '+res.status);
      const blob=await res.blob();
      return await createImageBitmap(blob);
    }catch(_){}
  }
  const img=new Image();
  img.decoding='async';
  img.src=url;
  if(img.decode)await img.decode();
  else await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;});
  return img;
}

(async()=>{
  let bmp;
  try{
    bmp=await loadSprite(spriteUrl);
  }catch(_){
    cleanup();return;
  }

  let data,GW,GH;
  try{
    GW=bmp.width;GH=bmp.height;
    if(!GW||!GH){if(bmp.close)bmp.close();cleanup();return;}
    const off=document.createElement('canvas');
    off.width=GW;off.height=GH;
    const ctx=off.getContext('2d',{willReadFrequently:true});
    if(!ctx){if(bmp.close)bmp.close();cleanup();return;}
    ctx.drawImage(bmp,0,0);
    if(bmp.close)bmp.close();
    data=ctx.getImageData(0,0,GW,GH).data;
  }catch(_){
    if(bmp&&bmp.close)try{bmp.close();}catch(__){}
    cleanup();return;
  }

  const STEP=3,total=GW*GH;
  let N=0;
  for(let i=0;i<total;i++){if(data[i*4+3]>127)N++;}
  if(!N){cleanup();return;}

  const rnd=mulberry(0x1F123B);
  const ugx=new Uint16Array(N),ugy=new Uint16Array(N);
  const cr=new Uint8Array(N),cg=new Uint8Array(N),cb=new Uint8Array(N);
  let minX=GW,maxX=0,minY=GH,maxY=0;
  {
    let p=0;
    for(let i=0;i<total;i++){
      const o=i*4;
      if(data[o+3]>127){
        const gx=i%GW,gy=(i/GW)|0;
        ugx[p]=gx;ugy[p]=gy;
        if(gx<minX)minX=gx;if(gx>maxX)maxX=gx;
        if(gy<minY)minY=gy;if(gy>maxY)maxY=gy;
        cr[p]=data[o];cg[p]=data[o+1];cb[p]=data[o+2];
        p++;
      }
    }
  }
  const bx0=minX*STEP,by0=minY*STEP,bw=(maxX-minX+1)*STEP,bh=(maxY-minY+1)*STEP;
  const bcx=bx0+bw*0.5,bcy=by0+bh*0.5;

  for(let i=N-1;i>0;i--){
    const j=(rnd()*(i+1))|0;let t;
    t=ugx[i];ugx[i]=ugx[j];ugx[j]=t;
    t=ugy[i];ugy[i]=ugy[j];ugy[j]=t;
    t=cr[i];cr[i]=cr[j];cr[j]=t;
    t=cg[i];cg[i]=cg[j];cg[j]=t;
    t=cb[i];cb[i]=cb[j];cb[j]=t;
  }

  const home=new Float32Array(N*2);
  const pos=new Float32Array(N*2),vel=new Float32Array(N*2),start=new Float32Array(N*2);
  const kk=new Float32Array(N),phA=new Float32Array(N);
  const staticAb=new ArrayBuffer(N*20),su8=new Uint8Array(staticAb),sf32=new Float32Array(staticAb);
  const LUT_TO_RAD=6.283185307179586/2048;
  for(let i=0;i<N;i++){
    kk[i]=30+rnd()*22;
    const sp=0.55+rnd()*0.9;
    const pa=(rnd()*2048)|0;
    const pb=(rnd()*2048)|0;
    const sji=0.78+rnd()*0.5;
    phA[i]=pa;
    const bo=i*20,fo=i*5;
    su8[bo]=cr[i];su8[bo+1]=cg[i];su8[bo+2]=cb[i];su8[bo+3]=255;
    sf32[fo+1]=sji;
    sf32[fo+2]=pa*LUT_TO_RAD;
    sf32[fo+3]=pb*LUT_TO_RAD;
    sf32[fo+4]=sp;
  }

  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:false});
  if(!gl){cleanup();return;}
  let contextLost=false,rafId=0;
  function stopLoop(){if(rafId){cancelAnimationFrame(rafId);rafId=0;}}
  canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();contextLost=true;stopLoop();});

  const VSH='attribute vec2 aPos;attribute vec2 aHome;attribute vec2 aPhase;attribute float aSpeed;attribute vec3 aCol;attribute float aSize;uniform vec2 uRes;uniform float uSc;uniform float uPSize;uniform float uTime;uniform float uWobb;uniform float uUseHome;varying vec3 vCol;void main(){vCol=aCol;vec2 wob=vec2(0.0);if(uWobb>0.0){float b=uTime*0.9203885*aSpeed;wob=vec2(sin(b+aPhase.x),sin(b*1.31+aPhase.y))*uWobb;}vec2 p=mix(aPos,aHome,uUseHome)+wob;vec2 c=(p*uSc)/uRes*2.0-1.0;gl_Position=vec4(c.x,-c.y,0.0,1.0);gl_PointSize=max(1.0,aSize*uPSize);}';
  const FSH='precision mediump float;varying vec3 vCol;uniform float uAl;void main(){vec2 d=gl_PointCoord-vec2(0.5);float r=length(d)*2.0;float a=smoothstep(1.0,0.45,r);gl_FragColor=vec4(vCol,uAl*a);}';
  function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;}
  let pr;
  try{
    pr=gl.createProgram();
    gl.attachShader(pr,sh(gl.VERTEX_SHADER,VSH));
    gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FSH));
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
  }catch(_){
    cleanup();return;
  }
  gl.useProgram(pr);

  const locPos=gl.getAttribLocation(pr,'aPos');
  const locHome=gl.getAttribLocation(pr,'aHome');
  const locPhase=gl.getAttribLocation(pr,'aPhase');
  const locSpeed=gl.getAttribLocation(pr,'aSpeed');
  const locCol=gl.getAttribLocation(pr,'aCol');
  const locSize=gl.getAttribLocation(pr,'aSize');
  const uRes=gl.getUniformLocation(pr,'uRes');
  const uSc=gl.getUniformLocation(pr,'uSc');
  const uPSize=gl.getUniformLocation(pr,'uPSize');
  const uTime=gl.getUniformLocation(pr,'uTime');
  const uWobb=gl.getUniformLocation(pr,'uWobb');
  const uUseHome=gl.getUniformLocation(pr,'uUseHome');
  const uAl=gl.getUniformLocation(pr,'uAl');

  const staticBuf=gl.createBuffer(),homeBuf=gl.createBuffer(),posBuf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,staticBuf);
  gl.bufferData(gl.ARRAY_BUFFER,staticAb,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(locCol);gl.vertexAttribPointer(locCol,3,gl.UNSIGNED_BYTE,true,20,0);
  gl.enableVertexAttribArray(locSize);gl.vertexAttribPointer(locSize,1,gl.FLOAT,false,20,4);
  gl.enableVertexAttribArray(locPhase);gl.vertexAttribPointer(locPhase,2,gl.FLOAT,false,20,8);
  gl.enableVertexAttribArray(locSpeed);gl.vertexAttribPointer(locSpeed,1,gl.FLOAT,false,20,16);

  const TIERS=[[1,1],[0.72,0.82],[0.5,0.66]];
  let tier=1,na=Math.floor(N*TIERS[tier][0]),rs=TIERS[tier][1],emaDt=16.7,cool=0,up=0;

  const RM=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cw=0,ch=0,dpr=1,fs=1,dw=0,dh=0,cx=0,cy=0,ox=0,oy=0,R=120,R2=14400,MAXD=162,MAXD2=26244;
  let psizeCSS=2,posInit=false,cpuActive=false,posSynced=false;
  let heroLeft=0,heroTop=0,rectDirty=false;

  function updateHeroRect(){
    const r=hero.getBoundingClientRect();
    heroLeft=r.left;heroTop=r.top;rectDirty=false;
  }

  function layout(force){
    const rect=hero.getBoundingClientRect();
    heroLeft=rect.left;heroTop=rect.top;rectDirty=false;
    const nw=Math.round(rect.width),nh=Math.round(rect.height);
    if(!nw||!nh)return;
    if(!force&&nw===cw&&nh===ch)return;
    cw=nw;ch=nh;
    dpr=Math.min(window.devicePixelRatio||1,2);
    const wide=cw>900;
    const copy=hero.querySelector('.c');
    const textRight=wide&&copy?Math.min(cw,Math.max(0,copy.getBoundingClientRect().right-rect.left)):cw*0.5;
    const safeRight=wide?cw-cw*0.05:cw;
    const freeW=Math.max(0,safeRight-textRight);
    const mW=wide?Math.min(freeW*0.9,900):Math.min(cw*0.84,480);
    const mH=ch*(wide?0.86:0.34);
    fs=Math.min(mW/bw,mH/bh);
    dw=bw*fs;dh=bh*fs;
    cx=wide?Math.round(textRight+freeW*0.5):Math.round(cw*0.5);
    cy=wide?Math.round(ch*0.5):Math.round(ch-dh*0.5-42);
    ox=Math.round(cx-dw*0.5);oy=Math.round(cy-dh*0.5);
    R=Math.min(180,Math.max(70,dw*0.19));R2=R*R;
    MAXD=R*1.35;MAXD2=MAXD*MAXD;
    const spacing=STEP*fs;
    psizeCSS=Math.min(3.4,Math.max(1.5,spacing*1.5));
    for(let i=0;i<N;i++){
      const i2=i*2;
      home[i2]=cx+((ugx[i]+0.5)*STEP-bcx)*fs;
      home[i2+1]=cy+((ugy[i]+0.5)*STEP-bcy)*fs;
    }
    if(posInit&&!cpuActive)posSynced=false;
    canvas.width=Math.max(1,Math.round(cw*dpr*rs));
    canvas.height=Math.max(1,Math.round(ch*dpr*rs));
    canvas.style.width=cw+'px';canvas.style.height=ch+'px';
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER,homeBuf);
    gl.bufferData(gl.ARRAY_BUFFER,home,gl.STATIC_DRAW);
    hint.style.left=cx+'px';
    hint.style.top=Math.min(ch-34,oy+dh+10)+'px';
    hint.textContent=wide?'Move through the butterfly · click to burst':'Touch the butterfly · tap to burst';
  }
  layout(true);

  gl.bindBuffer(gl.ARRAY_BUFFER,homeBuf);
  gl.enableVertexAttribArray(locHome);gl.vertexAttribPointer(locHome,2,gl.FLOAT,false,8,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,posBuf);
  gl.bufferData(gl.ARRAY_BUFFER,pos.byteLength,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(locPos);gl.vertexAttribPointer(locPos,2,gl.FLOAT,false,8,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);

  const INTRO_DUR=RM?0:1250,STAG=RM?0:430;
  let introDone=INTRO_DUR===0;
  for(let i=0;i<N;i++){
    const i2=i*2;
    if(introDone){pos[i2]=home[i2];pos[i2+1]=home[i2+1];}
    else{start[i2]=rnd()*cw;start[i2+1]=rnd()*ch;pos[i2]=start[i2];pos[i2+1]=start[i2+1];}
  }
  posInit=true;
  posSynced=introDone;

  function activateCpu(){
    if(!introDone)return;
    if(!cpuActive){
      if(!posSynced){pos.set(home);vel.fill(0);posSynced=true;}
      cpuActive=true;
    }
  }

  let mx=-1e5,my=-1e5,pmx=-1e5,pmy=-1e5;
  const initRect=hero.getBoundingClientRect();
  let vis=initRect.bottom>0&&initRect.top<window.innerHeight;
  let _tabHidden=document.hidden;
  let hintShown=false,hintHidden=false;
  function showHint(){if(!hintShown){hintShown=true;hint.classList.remove('gone');}}
  function hideHint(){if(hintShown&&!hintHidden){hintHidden=true;hint.classList.add('gone');}}
  function isBlocked(target){return !!(target&&target.closest&&target.closest('#cbw,dialog,#slTray,#slDrawer,nav'));}
  function isPointerNearButterfly(x,y){return x>=ox-R&&x<=ox+dw+R&&y>=oy-R&&y<=oy+dh+R;}

  function onPointerMove(e){
    if(!vis||isBlocked(e.target)){mx=-1e5;my=-1e5;return;}
    if(rectDirty)updateHeroRect();
    const x=e.clientX-heroLeft,y=e.clientY-heroTop;
    if(x<-R||x>cw+R||y<-R||y>ch+R){mx=-1e5;my=-1e5;return;}
    if(mx<-1e4){pmx=x;pmy=y;}
    mx=x;my=y;
    if(introDone){
      if(x>=ox-36&&x<=ox+dw+36&&y>=oy-36&&y<=oy+dh+36)hideHint();
      if(isPointerNearButterfly(x,y))activateCpu();
    }
  }
  function onPointerDown(e){
    if(!vis||isBlocked(e.target))return;
    if(e.target&&e.target.closest&&e.target.closest('a,button,input,select'))return;
    if(rectDirty)updateHeroRect();
    const x=e.clientX-heroLeft,y=e.clientY-heroTop;
    if(x<0||x>cw||y<0||y>ch)return;
    if(mx<-1e4){pmx=x;pmy=y;}
    mx=x;my=y;
    if(introDone){
      hideHint();
      burst(x,y);
    }
  }
  window.addEventListener('pointermove',onPointerMove,{passive:true});
  window.addEventListener('pointerdown',onPointerDown,{passive:true});
  window.addEventListener('scroll',()=>{rectDirty=true;},{passive:true});
  document.addEventListener('mouseleave',function(){mx=-1e5;my=-1e5;});
  window.addEventListener('blur',function(){mx=-1e5;my=-1e5;});
  let rz;const rb=()=>{clearTimeout(rz);rz=setTimeout(()=>layout(false),120);};
  window.addEventListener('resize',rb,{passive:true});
  if(window.ResizeObserver)new ResizeObserver(rb).observe(hero);

  function burst(bx,by){
    if(!introDone)return;
    activateCpu();
    const BR=R*2.3,BR2=BR*BR;
    for(let i=0;i<na;i++){
      const i2=i*2,dx=pos[i2]-bx,dy=pos[i2+1]-by,d2=dx*dx+dy*dy;
      if(d2<BR2&&d2>1){
        const d=Math.sqrt(d2),s=(1-d/BR)*1900+350;
        vel[i2]+=dx/d*s;vel[i2+1]+=dy/d*s;
      }
    }
  }

  function setTier(t){
    const prevNa=na;
    tier=t;na=Math.floor(N*TIERS[t][0]);rs=TIERS[t][1];
    if(na>prevNa&&cpuActive){
      for(let i=prevNa;i<na;i++){
        const i2=i*2;
        pos[i2]=home[i2];pos[i2+1]=home[i2+1];
        vel[i2]=0;vel[i2+1]=0;
      }
    }
    layout(true);
  }

  const FORCE=2700,SWIRL=0.65,DAMP=5.2,VMAX=2400,VMAX2=VMAX*VMAX,WOBB=RM?0:1.25;
  const SWIPE=15,DRAG=110;
  let last=performance.now(),t0=0,introT0=-1;
  window.__dots={n:N,info:function(){return{fps:Math.round(1000/emaDt),tier:tier,active:na,res:rs};}};

  function shouldRun(){return vis&&!_tabHidden&&!contextLost;}
  function startLoop(){
    if(rafId||!shouldRun())return;
    last=performance.now();
    rafId=requestAnimationFrame(frame);
  }

  if(window.IntersectionObserver){
    new IntersectionObserver(entries=>{
      vis=entries[0].isIntersecting;
      if(vis){rectDirty=true;startLoop();}
      else{mx=-1e5;my=-1e5;stopLoop();}
    }).observe(hero);
  }
  document.addEventListener('visibilitychange',()=>{
    _tabHidden=document.hidden;
    if(_tabHidden){mx=-1e5;my=-1e5;stopLoop();}
    else{rectDirty=true;startLoop();}
  });

  function frame(now){
    rafId=0;
    if(!shouldRun())return;
    let dtms=now-last;last=now;
    if(dtms>50)dtms=50;if(dtms<=0)dtms=1;
    const dt=dtms/1000;
    emaDt=emaDt*0.94+dtms*0.06;
    if(cool>0)cool--;
    else if(emaDt>24&&tier<2){setTier(tier+1);cool=110;up=0;}
    else if(emaDt<14.6&&tier>0){if(++up>140){setTier(tier-1);cool=110;up=0;}}
    else up=0;
    if(!t0)t0=now;
    if(introT0<0)introT0=now;
    const it=now-introT0,tSec=(now-t0)/1000;

    let uploadPos=false;
    if(!introDone){
      let done=true;
      for(let i=0;i<na;i++){
        const i2=i*2;
        const dl=phA[i]*0.00048828*STAG;
        let l=(it-dl)/INTRO_DUR;
        if(l<1)done=false;
        if(l<0)l=0;else if(l>1)l=1;
        const e=1-Math.pow(1-l,3);
        pos[i2]=start[i2]+(home[i2]-start[i2])*e;
        pos[i2+1]=start[i2+1]+(home[i2+1]-start[i2+1])*e;
        vel[i2]=0;vel[i2+1]=0;
      }
      uploadPos=true;
      if(done){
        introDone=true;
        posSynced=false;
      }
    }else{
      showHint();
      if(cpuActive){
        const sx=mx-pmx,sy=my-pmy,L2s=sx*sx+sy*sy,L=Math.sqrt(L2s);
        const sxL=L>0.5?sx/L:0,syL=L>0.5?sy/L:0;
        const g=Math.min(1,Math.max(0,(L*1000/dtms-400)/800));
        const imp=Math.min(L,60)*SWIPE*g;
        const dm=1-DAMP*dt;
        let moving=false;
        for(let i=0;i<na;i++){
          const i2=i*2;
          const hxi=home[i2],hyi=home[i2+1];
          let x=pos[i2],y=pos[i2+1],vx=vel[i2],vy=vel[i2+1];
          let ux,uy,dn2;
          if(L2s>0.25){
            let t=((x-pmx)*sx+(y-pmy)*sy)/L2s;
            t=t<0?0:(t>1?1:t);
            ux=x-(pmx+sx*t);uy=y-(pmy+sy*t);dn2=ux*ux+uy*uy;
            if(dn2<0.25){ux=-sy;uy=sx;dn2=4;}
          }else{
            ux=x-mx;uy=y-my;dn2=ux*ux+uy*uy;
          }
          if(dn2<R2){
            const dn=Math.sqrt(dn2);
            let w=1-dn/R;w*=w;
            let uxn,uyn;
            if(dn>0.5){uxn=ux/dn;uyn=uy/dn;}
            else if(L>0.5){uxn=-syL;uyn=sxL;}
            else{uxn=1;uyn=0;}
            const f=w*FORCE*dt+w*imp;
            const sw=f*SWIRL;
            vx+=uxn*f-uyn*sw;vy+=uyn*f+uxn*sw;
            if(g>0){const dr=w*DRAG*g;vx+=sxL*dr;vy+=syL*dr;}
          }
          const k=kk[i]*dt;
          vx+=(hxi-x)*k;vy+=(hyi-y)*k;
          vx*=dm;vy*=dm;
          const s2=vx*vx+vy*vy;
          if(s2>VMAX2){const s=VMAX/Math.sqrt(s2);vx*=s;vy*=s;}
          x+=vx*dt;y+=vy*dt;
          const ax=x-hxi,ay=y-hyi,ad2=ax*ax+ay*ay;
          if(ad2>MAXD2){const s=MAXD/Math.sqrt(ad2);x=hxi+ax*s;y=hyi+ay*s;}
          pos[i2]=x;pos[i2+1]=y;vel[i2]=vx;vel[i2+1]=vy;
          if(!moving&&(s2>1.0||ad2>0.25))moving=true;
        }
        if(!moving&&!isPointerNearButterfly(mx,my)){
          cpuActive=false;
          posSynced=false;
        }else{
          uploadPos=true;
        }
      }
    }
    pmx=mx;pmy=my;

    const al=0.9*Math.min(1,it/650);
    const useHome=(introDone&&!cpuActive)?1.0:0.0;
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes,canvas.width,canvas.height);
    gl.uniform1f(uSc,dpr*rs);
    gl.uniform1f(uPSize,psizeCSS*dpr*rs);
    gl.uniform1f(uTime,tSec);
    gl.uniform1f(uWobb,introDone?WOBB:0.0);
    gl.uniform1f(uUseHome,useHome);
    gl.uniform1f(uAl,al);
    if(uploadPos){
      gl.bindBuffer(gl.ARRAY_BUFFER,posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,pos.subarray(0,na*2));
    }
    gl.drawArrays(gl.POINTS,0,na);

    if(shouldRun())rafId=requestAnimationFrame(frame);
  }
  startLoop();
})();
})();
