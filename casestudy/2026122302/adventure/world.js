'use strict';
const $ = s=>document.querySelector(s);
const modal=$('#modal'), stage=$('#stage'), camera=$('#camera'), world=$('#world');
const ctx=$('#actors').getContext('2d');
const storageKey='his-quest.2026122302.explore.v1';
const pad = n => String(n).padStart(2, '0');
const symbols = {
  sound:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 5q7 7 0 14',
  mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  shrink:'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6',
  help:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20 M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3v.1',
  deck:'M2 4h20M4 4v12h16V4m-8 12v5m-5 0 5-4 5 4M8 12l3-3 2 2 3-3',
  arrow:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',x:'M5 5 19 19M5 19 19 5',
  down:'M5 9l7 7 7-7',up:'M5 15l7-7 7 7',next:'M9 5l7 7-7 7',
  check:'M4 12l5 5 11-11', key:'M15 3h5v2h2v7h-2v2h-6l-3 3H8v3H5v2H2v-5l9-9V5h2V3h2m2 4v1h1',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  unlock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0m-4 8v2',
  reset:'M4 5v6h6M4.5 11a8 8 0 1 1 .8 5',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  bulb:'M9 18v-2a7 7 0 1 1 6 0v2zM10 22h4',
  map:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8-14v17',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  play:'M6 3l14 9-14 9z', clear:'M21 5H9l-7 7 7 7h12zM11 9l6 6m-6 0 6-6'
};
function icon(id) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${symbols[id]}"/></svg>`;
}
function button(action, text, symbol, cls = 'sub', more = '') {
  return `<button type="button" data-act="${action}" class="${cls}" ${more}>${symbol?icon(symbol):''}${text}</button>`;
}
const tool = (a,i,label) => button(a,'',i,'tool',`aria-label="${label}" title="${label}"`);

let audio;
function tone(type='press') {
  if (!saved.sound || !window.AudioContext) return;
  try {
    audio ||= new AudioContext();
    if(audio.state==='suspended') audio.resume().catch(()=>{});
    const tunes = {press:[540], off:[196,147], get:[523,659,784,1047], ok:[660,988], win:[392,523,659,784,659,784,1047]};
    tunes[type].forEach((f,i)=>{
      const osc=audio.createOscillator(), gain=audio.createGain();
      const t=audio.currentTime+i*.103, duration=type==='press'?.045:.16;
      osc.type='square'; osc.frequency.value=f;
      gain.gain.setValueAtTime(.025,t); gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t+duration);
    });
  } catch { /* 聲音裝置不可用時維持遊戲流程。 */ }
}

function note(i) {
  const [head,body,...parts]=room().slides[i];
  return `<div class="note"><div class="kicker">值班手冊　${pad(i+1)} / 03</div><h2>${head}</h2><p>${body}</p>
    <dl>${parts.map(s=>{const [t,d]=s.split('|');return `<div><dt>${t}</dt><dd>${d}</dd></div>`}).join('')}</dl></div>`;
}

// 同一對接點能從任一側開始接線。兩欄等高，座標依列數換算。
let contact=null;
function switchboard(p,a) {
  const colors=['#63edda','#ffc164','#c89bff','#61bbff'];
  const center=i=>100*(i+.5)/a.length;
  const paths=a.map((j,i)=>j===null?'':`<path d="M0 ${center(i)} C45 ${center(i)},55 ${center(j)},100 ${center(j)}" stroke="${colors[i]}" vector-effect="non-scaling-stroke"/>`).join('');
  function socket(name,i,side) {
    const active=contact?.side===side && contact.i===i;
    const source=side==='left'?i:a.indexOf(i);
    const linked=source>=0 && a[source]!==null;
    const match=linked?(side==='left'?p.targets[a[i]]:p.items[source]):'';
    const badge=source>=0?'ABCD'[source]:'·';
    return button(side,`<b>${badge}</b>${name}`,'','socket'+(linked?' linked':''),
      `data-i="${i}" style="--wire:${colors[source]||'#a1b0ce'}" aria-label="${name}，${linked?'已連接'+match:'未連接'}" aria-pressed="${active}"`);
  }
  return `<div class="patch">
    <div class="left">${p.items.map((s,i)=>socket(s,i,'left')).join('')}</div>
    <div class="lines"><svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" fill="none" stroke-width="3" aria-hidden="true">${paths}</svg></div>
    <div class="right">${p.targets.map((s,i)=>socket(s,i,'right')).join('')}</div>
    </div><small class="tip" role="status">${contact?'請點選'+(contact.side==='left'?'右':'左')+'側接點完成配線。':'左右各點一個接點。接錯時，重新配對即可。'}</small>`;
}
function connect(side,i){
  if(contact && contact.side!==side){
    const from=side==='left'?i:contact.i;
    const to=side==='right'?i:contact.i;
    const wires=scratch[lock], old=wires.indexOf(to);
    if(old>=0) wires[old]=null;
    wires[from]=to;
    contact=null;
  }else contact=contact?.i===i && contact.side===side?null:{side,i};
}
function controls(p) {
  const a=scratch[lock];
  if(p.type==='dial') return `<div class="dial"><strong>v</strong>${[0,1].map(i=>`<div>
    ${button('spin','','up','sub',`data-i="${i}" data-d="1" aria-label="增加${i?'個':'十'}位"`)}
    <output>${a[i]}</output>${button('spin','','down','sub',`data-i="${i}" data-d="-1" aria-label="減少${i?'個':'十'}位"`)}</div>`).join('')}</div>`;
  if(p.type==='wire') return switchboard(p,a);
  const order=p.type==='order';
  return `<div class="choices ${order?'order':''}">${p.items.map((v,i)=>{
    const position=a.indexOf(i),on=position>=0;
    return button('toggle',`<b>${on?(order?position+1:icon('check')):''}</b>${v}`,'','choice',`data-i="${i}" aria-pressed="${on}"`);
  }).join('')}</div><small class="tip">${order?'依序點選，再點一次可移除並重排。':'可複選，點亮符合條件的開關。'}</small>`;
}

function blank(p) {
  if(p.type==='wire') return p.items.map(()=>null);
  if(p.type==='dial') return p.start.split('').map(Number);
  return [];
}

// 所有座標以 480 × 270 場景中的腳底為準。家具的站位與可點擊範圍分開。
const hub=createFloor([25,75,455,253],[
 [25,75,68,79],[71,75,146,85],[334,75,408,85],[414,75,455,79],
 [25,101,78,163],[391,102,455,163],[25,203,136,253],[328,202,429,253],[430,224,455,253]
]);
const labs=[
  [117,139,136,76,406,116,358],
  [117,150,145,74,404,116,357],
  [94,166,163,67,413,125,372],
  [94,169,166,69,407,124,351],
  [96,131,130,66,415,105,377],
  [102,157,157,71,409,123,360]
].map(([edge,y1,y2,x1,x2,l,r])=>({
  floor:createFloor([56,edge,424,252],[[56,edge,l,y1],[r,edge,424,y2],[166,edge,314,edge+9]]),
  left:[x1,y1+12], right:[x2,y2+12], book:[240,edge+22]
}));
const routes=[
 ['驗證','切換','抽查'],['快取櫃','狀態櫃','整合層'],['常態','失敗','診斷'],
 ['先查','等待','再查'],['核身','驗名額','寫入'],['未填','已填','鎖定']
];
const routeNotes=[
 '發佈包通過檢查後才能上線，最後要從民眾入口確認。',
 '巡檢先查公開診次，再查排隊票，最後確認院內回條對照。',
 '按日誌層級由 L1 到 L3 走，最後一級要先核准。',
 '等過交易最長時間後再查，仍無法判定就交由人工處理。',
 '先確認身分，進入掛號交易後先檢查再寫入。',
 '跟著一位完成補填、再到櫃檯建檔的初診者走。'
];
const patterns=[[1,2,0],[2,0,1],[2,1,0],[1,0,2],[0,2,1],[1,2,0]];
const spots=[[110,96,110,35,'up'],[373,96,373,29,'up'],[89,151,48,97,'left'],
  [381,151,426,98,'right'],[96,193,96,245,'down'],[378,192,378,245,'down']];
const tiles=[[140,202],[240,169],[340,202]];
const init=()=>({read:0,power:0,mask:0,chip:false});
function restore(){
  const progress={list:rooms.map(init),sound:true,win:false};
  try{
    const data=JSON.parse(localStorage.getItem(storageKey));
    if(!data)return progress;
    progress.sound=data.sound!==false;
    data.list?.forEach((s,i)=>{
      if(!progress.list[i] || !s || ![s.read,s.power,s.mask].every(n=>Number.isInteger(n)&&n>=0&&n<=3))return;
      if((s.power && s.read!==3)||(s.mask && s.power!==3)||(s.chip && s.mask!==3))return;
      progress.list[i]={read:s.read,power:s.power,mask:s.mask,chip:s.chip===true};
    });
    progress.win=!!data.win && progress.list.every(s=>s.chip);
  }catch{}
  return progress;
}
let saved=restore(), persistent=true;
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{persistent=false;}
}
save();
let r=-1, lock=-1, scratch=[], page=0, code='', failed=false, info=false, pageMode='', returnToLock=false;
const room=()=>rooms[r], state=()=>saved.list[r], puzzle=()=>room().locks[lock];
const solved=i=>!!(state().mask & (1<<i)), count=()=>saved.list.filter(s=>s.chip).length;
const floor=()=>r<0?hub:labs[r].floor;
const hue=()=>room()?.color||'#50f4d7';
const pos={x:240,y:155,dir:'down'}, bot={x:262,y:153};
let points=[], path=[], goal=null, near=null, lastPad='', moving=false, lastFrame=0, lastStep=0;
const pressed=new Set();
let padDir='', noticeTimer=0, bursts=[];
const dist=p=>Math.hypot(pos.x-p.x,pos.y-p.y);
function marker(id,name,coords,color,hint='',kind='station'){
  const [x,y,lx,ly,dir='up']=coords;
  return {id,name,x,y,lx,ly,dir,color,hint,kind};
}
function stations(){
  if(r<0){
    const list=rooms.map((v,i)=>marker('room'+i,v.name,spots[i],v.color,saved.list[i].chip?'✓':pad(i+1)));
    list.push(marker('gate',saved.win?'已開啟':'最終大門',[240,88,240,45,'up'],'#ffd078',count()===6?'unlock':'lock'));
    return list;
  }
  const v=room(),s=state(),lab=labs[r];
  const list=[
    marker('book','值班手冊',[...lab.book,240,25],'#82ffb4','book'),
    marker('exit','回大廳',[240,246,240,256,'down'],'#e1f4ff','down')
  ];
  v.locks.forEach((p,i)=>{
    const coords=i?lab.right:lab.left;
    list.push(marker('lock'+i,p.name,[...coords,coords[0],r===2||r===3?63:33],s.power===3?v.color:'#c2cde3',solved(i)?'✓':s.power<3?'lock':i?'B':'A'));
  });
  if(s.read===3 && s.power<3){
    patterns[r].forEach((order,i)=>{
      const [x,y]=tiles[i];
      list.push(marker('pad'+order,routes[r][order],[x,y,x,y,'down'],order<s.power?'#70ffc7':'#ffd47c',order<s.power?'✓':'','plate'));
    });
  }
  if(s.mask===3&&!s.chip)list.push(marker('chip','通行晶片',[240,185,240,147,'down'],'#ffd071','key','chip'));
  return list;
}
function stop(){
  pressed.clear();padDir='';path=[];goal=null;moving=false;
  document.querySelectorAll('[data-dir].held').forEach(b=>b.classList.remove('held'));
}
function alertLine(text){
  const el=$('#notice');
  clearTimeout(noticeTimer);el.hidden=!text;el.textContent=text;
  if(text)noticeTimer=setTimeout(()=>{el.hidden=true},2600);
}
function refresh(){
  points=stations();
  const t=hue();
  document.documentElement.style.setProperty('--tone',t);
  modal.style.setProperty('--tone',t);
  $('#bag').innerHTML=`${icon('key')}<span>晶片</span><strong>${count()} / 6</strong><div>${saved.list.map((s,i)=>`<i style="--c:${s.chip?rooms[i].color:'#354461'}">${s.chip?rooms[i].digit:''}</i>`).join('')}</div>`;
  $('#tools').innerHTML=button('help','<span>玩法</span>','help','navbtn','aria-label="遊戲說明"')+tool('sound',saved.sound?'sound':'mute',saved.sound?'關閉音效':'開啟音效')+(document.fullscreenEnabled?tool('full',document.fullscreenElement?'shrink':'full','切換全螢幕'):'');
  $('.map-button').innerHTML=icon('map')+'<span>地圖</span>';
  const signHTML=p=>{
    const hint=symbols[p.hint]?icon(p.hint):p.hint;
    return button('walk',`${hint?`<b>${hint}</b>`:''}${p.name}`,'','sign '+p.kind+(p.hint==='✓'?' done':''),`data-id="${p.id}" style="left:${p.lx/4.8}%;top:${p.ly/2.7}%;--c:${p.color}"`);
  };
  $('#signs').innerHTML=points.filter(p=>p.kind!=='plate').map(signHTML).join('');
  $('#beacons').innerHTML=points.filter(p=>p.kind==='plate').map(signHTML).join('');
  let links=points.filter(p=>r<0?p.id!=='gate':p.id!=='exit' && p.kind!=='plate'&&p.kind!=='chip');
  if(r>=0){
    if(state().read===3 && state().power<3)links=points.filter(p=>p.kind==='plate');
    else if(state().mask===3)links=points.filter(p=>['book','chip','exit'].includes(p.id));
    links.sort((a,b)=>a.x-b.x);
  }
  $('#quick').innerHTML=links.map(p=>button('walk',`<b>${p.id.startsWith('room')?p.hint:icon(p.id==='book'?'book':p.id==='chip'?'key':p.hint==='✓'?'check':'next')}</b>${p.name}`,'','shortcut',`data-id="${p.id}" style="--c:${p.color}"`)).join('');
  $('#mission').innerHTML=`<div class="location"><b>${r<0?'00':pad(r+1)}</b>${r<0?'值班大廳':room().name}</div><div class="objective">${task()}</div>`;
  near=undefined;updateNear();measureSigns();
}
function task(){
  if(r<0)return count()===6?'前往上方大門，依關卡順序輸入六碼。':matchMedia('(pointer:coarse), (max-width:740px)').matches?'點地圖選房，或走近設備按「互動」。':'走近一台設備按 E，或直接點選房間。';
  const s=state();
  if(s.chip)return '晶片已入袋，走向下方出口返回大廳。';
  if(s.mask===3)return '兩道機關都已解開！撿起中央的晶片。';
  if(s.power===3)return '調查左右機關　'+(s.mask?'1':'0')+' / 2';
  if(s.read===3)return '依手冊順序踩亮感應板　'+s.power+' / 3';
  return '前往上方綠色電腦，讀取值班手冊。';
}
function updateNear(){
  const p=points.filter(q=>dist(q)<(q.kind==='plate'?19:q.id==='exit'?17:28)).sort((a,b)=>dist(a)-dist(b))[0]||null;
  if(near===p)return;
  near=p;
  document.querySelectorAll('.sign').forEach(b=>b.classList.toggle('near',b.dataset.id===p?.id));
  $('#use').innerHTML=`<kbd>E</kbd>${p?(p.id==='exit'?'離開':p.id.startsWith('room')?'進入':p.kind==='plate'?'踩下':'調查'):'互動'}`;
  $('#use').classList.toggle('available',!!p);
}
function enter(index,from=-1){
  stop();alertLine('');bursts=[];lastPad='';r=index;lock=-1;
  scratch=r<0?[]:room().locks.map(blank);
  let spawn=r<0?[240,155,'down']:[240,221,'up'];
  if(r<0&&from>=0){
    const [x,y,,,facing]=spots[from];
    spawn=[x+(facing==='left'?24:facing==='right'?-24:0),y+(facing==='up'?24:facing==='down'?-24:0),'down'];
  }
  [pos.x,pos.y,pos.dir]=spawn;bot.x=pos.x+21;bot.y=pos.y;
  world.style.backgroundImage=`url("${r<0?'lobby':['lab12','lab34','lab56'][Math.floor(r/2)]}.webp")`;
  world.style.backgroundSize=r<0?'100% 100%':'100% 200%';
  world.style.backgroundPosition=r<0||r%2===0?'center top':'center bottom';
  camera.classList.remove('entering');void camera.offsetWidth;camera.classList.add('entering');
  refresh();follow();if(r>=0)alertLine(room().story);
}
function travel(p){
  stage.focus({preventScroll:true});stop();alertLine('');
  goal=p;path=floor().path(pos.x,pos.y,p.x,p.y);
  if(!path.length)arrive();
}
function arrive(){
  const p=goal;goal=null;
  if(!p)return;
  if(dist(p)>1){alertLine('道路被擋住了，請換一個落點。');return;}
  if(p.id){pos.dir=p.dir;interact(p);}
}
function aim(e){
  stage.focus({preventScroll:true});
  const rect=world.getBoundingClientRect();
  const x=(e.clientX-rect.left)*480/rect.width, y=(e.clientY-rect.top)*270/rect.height;
  const p=points.find(b=>{
    if(b.kind==='plate')return Math.abs(x-b.x)<21&&Math.abs(y-b.y)<11;
    if(b.kind==='chip')return Math.abs(x-b.x)<16&&Math.abs(y-b.y+8)<16;
    if(b.id==='exit')return y>242&&Math.abs(x-240)<38;
    if(b.id==='gate')return y<73&&Math.abs(x-240)<62;
    const side=b.dir==='left'||b.dir==='right';
    if(side)return Math.abs(y-134)<31&&Math.abs(x-b.lx)<31;
    if(b.dir==='down')return y>204&&Math.abs(x-b.lx)<40;
    return y<b.y-12&&Math.abs(x-b.lx)<(r<0?38:50);
  });
  if(p)return travel(p);
  stop();
  path=floor().path(pos.x,pos.y,x,y);
  if(path.length){const [tx,ty]=path.at(-1);goal={x:tx,y:ty};}
}
// 行走和畫面使用同一座標系，直式手機讓鏡頭跟著角色。
let scale=1, signs=[], extent=0, sceneWidth=0, lastOffset=-1;
function measureSigns(){
  lastOffset=-1;
  sceneWidth=world.clientWidth;
  extent=camera.clientWidth;
  signs=[...document.querySelectorAll('#signs .sign')].map(el=>({el,left:el.offsetLeft-el.offsetWidth/2,right:el.offsetLeft+el.offsetWidth/2}));
  follow();
}
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  scale=Math.min(Math.max(w/480,Math.min(w/245,h/270)),h/270);
  const width=480*scale,height=270*scale;
  camera.style.width=Math.min(w,width)+'px';camera.style.height=height+'px';
  world.style.width=width+'px';world.style.height=height+'px';measureSigns();
  const line=$('.objective'); if(line)line.textContent=task();
}
function follow(){
  const offset=Math.max(0,Math.min(sceneWidth-extent,pos.x*scale-extent/2));
  if(lastOffset===Math.round(offset))return;
  lastOffset=Math.round(offset);
  for(const {el,left,right} of signs)el.classList.toggle('cut',sceneWidth>extent+1 && (left+2<offset||right-2>extent+offset));
  world.style.transform='translateX('+-Math.round(offset)+'px)';
}
function getDir(dx,dy){
  return Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
}
function motion(dt,now){
  const active=d=>pressed.has(d)||padDir===d;
  let dx=Number(active('right'))-Number(active('left')),dy=Number(active('down'))-Number(active('up'));
  const oldX=pos.x,oldY=pos.y;
  let distance=dt*.122;
  if(dx||dy){
    goal=null;path=[];
    const factor=distance/Math.hypot(dx,dy);
    pos.dir=getDir(dx,dy);
    [pos.x,pos.y]=floor().move(pos.x,pos.y,dx*factor,dy*factor);
  }else if(path.length){
    while(distance>0&&path.length){
      const [x,y]=path[0];
      dx=x-pos.x;dy=y-pos.y;
      const length=Math.hypot(dx,dy);
      pos.dir=getDir(dx,dy);
      if(length<=distance){pos.x=x;pos.y=y;path.shift();distance-=length;}
      else{pos.x+=dx*distance/length;pos.y+=dy*distance/length;break;}
    }
    if(!path.length){moving=false;arrive();updateNear();return;}
  }
  moving=Math.hypot(pos.x-oldX,pos.y-oldY)>.01;
  if(moving && now-lastStep>165){
    lastStep=now;
    bursts.push({x:pos.x,y:pos.y-1,vx:(Math.random()-.5)*.3,vy:-.15,life:12,color:'#80bbdb'});
  }
  if(!goal?.id){
    const p=points.find(q=>(q.kind==='plate'||q.kind==='chip') && Math.abs(pos.x-q.x)<17 && Math.abs(pos.y-q.y)<10);
    if(p&&p.id!==lastPad){lastPad=p.id;interact(p);}
    if(!p)lastPad='';
  }
  updateNear();
}
function spark(x,y,color){
  for(let i=0;i<19;i++){
    const a=Math.random()*Math.PI*2,v=.4+Math.random()*1.3;
    bursts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.6,life:16+Math.random()*16,color});
  }
}
function shadow(x,y,w,h){
  ctx.fillStyle='#03092199';ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function drone(x,y,now){
  shadow(x,y-1,6,2);
  y-=17+Math.round(Math.sin(now*.004)*1.5);
  rect(x-7,y-4,14,9,'#09132e');rect(x-5,y-6,10,13,'#09132e');
  rect(x-5,y-4,10,9,'#82adc7');rect(x-6,y-3,12,6,'#f4fafc');
  rect(x-4,y-5,8,3,'#e0fcff');rect(x-5,y-2,10,5,'#091b3a');
  for(const i of [-1,1]){
    rect(x+i*7-1,y-2,2,5,'#1dd5d9');
    rect(x+i*2-1,y-1,2,now%3400<160?1:3,'#78ffed');
  }
  rect(x-2,y+5,4,1,'#2d617d');rect(x-1,y+6,2,now%260<135?3:2,'#6bf8ff');
}
const heroArt=document.createElement('canvas');
heroArt.width=28;heroArt.height=36;
const heroInk=heroArt.getContext('2d');
function draw(now,dt){
  ctx.clearRect(0,0,480,270);
  if(goal){
    ctx.save();ctx.beginPath();ctx.moveTo(pos.x,pos.y);
    for(const [x,y] of path)ctx.lineTo(x,y);
    ctx.setLineDash([2,5]);ctx.lineDashOffset=-now*.02;ctx.strokeStyle='#aefbecce';ctx.lineWidth=1.5;ctx.stroke();
    ctx.setLineDash([]);ctx.beginPath();ctx.ellipse(goal.x,goal.y,7+Math.sin(now*.012),3.5,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  const bob=Math.round(Math.sin(now*.004)*2);
  for(const p of points){
    if(p.kind==='chip'){
      const x=p.x,y=p.y-11+bob;
      shadow(x,p.y,9,3);
      ctx.shadowColor='#ffc45e';ctx.shadowBlur=8;rect(x-6,y-6,12,12,'#ffe096');ctx.shadowBlur=0;
      for(let i=-4;i<=4;i+=4){rect(x+i-1,y-9,2,18,'#ffc24c');rect(x-9,y+i-1,18,2,'#ffc24c');}
      rect(x-6,y-6,12,12,'#fff0a3');rect(x-5,y-5,10,10,'#95521b');rect(x-3,y-3,6,6,'#ffe17e');
    }else if(p.kind==='station' && p.hint!=='lock' && p.hint!=='✓'){
      const dx=p.dir==='left'?-8:p.dir==='right'?8:0;
      const dy=p.dir==='up'?-5:p.dir==='down'?4:0;
      ctx.strokeStyle=p.color;ctx.lineWidth=1;ctx.globalAlpha=.6+Math.sin(now*.004)*.23;
      ctx.beginPath();ctx.ellipse(p.x+dx,p.y+dy,9,3,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
    }
  }
  shadow(pos.x,pos.y,10,3.6);
  const tx=pos.x+(pos.dir==='right'?-21:21),ty=pos.y-1;
  bot.x+=(tx-bot.x)*(1-Math.exp(-dt*.007));bot.y+=(ty-bot.y)*(1-Math.exp(-dt*.008));
  drone(Math.round(bot.x),Math.round(bot.y),now);
  heroInk.clearRect(0,0,28,36);window.drawHero(heroInk,14,35,pos.dir,moving,now);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(heroArt,Math.round(pos.x)-17,Math.round(pos.y)-43,34,44);
  if(!moving && !near && !modal.open){
    const x=Math.round(pos.x),y=Math.round(pos.y)-50+bob;
    for(let j=0;j<4;j++)rect(x-4+j,y+j,9-j*2,1,'#ffc45e');
  }
  for(const b of bursts){
    const k=dt/16.67;b.x+=b.vx*k;b.y+=b.vy*k;b.vy+=.04*k;b.life-=k;
    ctx.globalAlpha=Math.max(0,Math.min(1,b.life/10));rect(b.x,b.y,2,2,b.color);
  }
  ctx.globalAlpha=1;
  if(bursts.length)bursts=bursts.filter(b=>b.life>0);
}
function frame(time){
  const dt=Math.min(45,time-lastFrame);lastFrame=time;
  if(!modal.open){motion(dt,time);follow();draw(time,dt);}
  requestAnimationFrame(frame);
}
