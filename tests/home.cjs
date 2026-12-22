// Run with Playwright against a local server mounted at /KP/.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const home = process.env.KP_URL || "http://127.0.0.1:8216/KP/";
const screens = [[320,568],[360,800],[375,812],[390,844],[430,932],[768,1024],[1024,768],
  [1280,720],[1366,768],[1440,900],[1536,864],[1912,901],[1920,1080],
  [1440,900,1.25],[1440,900,2],[1366,768,1.25],[1366,768,2]];
const failures = [];
async function ready(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img=>img.hasAttribute("src")).map(img => {
      img.loading = "eager";
      return img.decode();
    }));
  });
}
async function run(browser) {
  for (const [w,h,scale=1] of screens) {
    const width = Math.floor(w/scale), height = Math.floor(h/scale);
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,
      reducedMotion:"reduce",hasTouch:width<600,permissions:["clipboard-read","clipboard-write"]});
    page.setDefaultTimeout(4500);
    page.on("pageerror", e => failures.push(e.message));
    page.on("response", r => {
      if(r.url().startsWith(home) && !r.ok()) failures.push(r.url());
    });
    await page.addInitScript(() => {
      window.events = [];
      window.DOMIAN_HOME_ANALYTICS = name => window.events.push(name);
    });
    await page.goto(home);
    await ready(page);
    const el = selector => page.locator(selector);
    const check = async () => {
      const bad = await page.evaluate(() => [...document.querySelectorAll("body, h1,h2,h3,summary,.btn,dialog,.facts,.chart,.bar,section,figure,output")]
        .filter(e=>e.clientWidth && e.scrollWidth > e.clientWidth+1).map(e=>[e.tagName,e.className,e.scrollWidth,e.clientWidth]));
      assert.deepEqual(bad,[], String(width)+" "+JSON.stringify(bad));
    };
    const shot = async name => {
      if (process.env.SHOTS && scale===1 && [390,1366,1440,1912].includes(width)) {
        await page.screenshot({path:process.env.SHOTS+"/after-"+width+"-"+name+".png"});
      }
    };
    await check();
    assert.equal(await el("h1").count(),1);
    const cta = await el(".hero .btn").boundingBox();
    if (scale===1) assert(cta.y+cta.height<=height);
    if (width>=1024) {
      const facts = await el(".facts").boundingBox();
      assert(facts.y+facts.height<=height);
    }
    const body = await el("body").textContent();
    assert(!body.includes("7%"));
    for (const str of ["40%","30%","5 000 000 ₽","Максимальный размер роялти — 4%","Роялти 2%*","87,2 млн ₽","Более 84 млн ₽"]) assert(body.includes(str),str);
    assert.equal(await el(".shares b").allTextContents().then(x=>x.join("/")),"40%/30%/30%");
    assert.equal(await el("table,#rates").count(),0);
    assert(!body.includes("3,5%") && !body.includes("2,5%") && !body.includes("100 000 ₽"));
    assert.equal(await el(".history,.hero .rate").count(),0);
    assert.equal(await el(".photos a").count(),12);
    assert.equal(await el("a[href^='details/']").count(),0);
    await shot("hero");
    await el(".hero .link").click();
    await shot("figures");
    for (const [key,values] of [["year_2025","60,2 56,5 53,4 34,5 30,7"],["h1_2026","44,4 34,8 17,5 16,9 14,9"],["nov_2026","84 63,9 47 45,4 41,7"]]) {
      await el("[data-period="+key+"]").click();
      assert.deepEqual(await el(".chart li").allTextContents(),values.split(" ").map(x=>x+" млн ₽"));
      assert((await el("#period").innerText()).includes(key.slice(-4)));
      await check();
    }
    assert((await el(".daily").innerText()).includes("250 000"));
    assert((await el("#leader").innerText()).includes("Более 84"));
    await el("#growth").evaluate(e=>e.scrollIntoView());
    await shot("growth");
    await el("#pause").click();
    await page.waitForTimeout(330);
    await el("#pause").click();
    const stopped = await el("#elapsed").innerText();
    await page.waitForTimeout(280);
    assert.equal(await el("#elapsed").innerText(),stopped);
    assert(!stopped.includes("/мин"));
    for (const [value,result] of [["0","0 ₽"],["500000","4% — 20 000"],["500001","4% — 20 000,04"],
      ["1000000","4% — 40 000"],["1000001","3,5% — 35 000,04"],
      ["2000000","3,5% — 70 000"],["2000001","3% — 60 000,03"],
      ["3000000","3% — 90 000"],["3000001","2,5% — 75 000,03"],
      ["4999999","2,5% — 124 999,98"],["4999999,99","2,5% — 125 000"],["5000001","2% — 100 000,02"],["5 000 000","2% — 100 000"],["7000000","140 000"],["-1","неотрицательную"],["",""]]) {
      await el("#volume").fill(value);
      if (!value) assert.equal(await el("output").innerText(),"");
      assert((await el("output").innerText()).replace(/\s/g," ").includes(result),value);
    }
    if (w===1440 && scale===1 && process.env.SHOTS) {
      await el("#volume").fill("5 000 000");
      await el(".calc").screenshot({path:process.env.SHOTS+"/royalty.png"});
    }
    for (const summary of await el("#questions summary").all()) {
      await summary.click();
      assert(await summary.evaluate(s=>s.parentElement.open));
      await check();
      await summary.click();
    }
    for (const link of await el(".rate").all()) {
      await link.click();
      assert(await el("#royalty").evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight+1));
    }
    for (const summary of await el(".choices summary").all()) {
      if (!await summary.evaluate(s=>s.parentElement.open)) await summary.click();
      await summary.locator("..").locator("a").click();
      assert((await el("textarea").inputValue()).includes(await summary.innerText()));
      await page.keyboard.press("Escape");
    }
    await page.evaluate(()=>window.scrollTo(0,0));
    for (const button of await el(":is([data-tour],[data-request]):visible").all()) {
      await button.click();
      await el("#request").waitFor();
      await check();
      if (await button.evaluate(e=>!!e.closest(".hero"))) {
        await shot("contact");
        for (const key of ["number","message"]) {
          await el("[data-copy="+key+"]").click();
          await page.waitForFunction(k=>document.querySelector('[role=status]').innerText.startsWith(k),key==="number"?"Номер":"Текст скопирован");
          assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),key==="number"?"+7 (863) 300-00-04":await el("textarea").inputValue());
        }
      }
      if (await button.evaluate(e=>e.hasAttribute("data-tour"))) assert((await el("textarea").inputValue()).includes("посетить"));
      await page.keyboard.press("Escape");
      assert(await button.evaluate(e=>document.activeElement===e));
    }
    assert(await el(".call").evaluateAll(links=>links.every(a=>a.href==="tel:+78633000004" && a.textContent.includes("Позвонить"))));
    assert(await page.evaluate(()=>events.every(e=>/^[a-z_]+$/.test(e)&&!e.includes("success"))));
    await el("#support .link").click();
    await page.waitForURL(home+"#gallery");
    await shot("gallery");
    assert.equal(await el(".photos a:visible").count(),6);
    await el("#more").click();
    assert.equal(await el(".photos a:visible").count(),12);
    await el("#more").click();
    assert.equal(await el(".photos a:visible").count(),6);
    await el(".photos a").first().click();
    await el("#viewer").waitFor();
    await page.keyboard.press("ArrowLeft");
    assert((await el("#viewer span").innerText()).startsWith("12 /"));
    await page.keyboard.press("ArrowRight");
    assert((await el("#viewer span").innerText()).startsWith("1 /"));
    await page.keyboard.press("Escape");
    assert(await el(".photos a").first().evaluate(e=>e===document.activeElement));
    await el("#budget").evaluate(e=>e.scrollIntoView());
    await el("#construction").evaluate(e=>e.scrollIntoView({block:"center"}));
    await shot("office");
    assert(await el(".iso.is-final").isVisible());
    await el("#contact").evaluate(e=>e.scrollIntoView());
    await shot("final");
    assert(await el(".final-illustration img").isVisible());
    await page.goto(home+"details/#system");
    await el("#system-steps [data-i]").first().waitFor({state:"attached"});
    assert.equal(await el("#system-steps [data-i]").count(),8);
    await page.close();
    console.log("OK",w,h,scale);
  }
  for(const hero of ["b","c","none"]) {
    const page = await browser.newPage({javaScriptEnabled:hero!=="none",viewport:{width:360,height:800}});
    await page.route("https://**",route=>route.abort());
    await page.goto(home+"?hero="+hero);
    assert(await page.locator("h1").isVisible());
    assert(await page.locator("#budget .rate").isVisible());
    assert(await page.locator("#contact .call").isVisible());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close();
  }
  const page = await browser.newPage({reducedMotion:"no-preference",viewport:{width:1366,height:768}});
  await page.goto(home);
  await ready(page);
  await page.locator("#construction").scrollIntoViewIfNeeded();
  await page.locator(".iso-tile.is-on").first().waitFor();
  await page.locator("#replay").click();
  assert.equal(await page.locator("#replay").innerText(),"Продолжить");
  await page.locator("#replay").click();
  await page.locator(".iso.is-final").waitFor({timeout:12000});
  assert.equal(await page.locator(".iso-tile.is-gather:not(.iso-label)").count(),8);
  await page.waitForTimeout(1400);
  assert(await page.locator(".bld-part").evaluateAll(parts=>parts.length>2 && parts.every(x=>getComputedStyle(x).opacity==="1")));
  await page.locator("#replay").click();
  assert.equal(await page.locator(".is-final").count(),0);
  assert((await page.locator("#elapsed").innerText()).includes("₽"));
  await page.goto(home+"start/?hero=b#system");
  await page.waitForURL(home+"details/?hero=b#system");
  assert.deepEqual(failures,[]);
  console.log("Fallbacks, legacy redirects, resources OK");
}
(async()=>{
  const browser = await chromium.launch();
  try { await run(browser); } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
