// ssdzd intro: three discs land, two slip into S S, a bolt cuts the third into D Z D.
// Plain JavaScript, no dependencies. Usage:
//   SSDZD.intro({ skin: 'noir', sound: true }).then(startGame);
// Options: mount (element, default a full-screen layer), skin (name or object), sound (needs a click or key first).
// A click, tap, Enter, Space or Escape skips it. Reduced motion shows a still mark instead.
globalThis.SSDZD = (() => {
  // Everything is measured in cap heights. An S is a disc cut down the middle and slipped by SLIP.
  const R = 0.34, SLIP = 0.32, STEM = 0.24, GAP = 0.1, ZW = 0.86, SW = R * 2, DW = STEM + 0.5;
  const WIDTH = SW * 2 + DW * 2 + ZW + GAP * 4;
  const BEAT = 0.5, END = 3.2, WIPE = 0.6, TOTAL = END + WIPE; // seconds, at 120 BPM
  const X = { s1: 0, s2: SW + GAP, d1: (SW + GAP) * 2, z: (SW + GAP) * 2 + DW + GAP, d2: (SW + GAP) * 2 + DW + ZW + GAP * 2 };
  const Z = [[0.04, 0], [0.86, 0], [0.55, 0.65], [0.83, 0.65], [0.83, 1], [0, 1], [0.31, 0.35], [0.04, 0.35]];

  const clamp = v => Math.max(0, Math.min(1, v)), prog = (t, a, b) => clamp((t - a) / (b - a));
  const back = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2, out = v => 1 - (1 - v) ** 3;
  const rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

  // ---- the five shapes ----
  // A half disc whose flat side is at x. dir 1 bulges right, -1 bulges left. rx squashes it for the flip.
  function half(x, cy, r, dir, stem = 0, rx = 1) {
    const p = new Path2D(), s = stem * dir * rx;
    p.moveTo(x, cy - r); p.lineTo(x + s, cy - r);
    p.ellipse(x + s, cy, r * Math.max(rx, 0.001), r, 0, -Math.PI / 2, Math.PI / 2, dir < 0);
    p.lineTo(x, cy + r); p.closePath(); return p;
  }
  function bolt(x, y, k = 1) { const p = new Path2D(); Z.forEach(([a, b], i) => p[i ? 'lineTo' : 'moveTo'](x + ZW / 2 + (a - ZW / 2) * k, y + b)); p.closePath(); return p; }

  // The shapes at time t, as [path, letter index]. Origin is the top left of the word.
  function shapes(t) {
    const list = [], pop = a => back(prog(t, a, a + 0.24));
    [[X.s1, 0, 2 * BEAT, 0], [X.s2, 0.5 * BEAT, 2.5 * BEAT, 1]].forEach(([x, inAt, slipAt, i]) => {
      if (t < inAt) return;
      const r = Math.max(0.001, R * pop(inAt)), d = SLIP / 2 * back(prog(t, slipAt, slipAt + 0.22));
      const p = half(x + R, 0.5 - d, r, -1); p.addPath(half(x + R, 0.5 + d, r, 1)); list.push([p, i]);
    });
    if (t >= BEAT) {
      const hit = 3.5 * BEAT, r = Math.max(0.001, 0.5 * pop(BEAT)), mid = X.z + ZW / 2, go = back(prog(t, hit, hit + 0.3)), turn = prog(t, hit, hit + 0.12);
      const flip = Math.cos(Math.PI * turn), stem = STEM * go;
      // The left half starts bulging left and flips to face right, so its flat side travels to the letter's stem.
      if (t < hit) { const whole = new Path2D(); whole.ellipse(mid, 0.5, r, r, 0, 0, 7); list.push([whole, 2]); } else
      list.push([half(mid + (X.d1 - mid) * go, 0.5, r, flip > 0 ? -1 : 1, stem, Math.abs(flip)), 2]);
      if (t >= hit) list.push([half(mid + (X.d2 - mid) * go, 0.5, r, 1, stem), 4]);
      const fall = prog(t, 3 * BEAT, hit); if (fall > 0) list.push([bolt(X.z, -4 * (1 - fall ** 2)), 3]);
    }
    return list;
  }

  // ---- rooms: a background and a way to fill the shapes ----
  const bands = (g, w, h, cs) => cs.forEach(([y, c], i) => { g.fillStyle = c; g.fillRect(0, Math.floor(y * h), w, Math.ceil(((cs[i + 1]?.[0] ?? 1) - y) * h) + 1); });
  function ridge(g, w, h, base, amp, n, seed, c, lit) {
    n = Math.max(4, Math.round(n * w / h / 1.78 / 2) * 2); // fewer, wider peaks on a tall phone
    const pts = []; for (let i = 0; i <= n; i++) pts.push([i / n * w, h * (base - amp * (i % 2 ? 0.55 + 0.45 * rnd(seed + i) : 0.25 * rnd(seed + i)))]);
    g.fillStyle = c; g.beginPath(); g.moveTo(0, h); pts.forEach(p => g.lineTo(...p)); g.lineTo(w, h); g.fill();
    if (lit) for (let i = 1; i < n; i += 2) { // light falls from the left, on each peak's sunny side
      const [x, y] = pts[i], [a, b] = pts[i - 1]; g.fillStyle = lit; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (a - x) * 0.62, y + (b - y) * 0.62);
      g.lineTo(x + (a - x) * 0.3, y + (b - y) * 0.52); g.lineTo(x + (a - x) * 0.2, y + (b - y) * 0.85); g.closePath(); g.fill();
    }
  }
  // A low striped sun, and a Joshua tree with snow on its arms.
  function sun(g, x, y, r, c) {
    const gaps = new Path2D(); gaps.rect(x - r * 2, y - r * 2, r * 4, r * 4); for (let i = 0; i < 7; i++) gaps.rect(x - r * 2, y + r * (i * 0.2 - 0.62), r * 4, r * (0.035 + i * 0.014));
    g.save(); g.clip(gaps, 'evenodd'); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
  }
  function joshua(g, x, y, s, c, snow) {
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = c; g.lineCap = 'round';
    const arms = [[0, 0, -0.02, -0.3, 0, -0.56, 0.11], [0, -0.3, -0.24, -0.34, -0.27, -0.6, 0.08], [0, -0.38, 0.22, -0.42, 0.25, -0.76, 0.08], [0, -0.5, -0.06, -0.7, -0.1, -0.9, 0.08], [-0.24, -0.46, -0.4, -0.48, -0.43, -0.62, 0.06], [0.22, -0.52, 0.4, -0.5, 0.43, -0.64, 0.06]];
    for (const [a, b, m, n, e, f, w] of arms) { g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(m, n, e, f); g.stroke(); }
    for (const [, , , , e, f] of arms.slice(1)) {
      g.lineWidth = 0.022; g.beginPath(); for (let k = 0; k < 15; k++) { const a = Math.PI * (0.9 + 1.2 * k / 14); g.moveTo(e, f); g.lineTo(e + Math.cos(a) * 0.13, f + Math.sin(a) * 0.13); } g.stroke();
      g.fillStyle = snow; g.beginPath(); g.ellipse(e, f - 0.07, 0.1, 0.055, 0, Math.PI, 0); g.quadraticCurveTo(e, f - 0.03, e - 0.1, f - 0.07); g.fill();
    }
    g.restore();
  }
  const stars = (g, w, h, n, c, s) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const k = s * (rnd(i + 90) > 0.8 ? 2 : 1); g.fillRect(Math.floor(rnd(i) * w), Math.floor(rnd(i + 40) * h * 0.5), k, k); } };

  const skins = {
    alpenglow: {
      name: 'Alpenglow', fill: ['#fff1e8', '#fff1e8', '#fff1e8', '#ffb347', '#fff1e8'], chord: [110, 220, 277.2, 329.6, 415.3], wave: 'triangle',
      flash: true, // Tiny's lights run over the letters once, when the bolt lands
      room(g, w, h, t) {
        const s = g.createLinearGradient(0, 0, 0, h * 0.84); s.addColorStop(0, '#1b0d24'); s.addColorStop(0.5, '#4a1a43'); s.addColorStop(0.78, '#b23a55'); s.addColorStop(1, '#ff8a4e');
        g.fillStyle = s; g.fillRect(0, 0, w, h); stars(g, w, h, 60, '#fff1e8', Math.max(1, h / 420));
        sun(g, w * 0.33, h * (0.99 - 0.2 * out(prog(t, 0, 4.5 * BEAT))), h * 0.155, '#ffb347');
        ridge(g, w, h, 0.87, 0.2, 14, 3, '#7a2c54', '#ff9d7a'); ridge(g, w, h, 0.95, 0.17, 10, 21, '#451a3a', '#c9506a'); ridge(g, w, h, 1.03, 0.13, 18, 8, '#1f0d1c');
        joshua(g, w - h * 0.17, h * 1.01, h * 0.3, '#1f0d1c', '#fff1e8'); joshua(g, h * 0.13, h * 1.01, h * 0.2, '#1f0d1c', '#fff1e8');
      }
    },
    mirror: {
      name: 'Mirror ball', fill: 'facets', chord: [98, 196, 293.7, 370, 440], wave: 'sine',
      room(g, w, h, t) {
        g.fillStyle = '#0c0b12'; g.fillRect(0, 0, w, h); const cs = ['#c9d3e6', '#ff6fae', '#ffb347', '#74e0d0', '#8f7bff'];
        for (let i = 0; i < 90; i++) { const x = ((rnd(i) + t * 0.035) % 1) * w * 1.1 - w * 0.05, y = rnd(i + 50) * h, k = h * (0.008 + 0.016 * rnd(i + 9)); g.globalAlpha = 0.15 + 0.4 * rnd(i + 70); g.fillStyle = cs[i % 7 < 3 ? 0 : i % 5]; g.beginPath(); g.ellipse(x, y, k * 1.5, k, (x / w - 0.5) * 1.4, 0, 7); g.fill(); }
        g.globalAlpha = 1;
      }
    },
    wrap: {
      name: 'Tiny at night', fill: 'wrap', chord: [92.5, 185, 277.2, 370, 466.2], wave: 'sawtooth',
      room(g, w, h) {
        const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#07060c'); s.addColorStop(0.72, '#120e1e'); s.addColorStop(0.721, '#1d1826'); s.addColorStop(1, '#0a080e');
        g.fillStyle = s; g.fillRect(0, 0, w, h); const cs = ['#ff3d4f', '#2f6bff', '#22d36b', '#ffb21e', '#c13bff', '#19c8e8'], k = h * 0.006;
        for (let i = 0; i < 80; i++) { g.globalAlpha = 0.35 + 0.6 * rnd(i + 4); g.fillStyle = cs[i % 6]; g.beginPath(); g.arc(rnd(i) * w, h * (0.715 - 0.05 * rnd(i + 33) ** 2), k * (0.4 + rnd(i + 60)), 0, 7); g.fill(); } // camps on the horizon
        g.globalAlpha = 1;
      }
    },
    ink: { name: 'Flat ink', fill: Array(5).fill('#0b0b0d'), chord: [130.8, 196, 261.6, 392], wave: 'sine', room(g, w, h) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); } },
    noir: {
      name: 'Blackjack Noir', fill: ['#f3ecdd', '#f3ecdd', '#f3ecdd', '#d4af37', '#f3ecdd'], chord: [87.3, 220, 261.6, 329.6, 392], wave: 'sine',
      room(g, w, h) {
        const f = g.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.62); f.addColorStop(0, '#234634'); f.addColorStop(0.55, '#142f22'); f.addColorStop(1, '#070d0a');
        g.fillStyle = f; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(212,175,55,.42)'; g.lineWidth = Math.max(1, h / 360);
        for (const k of [0, 0.022]) { g.beginPath(); g.arc(w / 2, -w * 0.62, w * 0.62 + h * (0.84 + k), 0.2, Math.PI - 0.2); g.stroke(); }
      }
    },
    cornice: {
      name: "Bartender's Friend", pixel: 144, fill: ['#fff1e8', '#fff1e8', '#fff1e8', '#ff6f4e', '#fff1e8'], chord: [130.8, 261.6, 329.6, 392, 523.3], wave: 'square',
      room(g, w, h, t) {
        bands(g, w, h, [[0, '#3a1d4a'], [0.2, '#55245a'], [0.42, '#7c3462'], [0.6, '#a84a66'], [0.74, '#e0705f']]);
        ridge(g, w, h, 0.9, 0.24, 12, 5, '#6d2f5c', '#ffc7a0'); ridge(g, w, h, 1, 0.2, 9, 31, '#4a2048', '#ff8f8a'); g.fillStyle = '#24101c';
        for (let i = 0; i < w / 7; i++) { const x = i * 7, k = h * (0.07 + 0.08 * rnd(i + 3)); for (let j = 0; j < k; j++) g.fillRect(Math.round(x + 4 - j * 0.32), Math.round(h - k + j), Math.ceil(j * 0.64) + 1, 1); }
        g.fillStyle = '#ffffff'; for (let i = 0; i < 46; i++) g.fillRect(Math.floor((rnd(i) * w + Math.sin(t + i) * 4 + w) % w), Math.floor((rnd(i + 20) * h + t * (12 + 14 * rnd(i + 8))) % h), i % 6 ? 1 : 2, i % 6 ? 1 : 2);
      }
    }
  };

  function facets(g, p, i, t) { // little mirrors, each catching the light at its own moment
    g.save(); g.clip(p); g.fillStyle = '#5c6478'; g.fillRect(-1, -5, WIDTH + 2, 8); const n = 9, s = 1 / n, tint = ['#ff9cc8', '#ffd08a', '#a4f0e4', '#b9adff'];
    for (let y = 0; y < n; y++) for (let x = Math.floor(X[['s1', 's2', 'd1', 'z', 'd2'][i]] * n) - 6; x < WIDTH * n + 1; x++) {
      const id = x * 31 + y * 17, v = 0.5 + 0.5 * Math.sin(t * 2.4 + rnd(id) * 6.3 - (x + y) * 0.32), l = Math.round(112 + 138 * v);
      g.fillStyle = v > 0.9 && rnd(id + 5) > 0.55 ? tint[Math.abs(id) % 4] : `rgb(${l - 8},${l - 3},${l + 5})`; g.fillRect(x * s + 0.006, y * s + 0.006, s - 0.012, s - 0.012);
    }
    g.restore();
  }

  const hues = [350, 20, 45, 130, 178, 205, 232, 288, 318];
  function wrap(g, p, i, t) { // strips of light wound around a plain shell, the way Tiny is built
    g.save(); g.clip(p); g.fillStyle = '#101018'; g.fillRect(-1, -5, WIDTH + 2, 8); const x0 = X[['s1', 's2', 'd1', 'z', 'd2'][i]] - 0.6, s = 0.125;
    for (let k = -2; k < 18; k++) {
      const h = hues[(((k + i * 4 + Math.floor(t * 3)) % 9) + 9) % 9], y = k * s - 0.35, band = new Path2D();
      band.moveTo(x0, y + 0.42); band.quadraticCurveTo(x0 + 0.95, y + 0.36, x0 + 1.9, y - 0.34); band.lineTo(x0 + 1.9, y - 0.34 + s); band.quadraticCurveTo(x0 + 0.95, y + 0.36 + s, x0, y + 0.42 + s); band.closePath();
      g.fillStyle = `hsl(${h} 92% 52%)`; g.fill(band); g.lineWidth = 0.045; g.strokeStyle = `hsl(${h} 100% 74%)`; g.beginPath(); g.moveTo(x0, y + 0.47); g.quadraticCurveTo(x0 + 0.95, y + 0.41, x0 + 1.9, y - 0.29); g.stroke();
      g.lineWidth = 0.012; g.strokeStyle = 'rgba(8,6,14,.75)'; g.stroke(band);
    }
    g.restore();
  }

  function scene(g, w, h, t, skin) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; skin.room(g, w, h, t);
    const land = clamp(1 - Math.abs(t - 3.5 * BEAT - 0.04) / 0.16), u = Math.min(w * 0.82 / WIDTH, h * 0.34);
    g.setTransform(u, 0, 0, u, Math.round((w - WIDTH * u) / 2), Math.round((h * 0.94 - u) / 2 + land * h * 0.014));
    for (const [p, i] of shapes(t)) if (skin.fill === 'facets') facets(g, p, i, t); else if (skin.fill === 'wrap') wrap(g, p, i, t); else {
      g.fillStyle = skin.fill[i]; g.fill(p); const lit = skin.flash ? prog(t, 3.5 * BEAT, 3.5 * BEAT + 0.05) * (1 - prog(t, 4.5 * BEAT, 5.2 * BEAT)) : 0;
      if (lit) { g.globalAlpha = lit; wrap(g, p, i, t * 3); g.globalAlpha = 1; }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Draw one moment onto a canvas. During the last 0.6 s the picture splits along the bolt's slant and the middle is clear.
  const memo = new WeakMap();
  function draw(canvas, t, skin = 'alpenglow') {
    if (typeof skin === 'string') skin = skins[skin];
    const w = canvas.width, h = canvas.height, g = canvas.getContext('2d'); if (!w || !h) return;
    let off = memo.get(canvas); if (!off) memo.set(canvas, off = document.createElement('canvas'));
    const k = skin.pixel ? skin.pixel / h : 1, ow = Math.max(1, Math.round(w * k)), oh = Math.max(1, Math.round(h * k));
    if (off.width !== ow || off.height !== oh) { off.width = ow; off.height = oh; }
    scene(off.getContext('2d'), ow, oh, t, skin);
    g.imageSmoothingEnabled = !skin.pixel; g.clearRect(0, 0, w, h);
    const open = prog(t, END, TOTAL) ** 2; if (!open) { g.drawImage(off, 0, 0, w, h); return; }
    const lean = h * 0.24, dx = open * (w / 2 + lean + 2);
    for (const d of [-1, 1]) {
      g.save(); g.translate(d * dx, 0); g.beginPath(); g.moveTo(w / 2 + lean, 0); g.lineTo(d < 0 ? 0 : w, 0); g.lineTo(d < 0 ? 0 : w, h); g.lineTo(w / 2 - lean, h); g.closePath(); g.clip(); g.drawImage(off, 0, 0, w, h); g.restore();
    }
  }

  // ---- sound: six hits on the grid, then the room's own chord ----
  function play(skin, ac) {
    const t0 = ac.currentTime + 0.03, bus = ac.createGain(); bus.gain.value = 0.5; bus.connect(ac.destination);
    const env = (at, peak, len) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(bus); return g; };
    const tone = (at, f, to, len, peak, type) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + len * 0.6); o.connect(env(at, peak, len)); o.start(at); o.stop(at + len + 0.05); };
    const buf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate), data = buf.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const hiss = (at, a, b, len, peak) => { const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = buf; f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(a, at); f.frequency.exponentialRampToValueAtTime(b, at + len); n.connect(f); f.connect(env(at, peak, len)); n.start(at); n.stop(at + len); };
    [0, 0.5, 1].forEach((b, i) => tone(t0 + b * BEAT, 170 + i * 25, 52, 0.3, 0.8, 'sine'));
    hiss(t0 + 2 * BEAT, 500, 2600, 0.16, 0.7); hiss(t0 + 2.5 * BEAT, 2600, 600, 0.16, 0.7);
    hiss(t0 + 3 * BEAT, 6000, 900, 0.26, 0.4); tone(t0 + 3.5 * BEAT, 130, 38, 0.6, 1, 'sine'); hiss(t0 + 3.5 * BEAT, 3800, 300, 0.4, 0.8);
    skin.chord.forEach((f, i) => tone(t0 + 4.5 * BEAT + i * 0.035, f, f, 1.4, (skin.wave === 'square' || skin.wave === 'sawtooth' ? 0.07 : 0.2), skin.wave));
    return () => { bus.gain.setTargetAtTime(0, ac.currentTime, 0.03); };
  }

  let ac = null;
  function intro({ mount, skin = 'alpenglow', sound = false } = {}) {
    const look = typeof skin === 'string' ? skins[skin] : skin, canvas = document.createElement('canvas'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'ssdzd');
    canvas.style.cssText = `position:${mount ? 'absolute' : 'fixed'};inset:0;width:100%;height:100%;z-index:${mount ? 1 : 9999};cursor:pointer;touch-action:manipulation`;
    (mount || document.body).append(canvas);
    let t0 = null, hush = null, skipped = false, live = true;
    const size = () => { const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d); };
    size(); const seen = new ResizeObserver(size); seen.observe(canvas); draw(canvas, still ? END : 0, look);
    if (sound && !still && navigator.userActivation?.hasBeenActive !== false) try { ac ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); ac.resume(); hush = play(look, ac); } catch { /* the picture still plays */ }
    let stop; const done = new Promise(ok => {
      const finish = () => { if (!live) return; live = false; seen.disconnect(); removeEventListener('keydown', key, true); canvas.remove(); hush?.(); ok(); };
      const skip = () => { if (still) return finish(); if (!skipped && t0 !== null) { skipped = true; hush?.(); const now = performance.now() / 1000; if (now - t0 < END) t0 = now - END; } };
      const key = e => { if (mount) return; e.stopPropagation(); /* the game behind the intro must not hear keys */ if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); skip(); } };
      const frame = ms => { if (!live) return; const now = ms / 1000; t0 ??= now; const t = Math.max(0, now - t0); if (still) { draw(canvas, END, look); if (t > 1.4) return finish(); } else { if (t >= TOTAL) return finish(); draw(canvas, t, look); } requestAnimationFrame(frame); };
      canvas.addEventListener('click', skip); addEventListener('keydown', key, true); requestAnimationFrame(frame); stop = finish;
    });
    done.stop = () => stop(); return done;
  }

  // ---- the same shapes as SVG path data, for logos and icons ----
  const n = v => +(v * 100).toFixed(2);
  const arc = (x, cy, r, dir, stem = 0) => `M${n(x)} ${n(cy - r)}H${n(x + stem * dir)}A${n(r)} ${n(r)} 0 0 ${dir > 0 ? 1 : 0} ${n(x + stem * dir)} ${n(cy + r)}H${n(x)}Z`;
  const poly = x => 'M' + Z.map(([a, b]) => `${n(x + a)} ${n(b)}`).join('L') + 'Z';
  const ess = x => arc(x + R, 0.5 - SLIP / 2, R, -1) + arc(x + R, 0.5 + SLIP / 2, R, 1);
  const paths = { width: n(WIDTH), letters: [ess(X.s1), ess(X.s2), arc(X.d1, 0.5, 0.5, 1, STEM), poly(X.z), arc(X.d2, 0.5, 0.5, 1, STEM)] };
  return { intro, draw, skins, paths, END, TOTAL, BEAT };
})();
