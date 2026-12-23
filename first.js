(()=>{
'use strict';

const norm=s=>String(s||'').normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase();
// Search the most common form from every group before trying the alternatives.
const phraseGroups=[
 ['আসসালামু আলাইকুম','আসসালামুয়ালাইকুম','আসসালামুআলাইকুম'],
 ['Assalamu Alaikum','Assalamualaikum','Assalam Alaikum'],
 ['ওয়ালাইকুম আসসালাম','ওয়ালাইকুম সালাম','ওয়ালাইকুমুস সালাম'],
 ['Wa Alaikum Assalam','Walaikum Assalam','Walaikum Salam'],
 ['Good Morning','Goodmorning','Gud Morning'],
 ['গুড মর্নিং','গুডমর্নিং','শুভ সকাল'],
 ['Good Night','Goodnight','Gud Night'],
 ['গুড নাইট','গুডনাইট','শুভ রাত্রি'],
 ['আল্লাহ হাফেজ','আল্লাহ হাফিজ','আল্লাহ্ হাফেজ'],
 ['Allah Hafez','Allah Hafiz','Allah Hafej'],
 ['কেমন আছো','কেমন আছ','কেমন আছেন'],
 ['Kemon acho','Kemon aso','Kmn acho'],
 ['কি করো','কী করো','কি কর'],
 ['Ki koro','Ki koros','Ki korcho'],
 ['ভালো থেকো','ভাল থেকো','ভালো থাকবেন'],
 ['Bhalo theko','Valo theko','Valo thaiko']
];
const variants=Array.from({length:Math.max(...phraseGroups.map(g=>g.length))},(_,i)=>
 phraseGroups.map(g=>g[i]).filter(Boolean)).flat();
const phrases=[...new Map(variants.map(s=>[norm(s),s])).values()];
function parseStamp(label){
 const m=norm(label).match(/message sent (january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2}), (20\d\d), (\d{1,2}):(\d\d) ?(am|pm)/);
 if(!m)return null;
 const month='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[1].slice(0,3));
 return +new Date(+m[3],month,+m[2],+m[4]%12+(m[6]==='pm'?12:0),+m[5]);
}
function rank(list){return list.filter(x=>Number.isFinite(x.time)).sort((a,b)=>a.time-b.time)}
function ageDays(s){
 const m=norm(s).match(/^(\d+)\s*(min|mo|h|d|w|y|m)$/);
 return m?+m[1]*({min:1/1440,m:1/1440,h:1/24,d:1,w:7,mo:30,y:365}[m[2]]):0
}
if(globalThis.firstChat){globalThis.firstChat();return}
const path=()=>location.pathname.replace(/\/$/,'');
const thread=path();
const host=document.createElement('div');
host.style.cssText='all:initial!important;position:fixed!important;bottom:16px!important;left:16px!important;z-index:2147483647!important';
const root=host.attachShadow({mode:'closed'});
root.innerHTML=`<style>section{background:#10253a;color:#edf6ff;border:1px solid #36536c;border-radius:16px;width:min(285px,80vw);box-shadow:0 5px 20px #0004;font:14px/1.5 system-ui;padding:15px}header{display:flex;align-items:center;gap:6px}b{color:#64edd4;flex:1;font-size:16px}button{background:#274660;color:white;border:0;border-radius:8px;padding:7px;cursor:pointer}progress{width:100%;accent-color:#48ddba;height:6px}p{margin:9px 0}small{color:#bed6ea;white-space:pre-line}</style><section><header><b>⇈ FirstChat 4.2</b><button id="pause">Pause</button><button id="close">Stop</button></header><progress max="${phrases.length}" value="0"></progress><p role="status"></p><small></small><div><button id="jump" hidden>Jump now</button></div></section>`;
document.documentElement.append(host);
const $=s=>root.querySelector(s);
let stopped=false,paused=false,skipRemaining=false,found=[],done=0,steps=0;
function stop(){stopped=true;clearInterval(guard);host.remove();delete globalThis.firstChat}
const guard=setInterval(()=>{if(path()!==thread||!host.isConnected)stop()},400);
globalThis.firstChat=$('#close').onclick=stop;
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'Resume':'Pause'};
$('#jump').onclick=()=>{
 skipRemaining=true;
 $('#jump').hidden=true;
};
function check(){if(stopped||path()!==thread)throw Error('changed')}
async function wait(ms){do{await new Promise(r=>setTimeout(r,ms));check();ms=250}while(paused)}
const fmt=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
function show(msg){
 check();$('p').textContent=msg;$('progress').value=done;
 const best=rank(found)[0];
 $('#jump').hidden=!best||skipRemaining||done>=phrases.length;
 $('small').textContent=done+'/'+phrases.length+' সার্চ • '+found.length+' তারিখ পাওয়া গেছে'+(best?'\nসার্চের ফল • '+best.word+'\n'+(best.exact?'':'≈ ')+fmt(best.time):'')+(steps?'\nস্ক্রল ধাপ '+steps:'');
}
function finish(msg){show(msg);$('#jump').hidden=true;$('#pause').hidden=true;$('#close').textContent='Close'}
const all=(s,r=document)=>Array.from(r.querySelectorAll(s));
const rect=e=>e.getBoundingClientRect();
function visible(e){
 if(!e?.isConnected)return false;
 const r=rect(e);return r.width>0&&r.height>0&&r.top<innerHeight&&r.bottom>0&&r.left<innerWidth&&r.right>0&&getComputedStyle(e).visibility!=='hidden'
}
const log=()=>all('[role=log]').find(e=>visible(e)&&rect(e).width>200&&rect(e).height>100);
const field=()=>all('input[placeholder="Search in conversation"],input[aria-label="Search in conversation"]').find(visible);
const button=name=>all('[role=button],button').find(e=>visible(e)&&!e.closest('[role=log],nav,[role=navigation],[role=row]')&&(e.getAttribute('aria-label')||e.innerText||'').trim()===name&&(name!=='Search'||rect(e).left>innerWidth*.52));
async function until(fn,n=12){for(let i=0;i<n;i++){let v=fn();if(v)return v;await wait(250)}return null}
async function prepare(){
 if(field())return true;
 if(!button('Search')){
  const info=button('Conversation information');
  if(!info)return false;
  info.click();await until(()=>button('Search'));
 }
 const b=button('Search');if(!b)return false;
 b.click();return !!await until(field)
}
function change(f,value){
 check();
 if(f!==field()||f.closest('[contenteditable=true]'))throw Error('search');
 f.focus({preventScroll:true});
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(f,value);
 f.dispatchEvent(new Event('input',{bubbles:true}))
}
function rows(word){
 const f=field();if(!f||norm(f.value)!==norm(word))return [];
 const b=rect(f);
 const set=new Set();
 for(const ab of all('abbr')){
  const e=ab.closest('[role=button]');if(!e||e.closest('[role=log],nav,[role=navigation],a')||e.querySelector('input'))continue;
  const r=rect(e);
  if(r.width<105||r.height<24||r.height>220||r.right<b.left||r.left>b.right||r.left<b.left-135||!norm(e.innerText).includes(norm(word)))continue;
  set.add(e)
 }
 return [...set]
}
function scroller(e){return e.clientHeight>80&&e.scrollHeight>e.clientHeight+1&&/auto|scroll/.test(getComputedStyle(e).overflowY)}
function listPane(e){for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement)if(scroller(p)&&!p.contains(field())&&!p.querySelector('[role=log]'))return p}
function transcript(){
 const l=log();if(!l)return null;
 return [l,...all('div',l)].filter(e=>e.clientWidth>180&&e.clientHeight>100&&scroller(e)).sort((a,b)=>b.clientHeight-a.clientHeight)[0]
}
function visibleTimes(word){
 const l=log();if(!l)return [];
 const b=rect(l),out=[];
 for(const e of all('[aria-label*="Message sent"]',l)){
  const r=rect(e);
  if(!r.height||r.bottom<=b.top||r.top>=b.bottom)continue;
  const label=e.getAttribute('aria-label'),time=parseStamp(label);
  if(time==null)continue;
  const hit=norm(e.innerText).includes(norm(word));
  out.push({time,hit,dist:Math.abs((r.top+r.bottom-b.top-b.bottom)/2)})
 }
 return out.sort((a,b)=>Number(b.hit)-Number(a.hit)||a.dist-b.dist)
}
async function lookup(word){
 if(!await prepare())return null;
 let f=field();change(f,'');await wait(450);
 f=field();if(!f)return null;
 change(f,word);await wait(400);
 if(f!==field()||f.value!==word)return null;
 for(const type of ['keydown','keyup'])f.dispatchEvent(new KeyboardEvent(type,{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));
 await wait(1300);
 let list=await until(()=>{const a=rows(word);return a.length?a:null},14);
 if(!list)return null;
 let last='',stable=0;
 for(let pass=0;pass<350;pass++){
  const tail=list.at(-1),p=listPane(tail);
  const sig=[list.length,p?.scrollHeight,tail.innerText].join('|');
  stable=sig===last?stable+1:0;last=sig;
  show(word+' • '+list.length+'টি ফল দেখা যাচ্ছে');
  if(stable>=(p?7:4))break;
  if(p){
   if(stable===4){p.scrollTop=Math.max(0,p.scrollHeight-p.clientHeight-350);await wait(300)}
   p.scrollTop=p.scrollHeight
  }
  await wait(650);
  list=rows(word);if(!list.length)return null
 }
 return list.at(-1)
}
async function jump(word,row,expected){
 const age=ageDays(row.querySelector('abbr')?.innerText);
 const snapshot=norm(row.innerText);
 for(let attempt=0;attempt<2;attempt++){
  const e=rows(word).at(-1);
  if(!e||norm(e.innerText)!==snapshot)return null;
  e.scrollIntoView({block:'nearest',behavior:'instant'});await wait(350);
  if(!visible(e)||!e.isConnected||norm(e.innerText)!==snapshot)return null;
  show(word+' • চ্যাটে তারিখ যাচাই করছি…');
  const before=visibleTimes(word)[0]?.time;
  e.click();await wait(1800);
  let consecutive=0,prior=0;
  for(let j=0;j<18;j++){
   await wait(500);
   const times=visibleTimes(word);
   const exact=times.filter(x=>x.hit).sort((a,b)=>a.time-b.time);
   const t=exact[0]||times[0];if(!t)continue;
   const diff=(Date.now()-t.time)/86400000;
   if(age&&Math.abs(diff-age)>(age>=365?365:Math.max(9,age*.24)))continue;
   if(expected!=null&&Math.abs(t.time-expected)>86400000)continue;
   if(!t.hit&&t.time===before&&expected==null)continue;
   consecutive=Math.abs(t.time-prior)<3600000?consecutive+1:1;prior=t.time;
   if(consecutive>=3)return {word,time:t.time,exact:t.hit}
  }
 }
 return null
}
function historyStart(l,p,top){
 if(!l||Math.abs(p.scrollTop-top)>2||l.querySelector('[aria-busy=true],[role=progressbar]'))return null;
 const first=l.querySelector('[aria-label*="Message sent"]');
 if(!first)return null;
 const time=parseStamp(first.getAttribute('aria-label'));
 if(time==null)return null;
 const bounds=rect(l),r=rect(first);
 if(r.top<=bounds.top||r.top>=bounds.bottom)return null;
 const head=norm(l.innerText.slice(0,360));
 const index=head.indexOf('messages and calls are secured with end-to-end encryption');
 if(index<0||index>150)return null;
 const avatar=all('img',l).some(el=>{
  const b=rect(el);
  return b.width>=46&&b.height>=46&&b.top>=bounds.top-2&&b.bottom<=r.top&&
   Math.abs((b.left+b.right-bounds.left-bounds.right)/2)<bounds.width*.16;
 });
 return avatar?time:null;
}
async function climb(){
 let p=await until(transcript,20);
 if(!p)return finish('মেসেজের স্ক্রল বক্স পাওয়া যায়নি।');
 let prev='',idle=0,headerCount=0,headerTime=null;
 while(true){
  check();if(!visible(p))p=await until(transcript);
  if(!p)return finish('চ্যাটের বিন্যাস বদলেছে।');
  const l=log(),first=l?.querySelector('[aria-label*="Message sent"]');
  const key=p.scrollHeight+'|'+(first?.getAttribute('aria-label')||'').slice(0,80);
  idle=key===prev?idle+1:0;prev=key;
  const top=getComputedStyle(p).flexDirection==='column-reverse'?p.clientHeight-p.scrollHeight:0;
  const stamp=historyStart(l,p,top);
  headerCount=stamp!==null&&stamp===headerTime&&idle?headerCount+1:0;
  headerTime=stamp;
  if(headerCount>=8){
   p.scrollTop=top;
   return finish('এই ব্রাউজারে দেখা চ্যাটের শুরু • '+fmt(stamp)+'। এর আগের ইতিহাস এখানে দেখা যাচ্ছে না।');
  }
  if(Math.abs(p.scrollTop-top)>3)steps++;
  p.scrollTop=top;
  if(idle>=80)return finish('আর মেসেজ লোড হয়নি। চ্যাটের শুরুর চিহ্ন নিশ্চিত করা যায়নি।');
  const ts=visibleTimes('')[0]?.time;
  show((stamp!==null?'চ্যাটের শুরু যাচাই করছি…':'আগের মেসেজ লোড করছি…')+(ts?' '+fmt(ts):''));
  if(idle&&idle%12===0){p.scrollTop=top+Math.min(360,p.clientHeight*.65);await wait(300);p.scrollTop=top}
  await wait(750)
 }
}
async function run(){
 show('Messenger-এর সার্চ খুঁজছি…');
 if(!await until(log,15))return finish('পূর্ণ চ্যাট খুলে আবার চালাও।');
 if(!await prepare())return finish('Search in conversation পাওয়া যায়নি। ইংরেজি Messenger ওয়েব প্রয়োজন।');
 for(const word of phrases){
  if(skipRemaining)break;
  show('সার্চ করছি • '+word);
  const row=await lookup(word);
  if(row){const hit=await jump(word,row);if(hit)found.push(hit)}
  done++;show('তারিখ তুলনা করছি…');await wait(350)
 }
 skipRemaining=true;
 for(const item of rank(found)){
  const row=await lookup(item.word);
  if(row&&await jump(item.word,row,item.time)){
   await climb();return
  }
 }
 finish('পুরোনো মেসেজের তারিখ যাচাই করা যায়নি। জাম্প থামানো হয়েছে।')
}
run().catch(()=>{if(!stopped&&path()===thread)finish('সার্চ বা চ্যাটের বিন্যাস বদলেছে। আবার চেষ্টা করো।')});
})();
