'use strict';
const $ = selector => document.querySelector(selector);
const main = $('#main');
const {lessons, speeches} = window.COURSE;
const icons = {
  next:'M4 12h16m-7-7 7 7-7 7', chevron:'m9 5 7 7-7 7', down:'m5 9 7 7 7-7', back:'M20 12H4m7-7-7 7 7 7',
  sound:'M3 9v6h4l5 4V5L7 9H3Zm12-1a5.8 5.8 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  wave:'M2 10v4m5-8v12m5-15v18m5-15v12m5-9v6',
  chart:'M4 20V10m8 10V4m8 16v-7', refresh:'M20 8a8.5 8.5 0 0 0-15-1L3 10m0-6v6h6m-5 6a8.5 8.5 0 0 0 15 1l2-3m0 6v-6h-6',
  close:'M6 6l12 12M18 6 6 18', check:'m4 12 5 5L20 6',
  play:'M6 4v16l14-8Z', stop:'M5 5h14v14H5Z', pause:'M6 4h3v16H6Zm9 0h3v16h-3Z',
  sun:'M3 18h18M6 21h12M2 14h2m16 0h2M5 7l2 2m12-2-2 2M12 3v3m-5 8a5 5 0 0 1 10 0',
  book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  repeat:'m14 3 4 4-4 4M6 17a5 5 0 0 1 0-10h12m-8 14-4-4 4-4m8-6a5 5 0 0 1 0 10H6',
  mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-4 0h8',
  hour:'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  cards:'M4 8h15v12H4zM7 5h15v12',
  pencil:'M4 15 16 3l5 5L9 20l-6 1Zm9-9 5 5',
  open:'M2 12q10-15 20 0Q12 27 2 12Zm7 0a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1'
};
function icon(id) {
  const filled = ['play','stop','pause'].includes(id);
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${filled?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${filled?1:id==='chart'?3:1.9}"><path d="${icons[id]}"/></svg>`;
}
function esc(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
function randomize(array) {
  const result = [...array];
  for (let i=result.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
const storageKey = 'ecopark-english:1';
let stored;
try {stored=JSON.parse(localStorage.getItem(storageKey))} catch {}
const state = Object.assign({speed:.8, heard:{}, learned:{}, retry:[], rounds:[], recent:'', course:''},stored||{});
let messageTimer;
function toast(text) {
  clearTimeout(messageTimer);
  $('#message').textContent=text;
  messageTimer=setTimeout(()=>$('#message').textContent='',2900);
}
function save(){
  try { localStorage.setItem(storageKey,JSON.stringify(state)) }
  catch {toast('当前浏览器无法保存记录，本次练习仍可继续。')}
}
const linesOf = lesson => lesson.groups.flatMap(g=>g.lines);
const phraseMap = new Map();
const cardMap = new Map();
for (const lesson of lessons) {
  for (const line of linesOf(lesson)) {
    phraseMap.set(line.id,line);
    if (line.role) continue;
    if(!cardMap.has(line.id)) cardMap.set(line.id,{...line, sources:[]});
    const card=cardMap.get(line.id);
    if(!card.sources.includes(lesson.id)) card.sources.push(lesson.id);
  }
}
const deck=[...cardMap.values()];
const byName = new Map(deck.map(c=>[c.en,c]));
const progress = book => {
  const ids = [...new Set(linesOf(book).map(l=>l.id))];
  return [ids.filter(id=>state.heard[id]).length,ids.length];
};
const getBook = id => [...lessons,...speeches].find(b=>b.id===id);
const back = (href='home',title='首页') => `<a class="back" href="#${href}">${icon('back')}${title}</a>`;
const heading = (zh,en,href,title) => `${back(href,title)}<div class="title"><h1>${esc(zh)}</h1><p lang="en">${esc(en)}</p></div>`;
const meter = (a,b) => `<div class="meter"><i style="width:${b?100*a/b:0}%"></i></div>`;
const link = (url,text,cls="act") => `<a class="${cls}" href="#${url}">${text}</a>`;

// Each view can register its own button actions without attaching listeners to every line.
const acts = {};
function btn(action,body,cls='pill',value='',label=''){
  return `<button type="button" class="${cls}" data-act="${action}" data-value="${esc(value)}" ${label?'aria-label="'+esc(label)+'"':''}>${body}</button>`;
}
document.addEventListener('click', e=>{
  const el=e.target.closest('button[data-act]');
  if(el && !el.disabled) acts[el.dataset.act]?.(el.dataset.value,el);
});

// Only one recording can play at a time. A new source or route cancels all pending repeats.
const audio=new Audio();
audio.preload='none';
audio.preservesPitch=true;
let playback=null, waiting, epoch=0;
const sound = line => btn('sound',icon('sound'),'sound',line.id,'播放 '+line.en);
function clearPlayback(){
  epoch++;clearTimeout(waiting);
  audio.onended=null;audio.onerror=null;
  audio.pause();
  playback=null;
  syncPlayback();
}
function syncPlayback(){
  for(const el of document.querySelectorAll('[data-act="sound"],[data-act="line"],[data-act="repeat"],[data-act="sequence"],[data-act="hero"]')){
    const {act,value}=el.dataset;
    const line=act==='line'||act==='repeat';
    const seq=act==='sequence';
    const active=!!playback && (seq?playback.mode===value:line?playback.index===Number(value)&&(act!=='repeat'||playback.mode==='repeat'):playback.line.id===value);
    const changed=el.classList.contains('active')!==active;
    if(!changed) continue;
    el.classList.toggle('active',active);
    el.setAttribute('aria-pressed',String(active));
    if(['hero','sound','line'].includes(act)){
      const idle=act==='hero'?'sound':act==='line'?'play':'sound';
      el.querySelector('svg').outerHTML=icon(active?'stop':idle);
    }
    if(act==='hero') el.querySelector('span').textContent=active?'停止':'听发音';
    if(seq) el.innerHTML=active?icon('stop')+'停止':sequenceLabel(value);
  }
}
function playSequence(sequence,index=0,mode='one'){
  clearPlayback();
  const token=epoch;
  function play(i){
    if(token!==epoch)return;
    const line=sequence[i];
    if(!line){clearPlayback();return}
    playback={line,index:i,mode};
    syncPlayback();
    if(mode==='all'||mode==='shadow'){
      const button=document.querySelector(`[data-act="line"][data-value="${i}"]`);
      const bounds=button?.getBoundingClientRect();
      if(bounds && (bounds.top<($('.readerBar')?.getBoundingClientRect().bottom||90)||bounds.bottom>innerHeight-10)){
        button.scrollIntoView({block:'center'});
      }
    }
    audio.src='audio/'+line.id+'.mp3';
    audio.playbackRate=Number(state.speed);
    const fail=()=>{if(token===epoch){clearPlayback();toast('音频暂时无法播放，请再试一次。')}};
    audio.onerror=fail;
    audio.onended=()=>{
      if(token!==epoch)return;
      state.heard[line.id]=true;
      save();
      document.querySelectorAll('.line.active').forEach(el=>el.classList.add('heard'));
      if(mode==='one'||(mode!=='repeat' && i===sequence.length-1)){
        clearPlayback();return;
      }
      const gap=mode==='shadow'?Math.max(2200,audio.duration*1050/state.speed+750):mode==='repeat'?1150:650;
      waiting=setTimeout(()=>play(mode==='repeat'?i:i+1),gap);
    };
    audio.play().catch(fail);
  }
  play(index);
}
acts.sound=id=>playback?.line.id===id?clearPlayback():playSequence([phraseMap.get(id)]);
acts.hero=acts.sound;
let previousFocus;
function showSheet(title,body){
  previousFocus=document.activeElement;
  $('#sheet').innerHTML=`<div class="between"><h2 id="sheetTitle">${title}</h2>${btn('close',icon('close'),'circle','','关闭')}</div>${body}`;
  $('#overlay').hidden=false;
  document.body.classList.add('modal');
  $('#sheet button').focus();
}
acts.close=()=>{
  if($('#overlay').hidden) return;
  $('#overlay').hidden=true;
  document.body.classList.remove('modal');
  previousFocus?.focus({preventScroll:true});
};
$('#overlay').onclick=e=>{if(e.target===$('#overlay')) acts.close()};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('#overlay').hidden)acts.close();else clearPlayback();
  }
  if(e.key==='Tab'&&!$('#overlay').hidden){
    const buttons=[...$('#sheet').querySelectorAll('button,a')];
    if(e.shiftKey && document.activeElement===buttons[0]){e.preventDefault();buttons[buttons.length-1].focus()}
    else if(!e.shiftKey&&document.activeElement===buttons[buttons.length-1]){e.preventDefault();buttons[0].focus()}
  }
});
function speedDisplay(){
  $('#speed').innerHTML=icon('wave')+`<span><span class="speedTitle">语速 </span>${state.speed}×</span>`+icon('down');
  $('#speed').setAttribute('aria-label','语速 '+state.speed+' 倍');
}
$('#speed').onclick=()=>showSheet('播放语速',`<div class="speedList">${[.6,.7,.8,.9,1,1.15].map(s=>btn('speed',`<span>${s}× ${s===.8?' · 默认':s===1?' · 原速':''}</span>${state.speed===s?icon('check'):''}`,'option'+(s===state.speed?' selected':''),s)).join('')}</div>`);
acts.speed=s=>{state.speed=Number(s);audio.playbackRate=state.speed;speedDisplay();save();acts.close()};
speedDisplay();
$('#historyLink').innerHTML=icon('chart')+'<span>学习记录</span>';

const dailyEn=['Let me show you around.','Please have a seat.','How are you today?','Welcome to Changzhi!',"Let's stay in touch.",'Please come this way.','I hope you enjoy your visit.','Nice to meet you.','Thank you for coming.','Safe travels','I hope to see you again soon.','Please take your time.','We look forward to working together.','I am from Changzhi, Shanxi.'];
const daily=dailyEn.map(e=>byName.get(e)).filter(Boolean);
const localTime = () => Date.now()-new Date().getTimezoneOffset()*60000;
let dayIndex = Math.floor(localTime()/86400000)%daily.length;
function heroContent(){
  const line=daily[dayIndex];
  return `<div class="daily"><div class="kicker">${icon('sun')}每日一句<span lang="en">Daily English</span></div>
    <h1 lang="en">${esc(line.en)}</h1><p>${esc(line.zh)}</p>
    <div class="heroActions">${btn('hero',icon('sound')+'<span>听发音</span>','act',line.id)}${btn('nextDaily',icon('refresh')+'换一句','link')}</div></div>`;
}
acts.nextDaily=()=>{
  clearPlayback();dayIndex=(dayIndex+1)%daily.length;
  $('.hero').innerHTML=heroContent();
};
const features=[
  ['lessons','我的课程','Lessons','jade','0 0'],
  ['cards','词汇闪卡','Flashcards','apricot','100% 0'],
  ['speeches','演讲练习','Speeches','blue','0 100%'],
  ['tests','英语测试','Tests','lilac','100% 100%']
];
function home(){
  const today=new Date(localTime()).toISOString().slice(0,10);
  const lesson=lessons.find(book=>book.classDate===today);
  main.innerHTML=`<section class="hero" aria-label="每日一句">${heroContent()}</section>
   ${lesson?`<a class="todayLesson" href="#lesson/${lesson.id}"><b>今日课程</b><span>${esc(lesson.title)}</span>${icon('chevron')}</a>`:''}
   <nav class="tiles" aria-label="学习内容">${features.map(([href,zh,en,theme,pos])=>`<a class="tile ${theme}" href="#${href}"><div><h2>${zh}</h2><small lang="en">${en}</small><span class="tileArrow">${icon('next')}</span></div><div class="art" style="--pos:${pos}" aria-hidden="true"></div></a>`).join('')}</nav>`;
}
function bookRow(book,n,isSpeech=false){
  const [count,total]=progress(book);
  const number=book.tag.match(/\d+/);
  const numeral=!isSpeech&&number?number[0].padStart(2,'0'):icon(isSpeech?'mic':'book');
  return `<a href="#${isSpeech?'speech':'lesson'}/${book.id}" class="item">
    <span class="num ${['jade','apricot','blue','lilac'][n%4]}">${numeral}</span>
    <div class="expand"><h3>${esc(book.title)}</h3><small lang="en">${esc(book.en)}</small>
      ${count?meter(count,total):''}</div><span class="counts">${count===total?icon('check'):count?count+' / '+total:isSpeech?total+' 句':''}</span>${icon('chevron')}</a>`;
}
function catalog(speaking=false){
  const books=speaking?[...speeches].sort((a,b)=>Number(b.id==='intro')-Number(a.id==='intro')):lessons;
  const numbered=books.filter(b=>speaking||b.tag.match(/\d/));
  const extras=books.filter(b=>!numbered.includes(b));
  const rows=bs=>`<div class="panel">${bs.map((book,i)=>bookRow(book,i,speaking)).join('')}</div>`;
  main.innerHTML=(speaking?heading('演讲练习','Speeches'):heading('我的课程','Lessons'))+
    rows(numbered)+(extras.length?'<h2 class="subtitle">专题与复习</h2>'+rows(extras):'');
}
let currentLines=[],bookOpen,sectionIndex,asSpeech;
function sequenceLabel(mode){
  return mode==='shadow'?icon('mic')+'跟读留白':icon('play')+(asSpeech?'整篇播放':'连续播放');
}
function reader(id,group,speaking){
  const book=getBook(id);
  if(!book||!book.groups[group])return home();
  bookOpen=book;sectionIndex=group;asSpeech=speaking;
  const section=book.groups[group];
  currentLines=section.lines;
  state.recent=(speaking?'speech/':'lesson/')+id+'/'+group;
  save();
  const pageUrl=speaking?'speech':'lesson';
  const tabs=book.groups.map((g,i)=>`<a href="#${pageUrl}/${id}/${i}" class="chip ${i===group?'selected':''}" ${i===group?'aria-current="true"':''}>${esc(g.zh.replace('实景对话 · ','对话 · '))}</a>`).join('');
  main.innerHTML=`${back(speaking?'speeches':'lessons',speaking?'演讲练习':'我的课程')}
   <div class="title"><div class="meta">${esc(book.tag)} · <span lang="en">${esc(book.en)}</span></div><h1>${esc(book.title)}</h1></div>
   <div class="readerBar">${book.groups.length>1?'<div class="tabs">'+tabs+'</div>':''}
     <div class="bar">${btn('sequence',sequenceLabel('all'),'act','all')}
       ${speaking?btn('sequence',sequenceLabel('shadow'),'pill','shadow'):btn('sectionList',icon('list')+'目录','link')}
       ${btn('translate',state.hideTranslation?'显示中文':'隐藏中文','link hideCN')}</div></div>
   <div id="lines" class="panel ${state.hideTranslation?'hideTranslation':''}">${currentLines.map((line,i)=>`<div class="lineBox">
    <button data-act="line" data-value="${i}" class="line ${state.heard[line.id]?'heard':''}"><span class="play">${icon('play')}</span><span class="lineText">
     ${line.role?'<b class="role">'+esc(line.role)+'</b>':''}<span lang="en">${esc(line.en)}</span>
     <span class="cn">${esc(line.zh)}</span>${line.note?'<span class="note">'+esc(line.note)+'</span>':''}</span></button>
    ${btn('repeat',icon('repeat'),'repeat',i,'循环跟读 '+line.en)}</div>`).join('')}</div>
   <div class="between bottomLinks">${group?link(pageUrl+'/'+id+'/'+(group-1),icon('back')+'上一节','link'):''}
   ${group+1<book.groups.length?link(pageUrl+'/'+id+'/'+(group+1),'下一节 '+icon('next'),'link'):book.speech?link('speech/'+book.speech,icon('mic')+'练习演讲') : link(speaking?'speeches':'lessons',speaking?'全部演讲':'全部课程','link')}</div>`;
  const active=$('.tabs .selected');
  if(active)active.parentNode.scrollLeft=Math.max(0,active.offsetLeft-10);
}
acts.sectionList=()=>showSheet('课程目录',bookOpen.groups.map((g,i)=>`<a class="option ${i===sectionIndex?'selected':''}" href="#lesson/${bookOpen.id}/${i}" data-sheet-link>${esc(g.zh)}${icon('chevron')}</a>`).join('')+(bookOpen.speech?link('speech/'+bookOpen.speech,icon('mic')+'演讲练习'):''));
$('#sheet').addEventListener('click',e=>{if(e.target.closest('a'))acts.close()});
acts.translate=(_,el)=>{
  state.hideTranslation=!state.hideTranslation;
  $('#lines').classList.toggle('hideTranslation',state.hideTranslation);
  el.textContent=state.hideTranslation?'显示中文':'隐藏中文';
  save();
};
acts.line=value=>playback?.index===+value?clearPlayback():playSequence(currentLines,+value);
acts.repeat=value=>{
  if(playback?.mode==='repeat'&&playback.index===+value)return clearPlayback();
  playSequence(currentLines,+value,'repeat');
  toast('循环跟读中，再点一次即可停止');
};
acts.sequence=mode=>{
  if(playback?.mode===mode)return clearPlayback();
  playSequence(currentLines,0,mode);
  if(mode==='shadow')toast('每句后会停顿，请跟着读。');
};
