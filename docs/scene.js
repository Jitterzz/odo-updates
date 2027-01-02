// The landscapes, drawn the way the app draws them (app/.../ui/Scene.kt and Cars.kt), so the page and the app match. A
// unit is one dp of the app's home screen; page.js scales the canvas to fit the window.
//
//   still(c, w, h, scene, o)    everything that stands still
//   moving(c, w, h, scene, o)   the lane, the car and what's in the air. o.now is in seconds, o.moved in dashes
//   car(w, h, o)                where the car is, for the sign over it
(function () {
  const TAU = Math.PI * 2;
  const dice = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const parts = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hex = (c, a) => `rgba(${parts(c).join(',')},${a})`;
  const mix = (a, b, t) => { const x = parts(a), y = parts(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join(''); };

  // ---- Hills, as points from left to right ----
  function smooth(w, base, amp, long, phase) {
    const out = [];
    for (let x = -4; x <= w + 4; x += 4) out.push([x, base - amp * (0.62 * Math.sin(x / long * TAU + phase) + 0.38 * Math.sin(x / long * TAU * 2.3 + phase * 1.7))]);
    return out;
  }
  function peaks(w, base, low, high, step, seed) {
    const r = dice(seed), out = [];
    let x = -20 - r() * step, up = r() > 0.5;
    while (x < w + 60) { out.push([x, base - (up ? lerp(low + (high - low) * 0.45, high, r()) : lerp(0, low, r()))]); x += step * (0.6 + r() * 0.8); up = !up; }
    return out;
  }
  function mesas(w, base, low, high, step, seed) {
    const r = dice(seed), out = [[-20, base - low]];
    let x = -30 + r() * 20;
    while (x < w + 40) {
      const wide = step * (0.55 + r() * 0.9), h = lerp(low + (high - low) * 0.5, high, r()), slope = 5 + r() * 6;
      out.push([x, base - low * 0.6], [x + slope, base - h * 0.55], [x + slope + 3, base - h * 0.6], [x + slope + 6, base - h], [x + slope + 6 + wide, base - h], [x + slope + 9 + wide, base - h * 0.6], [x + slope + 12 + wide, base - h * 0.55], [x + 2 * slope + 12 + wide, base - low * 0.6]);
      x += 2 * slope + 12 + wide + step * (0.25 + r() * 0.7);
    }
    return out;
  }
  function at(points, x) {
    for (let i = 1; i < points.length; i++) if (points[i][0] >= x) { const a = points[i - 1], b = points[i]; return lerp(a[1], b[1], b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0])); }
    return points[points.length - 1][1];
  }
  function under(c, points, bottom, fill) {
    c.beginPath(); c.moveTo(points[0][0], bottom);
    for (const p of points) c.lineTo(p[0], p[1]);
    c.lineTo(points[points.length - 1][0], bottom); c.closePath(); c.fillStyle = fill; c.fill();
  }
  function down(c, top, bottom, a, b) { const g = c.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

  // ---- The road: across, down and half the width at each bend, from the horizon to the bottom ----
  const WAY = [[0.665, 0, 0.7], [0.64, 0.07, 1.7], [0.70, 0.16, 3.6], [0.60, 0.29, 8], [0.47, 0.46, 19], [0.50, 0.68, 41], [0.60, 1, 92]];
  function spline(k, t) {
    const n = WAY.length - 1, f = Math.min(t * n, n - 1e-6), i = Math.floor(f), u = f - i;
    const p = j => WAY[Math.max(0, Math.min(n, j))][k], a = p(i - 1), b = p(i), d = p(i + 1), e = p(i + 2);
    return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u);
  }
  // On a wide window the bends stay as sharp as on a phone, around o.road, a part of the width.
  function road(w, top, bottom, o) {
    const span = Math.min(w, 520), middle = w * (o.road || 0.56), out = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90, x = w <= 520 && !o.road ? spline(0, t) * w : middle + (spline(0, t) - 0.56) * span;
      out.push([x, lerp(top, bottom, spline(1, t)), Math.max(0.5, spline(2, t))]);
    }
    for (let i = 1; i < out.length; i++) { out[i][2] = Math.max(out[i][2], out[i - 1][2]); out[i][1] = Math.max(out[i][1], out[i - 1][1]); }
    return out;
  }
  function strip(c, r, from, to, a, b, fill) {
    c.beginPath();
    for (let i = from; i <= to; i++) c.lineTo(r[i][0] + r[i][2] * a, r[i][1]);
    for (let i = to; i >= from; i--) c.lineTo(r[i][0] + r[i][2] * b, r[i][1]);
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function spot(r, half) {
    for (let i = 1; i < r.length; i++) if (r[i][2] >= half) { const a = r[i - 1], b = r[i], t = b[2] === a[2] ? 0 : (half - a[2]) / (b[2] - a[2]); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), half]; }
    return r[r.length - 1];
  }
  function dashes(c, r, moved, fill) {
    const part = moved - Math.floor(moved), k = 0.05;
    c.beginPath();
    for (let i = 0; i < 45; i++) {
      const near = 0.0095 + (i - part) * 0.017, far = near + 0.0075;
      if (near <= 0) continue;
      const a = spot(r, Math.min(92, 1 / near)), m = spot(r, 2 / (near + far)), b = spot(r, 1 / far);
      if (b[2] < 1.6) break;
      c.moveTo(a[0] - a[2] * k, a[1]); c.lineTo(m[0] - m[2] * k, m[1]); c.lineTo(b[0] - b[2] * k, b[1]);
      c.lineTo(b[0] + b[2] * k, b[1]); c.lineTo(m[0] + m[2] * k, m[1]); c.lineTo(a[0] + a[2] * k, a[1]); c.closePath();
    }
    c.fillStyle = fill; c.fill();
  }

  // ---- What grows and stands on the hills ----
  function pine(c, x, y, h, fill) {
    const w = h * 0.42;
    c.beginPath(); c.moveTo(x, y - h);
    for (const [a, b] of [[0.26, 0.66], [0.14, 0.66], [0.39, 0.36], [0.22, 0.36], [0.5, 0], [-0.5, 0], [-0.22, 0.36], [-0.39, 0.36], [-0.14, 0.66], [-0.26, 0.66]]) c.lineTo(x + w * a, y - h * b);
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function pines(c, hill, from, wide, seed, count, low, high, fill) {
    const r = dice(seed);
    for (let i = 0; i < count; i++) { const x = from + r() * (wide + 20) - 10, h = lerp(low, high, r() * r()); pine(c, x, at(hill, x) + 3, h, fill); }
  }
  function palm(c, x, y, h, lean, fill) {
    const tx = x + lean, ty = y - h, l = h * 0.36;
    c.beginPath(); c.moveTo(x - h * 0.028, y); c.quadraticCurveTo(x - h * 0.01, y - h * 0.55, tx - h * 0.012, ty); c.lineTo(tx + h * 0.012, ty); c.quadraticCurveTo(x + h * 0.03, y - h * 0.55, x + h * 0.034, y); c.closePath(); c.fillStyle = fill; c.fill();
    for (const [a, k] of [[-172, 1], [-150, 1.05], [-122, 0.9], [-92, 0.72], [-60, 0.9], [-32, 1.05], [-8, 1], [14, 0.72], [166, 0.72]]) {
      const q = a * Math.PI / 180, ex = tx + Math.cos(q) * l * k, ey = ty + Math.sin(q) * l * k * 0.62 + l * 0.36 * Math.abs(Math.cos(q)), mx = tx + Math.cos(q) * l * k * 0.55, my = ty + Math.sin(q) * l * k * 0.8 - l * 0.1;
      c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my - h * 0.03, ex, ey); c.quadraticCurveTo(mx, my + h * 0.045, tx, ty); c.closePath(); c.fill();
    }
  }
  function cactus(c, x, y, h, fill) {
    c.strokeStyle = fill; c.lineCap = c.lineJoin = 'round';
    const line = (wide, p) => { c.lineWidth = wide; c.beginPath(); p.forEach(([a, b]) => c.lineTo(x + h * a, y - h * b)); c.stroke(); };
    line(h * 0.17, [[0, 0], [0, 1]]);
    line(h * 0.125, [[0, 0.36], [-0.27, 0.36], [-0.27, 0.66]]);
    line(h * 0.125, [[0, 0.5], [0.25, 0.5], [0.25, 0.82]]);
  }
  function dot(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function cherry(c, x, y, h, trunk, tones, seed) {
    const r = dice(seed);
    c.strokeStyle = trunk; c.lineCap = 'round';
    c.lineWidth = h * 0.07; c.beginPath(); c.moveTo(x, y + 2); c.quadraticCurveTo(x + h * 0.05, y - h * 0.25, x - h * 0.02, y - h * 0.5); c.stroke();
    c.lineWidth = h * 0.045; c.beginPath(); c.moveTo(x + h * 0.02, y - h * 0.26); c.lineTo(x + h * 0.2, y - h * 0.55); c.moveTo(x + h * 0.01, y - h * 0.32); c.lineTo(x - h * 0.2, y - h * 0.58); c.stroke();
    tones.forEach((tone, k) => {
      for (let i = 0; i < 9; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * h * 0.3;
        dot(c, x + Math.cos(a) * d * 1.25 - k * h * 0.035, y - h * 0.72 + Math.sin(a) * d * 0.72 - k * h * 0.05, h * lerp(0.1, 0.16, r()) * (1 - k * 0.16), tone);
      }
    });
  }
  function cloud(c, x, y, s, fill) {
    c.beginPath(); c.moveTo(x - 34 * s, y);
    for (const [a, b, r, from, to] of [[-30, -9, 9, 0.6, 1.55], [-13, -17, 13, 1.05, 1.8], [9, -14, 11, 1.3, 1.95], [27, -8, 8, 1.45, 2.5]]) c.arc(x + a * s, y + b * s, r * s, Math.PI * from, Math.PI * to);
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function puffs(c, w, base, size, seed, fill, bottom) {
    const r = dice(seed);
    c.fillStyle = fill; c.fillRect(0, base, w, bottom - base);
    for (let x = -size; x < w + size;) { const s = size * (0.65 + r() * 0.7); dot(c, x, base - s * 0.1 + r() * size * 0.25, s, fill); x += s * 0.95; }
  }
  function town(c, w, base, low, high, step, seed, fill, light, share) {
    const r = dice(seed);
    for (let x = -6; x < w + 6;) {
      const wide = step * (0.6 + r() * 0.75), tall = lerp(low, high, r() * r()), top = (c.fillStyle = fill, c.fillRect(x, base - tall, wide + 0.5, tall + 60), r());
      if (top > 0.82) c.fillRect(x + wide * 0.48, base - tall - 12, 1.4, 12); else if (top > 0.62) c.fillRect(x + wide * 0.25, base - tall - 5, wide * 0.5, 5.5);
      if (light) for (let wy = base - tall + 6; wy < base - 4; wy += 7) for (let wx = x + 4; wx < x + wide - 5; wx += 6) if (r() < share) { c.fillStyle = hex(light, 0.55 + Math.floor(r() * 2.99) * 0.2); c.fillRect(wx, wy, 2.6, 3.2); }
      x += wide + (r() > 0.7 ? 3 : 0);
    }
  }
  function rocks(c, s, ridge, hz, k, bottom, color, cap) {
    const low = s.sky[s.sky.length - 1];
    under(c, ridge, bottom, down(c, hz - 80 * k, hz + 20 * k, color, mix(color, low, 0.3)));
    for (let i = 1; i < ridge.length - 1; i++) {
      const [px, py] = ridge[i], [qx, qy] = ridge[i - 1], [nx, ny] = ridge[i + 1];
      if (py >= qy || py >= ny) continue;
      const shape = (p, fill) => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fillStyle = fill; c.fill(); };
      shape([[px, py], [nx, ny], [nx, hz + 20 * k], [px + (nx - px) * 0.18, hz + 20 * k], [px - (nx - px) * 0.1, lerp(py, hz, 0.45)]], hex(s.dim || '#000000', s.shade || 0.16));
      const drop = Math.min(ny, qy) - py;
      if (!cap || drop <= 20 * k) continue;
      const t = Math.min(0.42, 26 * k / drop), lx = lerp(px, qx, t), ly = lerp(py, qy, t), rx = lerp(px, nx, t * 0.9), ry = lerp(py, ny, t * 0.9);
      shape([[px, py], [rx, ry], [lerp(lx, rx, 0.74), lerp(ly, ry, 0.7) - 5 * k], [lerp(lx, rx, 0.52), lerp(ly, ry, 0.5) + 3 * k], [lerp(lx, rx, 0.28), lerp(ly, ry, 0.3) - 4 * k], [lx, ly]], cap);
      shape([[px, py], [rx, ry], [lerp(lx, rx, 0.74), lerp(ly, ry, 0.7) - 5 * k], [px + 1, lerp(py, ly, 0.8)]], hex(s.capDim, 0.5));
    }
  }

  function nearHill(s, w, hz, k) {
    return { round: () => smooth(w, hz + 21 * k, 9 * k, 420 * k, 4.1), peaks: () => smooth(w, hz + 20 * k, 7 * k, 400 * k, 1.1), mesas: () => smooth(w, hz + 21 * k, 7 * k, 460 * k, 3.4), woods: () => smooth(w, hz + 21 * k, 7 * k, 430 * k, 4.4), town: () => smooth(w, hz + 20 * k, 3 * k, 500 * k, 1), puffs: () => null }[s.kind]();
  }
  /** Everything drawn on the nearest hill stops where the hill does. */
  function onHill(c, near, w, h, hz, k, draw) {
    c.save(); c.beginPath(); c.moveTo(0, h + 2);
    (near || [[0, hz + 12 * k], [w, hz + 12 * k]]).forEach(p => c.lineTo(p[0], p[1] + 0.5));
    c.lineTo(w, h + 2); c.closePath(); c.clip(); draw(); c.restore();
  }
  const place = (h, o) => ({ hz: h * (o.horizon || 0.66), k: o.k || 1 });
  const wayOf = (w, h, o) => { const { hz, k } = place(h, o); return road(w, hz + 6 * k, h + 14 * k, o); };

  function still(c, w, h, s, o) {
    const { hz, k } = place(h, o), bottom = h + 2, low = s.sky[s.sky.length - 1], [far, mid, close] = s.hills;
    let g = c.createLinearGradient(0, 0, 0, hz + 24 * k);
    s.sky.forEach((v, i) => g.addColorStop((o.stops || s.stops)[i], v));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (s.ink === '#FFFFFF') { const wide = Math.min(w * 0.8, 520); g = c.createLinearGradient(0, 0, wide, 0); g.addColorStop(0, hex(s.sky[0], 0.62)); g.addColorStop(1, hex(s.sky[0], 0)); c.fillStyle = g; c.fillRect(0, 0, w, hz + 24 * k); }
    // As many stars to a phone's width of sky as in the app.
    if (s.stars) { const r = dice(7); for (let i = 0; i < 70 * Math.max(1, w / 420); i++) { const x = r() * w, y = r() * r() * hz * 0.95, z = r(); dot(c, x, y, (0.5 + z * 0.9) * k, hex(s.stars, 0.25 + z * 0.65)); } }
    const sx = w * (o.sun ? o.sun[0] : s.sunAt ? s.sunAt[0] : 0.82), sy = hz * (o.sun ? o.sun[1] : s.sunAt ? s.sunAt[1] : 0.81), sr = (s.sunR || 31) * k * (o.big || 1), a = s.glowA || 0.55;
    g = c.createRadialGradient(sx, sy, 0, sx, sy, sr * 4.6);
    g.addColorStop(0, hex(s.glow, a)); g.addColorStop(0.13, hex(s.glow, a)); g.addColorStop(0.435, hex(s.glow, a * 0.36)); g.addColorStop(1, hex(s.glow, 0));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (s.moon) { c.beginPath(); c.arc(sx, sy, sr, -0.4859 * Math.PI, 0.8602 * Math.PI); c.arc(sx - sr * 0.36, sy - sr * 0.24, sr * 0.86, 0.7185 * Math.PI, -0.3442 * Math.PI, true); c.closePath(); c.fillStyle = s.sun; c.fill(); } else dot(c, sx, sy, sr, down(c, sy - sr, sy + sr, s.sun, s.sun2 || s.sun));
    if (s.clouds) for (const [x, y, z, b] of o.clouds || [[0.95, 0.40, 0.92, 0.85], [0.785, 0.75, 0.55, 0.75], [0.98, 0.66, 0.5, 0.6]]) cloud(c, x * w, y * hz, z * k, hex(s.clouds, b * (s.cloudA || 1)));

    const haze = (color, top, deep) => down(c, top, top + deep, color, mix(color, low, 0.42));
    const near = nearHill(s, w, hz, k), more = Math.max(1, w / 420);
    if (s.kind === 'round') {
      under(c, smooth(w, hz - 26 * k, 17 * k, 330 * k, 0.6), bottom, haze(far, hz - 46 * k, 60 * k));
      under(c, smooth(w, hz - 5 * k, 13 * k, 250 * k, 2.5), bottom, haze(mid, hz - 20 * k, 62 * k));
    } else if (s.kind === 'peaks') {
      rocks(c, s, peaks(w, hz + 2 * k, 14 * k, 78 * k, 46 * k, s.seed || 11), hz, k, bottom, far, s.cap);
      rocks(c, s, peaks(w, hz + 10 * k, 8 * k, 46 * k, 34 * k, (s.seed || 11) + 5), hz, k, bottom, mid, null);
      if (s.trees) pines(c, smooth(w, hz + 14 * k, 6 * k, 300 * k, 0.4), 0, w, 21, 46 * more, 12 * k, 30 * k, s.trees);
    } else if (s.kind === 'mesas') {
      under(c, mesas(w, hz + 4 * k, 6 * k, 62 * k, 62 * k, 5), bottom, haze(far, hz - 62 * k, 80 * k));
      under(c, mesas(w, hz + 14 * k, 4 * k, 44 * k, 46 * k, 19), bottom, haze(mid, hz - 34 * k, 70 * k));
    } else if (s.kind === 'woods') {
      const back = smooth(w, hz - 34 * k, 15 * k, 360 * k, 1.2), front = smooth(w, hz - 6 * k, 12 * k, 270 * k, 3.2);
      pines(c, back, 0, w, 3, 92 * more, 7 * k, 17 * k, far); under(c, back, bottom, haze(far, hz - 50 * k, 62 * k));
      pines(c, front, 0, w, 9, 64 * more, 12 * k, 30 * k, mid); under(c, front, bottom, haze(mid, hz - 22 * k, 60 * k));
    } else if (s.kind === 'town') {
      town(c, w, hz + 10 * k, 26 * k, 80 * k, 25 * k, 31, far, s.lights, 0.14);
      c.fillStyle = down(c, hz - 70 * k, hz + 20 * k, hex(low, 0), hex(low, 0.5)); c.fillRect(0, hz - 70 * k, w, 92 * k);
      town(c, w, hz + 20 * k, 20 * k, 74 * k, 29 * k, 77, mid, s.lights, 0.40);
    } else if (s.kind === 'puffs') {
      puffs(c, w, hz - 14 * k, 30 * k, 4, far, bottom); puffs(c, w, hz + 6 * k, 25 * k, 15, mid, bottom); puffs(c, w, hz + 26 * k, 21 * k, 27, close, bottom);
      if (s.folds) { puffs(c, w, hz + 62 * k, 27 * k, 33, s.folds[0], bottom); puffs(c, w, hz + 106 * k, 34 * k, 61, s.folds[1], bottom); }
    }
    const way = wayOf(w, h, o);
    if (near) {
      under(c, near, bottom, down(c, hz + 8 * k, h, close, s.near2 || close));
      onHill(c, near, w, h, hz, k, () => {
        g = c.createRadialGradient(sx, hz + 10 * k, 0, sx, hz + 10 * k, 230 * k); g.addColorStop(0, hex(mid, 0.8)); g.addColorStop(1, hex(mid, 0));
        c.fillStyle = g; c.fillRect(0, hz - 20 * k, w, h - hz + 20 * k);
        if (s.rows) for (const side of [-1, 1]) for (let i = 0; i < 16 * Math.max(1, w / 520) * 1.5; i++) { const b = 1.35 + i * 1.15; strip(c, way, 6, 90, side * b, side * (b + 0.62), s.rows[i % 2]); }
      });
    }
    // On a wide window, what stands beside the road stays as close to it as on a phone, and there's more of it farther out.
    const span = Math.min(w, 520), left = o.left === undefined ? 0 : o.left * w, right = w;
    if (s.palms) for (const [x, y, t, lean] of [[left + span * 0.065, 42, 78, 7], [left + span * 0.165, 34, 54, -4], [right - span * 0.055, 32, 116, -10], [right - span * 0.135, 26, 62, 4]]) palm(c, x, hz + y * k, t * k, lean * k, s.palms);
    if (s.cacti) for (const [x, y, t] of [[left + span * 0.12, 38, 46], [right - span * 0.10, 34, 34], [left + span * 0.30, 24, 17]]) cactus(c, x, hz + y * k, t * k, s.cacti);
    if (s.blossom) for (const [x, y, t, seed] of [[left + span * 0.12, 44, 84, 12], [right - span * 0.07, 38, 104, 40], [left + span * 0.36, 22, 36, 5]]) cherry(c, x, hz + y * k, t * k, s.trunk, s.blossom, seed);
    if (s.kind === 'woods') { pines(c, near, 0, w * 0.42, 41, 13 * more, 30 * k, 72 * k, s.trees); pines(c, near, w * 0.8, w * 0.22, 58, 8 * more, 28 * k, 66 * k, s.trees); }
    onHill(c, near, w, h, hz, k, () => {
      strip(c, way, 0, 90, -1, 1, down(c, hz, h, mix(s.road, close, 0.35), s.road));
      strip(c, way, 14, 90, -0.955, -0.915, hex(s.edge, 0.75)); strip(c, way, 14, 90, 0.915, 0.955, hex(s.edge, 0.75));
    });
  }

  function moving(c, w, h, s, o) {
    const { hz, k } = place(h, o), now = o.now || 0, way = o.way || wayOf(w, h, o);
    onHill(c, o.near === undefined ? nearHill(s, w, hz, k) : o.near, w, h, hz, k, () => dashes(c, way, o.moved || 0, s.stripe));
    if (o.car) { const p = spot(way, 54 * k); drawCar(c, o.car[0], o.car[1], p[0] + p[2] * 0.5, p[1], p[2] * 0.9); }
    const more = Math.max(1, w / 420);
    if (s.petals) { const q = dice(99); for (let i = 0; i < 26 * more; i++) { const z = q(), sp = 6 + z * 10, t = 0.7 + z * 0.6, x = (q() * w + now * sp * 0.7) % w, y = (q() * h * 0.9 + now * sp) % (h * 0.9); c.save(); c.translate(x, y); c.rotate(q() * TAU + now * (0.4 + z)); c.scale(k, k * t); c.beginPath(); c.moveTo(0, -3.4); c.quadraticCurveTo(3.4, -1, 0, 3.6); c.quadraticCurveTo(-3.4, -1, 0, -3.4); c.fillStyle = hex(s.petals, 0.45 + z * 0.5); c.fill(); c.restore(); } }
    if (s.snow) { const q = dice(55); for (let i = 0; i < 60 * more; i++) { const z = q(), x = (q() * w + Math.sin(now * 0.5 + i) * 6 + w) % w, y = (q() * h + now * (8 + z * 14)) % h; dot(c, x, y, (0.8 + z * 1.7) * k, hex(s.snow, 0.35 + z * 0.55)); } }
    if (s.sparkles) { const q = dice(23); for (let i = 0; i < 9; i++) { const x = w * (0.60 + 0.38 * q()), y = hz * (0.10 + 0.66 * q()), z = (3 + q() * 5) * k * (0.75 + 0.25 * Math.sin(now * 1.4 + i)); c.beginPath(); c.moveTo(x, y - z); c.quadraticCurveTo(x, y, x + z, y); c.quadraticCurveTo(x, y, x, y + z); c.quadraticCurveTo(x, y, x - z, y); c.quadraticCurveTo(x, y, x, y - z); c.fillStyle = hex(s.sparkles, 0.75); c.fill(); } }
  }

  // ---- The car, from behind: across is -50 to 50, and up is less than 0 ----
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const outline = (c, p) => { c.beginPath(); p.forEach((s, i) => s.length === 2 ? (i ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1])) : c.quadraticCurveTo(...s)); c.closePath(); };
  /** The left half, and its mirror. */
  function both(p) {
    const out = p.slice();
    for (let i = p.length - 1; i > 0; i--) { const s = p[i], q = p[i - 1], e = q.length === 2 ? q : [q[2], q[3]]; out.push(s.length === 2 ? [-e[0], e[1]] : [-s[0], s[1], -e[0], e[1]]); }
    return out;
  }
  const CARS = {
    sedan: { top: -64, body: [[-46, -10], [-49, -24], [-48, -40, -41, -44]], cabin: [[-41, -42], [-31, -61], [-28, -66, -20, -66], [0, -66]], glass: [[-34, -45], [-26.5, -59], [-24.5, -62, -20, -62], [0, -62]], light: [-47, -38, 19, 7.5, 3], bar: true, bump: -24, plate: [-11, -34, 22, 9] },
    suv: { top: -86, body: [[-47, -12], [-50, -28], [-50, -50, -45, -54]], cabin: [[-45, -50], [-38, -80], [-36, -87, -28, -87], [0, -87]], glass: [[-38, -55], [-32.5, -78], [-31, -82, -26, -82], [0, -82]], light: [-49, -52, 9, 19, 3.5], bump: -28, plate: [-11, -43, 22, 10], rails: true },
    pickup: { top: -88, body: [[-49, -14], [-51, -30], [-51, -54, -47, -56]], cabin: [[-39, -50], [-34, -82], [-32, -88, -25, -88], [0, -88]], glass: [[-33, -60], [-29, -79], [-27.5, -83, -23, -83], [0, -83]], light: [-50.5, -54, 8, 20, 2.5], bump: -24, plate: [-11, -22, 22, 8], gate: true },
  };
  function drawCar(c, kind, paint, x, y, wide) {
    const v = CARS[kind], k = wide / 100, dark = mix(paint, '#000000', 0.34), deep = mix(paint, '#000000', 0.55), lite = mix(paint, '#FFFFFF', 0.34);
    c.save(); c.translate(x, y); c.scale(k, k);
    let g = c.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.scale(1, 0.16); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); c.restore();
    c.fillStyle = '#14161B'; for (const side of [-43, 27]) { rr(c, side, -17, 16, 17, 4); c.fill(); }
    if (v.rails) { c.fillStyle = deep; for (const side of [-33, 29]) { rr(c, side, v.top - 2.6, 4, 6, 1.5); c.fill(); } }
    outline(c, both(v.cabin)); c.fillStyle = down(c, v.top, -40, lite, paint); c.fill();
    outline(c, both(v.glass)); c.fillStyle = down(c, v.top, -44, '#10151F', '#3A4658'); c.fill();
    c.save(); c.clip(); c.beginPath(); c.moveTo(4, v.top); c.lineTo(20, v.top); c.lineTo(2, -40); c.lineTo(-14, -40); c.closePath(); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.restore();
    const last = v.body[v.body.length - 1], top = last[3];
    g = c.createLinearGradient(0, top, 0, -8); g.addColorStop(0, mix(paint, '#FFFFFF', 0.16)); g.addColorStop(0.55, paint); g.addColorStop(1, dark);
    outline(c, both(v.body.concat([[0, top]]))); c.fillStyle = g; c.fill();
    c.beginPath(); c.moveTo(last[2] + 3, top + 1); c.lineTo(-last[2] - 3, top + 1); c.strokeStyle = 'rgba(255,255,255,.38)'; c.lineWidth = 1.2; c.lineCap = 'round'; c.stroke();
    if (v.gate) { rr(c, -40, -52, 80, 25, 3); c.strokeStyle = hex(deep, 0.55); c.stroke(); rr(c, -8, -50, 16, 4, 2); c.fillStyle = deep; c.fill(); }
    rr(c, -47, v.bump + 6, 94, 11, 4); c.fillStyle = deep; c.fill();
    const [a, b, lw, lh, lr] = v.light;
    for (const lx of [a, -a - lw]) { rr(c, lx, b, lw, lh, lr); c.fillStyle = down(c, b, b + lh, '#FF4D4D', '#C4101C'); c.fill(); rr(c, lx + lw * 0.22, b + lh * 0.18, lw * 0.56, lh * 0.22, 1); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); }
    if (v.bar) { rr(c, -28, -36, 56, 2.2, 1); c.fillStyle = '#C4101C'; c.fill(); }
    const [px, py, pw, ph] = v.plate; rr(c, px, py, pw, ph, 1.8); c.fillStyle = '#F4F6FA'; c.fill(); rr(c, px + 3, py + ph * 0.36, pw - 6, ph * 0.3, 1); c.fillStyle = '#5B6B8C'; c.fill();
    c.restore();
  }

  window.Scene = {
    still, moving,
    /** What doesn't change from one picture to the next, so it's only worked out once. */
    keep(w, h, s, o) { const { hz, k } = place(h, o); return { ...o, way: wayOf(w, h, o), near: nearHill(s, w, hz, k) }; },
    car(w, h, o) { const { k } = place(h, o), p = spot(wayOf(w, h, o), 54 * k); return { x: p[0] + p[2] * 0.5, y: p[1], wide: p[2] * 0.9 }; },
  };
})();
