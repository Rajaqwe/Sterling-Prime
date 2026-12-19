(()=>{
  const els=[...document.querySelectorAll('[data-num]')];
  if(!els.length)return;
  const rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const render=(el,p)=>{
    const n1=+el.dataset.num,n2=el.dataset.num2?+el.dataset.num2:0,suf=el.dataset.suf||'';
    const e=1-Math.pow(1-p,3);
    const v1=Math.max(1,Math.round(1+(n1-1)*e));
    if(n2){
      const v2=Math.max(1,Math.round(1+(n2-1)*e));
      el.textContent=v1+'–'+v2+suf;
    }else{
      el.textContent=v1+suf;
    }
  };
  const play=el=>{
    if(el.dataset.done)return;
    el.dataset.done='1';
    if(rm){render(el,1);return;}
    const dur=+el.dataset.num>=1000?1650:1250;
    const t0=performance.now();
    render(el,0);
    const step=now=>{
      const p=Math.min(1,(now-t0)/dur);
      render(el,p);
      if(p<1)requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if('IntersectionObserver'in window){
    const io=new IntersectionObserver(entries=>{
      entries.forEach(en=>{if(en.isIntersecting){io.unobserve(en.target);play(en.target);}});
    },{threshold:.25});
    els.forEach(el=>io.observe(el));
  }else{
    els.forEach(play);
  }
})();
