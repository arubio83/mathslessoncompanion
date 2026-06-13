/* ============================================================
   assets/js/retester.js
   Instant Question Re-tester (KS3/KS4 Maths) — regex only, no AI.
   Re-rolls the numbers in a question to new but mathematically
   coherent values, preserving structure and units.

   One master regex with ORDERED, NAMED alternation handles every
   number exactly once in a single left-to-right scan (no
   double-rolling, no placeholders). More specific shapes
   (equations, ratios, fractions, percentages, money, decimals)
   win before the bare integer fallback.

   Exposes window.Retester.regenerate(src) -> { text, html }.
   ============================================================ */
(function (global) {
  'use strict';

  function rint(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }

  /* a fresh value of similar magnitude (same digit-count) to n, != n */
  function like(n) {
    var neg = n < 0; n = Math.abs(n);
    if (n === 0) return rint(1, 9);
    var digits = Math.floor(Math.log10(n)) + 1;
    var v;
    if (digits <= 1) {
      v = rint(2, 9);
    } else {
      v = rint(Math.pow(10, digits - 1), Math.pow(10, digits) - 1);
    }
    if (v === n) v = (v === Math.pow(10, digits) - 1) ? v - 1 : v + 1;
    return neg ? -v : v;
  }

  function esc(s) {
    return String(s).replace(/[&<>]/g, function (ch) {
      return ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : '&gt;';
    });
  }

  var RE = new RegExp(
    '(?<eqA>\\d+)\\s*(?<eqV>[a-zA-Z])\\s*(?<eqOp>[+\\-])\\s*(?<eqB>\\d+)\\s*=\\s*(?<eqC>\\d+)' + // ax±b=c
    '|(?<e2A>\\d+)\\s*(?<e2V>[a-zA-Z])\\s*=\\s*(?<e2B>\\d+)' +   // ax=b
    '|(?<rA>\\d+)\\s*:\\s*(?<rB>\\d+)(?:\\s*:\\s*(?<rC>\\d+))?' + // a:b(:c)
    '|(?<fA>\\d+)\\s*/\\s*(?<fB>\\d+)' +                         // a/b
    '|(?<pct>\\d+(?:\\.\\d+)?)\\s*%' +                           // n%
    '|£\\s*(?<mW>\\d+)(?<mP>\\.\\d{1,2})?' +               // £n(.dd)
    '|(?<dI>\\d+)\\.(?<dF>\\d+)' +                               // decimal
    '|\\d+',                                                     // bare integer
    'g');

  function rollMatch(m) {
    var g = m.groups;

    if (g.eqA !== undefined) {                // ax ± b = c  (x kept a positive int)
      var A = rint(2, 9), X = rint(2, 12), B, C;
      if (g.eqOp === '+') { B = rint(1, 20); C = A * X + B; }
      else { B = rint(1, A * X - 1); C = A * X - B; }
      return A + g.eqV + ' ' + g.eqOp + ' ' + B + ' = ' + C;
    }
    if (g.e2A !== undefined) {                // ax = b  (b a multiple of a)
      var a2 = rint(2, 9), x2 = rint(2, 12);
      return a2 + g.e2V + ' = ' + (a2 * x2);
    }
    if (g.rA !== undefined) {                 // ratio a:b(:c)
      if (g.rC !== undefined) return rint(1, 9) + ':' + rint(1, 9) + ':' + rint(1, 9);
      return rint(1, 9) + ':' + rint(2, 9);
    }
    if (g.fA !== undefined) {                 // fraction (keep proper vs improper)
      var fa = +g.fA, fb = +g.fB, nd = rint(2, 12), nn;
      if (fa < fb) nn = rint(1, nd - 1);
      else nn = rint(nd + 1, nd * 2);
      return nn + '/' + nd;
    }
    if (g.pct !== undefined) {                // percentage → nice multiple of 5
      return rint(1, 19) * 5 + '%';
    }
    if (g.mW !== undefined) {                 // money (keep pence format)
      if (g.mP) {
        var p = String(rint(0, 99));
        if (p.length < 2) p = '0' + p;
        return '£' + like(+g.mW) + '.' + p;
      }
      return '£' + like(+g.mW);
    }
    if (g.dI !== undefined) {                 // decimal (preserve places & 0.x form)
      var places = g.dF.length;
      var ni = (g.dI === '0') ? 0 : like(+g.dI);
      var scale = Math.pow(10, places);
      var nf = rint(0, scale - 1);
      var val = ni + nf / scale;
      if (val === +(g.dI + '.' + g.dF)) val += 1 / scale;
      return val.toFixed(places);
    }
    return String(like(+m[0]));               // bare integer
  }

  function regenerate(src) {
    if (!src) return { text: '', html: '' };
    src = String(src);
    RE.lastIndex = 0;

    var text = '', html = '', last = 0, m;
    while ((m = RE.exec(src)) !== null) {
      var gap = src.slice(last, m.index);
      text += gap; html += esc(gap);

      var repl = rollMatch(m);
      text += repl;
      html += '<span class="rt-num">' + esc(repl) + '</span>';

      last = m.index + m[0].length;
      if (m[0].length === 0) RE.lastIndex++;   // guard against zero-length loops
    }
    var tail = src.slice(last);
    text += tail; html += esc(tail);

    return { text: text, html: html };
  }

  global.Retester = { regenerate: regenerate };
})(window);
