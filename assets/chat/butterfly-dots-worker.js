/* hero background butterfly: OffscreenCanvas WebGL particle worker */
'use strict';

let canvas = null;
let gl = null;
let contextLost = false;
let vis = true;
let tabHidden = false;
let RM = false;

let GW = 0, GH = 0, STEP = 1, N = 0;
let ugx = null, ugy = null, cr = null, cg = null, cb = null;
let bx0 = 0, by0 = 0, bw = 1, bh = 1, bcx = 0, bcy = 0;
let hx = null, hy = null, pos = null, vel = null, start = null;
let kk = null, spd = null, phA = null, phB = null, sj = null;
const LUN = 2048;
const SIN = new Float32Array(LUN);
for (let i = 0; i < LUN; i++) SIN[i] = Math.sin(i / LUN * 6.283185307179586);

let uRes = null, uSc = null, uAl = null;
let colBuf = null, posBuf = null;
let sAb = null, sf32 = null;
let psizeCSS = 2;

let cw = 0, ch = 0, dpr = 1, rs = 1, fs = 1, dw = 0, dh = 0;
let cx = 0, cy = 0, ox = 0, oy = 0;
let R = 120, R2 = 14400, MAXD = 162, MAXD2 = 26244;
let posInit = false;
let lastLayoutMsg = null;

let INTRO_DUR = 1250, STAG = 430;
let introDone = false;
let introNotified = false;

let mx = -1e5, my = -1e5, pmx = -1e5, pmy = -1e5;

const TIERS = [[1, 1], [0.72, 0.82], [0.5, 0.66]];
let na = 0, tier = 0, emaDt = 16.7, cool = 0, up = 0;

const FORCE = 2700, SWIRL = 0.65, DAMP = 5.2, VMAX = 2400, VMAX2 = VMAX * VMAX;
let WOBB = 1.25;
const SWIPE = 15, DRAG = 110;

let last = 0, t0 = 0, introT0 = -1;
let frameCount = 0, lastStatsAt = 0;
let running = false, rafId = 0;

const raf = typeof self.requestAnimationFrame === 'function'
  ? cb => self.requestAnimationFrame(cb)
  : cb => self.setTimeout(() => cb(performance.now()), 16);
const caf = typeof self.cancelAnimationFrame === 'function'
  ? id => self.cancelAnimationFrame(id)
  : id => self.clearTimeout(id);

function b64(s) {
  const b = atob(s);
  const a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}

function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function uploadStatic() {
  if (!gl || !colBuf || !sf32) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
  for (let i = 0; i < N; i++) sf32[i * 2 + 1] = psizeCSS * sj[i];
  gl.bufferData(gl.ARRAY_BUFFER, sAb, gl.STATIC_DRAW);
}

function applyLayout(info, force) {
  if (!info || !canvas || !gl) return;
  const nw = info.cw | 0;
  const nh = info.ch | 0;
  if (!nw || !nh) return;
  if (!force && nw === cw && nh === ch && info.dpr === dpr && info.textRight === (lastLayoutMsg && lastLayoutMsg.textRight)) return;
  lastLayoutMsg = info;
  cw = nw;
  ch = nh;
  dpr = info.dpr || 1;
  const wide = !!info.wide;
  const textRight = typeof info.textRight === 'number' ? info.textRight : cw * 0.5;
  const safeRight = wide ? cw - cw * 0.05 : cw;
  const freeW = Math.max(0, safeRight - textRight);
  const mW = wide ? Math.min(freeW * 0.9, 900) : Math.min(cw * 0.84, 480);
  const mH = ch * (wide ? 0.86 : 0.34);
  fs = Math.min(mW / bw, mH / bh);
  dw = bw * fs;
  dh = bh * fs;
  cx = wide ? Math.round(textRight + freeW * 0.5) : Math.round(cw * 0.5);
  cy = wide ? Math.round(ch * 0.5) : Math.round(ch - dh * 0.5 - 42);
  ox = Math.round(cx - dw * 0.5);
  oy = Math.round(cy - dh * 0.5);
  R = Math.min(180, Math.max(70, dw * 0.19));
  R2 = R * R;
  MAXD = R * 1.35;
  MAXD2 = MAXD * MAXD;
  const spacing = STEP * fs;
  psizeCSS = Math.min(3.4, Math.max(1.5, spacing * 1.5));
  for (let i = 0; i < N; i++) {
    hx[i] = cx + ((ugx[i] + 0.5) * STEP - bcx) * fs;
    hy[i] = cy + ((ugy[i] + 0.5) * STEP - bcy) * fs;
    if (RM && posInit) {
      pos[i * 2] = hx[i];
      pos[i * 2 + 1] = hy[i];
    }
  }
  canvas.width = Math.max(1, Math.round(cw * dpr * rs));
  canvas.height = Math.max(1, Math.round(ch * dpr * rs));
  gl.viewport(0, 0, canvas.width, canvas.height);
  uploadStatic();
  self.postMessage({
    type: 'layout-info',
    cx: cx,
    oy: oy,
    dw: dw,
    dh: dh,
    ox: ox,
    R: R,
    wide: wide,
    ch: ch
  });
}

function setTier(t) {
  tier = t;
  na = Math.floor(N * TIERS[t][0]);
  rs = TIERS[t][1];
  if (lastLayoutMsg) applyLayout(lastLayoutMsg, true);
  postStats(performance.now(), true);
}

function burst(bx, by) {
  if (!pos || !vel) return;
  const BR = R * 2.3;
  const BR2 = BR * BR;
  for (let i = 0; i < na; i++) {
    const i2 = i * 2;
    const dx = pos[i2] - bx;
    const dy = pos[i2 + 1] - by;
    const d2 = dx * dx + dy * dy;
    if (d2 < BR2 && d2 > 1) {
      const d = Math.sqrt(d2);
      const s = (1 - d / BR) * 1900 + 350;
      vel[i2] += (dx / d) * s;
      vel[i2 + 1] += (dy / d) * s;
    }
  }
}

function postStats(now, force) {
  if (!force && now - lastStatsAt < 400) return;
  lastStatsAt = now;
  self.postMessage({
    type: 'stats',
    fps: Math.round(1000 / emaDt),
    tier: tier,
    active: na,
    res: rs,
    frames: frameCount
  });
}

function stopLoop() {
  if (!running) return;
  running = false;
  if (rafId) {
    caf(rafId);
    rafId = 0;
  }
}

function startLoop() {
  if (running || !vis || tabHidden || contextLost || !gl) return;
  running = true;
  last = performance.now();
  rafId = raf(frame);
}

function frame(now) {
  if (!running || !vis || tabHidden || contextLost) {
    running = false;
    rafId = 0;
    return;
  }
  rafId = raf(frame);
  let dtms = now - last;
  last = now;
  if (dtms > 50) dtms = 50;
  if (dtms <= 0) dtms = 1;
  const dt = dtms / 1000;
  emaDt = emaDt * 0.94 + dtms * 0.06;
  if (cool > 0) cool--;
  else if (emaDt > 24 && tier < 2) { setTier(tier + 1); cool = 110; up = 0; }
  else if (emaDt < 14.6 && tier > 0) { if (++up > 140) { setTier(tier - 1); cool = 110; up = 0; } }
  else up = 0;

  if (!t0) t0 = now;
  if (introT0 < 0) introT0 = now;
  const it = now - introT0;
  const tSec = (now - t0) / 1000;

  if (!introDone) {
    let done = true;
    for (let i = 0; i < na; i++) {
      const i2 = i * 2;
      const dl = phA[i] * 0.00048828 * STAG;
      let l = (it - dl) / INTRO_DUR;
      if (l < 1) done = false;
      if (l < 0) l = 0;
      else if (l > 1) l = 1;
      const e = 1 - Math.pow(1 - l, 3);
      pos[i2] = start[i2] + (hx[i] - start[i2]) * e;
      pos[i2 + 1] = start[i2 + 1] + (hy[i] - start[i2 + 1]) * e;
      vel[i2] = 0;
      vel[i2 + 1] = 0;
    }
    if (done) {
      introDone = true;
      if (!introNotified) {
        introNotified = true;
        self.postMessage({ type: 'intro-done' });
      }
    }
  } else {
    if (!introNotified) {
      introNotified = true;
      self.postMessage({ type: 'intro-done' });
    }
    const tb = tSec * 300;
    const sx = mx - pmx;
    const sy = my - pmy;
    const L2s = sx * sx + sy * sy;
    const L = Math.sqrt(L2s);
    const sxL = L > 0.5 ? sx / L : 0;
    const syL = L > 0.5 ? sy / L : 0;
    const g = Math.min(1, Math.max(0, (L * 1000 / dtms - 400) / 800));
    const imp = Math.min(L, 60) * SWIPE * g;
    for (let i = 0; i < na; i++) {
      const i2 = i * 2;
      let x = pos[i2], y = pos[i2 + 1], vx = vel[i2], vy = vel[i2 + 1];
      let ux, uy, dn2;
      if (L2s > 0.25) {
        let t = ((x - pmx) * sx + (y - pmy) * sy) / L2s;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        ux = x - (pmx + sx * t);
        uy = y - (pmy + sy * t);
        dn2 = ux * ux + uy * uy;
        if (dn2 < 0.25) { ux = -sy; uy = sx; dn2 = 4; }
      } else {
        ux = x - mx;
        uy = y - my;
        dn2 = ux * ux + uy * uy;
      }
      if (dn2 < R2) {
        const dn = Math.sqrt(dn2);
        let w = 1 - dn / R;
        w *= w;
        let uxn, uyn;
        if (dn > 0.5) { uxn = ux / dn; uyn = uy / dn; }
        else if (L > 0.5) { uxn = -syL; uyn = sxL; }
        else { uxn = 1; uyn = 0; }
        const f = w * FORCE * dt + w * imp;
        const sw = f * SWIRL;
        vx += uxn * f - uyn * sw;
        vy += uyn * f + uxn * sw;
        if (g > 0) {
          const dr = w * DRAG * g;
          vx += sxL * dr;
          vy += syL * dr;
        }
      }
      const b = tb * spd[i];
      const wx = SIN[(b + phA[i]) & 2047] * WOBB;
      const wy = SIN[(b * 1.31 + phB[i]) & 2047] * WOBB;
      const k = kk[i] * dt;
      vx += (hx[i] + wx - x) * k;
      vy += (hy[i] + wy - y) * k;
      const dm = 1 - DAMP * dt;
      vx *= dm;
      vy *= dm;
      const s2 = vx * vx + vy * vy;
      if (s2 > VMAX2) {
        const s = VMAX / Math.sqrt(s2);
        vx *= s;
        vy *= s;
      }
      x += vx * dt;
      y += vy * dt;
      const ax = x - hx[i], ay = y - hy[i], ad2 = ax * ax + ay * ay;
      if (ad2 > MAXD2) {
        const s = MAXD / Math.sqrt(ad2);
        x = hx[i] + ax * s;
        y = hy[i] + ay * s;
      }
      pos[i2] = x;
      pos[i2 + 1] = y;
      vel[i2] = vx;
      vel[i2 + 1] = vy;
    }
  }
  pmx = mx;
  pmy = my;

  const al = 0.9 * Math.min(1, it / 650);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(uRes, canvas.width, canvas.height);
  gl.uniform1f(uSc, dpr * rs);
  gl.uniform1f(uAl, al);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos.subarray(0, na * 2));
  gl.drawArrays(gl.POINTS, 0, na);
  frameCount++;
  postStats(now, false);
}

function initWorker(msg) {
  try {
    canvas = msg.canvas;
    RM = !!msg.rm;
    vis = msg.vis !== false;
    tabHidden = !!msg.hidden;
    WOBB = RM ? 0 : 1.25;
    INTRO_DUR = RM ? 0 : 1250;
    STAG = RM ? 0 : 430;
    introDone = INTRO_DUR === 0;

    if (!self.__BF_DOTS_DATA) {
      importScripts('butterfly-dots-data.js');
    }
    const D = self.__BF_DOTS_DATA;
    if (!D || !D.mask || !D.col) {
      throw new Error('Missing butterfly dot data');
    }

    gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false
    });
    if (!gl) {
      self.postMessage({ type: 'init-failed', reason: 'webgl-unavailable' });
      return;
    }

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      contextLost = true;
      stopLoop();
      self.postMessage({ type: 'context-lost' });
    });

    const rnd = mulberry(0x1F123B);
    GW = D.gw;
    GH = D.gh;
    STEP = D.step;
    N = D.count;
    na = N;

    const mask = b64(D.mask);
    const colb = b64(D.col);
    ugx = new Uint16Array(N);
    ugy = new Uint16Array(N);
    cr = new Uint8Array(N);
    cg = new Uint8Array(N);
    cb = new Uint8Array(N);

    let minX = GW, maxX = 0, minY = GH, maxY = 0;
    {
      let p = 0, c = 0;
      const total = GW * GH;
      for (let i = 0; i < total; i++) {
        if ((mask[i >> 3] >> (i & 7)) & 1) {
          const gx = i % GW;
          const gy = (i / GW) | 0;
          ugx[p] = gx;
          ugy[p] = gy;
          if (gx < minX) minX = gx;
          if (gx > maxX) maxX = gx;
          if (gy < minY) minY = gy;
          if (gy > maxY) maxY = gy;
          const o = c * 3;
          cr[p] = colb[o];
          cg[p] = colb[o + 1];
          cb[p] = colb[o + 2];
          p++;
          c++;
        }
      }
    }
    bx0 = minX * STEP;
    by0 = minY * STEP;
    bw = (maxX - minX + 1) * STEP;
    bh = (maxY - minY + 1) * STEP;
    bcx = bx0 + bw * 0.5;
    bcy = by0 + bh * 0.5;

    for (let i = N - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      let t;
      t = ugx[i]; ugx[i] = ugx[j]; ugx[j] = t;
      t = ugy[i]; ugy[i] = ugy[j]; ugy[j] = t;
      t = cr[i]; cr[i] = cr[j]; cr[j] = t;
      t = cg[i]; cg[i] = cg[j]; cg[j] = t;
      t = cb[i]; cb[i] = cb[j]; cb[j] = t;
    }

    hx = new Float32Array(N);
    hy = new Float32Array(N);
    pos = new Float32Array(N * 2);
    vel = new Float32Array(N * 2);
    start = new Float32Array(N * 2);
    kk = new Float32Array(N);
    spd = new Float32Array(N);
    phA = new Float32Array(N);
    phB = new Float32Array(N);
    sj = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      kk[i] = 30 + rnd() * 22;
      spd[i] = 0.55 + rnd() * 0.9;
      phA[i] = (rnd() * 2048) | 0;
      phB[i] = (rnd() * 2048) | 0;
      sj[i] = 0.78 + rnd() * 0.5;
    }

    const VSH = 'attribute vec2 aPos;attribute vec3 aCol;attribute float aSize;uniform vec2 uRes;uniform float uSc;varying vec3 vCol;void main(){vCol=aCol;vec2 c=(aPos*uSc)/uRes*2.0-1.0;gl_Position=vec4(c.x,-c.y,0.0,1.0);gl_PointSize=max(1.0,aSize*uSc);}';
    const FSH = 'precision mediump float;varying vec3 vCol;uniform float uAl;void main(){vec2 d=gl_PointCoord-vec2(0.5);float r=length(d)*2.0;float a=smoothstep(1.0,0.45,r);gl_FragColor=vec4(vCol,uAl*a);}';
    function sh(type, src) {
      const o = gl.createShader(type);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      return o;
    }
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VSH));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FSH));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);

    const locPos = gl.getAttribLocation(pr, 'aPos');
    const locCol = gl.getAttribLocation(pr, 'aCol');
    const locSize = gl.getAttribLocation(pr, 'aSize');
    uRes = gl.getUniformLocation(pr, 'uRes');
    uSc = gl.getUniformLocation(pr, 'uSc');
    uAl = gl.getUniformLocation(pr, 'uAl');

    colBuf = gl.createBuffer();
    posBuf = gl.createBuffer();
    sAb = new ArrayBuffer(N * 8);
    const su8 = new Uint8Array(sAb);
    sf32 = new Float32Array(sAb);
    for (let i = 0; i < N; i++) {
      const o = i * 8;
      su8[o] = cr[i];
      su8[o + 1] = cg[i];
      su8[o + 2] = cb[i];
      su8[o + 3] = 255;
    }

    applyLayout(msg.layout, true);

    gl.enableVertexAttribArray(locCol);
    gl.vertexAttribPointer(locCol, 3, gl.UNSIGNED_BYTE, true, 8, 0);
    gl.enableVertexAttribArray(locSize);
    gl.vertexAttribPointer(locSize, 1, gl.FLOAT, false, 8, 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 8, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    for (let i = 0; i < N; i++) {
      const i2 = i * 2;
      if (introDone) {
        pos[i2] = hx[i];
        pos[i2 + 1] = hy[i];
      } else {
        start[i2] = rnd() * cw;
        start[i2 + 1] = rnd() * ch;
        pos[i2] = start[i2];
        pos[i2 + 1] = start[i2 + 1];
      }
    }
    posInit = true;

    self.postMessage({ type: 'ready', n: N });
    postStats(performance.now(), true);
    if (vis && !tabHidden) startLoop();
  } catch (err) {
    self.postMessage({ type: 'init-failed', reason: err && err.message ? err.message : String(err) });
  }
}

self.onmessage = function (e) {
  const msg = e.data;
  if (!msg || !msg.type) return;
  switch (msg.type) {
    case 'init':
      initWorker(msg);
      break;
    case 'resize':
      applyLayout(msg.layout, false);
      break;
    case 'pointer':
      if (msg.x < -1e4) {
        mx = -1e5;
        my = -1e5;
      } else {
        if (mx < -1e4) { pmx = msg.x; pmy = msg.y; }
        mx = msg.x;
        my = msg.y;
      }
      break;
    case 'burst':
      if (mx < -1e4) { pmx = msg.x; pmy = msg.y; }
      mx = msg.x;
      my = msg.y;
      burst(msg.x, msg.y);
      break;
    case 'visibility':
      vis = !!msg.vis;
      tabHidden = !!msg.hidden;
      if (vis && !tabHidden && !contextLost) startLoop();
      else stopLoop();
      break;
  }
};
