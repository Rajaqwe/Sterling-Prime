(()=>{
  const isLocal = location.protocol === 'file:';
  const getTrustCandidates = im => {
    if (im._trustCandidates) return im._trustCandidates;
    const raw = im.getAttribute('src') || '';
    const m = raw.match(/^(assets\/(?:trust|Trust)\/)([^/.]+)(\.[a-z0-9]+)$/i);
    if (!m) {
      im._trustCandidates = [];
      return im._trustCandidates;
    }
    const base = m[2], ext = m[3].toLowerCase();
    const bases = [base];
    if (base.includes('_')) bases.push(base.replace(/_/g, '-'));
    else if (base.includes('-')) bases.push(base.replace(/-/g, '_'));
    const exts = [ext, '.png', '.jpg', '.jpeg', '.webp'].filter((v, i, a) => a.indexOf(v) === i);
    const dirs = ['assets/trust/', 'assets/Trust/'];
    const list = [];
    for (const b of bases) {
      for (const e of exts) {
        for (const d of dirs) {
          const cand = d + b + e;
          if (cand !== raw && !list.includes(cand)) list.push(cand);
        }
      }
    }
    im._trustCandidates = list;
    return list;
  };
  const tryAltCase = im => {
    const list = getTrustCandidates(im);
    const idx = +(im.dataset.altIdx || 0);
    if (idx < list.length) {
      im.dataset.altIdx = String(idx + 1);
      im.src = list[idx];
      return true;
    }
    return false;
  };

  // Also add assets/Trust/ case-fallback to value-card photos
  document.querySelectorAll('#about .v .v-photo').forEach(im => {
    im.addEventListener('error', () => { tryAltCase(im); });
  });

  document.querySelectorAll('.trust-pic').forEach(fig => {
    const im = fig.querySelector('img');
    if (!im) return;
    const slot = fig.dataset.trustSlot || 'photo';
    const onOk = () => {
      if (im.naturalWidth > 0) {
        fig.classList.remove('is-missing', 'is-local');
        fig.querySelectorAll('.trust-local-hint,.trust-local-btn,input[type=file]').forEach(el => el.remove());
      }
    };
    const onFail = () => {
      if (tryAltCase(im)) return;
      fig.classList.add('is-missing');
      if (isLocal && !fig.querySelector('.trust-local-btn')) {
        fig.classList.add('is-local');
        const hint = document.createElement('span');
        hint.className = 'trust-local-hint';
        hint.textContent = 'Save as assets/trust/' + slot + '.png — or preview now:';
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.hidden = true;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'trust-local-btn';
        btn.textContent = 'Choose photo';
        btn.onclick = e => { e.stopPropagation(); inp.click(); };
        fig.onclick = () => { if (fig.classList.contains('is-missing')) inp.click(); };
        inp.onchange = () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          im.src = URL.createObjectURL(f);
        };
        fig.append(hint, btn, inp);
      }
    };
    im.addEventListener('load', onOk);
    im.addEventListener('error', onFail);
    if (im.complete) { im.naturalWidth > 0 ? onOk() : onFail(); }
  });
})();
