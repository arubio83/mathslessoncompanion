/* ============================================================
   assets/js/timer.js
   Tool 1 — Countdown timer with GSAP-driven progress ring.
   Colour shifts calm blue → amber → red as time expires.

   Drives TWO visualisations from one state:
     • the full ring + high-contrast card in the expanded panel
     • a compact mini-ring in the collapsed mini-bar (shown while
       the timer is "active") — same colour logic, GSAP-smooth.

   Exposes window.TimerTool.init() -> { startPause, reset }.
   ============================================================ */
(function (global) {
  'use strict';

  var CIRC = 2 * Math.PI * 100;   // full ring, r = 100
  var MINI = 2 * Math.PI * 18;    // mini ring, r = 18
  var hasGsap = function () { return typeof gsap !== 'undefined'; };

  /* colour ramp by fraction remaining (1 → 0) */
  function colourFor(frac) {
    var blue = [91, 147, 214], amber = [224, 162, 58], red = [230, 57, 70];
    function mix(a, b, t) {
      return 'rgb(' +
        Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
        Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
        Math.round(a[2] + (b[2] - a[2]) * t) + ')';
    }
    if (frac > 0.5) return 'rgb(91,147,214)';
    if (frac > 0.15) return mix(blue, amber, (0.5 - frac) / 0.35);
    return mix(amber, red, Math.max(0, (0.15 - frac) / 0.15));
  }

  function fmt(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function init() {
    var display  = document.getElementById('timeDisplay');
    var ring     = document.querySelector('.ring-prog');
    var startBtn = document.getElementById('startPause');
    var resetBtn = document.getElementById('resetTimer');
    var customIn = document.getElementById('customTime');
    var setCustom = document.getElementById('setCustom');
    var presets  = document.querySelectorAll('.presets .chip');

    // mini-bar visualisation
    var timerBtn = document.querySelector('.tool-btn[data-tool="timer"]');
    var miniRing = timerBtn ? timerBtn.querySelector('.mr-prog') : null;
    var miniTime = timerBtn ? timerBtn.querySelector('.mr-time') : null;

    if (!display || !ring) return {};

    ring.style.strokeDasharray = CIRC.toFixed(3);
    if (miniRing) miniRing.style.strokeDasharray = MINI.toFixed(3);

    var total = 5 * 60;       // seconds
    var remaining = total;    // seconds (float while running)
    var running = false;
    var started = false;      // started & not reset → mini-ring is "active"
    var finished = false;
    var lastTick = 0;

    function paint() {
      var frac = total > 0 ? Math.max(0, remaining / total) : 0;
      var col = colourFor(frac);
      var txt = fmt(remaining);

      // full ring + card digits
      ring.style.strokeDashoffset = (CIRC * (1 - frac)).toFixed(2);
      ring.style.stroke = col;
      display.textContent = txt;

      // mini ring in the collapsed bar
      if (miniRing) {
        miniRing.style.strokeDashoffset = (MINI * (1 - frac)).toFixed(2);
        miniRing.style.stroke = col;
      }
      if (miniTime) miniTime.textContent = txt;
      if (timerBtn) timerBtn.classList.toggle('is-timer-active', started);
    }

    function tick() {
      if (!running) return;
      var now = performance.now();
      var dt = (now - lastTick) / 1000;
      lastTick = now;
      remaining -= dt;
      if (remaining <= 0) {
        remaining = 0; running = false; finished = true;
        startBtn.textContent = 'Start';
        paint(); flash(); stopLoop();
        return;
      }
      paint();
    }

    /* drive the loop with gsap.ticker (so both rings are GSAP-animated,
       jank-free), else fall back to requestAnimationFrame */
    var rafId = 0;
    function startLoop() {
      lastTick = performance.now();
      if (hasGsap()) gsap.ticker.add(tick);
      else (function loop() { tick(); if (running) rafId = requestAnimationFrame(loop); })();
    }
    function stopLoop() {
      if (hasGsap()) gsap.ticker.remove(tick);
      if (rafId) cancelAnimationFrame(rafId), rafId = 0;
    }

    function flash() {
      if (!hasGsap()) return;
      gsap.fromTo(display, { scale: 1 },
        { scale: 1.16, duration: 0.18, yoyo: true, repeat: 5, ease: 'power1.inOut', transformOrigin: '50% 50%' });
    }
    function pulse() {
      if (!hasGsap()) return;
      gsap.fromTo(display, { scale: 0.94 }, { scale: 1, duration: 0.4, ease: 'back.out(2)', transformOrigin: '50% 50%' });
    }

    function setTotal(sec) {
      total = sec; remaining = sec;
      running = false; started = false; finished = false;
      stopLoop();
      startBtn.textContent = 'Start';
      paint(); pulse();
    }

    function startPause() {
      if (finished) { remaining = total; finished = false; }
      if (running) {
        running = false; stopLoop();
        startBtn.textContent = 'Resume';
      } else {
        if (remaining <= 0) return;
        running = true; started = true;
        startBtn.textContent = 'Pause';
        startLoop();
      }
      paint();
    }

    function reset() {
      running = false; started = false; finished = false;
      stopLoop();
      remaining = total;
      startBtn.textContent = 'Start';
      paint(); pulse();
    }

    /* wiring */
    startBtn.addEventListener('click', startPause);
    resetBtn.addEventListener('click', reset);

    presets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        presets.forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        setTotal(parseInt(btn.dataset.mins, 10) * 60);
      });
    });

    function applyCustom() {
      var raw = (customIn.value || '').trim();
      if (!raw) return;
      var sec;
      if (raw.indexOf(':') >= 0) {
        var parts = raw.split(':');
        var mm = parseInt(parts[0], 10) || 0;
        var ss = parseInt(parts[1], 10) || 0;
        sec = mm * 60 + Math.min(59, ss);
      } else {
        sec = (parseInt(raw, 10) || 0) * 60;   // bare number = minutes
      }
      if (sec > 0) {
        presets.forEach(function (b) { b.classList.remove('is-active'); });
        setTotal(sec);
      }
    }
    setCustom.addEventListener('click', applyCustom);
    customIn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyCustom(); }
    });

    presets[0] && presets[0].classList.add('is-active');
    paint();

    return { startPause: startPause, reset: reset };
  }

  global.TimerTool = { init: init };
})(window);
