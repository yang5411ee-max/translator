// Captures the real magnifier screens (v1.7) for the tutorial videos, with a made-up medicine bag as the camera picture.
// Usage counting is blocked (docs.google.com aborted). Server: http://127.0.0.1:8770
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs');
const MAG = '/home/claude/work/mag';
const UA_A = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const UA_I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const URL = 'http://127.0.0.1:8770/magnifier/';
const boxes = {}; const log = {};
async function mk(browser, ua) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW', userAgent: ua });
  await ctx.grantPermissions(['camera']); await ctx.route(/docs\.google\.com/, r => r.abort());
  await ctx.addInitScript(() => {
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = c => { if (c && c.video && c.video.width) { const w = c.video.width; c.video.width = c.video.height; c.video.height = w; } return gum(c); };
    const gc = MediaStreamTrack.prototype.getCapabilities; MediaStreamTrack.prototype.getCapabilities = function () { const c = gc.call(this); c.torch = true; return c; };
    const ac = MediaStreamTrack.prototype.applyConstraints; MediaStreamTrack.prototype.applyConstraints = function (c) { if (c && c.advanced && c.advanced.some(a => 'torch' in a)) return Promise.resolve(); return ac.call(this, c); };
    window.__hold = false; speechSynthesis.speak = u => { if (!window.__hold) setTimeout(() => u.onend && u.onend(), 20); }; speechSynthesis.cancel = () => {};
  });
  const page = await ctx.newPage(); page.on('pageerror', e => console.log('PAGEERROR ' + e.message));
  let blocked = 0; page.on('requestfailed', r => { if (/docs\.google\.com/.test(r.url())) blocked++; });
  return { ctx, page, blockedCount: () => blocked };
}
(async () => {
  const browser = await chromium.launch({ headless: false, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--use-file-for-fake-video-capture=' + MAG + '/demo.y4m'] });
  // ---------- Android ----------
  const A = await mk(browser, UA_A); const page = A.page;
  const box = async (name, sel) => { const b = await page.locator(sel).first().boundingBox(); boxes[name] = b; return b; };
  const chip = async () => (await page.textContent('#chipZ')).trim();
  const tapStage = async (fx, fy) => { const b = await page.locator('#stage').boundingBox(); await page.touchscreen.tap(b.x + b.width * fx, b.y + b.height * fy); await page.waitForTimeout(350); };
  const quiet = async () => { await page.evaluate(() => { document.getElementById('toast').classList.remove('on'); document.getElementById('stage').classList.remove('hints'); }); await page.waitForTimeout(450); };
  const shot = async (n, keepToast) => { if (!keepToast) await quiet(); await page.screenshot({ path: `shots/${n}.png` }); };
  await page.goto(URL); await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/a-start.png' }); await box('bStart', '#bStart');
  log.startText = await page.evaluate(() => document.querySelector('#start .in').innerText);
  await page.tap('#bStart'); await page.waitForTimeout(1600);
  await page.screenshot({ path: 'shots/a-coach.png' }); await box('coachOk', '#coachOk'); await box('coachRead', '#coachRead');
  log.coachVisible = await page.isVisible('#coach');
  await page.tap('#coachOk'); await page.waitForTimeout(600);
  log.a2hsVisible = await page.isVisible('#a2hs');
  await page.screenshot({ path: 'shots/a-a2hs-android.png' }); await box('a2hsLater', '#a2hsLater');
  log.a2hsAndroid = await page.evaluate(() => document.querySelector('#a2hs .in').innerText);
  await page.tap('#a2hsLater'); await page.waitForTimeout(700);
  log.zoomDefault = await chip();
  await page.screenshot({ path: 'shots/b-live-hints.png' });           // first live view, with the two hints showing
  log.hints = await page.evaluate(() => [document.getElementById('hin').textContent, document.getElementById('hout').textContent, document.getElementById('stage').classList.contains('hints')]);
  await tapStage(.5, .8); const z1 = await chip(); await tapStage(.5, .8); const z2 = await chip(); log.zoomDown = [z1, z2];
  await box('stage', '#stage'); await box('bar', '#bar'); await box('chip', '#chip');
  for (const id of ['bColor', 'bGuide', 'bFreeze', 'bLight', 'bMore']) await box(id, '#' + id);
  log.barLabels = await page.evaluate(() => [...document.querySelectorAll('#bar .tb')].filter(b => !b.hidden).map(b => b.innerText.trim()));
  await shot('b-1x');
  const ups = []; for (let i = 0; i < 4; i++) { await tapStage(.5, .2); ups.push(await chip()); if (i === 1) await shot('b-2x'); }
  log.zoomUp = ups;
  await page.evaluate(() => { window.__kuoshiji.st.pan = [-110, -190]; window.dispatchEvent(new Event('orientationchange')); }); await page.waitForTimeout(600);
  await shot('b-3x');
  // hold: see the whole picture
  const cdp = await A.ctx.newCDPSession(page); const sb = boxes.stage;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sb.x + 200, y: sb.y + 300, id: 1 }] });
  await page.waitForTimeout(800); log.peek = await page.evaluate(() => window.__kuoshiji.st.peek);
  await page.screenshot({ path: 'shots/b-peek.png' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400);
  const cols = [];
  for (const n of ['wb', 'bw', 'by']) { await page.tap('#bColor'); await page.waitForTimeout(250); cols.push(await page.evaluate(() => document.getElementById('toast').textContent)); await shot('b-color-' + n); }
  log.colorNames = cols;
  for (let i = 0; i < 3; i++) { await page.tap('#bColor'); await page.waitForTimeout(200); cols.push(await page.evaluate(() => document.getElementById('toast').textContent)); }
  // ---------- read aloud ----------
  await page.evaluate(() => { window.__kuoshiji.st.pan = [0, 0]; }); for (let i = 0; i < 4; i++) await tapStage(.5, .8);
  log.zoomForRead = await chip(); await page.waitForTimeout(400);
  await shot('c-live-1x');
  await page.tap('#bFreeze'); await page.waitForTimeout(250);
  log.freezeToast = await page.evaluate(() => document.getElementById('toast').textContent);
  await page.waitForTimeout(500); await shot('c-frozen');
  for (const id of ['rot', 'fix', 'say', 'shr', 'fbar']) await box(id, '#' + id);
  log.fbarLabels = await page.evaluate(() => [...document.querySelectorAll('#fbar .fb')].map(b => b.innerText.trim() + (b.classList.contains('pri') ? '(黃)' : '')));
  log.freezeLabel = await page.evaluate(() => document.getElementById('lbFreeze').textContent);
  await page.evaluate(() => { window.__hold = true; });
  await page.tap('#say'); await page.waitForTimeout(600);
  log.askVisible = await page.isVisible('#rdGo');
  if (log.askVisible) { await page.screenshot({ path: 'shots/c-ask.png' }); await box('rdGo', '#rdGo'); await box('rdNo', '#rdNo'); log.askText = await page.evaluate(() => document.getElementById('rdAsk').innerText); await page.tap('#rdGo'); }
  await page.waitForTimeout(350); await page.screenshot({ path: 'shots/c-busy.png' }); log.busyMsg = await page.evaluate(() => document.getElementById('rdMsg').textContent);
  for (let i = 0; i < 400; i++) { const s = await page.evaluate(() => window.__kuoshiji.RD.state); if (s === 'text' || s === 'fail') { log.rdState = s; break; } await page.waitForTimeout(250); }
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/c-reader-1.png' });
  for (const id of ['rdPlay', 'rdSmall', 'rdBig', 'rdClose', 'rbar']) await box(id, '#' + id);
  log.rbarLabels = await page.evaluate(() => [...document.querySelectorAll('#rbar .tb')].map(b => b.innerText.trim()));
  log.rows = await page.evaluate(() => window.__kuoshiji.RD.rows.map(r => [r.t, Math.round(r.m * 100) / 100]));
  await page.tap('#rdText .ln >> nth=3'); await page.waitForTimeout(700);
  await box('line4', '#rdText .ln >> nth=3');
  await page.screenshot({ path: 'shots/c-reader-line.png' });
  await page.evaluate(() => { const s = document.getElementById('rdScroll'); s.scrollTop = s.scrollHeight; }); await page.waitForTimeout(500);
  log.noteVisible = await page.isVisible('#rdNote'); log.noteText = await page.evaluate(() => document.getElementById('rdNote').textContent);
  await page.screenshot({ path: 'shots/c-reader-note.png' });
  log.blockedCountRequests = A.blockedCount();
  await A.ctx.close();
  // ---------- iPhone wording of the add-to-home-screen page ----------
  const I = await mk(browser, UA_I); const p2 = I.page;
  await p2.goto(URL); await p2.waitForTimeout(800); await p2.tap('#bStart'); await p2.waitForTimeout(1600);
  log.iosCoach = await p2.isVisible('#coach'); if (log.iosCoach) { await p2.tap('#coachOk'); await p2.waitForTimeout(600); }
  log.iosA2hsVisible = await p2.isVisible('#a2hs');
  await p2.screenshot({ path: 'shots/a-a2hs-ios.png' }); log.a2hsIos = await p2.evaluate(() => document.querySelector('#a2hs .in').innerText);
  await I.ctx.close();
  fs.writeFileSync('boxes.json', JSON.stringify(boxes, null, 1)); fs.writeFileSync('caplog.json', JSON.stringify(log, null, 1));
  console.log(JSON.stringify(log, null, 1));
  await browser.close();
})().catch(e => { console.error(String(e.stack || e).slice(0, 1200)); process.exit(1); });
