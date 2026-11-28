/* Standalone 3D meeting room planner */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  document.addEventListener('DOMContentLoaded', function () { initPlanner(); });
  /* =====================================================
     3D ROOM PLANNER
     ===================================================== */
  var FINISH = { oak: 0xc9a26b, teak: 0x9c6a3c, walnut: 0x5b3d2b };
  var PANELS = [{ d: 55, w: 1.22 }, { d: 65, w: 1.44 }, { d: 75, w: 1.66 }, { d: 86, w: 1.90 }, { d: 98, w: 2.17 }];
  var CAB_W = 0.6, CAB_H = 0.3375;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Pure layout + recommendation (no 3D needed) */
  function computeLayout(st) {
    var L = st.len, W = st.wid, n = st.seats;
    var topN = Math.ceil((n - 1) / 2), botN = Math.floor((n - 1) / 2);
    var wantTl = Math.max(1.8, topN * 0.7 + 0.5);
    var availTl = Math.max(1.4, L - 1.7 - 0.95);
    var tl = Math.min(wantTl, availTl);
    var baseTw = n > 14 ? 1.5 : n > 8 ? 1.3 : 1.1;
    var tw = Math.max(0.8, Math.min(baseTw, W - 2.0));
    var hx = tl / 2, hz = tw / 2, tx = -L / 2 + 1.7 + hx;
    var edge = function (x) { return st.shape === 'oval' ? hz * Math.sqrt(Math.max(0, 1 - Math.pow((x - tx) / hx, 2))) : hz; };
    var seats = [{ x: tx + hx + 0.55, z: 0, face: -Math.PI / 2, head: true }];
    var u = tl - 0.3;
    function side(k, sign) {
      for (var i = 0; i < k; i++) {
        var x = tx - u / 2 + (i + 0.5) * u / k;
        seats.push({ x: x, z: sign * (edge(x) + 0.42), face: sign < 0 ? 0 : Math.PI });
      }
    }
    side(topN, -1); side(botN, 1);
    var spacing = u / Math.max(topN, 1);

    var cat, kit, mic;
    if (n <= 6) { cat = 'Huddle room'; kit = 'MAXHUB XBar U50 (USB BYOD, 100MP dual-lens)'; mic = 8; }
    else if (n <= 12) { cat = 'Medium conference room'; kit = 'MAXHUB XBar V70 Kit (Android MDEP Teams Rooms, 200MP Quad Sight)'; mic = 10; }
    else if (n <= 18) { cat = 'Executive boardroom'; kit = 'MAXHUB XBar W70 Kit (Windows 11 Teams Rooms + 11.6" console)'; mic = 10; }
    else { cat = 'Town hall / large boardroom'; kit = 'W70 Kit + ceiling beamforming mic array + room audio'; mic = 10; }

    var far = 0;
    seats.forEach(function (s) { far = Math.max(far, s.x + L / 2); });
    var wNeed = (far / 6) * 16 / 9;
    var type = st.display === 'auto' ? (n > 12 ? 'led' : 'panel') : st.display;
    var dsp = { type: type }, label;
    if (type === 'panel') {
      var p = PANELS[PANELS.length - 1];
      for (var i = 0; i < PANELS.length; i++) if (PANELS[i].w >= wNeed * 0.92) { p = PANELS[i]; break; }
      var pw = Math.min(p.w, W - 0.8);
      dsp.w = pw; dsp.h = pw * 9 / 16; dsp.bottom = 1.0;
      label = 'MAXHUB V7 interactive panel, about ' + p.d + '″';
    } else {
      var maxCols = Math.max(3, Math.min(6, Math.floor((W - 0.8) / CAB_W)));
      var cols = clamp(Math.round(wNeed / CAB_W), 3, maxCols);
      dsp.cols = cols; dsp.rows = cols; dsp.w = cols * CAB_W; dsp.h = cols * CAB_H;
      dsp.bottom = dsp.h > 1.5 ? 0.85 : 1.0;
      var diag = Math.round(Math.sqrt(dsp.w * dsp.w + dsp.h * dsp.h) / 0.0254);
      label = 'FA27 LED wall, ' + cols + ' × ' + cols + ' cabinets (' + dsp.w.toFixed(1) + ' × ' + dsp.h.toFixed(2) + ' m, about ' + diag + '″)';
    }
    var covR = Math.min(mic, L - 0.4);
    var area = L * W, per = area / n;
    return { L: L, W: W, n: n, tl: tl, tw: tw, tx: tx, seats: seats, tight: spacing < 0.58, cat: cat, kit: kit, mic: mic,
      display: dsp, displayLabel: label, covR: covR, area: area, per: per, far: far };
  }

  function updateResults(st, lay) {
    var set = function (id, t) { var e = document.getElementById(id); if (e) e.textContent = t; };
    set('rType', lay.cat);
    set('rDisplay', lay.displayLabel);
    set('rKit', lay.kit);
    set('rTable', 'About ' + lay.tl.toFixed(1) + ' × ' + lay.tw.toFixed(1) + ' m table · ' + lay.per.toFixed(1) + ' m² per person');
    var reach = lay.mic >= lay.far ? 'Mic pickup of ' + lay.mic + ' m covers the farthest seat (' + lay.far.toFixed(1) + ' m).'
      : 'Farthest seat is ' + lay.far.toFixed(1) + ' m away, beyond the ' + lay.mic + ' m mic range. Add a ceiling mic.';
    set('rCov', reach);
    var notes = [];
    if (lay.tight) notes.push('Seating is tight. Consider a longer room or fewer seats.');
    if (lay.per < 1.8) notes.push('Under 1.8 m² per person feels crowded.');
    else if (lay.per > 6) notes.push('Generous space. A larger display will suit well.');
    set('rNote', notes.join(' ') || 'Comfortable layout for this headcount.');
    var wa = document.getElementById('rWaBtn');
    if (wa) {
      var msg = 'Hello Plus Tech Business (Goregaon, Mumbai),\n\nI planned my room in your 3D planner:\n- Room: ' + st.len + ' m x ' + st.wid + ' m\n- Seats: ' + st.seats + '\n- Table: ' + st.shape + '\n- Suggested type: ' + lay.cat + '\n- Display: ' + lay.displayLabel + '\n- Kit: ' + lay.kit + '\n\nPlease share pricing and a demo slot.';
      wa.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
    }
    $$('[data-room-size]').forEach(function (e) { e.textContent = st.len.toFixed(1) + ' × ' + st.wid.toFixed(1) + ' m'; });
    $$('[data-room-people]').forEach(function (e) { e.textContent = st.seats + ' people'; });
  }

  function initPlanner() {
    var stage = $('#stage');
    if (!stage) return;
    var st = { len: 6, wid: 4, seats: 7, shape: 'rect', display: 'auto', finish: 'teak', people: true, lights: true, coverage: true, view: 'orbit', seat: 0 };
    var scene3d = null, lay = null, lastSeats = -1;

    var ui = { len: $('#len'), wid: $('#wid'), seats: $('#seats'), seatSel: $('#seatSel') };

    function fillSeatSelect() {
      var sel = ui.seatSel; sel.innerHTML = '';
      lay.seats.forEach(function (s, i) {
        var o = document.createElement('option'); o.value = i;
        o.textContent = i === 0 ? 'Seat 1 · Head of table (host)' : 'Seat ' + (i + 1);
        sel.appendChild(o);
      });
      if (st.seat >= lay.seats.length) st.seat = 0;
      sel.value = st.seat;
    }
    function seatText() {
      var s = lay.seats[st.seat]; if (!s) return;
      var dx = s.x + lay.L / 2, ang = Math.round(Math.atan2(Math.abs(s.z), dx) * 180 / Math.PI);
      var q = ang <= 25 ? 'comfortable view' : ang <= 40 ? 'slightly angled view' : 'wide viewing angle';
      var info = $('[data-seat-info]');
      if (info) info.textContent = (st.seat === 0 ? 'Host seat' : 'Seat ' + (st.seat + 1)) + ' · ' + dx.toFixed(1) + ' m from display · ' + ang + '° off-axis · ' + q;
    }

    var raf = 0;
    function refresh(opts) {
      opts = opts || {};
      st.len = parseFloat(ui.len.value); st.wid = parseFloat(ui.wid.value); st.seats = parseInt(ui.seats.value, 10);
      $('#lenOut').textContent = st.len.toFixed(1) + ' m'; $('#widOut').textContent = st.wid.toFixed(1) + ' m'; $('#seatsOut').textContent = st.seats;
      lay = computeLayout(st);
      updateResults(st, lay);
      fillSeatSelect();
      var anim = opts.replay !== false && st.seats !== lastSeats; lastSeats = st.seats;
      if (scene3d) { scene3d.build(st, lay, anim); scene3d.setSeat(st.seat); }
      if (st.view === 'seat') seatText();
    }
    function schedule() { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { refresh(); }); }

    ['len', 'wid', 'seats'].forEach(function (k) { ui[k].addEventListener('input', schedule); });
    $$('[data-preset]').forEach(function (b) { b.addEventListener('click', function () { ui.seats.value = b.dataset.preset; schedule(); }); });

    function seg(attr, key) {
      var btns = $$('[data-' + attr + ']');
      btns.forEach(function (b) {
        b.addEventListener('click', function () {
          btns.forEach(function (x) { x.classList.toggle('active', x === b); });
          st[key] = b.getAttribute('data-' + attr);
          refresh({ replay: false });
        });
      });
    }
    seg('shape', 'shape'); seg('display', 'display'); seg('finish', 'finish');

    $('#tgPeople').addEventListener('change', function (e) { st.people = e.target.checked; if (scene3d) scene3d.setFlags(st); });
    $('#tgLights').addEventListener('change', function (e) { st.lights = e.target.checked; if (scene3d) scene3d.setFlags(st); });
    $('#tgCov').addEventListener('change', function (e) { st.coverage = e.target.checked; if (scene3d) scene3d.setFlags(st); });
    $('#replay').addEventListener('click', function () { if (scene3d) scene3d.replay(); });

    var viewBtns = $$('[data-view]');
    function setView(v) {
      st.view = v;
      viewBtns.forEach(function (b) { b.classList.toggle('active', b.dataset.view === v); });
      if (scene3d) scene3d.setView(v);
      if (v === 'seat') seatText();
      else { var info = $('[data-seat-info]'); if (info) info.textContent = v === 'top' ? 'Top view · plan layout' : 'Drag to rotate · Ctrl + scroll to zoom'; }
    }
    viewBtns.forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.view); }); });
    ui.seatSel.addEventListener('change', function () {
      st.seat = parseInt(ui.seatSel.value, 10);
      if (scene3d) scene3d.setSeat(st.seat);
      setView('seat');
    });
    $$('[data-zoom]').forEach(function (b) { b.addEventListener('click', function () { if (scene3d) scene3d.zoom(b.dataset.zoom === 'in' ? 0.82 : 1.22); }); });
    var rs = $('[data-reset]'); if (rs) rs.addEventListener('click', function () { setView('orbit'); if (scene3d) scene3d.resetView(); });

    if (window.THREE) {
      try {
        scene3d = make3D(stage, function () { // user dragged
          if (st.view !== 'orbit') { st.view = 'orbit'; viewBtns.forEach(function (b) { b.classList.toggle('active', b.dataset.view === 'orbit'); }); var info = $('[data-seat-info]'); if (info) info.textContent = 'Drag to rotate · Ctrl + scroll to zoom'; }
        });
      } catch (err) {
        scene3d = null; stage.innerHTML = '<p class="stage-msg">3D preview is not supported on this device. The plan and recommendations below still work.</p>';
      }
    } else {
      stage.innerHTML = '<p class="stage-msg">The 3D library could not load. Check your connection and refresh. The recommendations below still work.</p>';
    }
    refresh();
  }

  /* ---------------- 3D scene ---------------- */
  function make3D(host, onUserDrag) {
    var T = THREE;
    var renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    var scene = new T.Scene(); scene.background = new T.Color(0x0e1a17);
    var camera = new T.PerspectiveCamera(38, 1, 0.1, 100);

    var hemi = new T.HemisphereLight(0xffffff, 0x8a8577, 0.8); scene.add(hemi);
    var sun = new T.DirectionalLight(0xfff3df, 0.75); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
    scene.add(sun); scene.add(sun.target);
    var glow = new T.PointLight(0x7ff0d4, 0.5, 9, 2); scene.add(glow);

    var room = new T.Group(); scene.add(room);
    var S = { walls: [], people: [], ceiling: null, coverage: null, ring: null, tex: null, ctx: null, speaker: 0, lastSp: 0, drawFn: null, lightsOn: true, peopleGrp: null, ceilMats: [] };
    var seatsRef = [], L = 6, W = 4, dispRef = null;

    var M = function (c, o) { return new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0 }, o || {})); };
    var mk = function (g, m, x, y, z, noShadow) {
      var o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0);
      o.castShadow = !noShadow; o.receiveShadow = true; return o;
    };
    var box = function (w, h, d) { return new T.BoxGeometry(w, h, d); };

    function clear(g) {
      for (var i = g.children.length - 1; i >= 0; i--) {
        var c = g.children[i]; g.remove(c);
        c.traverse(function (o) {
          if (o.geometry) o.geometry.dispose();
          if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); }
        });
      }
    }

    function makeLabel(text, bg) {
      var c = document.createElement('canvas'); c.width = 256; c.height = 72;
      var x = c.getContext('2d');
      x.fillStyle = bg; x.fillRect(0, 0, 256, 72);
      x.fillStyle = '#fff'; x.font = '600 30px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, 128, 38);
      var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false }));
      s.scale.set(0.62, 0.175, 1); return s;
    }

    /* ----- call UI texture ----- */
    var NAMES = ['Anita', 'Rahul', 'Meera', 'Vikram', 'Sana', 'Room'];
    var TONES = ['#e07a5f', '#3d85c6', '#81b29a', '#f2cc8f', '#9b6fd1', '#2E6F63'];
    function drawCall(ctx, led, cols) {
      var w = 1024, h = 576;
      ctx.fillStyle = '#0b1513'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#12211e'; ctx.fillRect(0, 0, w, 56);
      ctx.fillStyle = '#e8f2ee'; ctx.font = '600 24px Inter, Arial, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillText('Weekly review · Teams Rooms', 24, 29);
      ctx.fillStyle = '#38e1b6'; ctx.textAlign = 'right'; ctx.fillText('● 12:48', w - 24, 29);
      var gap = 14, tw = (w - 28 * 2 - gap * 2) / 3, th = (h - 56 - 70 - 28 - gap) / 2;
      for (var i = 0; i < 6; i++) {
        var cx = 28 + (i % 3) * (tw + gap), cy = 70 + Math.floor(i / 3) * (th + gap);
        var g = ctx.createLinearGradient(cx, cy, cx + tw, cy + th); g.addColorStop(0, '#1e332e'); g.addColorStop(1, '#14231f');
        ctx.fillStyle = g; ctx.fillRect(cx, cy, tw, th);
        ctx.fillStyle = TONES[i]; ctx.beginPath(); ctx.arc(cx + tw / 2, cy + th / 2 - 8, Math.min(th, tw) * 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '700 42px Inter, Arial, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(NAMES[i].charAt(0), cx + tw / 2, cy + th / 2 - 6);
        ctx.font = '500 20px Inter, Arial, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#d6e6e0';
        ctx.fillText(NAMES[i], cx + 14, cy + th - 18);
        if (i === S.speaker) { ctx.strokeStyle = '#38e1b6'; ctx.lineWidth = 5; ctx.strokeRect(cx + 2, cy + 2, tw - 4, th - 4); }
      }
      ctx.fillStyle = '#12211e'; ctx.fillRect(0, h - 56, w, 56);
      ['#2b4540', '#2b4540', '#2b4540', '#c0392b'].forEach(function (c, i) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(w / 2 - 90 + i * 60, h - 28, 17, 0, Math.PI * 2); ctx.fill();
      });
      if (led) {
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
        for (var k = 1; k < cols; k++) {
          var p = k * w / cols; ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
          var q = k * h / cols; ctx.beginPath(); ctx.moveTo(0, q); ctx.lineTo(w, q); ctx.stroke();
        }
      }
    }

    /* ----- people & chairs ----- */
    var SHIRTS = [0x3d85c6, 0xe07a5f, 0x81b29a, 0x9b6fd1, 0xf2cc8f, 0x5a6b8c, 0xc65d7b, 0x4f9d8f];
    var SKINS = [0xf1c9a5, 0xd9a47c, 0xb97a56, 0x8d5a3b, 0xe8b894];
    function chair() {
      var g = new T.Group(), dark = M(0x2a2f31, { roughness: 0.6 });
      g.add(mk(box(0.48, 0.07, 0.48), dark, 0, 0.46, 0));
      g.add(mk(box(0.46, 0.5, 0.06), dark, 0, 0.76, -0.23));
      g.add(mk(new T.CylinderGeometry(0.03, 0.03, 0.4, 8), M(0x777b7d, { metalness: 0.6, roughness: 0.4 }), 0, 0.25, 0));
      g.add(mk(new T.CylinderGeometry(0.26, 0.26, 0.03, 20), dark, 0, 0.03, 0));
      return g;
    }
    function person(i, head) {
      var g = new T.Group();
      var shirt = M(head ? 0x1c2b4a : SHIRTS[i % SHIRTS.length]), skin = M(SKINS[i % SKINS.length], { roughness: 0.6 }), pants = M(0x2b2f36);
      g.add(mk(new T.CylinderGeometry(0.17, 0.2, 0.52, 14), shirt, 0, 0.78, -0.04));
      g.add(mk(new T.SphereGeometry(0.115, 18, 14), skin, 0, 1.2, -0.02));
      g.add(mk(new T.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M([0x1a1410, 0x3b2a1e, 0x6b4b2e, 0x111111][i % 4]), 0, 1.22, -0.035));
      g.add(mk(box(0.3, 0.12, 0.44), pants, 0, 0.55, 0.16));
      [-0.09, 0.09].forEach(function (x) { g.add(mk(new T.CylinderGeometry(0.055, 0.055, 0.5, 8), pants, x, 0.27, 0.36)); });
      [-0.2, 0.2].forEach(function (x) { var a = mk(box(0.07, 0.07, 0.4), shirt, x, 0.86, 0.14); g.add(a); });
      if (head) { var tie = mk(box(0.04, 0.2, 0.02), M(0x38e1b6), 0, 0.88, 0.17); g.add(tie); }
      return g;
    }

    /* ----- table ----- */
    function tableGeo(tl, tw, shape) {
      var s = new T.Shape(), hx = tl / 2, hz = tw / 2;
      if (shape === 'oval') { s.absellipse(0, 0, hx, hz, 0, Math.PI * 2, false, 0); }
      else {
        var r = shape === 'boat' ? Math.min(hz * 0.92, hx * 0.5) : 0.07;
        s.moveTo(-hx + r, -hz); s.lineTo(hx - r, -hz); s.quadraticCurveTo(hx, -hz, hx, -hz + r);
        s.lineTo(hx, hz - r); s.quadraticCurveTo(hx, hz, hx - r, hz); s.lineTo(-hx + r, hz);
        s.quadraticCurveTo(-hx, hz, -hx, hz - r); s.lineTo(-hx, -hz + r); s.quadraticCurveTo(-hx, -hz, -hx + r, -hz);
      }
      var g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 40 });
      g.rotateX(-Math.PI / 2); return g;
    }

    /* ----- build ----- */
    function build(st, lay, animate) {
      L = lay.L; W = lay.W; seatsRef = lay.seats; dispRef = lay.display;
      clear(room); S.walls = []; S.people = []; S.ceilMats = [];
      var H = 3;

      /* diorama base + floor */
      room.add(mk(box(L + 0.9, 0.3, W + 0.9), M(0x16241f), 0, -0.15, 0));
      var floor = mk(new T.PlaneGeometry(L, W), M(0xb5ae9f, { roughness: 0.95 }), 0, 0.001, 0, true);
      floor.rotation.x = -Math.PI / 2; room.add(floor);
      var rug = mk(new T.PlaneGeometry(lay.tl + 1.5, lay.tw + 1.5), M(0x56645f, { roughness: 1 }), lay.tx + 0.15, 0.004, 0, true);
      rug.rotation.x = -Math.PI / 2; room.add(rug);

      /* walls (front-facing ones fade out) */
      var wallM = function (c) { return M(c, { roughness: 0.9, side: T.DoubleSide, transparent: true }); };
      var t = 0.08;
      var wl = mk(box(t, H, W), wallM(0xe9e3d4), -L / 2 - t / 2, H / 2, 0); wl.userData = { nx: -1, nz: 0 };
      var wr = mk(box(t, H, W), wallM(0xf1ede3), L / 2 + t / 2, H / 2, 0); wr.userData = { nx: 1, nz: 0 };
      var wb = mk(box(L + t * 2, H, t), wallM(0xf1ede3), 0, H / 2, -W / 2 - t / 2); wb.userData = { nx: 0, nz: -1 };
      var wf = mk(box(L + t * 2, H, t), wallM(0xf1ede3), 0, H / 2, W / 2 + t / 2); wf.userData = { nx: 0, nz: 1 };
      [wl, wr, wb, wf].forEach(function (w) { w.castShadow = false; room.add(w); S.walls.push(w); });
      /* accent strip on display wall */
      var strip = mk(box(0.02, H, Math.min(W, 3.2)), M(0x2E6F63, { roughness: 0.6 }), -L / 2 + 0.012, H / 2, 0, true); room.add(strip);
      /* skirting */
      room.add(mk(box(0.03, 0.1, W), M(0xcfc8b6), -L / 2 + 0.016, 0.05, 0, true));

      /* window on back wall */
      var win = mk(new T.PlaneGeometry(Math.min(L * 0.5, 3.2), 1.3), new T.MeshBasicMaterial({ color: 0xbfe6ff }), L * 0.12, 1.7, -W / 2 + 0.005, true);
      room.add(win);

      /* table */
      var tmat = M(FINISH[st.finish] || FINISH.teak, { roughness: 0.42, metalness: 0.05 });
      var top = mk(tableGeo(lay.tl, lay.tw, st.shape), tmat, lay.tx, 0.72, 0); room.add(top);
      var legM = M(0x23272a, { roughness: 0.5, metalness: 0.4 });
      [-1, 1].forEach(function (s) { room.add(mk(box(0.1, 0.72, Math.max(0.3, lay.tw * 0.55)), legM, lay.tx + s * lay.tl * 0.34, 0.36, 0)); });

      /* chairs, people, notepads */
      var pg = new T.Group(); S.peopleGrp = pg; room.add(pg);
      lay.seats.forEach(function (s, i) {
        var c = chair(); c.position.set(s.x, 0, s.z); c.rotation.y = s.face;
        c.position.x += Math.sin(s.face) * 0.1; c.position.z += Math.cos(s.face) * 0.1; room.add(c);
        var p = person(i, !!s.head); p.position.set(s.x + Math.sin(s.face) * 0.1, 0, s.z + Math.cos(s.face) * 0.1); p.rotation.y = s.face;
        p.userData.t0 = animate ? performance.now() / 1000 + i * 0.11 : -10;
        p.scale.setScalar(animate ? 0.001 : 1);
        pg.add(p); S.people.push(p);
        var pad = mk(box(0.22, 0.012, 0.3), M(0xfafafa, { roughness: 0.9 }), s.x + Math.sin(s.face) * 0.62, 0.79, s.z + Math.cos(s.face) * 0.62, true);
        pad.rotation.y = s.face; room.add(pad);
      });
      pg.visible = st.people;
      var hd = makeLabel('Host', 'rgba(46,111,99,.92)'); hd.position.set(seatsRef[0].x, 1.75, 0); pg.add(hd);

      /* selected seat ring */
      S.ring = new T.Mesh(new T.RingGeometry(0.36, 0.43, 40), new T.MeshBasicMaterial({ color: 0x38e1b6, transparent: true, opacity: 0.95, side: T.DoubleSide }));
      S.ring.rotation.x = -Math.PI / 2; S.ring.position.y = 0.012; room.add(S.ring);

      /* table centre accents */
      var cap = mk(new T.CylinderGeometry(0.07, 0.07, 0.03, 20), M(0x2a2f31), lay.tx, 0.795, 0, true); room.add(cap);
      room.add(mk(new T.CylinderGeometry(0.03, 0.03, 0.01, 12), new T.MeshBasicMaterial({ color: 0x38e1b6 }), lay.tx, 0.812, 0, true));

      /* display */
      var d = lay.display, dx = -L / 2, cy = d.bottom + d.h / 2;
      var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576;
      S.ctx = cv.getContext('2d'); S.speaker = 0;
      S.drawFn = function () { drawCall(S.ctx, d.type === 'led', d.cols || 1); S.tex.needsUpdate = true; };
      S.tex = new T.CanvasTexture(cv); S.tex.encoding = T.sRGBEncoding; S.tex.anisotropy = 4;
      S.drawFn();
      if (d.type === 'panel') {
        room.add(mk(box(0.06, d.h + 0.07, d.w + 0.07), M(0x15191a, { roughness: 0.4, metalness: 0.3 }), dx + 0.04, cy, 0));
      } else {
        room.add(mk(box(0.04, d.h + 0.04, d.w + 0.04), M(0x0d0f10, { roughness: 0.5 }), dx + 0.03, cy, 0));
      }
      var scr = new T.Mesh(new T.PlaneGeometry(d.w, d.h), new T.MeshBasicMaterial({ map: S.tex, toneMapped: false }));
      scr.rotation.y = Math.PI / 2; scr.position.set(dx + (d.type === 'panel' ? 0.075 : 0.055), cy, 0); room.add(scr);
      glow.position.set(dx + 1.2, cy, 0); glow.distance = Math.max(7, L);

      /* video bar */
      var bw = (lay.n <= 6 ? 0.55 : 0.75);
      var by = d.bottom - 0.075;
      room.add(mk(box(0.1, 0.07, bw), M(0x1a1f21, { roughness: 0.35, metalness: 0.4 }), dx + 0.07, by, 0));
      var lensM = new T.MeshBasicMaterial({ color: 0x38e1b6 });
      var lens = mk(new T.CylinderGeometry(0.018, 0.018, 0.012, 12), lensM, dx + 0.126, by, 0, true);
      lens.rotation.z = Math.PI / 2; room.add(lens);
      if (lay.n > 6) { [-0.22, 0.22].forEach(function (z) { var l2 = mk(new T.CylinderGeometry(0.014, 0.014, 0.012, 10), lensM, dx + 0.126, by, z, true); l2.rotation.z = Math.PI / 2; room.add(l2); }); }

      /* coverage */
      var cg = new T.Group(), r = lay.covR, half = Math.PI / 3;
      var sec = new T.Mesh(new T.CircleGeometry(r, 56, -half, half * 2), new T.MeshBasicMaterial({ color: 0x38e1b6, transparent: true, opacity: 0.11, depthWrite: false, side: T.DoubleSide }));
      sec.rotation.x = -Math.PI / 2; cg.add(sec);
      var arc = new T.Mesh(new T.RingGeometry(r - 0.025, r, 56, 1, -half, half * 2), new T.MeshBasicMaterial({ color: 0x38e1b6, transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide }));
      arc.rotation.x = -Math.PI / 2; cg.add(arc);
      cg.position.set(dx + 0.12, 0.014, 0); cg.visible = st.coverage; S.coverage = cg; room.add(cg);

      /* ceiling lights */
      var cl = new T.Group(), nx = Math.max(2, Math.round(L / 2.2)), nz = W > 4.6 ? 3 : 2;
      for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
        var mat = new T.MeshBasicMaterial({ color: 0xfff6dd });
        var lp = mk(box(0.6, 0.03, 0.6), mat, -L / 2 + (i + 0.5) * L / nx + 0.3, H - 0.4, -W / 2 + (j + 0.5) * W / nz, true);
        cl.add(lp); S.ceilMats.push(mat);
      }
      cl.visible = true; S.ceiling = cl; room.add(cl);

      /* plant */
      var plant = new T.Group();
      plant.add(mk(new T.CylinderGeometry(0.17, 0.13, 0.3, 14), M(0x3a3f42), 0, 0.15, 0));
      var leaf = M(0x3f7d4d, { roughness: 0.9 });
      plant.add(mk(new T.SphereGeometry(0.26, 14, 12), leaf, 0, 0.62, 0));
      plant.add(mk(new T.SphereGeometry(0.19, 12, 10), leaf, 0.12, 0.9, 0.04));
      plant.position.set(L / 2 - 0.4, 0, W / 2 - 0.4); room.add(plant);

      /* credenza under display wall? keep clean. Lighting frame: */
      var span = Math.max(L, W) / 2 + 1.5;
      sun.position.set(L * 0.35, 8, -W * 0.5 + 3); sun.target.position.set(0, 0, 0);
      var sc = sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 1; sc.far = 24; sc.updateProjectionMatrix();

      orbit.rBase = Math.max(L, W * 1.3) * 1.02 + 2.8;
      if (!userZoomed) orbit.r = orbit.rBase;
      setFlags(st);
    }

    function setFlags(st) {
      if (S.peopleGrp) S.peopleGrp.visible = st.people;
      if (S.coverage) S.coverage.visible = st.coverage;
      S.lightsOn = st.lights;
      S.ceilMats.forEach(function (m) { m.color.setHex(st.lights ? 0xfff6dd : 0x3a3d3f); });
      hemi.intensity = st.lights ? 0.8 : 0.28; sun.intensity = st.lights ? 0.75 : 0.18; glow.intensity = st.lights ? 0.5 : 1.3;
      room.traverse(function (o) { /* ensure materials update */ });
    }

    function setSeat(i) {
      curSeat = i;
      var s = seatsRef[i]; if (!s || !S.ring) return;
      S.ring.position.set(s.x + Math.sin(s.face) * 0.1, 0.012, s.z + Math.cos(s.face) * 0.1);
    }

    /* ----- camera control ----- */
    var orbit = { theta: 2.05, phi: 1.0, r: 9, rBase: 9 };
    var tgt = new T.Vector3(0, 0.6, 0), desTgt = new T.Vector3(0, 0.6, 0), desPos = new T.Vector3(), desFov = 38;
    var mode = 'orbit', curSeat = 0, userZoomed = false, idle = true, dragging = false, last = null, active = false, seatYaw = 0, seatPitch = 0;

    function orbitPos(out) {
      out.set(orbit.r * Math.sin(orbit.phi) * Math.sin(orbit.theta), orbit.r * Math.cos(orbit.phi), orbit.r * Math.sin(orbit.phi) * Math.cos(orbit.theta));
      return out.add(desTgt);
    }
    function setView(v) {
      mode = v; seatYaw = 0; seatPitch = 0;
      if (v === 'top') { orbit.phi = 0.02; orbit.theta = Math.PI / 2; orbit.r = orbit.rBase * 1.05; userZoomed = false; idle = false; }
      if (v === 'orbit' && orbit.phi < 0.2) { orbit.phi = 1.0; orbit.theta = 2.05; orbit.r = orbit.rBase; }
    }
    function resetView() { orbit.theta = 2.05; orbit.phi = 1.0; orbit.r = orbit.rBase; userZoomed = false; idle = true; mode = 'orbit'; }
    function zoom(f) { orbit.r = clamp(orbit.r * f, 2.5, 34); userZoomed = true; }

    var el = renderer.domElement;
    el.addEventListener('pointerdown', function (e) {
      dragging = true; active = true; last = { x: e.clientX, y: e.clientY }; idle = false;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    el.addEventListener('pointermove', function (e) {
      if (!dragging || !last) return;
      var dx = e.clientX - last.x, dy = e.clientY - last.y; last = { x: e.clientX, y: e.clientY };
      if (mode === 'seat') { seatYaw = clamp(seatYaw - dx * 0.004, -1.1, 1.1); seatPitch = clamp(seatPitch + dy * 0.003, -0.4, 0.4); return; }
      if (mode === 'top' && Math.abs(dx) + Math.abs(dy) > 2) { mode = 'orbit'; onUserDrag(); }
      if (mode !== 'orbit') return;
      orbit.theta -= dx * 0.006; orbit.phi = clamp(orbit.phi - dy * 0.005, 0.12, 1.5);
    });
    var endDrag = function () { dragging = false; last = null; };
    el.addEventListener('pointerup', endDrag); el.addEventListener('pointercancel', endDrag);
    el.addEventListener('pointerleave', function () { active = false; });
    el.addEventListener('wheel', function (e) {
      if (!(active || e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012));
    }, { passive: false });

    /* ----- loop ----- */
    var vec = new T.Vector3(), clock = new T.Clock(), visible = true, tmpDir = new T.Vector3();
    function resize() {
      var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(host); else window.addEventListener('resize', resize);
    resize();
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0.01 }).observe(host);

    function ease(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
    function frame() {
      requestAnimationFrame(frame);
      if (!visible) return;
      var dt = Math.min(clock.getDelta(), 0.05), now = performance.now() / 1000;

      /* people pop-in */
      S.people.forEach(function (p) { var k = ease((now - p.userData.t0) / 0.45); if (k < 1 || p.scale.x < 1) p.scale.setScalar(Math.max(0.001, k)); });

      /* speaker highlight */
      if (S.drawFn && now - S.lastSp > 2.4) { S.lastSp = now; S.speaker = (S.speaker + 1) % 6; S.drawFn(); }

      /* camera */
      var k = 1 - Math.pow(0.0008, dt);
      if (mode === 'seat') {
        var s = seatsRef[curSeat];
        if (s) {
          desPos.set(s.x + Math.sin(s.face) * 0.05 - Math.sin(s.face) * 0.0, 1.22, s.z);
          var cyD = dispRef ? dispRef.bottom + dispRef.h / 2 : 1.5;
          var dir = tmpDir.set(-L / 2 - desPos.x, 0, -desPos.z).normalize();
          var ca = Math.cos(seatYaw), sa = Math.sin(seatYaw);
          var rx = dir.x * ca - dir.z * sa, rz = dir.x * sa + dir.z * ca;
          desTgt.set(desPos.x + rx * 5, cyD - 0.15 - seatPitch * 5 + (1.22 - cyD) * 0.0, desPos.z + rz * 5);
        }
        desFov = 66;
      } else {
        desTgt.set(0, 0.6, 0);
        var drift = 0;
        if (mode === 'orbit' && idle) drift = Math.sin(now * 0.22) * 0.0016;
        orbit.theta += drift;
        orbitPos(desPos); desFov = 38;
      }
      camera.position.lerp(desPos, k); tgt.lerp(desTgt, k);
      camera.fov += (desFov - camera.fov) * k; camera.updateProjectionMatrix();
      camera.lookAt(tgt);

      /* hide walls facing the camera */
      S.walls.forEach(function (w) {
        var n = w.userData, lim = n.nx ? L / 2 : W / 2, dot = camera.position.x * n.nx + camera.position.z * n.nz;
        var target = dot > lim - 0.05 ? 0 : 1;
        var m = w.material; m.opacity += (target - m.opacity) * 0.2; w.visible = m.opacity > 0.03;
      });
      if (S.ceiling) S.ceiling.visible = !(mode === 'top' || camera.position.y > 2.7);
      if (S.ring) { var pulse = 1 + Math.sin(now * 3) * 0.06; S.ring.scale.set(pulse, pulse, pulse); S.ring.visible = mode !== 'seat'; }

      renderer.render(scene, camera);
    }
    frame();

    return {
      build: build, setSeat: setSeat, setFlags: setFlags, setView: setView, resetView: resetView, zoom: zoom,
      replay: function () { S.people.forEach(function (p, i) { p.userData.t0 = performance.now() / 1000 + i * 0.12; p.scale.setScalar(0.001); }); }
    };
  }

})();
