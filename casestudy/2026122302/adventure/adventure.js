'use strict';
function openPanel(title,html,cls='',focus=''){
  stop();alertLine('');pageMode=cls;
  const scroll=focus?modal.scrollTop:0;
  modal.className=cls;
  modal.innerHTML=`<div class="modal-head"><h2 id="modal-title">${title}</h2>${tool('close','x','關閉')}</div>${html}`;
  if(!modal.open)modal.showModal();
  const node=focus?modal.querySelector(focus):modal.querySelector('h2');
  if(node){if(!focus)node.tabIndex=-1;node.focus({preventScroll:true});}
  modal.scrollTop=scroll;
}
function closePanel(){modal.close();pageMode='';}
function showHelp(){
  openPanel('夜班工程師手冊',`<ol class="guide">
   <li><strong>自由探索</strong>用方向鍵或 WASD 走動，靠近物件按 E 或空白鍵調查。也能點地面移動，點設備就會自動走去操作。地圖可帶路。</li>
   <li><strong>接通電源</strong>進房後先閱讀上方綠色電腦裡的三頁手冊，依線索走上三塊感應板。走錯可以重試，已亮的板子會保留。</li>
   <li><strong>收集六枚晶片</strong>修好左右兩道機關後，走到中央撿起晶片。從下方回到大廳，集齊後到北側大門輸入通行碼。</li>
   </ol><p>本遊戲改寫自醫院資訊系統討論提案。設定與數值供教學演練，實際作業由院方核定。</p>
   <p class="remember">${persistent?'進度保存在這個瀏覽器，與原版分開。':'瀏覽器無法儲存進度，關閉頁面後會重置。'}</p>
   <div class="bottom"><a href="../index.html">原版簡報</a>${button('reset','重新開始','reset','link')}${button('close','繼續','play','primary')}</div>`,'help-book');
}
function guide(){
  const text=r<0?'選個地點，工程師會自己走過去。':'選擇設備或地板感應板，讓工程師走過去。';
  openPanel(r<0?'大廳地圖':room().name,`<p>${text}</p><div class="list">${points.map(p=>button('walk',`<b style="color:${p.color}">${p.hint==='✓'?'✓':p.id.startsWith('room')?p.hint:'◆'}</b>${p.name}${icon('next')}`,'','object',`data-id="${p.id}"`)).join('')}</div>`,'guide-map');
}
function bag(){
  openPanel('晶片背包',`<p>找齊六枚通行晶片，再到大廳正上方的門鎖輸入數字。</p><div class="collection">${rooms.map((v,i)=>{
    const s=saved.list[i];
    return `<div style="--c:${v.color}"><strong>${pad(i+1)}　${v.name}</strong><span>${s.chip?'已收集':s.mask===3?'待拾取':s.mask?'修復中':s.power===3?'已通電':s.read?'學習中':'未探索'}</span><b>${s.chip?v.digit:'?'}</b></div>`;
  }).join('')}</div><div class="actions">${button('guide','查看地圖','map')}${button('close','繼續','play','primary')}</div>`,'bag');
}
function read(i,mode='training'){
  page=i;
  const learning=mode==='training',end=i===2;
  const back=returnToLock?'回到機關':'回到房間';
  const plan=`<aside class="sequence"><strong>感應板通電順序</strong><div>${routes[r].map(t=>`<b>${t}</b>`).join(icon('arrow'))}</div>${routeNotes[r]}</aside>`;
  openPanel(`${room().name} · ${room().topic}`,`
    ${note(i)}${end||!learning?plan:''}
    <div class="bottom">
      ${button('prev','上一頁','back','sub',i?'':'disabled')}
      ${!learning?button('resume',back,'play','primary'):''}
      ${button('next',end&&learning?'啟動感應板':'下一頁','arrow',learning?'primary trailing':'sub trailing',end&&!learning?'disabled':'')}
    </div>`,mode);
}
function finishRead(){
  state().read=3; save();closePanel();refresh();tone('ok');
  alertLine('走上感應板　'+routes[r].join(' → '));
}
function inspect(k){
  lock=k; failed=false; info=false;contact=null;machine();
}
function machine(origin){
  const p=puzzle();
  if(solved(lock)){
    const all=state().mask===3;
    return openPanel('機關已解開',`<div class="success"><h3>${p.name}</h3><p>${p.why}</p>
      <div class="hint">${state().chip?'已取得本關晶片。':all?'中央掉出了一枚通行晶片。走過去把它撿起來！':'另一側還有一道機關，前往調查吧。'}</div>
      <div class="actions">${button('close','回到房間','arrow','primary')}</div></div>`,'solution');
  }
  const focus=origin?`[data-act="${origin.act}"]${origin.i!==undefined?'[data-i="'+origin.i+'"]':''}${origin.d?'[data-d="'+origin.d+'"]':''}`:'';
  openPanel(p.name,`<div class="console">
    <div class="console-top">${button('manual','回看手冊','book','link')}${button('hint',info?'收起提示':'提示','bulb','link')}</div>
    <p>${p.question}</p>
    ${info?`<aside class="hint">${p.hint}</aside>`:''}
    ${controls(p)}
    <div class="feedback" role="status">${failed?'還未解鎖，請回看手冊第 '+p.page+' 頁或使用提示。':''}</div>
    <div class="actions">${button('clear','重置','reset','link')}${button('test','啟動機關','play','primary')}</div>
    </div>`,'machine',focus);
  if(failed)modal.querySelector('.feedback').scrollIntoView({block:'nearest'});
}
function test(){
  const p=puzzle(),a=scratch[lock];
  const result=p.type==='dial'?a.join(''):p.type==='multi'?[...a].sort((x,y)=>x-y):a;
  if(JSON.stringify(result)!==JSON.stringify(p.answer)){failed=true;tone('off');return machine({act:'test'});}
  state().mask|=1<<lock;save();refresh();tone('ok');machine();
}
function currentBook(){
  returnToLock=false;
  if(state().read<3)read(state().read);
  else read(2,'manual');
}
function collect(){
  state().chip=true;save();refresh();tone('get');spark(pos.x,pos.y-15,hue());
  openPanel('取得通行晶片',`<div class="chip-reward"><div class="big-digit">${room().digit}</div><h3>${room().name}修復完成</h3>
  <p>${count()===6?'已集齊六枚晶片。回到大廳解開最終大門！':'第 '+(r+1)+' 格已填入數字，還差 '+(6-count())+' 枚。'}</p>
  <div class="actions">${button('close','繼續探索','map')}${button('walk','走向出口','arrow','primary','data-id="exit"')}</div></div>`,'reward');
}
function interact(p){
  if(!p||modal.open||dist(p)>28)return;
  if(p.id.startsWith('room')){
    const i=Number(p.id.slice(4));
    if(saved.list[i].chip)return openPanel(rooms[i].name,`<p>你已取得這裡的晶片。可回房間複習，或重玩這關。重玩會清除本關進度與已開門紀錄。</p><div class="actions">${button('replay','重玩本關','reset','sub','data-i="'+i+'"')}${button('visit','進入複習','book','primary','data-i="'+i+'"')}</div>`,'complete');
    tone('ok');return enter(i);
  }
  if(p.id==='exit'){tone();return enter(-1,r);}
  if(p.id==='gate')return count()===6?gate():bag();
  if(p.id==='book')return currentBook();
  if(p.id==='chip' && !state().chip && state().mask===3)return collect();
  if(p.kind==='plate'){
    lastPad=p.id;
    const n=Number(p.id.slice(3)),s=state();
    if(n<s.power)return;
    if(n>s.power){tone('off');alertLine('電路未接通，下一塊是「'+routes[r][s.power]+'」。');return;}
    s.power++;save();spark(p.x,p.y,'#80ffe1');tone(s.power===3?'get':'ok');refresh();
    alertLine(s.power===3?'供電恢復！前往左右兩端修復機關。':'第 '+s.power+' 塊已亮起，繼續踩下一塊。');return;
  }
  if(p.id.startsWith('lock')){
    if(state().power!==3){
      const learned=state().read===3;
      openPanel('機關尚未通電',`<p>${learned?'先踩亮地板上的三塊感應板。可回看手冊裡的通電順序。':'上方綠色電腦有值班手冊，讀完三頁再啟動感應板。'}</p><div class="actions">${button('close','返回','back')}${learned?button('route','查看順序','book','primary'):button('walk','走去閱讀','book','primary','data-id="book"')}</div>`,'locked');return;
    }
    inspect(Number(p.id.slice(4)));
  }
}
function gate(){
  const keys=[1,2,3,4,5,6,7,8,9,'erase',0,'enter'];
  code='';
  openPanel('最終大門',`<div class="gate"><p>按房間 01 到 06 的順序輸入晶片上的數字。</p>
    <div class="collected">${rooms.map(v=>`<span class="slot got" style="--tone:${v.color}">${v.digit}</span>`).join('')}</div>
    <output id="code" tabindex="-1" aria-label="輸入通行碼">______</output>
    <div class="pad">${keys.map(n=>typeof n==='number'?button('digit',n,'','sub','data-i="'+n+'"'):n==='erase'?button('erase','','clear','sub','aria-label="刪除末位"'):button('enter','開門','','primary')).join('')}</div>
    <div class="feedback" id="code-msg" role="status"></div></div>`,'gate-dialog');
  $('#code').focus({preventScroll:true});
}
function keypad(a,n){
  let error='';
  if(a==='digit'&&code.length<6)code+=n;
  if(a==='erase')code=code.slice(0,-1);
  if(a==='enter'){
    if(count()===6&&code===rooms.map(v=>v.digit).join('')){
      saved.win=true;save();refresh();tone('win');
      return openPanel('天亮了！機房大門已開啟',`<img src="../assets/sunrise.webp" alt="大門開啟，陽光照入機房"><p>你收齊了六枚晶片，修好十二道機關。夜班任務完成！</p><div class="actions">${button('reset','再玩一次','reset')}${button('close','回到大廳','map','primary')}</div>`,'win');
    }
    tone('off');error=code.length<6?'請輸入完整六碼。':'順序有誤，請由左到右再試一次。';if(code.length===6)code='';
  }
  $('#code').textContent=code.padEnd(6,'_');$('#code-msg').textContent=error;
}
function action(b){
  const o=b.dataset,a=o.act,n=Number(o.i);
  if(!['sound','test','enter'].includes(a))tone();
  switch(a){
    case 'help':return showHelp();
    case 'guide':return guide();
    case 'bag':return bag();
    case 'sound':saved.sound=!saved.sound;save();refresh();tone('ok');return;
    case 'full':
      (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>alertLine('瀏覽器無法切換全螢幕。'));return;
    case 'close':return closePanel();
    case 'use':
      if(near){stop();interact(near);}
      else alertLine('先走近設備，或點選地圖自動前往。');
      return;
    case 'walk':{
      const p=points.find(t=>t.id===o.id);
      if(modal.open)closePanel();
      if(p)travel(p);
      return;
    }
    case 'visit':case 'replay':
      if(a==='replay'){saved.list[n]=init();saved.win=false;save();}
      closePanel();return enter(n);
    case 'reset':
      return openPanel('重新開始？',`<p>這會清除探索篇的六關進度與晶片，原版進度不受影響。</p>
        <div class="actions">${button('close','取消','x')}${button('confirm','清除進度','reset','sub danger')}</div>`,'reset');
    case 'confirm':
      saved.list=rooms.map(init);saved.win=false;save();closePanel();return enter(-1);
    case 'route':return currentBook();
    case 'manual':returnToLock=true;return read(puzzle().page-1,'manual');
    case 'resume':return returnToLock?machine():closePanel();
    case 'prev':if(page>0)read(page-1,pageMode);return;
    case 'next':
      if(page===2){if(pageMode==='training')finishRead();return;}
      if(pageMode==='training'){state().read=Math.max(state().read,page+1);save();}
      return read(page+1,pageMode);
    case 'test':return test();
    case 'digit':case 'enter':case 'erase':return keypad(a,n);
    case 'hint':info=!info;break;
    case 'left':case 'right':connect(a,n);failed=false;break;
    case 'clear':contact=null;scratch[lock]=blank(puzzle());failed=false;break;
    case 'toggle':{
      const values=scratch[lock],ix=values.indexOf(n);
      if(ix<0)values.push(n);else values.splice(ix,1);
      failed=false;break;
    }
    case 'spin':scratch[lock][n]=(scratch[lock][n]+Number(o.d)+10)%10;failed=false;break;
    default:return;
  }
  machine(o);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');
  if(b&&!b.disabled){action(b);return;}
  if(!modal.open && world.contains(e.target))aim(e);
});
const directions={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(modal.open){
    if(pageMode==='gate-dialog'){
      const digit=/^\d$/.test(e.key);
      if(digit||e.key==='Backspace'){e.preventDefault();keypad(digit?'digit':'erase',Number(e.key));$('#code').focus({preventScroll:true});}
      else if(e.key==='Enter'&&(e.target.id==='code'||(code.length===6&&e.target.closest('[data-act="digit"]')))){e.preventDefault();keypad('enter');}
    }else if((pageMode==='manual'||pageMode==='training') && ['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();if(!e.repeat)modal.querySelector(e.key==='ArrowLeft'?'[data-act="prev"]':'[data-act="next"]')?.click();
    }
    return;
  }
  const dir=directions[e.code];
  if(dir){e.preventDefault();if(document.activeElement!==stage)stage.focus({preventScroll:true});pressed.add(dir);path=[];goal=null;return;}
  if(e.repeat)return;
  if(e.code==='KeyE'||(e.code==='Space'&&!e.target.matches('button:focus-visible'))){e.preventDefault();$('#use').click();}
  if(e.code==='KeyM')guide();
  if(e.code==='KeyH')showHelp();
});
document.addEventListener('keyup',e=>pressed.delete(directions[e.code]));
$('#directions').addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-dir]');if(!b||modal.open)return;
  e.preventDefault();stop();b.setPointerCapture(e.pointerId);b.classList.add('held');padDir=b.dataset.dir;
});
for(const type of ['pointercancel','pointerup','lostpointercapture'])$('#directions').addEventListener(type,e=>{
  if(e.target.dataset.dir===padDir){padDir='';e.target.classList.remove('held');}
});
window.addEventListener('blur',stop);
document.addEventListener('visibilitychange',stop);
document.addEventListener('fullscreenchange',()=>{refresh();resize()});
window.addEventListener('storage',e=>{
  if(e.key!==storageKey)return;
  const previous=state(),next=restore();
  saved=next;
  if(r>=0 && JSON.stringify(previous)!==JSON.stringify(state())){
    if(modal.open)closePanel();
    enter(r);alertLine('已同步另一個分頁的房間進度。');
  }else{if(modal.open&&pageMode==='gate-dialog'&&count()<6)closePanel();refresh();}
});
new ResizeObserver(resize).observe(stage);
resize();enter(-1);requestAnimationFrame(frame);
for(const src of ['lab12.webp','lab34.webp','lab56.webp']){const img=new Image();img.src=src;}
