'use strict';
// Learned and retry status follows the English recording ID across all lessons.
let round=[],pos=0,flipped=false;
function refill() {
  const pool=subset(state.course).filter(c=>!known(c));
  const review=state.retry.map(id=>cardMap.get(id)).filter(card=>pool.includes(card));
  const rest=randomize(pool.filter(card=>!review.includes(card)));
  const simple=rest.findIndex(c=>c.en.split(/\s+/).length<=3);
  if(simple>0) rest.unshift(...rest.splice(simple,1));
  round=[...review,...rest].slice(0,5);
  pos=0;flipped=false;
}
function cardsPage(){
  if(!lessons.some(b=>b.id===state.course))state.course='';
  refill();showCard();
}
function showCard(){
  clearPlayback();
  const card=round[pos];
  const learned=deck.filter(known).length;
  const allDone=subset(state.course).every(known);
  const isStart=pos===0;
  main.innerHTML=`<div class="studyHead between">${back()}${link('learned','已掌握 '+learned+' '+icon('chevron'),'link')}</div>
  <div class="study">
    <div class="between deckTop"><h1>词汇闪卡</h1>${selectBook(state.course,'deckScope')}</div>
    ${card?`<div class="flex cardMeter">${meter(pos+1,round.length)}<span>${pos+1} / ${round.length}</span></div>
      <article class="panel flash">
        <button data-act="flip" aria-expanded="false" class="promptCard">
          ${cardPicture(card)}
          <span class="flashEn" lang="en">${esc(card.en)}</span>
          <span class="reveal">${icon('open')}点击查看中文</span>
        </button>
        ${sound(card)}
      </article>
      <div class="answers">${btn('review',icon('refresh')+'再练练','pill','retry')+btn('review',icon('check')+'已掌握','act','learned')}</div>`:
      `<div class="panel setup"><div class="setupIcon jade">${icon('check')}</div>
        <h2>${allDone?'已全部掌握！':'这组练完了！'}</h2>
        ${allDone?(state.course?btn('deckScope','复习全部课程','act wide',''):link('learned','查看已掌握的内容','act wide')):btn('again','再练一组 '+icon('next'),'act wide')}
        ${link('home','返回首页','link')}</div>`}
   </div>`;
  if(card){
    let x,y;
    const panel=$('.promptCard');
    panel.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY};
    panel.ontouchend=e=>{
      const t=e.changedTouches[0];
      if(Math.abs(t.clientX-x)>60&&Math.abs(t.clientY-y)<45)acts.flip();
    };
    if(!isStart)playSequence([card]);
  }
}
acts.flip=()=>{
  const card=round[pos];
  flipped=!flipped;
  $('.promptCard').setAttribute('aria-expanded',String(flipped));
  $('.reveal').innerHTML=flipped?esc(card.zh):icon('open')+'点击查看中文';
  if(flipped&&playback?.line.id!==card.id)playSequence([card]);
};
acts.deckScope=id=>{state.course=id;save();cardsPage()};
acts.review=choice=>{
  const card=round[pos];
  if(!card)return;
  state.retry=state.retry.filter(item=>item!==card.id);
  if(choice==='learned')state.learned[card.id]=true;
  else state.retry.push(card.id);
  pos++;flipped=false;save();showCard();
};
acts.again=()=>{refill();showCard();if(round.length)playSequence([round[0]])};
