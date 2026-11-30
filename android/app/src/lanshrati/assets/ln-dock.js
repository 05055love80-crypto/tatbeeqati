/* لانشراتي: زر «لانشراتي» ثابت في الشريط اللي تحت، مثل أي تطبيق • برمجة أبو نواف */
(function () {
  if (window.__lnDock) return; window.__lnDock = 1;
  var home = location.pathname.indexOf('/o/') >= 0 ? '../../index.html#pick' : 'index.html#pick';
  var LOGO = '<svg viewBox="0 0 200 200" width="26" height="26"><defs><linearGradient id="lnG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a84ff"/><stop offset="1" stop-color="#8e44ff"/></linearGradient></defs><rect x="44" y="44" width="112" height="112" rx="26" transform="rotate(45 100 100)" fill="url(#lnG)"/><path d="M66 100 A34 34 0 0 0 134 100" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/><circle cx="100" cy="74" r="10" fill="#fff"/></svg>';
  function go(e) { if (e) { e.preventDefault(); e.stopPropagation(); } if (typeof openThemes === 'function') { openThemes(); return; } location.href = home; }
  function items(el) { return [].filter.call(el.children, function (c) { return c.tagName === 'BUTTON' || c.tagName === 'A' || c.getAttribute('onclick') || (c.dataset && (c.dataset.go || c.dataset.pg || c.dataset.dock !== undefined)); }); }
  function findDock() {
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
    if (document.querySelector('[data-lnbtn]')) return true;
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
    var cs = getComputedStyle(d);
    if (cs.display.indexOf('grid') >= 0) { var cols = cs.gridTemplateColumns.split(' ').length; if (items(d).length > cols && items(d).length <= cols + 1) d.style.setProperty('grid-template-columns', 'repeat(' + items(d).length + ',minmax(0,1fr))', 'important'); }
    else if (cs.display.indexOf('flex') >= 0) { d.style.flexWrap = 'nowrap'; items(d).forEach(function (x) { x.style.minWidth = '0'; }); }
    var p = document.getElementById('lnPill'); if (p) p.remove();
    return true;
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
