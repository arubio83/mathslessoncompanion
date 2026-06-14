/* ============================================================
   assets/js/app.js
   Boot + orchestration: setup ⇄ presentation views, .pptx upload
   + render (priority) with URL embed fallback, slide navigation,
   global keyboard shortcuts (T / Q / A / Esc / ← / →), and toast.
   Runs last (defer) once all tool modules have registered.
   ============================================================ */
(function (global) {
  'use strict';

  var hasGsap = function () { return typeof gsap !== 'undefined'; };
  var STORE = 'lospc.embedUrl';

  var booted = false;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  function boot() {
    if (booted) return; booted = true;

    var setup    = document.getElementById('setup');
    var stage    = document.getElementById('stage');
    var form     = document.getElementById('setupForm');
    var urlInput = document.getElementById('embedUrl');
    var errEl    = document.getElementById('setupError');
    var frame    = document.getElementById('slideFrame');
    var exitBtn  = document.getElementById('exitBtn');
    var toastEl  = document.getElementById('toast');

    // upload
    var dropZone   = document.getElementById('dropZone');
    var fileInput  = document.getElementById('fileInput');
    var fileInfo   = document.getElementById('fileInfo');
    var fileName   = document.getElementById('fileName');
    var fileMeta   = document.getElementById('fileMeta');
    var fileClear  = document.getElementById('fileClear');
    var parseStat  = document.getElementById('parseStatus');

    // pptx stage
    var pptxStage  = document.getElementById('pptxStage');
    var pptxHost   = document.getElementById('pptxHost');
    var slideNav   = document.getElementById('slideNav');
    var slideCounter = document.getElementById('slideCounter');
    var slideCur   = document.getElementById('slideCur');
    var slideTotal = document.getElementById('slideTotal');
    var navCount   = document.getElementById('navCount');
    var prevBtn    = document.getElementById('prevSlide');
    var nextBtn    = document.getElementById('nextSlide');

    /* restore last-used URL */
    try { var saved = localStorage.getItem(STORE); if (saved) urlInput.value = saved; } catch (e) {}

    /* tool modules */
    var sidebar = global.Sidebar  ? global.Sidebar.init()  : null;
    var assess  = global.AssessTool ? global.AssessTool.init() : null;
    if (global.TimerTool) global.TimerTool.init();

    var pendingFile = null;   // a parsed .pptx ready to present (priority over URL)
    var mode = 'url';         // 'pptx' | 'url'

    /* ---- slide counter wiring ---- */
    if (global.PptxView) {
      global.PptxView.onChange(function (i, n) {
        if (slideCur)   slideCur.textContent   = (i + 1);
        if (slideTotal) slideTotal.textContent = n;
        if (navCount)   navCount.textContent   = (i + 1) + ' / ' + n;
      });
    }
    if (prevBtn) prevBtn.addEventListener('click', function () { global.PptxView && global.PptxView.prev(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { global.PptxView && global.PptxView.next(); });

    /* ---- upload handling ---- */
    function fmtBytes(b) {
      if (b > 1048576) return (b / 1048576).toFixed(1) + ' MB';
      if (b > 1024) return Math.round(b / 1024) + ' KB';
      return b + ' B';
    }

    function setStatus(msg, kind) {
      if (!parseStat) return;
      if (!msg) { parseStat.hidden = true; parseStat.textContent = ''; parseStat.className = 'parse-status ui'; return; }
      parseStat.hidden = false;
      parseStat.textContent = msg;
      parseStat.className = 'parse-status ui' + (kind ? ' is-' + kind : '');
    }

    function clearFile() {
      pendingFile = null;
      if (global.PptxView) global.PptxView.reset();
      if (fileInfo) fileInfo.hidden = true;
      dropZone.classList.remove('has-file');
      setStatus('');
      if (fileInput) fileInput.value = '';
    }

    function handleFile(file) {
      if (!file) return;
      if (!/\.pptx$/i.test(file.name)) {
        setStatus('That isn’t a .pptx file. PowerPoint .pptx only.', 'err');
        return;
      }
      errEl.hidden = true;
      dropZone.classList.add('has-file');
      fileInfo.hidden = true;
      setStatus('Reading & rendering slides in your browser…', 'busy');

      global.PptxView.render(file, pptxHost).then(function (count) {
        pendingFile = file;
        fileName.textContent = file.name;
        fileMeta.textContent = ' · ' + count + ' slide' + (count === 1 ? '' : 's') + ' · ' + fmtBytes(file.size);
        fileInfo.hidden = false;
        setStatus('');
        if (hasGsap()) gsap.fromTo(fileInfo, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' });
      }).catch(function (err) {
        dropZone.classList.remove('has-file');
        setStatus('Could not render this file: ' + (err && err.message ? err.message : 'unknown error') + '. You can still embed from a URL below.', 'err');
      });
    }

    if (dropZone) {
      dropZone.addEventListener('click', function (e) {
        if (e.target.closest('#fileClear')) return;
        fileInput.click();
      });
      dropZone.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
      });
      ['dragenter', 'dragover'].forEach(function (ev) {
        dropZone.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dropZone.classList.add('is-drag'); });
      });
      ['dragleave', 'dragend', 'drop'].forEach(function (ev) {
        dropZone.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dropZone.classList.remove('is-drag'); });
      });
      dropZone.addEventListener('drop', function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleFile(f);
      });
    }
    if (fileInput) fileInput.addEventListener('change', function () { handleFile(fileInput.files[0]); });
    if (fileClear) fileClear.addEventListener('click', function (e) { e.stopPropagation(); clearFile(); });

    /* ---- embed-URL normalisation ---- */
    function normalise(raw) {
      var url = (raw || '').trim();
      if (!url) return null;
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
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

    /* ---- view switching ---- */
    function enterPptx() {
      mode = 'pptx';
      setup.hidden = true; stage.hidden = false;
      pptxStage.hidden = false; frame.hidden = true;
      slideNav.hidden = false; slideCounter.hidden = false;
      if (hasGsap()) gsap.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.out' });
      // ensure correct scale now the stage has real dimensions
      requestAnimationFrame(function () { global.PptxView.show(0); global.PptxView.fit(); });
    }

    function enterUrl(url) {
      mode = 'url';
      frame.src = url;
      try { localStorage.setItem(STORE, urlInput.value.trim()); } catch (e) {}
      setup.hidden = true; stage.hidden = false;
      pptxStage.hidden = true; frame.hidden = false;
      slideNav.hidden = true; slideCounter.hidden = true;
      if (hasGsap()) gsap.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.out' });
    }

    function exitStage() {
      if (assess && assess.isOpen()) { assess.close(); return; }
      if (sidebar && sidebar.isOpen()) { sidebar.collapse(); }
      stage.hidden = true; setup.hidden = false;
      if (mode === 'url') frame.src = 'about:blank';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errEl.hidden = true;
      if (pendingFile) { enterPptx(); return; }          // file takes priority
      var url = normalise(urlInput.value);
      if (!url) { showError('Add a .pptx file above, or paste a Google Slides / Office 365 embed link.'); return; }
      enterUrl(url);
    });

    exitBtn.addEventListener('click', exitStage);

    /* ---- toast ---- */
    var toastTimer = 0;
    function toast(msg) {
      toastEl.textContent = msg; toastEl.hidden = false;
      if (hasGsap()) gsap.fromTo(toastEl, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' });
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        if (hasGsap()) gsap.to(toastEl, { opacity: 0, duration: 0.3, onComplete: function () { toastEl.hidden = true; } });
        else toastEl.hidden = true;
      }, 1400);
    }

    /* ---- global keyboard shortcuts ---- */
    document.addEventListener('keydown', function (e) {
      if (stage.hidden) return;   // only in presentation mode

      var t = e.target;
      var typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

      if (e.key === 'Escape') {
        if (assess && assess.isOpen()) { assess.close(); }
        else if (sidebar && sidebar.isOpen()) { sidebar.collapse(); }
        else { exitStage(); }
        return;
      }

      // slide navigation (pptx mode) — independent of the typing guard for arrows
      if (mode === 'pptx' && !typing && !(assess && assess.isOpen())) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); global.PptxView.next(); return; }
        if (e.key === 'ArrowLeft'  || e.key === 'PageUp')   { e.preventDefault(); global.PptxView.prev(); return; }
      }

      if (typing) return;   // don't hijack tool keys while typing in a field

      var k = e.key.toLowerCase();
      if (k === 't') { e.preventDefault(); sidebar && sidebar.toggleTool('timer'); toast('Timer'); }
      else if (k === 'q') { e.preventDefault(); sidebar && sidebar.toggleTool('retest'); sidebar && sidebar.focusRetest(); toast('Re-tester'); }
      else if (k === 'a') {
        e.preventDefault();
        if (assess) { if (assess.isOpen()) assess.close(); else assess.launch(); }
        toast('Assessment');
      }
    });
  }

})(window);
