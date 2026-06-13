/* ============================================================
   assets/js/assessment.js
   Tool 3 — Formative Assessment (MCQ / True-False).
   Builder lives in the sidebar; "Launch" presents a full-screen
   takeover over the slides with a GSAP entrance and answer reveal.
   Exposes window.AssessTool.init() -> { launch, close, isOpen }.
   ============================================================ */
(function (global) {
  'use strict';

  var hasGsap = function () { return typeof gsap !== 'undefined'; };
  var LETTERS = ['A', 'B', 'C', 'D'];

  function init() {
    var seg       = document.querySelectorAll('.seg-btn');
    var qInput    = document.getElementById('asQ');
    var optWrap   = document.getElementById('asOptions');
    var launchBtn = document.getElementById('asLaunch');

    var overlay   = document.getElementById('assessOverlay');
    var oQ        = document.getElementById('assessQ');
    var oOpts     = document.getElementById('assessOptions');
    var revealBtn = document.getElementById('revealBtn');
    var closeBtn  = document.getElementById('assessClose');
    if (!optWrap || !overlay) return {};

    var type = 'mcq';          // 'mcq' | 'tf'
    var correctIdx = 0;
    var open = false;

    /* ---- builder ------------------------------------------------ */
    function buildOptions() {
      optWrap.innerHTML = '';
      var labels = type === 'mcq' ? LETTERS : ['True', 'False'];
      labels.forEach(function (lab, i) {
        var row = document.createElement('div');
        row.className = 'as-opt';

        var mark = document.createElement('button');
        mark.type = 'button';
        mark.className = 'as-correct' + (i === correctIdx ? ' is-correct' : '');
        mark.title = 'Mark as correct answer';
        mark.addEventListener('click', function () {
          correctIdx = i;
          optWrap.querySelectorAll('.as-correct').forEach(function (el, j) {
            el.classList.toggle('is-correct', j === i);
          });
        });
        row.appendChild(mark);

        if (type === 'mcq') {
          var lbl = document.createElement('span');
          lbl.className = 'as-opt-label'; lbl.textContent = lab;
          row.appendChild(lbl);
          var inp = document.createElement('input');
          inp.className = 'field-input'; inp.type = 'text';
          inp.placeholder = 'Option ' + lab;
          inp.dataset.opt = i;
          row.appendChild(inp);
        } else {
          var fixed = document.createElement('span');
          fixed.className = 'as-opt-label';
          fixed.style.flex = '1'; fixed.style.textAlign = 'left';
          fixed.style.fontFamily = 'var(--serif)';
          fixed.style.fontSize = '1.05rem';
          fixed.textContent = lab;
          fixed.dataset.fixed = lab;
          row.appendChild(fixed);
        }
        optWrap.appendChild(row);
      });
    }

    seg.forEach(function (btn) {
      btn.addEventListener('click', function () {
        seg.forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        type = btn.dataset.type;
        correctIdx = 0;
        buildOptions();
      });
    });

    function collect() {
      var q = (qInput.value || '').trim() || 'Question';
      var opts;
      if (type === 'mcq') {
        opts = [];
        optWrap.querySelectorAll('input[data-opt]').forEach(function (inp, i) {
          opts.push((inp.value || '').trim() || ('Option ' + LETTERS[i]));
        });
      } else {
        opts = ['True', 'False'];
      }
      return { q: q, opts: opts, correct: Math.min(correctIdx, opts.length - 1), type: type };
    }

    /* ---- full-screen takeover ----------------------------------- */
    function renderOverlay(data) {
      oQ.textContent = data.q;
      oOpts.innerHTML = '';
      oOpts.className = 'assess-options ' + (data.type === 'mcq' ? 'is-mcq' : 'is-tf');

      data.opts.forEach(function (txt, i) {
        var card = document.createElement('div');
        card.className = 'opt-card';
        card.dataset.idx = i;

        var letter = document.createElement('span');
        letter.className = 'opt-letter';
        letter.textContent = data.type === 'mcq' ? LETTERS[i] : (i === 0 ? '✓' : '✗');
        card.appendChild(letter);

        var label = document.createElement('span');
        label.textContent = txt;
        card.appendChild(label);

        oOpts.appendChild(card);
      });
      overlay.dataset.correct = data.correct;
      overlay.dataset.revealed = '';
    }

    function launch() {
      var data = collect();
      renderOverlay(data);
      overlay.hidden = false;
      open = true;
      revealBtn.disabled = false;
      revealBtn.textContent = 'Reveal answer';

      if (hasGsap()) {
        gsap.killTweensOf([overlay, oQ, '.opt-card']);
        gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' });
        gsap.fromTo(oQ, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
        gsap.fromTo(overlay.querySelectorAll('.opt-card'),
          { y: 34, opacity: 0, scale: 0.96 },
          { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.5)', stagger: 0.07, delay: 0.08 });
      }
    }

    function reveal() {
      if (overlay.dataset.revealed === '1') return;
      overlay.dataset.revealed = '1';
      var correct = parseInt(overlay.dataset.correct, 10);
      var cards = overlay.querySelectorAll('.opt-card');
      cards.forEach(function (c, i) {
        if (i === correct) c.classList.add('is-correct');
        else c.classList.add('is-dim');
      });
      revealBtn.disabled = true;
      if (hasGsap() && cards[correct]) {
        gsap.fromTo(cards[correct], { scale: 1 },
          { scale: 1.05, duration: 0.3, yoyo: true, repeat: 1, ease: 'power2.inOut', transformOrigin: '50% 50%' });
      }
    }

    function close() {
      if (!open) return;
      open = false;
      if (hasGsap()) {
        gsap.to(overlay, { opacity: 0, duration: 0.25, ease: 'power1.in',
          onComplete: function () { overlay.hidden = true; } });
      } else {
        overlay.hidden = true;
      }
    }

    revealBtn.addEventListener('click', reveal);
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    launchBtn.addEventListener('click', launch);

    buildOptions();   // initial MCQ builder

    return { launch: launch, close: close, isOpen: function () { return open; } };
  }

  global.AssessTool = { init: init };
})(window);
