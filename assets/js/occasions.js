(()=>{const q=s=>document.querySelector(s),rm=matchMedia('(prefers-reduced-motion:reduce)').matches,src=window.SP_BUTTERFLY_HERO_SRC||'assets/img/butterfly-hero.webp';
/* rotating word */
const r=q('#rot'),W=['brand','story','thanks','name','promise'];let wi=0;
if(r&&!rm)setInterval(()=>{r.classList.add('out');setTimeout(()=>{wi=(wi+1)%W.length;r.textContent=W[wi];r.classList.remove('out');r.classList.add('pre');void r.offsetWidth;r.classList.remove('pre')},450)},3000);
/* brand strip moved to #kr-shelves-script */
/* occasion tiles: load dedicated sized trust photos with folder fallbacks + local file:// preview */
const ocImgs=[...document.querySelectorAll('#occasions .oc-i')];
ocImgs.forEach(im=>{
  const tile=im.closest('.oc-t'),slug=im.dataset.ocSlug||'';
  const candidates=[
    slug?'assets/occasions/'+slug+'.webp':'',
    slug?'assets/Occasions/'+slug+'.webp':'',
    slug?'assets/trust/'+slug+'.webp':'',
    slug?'assets/Trust/'+slug+'.webp':''
  ].filter(Boolean);
  let step=0,exhausted=false;
  const ok=()=>{if(im.naturalWidth>0)tile&&tile.classList.add('has-photo')};
  const next=()=>{
    step++;
    if(step<candidates.length){im.src=candidates[step];return}
    exhausted=true;
    tile&&tile.classList.remove('has-photo');
  };
  im.addEventListener('load',ok);
  im.addEventListener('error',next);
  if(im.complete){im.naturalWidth>0?ok():next()}
  const attachProductFallback=()=>{
    const p=typeof findIH==='function'?findIH(+im.dataset.n):null;
    if(!p||!p.u)return;
    if(!candidates.includes(p.u))candidates.push(p.u);
    if(exhausted&&!im.naturalWidth){exhausted=false;im.src=p.u}
  };
  if(typeof window.onCatalogReady==='function')window.onCatalogReady(attachProductFallback);
  else attachProductFallback();
});
if(location.protocol==='file:'){
  const ocH=q('#occasions h2');
  if(ocH){
    const bar=document.createElement('span');bar.className='oc-preview-bar';
    const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.multiple=true;inp.hidden=true;
    const btn=document.createElement('button');btn.type='button';btn.className='oc-preview-btn';btn.textContent='Preview occasion photos (pick up to 6)';
    const rst=document.createElement('button');rst.type='button';rst.className='oc-preview-btn';rst.textContent='Reset';rst.hidden=true;
    const defSrcs=ocImgs.map(im=>im.getAttribute('src'));const urls=[];
    btn.onclick=()=>inp.click();
    inp.onchange=()=>{
      const files=[...inp.files].slice(0,ocImgs.length);if(!files.length)return;
      files.forEach((f,idx)=>{const u=URL.createObjectURL(f);urls.push(u);ocImgs[idx].src=u});
      rst.hidden=false;inp.value='';
    };
    rst.onclick=()=>{
      urls.splice(0).forEach(u=>URL.revokeObjectURL(u));
      ocImgs.forEach((im,idx)=>{im.closest('.oc-t')?.classList.remove('has-photo');im.src=defSrcs[idx]});
      rst.hidden=true;
    };
    bar.append(btn,rst,inp);ocH.appendChild(bar);
  }
}
const oc=q('.oc-g');if(oc)oc.addEventListener('click',e=>{const t=e.target.closest('.oc-t');if(!t)return;const k=t.dataset.k.toLowerCase(),c=[...document.querySelectorAll('#chips .chip')].find(b=>b.textContent.toLowerCase().includes(k));
if(c)c.click();else{const i=q('#q');i.value=k;i.dispatchEvent(new Event('input'))}q('#catalogue').scrollIntoView({behavior:rm?'auto':'smooth'})});
/* journey: scroll-linked progress, butterfly flies down the line */
const w=q('#jnw');if(w){const li=[...w.querySelectorAll('.jn-s li')];q('#jnb').src=src;
const upd=()=>{const b=w.getBoundingClientRect(),p=Math.max(0,Math.min(1,(innerHeight*.58-b.top)/b.height));w.style.setProperty('--p',p.toFixed(4));const y=p*b.height;li.forEach(l=>l.classList.toggle('on',l.offsetTop+l.offsetHeight/2<=y+10))};
addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);upd()}
/* brief form -> WhatsApp */
const f=q('#bf');if(f)f.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(f),m=`Hi Sterling Prime, I would like a gifting plan.\nCompany: ${d.get('c')||'-'}\nOccasion: ${d.get('o')}\nQuantity: ${d.get('q')}\nBudget per gift: ${d.get('b')}`;window.open('https://wa.me/919054935136?text='+encodeURIComponent(m),'_blank','noopener')});
/* nav: mobile menu + scrollspy */
const nv=q('nav'),mb=q('#mb');if(mb){mb.onclick=()=>{const o=nv.classList.toggle('open');mb.setAttribute('aria-expanded',o)};nv.querySelectorAll('.nl a').forEach(a=>a.addEventListener('click',()=>{nv.classList.remove('open');mb.setAttribute('aria-expanded',false)}))}
if('IntersectionObserver'in window){const links=[...nv.querySelectorAll('.nl a.l')],map={};links.forEach(a=>map[a.getAttribute('href').slice(1)]=a);
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){links.forEach(a=>a.classList.remove('act'));map[e.target.id]&&map[e.target.id].classList.add('act')}}),{rootMargin:'-45% 0px -50% 0px'});
Object.keys(map).forEach(id=>{const el=document.getElementById(id);el&&io.observe(el)})}
})();
