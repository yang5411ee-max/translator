/* ---------- 匿名使用次數（共用程式：usage-count/count.js，改這裡要一起改每個工具裡的那一份） ----------
   只送：工具名稱、日期、打開幾次、哪些功能各用幾次，和這台裝置自己抽的亂數編號。
   不送：畫面、照片、錄音、文字、點了什麼字、位置；也不帶任何帳號。
   使用者可以關掉，關掉就不記也不送。沒有網路時先留在這台裝置，下次有網路再送。寧可少算，不重複算。 */
function makeCount(tool, key) {
  const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSfFQXTQV5oFuG8Wq4PIvqyEzZCcweVA8s5CI6lX_0aah2l65Q/formResponse';
  const DAY = 864e5, ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
  let c = {off: false, id: '', q: {}}, started = false, hidden = 0;
  const last = {};
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null');
    if (s && typeof s === 'object') c = {off: s.off === true, id: typeof s.id === 'string' ? s.id : '', q: s.q && typeof s.q === 'object' ? s.q : {}};
  } catch (e) {}
  for (const d in c.q) { const b = c.q[d]; if (!(Date.now() - Date.parse(d) < 60 * DAY) || !b || !(b.n >= 0) || !b.f || typeof b.f !== 'object') delete c.q[d]; }
  const keep = () => { try { localStorage.setItem(key, JSON.stringify(c)); } catch (e) {} };
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const box = day => c.q[day] || (c.q[day] = {n: 0, f: {}});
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
    const q = c.q, days = Object.keys(q); if (!days.length) return;
    if (!c.id) c.id = 'p' + Array.from(crypto.getRandomValues(new Uint8Array(9)), x => ABC[x & 31]).join('');
    c.q = {}; keep();                       // 先拿掉再送，才不會重複算
    days.forEach(day => {
      const b = q[day], body = new URLSearchParams({
        'entry.576565665': tool, 'entry.1931113078': day, 'entry.93756520': c.id, 'entry.1522952230': String(b.n),
        'entry.1751685293': Object.keys(b.f).map(k => k + '=' + b.f[k]).join(';')
      });
      fetch(FORM, {method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body}).catch(() => {
        if (c.off) return;                  // 沒送出去：放回來，下次再送
        const t = box(day); t.n += b.n; for (const k in b.f) t.f[k] = (t.f[k] || 0) + b.f[k]; keep();
      });
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hidden = Date.now(); send(); return; }
    const away = hidden ? Date.now() - hidden : 0; hidden = 0;
    if (started && away > 30 * 6e4) open();
  });
  addEventListener('pagehide', send);
  addEventListener('online', send);
  return {
    open, use, send, on: () => !c.off,
    set(v) { c.off = !v; if (c.off) { c.id = ''; c.q = {}; } keep(); },     // 關掉：連亂數編號一起丟掉
    forget() { c.id = ''; c.q = {}; keep(); }
  };
}
