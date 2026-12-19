(()=>{
 'use strict';
 const $=s=>document.querySelector(s),a=$('#music'),slider=$('#time'),switches=[...document.querySelectorAll('[data-track]')];
 let k=0;
 const titles=['练习曲','完整版'],src=['learn/audio/mix.m4a','studio/audio/full.m4a'],lengths=[32,112].map(n=>n*240/174);
 function resume(){
   try{
     const n=Number(localStorage.getItem('NR_first_track_last'));
     const done=JSON.parse(localStorage.getItem('NR_first_track_01')||'[]').filter(x=>Number.isInteger(x)&&x>0&&x<=10);
     if(n>=1&&n<=10&&Number.isInteger(n)){
       $('#go').textContent='继续第 '+n+' 步';$('#status').textContent='已完成 '+done.length+' / 10';
       $('#start').href='learn/#step-'+n;
     }
   }catch{}
 }
 function format(value){return Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0')}
 function update(){
   const t=Math.min(a.currentTime||0,lengths[k]);
   $('#position').textContent=format(t);
   slider.value=t;slider.setAttribute('aria-valuetext',format(t));
   const n=t/lengths[k]*traces[k].length;
   [...$('#bars').children].forEach((b,i)=>b.classList.toggle('lit',i<n));
 }
 function paint(){
   $('#mark').setAttribute('d',a.paused?'M6 3 22 12 6 21Z':'M4 3H10V21H4ZM14 3H20V21H14Z');
   $('#play').setAttribute('aria-label',(a.paused?'播放':'暂停')+titles[k]);
 }
 function display(){
   const b=$('#bars'); b.replaceChildren();
   for(const value of traces[k]){const el=document.createElement('span');el.style.height=value+'%';b.append(el)}
   $('#end').textContent=format(lengths[k]);slider.max=lengths[k];
   switches.forEach((e,i)=>e.setAttribute('aria-pressed',String(k===i)));update();paint()
 }
 async function play(){
   $('#problem').hidden=true;
   try{if(a.error)a.load();await a.play()}catch(e){if(e.name!=='AbortError'){paint();$('#problem').textContent='试听未载入，请检查网络后重试。';$('#problem').hidden=false}}
 }
 $('#play').addEventListener('click',()=>a.paused?play():a.pause());
 switches.forEach((el,i)=>el.addEventListener('click',()=>{
   if(k===i)return;
   const playing=!a.paused;a.pause();k=i;a.src=src[i];$('#problem').hidden=true;display();if(playing)play();
 }));
 slider.addEventListener('input',()=>{
   const at=Number(slider.value),v=k;
   if(a.readyState){a.currentTime=at;update()}else{a.addEventListener('loadedmetadata',()=>{if(v===k){a.currentTime=at;update()}},{once:true});a.load()}
 });
 for(const ev of ['play','pause','ended','error'])a.addEventListener(ev,paint);
 a.addEventListener('timeupdate',update);window.addEventListener('pageshow',resume);
 window.addEventListener('pagehide',()=>a.pause());display();resume();
})();
