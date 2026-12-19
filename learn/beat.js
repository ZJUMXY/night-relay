(()=>{
'use strict';
const root=document.getElementById('fsBeat');
if(!root)return;
const $=v=>root.querySelector('#fsb'+v),all=s=>Array.from(root.querySelectorAll(s));
const samples=["audio/kick.pcm", "audio/snare.pcm", "audio/hat-soft.pcm", "audio/hat-hard.pcm"];
const names=['底鼓','军鼓','踩镲'],eng=['Kick','Snare','Hi-hat'],colors=['#ff835c','#83caff','#7fdbba'];
const target=[[1,11],[5,13],[1,3,5,7,9,11,13,15]];
const scenes=[[[],[],[]],[target[0],[],[]],[target[0],target[1],[]],target,[[1,5,9,13],target[1],target[2]]];
const tips=['从底鼓开始。先点第 1 格和第 11 格，再加军鼓。','现在只有底鼓。第 11 格在第 3 拍的后半拍，听听第二下怎样把节奏往前推。','军鼓稳住第 2、4 拍。继续点「加踩镲」，听节奏怎样变得紧凑。','这就是要练的一小节。踩镲一轻一重。试试去掉其中一个音，再把它加回来。','每一拍都踩底鼓。这是小练习第 25–28 小节的变化。切回「加踩镲」听普通鼓点。'];
const grid=[[],[],[]],pads=[[],[],[]],ticks=[],sr=44100;
let bpm=174,ctx,master,playing=false,busy=false,current=null,tap=null,raf=0,offset=0,start=0,lit=-1,token=0,checked=false;
const shots=[];
const is=(e,n,v)=>e.setAttribute(n,String(v));
const say=(s,ok=false)=>{$('Status').textContent=s;$('Status').classList.toggle('fsbOk',ok)};
const make=(p,t,c,msg='')=>{const e=document.createElement(t);e.className='fsb'+c;e.textContent=msg;p.append(e);return e};
let loading=null;
function loadSamples(){
 if(loading)return loading;
 loading=Promise.all(samples.map(async path=>{
   const req=await fetch(path);
   if(!req.ok)throw Error('鼓组音频暂时无法载入');
   const data=await req.arrayBuffer();
   if(!data.byteLength||data.byteLength%4)throw Error('音频格式错误');
   return new Int16Array(data);
 })).catch(err=>{loading=null;throw err});
 return loading;
}
document.addEventListener('fs-beat-load',()=>loadSamples().catch(()=>{}));
async function ready(){
 // AudioContext must be created and resumed from the original tap for Safari.
 if(!ctx){
  ctx=new (window.AudioContext||window.webkitAudioContext)();
  master=ctx.createGain();master.gain.value=.78;master.connect(ctx.destination);
 }
 const awake=ctx.resume();
 const [data]=await Promise.all([loadSamples(),awake]);
 if(shots.length)return;
 for(const a of data){
  const b=ctx.createBuffer(2,a.length/2,sr);
  for(let c=0;c<2;c++){const x=b.getChannelData(c);for(let i=0;i<x.length;i++)x[i]=a[i*2+c]/32768}
  shots.push(b)
 }
}

const frames=s=>Math.round(s*sr*60/bpm/4),len=()=>frames(16)/sr;
const sample=(r,i)=>shots[r===2&&i%4===2?3:r];
function mix(){
 const b=ctx.createBuffer(2,frames(16),sr);
 for(let r=0;r<3;r++)for(let i=0;i<16;i++)if(grid[r][i]){
  const sound=sample(r,i),at=frames(i);
  for(let c=0;c<2;c++){
   const d=b.getChannelData(c),x=sound.getChannelData(c);
   for(let k=0;k<x.length;k++)d[(at+k)%d.length]+=x[k];
  }
 }
 let peak=1;
 for(let c=0;c<2;c++){
  const x=b.getChannelData(c);
  for(let i=0;i<x.length;i++)peak=Math.max(peak,Math.abs(x[i]));
 }
 if(peak>1)for(let c=0;c<2;c++){
  const x=b.getChannelData(c);
  for(let i=0;i<x.length;i++)x[i]/=peak;
 }
 return b;
}
function release(){
 const active=current||tap;if(!active)return;
 const {src,g}=active,t=ctx.currentTime;
 g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,.003);
 src.stop(t+.021);current=tap=null;
}
function source(buffer,loop,at,o=0){
 const src=ctx.createBufferSource(),g=ctx.createGain();
 src.buffer=buffer;src.loop=loop;src.connect(g);g.connect(master);
 if(loop){g.gain.value=0;g.gain.setTargetAtTime(1,at,.001)}
 src.onended=()=>{if(tap&&tap.src===src)tap=null;src.disconnect();g.disconnect()};
 src.start(at,o);return {src,g}
}
function position(){return playing?(offset+Math.max(0,ctx.currentTime-start))%len():offset}
function launch(fraction){
 release();offset=fraction*len();start=ctx.currentTime+.009;
 current=source(mix(),true,start,offset);
}
function refresh(){
 is($('Play'),'aria-pressed',playing);$('Action').textContent=playing?'暂停':'播放';$('Symbol').textContent=playing?'Ⅱ':'▶';
 for(const e of all('[data-fsb-speed]'))is(e,'aria-pressed',+e.dataset.fsbSpeed===bpm);
 for(const e of all('[data-fsb-mode]')){
  const seq=scenes[+e.dataset.fsbMode];is(e,'aria-pressed',grid.every((row,r)=>row.every((x,i)=>x===seq[r].includes(i+1))));
 }
 for(let r=0;r<3;r++)for(let i=0;i<16;i++){
  const b=pads[r][i],v=grid[r][i],good=target[r].includes(i+1);
  is(b,'aria-pressed',v);b.classList.toggle('fsbMiss',checked&&good&&!v);b.classList.toggle('fsbExtra',checked&&!good&&v);
  b.title=names[r]+'第 '+(i+1)+' 格 · '+(v?'点按去掉':'点按添加');is(b,'aria-label',b.title)
 }
}
function check(){
 checked=true;let missed=0,extra=0,hint='';
 for(let r=0;r<3;r++)for(let i=0;i<16;i++)if(grid[r][i]!==target[r].includes(i+1)){
  const unwanted=grid[r][i];if(unwanted)extra++;else missed++;
  if(!hint)hint='先'+(unwanted?'去掉':'补上')+names[r]+'第 '+(i+1)+' 格。'
 }
 refresh();
 if(!missed&&!extra)say('拼对了！底鼓 2 下，军鼓 2 下，踩镲 8 下。把这个排法搬到 Logic 的钢琴卷帘里。',true);
 else say(hint+(missed?' 「+」要补 '+missed+' 格。':'')+(extra?' 「×」要去掉 '+extra+' 格。':''));
}
function light(i){
 if(lit===i)return;
 for(let j=0;j<16;j++){
  ticks[j].classList.toggle('fsbNow',i===j);for(const p of pads)p[j].classList.toggle('fsbNow',i===j)
 }
 lit=i
}
function tick(){if(playing){light(Math.floor(position()/len()*16));raf=requestAnimationFrame(tick)}}
function stop(reset){
 token++;busy=false;if(playing)offset=position();
 if(reset)offset=0;playing=false;release();cancelAnimationFrame(raf);light(-1);refresh()
}
const announce=()=>document.dispatchEvent(new Event('fs-beat-start'));
const fail=()=>say('声音无法播放。请检查网络和设备音量，再点一次播放。');
async function toggle(){
 if(playing||busy){stop(false);return}
 announce();const n=++token;busy=true;
 try{await ready();if(n!==token)return;launch(offset/len());playing=true;refresh();tick()}
 catch(err){if(n===token){stop(true);fail()}}finally{if(n===token)busy=false}
}
async function edit(r,i){
 grid[r][i]=!grid[r][i];
 if(checked)check();else{refresh();say(names[r]+'第 '+(i+1)+' 格已'+(grid[r][i]?'加上。':'去掉。')+'点「检查我的鼓点」看哪里需要调整。')}
 if(playing){launch(position()/len());return}
 if(!grid[r][i]||busy)return;
 announce();const n=token;
 try{await ready();if(n===token&&!playing&&grid[r][i]){release();tap=source(sample(r,i),false,ctx.currentTime)}}
 catch(err){if(n===token)fail()}
}
function scene(n){
 for(let r=0;r<3;r++)for(let i=0;i<16;i++)grid[r][i]=scenes[n][r].includes(i+1);
 checked=false;offset=0;
 if(n===0)stop(true);else if(playing)launch(0);
 say(tips[n]);refresh()
}
for(let h=0;h<2;h++){
 const p=make($('Grid'),'div','Half');
 make(p,'span','Label fsbHeading','拍子');
 for(let k=0;k<2;k++)make(p,'span','Beat','第 '+(1+h*2+k)+' 拍');
 make(p,'span','Label fsbHeading','格子');
 for(let j=0;j<8;j++)ticks.push(make(p,'span','Tick'+(j%4?'':' fsbFirst'),String(8*h+j+1)));
 for(let r=0;r<3;r++){
  const a=make(p,'span','Label',names[r]);make(a,'small','En',eng[r]);
  for(let j=0;j<8;j++){
   const i=8*h+j,b=make(p,'button','Pad'+(j%4?'':' fsbFirst'));
   b.type='button';b.style.setProperty('--fsb-color',colors[r]);pads[r][i]=b;
   b.addEventListener('click',()=>edit(r,i));
  }
 }
}
$('Play').addEventListener('click',toggle);
$('Check').addEventListener('click',check);
for(const e of all('[data-fsb-mode]'))e.addEventListener('click',()=>scene(+e.dataset.fsbMode));
for(const e of all('[data-fsb-speed]'))e.addEventListener('click',()=>{
 const f=position()/len();bpm=+e.dataset.fsbSpeed;offset=len()*f;if(playing)launch(f);refresh();
});
document.addEventListener('fs-stop',()=>stop(true));
scene(1)
})();
