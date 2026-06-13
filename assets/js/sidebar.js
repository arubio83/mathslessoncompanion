/* ============================================================
   assets/js/sidebar.js
   Floating glass sidebar: GSAP spring expand/collapse, tab
   switching, lazy Three.js particle background, and the
   re-tester wiring (Tool 2 lives inside the panel).
   Exposes window.Sidebar.init() -> { open, collapse, toggleTool, isOpen }.
   ============================================================ */
(function (global) {
  'use strict';

  var hasGsap = function () { return typeof gsap !== 'undefined'; };

  function init() {
    var sidebar = document.getElementById('sidebar');
    var panel   = document.getElementById('panel');
    var expandToggle = document.getElementById('expandToggle');
    var collapseBtn  = document.getElementById('collapseBtn');
    var toolBtns = document.querySelectorAll('.tool-btn');
    var tabs     = document.querySelectorAll('.ptab');
    var panes    = document.querySelectorAll('.tool-pane');
    var fxCanvas = document.getElementById('sidebarFx');
    if (!sidebar || !panel) return {};

    var open = false;
    var current = 'timer';
    var sceneReady = false;

    /* ---- panel slide (transform/opacity only → no layout jank) ---- */
    if (hasGsap()) gsap.set(panel, { x: 36, opacity: 0, autoAlpha: 0 });

    function showPanel() {
      panel.style.visibility = 'visible';
      if (hasGsap()) {
        gsap.killTweensOf(panel);
        gsap.to(panel, {
          x: 0, opacity: 1, autoAlpha: 1,
          duration: 0.7, ease: 'elastic.out(1, 0.62)'
        });
      } else {
        panel.style.opacity = 1; panel.style.transform = 'none';
      }
    }
    function hidePanel() {
      if (hasGsap()) {
        gsap.killTweensOf(panel);
        gsap.to(panel, {
          x: 36, opacity: 0, autoAlpha: 0,
          duration: 0.32, ease: 'power2.in',
          onComplete: function () { panel.style.visibility = 'hidden'; }
        });
      } else {
        panel.style.opacity = 0; panel.style.visibility = 'hidden';
      }
    }

    function mountScene() {
      if (sceneReady || !global.CompanionScene || !fxCanvas) return;
      sceneReady = global.CompanionScene.mount(fxCanvas);
    }

    /* ---- tabs --------------------------------------------------- */
    function selectTab(name) {
      current = name;
      tabs.forEach(function (t) { t.classList.toggle('is-active', t.dataset.tab === name); });
      panes.forEach(function (p) { p.hidden = p.dataset.pane !== name; });
      toolBtns.forEach(function (b) { b.classList.toggle('is-active', b.dataset.tool === name); });
      if (hasGsap()) {
        var pane = document.querySelector('.tool-pane[data-pane="' + name + '"]');
        if (pane) gsap.fromTo(pane, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
      }
    }

    /* ---- open / collapse --------------------------------------- */
    function doOpen(tool) {
      if (tool) selectTab(tool);
      if (open) return;
      open = true;
      sidebar.classList.remove('is-collapsed');
      expandToggle.setAttribute('aria-expanded', 'true');
      mountScene();
      if (sceneReady && global.CompanionScene) global.CompanionScene.start();
      showPanel();
    }

    function collapse() {
      if (!open) return;
      open = false;
      sidebar.classList.add('is-collapsed');
      expandToggle.setAttribute('aria-expanded', 'false');
      toolBtns.forEach(function (b) { b.classList.remove('is-active'); });
      hidePanel();
      if (sceneReady && global.CompanionScene) global.CompanionScene.stop();
    }

    /* a tool key (T/Q/A) toggles its pane: open→that tool, or
       collapse if it's already the visible one */
    function toggleTool(tool) {
      if (open && current === tool) collapse();
      else doOpen(tool);
    }

    /* ---- wiring ------------------------------------------------- */
    expandToggle.addEventListener('click', function () { open ? collapse() : doOpen(current); });
    collapseBtn.addEventListener('click', collapse);
    toolBtns.forEach(function (b) {
      b.addEventListener('click', function () { toggleTool(b.dataset.tool); });
    });
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { selectTab(t.dataset.tab); });
    });

    /* ---- Tool 2: re-tester wiring ------------------------------ */
    var rtInput = document.getElementById('rtInput');
    var rtRegen = document.getElementById('rtRegen');
    var rtCard  = document.getElementById('rtCard');
    var rtOut   = document.getElementById('rtOutput');
    if (rtRegen && global.Retester) {
      rtRegen.addEventListener('click', function () {
        var src = (rtInput.value || '').trim();
        if (!src) { rtInput.focus(); return; }
        var res = global.Retester.regenerate(src);
        rtOut.innerHTML = res.html;
        rtCard.hidden = false;
        if (hasGsap()) {
          gsap.fromTo(rtCard, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
          gsap.fromTo(rtCard.querySelectorAll('.rt-num'),
            { color: '#ffffff', scale: 1.25 },
            { color: 'var(--gold)', scale: 1, duration: 0.5, ease: 'power2.out', stagger: 0.04 });
        }
      });
    }

    selectTab('timer');

    return {
      open: doOpen,
      collapse: collapse,
      toggleTool: toggleTool,
      focusRetest: function () { if (rtInput) setTimeout(function () { rtInput.focus(); }, 350); },
      isOpen: function () { return open; },
      current: function () { return current; }
    };
  }

  global.Sidebar = { init: init };
})(window);
