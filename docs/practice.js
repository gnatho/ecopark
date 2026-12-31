'use strict';
const selectBook=(value,action)=>`<select aria-label="选择课程" data-select="${action}"><option value="">全部课程</option>${lessons.map(b=>`<option value="${b.id}" ${b.id===value?'selected':''}>${b.tag} · ${esc(b.title)}</option>`).join('')}</select>`;
main.addEventListener('change',e=>{
  if(e.target.dataset.select)acts[e.target.dataset.select](e.target.value);
});
const subset=course=>deck.filter(c=>!course || c.sources.includes(course));
const known=c=>!!state.learned[c.id];
const keepShort=c=>c.en.split(/\s+/).length<=10 && !c.en.startsWith('I am Guo');
function cardList(cards,restore=false){
  return `<section class="panel">${cards.map(c=>`<div class="item">${sound(c)}<div class="expand"><h3 lang="en">${esc(c.en)}</h3><small>${esc(c.zh)}</small></div>${restore?btn('restore','重新复习','link',c.id):''}</div>`).join('')}</section>`;
}
function historyPage(){
  const count = lessons.filter(b=>{const [a,n]=progress(b);return a===n}).length;
  const learned=deck.filter(known);
  const recent=getBook(state.recent.split('/')[1]);
  main.innerHTML=heading('学习记录','My progress')+`
    <div class="panel metrics">
      <div><b>${count}</b>已听完课程</div><a href="#learned"><b>${learned.length}</b>已掌握 ${icon('chevron')}</a>
      <div><b>${state.rounds.length}</b>完成测试</div>
    </div>
    ${recent?`<h2 class="subtitle">上次学习</h2><a class="panel item" href="#${esc(state.recent)}">${icon('sound')}<div class="expand">${esc(recent.title)}</div>继续 ${icon('next')}</a>`:''}
    <h2 class="subtitle">测试记录</h2>
    <div class="panel">${state.rounds.map(r=>`<div class="item"><div class="expand">${esc(r.name)}<small>${new Date(r.date).toLocaleDateString('zh-CN')}</small></div><strong>${r.score} / ${r.total}</strong></div>`).join('')||'<p class="empty">暂无记录</p>'}</div>
    <p class="fine">学习记录仅保存在此浏览器中，清除网站数据后将丢失。</p>`;
}
function learnedPage(){
  const learned=deck.filter(known);
  main.innerHTML=heading('已掌握','Learned items','cards','词汇闪卡')+(learned.length?cardList(learned,true):'<div class="panel empty">还没有标记为已掌握的内容</div>');
}
acts.restore=id=>{
  delete state.learned[id];
  state.retry=[id,...state.retry.filter(v=>v!==id)];
  save();clearPlayback();learnedPage();toast('已放回复习列表');
};

// A test is a snapshot. Revealing an answer never changes its score or the learned list.
let quiz, quizScope='',includeLearned=false;
const quizDeck=scope=>subset(scope).filter(keepShort);
function testStart(){
  const active=quizDeck(quizScope).filter(c=>!known(c));
  const limited=!includeLearned && active.length<10;
  main.innerHTML=heading('英语测试','Tests')+`
    <div class="panel setup">
      <div class="setupIcon lilac">${icon('pencil')}</div>
      <h2>随机 10 题</h2>
      <p>听发音、选词义、看中文选英文</p>
      ${selectBook(quizScope,'quizScope')}
      <label class="checkRow"><input type="checkbox" id="withKnown" ${includeLearned?'checked':''}>包括已掌握的内容</label>
      ${limited?'<p class="warn">未掌握的内容不足 10 条，请扩大范围或勾选上方选项。</p>':''}
      <button class="act wide" data-act="testGo" ${limited?'disabled':''}>开始测试 ${icon('next')}</button>
    </div>`;
  $('#withKnown').onchange=e=>{includeLearned=e.target.checked;testStart()};
}
acts.quizScope=id=>{quizScope=id;testStart()};
const overlaps=[
 ['Big','Large'],['Great','Excellent','Wonderful'],['I am glad to meet you all.','I am pleased to meet you all.','Nice to meet you.',"It's very nice to meet you.",'It is an honor to meet you.'],
 ['Say','Talk','Speak'],['Offer','Provide'],['Enjoy','Like'],['Look','See'],['Key','Important'],['Phase','Stage'],['In short','To summarize'],
 ['Warm','It is a bit warm today.'],['Global','International'],['We are now building Xiongshan Academy in Changzhi, Shanxi.','We are now building Xiongshan Academy in Changzhi.'],
 ['Excuse me, where is the restroom?','Excuse me, could you point me toward the restroom?'],
 ['Please follow me.','Please follow me. I will lead the way.','Please come this way.']
];
function alternatives(question,pool){
  const used=[question];
  const similarLength=x=> (x.en.split(' ').length<=3)===(question.en.split(' ').length<=3);
  for(const entry of [...randomize(pool.filter(similarLength)),...randomize(pool),...randomize(deck.filter(keepShort))]){
    if(used.some(u=>u.id===entry.id||u.zh===entry.zh||overlaps.some(g=>g.includes(u.en)&&g.includes(entry.en))))continue;
    used.push(entry);
    if(used.length===4)break;
  }
  return randomize(used);
}
acts.testGo=()=>{
  const pool=quizDeck(quizScope).filter(c=>includeLearned||!known(c));
  if(pool.length<10)return testStart();
  const questions=randomize(pool).slice(0,10).map((line,i)=>({line,options:alternatives(line,pool),type:i%3}));
  quiz={n:0,questions,name:getBook(quizScope)?.title||'全部课程',score:0};
  showQuestion();
};
function showQuestion(){
  clearPlayback();
  const q=quiz.questions[quiz.n],line=q.line;
  const prompt=['听录音，选择中文意思','选择正确的英文','选择正确的中文意思'][q.type];
  main.innerHTML=`${back('tests','退出测试')}<div class="quiz">
    <div class="between"><h2>${prompt}</h2><span>${quiz.n+1} / 10</span></div>${meter(quiz.n+1,10)}
    <div class="prompt">${q.type===0?sound(line):q.type===1?`<span>${esc(line.zh)}</span>`:`<span lang="en">${esc(line.en)}</span>${sound(line)}`}</div>
    <div class="options">${q.options.map((opt,i)=>btn('answer',`<b>${'ABCD'[i]}</b><span lang="${q.type===1?'en':'zh-CN'}">${esc(q.type===1?opt.en:opt.zh)}</span>`,'choice',opt.id)).join('')}</div>
    <div id="feedback" role="status"></div></div>`;
  window.scrollTo(0,0);
  if(q.type===0)playSequence([line]);
}
acts.answer=id=>{
  const q=quiz.questions[quiz.n];
  if(q.pick)return;
  q.pick=id;
  const good=q.line.id===id;
  if(good)quiz.score++;
  document.querySelectorAll('.choice').forEach(el=>{
    el.disabled=true;
    if(el.dataset.value===q.line.id){el.classList.add('correct');el.innerHTML+=icon('check')}
    else if(el.dataset.value===id){el.classList.add('wrong');el.innerHTML+=icon('close')}
  });
  $('#feedback').innerHTML=`<div class="item">${sound(q.line)}<div class="expand"><strong>${good?'答对了！':'正确答案'}</strong> <span lang="en">${esc(q.line.en)}</span><small>${esc(q.line.zh)}</small></div></div>
   ${btn('testNext',(quiz.n===9?'查看成绩':'下一题')+icon('next'),'act wide')}`;
  if(quiz.n===9){
    state.rounds.unshift({score:quiz.score,total:10,name:quiz.name,date:Date.now()});
    save();
  }
  if(q.type!==0||!playback)playSequence([q.line]);
  $('#feedback').scrollIntoView({block:'nearest'});
};
acts.testNext=()=>{
  if(++quiz.n<10)return showQuestion();
  clearPlayback();
  const mistakes=quiz.questions.filter(q=>q.pick!==q.line.id).map(q=>q.line);
  main.innerHTML=`${back()}<div class="panel setup"><h1>测试完成</h1>
    <div class="score">${quiz.score}<small> / 10</small></div>
    ${btn('testGo',icon('refresh')+'再测一次','act wide')}
    ${link('tests','更换范围','link')}</div>
    ${mistakes.length?'<h2 class="subtitle">错题回顾</h2>'+cardList(mistakes):'<p class="fine">全部答对了！</p>'}`;
  window.scrollTo(0,0);
};
