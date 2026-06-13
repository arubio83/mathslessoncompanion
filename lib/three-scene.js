/* ============================================================
   lib/three-scene.js
   Subtle floating particle field for the expanded sidebar panel.
   Classic script → exposes window.CompanionScene.
   Degrades silently if THREE is missing or reduced-motion is set.
   ============================================================ */
(function (global) {
  'use strict';

  var prefersReduced = global.matchMedia &&
    global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var renderer, scene, camera, points, geom, mat, tex;
  var canvas = null, raf = 0, running = false, mounted = false;
  var speeds = null;

  /* soft round particle sprite (radial gradient on a tiny canvas) */
  function makeSprite() {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(232,212,150,0.9)');
    grd.addColorStop(1, 'rgba(201,168,76,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    var t = new THREE.Texture(c);
    t.needsUpdate = true;
    return t;
  }

  function mount(cv) {
    canvas = cv;
    if (mounted) return true;
    if (typeof THREE === 'undefined' || prefersReduced || !cv) return false;

    var w = cv.clientWidth || 360;
    var h = cv.clientHeight || 520;

    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    } catch (e) {
      return false; // no WebGL context — panel keeps its glass background
    }
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 100);
    camera.position.z = 16;

    var N = 150;
    var pos = new Float32Array(N * 3);
    speeds = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * 24;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 12;
      speeds[i] = 0.004 + Math.random() * 0.012;
    }
    geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    tex = makeSprite();
    mat = new THREE.PointsMaterial({
      size: 0.62,
      map: tex,
      transparent: true,
      opacity: 0.6,
      color: 0xc9a84c,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    points = new THREE.Points(geom, mat);
    scene.add(points);

    mounted = true;
    global.addEventListener('resize', onResize);
    return true;
  }

  function onResize() {
    if (!mounted || !canvas) return;
    var w = canvas.clientWidth || 360;
    var h = canvas.clientHeight || 520;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frame() {
    if (!running) return;
    var p = geom.attributes.position.array;
    for (var i = 0; i < speeds.length; i++) {
      p[i * 3 + 1] += speeds[i];           // drift upward
      if (p[i * 3 + 1] > 17) p[i * 3 + 1] = -17;
    }
    geom.attributes.position.needsUpdate = true;
    points.rotation.y += 0.0006;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (!mounted || running) return;
    running = true;
    onResize();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf), raf = 0;
  }

  global.CompanionScene = { mount: mount, start: start, stop: stop };
})(window);
