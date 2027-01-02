/* ---------- 給建議（共用程式：feedback/feedback.js，改這裡要一起改每個工具裡的那一份） ----------
   只有使用者自己按下去才送。送：工具名稱、版本、裝置的種類（例如「Android 手機・Chrome」）、按了哪個選項、自己寫的字、這一則的編號。
   不送：畫面、照片、錄音、圖卡，也不送匿名計數用的裝置編號，所以跟使用次數對不起來；不帶任何帳號。
   沒有網路就不送，也不替使用者把字留在裝置裡。每台裝置一天最多 12 則。 */
function makeFeedback(tool, version, key) {
  const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSe2UUrBFSZHAYRv9l33rOrsLdpHlYNi3NV_1pzlDorJ5_73Kw/formResponse';
  const MAX_DAY = 12, MAX_TEXT = 500, ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
  const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => ABC[x & 31]).join('');
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  let mem = {d: '', n: 0};                  // 今天送了幾則；瀏覽器不能存資料時，只在這次打開期間算
  const load = () => {
    try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (s && typeof s === 'object' && typeof s.d === 'string' && s.n >= 0) mem = {d: s.d, n: +s.n || 0}; } catch (e) {}
    if (mem.d !== today()) mem = {d: today(), n: 0};
    return mem;
  };
  const bump = () => { load(); mem.n++; try { localStorage.setItem(key, JSON.stringify(mem)); } catch (e) {} };
  function device() {                       // 只分到「哪一種裝置、哪一種瀏覽器」，不含型號和版本
    const ua = navigator.userAgent, pad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const kind = pad ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone' : /Android/i.test(ua) ? (/Mobile/i.test(ua) ? 'Android 手機' : 'Android 平板')
      : /Windows/i.test(ua) ? 'Windows 電腦' : /Macintosh/i.test(ua) ? 'Mac 電腦' : /CrOS/.test(ua) ? 'Chromebook' : '其他裝置';
    const app = /\bLine\//i.test(ua) ? 'LINE 裡面' : /FBAN|FBAV|Instagram/i.test(ua) ? '臉書或 IG 裡面' : /SamsungBrowser/i.test(ua) ? 'Samsung Internet'
      : /EdgA?\/|EdgiOS/i.test(ua) ? 'Edge' : /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /CriOS|Chrome\//i.test(ua) ? 'Chrome' : /Safari\//i.test(ua) ? 'Safari' : '其他瀏覽器';
    let home = false; try { home = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
    return kind + '・' + app + (home ? '・從主畫面打開' : '');
  }
  // 開頭是 = + - @ 的字，前面加一個冒號，免得試算表把它當成公式
  const clean = (t, max) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, max); return /^[=+\-@]/.test(t) ? '：' + t : t; };
  // 回傳 'ok'、'offline'（沒有網路，沒送）、'limit'（今天太多則，沒送）、'empty'（沒有內容）
  async function send(pick, text, id) {
    pick = clean(pick, 40); text = clean(text, MAX_TEXT);
    if (!pick && !text) return 'empty';
    if (load().n >= MAX_DAY) return 'limit';
    if (navigator.onLine === false) return 'offline';
    const body = new URLSearchParams({
      'entry.1580314493': tool, 'entry.63884880': version, 'entry.412178217': device(),
      'entry.1784807940': pick, 'entry.1321393407': text, 'entry.893974059': String(id || '')
    });
    try { await fetch(FORM, {method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body}); } catch (e) { return 'offline'; }
    bump(); return 'ok';
  }
  return {send, id: () => rnd(8), left: () => Math.max(0, MAX_DAY - load().n), MAX_TEXT};
}
