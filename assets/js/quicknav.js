(() => {
  const WA_NUM = '919054935136';
  const SECTIONS = [
    { id: 'top',        num: '01', label: 'Home',         sub: 'Gifts that carry your brand', dark: false },
    { id: 'collection', num: '02', label: 'Collection',   sub: 'Spin the 3D showcase',        dark: false },
    { id: 'occasions',  num: '03', label: 'Occasions',    sub: 'Gift for every moment',       dark: false },
    { id: 'catalogue',  num: '04', label: 'Catalogue',    sub: '8,000+ curated gifts',        dark: false },
    { id: 'journey',    num: '05', label: 'How it works', sub: '4-step fulfilment flow',      dark: false },
    { id: 'craft',      num: '06', label: 'Branding',     sub: '5 in-house craft finishes',   dark: true  },
    { id: 'brief',      num: '07', label: '30s Brief',    sub: 'Plan your gifting fast',      dark: false },
    { id: 'clients',    num: '08', label: 'Clients',      sub: 'Trusted pharma & enterprises',dark: false },
    { id: 'about',      num: '09', label: 'Our Story',    sub: 'Quality, craft & trust',      dark: true  },
    { id: 'faq',        num: '10', label: 'B2B FAQ',      sub: 'MOQ, GST, samples & art',     dark: false },
    { id: 'contact',    num: '11', label: 'Contact',      sub: 'Mumbai studio & contact',       dark: false }
  ];

  const rail     = document.getElementById('spqn');
  const shell    = document.getElementById('spqnShell');
  const track    = document.getElementById('spqnTrack');
  const orbEl    = document.getElementById('spqnOrb');
  const pctEl    = document.getElementById('spqnPct');
  const bfEl     = document.getElementById('spqn-bf');
  const bfImg    = document.getElementById('spqnBfImg');
  const scrubHud = document.getElementById('spqn-scrub-hud');
  const scrubNum = document.getElementById('spqnSNum');
  const scrubLbl = document.getElementById('spqnSLbl');
  const scrubPct = document.getElementById('spqnSPct');
  const toast    = document.getElementById('spqn-toast');
  const tNum     = document.getElementById('spqnTNum');
  const tLbl     = document.getElementById('spqnTLbl');
  const tSub     = document.getElementById('spqnTSub');
  const fx       = document.getElementById('spqn-fx');
  const waBtn    = document.getElementById('spqn-wa');
  const sndBtn   = document.getElementById('spqn-snd');
  const sndOn    = document.getElementById('spqnSndOn');
  const sndOff   = document.getElementById('spqnSndOff');
  const sndTip   = document.getElementById('spqnSndTip');
  const topBtn   = document.getElementById('spqn-top');
  const navMenuBtn = document.getElementById('navMenuBtn');
  const navSecMenu = document.getElementById('navSecMenu');
  const navSecList = document.getElementById('navSecList');
  const navSecPct  = document.getElementById('navSecPct');
  const navTopBtn  = document.getElementById('navTopBtn');
  const topNavEl   = document.querySelector('nav');

  if (!rail || !track) return;

  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePtr = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const bfSrc = 'assets/img/butterfly.webp?v=20261218';
  if (bfImg) { bfImg.loading = 'lazy'; bfImg.decoding = 'async'; bfImg.src = bfSrc; }
  const spcBfImg = document.getElementById('spcBfImg');
  if (spcBfImg) { spcBfImg.loading = 'lazy'; spcBfImg.decoding = 'async'; spcBfImg.src = bfSrc; }

  const items = SECTIONS.map(s => ({ ...s, el: document.getElementById(s.id) })).filter(s => s.el);
  if (!items.length) return;

  // Build sculpted button-style nodes (zero vertical line)
  const btns = items.map((item, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'spqn-btn' + (idx === 0 ? ' is-active' : '');
    b.dataset.idx = idx;
    b.setAttribute('aria-label', `Jump to ${item.label}`);
    b.innerHTML =
      `<span class="spqn-dot" aria-hidden="true"></span>` +
      `<span class="spqn-tip" aria-hidden="true">` +
        `<span class="spqn-idx">${item.num}</span>` +
        `<span class="spqn-txt">` +
          `<span class="spqn-lbl" data-orig="${item.label}">${item.label}</span>` +
          `<span class="spqn-sub">${item.sub}</span>` +
        `</span>` +
      `</span>`;
    track.appendChild(b);
    return b;
  });

  function closeNavMenu(restoreFocus = false) {
    if (!navSecMenu || !navMenuBtn || navSecMenu.hidden) return;
    navSecMenu.hidden = true;
    navMenuBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) navMenuBtn.focus();
  }

  const navSecBtns = navSecList ? items.map((item, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-sec-item' + (idx === 0 ? ' is-active' : '');
    b.dataset.idx = idx;
    const nSpan = document.createElement('span');
    nSpan.textContent = item.num;
    const lSpan = document.createElement('span');
    lSpan.textContent = item.label;
    b.append(nSpan, lSpan);
    b.addEventListener('click', () => {
      closeNavMenu(false);
      playTone('click', idx);
      smoothJumpTo(idx);
    });
    navSecList.appendChild(b);
    return b;
  }) : [];

  if (navMenuBtn && navSecMenu) {
    navMenuBtn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = navSecMenu.hidden;
      navSecMenu.hidden = !willOpen;
      navMenuBtn.setAttribute('aria-expanded', String(willOpen));
      playTone('tick', willOpen ? 5 : 2);
    });
    document.addEventListener('pointerdown', e => {
      if (!navSecMenu.hidden && topNavEl && !topNavEl.contains(e.target)) {
        closeNavMenu(false);
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !navSecMenu.hidden) {
        closeNavMenu(true);
      }
    });
  }

  if (navTopBtn) {
    navTopBtn.addEventListener('click', () => {
      closeNavMenu(false);
      playTone('click', 8);
      smoothJumpTo(0);
    });
  }

  // ===== Subtle Synthesized Luxury Micro-Audio (Web Audio API) =====
  let soundOn = true;
  try {
    const saved = localStorage.getItem('spqn-sound');
    if (saved === '0') soundOn = false;
  } catch (e) {}

  let audioCtx = null;
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

  function updateSoundUI() {
    sndBtn.setAttribute('aria-pressed', String(soundOn));
    sndBtn.classList.toggle('is-muted', !soundOn);
    sndOn.style.display = soundOn ? 'block' : 'none';
    sndOff.style.display = soundOn ? 'none' : 'block';
    sndTip.textContent = soundOn ? 'Sound: On' : 'Sound: Off';
  }
  updateSoundUI();

  function playTone(type, idx = 0) {
    if (!soundOn || rm) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;

      if (type === 'hover' || type === 'tick') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime((type === 'tick' ? 760 : 920) + idx * 55, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(type === 'tick' ? 0.014 : 0.011, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.055);
        return;
      }

      if (type === 'celebrate') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = i % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.045);
          gain.gain.setValueAtTime(0.0001, now + i * 0.045);
          gain.gain.exponentialRampToValueAtTime(0.032, now + i * 0.045 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.36);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + i * 0.045);
          osc.stop(now + i * 0.045 + 0.40);
        });
        return;
      }

      const base = PENTATONIC[idx % PENTATONIC.length];
      [base, base * 1.5].forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.008, now + 0.28 + i * 0.03);
        gain.gain.setValueAtTime(0.0001, now + i * 0.03);
        gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.038 : 0.016, now + 0.015 + i * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34 + i * 0.04);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.03);
        osc.stop(now + 0.40 + i * 0.04);
      });
    } catch (e) {}
  }

  sndBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    try { localStorage.setItem('spqn-sound', soundOn ? '1' : '0'); } catch (e) {}
    updateSoundUI();
    if (soundOn) playTone('click', 4);
  });

  // ===== FX Canvas (Ripples, Diamond Stardust, Right-Edge Comet Streak) =====
  const ctx = fx ? fx.getContext('2d') : null;
  const COLORS = ['#ff3d9a', '#ff9a1f', '#2f8bff', '#8b4dff', '#ffe66d'];
  const particles = [];
  const ripples = [];
  const streaks = [];
  let fxRaf = 0;

  function resizeFx() {
    if (!fx || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = Math.round(innerWidth * dpr);
    fx.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeFx();
  addEventListener('resize', resizeFx, { passive: true });

  function spawnBurst(x, y, count = 22) {
    if (rm || !ctx) return;
    ripples.push({ x, y, r: 5, maxR: 56, alpha: 0.9, w: 2.2, color: '#ff3d9a' });
    ripples.push({ x, y, r: 3, maxR: 88, alpha: 0.55, w: 1.4, color: '#8b4dff' });
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = 1.6 + Math.random() * 4.8;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.5,
        size: 2.2 + Math.random() * 3.4,
        life: 1,
        decay: 0.017 + Math.random() * 0.018,
        color: COLORS[i % COLORS.length],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.18
      });
    }
    ensureFxLoop();
  }

  function spawnTrail(x, y, n = 2) {
    if (rm || !ctx) return;
    for (let i = 0; i < n; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.9,
        vy: 0.25 + Math.random() * 0.9,
        size: 2 + Math.random() * 2.8,
        life: 1,
        decay: 0.022 + Math.random() * 0.016,
        color: COLORS[Math.random() * COLORS.length | 0],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.14
      });
    }
    ensureFxLoop();
  }

  function spawnStreak(dir) {
    if (rm || !ctx) return;
    streaks.push({
      x: innerWidth - 4,
      y: dir > 0 ? 0 : innerHeight,
      vy: dir > 0 ? 28 : -28,
      len: 140,
      alpha: 0.85
    });
    ensureFxLoop();
  }

  function ensureFxLoop() {
    if (fxRaf || !ctx) return;
    const step = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);

      for (let i = streaks.length - 1; i >= 0; i--) {
        const s = streaks[i];
        s.y += s.vy;
        s.alpha *= 0.94;
        if (s.alpha < 0.03 || s.y < -200 || s.y > innerHeight + 200) {
          streaks.splice(i, 1);
          continue;
        }
        const grad = ctx.createLinearGradient(s.x, s.y - s.len, s.x, s.y + s.len);
        grad.addColorStop(0, 'rgba(255,61,154,0)');
        grad.addColorStop(0.5, `rgba(255,154,31,${s.alpha.toFixed(2)})`);
        grad.addColorStop(1, 'rgba(139,77,255,0)');
        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - s.len);
        ctx.lineTo(s.x, s.y + s.len);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (rp.maxR - rp.r) * 0.13;
        rp.alpha *= 0.91;
        if (rp.alpha < 0.02) { ripples.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = rp.alpha;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = rp.w;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy = p.vy * 0.965 + 0.055;
        p.rot += p.vr;
        p.life -= p.decay;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const s = p.size * (0.45 + p.life * 0.55);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.55, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.55, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (particles.length || ripples.length || streaks.length) {
        fxRaf = requestAnimationFrame(step);
      } else {
        fxRaf = 0;
      }
    };
    fxRaf = requestAnimationFrame(step);
  }

  // ===== Signature Butterfly Curved Flight on Click =====
  let flyToken = 0;
  let activeFlyer = null;

  function flyButterfly(fromYClient, toBtn) {
    if (rm || !bfSrc || !toBtn || innerWidth <= 768) return;
    const tok = ++flyToken;
    if (activeFlyer) { activeFlyer.remove(); activeFlyer = null; }

    const b = toBtn.getBoundingClientRect();
    const sx = b.left + b.width * 0.5 - 12;
    const sy = fromYClient;
    const ex = b.left + b.width * 0.5 - 12;
    const ey = b.top + b.height * 0.5;
    const dist = Math.hypot(ex - sx, ey - sy);
    if (dist < 6) return;
    const arcOut = Math.min(180, Math.max(76, dist * 0.55 + 56));
    const c1x = sx - arcOut;
    const c1y = sy + (ey - sy) * 0.25 - 24;
    const c2x = ex - arcOut * 0.92;
    const c2y = ey - (ey - sy) * 0.22 + 18;

    const flyer = new Image();
    flyer.src = bfSrc;
    flyer.className = 'spqn-flyer';
    document.body.appendChild(flyer);
    activeFlyer = flyer;
    if (bfEl) bfEl.style.opacity = '0';

    const dur = Math.min(900, Math.max(520, 460 + dist * 0.85));
    const t0 = performance.now();
    let px = sx, py = sy, lastTrail = 0;

    function anim(now) {
      if (tok !== flyToken) return;
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const u = 1 - e;
      const x = u*u*u*sx + 3*u*u*e*c1x + 3*u*e*e*c2x + e*e*e*ex;
      const y = u*u*u*sy + 3*u*u*e*c1y + 3*u*e*e*c2y + e*e*e*ey;
      const ang = Math.atan2(y - py, x - px) * (180 / Math.PI) + 90;
      const flap = 0.38 + 0.62 * Math.abs(Math.sin(now / 36));
      const sc = 0.85 + Math.sin(k * Math.PI) * 0.45;
      flyer.style.transform = `translate3d(${(x - 17).toFixed(1)}px, ${(y - 12).toFixed(1)}px, 0) rotate(${ang.toFixed(1)}deg) scale(${(sc * flap).toFixed(2)}, ${sc.toFixed(2)})`;
      px = x; py = y;
      if (now - lastTrail > 22) {
        spawnTrail(x, y, 2);
        lastTrail = now;
      }
      if (k < 1) {
        requestAnimationFrame(anim);
      } else {
        flyer.remove();
        if (activeFlyer === flyer) activeFlyer = null;
        if (bfEl) bfEl.style.opacity = '1';
        spawnBurst(ex + 12, ey, 14);
      }
    }
    requestAnimationFrame(anim);
  }

  // ===== Scramble Decode Micro-Animation on Label Hover =====
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789✦';
  function scrambleLabel(el) {
    if (rm || !el) return;
    const target = el.dataset.orig || el.textContent;
    if (el._scRaf) cancelAnimationFrame(el._scRaf);
    const t0 = performance.now();
    const dur = 260;
    const run = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const locked = Math.floor(p * target.length);
      let out = '';
      for (let i = 0; i < target.length; i++) {
        if (target[i] === ' ' || i < locked) out += target[i];
        else out += GLYPHS[Math.random() * GLYPHS.length | 0];
      }
      el.textContent = out;
      if (p < 1) el._scRaf = requestAnimationFrame(run);
      else { el.textContent = target; el._scRaf = 0; }
    };
    el._scRaf = requestAnimationFrame(run);
  }

  // ===== Toast + Section Arrival Luminous Sweep =====
  let toastTimer = 0;
  function showArrival(item) {
    if (!toast) return;
    tNum.textContent = item.num;
    tLbl.textContent = item.label;
    tSub.textContent = item.sub;
    toast.classList.toggle('is-dark', !!item.dark);
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1450);

    if (!rm) {
      const navH = (document.querySelector('nav')?.offsetHeight || 64);
      const sw = document.createElement('div');
      sw.className = 'spqn-sweep';
      sw.style.top = navH + 'px';
      document.body.appendChild(sw);
      sw.addEventListener('animationend', () => sw.remove(), { once: true });
    }
  }

  // ===== Track Geometry Helpers (Scrollbar Range: First Node Center -> Last Node Center) =====
  function getTrackRange() {
    const first = btns[0];
    const last = btns[btns.length - 1];
    const topY = first ? (first.offsetTop + first.offsetHeight * 0.5) : 11;
    const botY = last ? (last.offsetTop + last.offsetHeight * 0.5) : 200;
    return { topY, botY, span: Math.max(1, botY - topY) };
  }

  // ===== Continuous Butterfly & Orb Thumb Position (Tracks Scroll like a Scrollbar!) =====
  let activeIdx = 0;
  let orbY = 0, orbTargetY = 0, orbV = 0, orbInited = false;
  let springRaf = 0;
  let isScrubbing = false;

  function applyThumbPos(y, stretch = 0, tiltDeg = 0) {
    const sx = (1 - stretch * 0.22).toFixed(3);
    const sy = (1 + stretch).toFixed(3);
    orbEl.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${sx}, ${sy})`;
    if (bfEl) bfEl.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) rotate(${tiltDeg.toFixed(1)}deg)`;
    if (scrubHud) scrubHud.style.top = `${y.toFixed(1)}px`;
  }

  function runOrbSpring() {
    const stiffness = isScrubbing ? 0.36 : 0.22;
    const damping = isScrubbing ? 0.64 : 0.72;
    const force = (orbTargetY - orbY) * stiffness;
    orbV = (orbV + force) * damping;
    orbY += orbV;
    const stretch = Math.min(0.72, Math.abs(orbV) * 0.048);
    const tilt = Math.max(-24, Math.min(24, orbV * 1.4));
    applyThumbPos(orbY, stretch, tilt);

    if (Math.abs(orbTargetY - orbY) > 0.12 || Math.abs(orbV) > 0.08) {
      springRaf = requestAnimationFrame(runOrbSpring);
    } else {
      orbY = orbTargetY;
      orbV = 0;
      applyThumbPos(orbY, 0, 0);
      springRaf = 0;
    }
  }

  function setThumbTargetByRatio(ratio, immediate = false) {
    const { topY, span } = getTrackRange();
    orbTargetY = topY + Math.max(0, Math.min(1, ratio)) * span;
    if (rm || immediate || !orbInited) {
      orbInited = true;
      orbY = orbTargetY;
      orbV = 0;
      applyThumbPos(orbY, 0, 0);
    } else if (!springRaf) {
      springRaf = requestAnimationFrame(runOrbSpring);
    }
  }

  function setActiveVisual(idx) {
    if (idx < 0 || idx >= items.length) return;
    activeIdx = idx;
    btns.forEach((b, i) => {
      const on = i === idx;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'location');
      else b.removeAttribute('aria-current');
    });
    navSecBtns.forEach((b, i) => {
      const on = i === idx;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'location');
      else b.removeAttribute('aria-current');
    });
    if (scrubNum) scrubNum.textContent = items[idx].num;
    if (scrubLbl) scrubLbl.textContent = items[idx].label;
  }

  // ===== Buttery Physics Scroll Engine (Quintic Ease, Auto-Cancel on User Input) =====
  let scrollRaf = 0;
  let lockedIdx = -1;

  function cancelProgrammaticScroll() {
    if (scrollRaf) {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
      lockedIdx = -1;
      document.documentElement.classList.remove('spqn-scrolling');
    }
  }
  ['wheel', 'touchstart', 'pointerdown'].forEach(ev => {
    addEventListener(ev, e => {
      if (scrollRaf && !rail.contains(e.target)) cancelProgrammaticScroll();
    }, { passive: true });
  });
  addEventListener('keydown', e => {
    if (scrollRaf && ['ArrowUp','ArrowDown','PageUp','PageDown','Space','Home','End'].includes(e.code)) {
      cancelProgrammaticScroll();
    }
  });

  function smoothJumpTo(idx) {
    const item = items[idx];
    if (!item || !item.el) return;
    if (innerWidth <= 700 && (item.id === 'faq' || item.id === 'craft') && window._openMobInfoSection) {
      window._openMobInfoSection(item.id, false);
    }
    cancelProgrammaticScroll();

    const navH = (document.querySelector('nav')?.offsetHeight || 66) + 6;
    const rawY = item.id === 'top' ? 0 : (item.el.getBoundingClientRect().top + window.scrollY - navH);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const targetY = Math.max(0, Math.min(maxScroll, rawY));
    const startY = window.scrollY;
    const delta = targetY - startY;

    if (rm || Math.abs(delta) < 4) {
      window.scrollTo(0, targetY);
      setActiveVisual(idx);
      setThumbTargetByRatio(maxScroll > 0 ? targetY / maxScroll : 0, true);
      showArrival(item);
      return;
    }

    lockedIdx = idx;
    setActiveVisual(idx);
    spawnStreak(delta > 0 ? 1 : -1);
    document.documentElement.classList.add('spqn-scrolling');
    const dur = Math.min(1100, Math.max(600, 500 + Math.abs(delta) * 0.16));
    const t0 = performance.now();

    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 16 * k * k * k * k * k : 1 - Math.pow(-2 * k + 2, 5) / 2;
      window.scrollTo(0, startY + delta * e);
      if (k < 1) {
        scrollRaf = requestAnimationFrame(tick);
      } else {
        scrollRaf = 0;
        lockedIdx = -1;
        document.documentElement.classList.remove('spqn-scrolling');
        showArrival(item);
      }
    };
    scrollRaf = requestAnimationFrame(tick);
  }

  // ===== True Scrollbar Scrubbing (Press & Drag anywhere on Butterfly Pill Track!) =====
  let ptrDown = false;
  let ptrStartY = 0;
  let ptrMoved = false;
  let downBtnIdx = -1;
  let lastScrubTrail = 0;
  let lastScrubSection = -1;

  function scrubToClientY(clientY) {
    const tr = track.getBoundingClientRect();
    const { topY, span } = getTrackRange();
    const ratio = Math.max(0, Math.min(1, (clientY - tr.top - topY) / span));
    const maxS = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    document.documentElement.classList.add('spqn-scrolling');
    window.scrollTo(0, ratio * maxS);
    setThumbTargetByRatio(ratio, false);
    const pct = Math.round(ratio * 100);
    pctEl.textContent = pct + '%';
    if (scrubPct) scrubPct.textContent = pct + '%';
    track.setAttribute('aria-valuenow', String(pct));

    // Highlight nearest section while scrubbing & emit subtle tick chime on section cross
    const probeY = innerHeight * 0.40;
    let found = 0;
    for (let i = 0; i < items.length; i++) {
      if (items[i].el.getBoundingClientRect().top <= probeY) found = i;
    }
    if (ratio > 0.985) found = items.length - 1;
    if (found !== lastScrubSection) {
      lastScrubSection = found;
      setActiveVisual(found);
      playTone('tick', found);
    }

    const now = performance.now();
    if (!rm && now - lastScrubTrail > 28) {
      spawnTrail(tr.left - 4, tr.top + orbY, 1);
      lastScrubTrail = now;
    }
  }

  track.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelProgrammaticScroll();
    ptrDown = true;
    ptrMoved = false;
    ptrStartY = e.clientY;
    lastScrubSection = activeIdx;
    const hitBtn = e.target.closest('.spqn-btn');
    downBtnIdx = hitBtn ? Number(hitBtn.dataset.idx) : -1;
    try { track.setPointerCapture(e.pointerId); } catch (_) {}
  });

  track.addEventListener('pointermove', e => {
    if (!ptrDown) return;
    if (!ptrMoved && Math.abs(e.clientY - ptrStartY) > 5) {
      ptrMoved = true;
      isScrubbing = true;
      rail.classList.add('is-scrubbing');
    }
    if (isScrubbing) {
      e.preventDefault();
      scrubToClientY(e.clientY);
    }
  });

  function finishPointer(e) {
    if (!ptrDown) return;
    ptrDown = false;
    try { track.releasePointerCapture(e.pointerId); } catch (_) {}

    if (isScrubbing) {
      isScrubbing = false;
      rail.classList.remove('is-scrubbing');
      document.documentElement.classList.remove('spqn-scrolling');
      const tr = track.getBoundingClientRect();
      spawnBurst(tr.left + tr.width * 0.5, tr.top + orbY, 10);
      return;
    }

    // Was a crisp click (not a drag)
    if (downBtnIdx !== -1) {
      const targetBtn = btns[downBtnIdx];
      const tr = track.getBoundingClientRect();
      const fromClientY = tr.top + orbY;
      const r = targetBtn.getBoundingClientRect();
      playTone('click', downBtnIdx);
      spawnBurst(r.left + r.width * 0.5, r.top + r.height * 0.5, 22);
      if (downBtnIdx !== activeIdx) flyButterfly(fromClientY, targetBtn);
      smoothJumpTo(downBtnIdx);
    } else {
      // Clicked open gap on scrollbar track -> jump proportionally like a native scrollbar!
      scrubToClientY(e.clientY);
      document.documentElement.classList.remove('spqn-scrolling');
      playTone('click', activeIdx);
    }
  }

  track.addEventListener('pointerup', finishPointer);
  track.addEventListener('pointercancel', finishPointer);

  // Keyboard support on section buttons
  btns.forEach((b, idx) => {
    b.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const tr = track.getBoundingClientRect();
        const r = b.getBoundingClientRect();
        playTone('click', idx);
        spawnBurst(r.left + r.width * 0.5, r.top + r.height * 0.5, 22);
        if (idx !== activeIdx) flyButterfly(tr.top + orbY, b);
        smoothJumpTo(idx);
      }
    });
    b.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch' || isScrubbing) return;
      playTone('hover', idx);
      scrambleLabel(b.querySelector('.spqn-lbl'));
    });
  });

  if (waBtn) {
    waBtn.addEventListener('click', () => {
      playTone('click', 6);
      const r = waBtn.getBoundingClientRect();
      spawnBurst(r.left + r.width * 0.5, r.top + r.height * 0.5, 16);
    });
  }

  topBtn.addEventListener('click', () => {
    const tr = track.getBoundingClientRect();
    const r = topBtn.getBoundingClientRect();
    playTone('click', 8);
    spawnBurst(r.left + r.width * 0.5, r.top + r.height * 0.5, 20);
    if (activeIdx !== 0) flyButterfly(tr.top + orbY, btns[0]);
    smoothJumpTo(0);
  });

  // ===== 3D Spatial Tilt + Specular Glare + Proximity Magnification =====
  if (finePtr && !rm) {
    const curEl = document.getElementById('cur');
    shell.addEventListener('pointermove', e => {
      const r = shell.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      const rx = (0.5 - ny) * 10;
      const ry = (nx - 0.5) * 14;
      shell.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      shell.style.setProperty('--gx', (nx * 100).toFixed(1) + '%');
      shell.style.setProperty('--gy', (ny * 100).toFixed(1) + '%');

      btns.forEach(b => {
        const br = b.getBoundingClientRect();
        const dy = Math.abs(e.clientY - (br.top + br.height * 0.5));
        const prox = Math.exp(-(dy * dy) / (2 * 34 * 34));
        b.style.setProperty('--prox', prox.toFixed(3));
      });
    }, { passive: true });

    shell.addEventListener('pointerenter', () => {
      if (curEl) curEl.style.visibility = 'hidden';
    });
    shell.addEventListener('pointerleave', () => {
      shell.style.transform = '';
      btns.forEach(b => b.style.setProperty('--prox', '0'));
      if (curEl) curEl.style.visibility = '';
    });
  }

  // ===== Continuous Scrollbar Sync + Scrollspy + Auto Dark Inversion =====
  let spyRaf = 0;
  function updateOnScroll() {
    spyRaf = 0;
    const maxS = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const ratio = Math.max(0, Math.min(1, window.scrollY / maxS));
    const pct = Math.round(ratio * 100);
    pctEl.textContent = pct + '%';
    if (navSecPct) navSecPct.textContent = pct + '%';
    track.setAttribute('aria-valuenow', String(pct));
    topBtn.classList.toggle('show', window.scrollY > innerHeight * 0.42);

    // Move butterfly & prism orb continuously along track like a native scrollbar thumb!
    if (!isScrubbing) {
      setThumbTargetByRatio(ratio, false);
    }

    if (lockedIdx === -1 && !isScrubbing) {
      const probeY = innerHeight * 0.40;
      let found = 0;
      for (let i = 0; i < items.length; i++) {
        if (items[i].el.getBoundingClientRect().top <= probeY) found = i;
      }
      if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 24) {
        found = items.length - 1;
      }
      if (found !== activeIdx) setActiveVisual(found);
    }

    const midY = innerHeight * 0.5;
    const isOverDark = ['craft', 'about', 'reviews'].some(id => {
      const el = document.getElementById(id);
      if (!el) return false;
      const ar = el.getBoundingClientRect();
      return ar.top < midY + 90 && ar.bottom > midY - 90;
    });
    rail.classList.toggle('is-dark', isOverDark);
  }

  addEventListener('scroll', () => {
    if (!spyRaf) spyRaf = requestAnimationFrame(updateOnScroll);
  }, { passive: true });
  addEventListener('resize', () => {
    const maxS = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    setThumbTargetByRatio(window.scrollY / maxS, true);
    updateOnScroll();
  }, { passive: true });

  // =====================================================================
  // BESPOKE CONTACT CONCIERGE MODAL LOGIC
  // =====================================================================
  const cModal    = document.getElementById('spContactModal');
  const cBackdrop = document.getElementById('spcBackdrop');
  const cClose    = document.getElementById('spcClose');
  const cForm     = document.getElementById('spcForm');
  const cErr      = document.getElementById('spcErr');
  const cSendBtn  = document.getElementById('spcSendBtn');
  const cSendLbl  = document.getElementById('spcSendLbl');
  const cCopyBtn  = document.getElementById('spcCopyBtn');
  const navBtn    = document.getElementById('navContactBtn');

  let lastFocus = null;
  const chipState = {
    occasion: 'Festive / Diwali',
    quantity: '50 – 100',
    budget:   '₹250 – ₹500'
  };

  function syncOverlayVisibility() {
    const chatOpen = document.getElementById('box')?.classList.contains('open');
    const drawerOpen = document.getElementById('slDrawer')?.classList.contains('open');
    const dlgOpen = document.getElementById('dlg')?.open || document.getElementById('sampleDlg')?.open;
    const contactOpen = cModal?.classList.contains('is-open');
    rail.classList.toggle('is-hidden', !!(chatOpen || drawerOpen || dlgOpen || contactOpen));
  }

  window._spqnTone = playTone;

  function openContactModal(prefill) {
    if (!cModal) return;
    closeNavMenu(false);
    lastFocus = document.activeElement;
    cErr.classList.remove('show');
    cForm.querySelectorAll('.is-err').forEach(el => el.classList.remove('is-err'));
    if (prefill && typeof prefill === 'object') {
      if (prefill.notes) {
        const nEl = document.getElementById('spcNotes');
        if (nEl) nEl.value = prefill.notes;
      }
      ['occasion', 'quantity', 'budget'].forEach(k => {
        if (!prefill[k]) return;
        const grp = cForm.querySelector(`.spc-chips[data-chip-group="${k}"]`);
        if (!grp) return;
        const match = [...grp.querySelectorAll('.spc-chip')].find(
          c => (c.dataset.val || '').toLowerCase() === String(prefill[k]).toLowerCase()
        );
        if (match) {
          grp.querySelectorAll('.spc-chip').forEach(c => c.classList.remove('on'));
          match.classList.add('on');
          chipState[k] = match.dataset.val || match.textContent.trim();
        }
      });
    }
    cModal.classList.add('is-open');
    cModal.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('spc-lock');
    playTone('click', 3);
    syncOverlayVisibility();
    setTimeout(() => document.getElementById('spcName')?.focus(), 140);
  }
  window.openSterlingContact = openContactModal;

  function closeContactModal() {
    if (!cModal || !cModal.classList.contains('is-open')) return;
    cModal.classList.remove('is-open');
    cModal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('spc-lock');
    syncOverlayVisibility();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  if (navBtn) navBtn.addEventListener('click', openContactModal);
  if (cClose) cClose.addEventListener('click', closeContactModal);
  if (cBackdrop) cBackdrop.addEventListener('click', closeContactModal);
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && cModal?.classList.contains('is-open')) closeContactModal();
  });

  // Interactive chip selectors
  if (cForm) {
    cForm.querySelectorAll('.spc-chips').forEach(group => {
      const key = group.dataset.chipGroup;
      group.addEventListener('click', e => {
        const chip = e.target.closest('.spc-chip');
        if (!chip) return;
        group.querySelectorAll('.spc-chip').forEach(c => c.classList.remove('on'));
        chip.classList.add('on');
        chipState[key] = chip.dataset.val || chip.textContent.trim();
        playTone('tick', 4);
      });
    });

    // Clear field error on typing
    cForm.querySelectorAll('input, textarea').forEach(el => {
      el.addEventListener('input', () => {
        el.closest('.spc-field')?.classList.remove('is-err');
        cErr.classList.remove('show');
      });
    });
  }

  function buildWhatsAppMessage() {
    const fd = new FormData(cForm);
    const name    = String(fd.get('name') || '').trim();
    const company = String(fd.get('company') || '').trim();
    const phone   = String(fd.get('phone') || '').trim();
    const email   = String(fd.get('email') || '').trim();
    const notes   = String(fd.get('notes') || '').trim();

    const lines = [
      'Hi Sterling Prime, I would like to discuss a corporate gifting requirement.',
      '',
      `*Name:* ${name || '-'}`,
      `*Company:* ${company || '-'}`,
      `*Phone:* ${phone || '-'}`
    ];
    if (email) lines.push(`*Email:* ${email}`);
    lines.push(
      `*Occasion:* ${chipState.occasion}`,
      `*Quantity:* ${chipState.quantity}`,
      `*Budget per gift:* ${chipState.budget}`
    );
    if (notes) lines.push(`*Notes:* ${notes}`);
    lines.push('', 'Please share curated options, branding mock-ups, and a quotation.');
    return lines.join('\n');
  }

  if (cCopyBtn) {
    cCopyBtn.addEventListener('click', async () => {
      const msg = buildWhatsAppMessage();
      try { await navigator.clipboard.writeText(msg); } catch (_) {}
      cCopyBtn.textContent = 'Copied ✓';
      playTone('tick', 6);
      setTimeout(() => { cCopyBtn.textContent = 'Copy brief'; }, 1600);
    });
  }

  if (cForm) {
    cForm.addEventListener('submit', e => {
      e.preventDefault();
      cForm.querySelectorAll('.is-err').forEach(el => el.classList.remove('is-err'));
      cErr.classList.remove('show');

      const nameEl    = document.getElementById('spcName');
      const companyEl = document.getElementById('spcCompany');
      const phoneEl   = document.getElementById('spcPhone');
      const emailEl   = document.getElementById('spcEmail');

      const missing = [];
      if (!nameEl.value.trim()) { nameEl.closest('.spc-field').classList.add('is-err'); missing.push(nameEl); }
      if (!companyEl.value.trim()) { companyEl.closest('.spc-field').classList.add('is-err'); missing.push(companyEl); }
      const digits = phoneEl.value.replace(/\D/g, '');
      if (digits.length < 10) { phoneEl.closest('.spc-field').classList.add('is-err'); missing.push(phoneEl); }
      if (emailEl.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailEl.value.trim())) {
        emailEl.closest('.spc-field').classList.add('is-err');
        missing.push(emailEl);
      }

      if (missing.length) {
        cErr.textContent = digits.length < 10 && phoneEl.value.trim()
          ? 'Please enter a valid 10-digit phone / WhatsApp number.'
          : 'Please complete the highlighted fields before sending.';
        cErr.classList.add('show');
        missing[0].focus();
        return;
      }

      const msg = buildWhatsAppMessage();
      const waUrl = `https://wa.me/${WA_NUM}?text=${encodeURIComponent(msg)}`;

      // Celebratory motion graphics + chime
      const br = cSendBtn.getBoundingClientRect();
      playTone('celebrate');
      spawnBurst(br.left + br.width * 0.5, br.top + br.height * 0.5, 32);
      cSendBtn.classList.add('is-sent');
      cSendLbl.textContent = 'Opening WhatsApp ✓';

      window.open(waUrl, '_blank', 'noopener,noreferrer');

      setTimeout(() => {
        cSendBtn.classList.remove('is-sent');
        cSendLbl.textContent = 'Send Enquiry on WhatsApp';
        cForm.reset();
        closeContactModal();
      }, 900);
    });
  }

  if ('MutationObserver' in window) {
    ['box', 'slDrawer', 'dlg', 'sampleDlg'].forEach(id => {
      const el = document.getElementById(id);
      if (el) new MutationObserver(syncOverlayVisibility).observe(el, { attributes: true, attributeFilter: ['class', 'open'] });
    });
  }


  // =====================================================================
  // INTERACTIVE BRANDING & PRINTING CRAFT STUDIO (#craft — 4 Real Client Logos + Blue Ticks)
  // =====================================================================
  const CRAFT_KEYS = ['laser', 'uvdtf', 'screen', 'foil', 'rigidbox'];
  const ALL_MAT_LABELS = {
    metal: 'Metal', wood: 'Wood', acrylic: 'Acrylic', leatherette: 'Leatherette',
    glass: 'Glass', paper: 'Paper & Board', fabric: 'Fabric', ceramic: 'Ceramic'
  };
  const CRAFTS = {
    laser: {
      title: 'Laser Engraving',
      tag: 'Fiber Laser · Permanent Etch',
      sub: 'PRECISION MICRON-ETCHED FINISH',
      desc: 'High-precision fiber and CO₂ laser etching carves your logo directly into the substrate—delivering a permanent, scratch-proof metallic or tonal mark that never peels or fades.',
      mats: ['metal', 'wood', 'acrylic', 'leatherette'],
      ideal: 'Flasks, pens, wooden stands',
      dur: 'Lifetime · Zero fade',
      moq: '30+ units · 10–12 days',
      cta: 'Request Laser Engraving Mock-up →'
    },
    uvdtf: {
      title: 'UV DTF Print',
      tag: 'UV Cured · 3D Raised Gloss',
      sub: 'FULL-COLOUR RAISED UV CREST',
      desc: 'Vibrant multi-colour logos with micro-raised 3D varnish texture and razor-sharp gradient fidelity—ideal for curved drinkware, tech gadgets, acrylic displays, and ceramic mugs.',
      mats: ['metal', 'wood', 'acrylic', 'glass', 'ceramic'],
      ideal: 'Sippers, power banks, acrylic stands',
      dur: 'Waterproof · Scratch resistant',
      moq: '30+ units · 10–12 days',
      cta: 'Request UV DTF Mock-up →'
    },
    screen: {
      title: 'Screen Printing',
      tag: 'Pantone Matched · Bulk Ink',
      sub: 'CRISP HIGH-OPACITY CORPORATE PRINT',
      desc: 'Clean, bold spot-colour ink deposited with exact Pantone brand matching—the most economical, uniform finish for large corporate runs, backpacks, folders, and apparel.',
      mats: ['fabric', 'paper', 'wood', 'acrylic', 'leatherette'],
      ideal: 'Backpacks, totes, diaries, boxes',
      dur: 'High-opacity · Uniform bulk',
      moq: '50+ units · 10–12 days',
      cta: 'Request Screen Print Mock-up →'
    },
    foil: {
      title: 'Foil Stamping',
      tag: '24K Metallic · Hot-Pressed Foil',
      sub: 'GOLD · ROSE-GOLD · SILVER FOIL',
      desc: 'Heated brass dies press luminous metallic gold, silver, or rose-gold foil into leatherette diaries, gift sleeves, and rigid hampers for unmistakable executive prestige.',
      mats: ['leatherette', 'paper', 'wood'],
      ideal: 'Diaries, wallets, festive boxes',
      dur: 'Luxury metallic lustre',
      moq: '50+ units · 10–12 days',
      cta: 'Request Foil Stamping Mock-up →'
    },
    rigidbox: {
      title: 'Custom Rigid Box Packaging',
      tag: 'Architectural · Magnetic & EVA Foam',
      sub: 'BESPOKE MAGNETIC PRESENTATION BOX',
      desc: 'End-to-end structural presentation boxes with die-cut EVA foam cavities, magnetic snap closures, satin ribbons, and custom-printed sleeves engineered for unboxing impact.',
      mats: ['paper', 'leatherette', 'fabric'],
      ideal: 'Onboarding kits, Diwali hampers',
      dur: 'Heavy-board structural build',
      moq: '50+ kits · 6–8 days',
      cta: 'Request Custom Box Mock-up →'
    }
  };

  const spBlueTickSvg = (delay) =>
    `<span class="sp-blue-tick" aria-hidden="true" style="--td:${delay}s"><svg viewBox="0 0 24 24"><path d="M4.5 12.8l5.1 5.1L19.8 6.8"/></svg></span>`;

  const craftClients = [];

  let activeCraftKey = 'laser';
  let activeCraftClient = 0;
  let craftHover = false;
  let craftAutoTimer = null;

  const craftTabs      = document.getElementById('craftTabs');
  const craftStageEl   = document.getElementById('craftStage');
  const craftSim       = document.getElementById('craftSim');
  const craftSimTag    = document.getElementById('craftSimTag');
  const craftLogoImg   = document.getElementById('craftLogoImg');
  const craftSub       = document.getElementById('craftMarkSub');
  const craftClientBar = document.getElementById('craftClientBar');
  const craftTitle     = document.getElementById('craftTitle');
  const craftDesc      = document.getElementById('craftDesc');
  const craftMats      = document.getElementById('craftMats');
  const craftIdeal     = document.getElementById('craftIdeal');
  const craftDur       = document.getElementById('craftDur');
  const craftMoq       = document.getElementById('craftMoq');
  const craftReqBtn    = document.getElementById('craftReqBtn');

  if (craftClientBar && craftClients.length) {
    craftClientBar.innerHTML = craftClients.map((cl, i) =>
      `<button type="button" class="craft-cl-btn${i === 0 ? ' is-active' : ''}" data-cli="${i}" title="Preview ${cl.name}"><img src="${cl.src}" alt="${cl.alt}"></button>`
    ).join('');
    craftClientBar.addEventListener('click', e => {
      const b = e.target.closest('.craft-cl-btn');
      if (!b) return;
      activeCraftClient = Number(b.dataset.cli);
      playTone('tick', activeCraftClient + 2);
      selectCraft(activeCraftKey, true);
    });
  }

  function selectCraft(key, withFx = true) {
    const data = CRAFTS[key];
    if (!data || !craftSim) return;
    activeCraftKey = key;
    const cl = craftClients[activeCraftClient] || { name: 'Sterling Prime', src: '', alt: '' };
    if (craftTabs) {
      craftTabs.querySelectorAll('.craft-tab').forEach(btn => {
        const on = btn.dataset.craft === key;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
        const bar = btn.querySelector('.craft-prog i');
        if (bar) {
          bar.style.animation = 'none';
          if (on) { void bar.offsetWidth; bar.style.animation = ''; }
        }
      });
    }
    if (craftClientBar) {
      craftClientBar.querySelectorAll('.craft-cl-btn').forEach(b => {
        b.classList.toggle('is-active', Number(b.dataset.cli) === activeCraftClient);
      });
    }
    craftSim.dataset.craft = key;
    if (withFx && !rm) {
      craftSim.classList.remove('is-scanning');
      void craftSim.offsetWidth;
      craftSim.classList.add('is-scanning');
    }
    if (craftSimTag) craftSimTag.textContent = data.tag;
    if (craftLogoImg && cl.src) { craftLogoImg.src = cl.src; craftLogoImg.alt = cl.name; }
    if (craftSub) craftSub.textContent = `${cl.name.toUpperCase()} · ${data.sub}`;
    if (craftTitle) craftTitle.textContent = data.title;
    if (craftDesc) craftDesc.textContent = data.desc;
    if (craftIdeal) craftIdeal.textContent = data.ideal;
    if (craftDur) craftDur.textContent = data.dur;
    if (craftMoq) craftMoq.textContent = data.moq;
    if (craftReqBtn) craftReqBtn.textContent = data.cta;
    if (craftMats) {
      let okIdx = 0;
      craftMats.innerHTML = Object.entries(ALL_MAT_LABELS).map(([mk, lbl]) => {
        const ok = data.mats.includes(mk);
        const td = (0.08 + (okIdx++) * 0.08).toFixed(2);
        return `<span class="craft-mat${ok ? ' is-ok' : ''}" data-mat="${mk}">${ok ? spBlueTickSvg(td) : ''}${lbl}</span>`;
      }).join('');
    }
  }

  function startCraftAuto() {
    if (craftAutoTimer) clearInterval(craftAutoTimer);
    if (rm || !craftTabs) return;
    craftAutoTimer = setInterval(() => {
      if (!craftHover) {
        const nextIdx = (CRAFT_KEYS.indexOf(activeCraftKey) + 1) % CRAFT_KEYS.length;
        selectCraft(CRAFT_KEYS[nextIdx], true);
      }
    }, 4200);
  }

  if (craftTabs) {
    craftTabs.addEventListener('click', e => {
      const btn = e.target.closest('.craft-tab');
      if (!btn || btn.dataset.craft === activeCraftKey) return;
      playTone('click', 4);
      const r = btn.getBoundingClientRect();
      spawnBurst(r.left + 26, r.top + r.height * 0.5, 14);
      selectCraft(btn.dataset.craft, true);
      startCraftAuto();
    });
    [craftTabs, craftStageEl].filter(Boolean).forEach(el => {
      el.addEventListener('pointerenter', () => { craftHover = true; craftTabs.classList.add('is-paused'); });
      el.addEventListener('pointerleave', () => { craftHover = false; craftTabs.classList.remove('is-paused'); });
    });
    selectCraft('laser', false);
    startCraftAuto();
  }

  if (craftSim && finePtr && !rm) {
    craftSim.addEventListener('pointermove', e => {
      const r = craftSim.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      const rx = (0.5 - ny) * 11;
      const ry = (nx - 0.5) * 13;
      craftSim.style.setProperty('--sx', (nx * 100).toFixed(1) + '%');
      craftSim.style.setProperty('--sy', (ny * 100).toFixed(1) + '%');
      craftSim.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.015, 1.015, 1)`;
    }, { passive: true });
    craftSim.addEventListener('pointerleave', () => {
      craftSim.style.transform = '';
      craftSim.style.setProperty('--sx', '50%');
      craftSim.style.setProperty('--sy', '40%');
    });
  }

  if (craftReqBtn) {
    craftReqBtn.addEventListener('click', () => {
      const data = CRAFTS[activeCraftKey] || CRAFTS.laser;
      openContactModal({
        occasion: 'Custom Merchandise',
        notes: `Interested in ${data.title} (${data.ideal}). Please share branding mock-up and bulk pricing.`
      });
    });
  }

  // =====================================================================
  // B2B PROCUREMENT FAQ ACCORDION (#faq)
  // =====================================================================
  const faqList = document.getElementById('faqList');
  if (faqList) {
    faqList.addEventListener('click', e => {
      const qBtn = e.target.closest('.faq-q');
      if (!qBtn) return;
      const item = qBtn.closest('.faq-item');
      const wasOpen = item.classList.contains('is-open');
      faqList.querySelectorAll('.faq-item.is-open').forEach(el => {
        el.classList.remove('is-open');
        el.querySelector('.faq-q')?.setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        item.classList.add('is-open');
        qBtn.setAttribute('aria-expanded', 'true');
        playTone('tick', 5);
      } else {
        playTone('tick', 2);
      }
    });
  }

  const faqCta = document.getElementById('faqConciergeBtn');
  if (faqCta) {
    faqCta.addEventListener('click', () => openContactModal());
  }

  // =====================================================================
  // OBSIDIAN SPOTLIGHT (#reviews — 3.8s Auto-Switch + Blue Live-Drawn Ticks)
  // =====================================================================
  (() => {
    const OBS_STANDARDS = [
      {
        num: '01 · PROOFING', title: 'Sample Sign-Off', sub: 'Artwork & Print Accuracy Check',
        metric: 'Zero Print Drift Guarantee',
        quote: 'Digital artwork mock-ups and physical pre-production sample verification before bulk laser engraving, UV printing, or foil stamping begins.',
        checks: ['Digital vector & Pantone placement proof', 'Physical sample approval before mass run'],
        chips: ['Laser & UV DTF', 'Zero Print Drift'],
        av: 'QC', desk: 'Quality Control Desk', role: 'Pre-Production Verification'
      },
      {
        num: '02 · FULFILMENT', title: 'Multi-Location Delivery', sub: 'GST-Compliant Logistics · Mumbai',
        metric: '10–12 Days Pan-India',
        quote: 'Consolidated GST invoicing, custom-kitted rigid presentation boxes, and coordinated 10–12 day pan-India dispatch across regional branch offices.',
        checks: ['18% GST & HSN invoicing for full ITC', 'Split branch-office & depot dispatch'],
        chips: ['10–12 Days Pan-India', 'Rigid Box Kitting'],
        av: 'GL', desk: 'Global & Pan-India Logistics', role: 'Lower Parel Dispatch Hub'
      },
      {
        num: '03 · CURATION', title: 'Dedicated Account Desk', sub: 'Direct Quote & Catalogue Support',
        metric: '8,000+ SKUs · 80+ Brands',
        quote: 'Single-vendor access to 80+ verified national brands alongside custom-moulded in-house desk utilities and pharma communication tools.',
        checks: ['80+ verified partner brands & in-house SKUs', 'Single-point WhatsApp & PO coordination'],
        chips: ['8,000+ Catalogue', 'Pharma & HR Ready'],
        av: 'SP', desk: 'Sterling Prime Desk', role: 'Single-Vendor B2B Partner'
      }
    ];
    const obsRail = document.getElementById('obsRail');
    const obsStage = document.getElementById('obsStage');
    if (!obsRail || !obsStage) return;
    const obsTabs = [...obsRail.querySelectorAll('.obs-tab')];
    let obsCur = 0, obsHov = false, obsT = null;

    function renderObs(idx) {
      obsCur = idx;
      const d = OBS_STANDARDS[idx];
      obsTabs.forEach((t, k) => {
        const on = k === idx;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        const bar = t.querySelector('.obs-prog i');
        if (bar) {
          bar.style.animation = 'none';
          if (on) { void bar.offsetWidth; bar.style.animation = ''; }
        }
      });
      obsStage.innerHTML =
        `<div class="obs-stage-content">` +
          `<div class="obs-top-row"><span class="obs-badge">${d.num}</span><span class="obs-metric-pill">${d.metric}</span></div>` +
          `<h3 class="obs-title">${d.title}</h3>` +
          `<p class="obs-sub">${d.sub}</p>` +
          `<p class="obs-quote">${d.quote}</p>` +
          `<div class="obs-checks-grid">${d.checks.map((c, ci) => `<div class="obs-check-card">${spBlueTickSvg((0.14 + ci * 0.22).toFixed(2))}<span>${c}</span></div>`).join('')}</div>` +
        `</div>` +
        `<div class="obs-foot">` +
          `<div class="obs-desk"><span class="obs-desk-av">${d.av}</span><div><strong>${d.desk}</strong><small>${d.role}</small></div></div>` +
          `<div class="obs-chips">${d.chips.map(c => `<span>${c}</span>`).join('')}</div>` +
        `</div>`;
    }

    function startObs() {
      if (obsT) clearInterval(obsT);
      if (rm) return;
      obsT = setInterval(() => {
        if (!obsHov) renderObs((obsCur + 1) % OBS_STANDARDS.length);
      }, 3800);
    }

    obsRail.addEventListener('click', e => {
      const t = e.target.closest('.obs-tab');
      if (!t) return;
      const i = Number(t.dataset.obs);
      playTone('click', i + 2);
      renderObs(i);
      startObs();
    });
    [obsRail, obsStage].forEach(el => {
      el.addEventListener('pointerenter', () => { obsHov = true; obsRail.classList.add('is-paused'); });
      el.addEventListener('pointerleave', () => { obsHov = false; obsRail.classList.remove('is-paused'); });
    });
    renderObs(0);
    startObs();
  })();

  // =====================================================================
  // MOBILE QUICK INFO HUB (#mobInfoHub) — FAQ / Craft Slider
  // =====================================================================
  (() => {
    const hub = document.getElementById('mobInfoHub');
    const slot = document.getElementById('mobInfoSlot');
    if (!hub || !slot) return;
    const slider = hub.querySelector('.mob-hub-slider');
    const cards = [...hub.querySelectorAll('.mob-hub-card[data-mob-sec]')];
    const secIds = ['faq', 'craft'];
    const secs = {};
    const placeholders = {};
    secIds.forEach(id => {
      const el = document.getElementById(id);
      if (el && el.parentNode) {
        secs[id] = el;
        const ph = document.createComment('mob-ph-' + id);
        el.parentNode.insertBefore(ph, el);
        placeholders[id] = ph;
      }
    });
    let activeMobId = null;
    let pauseTimer = 0;

    function pauseHubTemporarily() {
      if (!slider) return;
      slider.classList.add('is-paused');
      clearTimeout(pauseTimer);
      pauseTimer = setTimeout(() => slider.classList.remove('is-paused'), 2500);
    }

    function restoreAllMobSecs() {
      secIds.forEach(id => {
        const el = secs[id], ph = placeholders[id];
        if (!el) return;
        el.classList.remove('is-mob-open');
        if (ph && ph.parentNode && el.parentNode === slot) {
          ph.parentNode.insertBefore(el, ph.nextSibling);
        }
      });
      cards.forEach(c => {
        c.classList.remove('is-active');
        c.setAttribute('aria-expanded', 'false');
      });
      hub.classList.remove('has-open');
      activeMobId = null;
    }

    function openMobInfoSection(id, toggleIfSame = true) {
      if (!secs[id] || innerWidth > 700) return;
      if (activeMobId === id) {
        if (toggleIfSame) {
          restoreAllMobSecs();
          playTone('tick', 2);
        }
        return;
      }
      restoreAllMobSecs();
      const target = secs[id];
      slot.appendChild(target);
      target.classList.add('is-mob-open');
      target.querySelectorAll('.rv').forEach(r => r.classList.add('in'));
      activeMobId = id;
      hub.classList.add('has-open');
      cards.forEach(c => {
        const on = c.dataset.mobSec === id;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-expanded', String(on));
      });
      playTone('tick', 5);
    }

    window._openMobInfoSection = openMobInfoSection;
    if (slider) {
      slider.addEventListener('touchstart', pauseHubTemporarily, { passive: true });
      slider.addEventListener('pointerdown', pauseHubTemporarily, { passive: true });
      slider.addEventListener('click', e => {
        const btn = e.target.closest('.mob-hub-card[data-mob-sec]');
        if (!btn || !slider.contains(btn)) return;
        openMobInfoSection(btn.dataset.mobSec, true);
      });
    }
    addEventListener('resize', () => {
      if (innerWidth > 700 && activeMobId !== null) restoreAllMobSecs();
    }, { passive: true });
    const h = location.hash.replace('#', '');
    if (innerWidth <= 700 && secs[h]) {
      openMobInfoSection(h, false);
    }
  })();

  requestAnimationFrame(() => {
    setActiveVisual(0);
    setThumbTargetByRatio(0, true);
    updateOnScroll();
    syncOverlayVisibility();
  });
})();

(()=>{
  const els=[...document.querySelectorAll('[data-num]')];
  if(!els.length)return;
  const rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const render=(el,p)=>{
    const n1=+el.dataset.num,n2=el.dataset.num2?+el.dataset.num2:0,suf=el.dataset.suf||'';
    const e=1-Math.pow(1-p,3);
    const v1=Math.max(1,Math.round(1+(n1-1)*e));
    if(n2){
      const v2=Math.max(1,Math.round(1+(n2-1)*e));
      el.textContent=v1+'–'+v2+suf;
    }else{
      el.textContent=v1+suf;
    }
  };
  const play=el=>{
    if(el.dataset.done)return;
    el.dataset.done='1';
    if(rm){render(el,1);return;}
    const dur=+el.dataset.num>=1000?1650:1250;
    const t0=performance.now();
    render(el,0);
    const step=now=>{
      const p=Math.min(1,(now-t0)/dur);
      render(el,p);
      if(p<1)requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if('IntersectionObserver'in window){
    const io=new IntersectionObserver(entries=>{
      entries.forEach(en=>{if(en.isIntersecting){io.unobserve(en.target);play(en.target);}});
    },{threshold:.25});
    els.forEach(el=>io.observe(el));
  }else{
    els.forEach(play);
  }
})();
