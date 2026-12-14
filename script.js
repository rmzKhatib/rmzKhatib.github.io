(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TZ = 'America/Toronto';

  /* ---------- Name: letters rise in on load ---------- */
  const nameEl = document.querySelector('[data-split]');
  if (nameEl) {
    const text = nameEl.textContent;
    nameEl.setAttribute('aria-label', text);
    nameEl.textContent = '';
    [...text].forEach((ch, i) => {
      const outer = document.createElement('span');
      outer.className = 'char';
      outer.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span');
      inner.textContent = ch === ' ' ? ' ' : ch;
      inner.style.transitionDelay = `${i * 28}ms`;
      outer.appendChild(inner);
      nameEl.appendChild(outer);
    });
  }
  requestAnimationFrame(() => document.documentElement.classList.add('loaded'));

  /* ---------- Live Waterloo clock ---------- */
  const clockEl = document.querySelector('[data-clock]');
  const clockFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
  });
  const tickClock = () => {
    if (clockEl) clockEl.textContent = clockFmt.format(new Date()).replace(/\./g, '');
  };
  tickClock();
  setInterval(tickClock, 1000);

  /* ---------- Scroll progress hairline ---------- */
  const bar = document.querySelector('.progress');
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    document.documentElement.style.setProperty('--sy', scrollY);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Section labels decode like a terminal ---------- */
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>_-+=';
  const scramble = (el) => {
    const target = el.dataset.text;
    const frames = 18;
    let frame = 0;
    const step = () => {
      const settled = Math.floor((frame / frames) * target.length);
      el.textContent = [...target].map((c, i) =>
        i < settled || c === ' ' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]
      ).join('');
      if (frame++ < frames) setTimeout(step, 32);
      else el.textContent = target;
    };
    step();
  };

  /* ---------- Count-up numbers ---------- */
  const countUp = (el) => {
    const end = Number(el.dataset.count);
    const start = performance.now();
    const dur = 1100;
    const frame = (t) => {
      const p = Math.min((t - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = `${Math.round(end * eased)}%`;
      if (p < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  /* ---------- Reveal on scroll ---------- */
  const revealTargets = document.querySelectorAll(
    '.lede, .links, section > p, .entry, .facts > div, .awards li, .day'
  );
  revealTargets.forEach((el) => el.classList.add('reveal'));
  document.querySelectorAll('.facts > div, .awards li').forEach((el) => {
    const i = [...el.parentNode.children].indexOf(el);
    el.style.transitionDelay = `${i * 70}ms`;
  });

  const labels = document.querySelectorAll('h2');
  labels.forEach((h) => { h.dataset.text = h.textContent; });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      io.unobserve(el);
      el.classList.add('in');
      if (reduceMotion) return;
      if (el.tagName === 'H2') scramble(el);
      if (el.dataset.count) countUp(el);
    });
  }, { rootMargin: '0px 0px -8% 0px' });

  [...revealTargets, ...labels, ...document.querySelectorAll('[data-count]')]
    .forEach((el) => io.observe(el));

  /* ---------- Today's prayer times in Waterloo ----------
     Standard solar-position method (same family as the app),
     ISNA angles: Fajr 15°, Isha 15°, standard Asr. */
  const day = document.querySelector('[data-day]');
  if (day) {
    const LAT = 43.4643;
    const LNG = -80.5204;
    const rad = (d) => (d * Math.PI) / 180;
    const deg = (r) => (r * 180) / Math.PI;
    const fixHour = (h) => ((h % 24) + 24) % 24;
    const fixAngle = (a) => ((a % 360) + 360) % 360;

    const partsFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const torontoParts = (date) => Object.fromEntries(
      partsFmt.formatToParts(date).map((p) => [p.type, p.value])
    );
    const timeFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true,
    });
    const fmtTime = (d) => timeFmt.format(d).replace(/\./g, '').replace(' ', ' ');

    const compute = (now) => {
      const p = torontoParts(now);
      const base = Date.UTC(+p.year, +p.month - 1, +p.day);
      const d = (base + 12 * 3600e3) / 86400e3 + 2440587.5 - 2451545.0;

      const g = fixAngle(357.529 + 0.98560028 * d);
      const q = fixAngle(280.459 + 0.98564736 * d);
      const L = fixAngle(q + 1.915 * Math.sin(rad(g)) + 0.02 * Math.sin(rad(2 * g)));
      const e = 23.439 - 0.00000036 * d;
      const RA = fixHour(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15);
      const decl = deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L))));
      const eqt = q / 15 - RA;

      const noon = fixHour(12 - LNG / 15 - eqt); // UTC hours
      const hourAngle = (angle) => deg(Math.acos(
        (-Math.sin(rad(angle)) - Math.sin(rad(decl)) * Math.sin(rad(LAT))) /
        (Math.cos(rad(decl)) * Math.cos(rad(LAT)))
      )) / 15;
      const asrAngle = -deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(LAT - decl))))));

      const at = (h) => new Date(base + h * 3600e3);
      return [
        ['Fajr', at(noon - hourAngle(15))],
        ['Sunrise', at(noon - hourAngle(0.833))],
        ['Dhuhr', at(noon + 2 / 60)],
        ['Asr', at(noon + hourAngle(asrAngle))],
        ['Maghrib', at(noon + hourAngle(0.833))],
        ['Isha', at(noon + hourAngle(15))],
      ];
    };

    const pctOfDay = (date) => {
      const p = torontoParts(date);
      return ((+p.hour * 60 + +p.minute) / 1440) * 100;
    };

    const track = day.querySelector('[data-day-track]');
    const nowEl = day.querySelector('[data-day-now]');
    const nextEl = day.querySelector('[data-day-next]');
    let builtFor = '';

    const build = (times) => {
      track.querySelectorAll('.tick, .night').forEach((n) => n.remove());
      const sunrise = pctOfDay(times[1][1]);
      const sunset = pctOfDay(times[4][1]);
      [[0, sunrise], [sunset, 100]].forEach(([a, b]) => {
        const n = document.createElement('div');
        n.className = a === 0 ? 'night night-l' : 'night night-r';
        n.style.left = `${a}%`;
        n.style.width = `${b - a}%`;
        track.appendChild(n);
      });
      times.forEach(([name, t], i) => {
        const tick = document.createElement('div');
        tick.className = `tick ${i % 2 ? 'below' : 'above'}`;
        const x = pctOfDay(t);
        tick.style.left = `${x}%`;
        if (x < 6) tick.classList.add('edge-l');
        if (x > 94) tick.classList.add('edge-r');
        tick.style.transitionDelay = `${200 + i * 90}ms`;
        tick.innerHTML = `<span>${name}<b>${fmtTime(t)}</b></span>`;
        track.appendChild(tick);
      });
    };

    const update = () => {
      const now = new Date();
      const p = torontoParts(now);
      const key = `${p.year}-${p.month}-${p.day}`;
      const times = compute(now);
      if (key !== builtFor) { build(times); builtFor = key; }

      nowEl.style.left = `${pctOfDay(now)}%`;

      const next = times.find(([name, t]) => t > now && name !== 'Sunrise');
      if (next) {
        const mins = Math.round((next[1] - now) / 60000);
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        nextEl.textContent = `${next[0]} in ${h ? `${h} h ` : ''}${m} min`;
      } else {
        nextEl.textContent = 'Isha has started';
      }
    };

    day.hidden = false;
    update();
    setInterval(update, 30000);
  }

  /* ---------- Photo peek on hover (desktop) ----------
     Add data-photo="assets/photos/x.jpg" to any element. */
  const peek = document.querySelector('[data-peek]');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (peek && finePointer) {
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const loop = () => {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      peek.style.translate = `${x}px ${y}px`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    document.querySelectorAll('[data-photo]').forEach((el) => {
      el.classList.add('has-photo');
      el.addEventListener('pointerenter', (e) => {
        peek.src = el.dataset.photo;
        x = tx = e.clientX + 24;
        y = ty = e.clientY - 120;
        peek.style.translate = `${x}px ${y}px`;
        peek.classList.add('show');
      });
      el.addEventListener('pointermove', (e) => {
        tx = e.clientX + 24;
        ty = e.clientY - 120;
        if (!raf) raf = requestAnimationFrame(loop);
      });
      el.addEventListener('pointerleave', () => peek.classList.remove('show'));
    });
  }

  /* ---------- Side photos: slide in from the edge, then leave ---------- */
  const sides = [...document.querySelectorAll('[data-side]')];
  if (sides.length) {
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const wide = window.matchMedia('(min-width: 1240px)');

    const updateSides = () => {
      const vh = innerHeight;
      sides.forEach((fig) => {
        const inner = fig.firstElementChild;
        const img = fig.querySelector('img');
        if (reduceMotion) { inner.style.opacity = 1; return; }

        const sec = fig.closest('section');
        const r = sec.getBoundingClientRect();
        const span = vh + Math.max(r.height, 520);
        const p = clamp((vh - r.top) / span);

        const dir = fig.classList.contains('side-left') ? -1 : 1;
        const amp = wide.matches ? 140 : 48;
        const enter = ease(clamp(p / 0.28));
        const leave = ease(clamp((p - 0.72) / 0.28));

        const x = dir * amp * (1 - enter) + dir * amp * 0.6 * leave;
        const y = -60 * leave;
        const rot = dir * 7 * (1 - enter) - dir * 4 * leave;
        const op = enter * (1 - leave);

        inner.style.opacity = op.toFixed(3);
        inner.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        img.style.transform = `scale(${(1.18 - 0.12 * p).toFixed(3)}) translateY(${((0.5 - p) * 24).toFixed(1)}px)`;
      });
    };

    let ticking = false;
    const queue = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { updateSides(); ticking = false; });
    };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    updateSides();
  }

  /* ---------- Background: a starfield that breathes ----------
     Every dot twinkles on its own slow cycle, the whole field pulses gently,
     dots near the pointer are pushed outward and warm toward the accent,
     and every so often a shooting star crosses the sky. */
  const canvas = document.querySelector('.dots');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const GAP = 26;
    const REACH = 150;
    const PUSH = 14;
    const PARALLAX = 0.5; // the sky scrolls at half the speed of the page
    const cursorOn = finePointer && !reduceMotion;
    const live = !reduceMotion;
    let dots = [];
    let w = 0, h = 0, dpr = 1;
    let mx = -9999, my = -9999, cx = -9999, cy = -9999;
    let colors = {};
    let stars = [];
    let nextStar = 0;
    let last = 0;

    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      const hex = (v) => {
        const m = v.trim().replace('#', '');
        return [0, 2, 4].map((k) => parseInt(m.slice(k, k + 2), 16));
      };
      colors = {
        base: hex(cs.getPropertyValue('--muted')),
        hot: hex(cs.getPropertyValue('--accent')),
        star: hex(cs.getPropertyValue('--text')),
      };
    };

    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const rows = Math.ceil(h / GAP) + 1;
      for (let row = 0; row < rows; row++) {
        for (let col = 0, x = GAP / 2; x < w; x += GAP, col++) {
          dots.push({ x, row, col, baseY: row * GAP + GAP / 2, ox: 0, oy: 0 });
        }
      }
      readColors();
      if (!live) frame(0);
    };

    const scheduleStar = (now) => { nextStar = now + 14000 + Math.random() * 16000; };

    const spawnStar = () => {
      const fromLeft = Math.random() < 0.5;
      const angle = (18 + Math.random() * 20) * (Math.PI / 180);
      const speed = 0.9 + Math.random() * 0.5; // px per ms
      stars.push({
        x: fromLeft ? Math.random() * w * 0.5 : w * 0.5 + Math.random() * w * 0.5,
        y: Math.random() * h * 0.35,
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
        vy: Math.sin(angle) * speed,
        len: 120 + Math.random() * 110,
        age: 0,
        life: 900 + Math.random() * 500,
      });
    };

    /* ----- Rarer visitors: asteroids (every minute or two) and comets (every few minutes) ----- */
    const demo = new URLSearchParams(location.search).has('sky'); // ?sky shows them right away
    let rocks = [];
    let comets = [];
    let nextRock = 0;
    let nextComet = 0;
    const scheduleRock = (now) => { nextRock = now + 70000 + Math.random() * 70000; };
    const scheduleComet = (now) => { nextComet = now + 240000 + Math.random() * 180000; };

    const spawnRock = () => {
      const fromLeft = Math.random() < 0.5;
      const r = 6 + Math.random() * 6;
      const pts = [];
      const n = 9 + ((Math.random() * 4) | 0);
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        pts.push([Math.cos(ang) * r * (0.68 + Math.random() * 0.42), Math.sin(ang) * r * (0.68 + Math.random() * 0.42)]);
      }
      const craters = [0, 1, 2].map(() => [
        (Math.random() - 0.5) * r * 0.9, (Math.random() - 0.5) * r * 0.9, r * (0.12 + Math.random() * 0.14),
      ]);
      const speed = 0.06 + Math.random() * 0.04;
      const slope = (Math.random() - 0.5) * 0.35;
      rocks.push({
        x: fromLeft ? -30 : w + 30,
        y: h * (0.12 + Math.random() * 0.6),
        vx: fromLeft ? speed : -speed,
        vy: speed * slope,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (0.0004 + Math.random() * 0.0008),
        pts, craters, r,
      });
    };

    const drawRocks = (dt) => {
      const [sr, sg, sb] = colors.star;
      const [br, bg, bb] = colors.base;
      rocks = rocks.filter((k) => k.x > -60 && k.x < w + 60 && k.y > -200 && k.y < h + 200);
      for (const k of rocks) {
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.rot += k.spin * dt;
        const edge = Math.min(k.x + 30, w + 30 - k.x) / 120;
        const fade = Math.max(0, Math.min(1, edge));
        ctx.save();
        ctx.translate(k.x, k.y);
        ctx.rotate(k.rot);
        ctx.beginPath();
        k.pts.forEach(([px, py], idx) => (idx ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = `rgba(${br},${bg},${bb},${0.55 * fade})`;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = `rgba(${sr},${sg},${sb},${0.22 * fade})`;
        ctx.beginPath();
        ctx.arc(-k.r * 0.35, -k.r * 0.35, k.r * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(0,0,0,${0.25 * fade})`;
        for (const [qx, qy, qr] of k.craters) {
          ctx.beginPath();
          ctx.arc(qx, qy, qr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        ctx.strokeStyle = `rgba(${sr},${sg},${sb},${0.35 * fade})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();
      }
    };

    const spawnComet = () => {
      const fromLeft = Math.random() < 0.5;
      const angle = (12 + Math.random() * 16) * (Math.PI / 180);
      const speed = 0.06 + Math.random() * 0.03;
      comets.push({
        x: fromLeft ? -40 : w + 40,
        y: h * (0.05 + Math.random() * 0.3),
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
        vy: Math.sin(angle) * speed,
        len: 240 + Math.random() * 140,
        dust: [],
        age: 0,
      });
    };

    const drawComets = (dt) => {
      const [sr, sg, sb] = colors.star;
      const [hr, hg, hb] = colors.hot;
      comets = comets.filter((c) => c.x > -c.len - 60 && c.x < w + c.len + 60 && c.y < h + c.len);
      for (const c of comets) {
        c.age += dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const sp = Math.hypot(c.vx, c.vy);
        const ux = -c.vx / sp, uy = -c.vy / sp; // tail direction
        const nx = -uy, ny = ux;
        const fade = Math.min(1, c.age / 1500);

        // dust tail: wide, warm, slightly bent
        const ex = c.x + ux * c.len, ey = c.y + uy * c.len + c.len * 0.08;
        let g = ctx.createLinearGradient(c.x, c.y, ex, ey);
        g.addColorStop(0, `rgba(${hr},${hg},${hb},${0.35 * fade})`);
        g.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(c.x + nx * 3, c.y + ny * 3);
        ctx.quadraticCurveTo(c.x + ux * c.len * 0.5 + nx * 14, c.y + uy * c.len * 0.5 + ny * 14 + c.len * 0.02, ex + nx * 26, ey + ny * 26);
        ctx.lineTo(ex - nx * 18, ey - ny * 18);
        ctx.quadraticCurveTo(c.x + ux * c.len * 0.5 - nx * 6, c.y + uy * c.len * 0.5 - ny * 6, c.x - nx * 3, c.y - ny * 3);
        ctx.closePath();
        ctx.fill();

        // ion tail: thin, straight, cool blue
        const ix = c.x + ux * c.len * 1.25, iy = c.y + uy * c.len * 1.25;
        g = ctx.createLinearGradient(c.x, c.y, ix, iy);
        g.addColorStop(0, `rgba(150,180,255,${0.55 * fade})`);
        g.addColorStop(1, 'rgba(150,180,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(ix, iy);
        ctx.stroke();

        // shed dust specks
        if (Math.random() < dt / 40) {
          c.dust.push({
            x: c.x, y: c.y,
            vx: ux * 0.02 + (Math.random() - 0.5) * 0.02,
            vy: uy * 0.02 + (Math.random() - 0.5) * 0.02,
            life: 2500 + Math.random() * 1500, age: 0,
          });
        }
        c.dust = c.dust.filter((d) => d.age < d.life);
        for (const d of c.dust) {
          d.age += dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          ctx.fillStyle = `rgba(${sr},${sg},${sb},${0.6 * (1 - d.age / d.life) * fade})`;
          ctx.fillRect(d.x, d.y, 1.2, 1.2);
        }

        // glowing coma and bright nucleus
        g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 22);
        g.addColorStop(0, `rgba(${sr},${sg},${sb},${0.55 * fade})`);
        g.addColorStop(0.35, `rgba(150,180,255,${0.18 * fade})`);
        g.addColorStop(1, 'rgba(150,180,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${sr},${sg},${sb},${fade})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawStars = (dt) => {
      const [sr, sg, sb] = colors.star;
      stars = stars.filter((st) => st.age < st.life);
      for (const st of stars) {
        st.age += dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        const p = st.age / st.life;
        const fade = Math.sin(Math.PI * Math.min(p, 1)); // in, then out
        const sp = Math.hypot(st.vx, st.vy);
        const tx = st.x - (st.vx / sp) * st.len;
        const ty = st.y - (st.vy / sp) * st.len;
        const grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
        grad.addColorStop(0, `rgba(${sr},${sg},${sb},${0.9 * fade})`);
        grad.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = `rgba(${sr},${sg},${sb},${fade})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Each star's character comes from its position in the sky, so it keeps
    // the same twinkle as it scrolls past.
    const rand = (a, b, k) => {
      const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
      return v - Math.floor(v);
    };

    let lastShift = 0;

    const frame = (now) => {
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      const t = now / 1000;
      ctx.clearRect(0, 0, w, h);

      cx += (mx - cx) * 0.2;
      cy += (my - cy) * 0.2;
      const [br, bg, bb] = colors.base;
      const [hr, hg, hb] = colors.hot;
      const breath = live ? 1 + 0.18 * Math.sin(t * (Math.PI * 2 / 9)) : 1;
      const shift = scrollY * PARALLAX;
      const rowShift = Math.floor(shift / GAP);
      const off = shift - rowShift * GAP;
      const dShift = shift - lastShift;
      lastShift = shift;

      for (const d of dots) {
        const wr = d.row + rowShift;
        const bright = rand(d.col, wr, 1) < 0.06;
        const amp = bright ? 0.38 : 0.1;
        const size = bright ? 1.25 : 0.9;
        const phase = rand(d.col, wr, 2) * Math.PI * 2;
        const speed = 0.4 + rand(d.col, wr, 3) * 1.1;
        const y = d.baseY - off;

        let k = 0, tx = 0, ty = 0;
        if (cursorOn) {
          const dx = d.x - cx, dy = y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < REACH) {
            k = 1 - dist / REACH;
            k *= k;
            const f = (PUSH * k) / (dist || 1);
            tx = dx * f; ty = dy * f;
          }
          d.ox += (tx - d.ox) * 0.18;
          d.oy += (ty - d.oy) * 0.18;
        }
        const tw = live ? 0.5 + 0.5 * Math.sin(t * speed + phase) : 0.5;
        const a = Math.min(1, (0.12 + amp * tw) * breath + k * 0.75);
        const r = size + amp * tw * 1.2 + k * 1.6;
        const c = [br + (hr - br) * k, bg + (hg - bg) * k, bb + (hb - bb) * k].map(Math.round);
        ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a})`;
        ctx.beginPath();
        ctx.arc(d.x + d.ox, y + d.oy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (live) {
        if (!nextStar) scheduleStar(now - 9000); // first one comes a bit sooner
        if (now > nextStar) { spawnStar(); scheduleStar(now); }
        if (!nextRock) { if (demo) nextRock = now + 800; else scheduleRock(now - 30000); }
        if (!nextComet) { if (demo) nextComet = now + 2500; else scheduleComet(now - 90000); }
        if (now > nextRock) { if (!comets.length || demo) spawnRock(); scheduleRock(now); }
        if (now > nextComet) { spawnComet(); scheduleComet(now); }

        for (const st of stars) st.y -= dShift;
        for (const k of rocks) k.y -= dShift;
        for (const c of comets) {
          c.y -= dShift;
          for (const d of c.dust) d.y -= dShift;
        }
        drawComets(dt);
        drawRocks(dt);
        drawStars(dt);
        requestAnimationFrame(frame);
      }
    };

    if (cursorOn) {
      addEventListener('pointermove', (e) => {
        mx = e.clientX; my = e.clientY;
        if (cx < -9000) { cx = mx; cy = my; }
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { mx = my = cx = cy = -9999; });
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        const now = performance.now();
        last = 0;
        scheduleStar(now);
        if (nextRock < now) scheduleRock(now);
        if (nextComet < now) scheduleComet(now);
      }
    });
    addEventListener('resize', resize);
    if (!live) addEventListener('scroll', () => frame(0), { passive: true });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColors(); if (!live) frame(0); });
    resize();
    if (live) requestAnimationFrame(frame);
  }
})();
