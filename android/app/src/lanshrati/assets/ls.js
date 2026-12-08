/* إعدادات لانشراتي العامة: تشتغل على كل اللانشرات • برمجة أبو نواف */
(function () {
  if (window.__ls) return; window.__ls = 1;
  var DEF = { night: 'off', nightLvl: 'low', icon: 'mid', zoom: 'auto' };
  function get() { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem('LS_set') || '{}')) } catch (e) { return Object.assign({}, DEF) } }
  window.LS_get = get;
  // مرة وحدة: نطفي التخفيف الليلي عشان الشاشة تكون منوّرة (يقدر يرجّعه من الإعدادات)
  try { if (!localStorage.getItem('LS_mig1')) { var m = get(); m.night = 'off'; m.nightLvl = 'low'; localStorage.setItem('LS_set', JSON.stringify(m)); localStorage.setItem('LS_mig1', '1') } } catch (e) {}
  window.LS_set = function (k, v) { var s = get(); s[k] = v; try { localStorage.setItem('LS_set', JSON.stringify(s)) } catch (e) {} apply(); };

  /* وقت الشروق والمغرب حسب مكانك */
  function sunTimes(d, lat, lon) {
    var rad = Math.PI / 180, day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    var g = 2 * Math.PI / 365 * (day - 1);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
    var tz = -d.getTimezoneOffset();
    return { rise: 720 - 4 * (lon + ha) - eq + tz, set: 720 - 4 * (lon - ha) - eq + tz };
  }
  function loc() {
    var l = null;
    try { l = JSON.parse(localStorage.getItem('L_loc') || 'null') } catch (e) {}
    return l ? [+l[0], +l[1]] : [24.71, 46.68];
  }
  function isNight() {
    var d = new Date(), l = loc(), t = sunTimes(d, l[0], l[1]), m = d.getHours() * 60 + d.getMinutes();
    return m >= t.set || m < t.rise;
  }

  var dim, styleEl, obs, busy = false;
  function ensure() {
    if (!document.body) return false;
    if (!dim) {
      dim = document.createElement('div');
      dim.id = 'lsDim';
      dim.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;background:#000;pointer-events:none;z-index:' + (window.__lsOwnZoom ? 15 : 2147483000) + ';opacity:0;transition:opacity 1.5s';
      // في لانشراتي نفسه: التخفيف على الواجهة بس، والإعدادات ومركز الواجهات تبقى فاتحة وواضحة
      document.body.appendChild(dim);
    }
    if (!styleEl) { styleEl = document.createElement('style'); styleEl.id = 'lsStyle'; document.head.appendChild(styleEl); }
    return true;
  }

  /* حجم الأيقونات: نكبّر الأيقونات والصور الصغيرة بدون ما نخرّب ترتيب الشاشة */
  var ICON = { small: 0.85, mid: 1, big: 1.22 };
  function scaleIcons(f) {
    if (busy) return; busy = true;
    var els = document.querySelectorAll('svg,img,.ic,i');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.closest && (e.closest('#lnSwitch') || e.closest('.ov') || e.closest('.ytHost') || e.closest('iframe'))) continue;
      var r = e.getBoundingClientRect();
      if (!r.width || r.width > 90 || r.height > 90) continue; // الأيقونات بس، مو الصور الكبيرة
      if (f === 1) { if (e.dataset.lsI) { e.style.transform = e.dataset.lsT || ''; delete e.dataset.lsI } continue }
      if (!e.dataset.lsI) { e.dataset.lsI = '1'; e.dataset.lsT = e.style.transform || '' }
      e.style.transform = (e.dataset.lsT ? e.dataset.lsT + ' ' : '') + 'scale(' + f + ')';
    }
    setTimeout(function () { busy = false }, 50);
  }

  function apply() {
    if (!ensure()) return;
    var s = get();
    // الوضع الليلي
    var on = s.night === 'on' || (s.night === 'auto' && isNight());
    var lv = { low: 0.15, mid: 0.27, high: 0.42 }[s.nightLvl] || 0.15;
    dim.style.opacity = on ? lv : 0;
    document.documentElement.classList.toggle('lsNight', on);
    // تكبير الواجهة
    var auto = s.zoom === 'auto' || !s.zoom;
    var z = auto ? 1 : Math.max(70, Math.min(130, +s.zoom || 100)) / 100;
    document.documentElement.style.zoom = window.__lsOwnZoom ? '' : (z === 1 ? '' : z);
    if (window.__lsOwnZoom) window.__lsOwnZoom(z, auto);
    // الأيقونات
    scaleIcons(ICON[s.icon] || 1);
  }
  window.LS_apply = apply;

  /* لو انتهى الاشتراك أو التجربة نرجع لصفحة لانشراتي الرئيسية */
  function guard() {
    var u = 0; try { u = +JSON.parse(localStorage.getItem('L_until') || '0') } catch (e) {}
    if (u && Date.now() > u && !/\/index\.html$/.test(location.pathname.replace(/\/o\/[^/]+\/index\.html$/, '/x')) ) {
      var root = location.pathname.indexOf('/o/') >= 0 ? '../../index.html' : 'index.html';
      location.replace(root);
    }
  }
  function start() {
    guard(); setInterval(guard, 60000);
    apply();
    setInterval(apply, 60000);
    if (window.MutationObserver) {
      var t; obs = new MutationObserver(function () { if (busy) return; clearTimeout(t); t = setTimeout(function () { scaleIcons(ICON[get().icon] || 1) }, 400) });
      obs.observe(document.body, { childList: true, subtree: true });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) apply() });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ⚡ سلاسة: وقت ما تسحب أو تلمس الشاشة، نوقف الحركات الزخرفية لحظة عشان السحب يكون ناعم، وترجع بعدها • برمجة أبو نواف */
(function () {
  if (window.__lsPerf) return; window.__lsPerf = 1;
  try {
    var st = document.createElement('style');
    st.textContent = 'html.lsbusy *,html.lsbusy *:before,html.lsbusy *:after{animation-play-state:paused!important}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}
  var t = 0, H = document.documentElement;
  window.LS_BUSY = false;
  function on() {
    if (!window.LS_BUSY) { window.LS_BUSY = true; H.classList.add('lsbusy'); }
    clearTimeout(t);
    t = setTimeout(function () { window.LS_BUSY = false; H.classList.remove('lsbusy'); }, 350);
  }
  ['touchmove', 'scroll', 'wheel'].forEach(function (e) { document.addEventListener(e, on, { passive: true, capture: true }); });
  // الصور تنفك في الخلفية بدل ما توقف الشاشة
  try {
    var fix = function (r) { (r.querySelectorAll ? r.querySelectorAll('img:not([decoding])') : []).forEach(function (i) { i.decoding = 'async'; }); };
    fix(document);
    new MutationObserver(function (m) { m.forEach(function (x) { x.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.tagName === 'IMG' && !n.hasAttribute('decoding')) n.decoding = 'async'; else fix(n); } }); }); })
      .observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();

/* الواجهات اللي لها صفحة خاصة (هادي، الجو، فخامة…): تقول لموقع أبو نواف إنها شغالة وأي واجهة، مرة باليوم • برمجة أبو نواف */
(function () {
  var A = window.Android; if (!A || !A.deviceId) return;
  setTimeout(function () {
    if (typeof window.pingInstall === 'function') return; // الصفحة الرئيسية ترسل بنفسها
    function g(k, d) { try { var v = localStorage.getItem('L_' + k); return v === null ? d : JSON.parse(v) } catch (e) { return d } }
    function s(k, v) { try { localStorage.setItem('L_' + k, JSON.stringify(v)) } catch (e) {} }
    var dev = A.deviceId(); if (dev === 'VETW5XPWJZ') return;
    var d = new Date().toISOString().slice(0, 10), th = g('theme', ''), L = g('lic', null);
    var lc = L && L.code || ''; if (g('pingDay', '') === d && g('pingTh', '') === th && g('pingCode', '') === lc) return;
    var sub = L && L.dev === dev && new Date(L.exp + 'T23:59:59').getTime() >= Date.now() ? 1 : 0;
    fetch('https://tatbeeqati-app.pages.dev/api/installs', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dev: dev, ver: A.version ? A.version() : '', sub: sub, th: th, code: L && L.code || '' }) })
      .then(function (r) { return r.ok ? r.json() : null }).then(function (j) {
        if (!j) return; s('pingDay', d); s('pingTh', th); s('pingCode', lc); if (j.first) s('srvFirst', j.first);
        if (!j.revoked && L && j.exp && L.exp !== j.exp) { L.exp = j.exp; s('lic', L); var nu = new Date(j.exp + 'T23:59:59').getTime(); s('until', nu); }
        if (j.revoked && L) { s('lic', null); s('until', 1); location.replace(location.pathname.indexOf('/o/') >= 0 ? '../../index.html#pick' : 'index.html#pick') }
      }).catch(function () {});
  }, 9000);
})();
