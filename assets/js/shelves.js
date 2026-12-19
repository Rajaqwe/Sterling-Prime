(() => {
  // Dynamic speed preset (1.75x buttery velocity)
  const SPEED_MULT = 1.75;
  const LOCAL_BASE = 'assets/brand_logos_shelves/';
  const LIVE_BASE  = 'https://mysterling.in/assets/brand_logos_shelves/';
  const USE_LIVE   = location.protocol === 'file:';

  const DARK_PLATES = new Set([
    'artis','barbox','instax','kenneth-cole','noise','portronics',
    'salido','satya-paul','the-man-company','van-heusen','smoor'
  ]);

  const BRANDS = [
    ['cross','Cross','cross.png','Luxury'],
    ['mokobara','Mokobara','mokobara.webp','Travel'],
    ['marshall','Marshall','marshall.svg','Audio'],
    ['milton','Milton','milton.png','Drinkware'],
    ['jbl-harman','JBL / Harman','jbl-harman.svg','Audio'],
    ['adidas','Adidas','adidas.svg','Apparel'],
    ['borosil-larah','Borosil / Larah','borosil-larah.png','Home'],
    ['boat','boAt','boat.svg','Audio'],
    ['wildcraft','Wildcraft','wildcraft.png','Bags'],
    ['fabelle','Fabelle','fabelle.png','Gourmet'],
    ['barbox','BarBox','barbox.webp','Barware'],
    ['urban-tribe','Urban Tribe','urban-tribe.png','Bags'],
    ['loyka','Loyka','loyka.png','Gourmet'],
    ['wow-skin-science','WOW Skin Science','wow-skin-science.png','Care'],
    ['prestige','Prestige','prestige.png','Kitchen'],
    ['portronics','Portronics','portronics.png','Tech'],
    ['wonderchef','Wonderchef','wonderchef.webp','Kitchen'],
    ['noise','Noise','noise.png','Tech'],
    ['philips','Philips','philips.svg','Home'],
    ['lamy','Lamy','lamy.webp','Writing'],
    ['sheaffer','Sheaffer','sheaffer.png','Writing'],
    ['titan','Titan','titan.png','Watches'],
    ['puma','Puma','puma.svg','Apparel'],
    ['lenovo','Lenovo','lenovo.svg','Tech'],
    ['google','Google','google.svg','Tech'],
    ['amazon','Amazon','amazon.svg','Tech'],
    ['ferrero-rocher','Ferrero Rocher','ferrero-rocher.svg','Gourmet'],
    ['smoor','Smoor','smoor.png','Gourmet'],
    ['flyberry','Flyberry','flyberry.webp','Gourmet'],
    ['kimirica','Kimirica','kimirica.webp','Wellness'],
    ['mcaffeine','mCaffeine','mcaffeine.png','Care'],
    ['the-man-company','The Man Company','the-man-company.png','Care'],
    ['beardo','Beardo','beardo.png','Care'],
    ['rosemoore','Rosemoore','rosemoore.avif','Aroma'],
    ['ekattar','EkAttar','ekattar.avif','Aroma'],
    ['delsey-paris','Delsey Paris','delsey-paris.png','Travel'],
    ['nasher-miles','Nasher Miles','nasher-miles.svg','Travel'],
    ['carlton-london','Carlton London','carlton-london.webp','Travel'],
    ['swiss-military','Swiss Military','swiss-military.avif','Travel'],
    ['wenger','Wenger','wenger.svg','Travel'],
    ['fur-jaden','Fur Jaden','fur-jaden.jpg','Bags'],
    ['mona-b','Mona B','mona-b.avif','Bags'],
    ['bugatti','Bugatti','bugatti.svg','Travel'],
    ['decathlon','Decathlon','decathlon.svg','Outdoor'],
    ['bajaj','Bajaj','bajaj.webp','Home'],
    ['agaro','Agaro','agaro.png','Home'],
    ['lifelong','Lifelong','lifelong.jpg','Home'],
    ['pigeon','Pigeon','pigeon.webp','Kitchen'],
    ['cello','Cello','cello.png','Drinkware'],
    ['hawkins','Hawkins','hawkins.jpg','Kitchen'],
    ['kent','Kent','kent.jpg','Home'],
    ['morphy-richards','Morphy Richards','morphy-richards.avif','Home'],
    ['eureka-forbes','Eureka Forbes','eureka-forbes.png','Home'],
    ['wacaco','Wacaco','wacaco.png','Coffee'],
    ['artiart','Artiart','artiart.avif','Drinkware'],
    ['pebble','Pebble','pebble.webp','Tech'],
    ['boult','Boult','boult.jpg','Audio'],
    ['hammer','Hammer','hammer.png','Audio'],
    ['mivi','MIVI','mivi.webp','Audio'],
    ['artis','Artis','artis.png','Tech'],
    ['xech','Xech','xech.png','Tech'],
    ['zebronics','Zebronics','zebronics.png','Tech'],
    ['instax','Instax','instax.svg','Tech'],
    ['salido','Salido','salido.png','Tech'],
    ['mypaperclip','myPAPERCLIP','mypaperclip.webp','Stationery'],
    ['satya-paul','Satya Paul','satya-paul.avif','Luxury'],
    ['rare-rabbit','Rare Rabbit','rare-rabbit.png','Apparel'],
    ['cantabil','Cantabil','cantabil.avif','Apparel'],
    ['kenneth-cole','Kenneth Cole','kenneth-cole.svg','Apparel'],
    ['nautica','Nautica','nautica.webp','Apparel'],
    ['jack-and-jones','Jack & Jones','jack-and-jones.webp','Apparel'],
    ['snitch','Snitch','snitch.png','Apparel'],
    ['skechers','Skechers','skechers.png','Apparel'],
    ['reebok','Reebok','reebok.svg','Apparel'],
    ['van-heusen','Van Heusen','van-heusen.png','Apparel'],
    ['us-polo-assn','U.S. Polo Assn.','us-polo-assn.webp','Apparel'],
    ['monte-carlo','Monte Carlo','monte-carlo.png','Apparel'],
    ['park-avenue','Park Avenue','park-avenue.png','Apparel'],
    ['siyarams',"Siyaram's",'siyarams.webp','Apparel']
  ].map(([slug, name, file, cat]) => ({
    slug, name, file, cat,
    src: (USE_LIVE ? LIVE_BASE : LOCAL_BASE) + file,
    altSrc: LIVE_BASE + file,
    dark: DARK_PLATES.has(slug)
  }));

  window.SP_SHELF_LOGOS = Object.fromEntries(BRANDS.map(b => [b.slug, b.file]));
  window.SP_DARK_LOGO_PLATES = DARK_PLATES;

  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const initials = n => n.replace(/[^A-Za-z0-9 ]/g,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('') || 'SP';

  const stage = document.getElementById('krStage');
  const velFill = document.getElementById('krVelFill');
  const toastEl = document.getElementById('krToast');
  const toastCat = document.getElementById('krToastCat');
  const toastText = document.getElementById('krToastText');
  let toastTimer = 0;

  function onBrandSelect(b) {
    const chip = document.querySelector(`#brails .bchip[data-b="${b.slug}"]`);
    if (chip) {
      chip.click();
      const catEl = document.getElementById('catalogue');
      if (catEl) catEl.scrollIntoView({ behavior: rm ? 'auto' : 'smooth' });
      return;
    }
    toastCat.textContent = b.cat;
    toastText.textContent = `Selected ${b.name} — ready to filter catalogue`;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  const lanes = [
    { el: document.getElementById('krTrack0'), dir: -1, base: 0.52, x: 0, hover: false, slow: 1, items: BRANDS.slice(0, 27) },
    { el: document.getElementById('krTrack1'), dir:  1, base: 0.44, x: 0, hover: false, slow: 1, items: BRANDS.slice(27, 53) },
    { el: document.getElementById('krTrack2'), dir: -1, base: 0.56, x: 0, hover: false, slow: 1, items: BRANDS.slice(53) }
  ];

  let dragging = false, lastX = 0, dragDist = 0, boost = 0, skew = 0;

  lanes.forEach(lane => {
    const html = lane.items.map(b =>
      `<button type="button" class="kr-card" data-slug="${b.slug}" aria-label="View ${esc(b.name)} corporate gifts">
        <span class="kr-cat">${esc(b.cat)}</span>
        <span class="kr-logo-box">
          <img class="kr-logo${b.dark ? ' dark-plate' : ''}" src="${b.src}" data-alt="${b.altSrc}" data-name="${esc(b.name)}" alt="${esc(b.name)}" loading="lazy" decoding="async">
        </span>
        <span class="kr-name">${esc(b.name)}</span>
      </button>`
    ).join('');
    lane.el.innerHTML = rm ? html : (html + html);

    lane.el.querySelectorAll('img.kr-logo').forEach(img => {
      img.addEventListener('error', () => {
        if (!img.dataset.tried && img.dataset.alt && img.src !== img.dataset.alt) {
          img.dataset.tried = '1';
          img.src = img.dataset.alt;
          return;
        }
        const card = img.closest('.kr-card');
        if (card) card.classList.add('is-fb');
        const name = img.dataset.name || 'Brand';
        const span = document.createElement('span');
        span.className = 'kr-fallback';
        span.innerHTML = `<i>${initials(name)}</i>${esc(name)}`;
        img.replaceWith(span);
      });
    });

    const wrap = lane.el.parentElement;
    wrap.addEventListener('pointerenter', () => { lane.hover = true; });
    wrap.addEventListener('pointerleave', () => { lane.hover = false; });

    lane.el.addEventListener('pointermove', e => {
      const card = e.target.closest('.kr-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    }, { passive: true });

    lane.el.addEventListener('click', e => {
      if (dragDist > 8) return;
      const card = e.target.closest('.kr-card');
      if (!card) return;
      const b = BRANDS.find(x => x.slug === card.dataset.slug);
      if (b) onBrandSelect(b);
    });
  });

  stage.addEventListener('pointerdown', e => {
    dragging = true;
    lastX = e.clientX;
    dragDist = 0;
  });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    dragDist += Math.abs(dx);
    boost += dx * 0.28;
  }, { passive: true });
  addEventListener('pointerup', () => { dragging = false; });
  addEventListener('pointercancel', () => { dragging = false; });
  addEventListener('wheel', e => {
    boost += (e.deltaY || e.deltaX) * -0.024;
  }, { passive: true });

  if (!rm) {
    let lastT = performance.now();
    const tick = now => {
      if (!document.hidden) {
        const dt = Math.min(34, now - lastT) / 16.6667;
        lastT = now;

        boost *= Math.pow(0.92, dt);
        if (Math.abs(boost) < 0.01) boost = 0;

        const targetSkew = Math.max(-5.5, Math.min(5.5, boost * -0.45));
        skew += (targetSkew - skew) * 0.14;

        lanes.forEach(lane => {
          const targetSlow = lane.hover ? 0.16 : 1;
          lane.slow += (targetSlow - lane.slow) * 0.08;
          const halfW = lane.el.scrollWidth / 2;
          if (halfW > 0) {
            lane.x += (lane.dir * lane.base * SPEED_MULT * lane.slow + boost * (lane.dir === -1 ? 1 : -0.8)) * dt;
            if (lane.x <= -halfW) lane.x += halfW;
            if (lane.x > 0) lane.x -= halfW;
            lane.el.style.transform = `translate3d(${lane.x.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
          }
        });

        const pct = Math.min(100, Math.round(18 * SPEED_MULT + Math.abs(boost) * 14));
        velFill.style.width = pct + '%';
      } else {
        lastT = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
})();
