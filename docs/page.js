// The page's landscapes, the drive at the top, the looks to pick from, and what's new, from GitHub.
(function () {
  const root = document.documentElement, $ = q => document.querySelector(q), all = q => [...document.querySelectorAll(q)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const CAR = ['suv', '#F4F6FA'];
  const now = () => ({ id: root.dataset.look, tone: root.dataset.tone, look: LOOKS[root.dataset.look] });
  const scene = () => now().look[root.dataset.tone];

  // ---- Landscapes. A canvas is as sharp as the screen, up to twice, and its picture's in dp like the app's. ----
  function fit(canvas, tall) {
    const w = canvas.clientWidth, h = canvas.clientHeight, sharp = Math.min(devicePixelRatio || 1, 2), size = h / tall;
    if (!w || !h) return null;
    canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
    const c = canvas.getContext('2d');
    c.setTransform(sharp * size, 0, 0, sharp * size, 0, 0);
    return { c, w: w / size, h: tall, size };
  }
  const hero = $('.hero'), land = $('.land'), lane = $('.lane'), sign = $('.sign');
  let view = null;
  function heroPlan() {
    const w = hero.clientWidth, h = hero.clientHeight, s = scene();
    // The hills start under the words, however short the window is.
    const under = (least, gap) => Math.min(0.8, Math.max(least, ($('.facts').getBoundingClientRect().bottom - hero.getBoundingClientRect().top + gap) / h));
    // Until there's room beside the words, the sun sits higher up, next to the title.
    if (w >= 1000) return { tall: 474, o: { horizon: under(0.71, 56), road: 0.535, sun: [0.6, s.moon || w < 1280 ? 0.32 : 0.62], clouds: [[0.66, 0.2, 0.8, 0.8], [0.52, 0.42, 0.5, 0.6], [0.95, 0.52, 0.9, 0.7]] } };
    if (w >= 640) return { tall: h / 1.25, o: { horizon: under(0.62, 90), sun: [0.86, 0.72] } };
    return { tall: h, o: { horizon: under(0.6, 84), sun: s.moon ? [0.7, 0.86] : [0.83, 0.955], stops: [0, 0.66, 1], clouds: [[0.99, 0.985, 0.6, 0.7], [0.16, 0.945, 0.7, 0.75]] } };
  }
  function drawHero() {
    const { tall, o } = heroPlan(), a = fit(land, tall), s = scene();
    if (!a) return;
    Scene.still(a.c, a.w, a.h, s, o);
    const b = fit(lane, tall);
    view = { ...b, s, o: { ...Scene.keep(b.w, b.h, s, o), car: CAR } };
    const car = Scene.car(b.w, b.h, o);
    sign.style.left = car.x * b.size + 'px';
    sign.style.top = (car.y - car.wide * 0.9) * b.size - 14 + 'px';
    drawLane();
  }
  function drawLane() {
    if (!view) return;
    view.c.clearRect(0, 0, view.w, view.h);
    Scene.moving(view.c, view.w, view.h, view.s, { ...view.o, now: trip.air, moved: trip.road + 0.35 });
  }
  function drawRest() {
    const v = $('.view'), a = fit(v, 474);
    if (a) {
      const wide = v.clientWidth >= 1000, o = wide ? { horizon: 0.66, road: 0.5, sun: [0.46, scene().moon ? 0.28 : 0.6], clouds: [[0.55, 0.2, 0.9, 0.8], [0.38, 0.5, 0.5, 0.6]] } : { horizon: 0.5, sun: [0.84, 0.25], clouds: [] };
      Scene.still(a.c, a.w, a.h, scene(), o);
      Scene.moving(a.c, a.w, a.h, scene(), { ...o, now: 3, moved: 0.35, car: wide ? CAR : null });
    }
    const n = $('.night'), b = fit(n, n.clientWidth >= 1000 ? 474 : 560), s = now().look.dark;
    if (b) {
      const wide = n.clientWidth >= 1000, o = { horizon: 0.66, road: wide ? 0.5 : 0, sun: wide ? [0.84, s.moon ? 0.5 : 0.8] : [0.83, 0.94] };
      Scene.still(b.c, b.w, b.h, s, o);
      Scene.moving(b.c, b.w, b.h, s, { ...o, now: 3, moved: 0.35, car: CAR });
    }
  }

  // ---- The drive: an order's accepted, the miles count up, and it's logged ----
  const trip = { road: 0, air: 3, start: 0, before: 0, seen: true };
  const words = $('.state b'), number = $('.number b');
  const LONG = 6500, MILES = 12.8;
  function play() { trip.start = performance.now() + 900; sign.classList.remove('done'); }
  function tick(t) {
    requestAnimationFrame(tick);
    if (!trip.seen || document.hidden || t - trip.before < 30) return;
    const step = Math.min(t - trip.before, 200) / 1000, part = (t - trip.start) / LONG, driving = part > 0 && part < 1;
    trip.before = t;
    if (part < 1.2) {
      const go = Math.max(0, Math.min(1, part)), eased = go < 0.5 ? 2 * go * go : 1 - 2 * (1 - go) * (1 - go);
      words.textContent = part <= 0 ? 'Order accepted' : part < 1 ? 'Counting' : '$9.73 to deduct';
      number.textContent = (MILES * eased).toFixed(1);
      sign.classList.toggle('done', part >= 1);
      if (driving) trip.road += step * 2.6 * Math.min(1, Math.min(part, 1 - part) * 9);
    }
    const air = view && (view.s.petals || view.s.snow || view.s.sparkles);
    if (air) trip.air += step;
    if (air || driving) drawLane();
  }

  // ---- Looks ----
  const file = (shot, id, tone) => `img/${shot}-${id}-${tone}.webp`;
  function show(id, tone) {
    root.dataset.look = id; root.dataset.tone = tone;
    all('img[data-shot]').forEach(i => { i.src = file(i.dataset.shot, id, tone); });
    all('.tile').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
    all('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tone === tone));
    $('.which b').textContent = LOOKS[id].name; $('.which span').textContent = LOOKS[id].line;
    $('meta[name="theme-color"]').content = scene().sky[0];
    $('.name img').src = `icons/${LOOKS[id].icon}.svg`;
    drawHero(); drawRest();
  }
  /** Gets the pictures first, so nothing's blank, then spreads the new look out from what was tapped. */
  async function pick(id, tone, from) {
    if (id === root.dataset.look && tone === root.dataset.tone) return;
    const near = all('img[data-shot]').filter(i => i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().bottom > 0 && i.clientWidth);
    await Promise.race([Promise.all(near.map(i => { const p = new Image(); p.src = file(i.dataset.shot, id, tone); return p.decode().catch(() => {}); })), new Promise(r => setTimeout(r, 1500))]);
    if (!document.startViewTransition || calm.matches) return show(id, tone);
    const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    root.style.setProperty('--x', x + 'px'); root.style.setProperty('--y', y + 'px');
    root.style.setProperty('--far', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
    document.startViewTransition(() => { show(id, tone); drawTiles(); });
  }
  const tiles = $('.tiles');
  for (const id in LOOKS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tile'; b.dataset.id = id; b.title = LOOKS[id].name;
    b.setAttribute('aria-label', LOOKS[id].name);
    b.append(document.createElement('canvas'));
    b.onclick = () => pick(id, root.dataset.tone, b);
    tiles.append(b);
  }
  function drawTiles() {
    all('.tile').forEach(b => {
      const a = fit(b.firstChild, 118), s = LOOKS[b.dataset.id][root.dataset.tone], o = { horizon: 0.6, k: 0.3 };
      if (!a) return;
      // The road's as thin as the hills are small.
      const c = a.c; Scene.still(c, a.w, a.h, s, o); Scene.moving(c, a.w, a.h, s, { ...o, now: 3, moved: 0.35, car: CAR });
    });
  }
  all('.seg button').forEach(b => { b.onclick = () => pick(root.dataset.look, b.dataset.tone, b); });
  let own = /[?&]look=[a-z]+-/.test(location.search);
  all('.seg button').forEach(b => b.addEventListener('click', () => { own = true; }));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => { if (!own) { show(root.dataset.look, e.matches ? 'dark' : 'light'); drawTiles(); } });

  // ---- What's new. The page has the words it was made with, and GitHub has the newest. ----
  const LATEST = 'https://api.github.com/repos/Jitterzz/odo-updates/releases?per_page=20';
  const el = (tag, text, name) => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; };
  const list = notes => { const ul = el('ul'); notes.split('\n').map(l => l.replace(/^[-*•]\s*/, '').trim()).filter(Boolean).forEach(l => { const li = el('li', l); li.prepend($('#check').content.cloneNode(true)); ul.append(li); }); return ul; };
  const day = t => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  fetch(LATEST).then(r => r.ok ? r.json() : Promise.reject()).then(found => {
    const out = found.filter(r => !r.draft && !r.prerelease && r.assets.some(a => a.name === 'Odo.apk'));
    if (!out.length) return;
    const [first, ...rest] = out, apk = first.assets.find(a => a.name === 'Odo.apk');
    $('.facts').textContent = `Free, for Android 8 and newer, ${(apk.size / 1e6).toFixed(1)} MB`;
    $('#new h2').textContent = `What’s new in ${first.name}`;
    $('#new .when').textContent = `Out ${day(first.published_at)}. Already have it? Open Settings in Odo and tap Check for updates.`;
    if (first.body) $('#new .changes ul').replaceWith(list(first.body));
    const older = $('#new .older');
    older.hidden = !rest.length;
    older.querySelectorAll('h3, ul').forEach(e => e.remove());
    rest.forEach(r => { older.append(el('h3', `${r.name}, ${day(r.published_at)}`)); if (r.body) older.append(list(r.body)); });
  }).catch(() => {});

  // ---- The rest ----
  // The bar at the bottom of a phone is there while neither of the page's own download buttons is.
  const up = new Set(), watch = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? up.add(e.target) : up.delete(e.target)); $('.dock').classList.toggle('up', !up.size && scrollY > 200); });
  watch.observe($('#get')); watch.observe($('.close .btn'));
  new IntersectionObserver(es => { trip.seen = es[0].isIntersecting; }).observe(hero);
  // A phone's address bar comes and goes without the pictures changing size, so only a real change draws them again.
  const size = () => [innerWidth, hero.clientWidth, hero.clientHeight].join();
  let wait = 0, was = size();
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (size() !== was) { was = size(); drawHero(); drawRest(); drawTiles(); } }, 120); });
  document.fonts.ready.then(drawHero);
  sign.onclick = play;
  show(root.dataset.look, root.dataset.tone); drawTiles();
  sign.hidden = false;
  if (calm.matches) { number.textContent = '12.8'; words.textContent = '$9.73 to deduct'; sign.classList.add('done'); } else { play(); requestAnimationFrame(tick); }
})();
