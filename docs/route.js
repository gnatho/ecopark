'use strict';
function route(){
  acts.close();
  clearPlayback();
  $('#message').textContent='';
  const [page,id,num]=(location.hash.slice(1)||'home').split('/');
  document.body.classList.toggle('home',page==='home');
  const routes={
    home,lessons:()=>catalog(false),speeches:()=>catalog(true),
    lesson:()=>reader(id,Number(num||0),false),
    speech:()=>reader(id,Number(num||0),true),
    tests:testStart,history:historyPage,
    cards:cardsPage,learned:learnedPage
  };
  if(!Object.prototype.hasOwnProperty.call(routes,page))return location.replace('#home');
  routes[page]();
  window.scrollTo(0,0);
  main.focus({preventScroll:true});
  const head=main.querySelector('h1')?.textContent;
  document.title=page==='home'||!head?'书院英语 · Academy English':head+' · 书院英语';
}
window.addEventListener('hashchange',route);
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');
  if(a && a.hash===location.hash && !e.defaultPrevented){e.preventDefault();route()}
});
window.addEventListener('pagehide',clearPlayback);
route();
