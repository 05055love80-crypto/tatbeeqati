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

  /* الوضع الليلي حسب الساعة اللي تختارها */
  function byTime(s) {
    var h = new Date().getHours(), a = +s.nightOn, b = +s.nightOff;
    if (isNaN(a)) a = 19; if (isNaN(b)) b = 6;
    return a > b ? (h >= a || h < b) : (h >= a && h < b);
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
    var on = s.night === 'on' || (s.night === 'auto' && isNight()) || (s.night === 'time' && byTime(s));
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


/* 🖥️ إعدادات الشاشة: تحريك الواجهة وهوامش الحواف، السطوع، الشاشة منوّرة دايم، سبات الشاشة، والسحب للصوت والإضاءة • برمجة أبو نواف */
(function () {
  if (window.__lsScr) return; window.__lsScr = 1;
  var D = { sbX: 0, sbY: 0, sbM: 0, bright: -1, keep: false, slp: 0, slpClr: '#ffffff', slpBg: 'black', slpDim: 0.55, slpDate: true, swVol: false, swBr: false };
  function get() { var s = {}; try { s = JSON.parse(localStorage.getItem('LS_set') || '{}') || {} } catch (e) {} for (var k in D) if (!(k in s)) s[k] = D[k]; return s; }
  function put(k, v) { var s = {}; try { s = JSON.parse(localStorage.getItem('LS_set') || '{}') || {} } catch (e) {} s[k] = v; try { localStorage.setItem('LS_set', JSON.stringify(s)) } catch (e) {} }
  function R() { return window.RUN || null; }
  window.LS_scr = get;

  /* تحريك الواجهة وهوامش الحواف (موازنة الشاشة) */
  var bal = null;
  function balance() {
    var s = get(), x = +s.sbX || 0, y = +s.sbY || 0, m = +s.sbM || 0, b = document.body;
    if (!b) return;
    if (!x && !y && !m) { if (bal) { b.style.transform = ''; b.style.transformOrigin = ''; b.style.minHeight = ''; bal = null; } return; }
    var w = window.innerWidth || 1024, h = window.innerHeight || 600;
    var sx = Math.max(0.8, (w - 2 * m) / w), sy = Math.max(0.8, (h - 2 * m) / h);
    var t = 'translate(' + x + 'px,' + y + 'px)' + (m ? ' scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')' : '');
    if (bal === t) return;
    b.style.minHeight = '100vh'; b.style.transformOrigin = '50% 50%'; b.style.transform = t; bal = t;
  }

  /* السطوع والشاشة منوّرة */
  var curBr = null;
  function light() {
    var s = get(), r = R();
    if (!r) return;
    try { if (r.bright && curBr !== s.bright) { r.bright(+s.bright); curBr = s.bright; } } catch (e) {}
    try { if (r.keepOn) r.keepOn(!!s.keep); } catch (e) {}
  }

  /* شريط صغير يبيّن الصوت أو الإضاءة وقت السحب */
  var hud = null, hudT = 0;
  function showHud(txt) {
    if (!document.body) return;
    if (!hud) {
      hud = document.createElement('div');
      hud.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:2147483007;background:rgba(10,16,28,.86);color:#fff;font:700 26px sans-serif;padding:16px 26px;border-radius:20px;pointer-events:none;opacity:0;transition:opacity .2s;direction:rtl';
      document.body.appendChild(hud);
    }
    hud.textContent = txt; hud.style.opacity = 1; clearTimeout(hudT);
    hudT = setTimeout(function () { hud.style.opacity = 0; }, 900);
  }
  window.LS_hud = showHud;

  /* السحب على يمين الشاشة للصوت، وعلى يسارها للإضاءة */
  var sw = null, EDGE = 44;
  function tStart(e) {
    var s = get(), p = e.touches && e.touches[0]; sw = null;
    if (!p || (!s.swVol && !s.swBr) || document.getElementById('lsSleep')) return;
    if (window.ED || document.querySelector('.ov.show')) return;
    var w = window.innerWidth || 1024, side = p.clientX >= w - EDGE ? 'r' : p.clientX <= EDGE ? 'l' : '';
    if (side === 'r' && s.swVol) sw = { k: 'v', y: p.clientY, x: p.clientX, on: false };
    else if (side === 'l' && s.swBr) sw = { k: 'b', y: p.clientY, x: p.clientX, on: false, v: (+s.bright > 0 ? +s.bright : 0.6) };
  }
  function tMove(e) {
    if (!sw) return; var p = e.touches && e.touches[0]; if (!p) return;
    var dy = sw.y - p.clientY, dx = Math.abs(p.clientX - sw.x);
    if (!sw.on) { if (dx > 40) { sw = null; return; } if (Math.abs(dy) < 22) return; sw.on = true; }
    if (e.cancelable) e.preventDefault(); e.stopPropagation();
    if (sw.k === 'v') {
      var steps = Math.trunc(dy / 34);
      if (steps) { var n = Native(); for (var i = 0; i < Math.abs(steps); i++) try { n && n.vol(steps > 0 ? 1 : -1); } catch (x) {} sw.y -= steps * 34; showHud((steps > 0 ? '🔊 ' : '🔉 ') + (steps > 0 ? 'الصوت أعلى' : 'الصوت أقل')); }
    } else {
      var nv = Math.max(0.05, Math.min(1, sw.v + dy / 400));
      if (Math.abs(nv - sw.v) >= 0.02) { sw.v = nv; sw.y = p.clientY; put('bright', Math.round(nv * 100) / 100); light(); showHud('🔆 ' + Math.round(nv * 100) + '%'); }
    }
  }
  function tEnd(e) { if (sw && sw.on) { e.stopPropagation(); } sw = null; }
  function Native() { return window.Native || null; }

  /* سبات الشاشة: ساعة كبيرة إذا ما لمست الشاشة */
  var last = Date.now(), sl = null, slT = 0;
  function poke() { last = Date.now(); }
  function moving() { try { return window.MZ_speed && +window.MZ_speed() > 8; } catch (e) { return false; } }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function clockTxt() {
    var d = new Date(), h = d.getHours(), f = '12';
    try { f = String(JSON.parse(localStorage.getItem('L_fmt') || '"12"')); } catch (e) {}
    if (f !== '24') { h = h % 12 || 12; return h + ':' + two(d.getMinutes()); }
    return two(h) + ':' + two(d.getMinutes());
  }
  function dateTxt() {
    var d = new Date(), a = '', b = '', en = window.LANG === 'en';
    try { a = d.toLocaleDateString(en ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { a = d.toDateString(); }
    try { b = new Intl.DateTimeFormat(en ? 'en-u-ca-islamic-umalqura' : 'ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch (e) {}
    return a + (b ? ' · ' + b : '');
  }
  function bgImg(s) {
    if (s.slpBg === 'custom') { var c = localStorage.getItem('LS_slpImg'); if (c) return 'url("' + c + '")'; }
    if (s.slpBg === 'theme') {
      var t = 'darbi'; try { t = JSON.parse(localStorage.getItem('L_theme') || '"darbi"'); } catch (e) {}
      var root = location.pathname.indexOf('/o/') >= 0 ? '../../' : '';
      return 'url("' + root + (window.LANG === 'en' ? 'pv-en/' : 'pv/') + t + '.jpg")';
    }
    return 'none';
  }
  function sleepOn() {
    if (sl || !document.body) return;
    var s = get();
    sl = document.createElement('div'); sl.id = 'lsSleep';
    sl.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483006;background:#000;color:' + (s.slpClr || '#fff') + ';display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif;direction:rtl;opacity:0;transition:opacity .6s';
    var bg = bgImg(s);
    sl.innerHTML = '<div style="position:absolute;top:0;right:0;bottom:0;left:0;background:' + (bg === 'none' ? '#000' : bg + ' center/cover no-repeat') + ';filter:brightness(.42) blur(' + (s.slpBg === 'theme' ? 2 : 0) + 'px)"></div>' +
      '<div id="lsSlpIn" style="position:relative;text-align:center;opacity:' + (+s.slpDim || 0.55) + ';transition:transform 2s"><div id="lsSlpC" style="font-size:150px;font-weight:300;letter-spacing:2px;line-height:1;text-shadow:0 4px 30px rgba(0,0,0,.5)" translate="no"></div>' +
      (s.slpDate ? '<div id="lsSlpD" style="font-size:26px;margin-top:18px;opacity:.85"></div>' : '') + '</div>';
    var stop = function (e) { e.preventDefault(); e.stopPropagation(); sleepOff(); };
    sl.addEventListener('touchstart', stop, { passive: false }); sl.addEventListener('mousedown', stop); sl.addEventListener('click', stop);
    document.body.appendChild(sl);
    paint(); setTimeout(function () { if (sl) sl.style.opacity = 1; }, 30);
    slT = setInterval(paint, 15000);
  }
  var drift = 0;
  function paint() {
    if (!sl) return; var c = document.getElementById('lsSlpC'), d = document.getElementById('lsSlpD'), i = document.getElementById('lsSlpIn');
    if (c) c.textContent = clockTxt(); if (d) d.textContent = dateTxt();
    // نحرّك الساعة شوي كل فترة عشان ما تعلّم على الشاشة
    if (i) { drift = (drift + 1) % 4; i.style.transform = 'translate(' + [0, 24, 0, -24][drift] + 'px,' + [-14, 0, 14, 0][drift] + 'px)'; }
  }
  function sleepOff() { if (!sl) return; clearInterval(slT); var x = sl; sl = null; x.remove(); poke(); }
  window.LS_sleepNow = function () { poke(); sleepOn(); };
  function idle() {
    var s = get(), n = +s.slp || 0;
    if (!n || sl || document.hidden) return;
    if (document.querySelector('.ov.show') || window.ED || moving()) { poke(); return; }
    if (Date.now() - last >= n * 1000) sleepOn();
  }

  function applyAll() { balance(); light(); }
  window.LS_scrApply = function () { curBr = null; applyAll(); };
  function start() {
    applyAll();
    window.addEventListener('resize', function () { bal = null; balance(); });
    ['touchstart', 'mousedown', 'keydown', 'wheel'].forEach(function (k) { document.addEventListener(k, poke, { passive: true, capture: true }); });
    document.addEventListener('touchstart', tStart, { passive: true, capture: true });
    document.addEventListener('touchmove', tMove, { passive: false, capture: true });
    document.addEventListener('touchend', tEnd, { capture: true });
    setInterval(idle, 5000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { poke(); curBr = null; light(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
