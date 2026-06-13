/* ============================================================
   assets/js/app.js
   Boot + orchestration: setup ⇄ presentation views, embed-URL
   normalisation, global keyboard shortcuts (T / Q / A / Esc),
   and the transient toast.
   Runs last (defer) once all tool modules have registered.
   ============================================================ */
(function (global) {
  'use strict';

  var hasGsap = function () { return typeof gsap !== 'undefined'; };
  var STORE = 'lospc.embedUrl';

  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') boot();
  var booted = false;

  function boot() {
    if (booted) return; booted = true;

    var setup   = document.getElementById('setup');
    var stage   = document.getElementById('stage');
    var form    = document.getElementById('setupForm');
    var urlInput = document.getElementById('embedUrl');
    var errEl   = document.getElementById('setupError');
    var frame   = document.getElementById('slideFrame');
    var exitBtn = document.getElementById('exitBtn');
    var toastEl = document.getElementById('toast');

    /* restore last-used URL */
    try { var saved = localStorage.getItem(STORE); if (saved) urlInput.value = saved; } catch (e) {}

    /* tool modules */
    var sidebar = global.Sidebar  ? global.Sidebar.init()  : null;
    var assess  = global.AssessTool ? global.AssessTool.init() : null;
    if (global.TimerTool) global.TimerTool.init();

    /* ---- embed-URL normalisation ------------------------------- */
    function normalise(raw) {
      var url = raw.trim();
      if (!url) return null;
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

      // Google Slides: turn /edit or /pub links into /embed
      url = url.replace(/(docs\.google\.com\/presentation\/d\/[^/]+)\/(edit|pub|preview|view)(\?[^#]*)?.*/i,
        '$1/embed?start=false&loop=false&delayms=3000');
      url = url.replace(/(docs\.google\.com\/presentation\/d\/e\/[^/]+)\/(pub|view)(\?[^#]*)?.*/i,
        '$1/embed?start=false&loop=false&delayms=3000');

      try { new URL(url); } catch (e) { return null; }
      return url;
    }

    function showError(msg) {
      errEl.textContent = msg; errEl.hidden = false;
      if (hasGsap()) gsap.fromTo(errEl, { x: -6 }, { x: 0, duration: 0.4, ease: 'elastic.out(1,0.4)' });
    }

    /* ---- view switching ---------------------------------------- */
    function enterStage(url) {
      frame.src = url;
      try { localStorage.setItem(STORE, urlInput.value.trim()); } catch (e) {}
      setup.hidden = true;
      stage.hidden = false;
      if (hasGsap()) gsap.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' });
    }

    function exitStage() {
      if (assess && assess.isOpen()) { assess.close(); return; }
      if (sidebar && sidebar.isOpen()) { sidebar.collapse(); }
      stage.hidden = true;
      setup.hidden = false;
      frame.src = 'about:blank';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errEl.hidden = true;
      var url = normalise(urlInput.value);
      if (!url) { showError('That doesn’t look like a valid URL. Paste a Google Slides or Office 365 embed link.'); return; }
      enterStage(url);
    });

    exitBtn.addEventListener('click', exitStage);

    /* ---- toast ------------------------------------------------- */
    var toastTimer = 0;
    function toast(msg) {
      toastEl.textContent = msg;
      toastEl.hidden = false;
      if (hasGsap()) gsap.fromTo(toastEl, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' });
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        if (hasGsap()) gsap.to(toastEl, { opacity: 0, duration: 0.3, onComplete: function () { toastEl.hidden = true; } });
        else toastEl.hidden = true;
      }, 1400);
    }

    /* ---- global keyboard shortcuts ----------------------------- */
    document.addEventListener('keydown', function (e) {
      // only active in presentation mode
      if (stage.hidden) return;

      var t = e.target;
      var typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

      if (e.key === 'Escape') {
        if (assess && assess.isOpen()) { assess.close(); }
        else if (sidebar && sidebar.isOpen()) { sidebar.collapse(); }
        else { exitStage(); }
        return;
      }

      if (typing) return;   // don't hijack keys while typing in a field

      var k = e.key.toLowerCase();
      if (k === 't') { e.preventDefault(); sidebar && sidebar.toggleTool('timer'); toast('Timer'); }
      else if (k === 'q') { e.preventDefault(); sidebar && sidebar.toggleTool('retest'); sidebar && sidebar.focusRetest(); toast('Re-tester'); }
      else if (k === 'a') {
        e.preventDefault();
        if (assess) {
          if (assess.isOpen()) assess.close();
          else assess.launch();
        }
        toast('Assessment');
      }
    });
  }

})(window);
