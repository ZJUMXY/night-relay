(()=>{
'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const units=all('.unit'), tabs=all('[data-step]'),players=all('[data-listen]'),route=$('#route');
const pic=$('#pic'),view=$('.bigview'),resume=$('#resume'),done=new Set();
const progressKey='NR_first_track_01', lastKey='NR_first_track_last';
let n=0,previous=0;
try{
 const completed=JSON.parse(localStorage.getItem(progressKey)||'[]');
 for(const v of completed)if(Number.isInteger(v)&&v>=0&&v<units.length)done.add(v);
 const k=Number(localStorage.getItem(lastKey));
 if(Number.isInteger(k)&&k>0&&k<units.length)previous=k;
}catch(e){}
function hush(except){
 for(const p of players)if(p!==except&&!p.paused)p.pause();
}
document.addEventListener('fs-beat-start',()=>hush(null));
function stop(){hush(null);document.dispatchEvent(new Event('fs-stop'))}
function clearMenu(){route.classList.remove('open');$('#fold').setAttribute('aria-expanded','false')}
function update(){
 tabs.forEach((t,i)=>{
  t.setAttribute('aria-current',i===n?'step':'false');t.classList.toggle('done',done.has(i))
 });
 const k=Array.from(done).filter(v=>v>0).length;
 $('#status').textContent=k+' / 10';
 $('.meter i').style.width=10*k+'%';
 $('#fold span').textContent=tabs[n].textContent.trim();
 $('#fin').hidden=!done.has(10)||n!==10;
 resume.hidden=previous===0||n!==0;
 if(previous>0)resume.textContent='接着学　'+tabs[previous].textContent.trim()+' →';
}
function chapter(){
 const match=/^#step-(10|[0-9])$/.exec(location.hash);return match?Number(match[1]):0;
}
function show(i,focus=true,navigate=true){
 stop();n=Math.max(0,Math.min(units.length-1,i));
 if(pic.open)pic.close();
 units.forEach((u,j)=>{u.hidden=j!==n});
 for(const media of units[n].querySelectorAll('[data-src]')){
  if(!media.getAttribute('src'))media.src=media.dataset.src;
 }
 if(n===3)document.dispatchEvent(new Event('fs-beat-load'));
 if(n>0){
  previous=n;
  try{ localStorage.setItem(lastKey,n) }catch(e){}
 }
 if(navigate&&location.hash!=='#step-'+n){
  try{history.pushState(null,'','#step-'+n)}catch(e){location.hash='step-'+n}
 }
 clearMenu();update();
 if(focus){window.scrollTo(0,0);$('#title'+n).focus({preventScroll:true})}
}
tabs.forEach((t,i)=>t.addEventListener('click',()=>show(i)));
resume.addEventListener('click',()=>show(previous));
all('[data-back]').forEach(b=>b.addEventListener('click',()=>show(n-1)));
all('[data-next]').forEach(b=>b.addEventListener('click',()=>{
 done.add(n);
 try{localStorage.setItem(progressKey,JSON.stringify([...done]))}catch(e){}
 if(n<units.length-1)show(n+1);
 else{update();$('#fin').scrollIntoView({block:'center'})}
}));
$('#fold').addEventListener('click',()=>{
 const isOpen=route.classList.toggle('open');
 $('#fold').setAttribute('aria-expanded',String(isOpen));
 if(isOpen)$('#side').scrollTop=Math.max(0,tabs[n].offsetTop-90)
});
document.addEventListener('click',e=>{if(!route.contains(e.target))clearMenu()});
for(const p of players){
 p.addEventListener('play',()=>{hush(p);document.dispatchEvent(new Event('fs-stop'))});
 p.addEventListener('error',()=>{
  if(!p.getAttribute('src')||p.parentElement.querySelector('.loadfail'))return;
  const retry=document.createElement('button');retry.className='loadfail';retry.textContent='重新载入试听';
  retry.addEventListener('click',()=>{retry.remove();p.load();p.play().catch(()=>{})});
  p.parentElement.append(retry);
 });
}
const track=$('#unit8 audio[data-listen="Mix"]'),cues=all('[data-bar]');
let requested=0;
for(const b of cues)b.addEventListener('click',async()=>{
 const start=(+b.dataset.bar-1)*240/174,k=++requested;
 $('#jumpErr').hidden=true;
 try{
  if(track.readyState)track.currentTime=start;
  else track.addEventListener('loadedmetadata',()=>{if(k===requested)track.currentTime=start},{once:true});
  await track.play();
 }catch(e){if(e.name!=='AbortError')$('#jumpErr').hidden=false}
});
track.addEventListener('timeupdate',()=>cues.forEach((b,i)=>{
 const bar=1+track.currentTime*174/240;b.setAttribute('aria-current',String(bar>=+b.dataset.bar&&(!cues[i+1]||bar<+cues[i+1].dataset.bar)));
}));
function toggleZoom(ev){
 const shot=view.querySelector('.shot');
 if(!shot)return;
 const bounds=shot.getBoundingClientRect();
 const x=ev&&ev.clientX?(ev.clientX-bounds.left)/bounds.width:.5;
 const y=ev&&ev.clientY?(ev.clientY-bounds.top)/bounds.height:.5;
 const bigger=pic.classList.toggle('zoom');
 $('#zoom').textContent=bigger?'适应窗口':'原尺寸';
 view.scrollTo(0,0);
 if(bigger){
  const r=shot.getBoundingClientRect(),v=view.getBoundingClientRect();
  view.scrollTo(r.left-v.left+r.width*x-v.width*.5,r.top-v.top+r.height*y-v.height*.5);
 }
}
for(const b of all('figure.photo .shot'))b.addEventListener('click',()=>{
 const f=b.querySelector('img');
 if(typeof pic.showModal!=='function'){window.open(f.src,'_blank','noopener');return}
 const x=b.cloneNode(true);
 x.setAttribute('aria-label','切换至图片原尺寸');x.querySelector('img').loading='eager';
 view.replaceChildren(x);$('#legend').textContent=f.alt;
 pic.classList.remove('zoom');$('#zoom').textContent='原尺寸';
 x.addEventListener('click',e=>toggleZoom(e));pic.showModal();view.scrollTo(0,0);
});
$('#zoom').addEventListener('click',()=>toggleZoom());
$('#close').addEventListener('click',()=>pic.close());
pic.addEventListener('click',e=>{if(e.target===pic)pic.close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')clearMenu()});
if('scrollRestoration' in history)history.scrollRestoration='manual';
function fromUrl(){const i=chapter();if(i!==n)show(i,true,false)}
window.addEventListener('popstate',fromUrl);
window.addEventListener('hashchange',fromUrl);
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
show(chapter(),false,false);
})();
