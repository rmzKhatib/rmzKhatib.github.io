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
    '.lede, .links, section > p, .entry, .facts > div, .day'
  );
  revealTargets.forEach((el) => el.classList.add('reveal'));
  document.querySelectorAll('.facts > div').forEach((el, i) => {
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
})();
