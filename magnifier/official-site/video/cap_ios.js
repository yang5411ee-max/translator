// Re-captures the iPhone "add to Home Screen" tutorial page after its wording changed (1.8).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const UA_I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const UA_C = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.0.0 Mobile/15E148 Safari/604.1';
(async () => {
  const browser = await chromium.launch({ headless: false, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--use-file-for-fake-video-capture=/home/claude/work/mag/demo.y4m'] });
  for (const [name, ua] of [['safari', UA_I], ['chrome-ios', UA_C]]) {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW', userAgent: ua });
    await ctx.grantPermissions(['camera']); await ctx.route(/docs\.google\.com/, r => r.abort());
    await ctx.addInitScript(() => { window.__said = []; speechSynthesis.speak = u => { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }; speechSynthesis.cancel = () => {}; });
    const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
    await p.goto('http://127.0.0.1:8770/magnifier/'); await p.waitForTimeout(800);
    await p.tap('#bStart'); await p.waitForTimeout(1600); await p.tap('#coachOk'); await p.waitForTimeout(700);
    const vis = await p.isVisible('#a2hs');
    const text = await p.evaluate(() => document.querySelector('#a2hsBody').innerText.replace(/\n+/g, ' / '));
    const fits = await p.evaluate(() => { const b = document.querySelector('#a2hs .in'); const r = document.querySelector('#a2hsLater').getBoundingClientRect(); return { scrolls: b.scrollHeight > b.clientHeight + 1, laterBottom: Math.round(r.bottom), vh: innerHeight }; });
    await p.tap('#a2hsRead'); await p.waitForTimeout(300);
    const said = await p.evaluate(() => window.__said.slice(-1)[0]);
    if (name === 'safari') await p.screenshot({ path: 'shots/a-a2hs-ios.png' }); else await p.screenshot({ path: 'shots/x-a2hs-ios-chrome.png' });
    console.log(JSON.stringify({ name, vis, text, fits, said }));
    await ctx.close();
  }
  await browser.close();
})();
