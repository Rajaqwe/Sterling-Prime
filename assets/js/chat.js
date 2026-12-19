(function(){
var WA='919054935136',log=document.getElementById('log'),box=document.getElementById('box'),foot=document.getElementById('foot'),inp=document.getElementById('in'),err=document.getElementById('err');
var D={},cur=0,started=false,wait=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
var QTY=['30 - 50','50 - 100','101 - 250','251 - 500','500+'];
var BUD=['Under Rs 100','Under Rs 250','Under Rs 500','Under Rs 1000','Under Rs 1500','Under Rs 2000','Under Rs 3000','Under Rs 5000'];
var email=function(v){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)};
var phone=function(v){return v.replace(/\D/g,'').length>=10};
var S=[
{say:['Hi there! How are you doing?','Looking for trending corporate gift options within your budget? \uD83C\uDF81'],cta:"Yes, let's go"},
{say:['To shortlist the right ones, I need a few quick details \uD83D\uDE42','How many gifts are you planning to order?'],opts:QTY,key:'Quantity'},
{say:["What's your budget per gift?"],opts:BUD,key:'Budget per person'},
{say:['Which email should I send the options to?'],text:'Your email id',ok:email,bad:'Please enter a valid email address.',key:'Email'},
{say:['Could I have your phone number? (Promise, no spam \uD83D\uDE4F)'],text:'Type your answer...',ok:phone,bad:'Please enter a valid phone number.',key:'Phone'},
{say:['Thanks! Anything else to add about your requirement? E.g. gifting occasion, product preferences, delivery timeline.'],text:'Type your answer...',ok:function(){return true},key:'Notes'},
{say:["Thanks! I've noted everything. Tap below and we'll share your catalogue and curated options on WhatsApp."],end:true}
];
function down(){log.scrollTop=log.scrollHeight}
function row(cls,html){var r=document.createElement('div');r.className='row '+cls;r.innerHTML=html;log.appendChild(r);down();return r}
function me(t){var r=row('me','<div class="b"></div>');r.firstChild.textContent=t;down()}
async function say(lines){var b;for(var k=0;k<lines.length;k++){var r=row('',(k?'<div class="sp"></div>':'<div class="av"><img src="assets/chat/aanya-profile.jpg" alt="Aanya" onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'https://mysterling.in/assets/chat/aanya-profile.jpg\'}else{this.style.display=\'none\'}"></div>')+'<div class="b"><span class="dots"><span></span><span></span><span></span></span></div>');await wait(k?900:1300);b=r.lastChild;b.textContent=lines[k];down();if(k<lines.length-1)await wait(300)}return b}
async function run(n){
cur=n;var s=S[n],b=await say(s.say);
if(s.cta){var btn=document.createElement('button');btn.className='o';btn.textContent=s.cta;b.appendChild(btn);var nt=document.createElement('div');nt.className='note';nt.textContent='By clicking above you accept our Privacy Policy';b.appendChild(nt);down();btn.onclick=function(){btn.disabled=true;me(s.cta);run(n+1)}}
else if(s.opts){var w=document.createElement('div');w.className='opts';s.opts.forEach(function(o){var x=document.createElement('button');x.className='o';x.textContent=o;x.onclick=function(){w.remove();me(o);D[s.key]=o;run(n+1)};w.appendChild(x)});log.appendChild(w);down()}
else if(s.text){inp.placeholder=s.text;inp.value='';err.textContent='';foot.classList.add('on');down();setTimeout(down,60);setTimeout(down,400);inp.focus({preventScroll:true})}
else{var a=document.createElement('a');a.className='o';a.target='_blank';a.rel='noopener';a.textContent='Get catalogue on WhatsApp';var m="Hi Sterling Prime, I'd like corporate gift options.\n"+Object.keys(D).map(function(k){return k+': '+D[k]}).join('\n');a.href='https://wa.me/'+WA+'?text='+encodeURIComponent(m);b.appendChild(a);down()}
}
document.getElementById('f').onsubmit=function(e){e.preventDefault();var s=S[cur],v=inp.value.trim();
if(!s.ok(v)){err.textContent=s.bad;down();return}
foot.classList.remove('on');me(v||'Nothing more');D[s.key]=v||'Nothing more';run(cur+1)};
var tz=document.getElementById('tz'),tzGone=false,tzT;
function showTz(){if(!tzGone&&!box.classList.contains('open'))tz.classList.add('on')}
function open(){clearTimeout(tzT);tz.classList.remove('on');box.classList.add('open');document.getElementById('fab').style.display='none';if(!started){started=true;run(0)}}
function close(){box.classList.remove('open');document.getElementById('fab').style.display='flex';tzT=setTimeout(showTz,1200)}
tz.onclick=function(e){if(e.target.id==='tzx'){tzGone=true;tz.classList.remove('on');return}open()};
tz.onkeydown=function(e){if(e.key==='Enter')open()};
document.getElementById('fab').onclick=open;document.getElementById('x').onclick=close;
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&box.classList.contains('open'))close()});
tzT=setTimeout(showTz,1200);
})();
