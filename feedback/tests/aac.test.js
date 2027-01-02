// Feedback in the communication board. Nothing reaches Google: every request to docs.google.com is answered here and recorded.
const { chromium } = require('playwright');
const fs = require('fs');
const FB = '1FAIpQLSe2UUrBFSZHAYRv9l33rOrsLdpHlYNi3NV_1pzlDorJ5_73Kw', CNT = '1FAIpQLSfFQXTQV5oFuG8Wq4PIvqyEzZCcweVA8s5CI6lX_0aah2l65Q';
const results = [];
const ok = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
async function run(browser, label, opt, expectDevice) {
  const ctx = await browser.newContext(Object.assign({ locale: 'zh-TW' }, opt));
  const posts = []; let net = 'up';
  await ctx.route(/docs\.google\.com/, r => {
    if (net === 'down') return r.abort();
    const q = r.request(); posts.push({ url: q.url(), f: Object.fromEntries(new URLSearchParams(q.postData() || '')) });
    r.fulfill({ status: 200, body: '' });
  });
  await ctx.addInitScript(() => { const sp = window.speechSynthesis; if (sp) sp.speak = () => {}; });
  const page = await ctx.newPage(); const logs = [];
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) logs.push(m.text()); });
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  const fbPosts = () => posts.filter(p => p.url.includes(FB));
  const T = n => label + ': ' + n;
  const click = s => page.click(s);

  await page.goto('http://127.0.0.1:8765/aac/'); await page.waitForSelector('#grid .card'); await page.waitForTimeout(300);
  ok(T('no feedback button while a child is using it'), !(await page.isVisible('[data-ed="feedback"]')));
  await click('#lockBtn'); await page.waitForTimeout(200);
  for (const k of '1234') await page.click('.pad [data-k="' + k + '"]');
  await page.waitForTimeout(400);
  if (await page.isVisible('#modalRoot.open')) {           // iPhone/iPad in a browser tab first shows the add-to-home-screen advice
    const later = page.locator('#modalRoot.open .mfoot .btn').first(); await later.click(); await page.waitForTimeout(300);
    if (await page.isVisible('#modalRoot.open')) { await page.click('#modalRoot.open [data-close]'); await page.waitForTimeout(300); }
  }
  if (!(await page.evaluate(() => document.body.classList.contains('editing')))) {     // unlock once more if the advice ended the first attempt
    await click('#lockBtn'); await page.waitForTimeout(200); for (const k of '1234') await page.click('.pad [data-k="' + k + '"]'); await page.waitForTimeout(400);
  }
  ok(T('edit mode'), await page.evaluate(() => document.body.classList.contains('editing')));
  ok(T('feedback button in the edit bar'), await page.isVisible('[data-ed="feedback"]'));
  const bar = await page.evaluate(() => { const b = document.getElementById('editbar'); return { sw: b.scrollWidth, cw: b.clientWidth, doc: document.documentElement.scrollWidth, vw: innerWidth }; });
  ok(T('edit bar still fits the screen'), bar.sw <= bar.cw + 1 && bar.doc <= bar.vw + 1, JSON.stringify(bar));
  await page.screenshot({ path: 'shots/aac-' + label + '-bar.png' });
  await click('[data-ed="feedback"]'); await page.waitForTimeout(250);
  ok(T('dialog opens, nothing sent'), await page.isVisible('#fbAsk') && fbPosts().length === 0);
  await page.screenshot({ path: 'shots/aac-' + label + '-ask.png' });

  await click('[data-fb="不會設定"]'); await page.waitForTimeout(300);
  let p = fbPosts(); const f = p[0] ? p[0].f : {};
  ok(T('one tap -> one post to the feedback form'), p.length === 1 && p[0].url.endsWith('/d/e/' + FB + '/formResponse'));
  ok(T('post fields'), f['entry.1580314493'] === '溝通板' && f['entry.63884880'] === '2027-01-02' && f['entry.412178217'] === expectDevice && f['entry.1784807940'] === '不會設定' && f['entry.1321393407'] === '' && /^[a-z2-9]{8}$/.test(f['entry.893974059'] || '') && Object.keys(f).length === 6, JSON.stringify(f));
  ok(T('thanks, text box offered'), (await page.textContent('#fbMsg')) === '收到了：不會設定。謝謝你。' && await page.isVisible('#fbText') && !(await page.isVisible('#fbAsk')));
  await page.fill('#fbText', '評估帶入那一頁看不懂'); await page.screenshot({ path: 'shots/aac-' + label + '-more.png' });
  await click('#fbSend'); await page.waitForTimeout(300);
  p = fbPosts();
  ok(T('text -> follow-up post with the same id'), p.length === 2 && p[1].f['entry.1784807940'] === '補充：不會設定' && p[1].f['entry.1321393407'] === '評估帶入那一頁看不懂' && p[1].f['entry.893974059'] === f['entry.893974059']);
  ok(T('done'), !(await page.isVisible('#fbMore')) && (await page.textContent('#fbMsg')) === '收到了，謝謝你。');
  await page.click('#modalRoot.open [data-close2]'); await page.waitForTimeout(200);
  ok(T('closing returns to editing'), !(await page.isVisible('#modalRoot.open')) && await page.evaluate(() => document.body.classList.contains('editing')));

  // own words, empty, offline
  await click('[data-ed="feedback"]'); await page.waitForTimeout(200); await click('#fbOwn'); await page.waitForTimeout(150);
  await click('#fbSend'); await page.waitForTimeout(150);
  ok(T('empty is not sent'), fbPosts().length === 2 && (await page.textContent('#fbMsg')) === '還沒有寫字。');
  await page.fill('#fbText', '希望有台語語音'); net = 'down'; await click('#fbSend'); await page.waitForTimeout(300);
  ok(T('offline: told, words kept in the box'), (await page.textContent('#fbMsg')).startsWith('現在沒有網路') && (await page.inputValue('#fbText')) === '希望有台語語音');
  net = 'up'; await click('#fbSend'); await page.waitForTimeout(300);
  p = fbPosts();
  ok(T('own words sent as 自己寫'), p.length === 3 && p[2].f['entry.1784807940'] === '自己寫' && p[2].f['entry.1321393407'] === '希望有台語語音');
  await page.click('#modalRoot.open [data-close2]'); await page.waitForTimeout(150);

  // the board's own content never travels
  const words = await page.evaluate(() => [...document.querySelectorAll('#grid .card')].slice(0, 6).map(c => c.getAttribute('aria-label')));
  const all = JSON.stringify(posts.map(x => x.f));
  ok(T('no card words in anything sent'), words.length > 0 && words.every(w => !w || !all.includes(w)), words.join(','));
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await page.waitForTimeout(500);
  const cnt = posts.filter(x => x.url.includes(CNT)); const feats = cnt.map(x => x.f['entry.1751685293'] || '').join('|');
  ok(T('counter: 給建議 counted twice, no words'), /給建議=2/.test(feats) && !/台語|評估帶入那一頁/.test(JSON.stringify(cnt)), feats);
  ok(T('no page errors'), logs.length === 0, logs.join(' | '));
  await ctx.close();
}
(async () => {
  fs.mkdirSync('shots', { recursive: true });
  const browser = await chromium.launch();
  await run(browser, 'phone', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' }, 'Android 手機・Chrome');
  await run(browser, 'ipad', { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1' }, 'iPad・Safari');
  await run(browser, 'pc', { viewport: { width: 1366, height: 768 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' }, 'Windows 電腦・Chrome');
  console.log(results.join('\n')); console.log(results.filter(r => r.startsWith('PASS')).length + ' pass, ' + results.filter(r => r.startsWith('FAIL')).length + ' fail');
  await browser.close();
})().catch(e => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });
