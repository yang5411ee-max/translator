// Feedback in the magnifier. Nothing reaches Google: every request to docs.google.com is answered here and recorded.
const { chromium } = require('playwright');
const fs = require('fs');
const ARGS = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader'];
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const FB = '1FAIpQLSe2UUrBFSZHAYRv9l33rOrsLdpHlYNi3NV_1pzlDorJ5_73Kw', CNT = '1FAIpQLSfFQXTQV5oFuG8Wq4PIvqyEzZCcweVA8s5CI6lX_0aah2l65Q';
const results = [];
const ok = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
(async () => {
  fs.mkdirSync('shots', { recursive: true });
  const clip = __dirname + '/doc.y4m';     // any .y4m clip of a document; without one Chrome's own test pattern is the camera
  const browser = await chromium.launch({ args: fs.existsSync(clip) ? [...ARGS, '--use-file-for-fake-video-capture=' + clip] : ARGS });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW', userAgent: UA });
  await ctx.grantPermissions(['camera']);
  const posts = []; let net = 'up';
  await ctx.route(/docs\.google\.com/, r => {
    if (net === 'down') return r.abort();
    const q = r.request(); posts.push({ url: q.url(), f: Object.fromEntries(new URLSearchParams(q.postData() || '')) });
    r.fulfill({ status: 200, body: '' });
  });
  await ctx.addInitScript(() => {
    window.__spoken = []; const sp = window.speechSynthesis;
    if (sp) { sp.speak = u => { window.__spoken.push(u.text); }; }
    navigator.vibrate = () => true;
  });
  const page = await ctx.newPage(); const logs = [];
  page.on('console', m => { if (m.type() === 'error' && !/GPU stall|ERR_FAILED/.test(m.text())) logs.push(m.text()); });
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  const fbPosts = () => posts.filter(p => p.url.includes(FB));
  const spoken = () => page.evaluate(() => window.__spoken.slice());
  const S = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__kuoshiji.S())));

  await page.goto('http://127.0.0.1:8765/magnifier/');
  await page.tap('#bStart'); await page.waitForTimeout(1500);
  await page.tap('#coachOk'); await page.waitForTimeout(200); await page.tap('#a2hsLater'); await page.waitForTimeout(600);
  ok('camera running', (await page.evaluate(() => window.__kuoshiji.st.started)) === true);

  // entry point
  await page.tap('#bMore'); await page.waitForTimeout(200);
  ok('version label says 1.9', (await page.textContent('#ver')).startsWith('擴視機 1.9'), await page.textContent('#ver'));
  await page.locator('#bFb').scrollIntoViewIfNeeded(); await page.waitForTimeout(150);
  await page.screenshot({ path: 'shots/fb-sheet.png' });
  await page.tap('#bFb'); await page.waitForTimeout(250);
  ok('feedback page opens, sheet closes', await page.isVisible('#fb') && !(await page.isVisible('#sheet')));
  ok('opening it sends nothing', fbPosts().length === 0);
  ok('it is announced', (await spoken()).some(t => t.startsWith('給我們建議')));
  await page.screenshot({ path: 'shots/fb-ask.png' });
  const box = await page.evaluate(() => [...document.querySelectorAll('#fbAsk .btn')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(b).fontSize]; }));
  ok('choices are big buttons', box.length === 5 && box.every(b => b[0] > 300 && b[1] >= 64), JSON.stringify(box[0]));

  // one tap sends
  const before = await S(); const chip0 = await page.textContent('#chipZ');
  await page.tap('[data-fb="唸出來認錯字"]'); await page.waitForTimeout(300);
  let p = fbPosts();
  ok('one tap -> one post', p.length === 1, String(p.length));
  const f = p[0] ? p[0].f : {};
  ok('post: tool', f['entry.1580314493'] === '擴視機', f['entry.1580314493']);
  ok('post: version', f['entry.63884880'] === '1.9', f['entry.63884880']);
  ok('post: device is coarse', f['entry.412178217'] === 'Android 手機・Chrome', f['entry.412178217']);
  ok('post: choice', f['entry.1784807940'] === '唸出來認錯字', f['entry.1784807940']);
  ok('post: no text', f['entry.1321393407'] === '');
  ok('post: id is 8 chars', /^[a-z2-9]{8}$/.test(f['entry.893974059'] || ''), f['entry.893974059']);
  ok('post: only these six fields', Object.keys(f).length === 6, Object.keys(f).join(','));
  ok('goes to the feedback form endpoint', p[0] && p[0].url.endsWith('/d/e/' + FB + '/formResponse'));
  ok('thanks shown and said', (await page.textContent('#fbMsg')) === '收到了：唸出來認錯字。謝謝你。' && (await spoken()).includes('收到了：唸出來認錯字。謝謝你。'));
  ok('text box offered, choices gone', await page.isVisible('#fbText') && !(await page.isVisible('#fbAsk')));
  await page.screenshot({ path: 'shots/fb-more.png' });

  // typing must not drive the camera (c = colour, g = guide, + = zoom, space = freeze)
  await page.tap('#fbText'); await page.keyboard.type('c g l + - 招牌的字認錯，藥袋很準'); await page.waitForTimeout(200);
  const after = await S();
  ok('typing does not change settings', JSON.stringify(after.color) === JSON.stringify(before.color) && after.guide === before.guide && (await page.textContent('#chipZ')) === chip0 && !(await page.evaluate(() => window.__kuoshiji.st.frozen)));
  ok('text box is readable', await page.evaluate(() => { const c = getComputedStyle(document.getElementById('fbText')); return parseFloat(c.fontSize) >= 24 && c.color === 'rgb(255, 255, 255)'; }));
  await page.tap('#fbSend'); await page.waitForTimeout(300);
  p = fbPosts();
  ok('text -> second post', p.length === 2);
  ok('second post: marked as follow-up, same id', p[1] && p[1].f['entry.1784807940'] === '補充：唸出來認錯字' && p[1].f['entry.893974059'] === f['entry.893974059'], p[1] && p[1].f['entry.1784807940']);
  ok('second post: the words', p[1] && p[1].f['entry.1321393407'] === 'c g l + - 招牌的字認錯，藥袋很準', p[1] && p[1].f['entry.1321393407']);
  ok('done: text box gone, thanks', !(await page.isVisible('#fbMore')) && (await page.textContent('#fbMsg')) === '收到了，謝謝你。');
  ok('text box emptied', (await page.inputValue('#fbText')) === '');
  await page.tap('#fbClose'); await page.waitForTimeout(200);
  ok('close returns to the camera', !(await page.isVisible('#fb')) && (await page.evaluate(() => window.__kuoshiji.st.started)));

  // in my own words
  await page.tap('#bMore'); await page.waitForTimeout(150); await page.locator('#bFb').scrollIntoViewIfNeeded(); await page.tap('#bFb'); await page.waitForTimeout(250);
  ok('reopening starts fresh', await page.isVisible('#fbAsk') && (await page.textContent('#fbMsg')) === '');
  await page.tap('#fbOwn'); await page.waitForTimeout(200);
  ok('own words: nothing sent yet', fbPosts().length === 2);
  await page.tap('#fbSend'); await page.waitForTimeout(200);
  ok('own words: empty is not sent', fbPosts().length === 2 && (await page.textContent('#fbMsg')) === '還沒有寫字。');
  await page.fill('#fbText', '=cmd|calc  希望可以  存照片\n第二行'); await page.tap('#fbSend'); await page.waitForTimeout(300);
  p = fbPosts();
  ok('own words: sent as 自己寫, new id', p.length === 3 && p[2].f['entry.1784807940'] === '自己寫' && p[2].f['entry.893974059'] !== f['entry.893974059']);
  ok('own words: formula-looking text is defused, spaces tidied', p[2] && p[2].f['entry.1321393407'] === '：=cmd|calc 希望可以 存照片 第二行', p[2] && p[2].f['entry.1321393407']);
  // Escape closes
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok('Escape closes the page', !(await page.isVisible('#fb')));

  // read aloud
  await page.tap('#bMore'); await page.waitForTimeout(150); await page.locator('#bFb').scrollIntoViewIfNeeded(); await page.tap('#bFb'); await page.waitForTimeout(200);
  await page.tap('#fbRead'); await page.waitForTimeout(150);
  const last = (await spoken()).slice(-1)[0] || '';
  ok('read aloud names the choices and says what is sent', last.includes('我想自己說') && last.includes('不會送畫面和照片') && last.includes('沒辦法回覆'), last.slice(0, 40));

  // no network: nothing sent, the person is told, can try again
  net = 'down';
  await page.tap('[data-fb="很好用"]'); await page.waitForTimeout(300);
  ok('offline: told, choices stay', (await page.textContent('#fbMsg')).startsWith('現在沒有網路，沒有送出') && await page.isVisible('#fbAsk'));
  net = 'up';
  await page.tap('[data-fb="很好用"]'); await page.waitForTimeout(300);
  ok('online again: sent', fbPosts().length === 4 && fbPosts()[3].f['entry.1784807940'] === '很好用');
  await page.tap('#fbClose');

  // daily limit
  await page.evaluate(() => { const d = new Date(), p = n => String(n).padStart(2, '0'); localStorage.setItem('kuoshiji.fb.v1', JSON.stringify({ d: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), n: 12 })); });
  await page.tap('#bMore'); await page.waitForTimeout(150); await page.locator('#bFb').scrollIntoViewIfNeeded(); await page.tap('#bFb'); await page.waitForTimeout(200);
  await page.tap('[data-fb="看不清楚"]'); await page.waitForTimeout(300);
  ok('limit: not sent, told', fbPosts().length === 4 && (await page.textContent('#fbMsg')).startsWith('今天收到很多了'));
  await page.tap('#fbClose');

  // the anonymous counter only learns that feedback was used, never what was said
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await page.waitForTimeout(500);
  const cnt = posts.filter(x => x.url.includes(CNT));
  const feats = cnt.map(x => x.f['entry.1751685293'] || '').join('|');
  ok('counter: 給建議 counted (3 sends that started a feedback)', /給建議=3/.test(feats), feats);
  ok('counter: carries none of the words', !/招牌|存照片|認錯字|很好用/.test(JSON.stringify(cnt)));
  ok('feedback posts carry no device number from the counter', fbPosts().every(x => !cnt.some(c => (c.f['entry.93756520'] || '').split('-')[0] && JSON.stringify(x.f).includes((c.f['entry.93756520'] || '').split('-')[0]))));

  // landscape phone: everything reachable by scrolling, nothing wider than the screen
  await page.setViewportSize({ width: 804, height: 336 }); await page.waitForTimeout(400);
  await page.evaluate(() => localStorage.removeItem('kuoshiji.fb.v1'));
  await page.tap('#bMore'); await page.waitForTimeout(150); await page.locator('#bFb').scrollIntoViewIfNeeded(); await page.tap('#bFb'); await page.waitForTimeout(250);
  const ls = await page.evaluate(() => { const fb = document.getElementById('fb'); const c = document.getElementById('fbClose'); c.scrollIntoView({ block: 'end' }); const r = c.getBoundingClientRect(); return { sw: fb.scrollWidth, cw: fb.clientWidth, closeOn: r.top >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 }; });
  ok('landscape: no sideways overflow, close button reachable', ls.sw <= ls.cw + 1 && ls.closeOn, JSON.stringify(ls));
  await page.screenshot({ path: 'shots/fb-land.png' });
  await page.tap('#fbClose');

  ok('no page errors', logs.length === 0, logs.join(' | '));
  console.log(results.join('\n')); console.log(results.filter(r => r.startsWith('PASS')).length + ' pass, ' + results.filter(r => r.startsWith('FAIL')).length + ' fail');
  await browser.close();
})().catch(e => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });
