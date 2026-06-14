/* ============================================================
   assets/js/pptx.js
   Client-side .pptx rendering via PPTXjs. Nothing is ever sent to
   a server — the file is read in-browser through an object URL.

   Libraries are LAZY-LOADED from CDN on first upload, so the core
   app (timer / re-tester / assessment) stays fast and works even
   if these never load.

   Dependency notes (see verification in commit history):
     • PPTXjs uses the JSZip *v2* API (zip.load) → JSZip 2.6.1.
     • It needs FileReaderJS (window.FileReaderJS).
     • jsZipV2:false (default) → no page-reload hack is triggered.

   Exposes window.PptxView:
     render(file, hostEl) -> Promise<count>
     show(i) / next() / prev() / fit()
     count() / current() / onChange(fn)
   ============================================================ */
(function (global) {
  'use strict';

  var CDN = {
    jquery:    'https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js',
    // the exact JSZip v2 PPTXjs was built against — cdnjs 2.6.1's load() hangs on ArrayBuffer
    jszip:     'https://cdn.jsdelivr.net/gh/meshesha/PPTXjs@master/js/jszip.min.js',
    jszipu:    'https://cdnjs.cloudflare.com/ajax/libs/jszip-utils/0.1.0/jszip-utils.min.js',
    filereader:'https://cdn.jsdelivr.net/gh/meshesha/PPTXjs@master/js/filereader.js',
    // d3 + nv.d3 are referenced by PPTXjs in code paths many real decks hit (not only
    // charts) — without them real decks throw "nv is not defined".
    d3:        'https://cdn.jsdelivr.net/gh/meshesha/PPTXjs@master/js/d3.min.js',
    nvd3:      'https://cdn.jsdelivr.net/gh/meshesha/PPTXjs@master/js/nv.d3.min.js',
    pptxjs:    'https://cdn.jsdelivr.net/gh/meshesha/PPTXjs@master/js/pptxjs.min.js',
    css:       'https://cdn.jsdelivr.net/gh/meshesha/PPTXjs@master/css/pptxjs.css',
    nvcss:     'https://cdn.jsdelivr.net/gh/meshesha/PPTXjs@master/css/nv.d3.min.css'
  };

  var hasGsap = function () { return typeof gsap !== 'undefined'; };

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      s.crossOrigin = 'anonymous';   // so uncaught errors carry real stacks, not "Script error."
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadCss(href) {
    if (document.querySelector('link[data-pptx]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-pptx', '');
    document.head.appendChild(l);
  }

  /* This JSZip v2 build hangs when load() is given an ArrayBuffer (which is
     exactly what PPTXjs feeds it). load() of a *binary string* is fine, so we
     wrap load() to convert ArrayBuffer/typed-array → binary string first. */
  function abToBinaryString(ab) {
    var u8 = new Uint8Array(ab), CH = 0x8000, s = '';
    for (var i = 0; i < u8.length; i += CH) {
      s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    }
    return s;
  }
  function patchJSZip() {
    if (typeof JSZip === 'undefined' || !JSZip.prototype || JSZip.prototype.__abPatched) return;
    var orig = JSZip.prototype.load;
    if (typeof orig !== 'function') return;
    JSZip.prototype.load = function (data, opts) {
      if (data instanceof ArrayBuffer) data = abToBinaryString(data);
      else if (data && data.buffer instanceof ArrayBuffer && typeof data !== 'string') data = abToBinaryString(data.buffer);
      return orig.call(this, data, opts);
    };
    JSZip.prototype.__abPatched = true;
  }

  /* jszip-utils' XHR getBinaryContent hangs on blob: object URLs (which is how
     we feed an uploaded File to PPTXjs). fetch() handles blob: URLs fine, so
     route through it instead. Keeps the callback(err, data) contract PPTXjs uses. */
  function patchJSZipUtils() {
    if (typeof JSZipUtils === 'undefined' || JSZipUtils.__fetchPatched) return;
    JSZipUtils.getBinaryContent = function (url, cb) {
      fetch(url)
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(function (buf) { cb(null, buf); })
        .catch(function (e) { cb(e, null); });
    };
    JSZipUtils.__fetchPatched = true;
  }

  /* PPTXjs pollutes Object.prototype with an ENUMERABLE `set` helper. GSAP walks
     enumerable properties during tween init, hits that inherited `set`, calls it, and
     it reads `.length` of undefined → "Cannot read properties of undefined (reading
     'length')". That breaks EVERY GSAP animation after an upload (the file-info fade —
     surfaced as a bogus "could not render" — and every tool-panel/overlay animation).
     We pre-seed a non-enumerable, writable `set`; PPTXjs's later `Object.prototype.set =`
     assignment keeps the property non-enumerable, so GSAP never sees it. */
  function guardObjectProtoSet() {
    try {
      var d = Object.getOwnPropertyDescriptor(Object.prototype, 'set');
      if (!d) {
        Object.defineProperty(Object.prototype, 'set',
          { value: undefined, enumerable: false, writable: true, configurable: true });
      } else if (d.enumerable) {
        Object.defineProperty(Object.prototype, 'set',
          { value: d.value, enumerable: false, writable: true, configurable: true });
      }
    } catch (e) { /* non-fatal */ }
  }

  var libsP = null;
  function loadLibs() {
    if (libsP) return libsP;
    loadCss(CDN.css); loadCss(CDN.nvcss);
    // sequential: jQuery → JSZip(v2) → jszip-utils → filereader → d3 → nv.d3 → pptxjs
    libsP = loadScript(CDN.jquery)
      .then(function () { return loadScript(CDN.jszip); })
      .then(function () { patchJSZip(); return loadScript(CDN.jszipu); })
      .then(function () { patchJSZipUtils(); return loadScript(CDN.filereader); })
      .then(function () { return loadScript(CDN.d3); })
      .then(function () { return loadScript(CDN.nvd3); })
      .then(function () { guardObjectProtoSet(); return loadScript(CDN.pptxjs); })
      .catch(function (e) { libsP = null; throw e; });
    return libsP;
  }

  /* ---- controller state ---- */
  var host = null, slides = [], idx = 0, nativeW = 960, nativeH = 540;
  var changeCbs = [];
  function emit() { changeCbs.forEach(function (fn) { try { fn(idx, slides.length); } catch (e) {} }); }

  function collectSlides() {
    slides = Array.prototype.slice.call(host.querySelectorAll('.slide'));
    if (slides.length) {
      var first = slides[0];
      nativeW = parseFloat(first.style.width)  || first.offsetWidth  || 960;
      nativeH = parseFloat(first.style.height) || first.offsetHeight || 540;
      slides.forEach(function (s, i) {
        s.style.position = 'absolute';
        s.style.left = '50%';
        s.style.top = '50%';
        s.style.margin = '0';
        s.style.transformOrigin = 'center center';
        s.style.display = (i === 0) ? 'block' : 'none';
      });
    }
  }

  function fit() {
    if (!slides.length) return;
    var stage = host.parentElement; // #pptxStage
    var vw = stage.clientWidth || global.innerWidth;
    var vh = stage.clientHeight || global.innerHeight;
    var scale = Math.min((vw * 0.97) / nativeW, (vh * 0.97) / nativeH);
    var s = slides[idx];
    if (s) s.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
  }

  function show(i) {
    if (!slides.length) return;
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (slides[idx]) slides[idx].style.display = 'none';
    idx = i;
    var s = slides[idx];
    s.style.display = 'block';
    fit();
    if (hasGsap()) {
      gsap.fromTo(s, { opacity: 0.0 }, { opacity: 1, duration: 0.28, ease: 'power2.out' });
    }
    emit();
  }
  function next() { if (idx < slides.length - 1) show(idx + 1); }
  function prev() { if (idx > 0) show(idx - 1); }

  /* PPTXjs does its conversion inside a FileReader callback, so a parse failure
     surfaces as an *uncaught* window error, not a rejected promise — and the slides
     simply never appear. We watch for that error and reject promptly with the real
     message, instead of hanging until a timeout. Slides winning the race is success. */
  function waitForRender(hostEl) {
    return new Promise(function (resolve, reject) {
      var captured = null;
      function onErr(e) { if (!captured) captured = (e && (e.error || e.message)) || new Error('Render error'); }
      global.addEventListener('error', onErr);
      var prev = -1, stable = 0, tries = 0, max = 600; // ~60s safety net
      var iv = setInterval(function () {
        tries++;
        var n = hostEl.querySelectorAll('.slide').length;
        if (n > 0 && n === prev) {
          stable++;
          if (stable >= 3) { done(); resolve(n); return; }
        } else { stable = 0; }
        prev = n;
        if (n === 0 && captured) {
          done();
          reject(captured instanceof Error ? captured : new Error(String(captured)));
          return;
        }
        if (tries > max) { done(); n > 0 ? resolve(n) : reject(new Error('Rendering took too long')); }
      }, 100);
      function done() { clearInterval(iv); global.removeEventListener('error', onErr); }
    });
  }

  function render(file, hostEl) {
    host = hostEl;
    return loadLibs().then(function () {
      var $ = global.jQuery;
      hostEl.innerHTML = '';
      idx = 0; slides = [];
      var objUrl = URL.createObjectURL(file);
      $(hostEl).pptxToHtml({
        pptxFileUrl: objUrl,
        slideMode: false,
        keyBoardShortCut: false,
        mediaProcess: false,   // skip audio/video player chrome — not needed in class
        jsZipV2: false
      });
      return waitForRender(hostEl);
    }).then(function (n) {
      collectSlides();
      // remove PPTXjs's own stacking height so our absolute layout is clean
      var wrap = hostEl.querySelector('#all_slides_warpper');
      if (wrap) { wrap.style.height = 'auto'; wrap.style.transform = 'none'; }
      idx = 0; if (slides[0]) { slides[0].style.display = 'block'; }
      fit(); emit();
      return slides.length || n;
    });
  }

  global.addEventListener('resize', function () { if (slides.length) fit(); });

  global.PptxView = {
    loadLibs: loadLibs,
    render: render,
    show: show, next: next, prev: prev, fit: fit,
    count: function () { return slides.length; },
    current: function () { return idx; },
    onChange: function (fn) { changeCbs.push(fn); },
    reset: function () { slides = []; idx = 0; if (host) host.innerHTML = ''; }
  };
})(window);
