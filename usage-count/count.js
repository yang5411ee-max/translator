/* ---------- 匿名使用次數（共用程式：usage-count/count.js，改這裡要一起改每個工具裡的那一份） ----------
   只送：工具名稱、日期、打開幾次、哪些功能各用幾次，和這台裝置自己抽的亂數編號（後面接這一筆的編號，同一筆送兩次只算一次）。
   不送：畫面、照片、錄音、文字、點了什麼字、位置；也不帶任何帳號。
   使用者可以關掉，關掉就不記也不送。沒有網路時先留在這台裝置，下次有網路再送。寧可少算，不重複算。 */
function makeCount(tool, key) {
  const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSfFQXTQV5oFuG8Wq4PIvqyEzZCcweVA8s5CI6lX_0aah2l65Q/formResponse';
  const DAY = 864e5, ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
  const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => ABC[x & 31]).join('');
  const obj = x => !!x && typeof x === 'object';
  let c = {off: false, id: '', q: {}, s: []}, started = false, hidden = 0;      // q：每天還沒送的一格；s：包好、還沒確定送到的
  const last = {}, busy = new Set();
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null');
    if (obj(s)) c = {off: s.off === true, id: typeof s.id === 'string' ? s.id : '', q: obj(s.q) ? s.q : {}, s: Array.isArray(s.s) ? s.s : []};
  } catch (e) {}
  const good = (d, b) => Date.now() - Date.parse(d) < 60 * DAY && obj(b) && b.n >= 0 && obj(b.f);
  for (const d in c.q) { if (!good(d, c.q[d])) delete c.q[d]; else if (!c.q[d].b) c.q[d].b = rnd(6); }
  c.s = c.s.filter(x => obj(x) && good(x.d, x) && typeof x.b === 'string');
  const keep = () => { try { localStorage.setItem(key, JSON.stringify(c)); } catch (e) {} };
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const box = day => c.q[day] || (c.q[day] = {b: rnd(6), n: 0, f: {}});
  function open() {                         // 一次使用；放到背景超過 30 分鐘再回來，算新的一次
    started = true; if (c.off) return;
    box(today()).n++; keep(); setTimeout(send, 3000);
  }
  function use(name, gap) {                 // gap：這段時間（毫秒）內連按同一個功能只算一次
    const now = Date.now(); if (c.off || (gap && now - (last[name] || 0) < gap)) return;
    last[name] = now; const f = box(today()).f; f[name] = (f[name] || 0) + 1; keep();
  }
  function send() {
    if (c.off || navigator.onLine === false) return;
    for (const d in c.q) c.s.push({b: c.q[d].b, d, n: c.q[d].n, f: c.q[d].f});
    c.q = {}; if (!c.s.length) return;
    if (!c.id) c.id = 'p' + rnd(9);
    c.s = c.s.slice(-60); keep();           // 最多留 60 筆；一次送 10 筆
    // 確定送到才拿掉。關掉網頁那一刻、或回應斷掉，都不知道有沒有送到，就留著下次再送一次：編號不變，統計表看到同一個編號只算一次
    c.s.filter(x => !busy.has(x.b)).slice(0, 10).forEach(x => {
      const body = new URLSearchParams({
        'entry.576565665': tool, 'entry.1931113078': x.d, 'entry.93756520': c.id + '-' + x.b, 'entry.1522952230': String(x.n),
        'entry.1751685293': Object.keys(x.f).map(k => k + '=' + x.f[k]).join(';')
      });
      busy.add(x.b);
      fetch(FORM, {method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body})
        .then(() => { c.s = c.s.filter(y => y.b !== x.b); keep(); }, () => {}).then(() => busy.delete(x.b));
    });
  }
  const drop = () => { c.id = ''; c.q = {}; c.s = []; };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hidden = Date.now(); send(); return; }
    const away = hidden ? Date.now() - hidden : 0; hidden = 0;
    if (started && away > 30 * 6e4) open();
  });
  addEventListener('pagehide', send);
  addEventListener('online', send);
  addEventListener('storage', e => {        // 同時開兩個視窗：在另一個關掉計數，這裡也要停
    if (e.key !== key) return; let s = null; try { s = JSON.parse(e.newValue || 'null'); } catch (x) {}
    if (!obj(s)) return; c.off = s.off === true; if (c.off) drop(); else if (s.id) c.id = s.id;
  });
  return {
    open, use, send, on: () => !c.off,
    set(v) { c.off = !v; if (c.off) drop(); keep(); },     // 關掉：連亂數編號一起丟掉
    forget() { drop(); keep(); }
  };
}
