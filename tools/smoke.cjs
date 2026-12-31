/* Optional local checks. Install playwright-core and use an existing Chromium browser. */
const {chromium} = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const site = path.resolve(__dirname,'..','docs');
const url=process.argv[2]||pathToFileURL(path.join(site,'index.html')).href;
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM}:{channel:'chrome'})});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Singapore'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('requestfailed',r=>{if(!r.failure().errorText.includes('ABORTED'))errors.push(r.url()+' '+r.failure().errorText)});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())});
    const click=selector=>page.locator(selector).first().click({timeout:7000});
    const go=async hash=>{
      await page.evaluate(h=>location.hash=h,hash);
      await page.waitForTimeout(65);
    };
    const waitForSound=()=>page.waitForFunction(()=>!audio.paused && audio.currentTime>0.01,null,{timeout:10000});
    await page.goto(url,{waitUntil:'load'});
    await page.waitForSelector('.hero',{timeout:8000});
    assert.equal(await page.locator('.tile').count(),4);
    const manifest=await page.evaluate(()=>({
      ids:[...new Set([...lessons,...speeches].flatMap(linesOf).map(l=>l.id))],
      size:deck.length,unmapped:deck.filter(c=>pictures[c.en]===undefined).map(c=>c.en),
      n:lessons.length,dialogs:lessons.flatMap(linesOf).filter(l=>l.role).length
    }));
    console.log('Content',manifest.n,'lessons',manifest.ids.length,'recordings',manifest.size,'unique review items',manifest.dialogs,'dialogue turns');
    for(const id of manifest.ids)assert(fs.statSync(path.join(site,'audio',id+'.mp3')).size>1500);
    assert.deepEqual(manifest.unmapped,[]);
    assert.equal(await page.evaluate(()=>state.speed),.8);
    await click('[data-act=hero]');await waitForSound();
    assert.equal(await page.evaluate(()=>audio.playbackRate),.8);
    await click('[data-act=nextDaily]');
    assert(await page.evaluate(()=>audio.paused));
    await click('#speed');await click('[data-act=speed][data-value="0.9"]');
    await page.reload();assert.equal(await page.evaluate(()=>state.speed),.9);
    await click('.tile');await click('.panel .item');
    await click('.line');await waitForSound();
    await page.waitForFunction(()=>state.heard[currentLines[0].id]);
    await click('.repeat');await waitForSound();
    await page.waitForFunction(()=>!!playback && audio.ended);
    await waitForSound();
    await click('.repeat');assert(await page.evaluate(()=>!playback));
    await click('[data-act=translate]');assert(!await page.locator('.cn').first().isVisible());
    await click('[data-act=translate]');
    await click('[data-act=sequence]');await page.waitForFunction(()=>playback?.index===1);
    await click('[data-act=sectionList]');await click('#sheet a:nth-of-type(2)');
    await page.waitForFunction(()=>sectionIndex===1,null,{timeout:3000});
    assert(await page.evaluate(()=>audio.paused && !playback));
    await go('speeches');await click('.panel .item');
    await click('[data-value=shadow]');await waitForSound();
    assert.equal(await page.evaluate(()=>playback.mode),'shadow');
    await go('cards');
    await page.selectOption('[data-select=deckScope]','01-hello');
    const first=await page.evaluate(()=>round[pos].id);
    await click('.promptCard');await waitForSound();
    await click('[data-value=learned]');
    const second=await page.evaluate(()=>round[pos].id);
    for(let i=0;i<4;i++)await click('[data-value=retry]');
    assert.equal(await page.locator('.study h2').innerText(),'这组练完了！');
    await page.reload();
    assert(await page.evaluate(([first,second])=>!!state.learned[first]&&!round.some(c=>c.id===first)&&round[0].id===second,[first,second]));
    await click('a[href="#learned"]');await click('[data-act=restore]');
    assert(await page.evaluate(id=>!state.learned[id]&&state.retry[0]===id,first));
    await go('tests');await click('[data-act=testGo]');await waitForSound();
    await click('.back');await page.waitForSelector('[data-act=testGo]');
    await click('[data-act=testGo]');
    assert.equal(await page.evaluate(()=>new Set(quiz.questions.map(q=>q.line.id)).size),10);
    for(let i=0;i<10;i++){
      const pick=await page.evaluate(correct=>{
        const q=quiz.questions[quiz.n];
        return q.options.find(c=>(c.id===q.line.id)===correct).id;
      },i!==0);
      await click('.choice[data-value="'+pick+'"]');
      assert.equal(await page.locator('.correct').count(),1);
      await click('[data-act=testNext]');
    }
    assert.equal(await page.locator('.score').innerText(),'9 / 10');
    await click('a[href="#tests"]');await page.waitForSelector('[data-act=testGo]');
    await page.reload();
    assert.equal(await page.evaluate(()=>state.rounds[0].score),9);
    console.log('Audio, repeat, sequence, speed persistence, speech, quiz, review and history passed');
    // Exercise the local calendar boundary even when the test runs after class.
    const dated=await page.evaluate(()=>lessons.find(b=>b.classDate));
    if(dated){
      const midnight=Date.parse(dated.classDate+'T00:00:00+08:00');
      await page.clock.setFixedTime(midnight);
      await go('home');
      assert.equal(await page.locator('.todayLesson').getAttribute('href'),'#lesson/'+dated.id);
      await click('.todayLesson');
      await page.waitForSelector('.line');
      assert.equal(await page.evaluate(()=>bookOpen.id),dated.id);
      await page.clock.setFixedTime(midnight+86400000);
      await go('home');
      assert.equal(await page.locator('.todayLesson[href="#lesson/'+dated.id+'"]').count(),0);
      await go('lessons');
      assert.equal(await page.locator('a[href="#lesson/'+dated.id+'"]').count(),1);
      await page.clock.setFixedTime(midnight);
      console.log('Class day shortcut and permanent lesson link passed');
    }
    for(const width of [320,360,390,430,768,1280]){
      await page.setViewportSize({width,height:800});
      const issues=await page.evaluate(()=>{
        const issues=[];
        const check=name=>{if(document.documentElement.scrollWidth>innerWidth+1)issues.push(name)};
        for(let i=0;i<daily.length;i++){dayIndex=i;home();check('daily '+i)}
        for(const b of [...lessons,...speeches])for(const [i,g] of b.groups.entries()){
          reader(b.id,i,speeches.includes(b));check(b.title+g.zh);
        }
        testStart();check('tests');cardsPage();check('cards');
        return issues;
      });
      assert.deepEqual(issues,[]);
    }
    await page.waitForTimeout(200);
    assert.deepEqual(errors,[]);
    console.log('Layout and resource checks passed at six widths');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
