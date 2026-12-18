/* Butterfly shortlist: add products, a butterfly flies to the tray, the list goes to WhatsApp as a quote request */
const SL_KEY='sp-shortlist-v1',SL_MAX=20,SL_WA='919054935136',slq=s=>document.querySelector(s),slEsc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),slRm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let SL=[];try{SL=(JSON.parse(localStorage.getItem(SL_KEY)||'[]')||[]).filter(x=>x&&x.sku&&String(x.sku)!=='undefined'&&x.n)}catch(e){}
const slSave=()=>{try{localStorage.setItem(SL_KEY,JSON.stringify(SL))}catch(e){}};
function slHas(s){return SL.some(x=>x.sku===s)}
function slBtn(p){const on=slHas(p.sku);return `<button type="button" class="sl-add" data-sku="${slEsc(p.sku)}" aria-pressed="${on}" aria-label="${on?'Remove from':'Add to'} shortlist: ${slEsc(p.n)}" title="${on?'In shortlist':'Add to shortlist'}"><svg aria-hidden="true"><use href="#slBf"/></svg><span>${on?'In shortlist':'Add to shortlist'}</span></button>`}
function slSay(t){const l=slq('#slLive');l.textContent='';setTimeout(()=>l.textContent=t,30)}
function slMsg(){const co=slq('#slCo').value.trim(),oc=slq('#slOc').value,mk=n=>"Hi Sterling Prime, I'd like a quote for these shortlisted products:\n\n"+SL.map((x,i)=>`${i+1}. ${String(x.n).slice(0,n)} (SKU: ${x.sku})`).join('\n')+(co?'\n\nCompany: '+co:'')+(oc?(co?'\n':'\n\n')+'Occasion: '+oc:'')+'\n\nPlease share bulk pricing, customisation options and delivery timelines.';let m=mk(200);if(encodeURIComponent(m).length>3500)m=mk(48);return m}
function slPaint(){const n=SL.length;
document.querySelectorAll('.sl-add').forEach(b=>{const on=slHas(b.dataset.sku),nm=(b.closest('.card')&&b.closest('.card').querySelector('b')||{}).textContent||'';b.setAttribute('aria-pressed',on);b.title=on?'In shortlist':'Add to shortlist';b.setAttribute('aria-label',(on?'Remove from':'Add to')+' shortlist: '+nm);b.querySelector('span').textContent=on?'In shortlist':'Add to shortlist'});
const t=slq('#slTray');slq('#slCount').textContent=n;t.setAttribute('aria-label',`Open shortlist, ${n} ${n==1?'item':'items'}`);slq('#slN').textContent=n?`${n} ${n==1?'item':'items'}`:'';if(!n)t.classList.remove('show');
if(typeof curP!=='undefined'&&curP)slDlg(curP);slList()}
function slList(){const l=slq('#slList');
const slImgSrc=u=>{if(!u)return '';if(location.protocol==='file:'&&!/^(?:https?:|data:)/i.test(u))return 'https://mysterling.in/'+String(u).replace(/^\/+/,'');return u;};
l.innerHTML=SL.length?SL.map(x=>`<div class="sl-it" data-s="${slEsc(x.sku)}"><img src="${slEsc(slImgSrc(x.tu||x.u||''))}" alt="" onerror="this.style.visibility='hidden'"><div><b>${slEsc(x.n)}</b><small>${slEsc(x.sku)}${x.b?' · '+slEsc(x.b):''}</small></div><button class="sl-rm" type="button" aria-label="Remove ${slEsc(x.n)}">×</button></div>`).join(''):`<div class="sl-empty"><img src="${slq('#slIcon').src}" alt=""><p>Nothing here yet.<br>Tap "Add to shortlist" on any product.</p></div>`;slUpd()}
function slUpd(){const m=slMsg(),a=slq('#slSend');slq('#slMsg').textContent=SL.length?m:'Add products to see your message.';a.href=SL.length?`https://wa.me/${SL_WA}?text=${encodeURIComponent(m)}`:'#';a.setAttribute('aria-disabled',!SL.length)}
function slDlg(p){const b=slq('#slPop');if(!b||!p)return;const on=slHas(p.sku);b.setAttribute('aria-pressed',on);const lbl=b.querySelector('.sl-pop-lbl');if(lbl)lbl.textContent=on?'Saved ✓':'Shortlist';else b.textContent=on?'Saved ✓':'Shortlist';b.title=on?'In shortlist (tap to remove)':'Add to shortlist';b.setAttribute('aria-label',on?'Remove from shortlist':'Add to shortlist')}
const slCol=['#6a3a94','#b14a98','#ef4b3a','#eed232','#ff9a1f'];
function slSpark(host,x,y,burst){const d=document.createElement('i');d.className='sl-dot';d.style.cssText=`left:${x}px;top:${y}px;background:${slCol[Math.random()*5|0]};--dx:${(Math.random()-.5)*(burst?90:30)}px;--dy:${burst?(Math.random()-.8)*70:10+Math.random()*30}px`;host.appendChild(d);d.onanimationend=()=>d.remove()}
function slBump(host){const t=slq('#slTray');t.classList.remove('bump');void t.offsetWidth;t.classList.add('bump');for(let i=0;i<8;i++)slSpark(host,innerWidth/2,innerHeight-50,1)}
function slFly(from,done){const tr=slq('#slTray'),host=(typeof dlg!=='undefined'&&dlg.open)?dlg:document.body;if(slRm||!from){done(host);return}
const go=()=>{const a=from.getBoundingClientRect(),b=slq('#slIcon').getBoundingClientRect(),sx=a.left+a.width/2,sy=a.top+a.height/2,ex=b.left+b.width/2,ey=b.top+b.height/2,cx=(sx+ex)/2+(Math.random()-.5)*260,cy=Math.min(sy,ey)-130-Math.random()*90,el=new Image();el.src=slq('#slIcon').src;el.className='sl-fly';host.appendChild(el);
const dur=1100,t0=performance.now();let px=sx,py=sy,ls=0;
(function f(now){const k=Math.min(1,(now-t0)/dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2,x=(1-e)*(1-e)*sx+2*(1-e)*e*cx+e*e*ex,y=(1-e)*(1-e)*sy+2*(1-e)*e*cy+e*e*ey,wob=Math.sin(k*16)*14*(1-k),ang=Math.atan2(y-py,x-px)*180/Math.PI+90,sc=1.15-.65*e,fl=1-.6*Math.abs(Math.sin(now/52));
if(k>.02)el.style.transform=`translate(${x+wob-23}px,${y-16}px) rotate(${ang}deg) scale(${sc*fl},${sc})`;px=x;py=y;if(now-ls>38){slSpark(host,x+wob,y,0);ls=now}
if(k<1)requestAnimationFrame(f);else{el.remove();done(host)}})(t0)};
if(!tr.classList.contains('show')){tr.classList.add('show');setTimeout(go,320)}else go()}
function slToggle(btn,p){if(!p)return;const i=SL.findIndex(x=>x.sku===p.sku);
if(i>-1){SL.splice(i,1);slSave();slPaint();slSay(p.n+' removed from shortlist');return}
if(SL.length>=SL_MAX){slSay('Shortlist is full. Send this one first, then start another.');return}
SL.push({sku:p.sku,n:p.n,u:p.u||'',tu:p.tu||'',b:(p.b&&String(p.b).toLowerCase()!=='null')?p.b:'',qty:50});slSave();slPaint();slSay(p.n+' added to shortlist');
slq('#slCount').textContent=SL.length-1;slFly(btn,host=>{slq('#slCount').textContent=SL.length;slq('#slTray').classList.add('show');slBump(host)})}
let slLast=null;const slDr=slq('#slDrawer'),slSh=slq('#slShade');
function slOpen(){slLast=document.activeElement;slList();slDr.inert=false;slDr.classList.add('open');slSh.classList.add('open');document.documentElement.classList.add('sl-lock');slq('#slX').focus()}
function slClose(){slDr.classList.remove('open');slSh.classList.remove('open');slDr.inert=true;document.documentElement.classList.remove('sl-lock');slLast&&slLast.focus&&slLast.focus()}
const slIc=slq('#slIcon');if(slIc){slIc.loading='lazy';slIc.decoding='async';slIc.src='assets/img/butterfly.webp?v=20261218';}
slq('#slTray').onclick=slOpen;slq('#slX').onclick=slClose;slSh.onclick=slClose;
addEventListener('keydown',e=>{if(e.key==='Escape'&&slDr.classList.contains('open'))slClose()});
slq('#slList').addEventListener('click',e=>{const it=e.target.closest('.sl-it');if(!it)return;const x=SL.find(y=>y.sku===it.dataset.s);if(!x)return;
if(e.target.closest('.sl-rm')){SL=SL.filter(y=>y!==x);slSave();slPaint();slSay('Removed');}});
['#slCo','#slOc'].forEach(s=>slq(s).addEventListener('input',slUpd));
slq('#slClear').onclick=()=>{SL=[];slSave();slPaint();slSay('Shortlist cleared')};
slq('#slCopy').onclick=async()=>{const m=slMsg(),b=slq('#slCopy');try{await navigator.clipboard.writeText(m)}catch(e){const t=document.createElement('textarea');t.value=m;document.body.appendChild(t);t.select();try{document.execCommand('copy')}catch(_){}t.remove()}b.textContent='Copied ✓';setTimeout(()=>b.textContent='Copy message',1600)};
slq('#slPop').onclick=()=>{if(typeof curP!=='undefined')slToggle(slq('#slPop'),curP)};
slPaint();if(SL.length)slq('#slTray').classList.add('show');
