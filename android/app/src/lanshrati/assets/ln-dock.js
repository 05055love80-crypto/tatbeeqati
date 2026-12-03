/* لانشراتي: زر «لانشراتي» ثابت في الشريط اللي تحت، مثل أي تطبيق • برمجة أبو نواف */
(function () {
  if (window.__lnDock) return; window.__lnDock = 1;
  var home = location.pathname.indexOf('/o/') >= 0 ? '../../index.html#pick' : 'index.html#pick';
  var LOGO = '<svg viewBox="0 0 200 200" width="26" height="26"><defs><linearGradient id="lnG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a84ff"/><stop offset="1" stop-color="#8e44ff"/></linearGradient></defs><rect x="44" y="44" width="112" height="112" rx="26" transform="rotate(45 100 100)" fill="url(#lnG)"/><path d="M66 100 A34 34 0 0 0 134 100" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/><circle cx="100" cy="74" r="10" fill="#fff"/></svg>';
  function go(e) { if (e) { e.preventDefault(); e.stopPropagation(); } if (typeof openThemes === 'function') { openThemes(); return; } location.href = home; }
  function items(el) { return [].filter.call(el.children, function (c) { return c.tagName === 'BUTTON' || c.tagName === 'A' || c.getAttribute('onclick') || (c.dataset && (c.dataset.go || c.dataset.pg || c.dataset.dock !== undefined)); }); }
  function findDock() {
    var m = document.querySelector('#screen .dock'); if (m && m.offsetParent !== null && items(m).length) return m;
    var best = null, bn = 0, H = innerHeight, W = innerWidth;
    document.querySelectorAll('nav,div,footer').forEach(function (el) {
      if (el.offsetParent === null) return;
      var r = el.getBoundingClientRect();
      if (r.width < W * 0.4 || r.bottom < H - 150 || r.bottom > H + 20 || r.top < H * 0.45 || r.height > 180 || r.height < 30) return;
      var n = items(el).length; if (n >= 4 && n > bn) { bn = n; best = el; }
    });
    return best;
  }
  function label(b) {
    var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), t, last = null;
    while ((t = w.nextNode())) if (t.nodeValue.trim()) last = t;
    if (last) last.nodeValue = 'لانشراتي'; else b.appendChild(document.createTextNode('لانشراتي'));
  }
  function add() {
    if (document.querySelector('[data-lnbtn]')) { shortcuts(); return true; }
    var d = findDock(); if (!d) return false;
    var list = items(d), real = list.filter(function (x) { return x.textContent.indexOf('أضف') < 0 && +getComputedStyle(x).opacity > 0.9; });
    var src = (real.length ? real : list)[(real.length ? real : list).length - 1], b = src.cloneNode(true);
    b.style.opacity = '1';
    b.removeAttribute('id'); b.removeAttribute('onclick'); b.removeAttribute('href');
    for (var k in b.dataset) delete b.dataset[k];
    ['act', 'on', 'active', 'sel', 'cur'].forEach(function (c) { b.classList.remove(c); });
    b.setAttribute('data-lnbtn', '1');
    b.querySelectorAll('[id]').forEach(function (x) { x.removeAttribute('id'); });
    b.querySelectorAll('button,a,.del,[aria-label]').forEach(function (x) { x.remove(); });
    var ic = b.querySelector('svg,i,img');
    if (ic) { var s = document.createElement('span'); s.innerHTML = LOGO; var sv = s.firstChild; var cl = ic.getAttribute('class'); if (cl) sv.setAttribute('class', cl); ic.parentNode.replaceChild(sv, ic); }
    if (!ic) { var sp = [].filter.call(b.querySelectorAll('span,i,b'), function (x) { return !x.children.length && x.textContent.trim().length <= 2; })[0]; if (sp) sp.innerHTML = LOGO; }
    label(b);
    b.addEventListener('click', go, true); b.addEventListener('pointerup', function (e) { e.stopPropagation(); }, true);
    d.appendChild(b);
    fitDock(d);
    var p = document.getElementById('lnPill'); if (p) p.remove();
    shortcuts();
    return true;
  }

  /* أزرار ثابتة في كل الواجهات: التطبيقات، بلوتوث، الموسيقى، خرائط (إذا مو موجودة أصلاً) */
  function fitDock(d) {
    var cs = getComputedStyle(d), n = items(d).length;
    if (cs.display.indexOf('grid') >= 0) { var cols = cs.gridTemplateColumns.split(' ').length; if (n > cols) d.style.setProperty('grid-template-columns', 'repeat(' + n + ',minmax(0,1fr))', 'important'); }
    else if (cs.display.indexOf('flex') >= 0) { d.style.flexWrap = 'nowrap'; items(d).forEach(function (x) { x.style.minWidth = '0'; }); }
  }
  var I = function (p) { return '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var SC = [
    { k: 'apps', n: 'التطبيقات', re: /تطبيقات/, ic: I('<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>') },
    { k: 'bt', n: 'بلوتوث', re: /بلوتوث/, ic: I('<path d="M7 7l10 10-5 5V2l5 5L7 17"/>') },
    { k: 'music', n: 'الموسيقى', re: /موسيق|أغاني|اغاني|الوسائط|سبوتيفاي/, ic: I('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>') },
    { k: 'nav', n: 'خرائط', re: /خرائط|الملاحة|ملاحة|ويز/, ic: I('<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>') }
  ];
  function ls(k, d) { try { var v = localStorage.getItem('L_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem('L_' + k, JSON.stringify(v)); } catch (e) {} }
  function msg(t) { try { if (typeof toast === 'function') return toast(t); Android.toast(t); } catch (e) {} }
  function A() { return typeof Android !== 'undefined' && Android; }
  function tryPkgs(l) { for (var i = 0; i < l.length; i++) try { if (Android.openApp(l[i])) return true; } catch (e) {} return false; }
  var DEV = null;
  function apps() { if (DEV) return DEV; try { DEV = JSON.parse(Android.listApps()).sort(function (a, b) { return a.n.localeCompare(b.n, 'ar'); }); } catch (e) { DEV = []; } return DEV; }
  function run(k) {
    if (!A()) { msg('يشتغل في شاشة السيارة'); return; }
    if (k === 'apps') return drawer();
    if (k === 'bt') {
      var p = ls('btPkg', '');
      if (!p) { var best = apps().filter(function (a) { return /بلوتوث|bluetooth|\bbt\b|蓝牙/i.test(a.n) || /bt.?music|btmusic|bluetooth|\.bt\b|\.bt\./i.test(a.pkg); })[0]; if (best) p = best.pkg; }
      if (p && Android.openApp(p)) { lsSet('btPkg', p); return; }
      return Android.openSettings('android.settings.BLUETOOTH_SETTINGS');
    }
    if (k === 'music') { if (!tryPkgs(['com.spotify.music', 'com.anghami', 'com.google.android.apps.youtube.music', 'com.android.music'])) Android.openIntent('intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.APP_MUSIC;end') || msg('ما لقيت تطبيق موسيقى'); return; }
    if (k === 'nav') { if (!tryPkgs(['com.google.android.apps.maps', 'com.waze'])) Android.openIntent('geo:0,0?q=') || msg('ما لقيت تطبيق خرائط'); return; }
  }
  function drawer() {
    var o = document.getElementById('lnApps');
    if (!o) {
      o = document.createElement('div'); o.id = 'lnApps';
      o.style.cssText = 'position:fixed;inset:0;z-index:2147483002;background:rgba(6,10,20,.94);color:#fff;font-family:sans-serif;display:flex;flex-direction:column;padding:14px 18px;direction:rtl';
      o.innerHTML = '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><b style="font-size:22px;flex:1">كل التطبيقات</b><input placeholder="ابحث…" style="flex:1;max-width:340px;height:40px;border-radius:12px;border:1px solid #39465e;background:#121a2b;color:#fff;font-size:17px;padding:0 12px"><button style="width:44px;height:44px;border-radius:22px;border:0;background:#26324a;color:#fff;font-size:20px">✕</button></div><div style="flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:10px;align-content:start"></div>';
      document.body.appendChild(o);
      var inp = o.querySelector('input'), g = o.lastChild;
      o.querySelector('button').onclick = function () { o.style.display = 'none'; };
      var fill = function () {
        var q = inp.value.trim().toLowerCase(); g.innerHTML = '';
        apps().filter(function (a) { return !q || a.n.toLowerCase().indexOf(q) >= 0; }).forEach(function (a) {
          var b = document.createElement('button');
          b.style.cssText = 'background:transparent;border:0;color:#fff;display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 4px;font-size:14px';
          b.innerHTML = (a.img ? '<img src="' + a.img + '" style="width:52px;height:52px">' : SC[0].ic) + '<span style="max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span>';
          b.lastChild.textContent = a.n;
          b.onclick = function () { o.style.display = 'none'; Android.openApp(a.pkg) || msg(a.n + ' مو موجود'); };
          g.appendChild(b);
        });
        if (!g.children.length) g.innerHTML = '<p style="opacity:.7">ما فيه تطبيقات</p>';
      };
      inp.oninput = fill; o._fill = fill;
    }
    o.querySelector('input').value = ''; o.style.display = 'flex'; o._fill();
  }
  function shortcuts() {
    if (!/\/o\//.test(location.pathname) && /\/index\.html$/.test(location.pathname)) return; /* الواجهات الأساسية لها شريطها الخاص */
    var ln = document.querySelector('[data-lnbtn]'); if (!ln) return;
    var d = ln.parentNode, txt = items(d).filter(function (x) { return x !== ln; }).map(function (x) { return x.textContent; }).join(' | ');
    var added = false;
    SC.forEach(function (c) {
      if (d.querySelector('[data-lnsc="' + c.k + '"]') || c.re.test(txt)) return;
      var b = ln.cloneNode(true); b.removeAttribute('data-lnbtn'); b.setAttribute('data-lnsc', c.k);
      var sv = b.querySelector('svg'); if (sv) { var s = document.createElement('span'); s.innerHTML = c.ic; var nv = s.firstChild; var cl = sv.getAttribute('class'); if (cl) nv.setAttribute('class', cl); nv.setAttribute('width', sv.getAttribute('width') || 26); nv.setAttribute('height', sv.getAttribute('height') || 26); sv.parentNode.replaceChild(nv, sv); }
      var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), t, last = null; while ((t = w.nextNode())) if (t.nodeValue.trim()) last = t; if (last) last.nodeValue = c.n;
      var f = function (e) { e.preventDefault(); e.stopPropagation(); run(c.k); };
      b.addEventListener('click', f, true); b.addEventListener('pointerup', function (e) { e.stopPropagation(); }, true);
      d.insertBefore(b, ln); added = true;
    });
    if (added) fitDock(d);
  }
  function pill() {
    if (document.getElementById('lnPill') || document.querySelector('[data-lnbtn]')) return;
    var p = document.createElement('button'); p.id = 'lnPill';
    p.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483001;display:flex;align-items:center;gap:6px;font:700 14px sans-serif;color:#fff;background:rgba(10,20,40,.75);border:1px solid rgba(255,255,255,.25);border-radius:16px;padding:6px 12px';
    p.innerHTML = LOGO.replace('width="26" height="26"', 'width="20" height="20"') + 'لانشراتي'; p.onclick = go; document.body.appendChild(p);
  }
  function start() { if (!add()) setTimeout(function () { if (!add()) pill(); }, 3000); setInterval(add, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 600); }); else setTimeout(start, 600);
})();
