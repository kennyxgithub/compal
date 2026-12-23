'use strict';
const game = document.querySelector('#game');
const bar = document.querySelector('#bar');
const modal = document.querySelector('#modal');
const storageKey = 'his-quest.2026122302.v1';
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
const initial = () => ({pages:rooms.map(()=>0), masks:rooms.map(()=>0), escaped:false, sound:true});
let saved, persistent = true;
function readProgress() {
  const saved=initial();
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (value) {
      for (const field of ['pages','masks']) {
        saved[field] = rooms.map((_,i) => {
          const n = value[field]?.[i];
          return Number.isInteger(n) && n>=0 && n<=3 ? n : 0;
        });
      }
      saved.escaped = value.escaped===true && saved.masks.every(n=>n===3);
      saved.sound = value.sound!==false;
    }
  } catch { /* 損壞的紀錄會由新進度取代。 */ }
  return saved;
}
saved=readProgress();
window.addEventListener('storage',event=>{
  if (event.key!==storageKey) return;
  const next=readProgress();
  const reset=saved.pages.some((n,i)=>n>next.pages[i]) || saved.masks.some((n,i)=>(n & next.masks[i])!==n);
  saved=next;
  if(reset) return go('home');
  if(screen==='home'||screen==='reward') {
    if(modal.open && modal.classList.contains('gate-dialog') && !modal.querySelector('#code')) gate();
    render(false);
  } else header();
});
function save() {
  try { localStorage.setItem(storageKey,JSON.stringify(saved)); } catch { persistent=false; }
}
save();
const complete = i => saved.masks[i]===3;
const count = () => rooms.filter((_,i)=>complete(i)).length;
let screen='home', r=0, page=0, lock=-1, scratch=[], info=false, failed=false, code='', replay=null;
const mask = () => replay ?? saved.masks[r];
const solved = k => !!(mask() & (1<<k));
const room = () => rooms[r];
const puzzle = () => room().locks[lock];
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
function header() {
  bar.innerHTML=`<div class="wrap head">
    <button class="brand" data-act="home" aria-label="HIS QUEST 回到選關"><img alt="" src="assets/cross.svg" width="34" height="34"><span>HIS<span>QUEST</span></span></button>
    <nav aria-label="工具">
    ${screen==='home'?button('deck','簡報模式','deck','navbtn'):button('home','回到選關','grid','navbtn')}
    ${button('help','<span>玩法說明</span>','help','navbtn help','aria-label="玩法說明"')}
    <i></i>${tool('sound',saved.sound?'sound':'mute',saved.sound?'關閉音效':'開啟音效')}
    ${document.fullscreenEnabled?tool('fullscreen',document.fullscreenElement?'shrink':'full',document.fullscreenElement?'離開全螢幕':'全螢幕'):''}
    </nav></div>`;
}
function slots(){
  return rooms.map((v,i)=>`<span class="slot ${complete(i)?'got':''}" style="--tone:${v.color}" aria-label="第 ${i+1} 關${complete(i)?'數字 '+v.digit:'未取得'}">${complete(i)?v.digit:'?'}</span>`).join('');
}
function sprite(i,extra='') {
  return `<div class="sprite" style="--x:${i%2*100}%;--y:${Math.floor(i/2)*50}%">${extra}</div>`;
}
function home() {
  const total=count();
  return `<section class="hero ${saved.escaped?'sun':''}"><div class="wrap">
    <div class="intro">
      <div class="eyebrow"><b></b> HOSPITAL ESCAPE <span></span> 醫院密室逃脫</div>
      <h1><img src="assets/title.svg" width="560" height="128" alt="逃出機房"></h1>
      <p>${saved.escaped?'晨光照進機房，你已成功脫逃！<br>隨時回到各關，重新挑戰機關。':total===6?'六枚通行碼已集齊。<br>依照關卡順序輸入數字，打開機房大門！':'深夜，醫院機房突然封鎖。<br>解開六個房間的機關，集齊通行碼逃出去！'}</p>
      <button data-act="gate" class="inventory"><span>${icon('key')}通行碼</span>${slots()}</button>
    </div>
    ${button('gate',saved.escaped?'已成功逃脫':total===6?'輸入通行碼':'最終大門',total===6?'unlock':'lock','door'+(total===6?' ready':''))}
    </div></section>
    <section class="wrap levels"><div class="level-head">
      <h2><svg aria-hidden="true" viewBox="0 0 24 20" width="26" height="22" fill="currentColor"><path d="M0 1h4v3h4v3h4v6H8v3H4v3H0zM12 1h4v3h4v3h4v6h-4v3h-4v3h-4v-4h3v-3h4V8h-4V5h-3z"/></svg>選擇關卡</h2>
      <span class="rule"></span><span class="progress">已通關 <strong>${total}</strong> / 6</span></div>
      <div class="room-grid">${rooms.map((v,i)=>`<button data-act="room" data-i="${i}" class="card ${complete(i)?'done':''}" style="--tone:${v.color}">
        ${sprite(i,`<b>${pad(i+1)}</b>${complete(i)?'<em>已通關</em>':saved.pages[i]?'<em>繼續</em>':''}`)}
        <div class="card-name"><h3>${v.name}</h3><span>${v.topic}</span>${icon(complete(i)?'check':'next')}</div>
      </button>`).join('')}</div>
      <div class="foot"><span><b></b>${persistent?'進度自動儲存於此瀏覽器':'無法儲存，進度僅限本次遊戲'}</span>${button('reset','重設進度','reset','link')}</div>
    </section>`;
}
function heading(tag) {
  return `<div class="section-head"><div><span class="num">${pad(r+1)}</span><div><small>${tag}</small><h1>${room().name}</h1></div></div><span class="room-topic">${room().topic}</span></div>`;
}
function note(i) {
  const [head,body,...parts]=room().slides[i];
  return `<div class="note"><div class="kicker">值班手冊　${pad(i+1)} / 03</div><h2>${head}</h2><p>${body}</p>
    <dl>${parts.map(s=>{const [t,d]=s.split('|');return `<div><dt>${t}</dt><dd>${d}</dd></div>`}).join('')}</dl></div>`;
}
function study() {
  const deck=screen==='deck', end=page===2;
  const atStart=page===0 && (!deck || r===0);
  const nextLabel=deck ? end?(r===5?'會議討論':'下一單元'):'下一頁':end?'進入密室':'下一頁';
  return `<section class="wrap view study">${heading(deck?'簡報模式　/　單元 '+(r+1)+' / 6':'基礎學習　/　蒐集線索')}
    <div class="panel study-panel">
    <div class="art">${sprite(r)}<div class="brief"><strong>${icon(deck?'deck':'map')}${deck?'討論重點':'本關任務'}</strong><p>${deck?room().discuss:room().story}</p>
      <small>${room().q}　·　原簡報第 ${room().src} 頁<br>教學情境依提案改寫，細節待院方確認。</small></div></div>
    ${note(page)}</div>
    <div class="bottom">${button('prev','上一頁','back','sub',atStart?'disabled':'')}
    ${deck?button('outline',`目錄　${pad(r*3+page+1)} / 19`,'grid','link outline'):`<div class="dots">${[0,1,2].map(i=>`<i class="${i<=page?'on':''}"></i>`).join('')}</div>`}
    ${button('next',nextLabel,end&&!deck?'play':'arrow','primary trailing')}</div>
  </section>`;
}
function discussion(){
  return `<section class="wrap view discussion"><div class="section-head"><div><span class="num">${icon('deck')}</span><div><small>簡報模式　/　原簡報第 20–21 頁</small><h1>帶回會議的六個問題</h1></div></div></div>
    <p>先向院方確認交易查核、逾時與重複檢查，再約定由誰負責轉接層及每日對帳。</p>
    <div class="talk">${rooms.map((v,i)=>`<div style="--tone:${v.color}"><h3>${pad(i+1)}　${v.topic}</h3><p>${v.discuss}</p></div>`).join('')}</div>
    <div class="bottom">${button('prev','上一頁','back')}${button('outline','目錄　19 / 19','grid','link outline')}${button('home','選擇關卡','grid','primary')}</div></section>`;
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
function consolePanel(){
  if (lock===-1) return `<div class="console start">
    <div class="kicker">調查現場　/　${Number(solved(0))+Number(solved(1))} OF 2</div>
    <h2>尋找兩道機關</h2><p>${room().story}</p>
    <div class="callout">${icon('bulb')}<span>點選場景裡發光的數字，或從物件清單開始調查。兩道機關都解開，就能取得一枚通行碼。</span></div>
    ${button('investigate','調查'+room().locks[solved(0)?1:0].name,'arrow','primary trailing',`data-i="${solved(0)?1:0}"`)}</div>`;
  const p=puzzle();
  if(solved(lock)) return `<div class="console success"><div class="kicker">${icon('unlock')} 機關已解開</div>
    <h2>${p.name}</h2><p>${p.why}</p>${button('advance',mask()===3?'領取通行碼':'調查'+room().locks[1-lock].name,mask()===3?'key':'arrow','primary trailing')}</div>`;
  return `<div class="console"><div class="console-top"><span class="kicker">機關　${pad(lock+1)}</span>
    ${button('hint',info?'收起提示':'提示','bulb','link',`aria-expanded="${info}"`)}</div>
    <h2>${p.name}</h2><p>${p.question}</p>
    ${info?`<aside class="hint">${p.hint}</aside>`:''}
    ${controls(p)}
    <div class="feedback" role="status">${failed?`機關還沒打開。請回看手冊第 ${p.page} 頁，或點「提示」。`:''}</div>
    <div class="actions">${button('clear','重置','reset','link')}${button('test','啟動機關','play','primary')}</div></div>`;
}
function play(){
  const pins=room().locks.map((p,i)=>button('investigate',solved(i)?icon('check'):i+1,'','pin'+(solved(i)?' solved':''),`data-i="${i}" aria-label="調查${p.name}" style="left:${p.xy[0]}%;top:${p.xy[1]}%"`)).join('');
  return `<section class="wrap view">${heading(replay!==null?'重玩關卡':'密室探索　/　破解機關')}
    <div class="panel play"><div class="art">${sprite(r,pins)}
    <div class="objects">${room().locks.map((p,i)=>button('investigate',`<b>${pad(i+1)}</b>${p.name}${icon(solved(i)?'check':'next')}`,'','object',`data-i="${i}" aria-pressed="${lock===i}"`)).join('')}</div>
    ${button('manual','回看手冊','book','sub review')}</div>${consolePanel()}</div>
  </section>`;
}
function reward(){
  const v=room(), total=count();
  return `<section class="wrap view reward"><div class="panel prize">
   <div class="kicker">${icon('unlock')} ROOM ${pad(r+1)}　 /　${v.name}已解鎖</div>
   <h1>取得第 ${r+1} 枚通行碼</h1><div class="big-digit">${v.digit}</div>
   <p>${total===6?'已集齊六枚通行碼，依關卡順序開啟大門。':'這枚數字放在第 '+(r+1)+' 格。再過 '+(6-total)+' 關，就能開啟機房大門。'}</p>
   <div class="collected">${slots()}</div>
   <div class="actions">${button('replay','重玩本關','reset')}${button(total===6?'gate':'home',total===6?'前往大門':'回到選關',total===6?'key':'grid','primary')}</div>
  </div></section>`;
}
function victory(){
  return `<section class="victory sun"><div class="wrap"><div class="intro">
    <div class="eyebrow"><b></b> MISSION COMPLETE</div>
    <h1>成功逃出機房！</h1><p>大門緩緩敞開，天亮了。<br>六個房間、十二道機關，你全都解開了。</p>
    <div class="actions">${button('home','回到選關','grid','primary')}${button('talk','通關討論','deck')}</div>
  </div></div></section>`;
}
function render(newPage=true,refocus=null) {
  const y=scrollY;
  game.style.setProperty('--tone',room().color);
  header();
  game.innerHTML=({home,study,deck:study,talk:discussion,play,reward,victory})[screen]();
  if(newPage){
    game.focus({preventScroll:true});
    window.scrollTo(0,0);
  }else{
    window.scrollTo(0,y);
    if(refocus) [...document.querySelectorAll('button')].find(b=>['act','i','d'].every(k=>b.dataset[k]===refocus[k]))?.focus({preventScroll:true});
  }
}
function go(view) {
  if(modal.open) modal.close();
  screen=view; render();
}
function openPanel(title,html,cls=''){
  modal.className=cls;
  modal.innerHTML=`<div class="modal-head"><h2 id="modal-title">${title}</h2>${tool('close','x','關閉')}</div>${html}`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
function help(){
  openPanel('玩法說明',`<ol class="guide">
    <li><strong>自由選關</strong>六個房間可以任意挑選。閱讀每關三頁值班手冊，所有機關的解法都藏在裡面。</li>
    <li><strong>調查發光物件</strong>操作轉盤、排序、接線或開關。答錯可以再試，回看手冊也會保留剛才的操作。</li>
    <li><strong>打開最終大門</strong>每關解開兩道機關會取得一枚數字。依關卡 01 到 06 的順序，輸入六位通行碼。</li>
    </ol><p>簡報模式可用 ← → 翻頁，獨立於遊戲進度。遊戲以醫院資訊系統架構提案為教學情境，不代表院方已上線的規則。</p>
    <div class="actions">${button('close','知道了','check','primary')}</div>`);
}
let notePage=0;
function manual(i){
  notePage=i;
  modal.style.setProperty('--tone',room().color);
  openPanel(`${room().name} · 手冊`,`${note(i)}<div class="bottom">
    ${button('bookprev','上一頁','back','sub',i===0?'disabled':'')}
    ${button('close','繼續解謎','play','primary')}
    ${button('booknext','下一頁','arrow','sub trailing',i===2?'disabled':'')}</div>`,'manual');
}
function gate(){
  const total=count(), ready=total===6;
  openPanel('最終大門',`<div class="gate">
    <p>${ready?'依第 01 至 06 關的順序，輸入六位通行碼。':'還差 '+(6-total)+' 枚通行碼。先到以下房間解開機關。'}</p>
    <div class="collected">${slots()}</div>
    ${ready?`<output id="code" tabindex="-1" aria-label="輸入的通行碼"></output>
    <div class="pad">${[1,2,3,4,5,6,7,8,9,'刪除',0,'開門'].map(n=>typeof n==='number'?button('digit',n,'','sub',`data-i="${n}"`):n==='刪除'?button('erase','','clear','sub','aria-label="刪除末位"'):button('enter','開門','','primary')).join('')}</div>
    <div class="feedback" id="code-msg" role="status"></div>`:`<div class="list">${roomList(true)}</div>`}</div>`,'gate-dialog');
  if(ready){ code=''; printCode(); document.querySelector('#code').focus({preventScroll:true}); }
}
function roomList(missing=false){
  return rooms.map((v,i)=>missing&&complete(i)?'':button(missing?'room':'jump',`<b style="color:${v.color}">${pad(i+1)}</b>${v.name}${icon('next')}`,'','object',`data-i="${i}"`)).join('');
}
function printCode(msg=''){
  document.querySelector('#code').textContent=code.padEnd(6,'_');
  document.querySelector('#code-msg').textContent=msg;
}
function keypad(action,n) {
  if(action==='erase') code=code.slice(0,-1);
  if(action==='digit' && code.length<6) code+=n;
  if(action==='enter') {
    if(code===rooms.map(v=>v.digit).join('') && count()===6) {
      saved.escaped=true; save(); tone('win'); return go('victory');
    }
    tone('off');
    if(code.length!==6) return printCode('還沒輸入六位數字。');
    code='';return printCode('順序不符，請按上方通行碼由左到右再試。');
  }
  printCode();
}
function blank(p) {
  if(p.type==='wire') return p.items.map(()=>null);
  if(p.type==='dial') return p.start.split('').map(Number);
  return [];
}
function enterRoom(i,again=false) {
  r=i; page=0; lock=-1; replay=again?0:null;
  scratch=room().locks.map(blank);
  if(!again && complete(r)) return go('reward');
  if(!again && saved.pages[r]===3) return go('play');
  page=again?0:saved.pages[r];
  go('study');
}
function step(d) {
  if(screen==='study'){
    if(page+d<0) return;
    page+=d;
    if(replay===null){saved.pages[r]=Math.max(page,saved.pages[r]);save();}
    if(page===3) return go('play');
    render();
  }else if(screen==='deck'||screen==='talk'){
    const next=(screen==='talk'?18:r*3+page)+d;
    if(next<0||next>18) return;
    if(next===18)return go('talk');
    r=Math.floor(next/3);page=next%3;go('deck');
  }
}
function investigate(k){
  lock=k; contact=null; info=false; failed=false;
  render(false);
  const target=game.querySelector('.console');
  if(target.getBoundingClientRect().bottom>innerHeight) target.scrollIntoView({block:'start'});
  target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
}
function test(){
  const p=puzzle(), values=scratch[lock];
  const answer=p.type==='dial'?values.join(''):p.type==='multi'?[...values].sort((a,b)=>a-b):values;
  if(JSON.stringify(answer)!==JSON.stringify(p.answer)){
    failed=true; tone('off'); render(false,{act:'test'});
    document.querySelector('.feedback').scrollIntoView({block:'nearest'}); return;
  }
  const value=mask()|(1<<lock);
  if(replay===null){saved.masks[r]=value;save();}else replay=value;
  failed=false; tone(value===3?'get':'ok'); investigate(lock);
}
function action(a,n,origin) {
  if(!['test','sound','enter'].includes(a))tone();
  switch(a){
    case 'home':return go('home');
    case 'room':return enterRoom(n);
    case 'replay':return enterRoom(r,true);
    case 'help':return help();
    case 'gate':return gate();
    case 'close':return modal.close();
    case 'sound':
      saved.sound=!saved.sound;save();tone('ok');header();
      return bar.querySelector('[data-act="sound"]').focus({preventScroll:true});
    case 'fullscreen':
      (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
        .catch(()=>openPanel('無法全螢幕顯示','<p>目前瀏覽器不允許全螢幕，仍可使用一般視窗。</p>'));
      return;
    case 'reset':return openPanel('重設遊戲進度？',`<p>這會清除本瀏覽器的通關紀錄與通行碼。如只想重玩一關，可從已通關的房間選擇「重玩本關」。</p><div class="actions">${button('close','取消','x')}${button('confirm','清除進度','reset','danger sub')}</div>`);
    case 'confirm':saved={...initial(),sound:saved.sound};save();return go('home');
    case 'deck':case 'jump':r=n||0; page=0; return go('deck');
    case 'talk':return go('talk');
    case 'outline':return openPanel('簡報目錄',`<div class="list">${roomList()}${button('talk','會議討論','deck','object')}</div>`);
    case 'next':return step(1);
    case 'prev':return step(-1);
    case 'investigate':return investigate(n);
    case 'advance':return mask()===3?go('reward'):investigate(1-lock);
    case 'manual':return manual(lock===-1?0:puzzle().page-1);
    case 'bookprev':return manual(notePage-1);
    case 'booknext':return manual(notePage+1);
    case 'test':return test();
    case 'digit':case 'erase':case 'enter':return keypad(a,n);
    case 'hint':info=!info;break;
    case 'left':case 'right':connect(a,n);failed=false;break;
    case 'clear':contact=null;scratch[lock]=blank(puzzle());failed=false;break;
    case 'toggle': {
      const values=scratch[lock],ix=values.indexOf(n);
      if(ix<0) values.push(n);else values.splice(ix,1);
      failed=false;break;
    }
    case 'spin':
      scratch[lock][n]=(scratch[lock][n]+Number(origin.d)+10)%10;
      failed=false;break;
    default:return;
  }
  render(false,origin);
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-act]');
  if(btn && !btn.disabled)action(btn.dataset.act,Number(btn.dataset.i),btn.dataset);
});
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(modal.open && modal.querySelector('#code')) {
    if(/^\d$/.test(e.key)) {e.preventDefault();action('digit',Number(e.key));document.querySelector('#code').focus({preventScroll:true});}
    if(e.key==='Backspace') {e.preventDefault();action('erase');}
    if(e.key==='Enter' && (e.target===modal || e.target.id==='code' || (code.length===6 && e.target.closest('[data-act="digit"]')))) {e.preventDefault();action('enter');}
    return;
  }
  const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
  if(!d)return;
  if(modal.open){
    if(modal.classList.contains('manual') && notePage+d>=0 && notePage+d<=2)manual(notePage+d);
  }else if(['deck','study','talk'].includes(screen)){e.preventDefault();step(d);}
});
document.addEventListener('fullscreenchange',header);
render();
