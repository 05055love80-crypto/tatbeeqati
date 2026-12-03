/* محرك شطرنج — برمجة أبو نواف
   لوحة 0x88، بحث ألفا-بيتا مع تعميق تدريجي وجدول تحويل. يشتغل في الصفحة أو في Worker. */
(function (G) {
  'use strict';
  var P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  var WHITE = 1, BLACK = -1;
  var VAL = [0, 100, 320, 330, 500, 900, 20000];
  var MATE = 100000;

  var DN = [-33, -31, -18, -14, 14, 18, 31, 33];
  var DB = [-17, -15, 15, 17];
  var DR = [-16, -1, 1, 16];
  var DK = [-17, -16, -15, -1, 1, 15, 16, 17];

  // جداول المواقع (من منظور الأبيض، الصف 8 أولاً)
  var PST = [];
  PST[P] = [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0];
  PST[N] = [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50];
  PST[B] = [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20];
  PST[R] = [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0];
  PST[Q] = [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20];
  PST[K] = [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20];
  var KEND = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

  function idx64(sq, side) { // sq 0x88 -> فهرس الجدول
    var r = sq >> 4, f = sq & 7;
    return side === WHITE ? (7 - r) * 8 + f : r * 8 + f;
  }

  // مفاتيح زوبريست (32 بت × 2)
  var seed = 1234567;
  function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }
  var ZP1 = new Int32Array(13 * 128), ZP2 = new Int32Array(13 * 128);
  for (var i = 0; i < ZP1.length; i++) { ZP1[i] = rnd(); ZP2[i] = rnd(); }
  var ZC1 = [], ZC2 = [], ZE1 = [], ZE2 = [];
  for (i = 0; i < 16; i++) { ZC1[i] = rnd(); ZC2[i] = rnd(); }
  for (i = 0; i < 128; i++) { ZE1[i] = rnd(); ZE2[i] = rnd(); }
  var ZS1 = rnd(), ZS2 = rnd();

  // ترميز النقلة: from | to<<7 | promo<<14 | flag<<17
  // flag: 0 عادية، 1 أخذ بالمرور، 2 تبييت، 3 دفعة مزدوجة
  function mv(f, t, pr, fl) { return f | (t << 7) | (pr << 14) | (fl << 17); }
  function mF(m) { return m & 127; }
  function mT(m) { return (m >> 7) & 127; }
  function mP(m) { return (m >> 14) & 7; }
  function mFl(m) { return (m >> 17) & 7; }

  function Pos() {
    this.b = new Int8Array(128);
    this.side = WHITE; this.castle = 0; this.ep = -1; this.half = 0; this.full = 1;
    this.h1 = 0; this.h2 = 0;
    this.kw = -1; this.kb = -1;
    this.stack = []; this.hist = [];
  }

  Pos.prototype.hash = function () {
    var a = 0, c = 0, b = this.b;
    for (var s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      if (b[s]) { var k = (b[s] + 6) * 128 + s; a ^= ZP1[k]; c ^= ZP2[k]; }
    }
    a ^= ZC1[this.castle]; c ^= ZC2[this.castle];
    if (this.ep >= 0) { a ^= ZE1[this.ep]; c ^= ZE2[this.ep]; }
    if (this.side === BLACK) { a ^= ZS1; c ^= ZS2; }
    this.h1 = a; this.h2 = c;
  };

  Pos.prototype.load = function (fen) {
    var p = fen.trim().split(/\s+/), b = this.b, r = 7, f = 0;
    b.fill(0);
    var map = { p: P, n: N, b: B, r: R, q: Q, k: K };
    for (var i = 0; i < p[0].length; i++) {
      var ch = p[0][i];
      if (ch === '/') { r--; f = 0; continue; }
      if (ch >= '1' && ch <= '8') { f += +ch; continue; }
      var t = map[ch.toLowerCase()], s = r * 16 + f;
      b[s] = ch === ch.toLowerCase() ? -t : t;
      if (t === K) { if (b[s] > 0) this.kw = s; else this.kb = s; }
      f++;
    }
    this.side = p[1] === 'b' ? BLACK : WHITE;
    var c = p[2] || '-'; this.castle = 0;
    if (c.indexOf('K') >= 0) this.castle |= 1;
    if (c.indexOf('Q') >= 0) this.castle |= 2;
    if (c.indexOf('k') >= 0) this.castle |= 4;
    if (c.indexOf('q') >= 0) this.castle |= 8;
    this.ep = (p[3] && p[3] !== '-') ? sqOf(p[3]) : -1;
    this.half = +(p[4] || 0); this.full = +(p[5] || 1);
    this.stack = []; this.hist = [];
    this.hash();
    return this;
  };

  Pos.prototype.fen = function () {
    var out = '', b = this.b, ch = ' PNBRQK';
    for (var r = 7; r >= 0; r--) {
      var e = 0;
      for (var f = 0; f < 8; f++) {
        var v = b[r * 16 + f];
        if (!v) { e++; continue; }
        if (e) { out += e; e = 0; }
        out += v > 0 ? ch[v] : ch[-v].toLowerCase();
      }
      if (e) out += e;
      if (r) out += '/';
    }
    var c = (this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '');
    return out + ' ' + (this.side === WHITE ? 'w' : 'b') + ' ' + (c || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
  };

  Pos.prototype.attacked = function (s, by) {
    var b = this.b, t, d, i, x, v;
    // بيادق
    if (by === WHITE) {
      t = s - 15; if (!(t & 0x88) && b[t] === P) return true;
      t = s - 17; if (!(t & 0x88) && b[t] === P) return true;
    } else {
      t = s + 15; if (!(t & 0x88) && b[t] === -P) return true;
      t = s + 17; if (!(t & 0x88) && b[t] === -P) return true;
    }
    for (i = 0; i < 8; i++) { t = s + DN[i]; if (!(t & 0x88) && b[t] === by * N) return true; }
    for (i = 0; i < 8; i++) { t = s + DK[i]; if (!(t & 0x88) && b[t] === by * K) return true; }
    for (i = 0; i < 4; i++) {
      d = DB[i]; x = s + d;
      while (!(x & 0x88)) { v = b[x]; if (v) { if (v === by * B || v === by * Q) return true; break; } x += d; }
      d = DR[i]; x = s + d;
      while (!(x & 0x88)) { v = b[x]; if (v) { if (v === by * R || v === by * Q) return true; break; } x += d; }
    }
    return false;
  };

  Pos.prototype.inCheck = function (side) {
    side = side || this.side;
    return this.attacked(side === WHITE ? this.kw : this.kb, -side);
  };

  // توليد النقلات (شبه قانونية). capsOnly للبحث الهادئ
  Pos.prototype.gen = function (capsOnly) {
    var out = [], b = this.b, us = this.side, s, v, t, i, d, x, pc;
    for (s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      v = b[s]; if (!v || (v > 0) !== (us > 0)) continue;
      pc = v * us;
      if (pc === P) {
        var fw = us * 16, r = s >> 4, last = us === WHITE ? 6 : 1, start = us === WHITE ? 1 : 6;
        t = s + fw;
        if (!b[t]) {
          if (r === last) { out.push(mv(s, t, Q, 0), mv(s, t, N, 0), mv(s, t, R, 0), mv(s, t, B, 0)); }
          else if (!capsOnly) {
            out.push(mv(s, t, 0, 0));
            if (r === start && !b[t + fw]) out.push(mv(s, t + fw, 0, 3));
          }
        }
        for (i = -1; i <= 1; i += 2) {
          t = s + fw + i; if (t & 0x88) continue;
          if (b[t] && (b[t] > 0) !== (us > 0)) {
            if (r === last) out.push(mv(s, t, Q, 0), mv(s, t, N, 0), mv(s, t, R, 0), mv(s, t, B, 0));
            else out.push(mv(s, t, 0, 0));
          } else if (t === this.ep) out.push(mv(s, t, 0, 1));
        }
      } else if (pc === N || pc === K) {
        var dirs = pc === N ? DN : DK;
        for (i = 0; i < 8; i++) {
          t = s + dirs[i]; if (t & 0x88) continue;
          if (!b[t]) { if (!capsOnly) out.push(mv(s, t, 0, 0)); }
          else if ((b[t] > 0) !== (us > 0)) out.push(mv(s, t, 0, 0));
        }
        if (pc === K && !capsOnly) {
          if (us === WHITE && s === 4) {
            if ((this.castle & 1) && !b[5] && !b[6] && b[7] === R && !this.attacked(4, BLACK) && !this.attacked(5, BLACK) && !this.attacked(6, BLACK)) out.push(mv(4, 6, 0, 2));
            if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === R && !this.attacked(4, BLACK) && !this.attacked(3, BLACK) && !this.attacked(2, BLACK)) out.push(mv(4, 2, 0, 2));
          } else if (us === BLACK && s === 116) {
            if ((this.castle & 4) && !b[117] && !b[118] && b[119] === -R && !this.attacked(116, WHITE) && !this.attacked(117, WHITE) && !this.attacked(118, WHITE)) out.push(mv(116, 118, 0, 2));
            if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === -R && !this.attacked(116, WHITE) && !this.attacked(115, WHITE) && !this.attacked(114, WHITE)) out.push(mv(116, 114, 0, 2));
          }
        }
      } else {
        var ds = pc === B ? DB : pc === R ? DR : DK, n = pc === Q ? 8 : 4;
        for (i = 0; i < n; i++) {
          d = ds[i]; x = s + d;
          while (!(x & 0x88)) {
            if (!b[x]) { if (!capsOnly) out.push(mv(s, x, 0, 0)); }
            else { if ((b[x] > 0) !== (us > 0)) out.push(mv(s, x, 0, 0)); break; }
            x += d;
          }
        }
      }
    }
    return out;
  };

  var CR = new Int8Array(128); // أقنعة حقوق التبييت
  for (i = 0; i < 128; i++) CR[i] = 15;
  CR[0] = 13; CR[7] = 14; CR[4] = 12; CR[112] = 7; CR[119] = 11; CR[116] = 3;

  function zx(pos, v, s) { var k = (v + 6) * 128 + s; pos.h1 ^= ZP1[k]; pos.h2 ^= ZP2[k]; }

  Pos.prototype.make = function (m) {
    var b = this.b, f = mF(m), t = mT(m), pr = mP(m), fl = mFl(m), v = b[f], us = this.side;
    var cap = fl === 1 ? -us * P : b[t];
    this.stack.push(m, cap, this.castle, this.ep, this.half, this.h1, this.h2);
    this.hist.push(this.h1);
    // إزالة الحالة القديمة من البصمة
    this.h1 ^= ZC1[this.castle]; this.h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }

    zx(this, v, f);
    if (cap) {
      if (fl === 1) { var cs = t - us * 16; zx(this, b[cs], cs); b[cs] = 0; }
      else zx(this, cap, t);
    }
    var nv = pr ? pr * us : v;
    b[t] = nv; b[f] = 0; zx(this, nv, t);
    if (fl === 2) {
      var rf, rt;
      if (t === f + 2) { rf = f + 3; rt = f + 1; } else { rf = f - 4; rt = f - 1; }
      zx(this, b[rf], rf); b[rt] = b[rf]; b[rf] = 0; zx(this, b[rt], rt);
    }
    if (v === K) this.kw = t; else if (v === -K) this.kb = t;
    this.castle &= CR[f] & CR[t];
    this.ep = fl === 3 ? f + us * 16 : -1;
    this.half = (v * us === P || cap) ? 0 : this.half + 1;
    if (us === BLACK) this.full++;
    this.side = -us;
    this.h1 ^= ZC1[this.castle]; this.h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }
    this.h1 ^= ZS1; this.h2 ^= ZS2;
  };

  Pos.prototype.unmake = function () {
    var st = this.stack, b = this.b;
    var h2 = st.pop(), h1 = st.pop(), half = st.pop(), ep = st.pop(), castle = st.pop(), cap = st.pop(), m = st.pop();
    this.hist.pop();
    var f = mF(m), t = mT(m), pr = mP(m), fl = mFl(m);
    this.side = -this.side; var us = this.side;
    if (us === BLACK) this.full--;
    var v = pr ? P * us : b[t];
    b[f] = v; b[t] = 0;
    if (fl === 1) b[t - us * 16] = cap; else b[t] = cap;
    if (fl === 2) {
      if (t === f + 2) { b[f + 3] = b[f + 1]; b[f + 1] = 0; } else { b[f - 4] = b[f - 1]; b[f - 1] = 0; }
    }
    if (v === K) this.kw = f; else if (v === -K) this.kb = f;
    this.castle = castle; this.ep = ep; this.half = half; this.h1 = h1; this.h2 = h2;
  };

  Pos.prototype.legal = function () {
    var ms = this.gen(false), out = [], us = this.side;
    for (var i = 0; i < ms.length; i++) {
      this.make(ms[i]);
      if (!this.attacked(us === WHITE ? this.kw : this.kb, -us)) out.push(ms[i]);
      this.unmake();
    }
    return out;
  };

  Pos.prototype.repeated = function () {
    var h = this.h1, n = this.hist.length, cnt = 0;
    for (var i = n - 2; i >= 0 && i >= n - this.half; i -= 2) if (this.hist[i] === h) { cnt++; if (cnt >= 1) return true; }
    return false;
  };

  // تقييم احترافي (جداول PeSTO): قيمة للافتتاح/الوسط وقيمة للنهاية، ونمزج بينهم حسب القطع الباقية
  var MGV = [0, 82, 337, 365, 477, 1025, 0], EGV = [0, 94, 281, 297, 512, 936, 0], PH = [0, 0, 1, 1, 2, 4, 0];
  var MG = [], EG = [];
  MG[P] = [0,0,0,0,0,0,0,0, 98,134,61,95,68,126,34,-11, -6,7,26,31,65,56,25,-20, -14,13,6,21,23,12,17,-23, -27,-2,-5,12,17,6,10,-25, -26,-4,-4,-10,3,3,33,-12, -35,-1,-20,-23,-15,24,38,-22, 0,0,0,0,0,0,0,0];
  EG[P] = [0,0,0,0,0,0,0,0, 178,173,158,134,147,132,165,187, 94,100,85,67,56,53,82,84, 32,24,13,5,-2,4,17,17, 13,9,-3,-7,-7,-8,3,-1, 4,7,-6,1,0,-5,-1,-8, 13,8,8,10,13,0,2,-7, 0,0,0,0,0,0,0,0];
  MG[N] = [-167,-89,-34,-49,61,-97,-15,-107, -73,-41,72,36,23,62,7,-17, -47,60,37,65,84,129,73,44, -9,17,19,53,37,69,18,22, -13,4,16,13,28,19,21,-8, -23,-9,12,10,19,17,25,-16, -29,-53,-12,-3,-1,18,-14,-19, -105,-21,-58,-33,-17,-28,-19,-23];
  EG[N] = [-58,-38,-13,-28,-31,-27,-63,-99, -25,-8,-25,-2,-9,-25,-24,-52, -24,-20,10,9,-1,-9,-19,-41, -17,3,22,22,22,11,8,-18, -18,-6,16,25,16,17,4,-18, -23,-3,-1,15,10,-3,-20,-22, -42,-20,-10,-5,-2,-20,-23,-44, -29,-51,-23,-15,-22,-18,-50,-64];
  MG[B] = [-29,4,-82,-37,-25,-42,7,-8, -26,16,-18,-13,30,59,18,-47, -16,37,43,40,35,50,37,-2, -4,5,19,50,37,37,7,-2, -6,13,13,26,34,12,10,4, 0,15,15,15,14,27,18,10, 4,15,16,0,7,21,33,1, -33,-3,-14,-21,-13,-12,-39,-21];
  EG[B] = [-14,-21,-11,-8,-7,-9,-17,-24, -8,-4,7,-12,-3,-13,-4,-14, 2,-8,0,-1,-2,6,0,4, -3,9,12,9,14,10,3,2, -6,3,13,19,7,10,-3,-9, -12,-3,8,10,13,3,-7,-15, -14,-18,-7,-1,4,-9,-15,-27, -23,-9,-23,-5,-9,-16,-5,-17];
  MG[R] = [32,42,32,51,63,9,31,43, 27,32,58,62,80,67,26,44, -5,19,26,36,17,45,61,16, -24,-11,7,26,24,35,-8,-20, -36,-26,-12,-1,9,-7,6,-23, -45,-25,-16,-17,3,0,-5,-33, -44,-16,-20,-9,-1,11,-6,-71, -19,-13,1,17,16,7,-37,-26];
  EG[R] = [13,10,18,15,12,12,8,5, 11,13,13,11,-3,3,8,3, 7,7,7,5,4,-3,-5,-3, 4,3,13,1,2,1,-1,2, 3,5,8,4,-5,-6,-8,-11, -4,0,-5,-1,-7,-12,-8,-16, -6,-6,0,2,-9,-9,-11,-3, -9,2,3,-1,-5,-13,4,-20];
  MG[Q] = [-28,0,29,12,59,44,43,45, -24,-39,-5,1,-16,57,28,54, -13,-17,7,8,29,56,47,57, -27,-27,-16,-16,-1,17,-2,1, -9,-26,-9,-10,-2,-4,3,-3, -14,2,-11,-2,-5,2,14,5, -35,-8,11,2,8,15,-3,1, -1,-18,-9,10,-15,-25,-31,-50];
  EG[Q] = [-9,22,22,27,27,19,10,20, -17,20,32,41,58,25,30,0, -20,6,9,49,47,35,19,9, 3,22,24,45,57,40,57,36, -18,28,19,47,31,34,39,23, -16,-27,15,6,9,17,10,5, -22,-23,-30,-16,-16,-23,-36,-32, -33,-28,-22,-43,-5,-32,-20,-41];
  MG[K] = [-65,23,16,-15,-56,-34,2,13, 29,-1,-20,-7,-8,-4,-38,-29, -9,24,2,-16,-20,6,22,-22, -17,-20,-12,-27,-30,-25,-14,-36, -49,-1,-27,-39,-46,-44,-33,-51, -14,-14,-22,-46,-44,-30,-15,-27, 1,7,-8,-64,-43,-16,9,8, -15,36,12,-54,8,-28,24,14];
  EG[K] = [-74,-35,-18,-18,-11,15,4,-17, -12,17,14,17,17,38,23,11, 10,17,23,15,20,45,44,13, -8,22,24,27,26,33,26,3, -18,-4,21,24,27,23,9,-11, -19,-3,11,21,23,16,7,-9, -27,-11,4,13,14,4,-5,-17, -53,-34,-21,-11,-28,-14,-24,-43];
  for (var pp = P; pp <= K; pp++) for (var q = 0; q < 64; q++) { MG[pp][q] += MGV[pp]; EG[pp][q] += EGV[pp]; }
  var PASS = [0, 5, 10, 20, 35, 60, 100, 0]; // بيدق حر حسب تقدّمه
  var pfW = new Int8Array(8), pfB = new Int8Array(8), prW = new Int8Array(8), prB = new Int8Array(8);

  Pos.prototype.evaluate = function () {
    var b = this.b, mg = 0, eg = 0, ph = 0, s, v, pc, i, r, f, bw = 0, bb = 0;
    for (i = 0; i < 8; i++) { pfW[i] = 0; pfB[i] = 0; prW[i] = 8; prB[i] = -1; }
    for (s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      v = b[s]; if (!v) continue;
      if (v > 0) { i = (7 - (s >> 4)) * 8 + (s & 7); mg += MG[v][i]; eg += EG[v][i]; ph += PH[v];
        if (v === P) { f = s & 7; pfW[f]++; if ((s >> 4) < prW[f]) prW[f] = s >> 4; } else if (v === B) bw++; }
      else { pc = -v; i = (s >> 4) * 8 + (s & 7); mg -= MG[pc][i]; eg -= EG[pc][i]; ph += PH[pc];
        if (pc === P) { f = s & 7; pfB[f]++; if ((s >> 4) > prB[f]) prB[f] = s >> 4; } else if (pc === B) bb++; }
    }
    // بنية البيادق: مكرّرة، معزولة، حرّة
    for (s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      v = b[s]; if (v !== P && v !== -P) continue;
      f = s & 7; r = s >> 4;
      var l = f > 0 ? f - 1 : f, h = f < 7 ? f + 1 : f, free = true, iso;
      if (v === P) {
        iso = (f === 0 || !pfW[f - 1]) && (f === 7 || !pfW[f + 1]);
        for (i = l; i <= h; i++) if (pfB[i] && prB[i] > r) free = false;
        if (iso) { mg -= 10; eg -= 15; }
        if (free && !(pfW[f] > 1 && prW[f] !== r)) { mg += PASS[r] >> 1; eg += PASS[r]; }
      } else {
        iso = (f === 0 || !pfB[f - 1]) && (f === 7 || !pfB[f + 1]);
        for (i = l; i <= h; i++) if (pfW[i] && prW[i] < r) free = false;
        if (iso) { mg += 10; eg += 15; }
        if (free && !(pfB[f] > 1 && prB[f] !== r)) { mg -= PASS[7 - r] >> 1; eg -= PASS[7 - r]; }
      }
    }
    for (i = 0; i < 8; i++) { if (pfW[i] > 1) { mg -= 8; eg -= 20; } if (pfB[i] > 1) { mg += 8; eg += 20; } }
    if (bw >= 2) { mg += 25; eg += 45; } if (bb >= 2) { mg -= 25; eg -= 45; }
    if (ph > 24) ph = 24;
    var sc = ((mg * ph + eg * (24 - ph)) / 24) | 0;
    return (sc + 10 * this.side) * this.side; // +10 لِلّي عليه الدور
  };

  /* ================ البحث ================ */
  var TTS = 1 << 19, TTM = TTS - 1;
  var tK1 = new Int32Array(TTS), tK2 = new Int32Array(TTS), tD = new Int8Array(TTS), tF = new Int8Array(TTS), tS = new Int32Array(TTS), tM = new Int32Array(TTS);
  var killers = [], hh = new Int32Array(128 * 128);
  var nodes, stopAt, stopped, bestRoot;

  var LMR = [];
  for (var ld = 0; ld < 64; ld++) { LMR[ld] = []; for (var lm = 0; lm < 64; lm++) LMR[ld][lm] = ld && lm ? Math.floor(0.75 + Math.log(ld) * Math.log(lm) / 2.25) : 0; }
  function ttProbe(pos) {
    var i = pos.h1 & TTM;
    return (tK1[i] === pos.h1 && tK2[i] === pos.h2) ? i : -1;
  }
  function ttStore(pos, d, fl, sc, m) {
    var i = pos.h1 & TTM;
    if (tK1[i] === pos.h1 && tK2[i] === pos.h2 && tD[i] > d && fl !== 0) return;
    tK1[i] = pos.h1; tK2[i] = pos.h2; tD[i] = d; tF[i] = fl; tS[i] = sc; tM[i] = m;
  }

  function order(pos, ms, ttm, ply) {
    var b = pos.b, sc = new Array(ms.length), k = killers[ply] || [0, 0];
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], cap = b[mT(m)], s = 0;
      if (m === ttm) s = 1e7;
      else if (cap || mFl(m) === 1) s = 1e6 + (cap ? VAL[Math.abs(cap)] : 100) * 10 - VAL[Math.abs(b[mF(m)])] / 10;
      else if (mP(m)) s = 9e5 + VAL[mP(m)];
      else if (m === k[0]) s = 8e5;
      else if (m === k[1]) s = 7e5;
      else s = hh[mF(m) * 128 + mT(m)];
      sc[i] = s;
    }
    // ترتيب بالإدراج
    for (i = 1; i < ms.length; i++) {
      var tm = ms[i], ts = sc[i], j = i - 1;
      while (j >= 0 && sc[j] < ts) { ms[j + 1] = ms[j]; sc[j + 1] = sc[j]; j--; }
      ms[j + 1] = tm; sc[j + 1] = ts;
    }
  }

  function timeUp() {
    if ((++nodes & 1023) === 0 && Date.now() > stopAt) stopped = true;
    return stopped;
  }

  function quiesce(pos, a, bt, ply) {
    if (timeUp()) return 0;
    var stand = pos.evaluate();
    if (stand >= bt) return stand;
    if (stand > a) a = stand;
    if (ply > 60) return stand;
    var ms = pos.gen(true), us = pos.side;
    order(pos, ms, 0, ply);
    for (var i = 0; i < ms.length; i++) {
      var cv = pos.b[mT(ms[i])];
      if (!mP(ms[i]) && stand + (cv ? VAL[cv < 0 ? -cv : cv] : 100) + 200 < a) continue; // أخذ ما يفيد
      pos.make(ms[i]);
      if (pos.attacked(us === WHITE ? pos.kw : pos.kb, -us)) { pos.unmake(); continue; }
      var s = -quiesce(pos, -bt, -a, ply + 1);
      pos.unmake();
      if (stopped) return 0;
      if (s >= bt) return s;
      if (s > a) a = s;
    }
    return a;
  }

  function search(pos, d, a, bt, ply, nullOk) {
    if (ply && (pos.half >= 100 || pos.repeated())) return 0;
    var inChk = pos.inCheck();
    if (inChk) d++;
    if (d <= 0) return quiesce(pos, a, bt, ply);
    if (timeUp()) return 0;
    var a0 = a, ttm = 0, ti = ttProbe(pos);
    if (ti >= 0) {
      ttm = tM[ti];
      if (ply && tD[ti] >= d) {
        var ts = tS[ti];
        if (tF[ti] === 0) return ts;
        if (tF[ti] === 1 && ts >= bt) return ts;
        if (tF[ti] === 2 && ts <= a) return ts;
      }
    }
    var pvNode = bt - a > 1, se = inChk ? 0 : pos.evaluate();
    // تقليم: الوضع ممتاز لدرجة ما يحتاج نفكّر أكثر
    if (!pvNode && !inChk && ply && d <= 3 && Math.abs(bt) < MATE - 1000 && se - 110 * d >= bt) return se;
    // نقلة فارغة
    if (nullOk && !inChk && d >= 3 && ply && !pvNode) {
      var big = 0, b = pos.b;
      for (var s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } var v = b[s] * pos.side; if (v > 1 && v < 6) { big = 1; break; } }
      if (big && se >= bt) {
        var oep = pos.ep;
        pos.h1 ^= ZS1; pos.h2 ^= ZS2; if (oep >= 0) { pos.h1 ^= ZE1[oep]; pos.h2 ^= ZE2[oep]; }
        pos.ep = -1; pos.side = -pos.side; pos.hist.push(0);
        var ns = -search(pos, d - 1 - (d >= 7 ? 3 : 2), -bt, -bt + 1, ply + 1, false);
        pos.hist.pop(); pos.side = -pos.side; pos.ep = oep;
        pos.h1 ^= ZS1; pos.h2 ^= ZS2; if (oep >= 0) { pos.h1 ^= ZE1[oep]; pos.h2 ^= ZE2[oep]; }
        if (stopped) return 0;
        if (ns >= bt) return bt;
      }
    }
    var ms = pos.gen(false), us = pos.side, best = -MATE * 2, bm = 0, legal = 0;
    order(pos, ms, ttm, ply);
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      pos.make(m);
      if (pos.attacked(us === WHITE ? pos.kw : pos.kb, -us)) { pos.unmake(); continue; }
      legal++;
      var quiet = !pos.stack[pos.stack.length - 6] && !mP(m), sc, gives = quiet && pos.inCheck();
      // تقليم النقلات الهادية اللي ما تنقذ الوضع قرب نهاية البحث
      if (legal > 1 && quiet && !gives && !inChk && !pvNode && d <= 2 && se + 120 * d <= a && Math.abs(a) < MATE - 1000) { pos.unmake(); continue; }
      if (legal === 1) sc = -search(pos, d - 1, -bt, -a, ply + 1, true);
      else {
        var red = 0;
        if (legal > 3 && d >= 3 && quiet && !inChk && !gives && m !== (killers[ply] || [0])[0]) {
          red = LMR[Math.min(d, 63)][Math.min(legal, 63)] - (pvNode ? 1 : 0);
          if (red < 0) red = 0; if (red > d - 2) red = d - 2;
        }
        sc = -search(pos, d - 1 - red, -a - 1, -a, ply + 1, true);
        if (sc > a && sc < bt) sc = -search(pos, d - 1, -bt, -a, ply + 1, true);
      }
      pos.unmake();
      if (stopped) return 0;
      if (sc > best) { best = sc; bm = m; if (!ply) bestRoot = m; }
      if (sc > a) a = sc;
      if (a >= bt) {
        if (quiet) {
          var k = killers[ply] || (killers[ply] = [0, 0]);
          if (k[0] !== m) { k[1] = k[0]; k[0] = m; }
          hh[mF(m) * 128 + mT(m)] += d * d;
        }
        break;
      }
    }
    if (!legal) return inChk ? -MATE + ply : 0;
    ttStore(pos, d, best >= bt ? 1 : best <= a0 ? 2 : 0, best, bm);
    return best;
  }

  function pv(pos, first, max) {
    var line = [first], n = 0;
    pos.make(first); n++;
    while (n < max) {
      var ti = ttProbe(pos); if (ti < 0) break;
      var m = tM[ti], ok = false, lg = pos.legal();
      for (var i = 0; i < lg.length; i++) if (lg[i] === m) ok = true;
      if (!ok) break;
      line.push(m); pos.make(m); n++;
    }
    while (n--) pos.unmake();
    return line;
  }

  // يرجع {move, score (من منظور اللي عليه الدور بالسنتي-بيدق), depth, mate, pv}
  function think(pos, ms, maxDepth, onInfo) {
    nodes = 0; stopped = false; stopAt = Date.now() + ms; killers = []; hh.fill(0);
    var lg = pos.legal();
    if (!lg.length) return null;
    if (lg.length === 1) return { move: lg[0], score: 0, depth: 0, pv: [lg[0]], only: true };
    var res = null; maxDepth = maxDepth || 64;
    for (var d = 1; d <= maxDepth; d++) {
      bestRoot = 0;
      var sc, w = 35;
      if (d >= 4 && res && Math.abs(res.score) < MATE - 1000) {
        var lo = res.score - w, hi = res.score + w;
        while (true) { // نافذة ضيقة حول النتيجة السابقة، نوسّعها لو طلعنا برّا
          sc = search(pos, d, lo, hi, 0, false);
          if (stopped) break;
          if (sc <= lo) { w *= 3; lo = sc - w; bestRoot = 0; }
          else if (sc >= hi) { w *= 3; hi = sc + w; }
          else break;
          if (w > 1500) { lo = -MATE * 2; hi = MATE * 2; }
        }
      } else sc = search(pos, d, -MATE * 2, MATE * 2, 0, false);
      if (stopped && !bestRoot) break;
      if (stopped && res && sc <= -MATE) break;
      if (bestRoot) {
        res = { move: bestRoot, score: sc, depth: d, pv: stopped ? [bestRoot] : pv(pos, bestRoot, 8) };
        if (Math.abs(sc) > MATE - 200) res.mate = Math.ceil((MATE - Math.abs(sc)) / 2) * (sc > 0 ? 1 : -1);
        if (onInfo) onInfo(res);
      }
      if (stopped) break;
      if (res && res.mate && res.mate > 0) break;
      if (Date.now() > stopAt - ms * 0.45) break; // ما يكفي الوقت لعمق أكبر
    }
    if (!res) res = { move: lg[0], score: 0, depth: 0, pv: [lg[0]] };
    return res;
  }

  // أفضل n نقلات مع تقييم كل وحدة (من منظور اللي عليه الدور)
  function multi(pos, n, ms) {
    nodes = 0; stopped = false; stopAt = Date.now() + ms;
    var lg = pos.legal(), done = null;
    if (lg.length < 2) return [];
    for (var d = 1; d <= 64; d++) {
      var sc = [];
      for (var i = 0; i < lg.length; i++) {
        pos.make(lg[i]);
        var s = -search(pos, d - 1, -MATE * 2, MATE * 2, 1, true);
        pos.unmake();
        if (stopped) break;
        sc.push([lg[i], s]);
      }
      if (sc.length === lg.length) { done = sc; lg = sc.slice().sort(function (x, y) { return y[1] - x[1]; }).map(function (x) { return x[0]; }); }
      if (stopped || Date.now() > stopAt - ms * 0.5) break;
    }
    if (!done) return [];
    done.sort(function (x, y) { return y[1] - x[1]; });
    return done.slice(0, n).map(function (x) {
      var o = { move: uci(x[0]), score: x[1] };
      if (Math.abs(x[1]) > MATE - 200) o.mate = Math.ceil((MATE - Math.abs(x[1])) / 2) * (x[1] > 0 ? 1 : -1);
      return o;
    });
  }

  function sqOf(n) { return (n.charCodeAt(1) - 49) * 16 + (n.charCodeAt(0) - 97); }
  function sqName(s) { return String.fromCharCode(97 + (s & 7)) + ((s >> 4) + 1); }
  function uci(m) { return sqName(mF(m)) + sqName(mT(m)) + (mP(m) ? ' pnbrqk'[mP(m)] : ''); }

  // الترميز الجبري القصير (SAN) مثل Nf3 و exd5 و O-O
  function san(pos, m) {
    var f = mF(m), t = mT(m), v = Math.abs(pos.b[f]), out;
    if (mFl(m) === 2) out = (t > f ? 'O-O' : 'O-O-O');
    else {
      var cap = pos.b[t] || mFl(m) === 1;
      if (v === P) out = (cap ? sqName(f)[0] + 'x' : '') + sqName(t) + (mP(m) ? '=' + ' PNBRQK'[mP(m)] : '');
      else {
        var lg = pos.legal(), sf = false, sr = false, amb = false;
        for (var i = 0; i < lg.length; i++) {
          var o = lg[i]; if (o === m || mT(o) !== t || mF(o) === f || Math.abs(pos.b[mF(o)]) !== v) continue;
          amb = true; if ((mF(o) & 7) === (f & 7)) sf = true; if ((mF(o) >> 4) === (f >> 4)) sr = true;
        }
        var dis = !amb ? '' : !sf ? sqName(f)[0] : !sr ? sqName(f)[1] : sqName(f);
        out = ' PNBRQK'[v] + dis + (cap ? 'x' : '') + sqName(t);
      }
    }
    pos.make(m);
    if (pos.inCheck()) out += pos.legal().length ? '+' : '#';
    pos.unmake();
    return out;
  }
  // يحوّل نص نقلة (بأي شكل تقريبًا) لنقلة قانونية، أو 0
  function parseSan(pos, txt) {
    var t = String(txt).replace(/[♔♚]/g, 'K').replace(/[♕♛]/g, 'Q').replace(/[♖♜]/g, 'R').replace(/[♗♝]/g, 'B').replace(/[♘♞]/g, 'N').replace(/[♙♟]/g, '')
      .replace(/0/g, 'O').replace(/[+#!?=x:\s]/g, '').replace(/e\.?p\.?$/, '');
    if (!t) return 0;
    var lg = pos.legal();
    for (var i = 0; i < lg.length; i++) {
      var a = san(pos, lg[i]).replace(/[+#=x]/g, '');
      if (a === t) return lg[i];
      if (uci(lg[i]) === t.toLowerCase()) return lg[i];
    }
    return 0;
  }

  var api = { multi: multi, san: san, parseSan: parseSan, Pos: Pos, think: think, uci: uci, sqOf: sqOf, sqName: sqName, mF: mF, mT: mT, mP: mP, mFl: mFl,
    START: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', P: P, N: N, B: B, R: R, Q: Q, K: K };
  G.Engine = api;

  // تشغيل داخل Worker
  if (typeof importScripts === 'function' && typeof document === 'undefined') {
    G.onmessage = function (e) {
      var d = e.data, pos = new Pos().load(d.fen);
      (d.moves || []).forEach(function (u) {
        var lg = pos.legal();
        for (var i = 0; i < lg.length; i++) if (uci(lg[i]) === u) { pos.make(lg[i]); break; }
      });
      var r = think(pos, d.ms || 1500, d.depth, function (info) {
        G.postMessage({ id: d.id, info: true, move: uci(info.move), score: info.score, depth: info.depth, mate: info.mate });
      });
      var top = [];
      if (r && !r.only) {
        try {
          top = multi(pos, 3, Math.max(300, (d.ms || 1500) * 0.6));
          var bu = uci(r.move), k = -1;
          for (var j = 0; j < top.length; j++) if (top[j].move === bu) k = j;
          var first = { move: bu, score: r.score, mate: r.mate };
          if (k >= 0) top.splice(k, 1);
          top = [first].concat(top).slice(0, 3);
        } catch (er) { top = []; }
      }
      G.postMessage({ id: d.id, done: true, move: r ? uci(r.move) : null, score: r ? r.score : 0, depth: r ? r.depth : 0,
        mate: r && r.mate, pv: r ? r.pv.map(uci) : [], top: top });
    };
  }
})(typeof self !== 'undefined' ? self : this);
