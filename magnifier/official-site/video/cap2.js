// Second pass: the 2x views used in tutorial 2 (shrink, hold to see everything, colour schemes). Counting blocked as before.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const MAG = '/home/claude/work/mag';
const UA_A = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
(async () => {
  const browser = await chromium.launch({ headless: false, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--use-file-for-fake-video-capture=' + MAG + '/demo.y4m'] });
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW', userAgent: UA_A });
  await ctx.grantPermissions(['camera']); await ctx.route(/docs\.google\.com/, r => r.abort());
  await ctx.addInitScript(() => {
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = c => { if (c && c.video && c.video.width) { const w = c.video.width; c.video.width = c.video.height; c.video.height = w; } return gum(c); };
    const gc = MediaStreamTrack.prototype.getCapabilities; MediaStreamTrack.prototype.getCapabilities = function () { const c = gc.call(this); c.torch = true; return c; };
    const ac = MediaStreamTrack.prototype.applyConstraints; MediaStreamTrack.prototype.applyConstraints = function (c) { if (c && c.advanced && c.advanced.some(a => 'torch' in a)) return Promise.resolve(); return ac.call(this, c); };
    const __f = window.fetch.bind(window); window.fetch = (u, o) => String(u && u.url || u).includes('docs.google.com') ? Promise.resolve(new Response('')) : __f(u, o);
    speechSynthesis.speak = u => { setTimeout(() => u.onend && u.onend(), 20); }; speechSynthesis.cancel = () => {};
  });
  const page = await ctx.newPage(); page.on('pageerror', e => console.log('PAGEERROR ' + e.message));
  const quiet = async () => { await page.evaluate(() => { document.getElementById('toast').classList.remove('on'); document.getElementById('stage').classList.remove('hints'); }); await page.waitForTimeout(450); };
  const shot = async n => { await quiet(); await page.screenshot({ path: `shots/${n}.png` }); };
  const chip = async () => (await page.textContent('#chipZ')).trim();
  await page.goto('http://127.0.0.1:8770/magnifier/'); await page.waitForTimeout(800);
  await page.tap('#bStart'); await page.waitForTimeout(1600); await page.tap('#coachOk'); await page.waitForTimeout(500); await page.tap('#a2hsLater'); await page.waitForTimeout(700);
  const out = { z: await chip() };
  for (const [name, pan] of [['d-2x-a', [0, 0]], ['d-2x-b', [0, -70]], ['d-2x-c', [0, 70]], ['d-2x-d', [-40, -70]]]) {
    await page.evaluate(p => { window.__kuoshiji.st.pan = p; window.dispatchEvent(new Event('orientationchange')); }, pan); await page.waitForTimeout(500); await shot(name);
  }
  out.pick = process.env.PAN ? JSON.parse(process.env.PAN) : null;
  if (out.pick) {
    await page.evaluate(p => { window.__kuoshiji.st.pan = p; window.dispatchEvent(new Event('orientationchange')); }, out.pick); await page.waitForTimeout(500);
    await shot('e-2x');
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 330, id: 1 }] });
    await page.waitForTimeout(800); out.peek = await page.evaluate(() => window.__kuoshiji.st.peek);
    await page.screenshot({ path: 'shots/e-peek-2x.png' });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400);
    out.zAfterPeek = await chip(); out.panAfterPeek = await page.evaluate(() => window.__kuoshiji.st.pan);
    out.cols = [];
    for (const n of ['wb', 'bw', 'by']) { await page.tap('#bColor'); await page.waitForTimeout(250); out.cols.push(await page.evaluate(() => document.getElementById('toast').textContent)); await shot('e-color-' + n); }
  }
  console.log(JSON.stringify(out));
  await browser.close();
})().catch(e => { console.error(String(e.stack || e).slice(0, 1200)); process.exit(1); });
