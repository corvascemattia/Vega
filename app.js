/* VEGA — phone: the hologram core; desktop: a full data dashboard. Standalone React app (no build step). */
(() => {
'use strict';

/* ───────── Theme: every colour is the original palette turned to the chosen hue ───────── */
const rgb2hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let hh = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; }
  return [hh, s, l]; };
const hsl2rgb = (hh, s, l) => { hh = ((hh % 360) + 360) % 360 / 360; const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return s === 0 ? [l, l, l].map(v => Math.round(v * 255)) : [f(hh + 1 / 3), f(hh), f(hh - 1 / 3)].map(v => Math.round(v * 255)); };
const BASE_HUE = Math.round(rgb2hsl(0xcf, 0xe0, 0x6a)[0]);
const KEEP = /^(ff8a66|255,138,102|255,176,112)$/i; /* the warning orange stays orange */
let SHIFT = 0, RC = new Map(), RS = new WeakMap();
const turn = (r, g, b) => { const [hh, s, l] = rgb2hsl(r, g, b); return hsl2rgb(hh + SHIFT, s, l); };
const hx = n => n.toString(16).padStart(2, '0');
const recolor = str => {
  if (!SHIFT || typeof str !== 'string' || (str.indexOf('#') < 0 && str.indexOf('rgb') < 0)) return str;
  let v = RC.get(str);
  if (v === undefined) {
    v = str.replace(/#([0-9a-fA-F]{6})\b|(rgba?\()\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g, (m, hex, pre, r, g, b) => {
      if (hex) { if (KEEP.test(hex)) return m; const n = parseInt(hex, 16), c = turn(n >> 16, (n >> 8) & 255, n & 255); return '#' + c.map(hx).join(''); }
      if (KEEP.test(`${r},${g},${b}`)) return m; return pre + turn(+r, +g, +b).join(',');
    });
    RC.set(str, v);
  }
  return v;
};
const setHue = hue => {
  const sh = Math.round(((hue - BASE_HUE) % 360 + 360) % 360 * 4) / 4;
  if (sh === SHIFT) return; SHIFT = sh; RC = new Map(); RS = new WeakMap();
  const root = document.documentElement; root.style.setProperty('--acc', recolor('#cfe06a'));
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', recolor('#070705'));
};
const hueHex = hue => { const c = hsl2rgb(hue, rgb2hsl(0xcf, 0xe0, 0x6a)[1], rgb2hsl(0xcf, 0xe0, 0x6a)[2]); return '#' + c.map(hx).join(''); };
/* Canvas colours go through the same turn. */
(() => {
  const C = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (C) ['fillStyle', 'strokeStyle', 'shadowColor'].forEach(k => { const d = Object.getOwnPropertyDescriptor(C, k); if (d && d.set) Object.defineProperty(C, k, { configurable: true, get: d.get, set(v) { d.set.call(this, recolor(v)); } }); });
  if (window.CanvasGradient) { const a = CanvasGradient.prototype.addColorStop; CanvasGradient.prototype.addColorStop = function (o, c) { return a.call(this, o, recolor(c)); }; }
})();
const recolorStyle = o => { let v = RS.get(o); if (!v) { v = {}; for (const k in o) v[k] = recolor(o[k]); RS.set(o, v); } return v; };
const h = (t, p, ...c) => {
  if (SHIFT && typeof t === 'string' && p && p.style && !p['data-raw']) p = Object.assign({}, p, { style: recolorStyle(p.style) });
  return React.createElement(t, p, ...c);
};

const cssCache = new Map();
const css = str => {
  if (cssCache.has(str)) return cssCache.get(str);
  const o = {};
  for (const decl of str.split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const k = decl.slice(0, i).trim(), v = decl.slice(i + 1).trim();
    if (k) o[k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  cssCache.set(str, o);
  return o;
};
const st = (base, extra) => Object.assign({}, css(base), extra);

/* Layout: a phone (or installed app, or a narrow window) gets the simple hologram layout; a wide screen gets the dashboard. */
const mq = q => window.matchMedia && window.matchMedia(q).matches;
// Phones never reach this width; a PC window (browser or installed app) gets the dashboard. Settings → Vista can force either.
/* A phone is recognised from its physical screen, not the window: at launch (or in "desktop site" mode) the window size can lie. */
const IS_PHONE = (() => { try { const sw = Math.min(screen.width, screen.height), coarse = mq('(pointer: coarse)'); return (coarse && sw < 600) || /iPhone|iPod|Android.+Mobile|Mobile.+Firefox/i.test(navigator.userAgent); } catch (e) { return false; } })();
const autoDesk = () => !IS_PHONE && window.innerWidth >= 900 && window.innerHeight >= 520;
const isDesk = view => IS_PHONE ? false : view === 'desk' ? true : view === 'phone' ? false : autoDesk();
const TOP = 'calc(env(safe-area-inset-top) + 8px)';
const BOT = 'calc(env(safe-area-inset-bottom) + 64px)';

/* Saved between visits (this device only). */
const SAVE_KEY = 'vega-v2';
const SAVED = ['items', 'sources', 'tgt', 'persona', 'voice', 'calm', 'briefing', 'locked', 'onboarded', 'view', 'hue', 'cycle', 'theme', 'sound'];
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } };

/* Palette (the original VEGA colours). */
const P = { bg: '#0c0d07', deep: '#070705', ink: '#e9ecd2', hi: '#f3f5e2', acc: '#cfe06a', dim: '#9da082', mute: '#6a6d55', faint: '#5a5d48', line: '#26281c', line2: '#2c2e1f', row: '#1c1e14', warn: '#ff8a66', rgb: '207,224,106' };
const FIELD_THEME = { acc: P.acc, rgb: P.rgb, mute: P.mute };
const BIG_H = "'Big Shoulders Display', sans-serif", BIG_T = "'IBM Plex Mono', monospace";
let BIG = BIG_H, THEME = 'holo';
const pad2 = n => String(n).padStart(2, '0');
const clock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
const WEEK_H = [6.5, 4.1, 5.2, 3.4, 6.0, 2.2, 1.0];
const INDEX_HIST = [61, 66, 64, 70, 69, 72, 74, 78];
const AREAS_PREV = [74, 70, 52, 88, 26];
const AREAS = [['Lavoro', 82, 0], ['Salute', 64, 0], ['Sonno', 41, 1], ['Spese', 100, 1], ['Crescita', 30, 0]];

/* ───────── Cloud: one private account, phone and PC linked live (Firebase) ───────── */
const FB_CONFIG = {
  apiKey: 'AIzaSyCDTYcO4GLJZSLcAgs2WmEZXhAIMPzMNAQ',
  authDomain: 'vega-b6ade.firebaseapp.com',
  databaseURL: 'https://vega-b6ade-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'vega-b6ade',
  storageBucket: 'vega-b6ade.firebasestorage.app',
  messagingSenderId: '287485632709',
  appId: '1:287485632709:web:a05ffb907eda1e4c3ed0ac',
};
const FB = (() => { try { if (!window.firebase) return null; const app = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(FB_CONFIG); return { auth: firebase.auth(), db: firebase.database(), TS: firebase.database.ServerValue.TIMESTAMP }; } catch (e) { console.warn('cloud', e); return null; } })();
/* What both devices share; view mode and onboarding stay per device. */
const SHARED = ['items', 'sources', 'tgt', 'persona', 'voice', 'calm', 'briefing', 'locked', 'hue', 'cycle', 'theme', 'sound', 'mirror'];
const DEV_OLD = (() => { try { let d = localStorage.getItem('vega-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('vega-dev', d); } return d; } catch (e) { return Math.random().toString(36).slice(2, 10); } })();
const SES = Math.random().toString(36).slice(2, 8);
/* One id per open window: the browser tab and the installed app on the same PC are two separate ends of the link. */
const DEV = DEV_OLD + '-' + SES;
const arr = v => Array.isArray(v) ? v.filter(Boolean) : v && typeof v === 'object' ? Object.values(v) : [];
const itemKey = it => it.id || [it.title, it.tipo, it.quando].join('|');
const AUTH_ERR = { 'auth/invalid-credential': 'Email o password non corrette.', 'auth/wrong-password': 'Email o password non corrette.', 'auth/user-not-found': 'Email o password non corrette.', 'auth/invalid-email': 'L’email non è scritta bene.', 'auth/too-many-requests': 'Troppi tentativi. Riprova tra qualche minuto.', 'auth/network-request-failed': 'Nessuna connessione a internet.', 'auth/missing-password': 'Scrivi la password.' };
/* Taps and spins arriving from the other device, read by every core each frame. */
const REMOTE = { tapN: 0, spinAcc: 0 };

/* Live signals the canvases read every frame (no React re-render needed). */
const VOX = { lvl: 0, real: false, kickT: 0 };            /* voice loudness: mic (real) or word beats (kickT) */
const TILT = { x: 0, y: 0, on: false, asked: false };     /* phone tilt, -1..1 */
let INTRO_DONE = false;
const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const kick = () => { VOX.kickT = performance.now(); };
/* Time of day: brighter and quicker in the morning, slower and warmer at night. */
const TOD = () => { const d = new Date(), t = d.getHours() + d.getMinutes() / 60;
  return t >= 6 && t < 11 ? { spd: 1.25, bright: 1.12, warm: 0 } : t < 18 ? { spd: 1, bright: 1, warm: 0 } : t < 22 ? { spd: .8, bright: .94, warm: .35 } : { spd: .6, bright: .84, warm: .6 }; };
const startTilt = () => {
  if (TILT.asked) return; TILT.asked = true;
  const go = () => window.addEventListener('deviceorientation', e => { if (e.gamma == null) return; TILT.on = true; TILT.x = Math.max(-1, Math.min(1, e.gamma / 30)); TILT.y = Math.max(-1, Math.min(1, ((e.beta || 0) - 45) / 30)); });
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === 'function') D.requestPermission().then(r => { if (r === 'granted') go(); }).catch(() => {});
  else if (D) go();
};
const CS = {
  idle: { rot: .05, amp: .07, ripple: 0, bright: .62, swirl: 0 },
  listening: { rot: .08, amp: .12, ripple: .25, bright: .82, swirl: 0 },
  voice: { rot: .1, amp: .2, ripple: 1, bright: 1, swirl: 0 },
  working: { rot: .32, amp: .1, ripple: 0, bright: .92, swirl: 1 },
  speaking: { rot: .12, amp: .16, ripple: .55, bright: 1, swirl: .2 },
};
const nz = (x, y, z, t) => Math.sin(x * 2.1 + t * .6) * Math.sin(y * 1.8 - t * .45) * Math.sin(z * 2.4 + t * .5) + .5 * Math.sin(x * 4.2 - t * .9 + y) * Math.sin(z * 3.7 + t * .7);
const unit = () => { const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1); return [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]; };

class Core extends React.Component {
  constructor(p) {
    super(p); this.ref = React.createRef(); this.L = { ...CS.idle }; this.ang = 0;
    /* Pointer (mouse or finger): the core leans toward it, particles part around it, a drag spins it. */
    this.ptr = { x: 0, y: 0, on: false, down: false, lx: 0, ly: 0, moved: 0 }; this.inf = 0; this.ty = 0; this.tp = 0; this.spin = 0; this.pressT = null; this.T = 0;
    const pos = e => { const r = this.ref.current.getBoundingClientRect(); this.ptr.x = (e.clientX - r.left) * this.props.size / r.width; this.ptr.y = (e.clientY - r.top) * this.props.size / r.height; };
    this.ev = {
      onPointerDown: e => { pos(e); Object.assign(this.ptr, { on: true, down: true, lx: e.clientX, ly: e.clientY, moved: 0 }); this.pressT = this.T; this.props.onLink && this.props.onLink('tap'); },
      onPointerMove: e => { pos(e); const p = this.ptr; p.on = true; if (p.down) { const dx = e.clientX - p.lx, dy = e.clientY - p.ly; this.spin += dx * .03; this.props.onLink && this.props.onLink('spin', dx * .03); p.moved += Math.abs(dx) + Math.abs(dy); p.lx = e.clientX; p.ly = e.clientY; } },
      onPointerUp: e => { this.ptr.down = false; if (e.pointerType !== 'mouse') this.ptr.on = false; },
      onPointerLeave: () => { this.ptr.on = false; this.ptr.down = false; },
      onPointerCancel: () => { this.ptr.on = false; this.ptr.down = false; },
      onClickCapture: e => { if (this.ptr.moved > 12) { e.stopPropagation(); this.ptr.moved = 0; } },
    };
  }
  componentDidMount() {
    const c = this.ref.current, S = this.props.size, d = Math.min(2, window.devicePixelRatio || 1);
    c.width = S * d; c.height = S * d; const x = c.getContext('2d'); x.scale(d, d);
    const N = this.props.count || 1300;
    const ARCS = Array.from({ length: 7 }, () => { const A = unit(); let B = unit(); while (A[0] * B[0] + A[1] * B[1] + A[2] * B[2] > .6) B = unit(); return { A, B, h: .22 + Math.random() * .28 }; });
    const P = [];
    for (let i = 0; i < N; i++) {
      if (i < N * .14) P.push({ fil: true, arc: ARCS[i % 7], t: Math.random(), sp: .03 + Math.random() * .05, off: (Math.random() - .5) * .06, s: Math.random() });
      else { const [dx, dy, dz] = unit(); P.push({ dx, dy, dz, r: Math.pow(Math.random(), .45), s: Math.random(), ph: Math.random() * 6.28 }); }
    }
    /* Intro: particles fly in from all over and gather into the core (once per visit). */
    this.intro = this.props.intro && !INTRO_DONE && !RM; if (this.props.intro) INTRO_DONE = true;
    for (const p of P) { const a = Math.random() * 6.283, d = S * (.55 + Math.random() * .9); p.x0 = S / 2 + Math.cos(a) * d; p.y0 = S / 2 + Math.sin(a) * d; p.dl = Math.random() * .55; }
    this.vl = 0; let tod = TOD(), todAt = 0;
    let t0 = performance.now();
    const loop = now => {
      const dt = Math.min(50, now - t0) / 1000; t0 = now; const T = now / 1000; this.T = T;
      if (T - todAt > 30) { tod = TOD(); todAt = T; }
      if (this.intro && this.iT == null) this.iT = T;
      const ip = this.intro ? Math.min(1, (T - this.iT) / 1.9) : 1; if (ip >= 1) this.intro = false;
      const tg = CS[this.props.state] || CS.idle, L = this.L, f = Math.min(1, dt * 3), calm = (this.props.calm ? .4 : 1) * tod.spd;
      for (const k in tg) L[k] += (tg[k] - L[k]) * f;
      this.ang += dt * L.rot * calm;
      if (this.props.pulse !== this.lp) { if (this.lp !== undefined) this.pT = T; this.lp = this.props.pulse; }
      const pk = this.pT ? (T - this.pT) / 1.5 : 9;
      const boom = pk >= 1 ? 0 : pk < .22 ? -(pk / .22) * .35 : Math.sin(Math.PI * (pk - .22) / .78) * (1 - pk) * 1.5;
      if (pk < 1) this.ang += dt * 1.6 * (1 - pk);
      const pt = this.ptr, live = this.props.interactive;
      this.inf += ((live && pt.on ? 1 : 0) - this.inf) * Math.min(1, dt * 5);
      const tl = live && TILT.on && !pt.on;
      this.ty += ((live && pt.on ? (pt.x / S - .5) * 1.1 : tl ? TILT.x * .7 : 0) - this.ty) * Math.min(1, dt * 3);
      this.tp += ((live && pt.on ? (pt.y / S - .5) * .9 : tl ? TILT.y * .45 : 0) - this.tp) * Math.min(1, dt * 3);
      /* voice: real mic level while listening (where available), word beats while VEGA talks */
      const kv = VOX.kickT ? Math.exp(-(now - VOX.kickT) / 200) : 0, vt = Math.max(VOX.real ? VOX.lvl : 0, kv);
      this.vl += (vt - this.vl) * Math.min(1, dt * 14); const vl = this.vl, voiced = VOX.real || now - VOX.kickT < 1500;
      if (this.rTap === undefined) { this.rTap = REMOTE.tapN; this.rSpin = REMOTE.spinAcc; }
      if (REMOTE.tapN !== this.rTap) { this.rTap = REMOTE.tapN; this.pressT = T; }
      if (REMOTE.spinAcc !== this.rSpin) { this.spin += REMOTE.spinAcc - this.rSpin; this.rSpin = REMOTE.spinAcc; }
      if (this.props.send !== this.ls) { if (this.ls !== undefined && this.props.send) this.sT = T; this.ls = this.props.send; }
      const sk = this.sT ? (T - this.sT) / 1.3 : 9, send = sk < 1 ? sk : 0;
      if (this.props.beat !== this.lb) { if (this.lb !== undefined && this.props.beat) this.bT = T; this.lb = this.props.beat; }
      const bk = this.bT ? (T - this.bT) / 1.6 : 9, beat = bk < 1 ? Math.sin(Math.PI * bk) * (1 - bk) : 0;
      this.ang += this.spin * dt; this.spin *= Math.exp(-dt * 1.6);
      const pr = this.pressT == null ? 9 : (T - this.pressT) / .7, tap = pr < 1 ? Math.sin(Math.PI * pr) * (1 - pr) * .5 : 0;
      const boom2 = boom + tap + beat * .6 + vl * .22, inf = this.inf, rad = S * .22;
      const cx = S / 2, R = S * .31, b = Math.min(1.9, (L.bright + Math.abs(boom2) * .9 + inf * .22 + vl * .3) * tod.bright) * (.35 + .65 * ip), ct = Math.cos(.3 + this.tp), sn = Math.sin(.3 + this.tp), rip = L.ripple * (this.props.calm ? .5 : 1);
      const env = voiced ? .2 + vl * 1.3 : (.55 + .45 * Math.sin(T * 6.3) * Math.sin(T * 2.1 + 1)) * (.7 + .3 * Math.sin(T * 17));
      x.clearRect(0, 0, S, S); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 1;
      const glow = (r, col) => { const g = x.createRadialGradient(cx, cx, 0, cx, cx, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); };
      glow(R * 1.75, `rgba(170,195,80,${.10 * b})`);
      glow(R * 1.05, `rgba(215,230,120,${.20 * b + .08 * rip * env})`);
      glow(R * .5, `rgba(255,250,205,${.5 * b + .2 * rip * env})`);
      if (tod.warm) glow(R * 1.3, `rgba(255,176,112,${.07 * tod.warm * b})`);
      for (const p of P) {
        let X, Y, Z, col;
        if (p.fil) {
          p.t = (p.t + dt * p.sp * calm * (1 + L.swirl * 3)) % 1;
          const { A, B, h: hh } = p.arc, t = p.t;
          const vx = A[0] + (B[0] - A[0]) * t, vy = A[1] + (B[1] - A[1]) * t, vz = A[2] + (B[2] - A[2]) * t;
          const n = Math.hypot(vx, vy, vz), rr = .95 + hh * Math.sin(Math.PI * t) * (1 + .4 * rip * env) + p.off;
          X = vx / n * rr; Y = vy / n * rr; Z = vz / n * rr; col = '#f2f8b0';
        } else {
          const rr = p.r * (1 + L.amp * nz(p.dx * 1.4, p.dy * 1.4, p.dz * 1.4, T * .6 * calm) + rip * env * .12 * Math.sin(T * 10 + p.r * 12 + p.dy * 6));
          X = p.dx * rr; Y = p.dy * rr; Z = p.dz * rr;
          col = p.r < .35 ? '#fffbe2' : p.r < .7 ? '#e6f198' : '#b6c955';
        }
        if (boom2) { const sc = 1 + boom2 * (p.fil ? .3 : .55 * (1 - p.r * .4)); X *= sc; Y *= sc; Z *= sc; }
        const a = this.ty + this.ang * (p.fil ? 1 : 1 + (1 - p.r) * .9) + L.swirl * (p.fil ? 0 : (1 - p.r) * T * .4);
        const ca = Math.cos(a), sa = Math.sin(a);
        const X2 = X * ca + Z * sa; let Z2 = -X * sa + Z * ca; const Y2 = Y * ct - Z2 * sn; Z2 = Y * sn + Z2 * ct;
        const k = 1.9 / (2.6 - Z2); let sx = cx + X2 * R * k, sy = cx + Y2 * R * k;
        if (ip < 1) { const k = Math.max(0, Math.min(1, (ip * 1.9 - p.dl) / 1.25)), e = 1 - Math.pow(1 - k, 3); sx = p.x0 + (sx - p.x0) * e; sy = p.y0 + (sy - p.y0) * e; }
        if (beat) sy += beat * p.s * p.s * S * .07;
        if (send && p.s > .45) { const k = Math.max(0, (send - (1 - p.s) * .5) / .7); if (k > 0) { sy -= k * k * S * (.9 + p.s); sx += (sx - cx) * k * .25; } }
        if (inf > .01) { const ex = sx - pt.x, ey = sy - pt.y, dd = Math.hypot(ex, ey) || 1; if (dd < rad) { const f = (1 - dd / rad), push = f * f * rad * .55 * inf; sx += ex / dd * push; sy += ey / dd * push; } }
        const dep = Math.max(0, Math.min(1, (Z2 + 1.3) / 2.6));
        const al = (.22 + .78 * dep) * b * (p.fil ? .5 : (1 - p.r * .5)) * (.8 + .2 * Math.sin(T * 1.6 + (p.ph || p.t * 6)));
        x.fillStyle = col;
        if (dep > .82 && p.s > .9) { x.globalAlpha = al * .16; x.beginPath(); x.arc(sx, sy, 3 + p.s * 3, 0, 6.283); x.fill(); }
        else if (p.s > .96) { x.globalAlpha = Math.min(1, al * 1.2); x.beginPath(); x.arc(sx, sy, 1.5, 0, 6.283); x.fill(); x.globalAlpha = al * .15; x.beginPath(); x.arc(sx, sy, 5, 0, 6.283); x.fill(); }
        else { x.globalAlpha = Math.min(1, al); const z = .6 + p.s * p.s * 1.1; x.fillRect(sx, sy, z, z); }
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  componentWillUnmount() { cancelAnimationFrame(this.raf); }
  render() { return h('canvas', Object.assign({ ref: this.ref, style: { width: this.props.size, height: this.props.size, display: 'block', touchAction: this.props.interactive ? 'none' : 'auto' } }, this.props.interactive ? this.ev : {})); }
}

/* ───────────── Particle field: a flowing ribbon with a grainy edge ───────────── */
const FS = {
  idle: { spd: .5, amp: .15, ripple: 0, bright: .72, scan: 0 },
  listening: { spd: .8, amp: .3, ripple: .4, bright: .86, scan: 0 },
  voice: { spd: 1.3, amp: .65, ripple: 1, bright: 1, scan: 0 },
  working: { spd: 2.4, amp: .25, ripple: .2, bright: .95, scan: 1 },
  speaking: { spd: 1, amp: .42, ripple: .7, bright: 1, scan: .3 },
};
const nf = (x, y, t) => Math.sin(x * 2.1 + t * .6) * Math.sin(y * 1.8 - t * .45) + .5 * Math.sin(x * 4.2 - t * .9 + y);

class Field extends React.Component {
  constructor(p) { super(p); this.ref = React.createRef(); this.wrap = React.createRef(); this.L = { ...FS.idle }; }
  resize() {
    const c = this.ref.current, r = this.wrap.current.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    c.width = this.W * d; c.height = this.H * d; c.style.width = this.W + 'px'; c.style.height = this.H + 'px';
    this.x.setTransform(d, 0, 0, d, 0, 0);
  }
  componentDidMount() {
    this.x = this.ref.current.getContext('2d');
    this.resize();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.wrap.current);
    const N = this.props.count || 1700, P = [], OFF = [-.62, -.34, -.1, .12, .38];
    for (let i = 0; i < N; i++) {
      const r = Math.random();
      if (i < N * .4) P.push({ k: 0, u: r, v: OFF[i % 5] + (Math.random() - .5) * .05, sp: .05 + Math.random() * .05, s: Math.random() });
      else P.push({ k: 1, u: r, v: (Math.random() < .86 ? 1 : -1) * (.75 + Math.pow(Math.random(), .7) * 1.2), sp: .015 + Math.random() * .03, s: Math.random(), ph: Math.random() * 6.28, acc: Math.random() < .62 });
    }
    this.P = P;
    let t0 = performance.now();
    const loop = now => {
      const dt = Math.min(50, now - t0) / 1000; t0 = now; const T = now / 1000;
      const tg = FS[this.props.state] || FS.idle, L = this.L, f = Math.min(1, dt * 3);
      for (const k in tg) L[k] += (tg[k] - L[k]) * f;
      this.draw(dt * L.spd * (this.props.calm ? .4 : 1), T);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  componentWillUnmount() { cancelAnimationFrame(this.raf); this.ro && this.ro.disconnect(); }
  pt(u, T, amp) {
    const W = this.W, H = this.H;
    return [W * (-.08 + 1.16 * u), H * (.94 - .82 * Math.pow(Math.max(0, u), 1.7)) + Math.sin(u * 5 + T * .8) * H * .022 * (1 + amp * 4)];
  }
  draw(step, T) {
    const x = this.x, W = this.W, H = this.H, L = this.L, th = this.props.theme, b = L.bright;
    x.clearRect(0, 0, W, H);
    // grid + right axis
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.font = '8px "IBM Plex Mono", monospace'; x.textAlign = 'right';
    for (let i = 1; i < 10; i++) {
      const y = H * (1 - i / 10);
      x.fillStyle = 'rgba(255,255,255,.035)'; x.fillRect(0, y, W - 26, 1);
      x.fillStyle = th.mute; x.fillText('0.' + i, W - 4, y + 3);
    }
    if (L.scan > .02) { const sx = ((T * .45) % 1) * W; x.globalAlpha = .5 * L.scan; x.fillStyle = th.acc; x.fillRect(sx, 0, 1, H); x.globalAlpha = 1; }
    // particles
    x.globalCompositeOperation = 'lighter';
    const pp = (T * .33) % 1, amp = L.amp;
    const groups = [[th.acc, p => p.k === 1 && p.acc], ['#e9eee9', p => p.k === 1 && !p.acc], ['#f6f8f6', p => p.k === 0]];
    for (const p of this.P) p.u = (p.u + step * p.sp) % 1;
    for (const [col, test] of groups) {
      x.fillStyle = col;
      for (const p of this.P) {
        if (!test(p)) continue;
        const u = p.u, [cx, cy] = this.pt(u, T, amp), [nx2, ny2] = this.pt(u + .01, T, amp);
        let dx = nx2 - cx, dy = ny2 - cy; const len = Math.hypot(dx, dy) || 1; const nx = -dy / len, ny = dx / len;
        const w = H * (.045 + .2 * u);
        let off = p.v * w;
        if (p.k === 1) off += nf(u * 6, p.ph, T * .7) * w * .35 * (1 + amp * 2);
        const px = cx + nx * off, py = cy + ny * off;
        const pulse = L.ripple * Math.exp(-((u - pp) ** 2) / .003);
        const fade = Math.min(1, u * 6) * Math.min(1, (1 - u) * 8);
        let al = (p.k === 0 ? .24 : .5 + .3 * Math.sin(T * 1.7 + p.ph)) * b * fade + pulse * .5;
        x.globalAlpha = Math.max(0, Math.min(1, al));
        const z = p.k === 0 ? .9 + p.s * .7 : .8 + p.s * p.s * 2.2 + pulse * 1.5;
        x.fillRect(px, py, z, z);
      }
    }
    // leader lines from callouts to the ribbon
    x.globalCompositeOperation = 'source-over'; x.strokeStyle = th.acc; x.lineWidth = .8;
    for (const l of this.props.links || []) {
      const [tx, ty] = this.pt(l.u, T, amp);
      x.globalAlpha = .75; x.beginPath(); x.moveTo(l.x * W, l.y * H); x.lineTo(tx, ty); x.stroke();
      x.globalAlpha = 1; x.beginPath(); x.arc(tx, ty, 2.6, 0, 6.283); x.stroke();
    }
    x.globalAlpha = 1;
  }
  render() {
    return h('div', { ref: this.wrap, style: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' } },
      h('canvas', { ref: this.ref, style: { display: 'block' } }));
  }
}


/* ───────── Stream: a data line made of moving particles ───────── */
class Stream extends React.Component {
  constructor(p) { super(p); this.ref = React.createRef(); this.wrap = React.createRef(); }
  resize() {
    const c = this.ref.current, r = this.wrap.current.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    c.width = this.W * d; c.height = this.H * d; c.style.width = this.W + 'px'; c.style.height = this.H + 'px';
    this.x.setTransform(d, 0, 0, d, 0, 0);
  }
  componentDidMount() {
    this.x = this.ref.current.getContext('2d'); this.resize();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.wrap.current);
    this.pts = Array.from({ length: this.props.count || 260 }, () => ({ t: Math.random(), sp: .03 + Math.random() * .07, o: (Math.random() - .5), s: Math.random(), ph: Math.random() * 6.28 }));
    this.dust = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), sp: .02 + Math.random() * .05, s: Math.random() }));
    this.born = performance.now();
    let t0 = performance.now();
    const loop = now => { const dt = Math.min(50, now - t0) / 1000; t0 = now; this.draw(dt, now / 1000, Math.min(1, (now - this.born) / 1100)); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }
  componentWillUnmount() { cancelAnimationFrame(this.raf); this.ro && this.ro.disconnect(); }
  y(t, T) {
    const d = this.props.data, n = d.length - 1, mn = Math.min(...d), mx = Math.max(...d), f = t * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const a = (d[i] - mn) / (mx - mn || 1), b = (d[i + 1] - mn) / (mx - mn || 1), m = (1 - Math.cos(k * Math.PI)) / 2;
    const top = 18, bot = this.props.labels ? 22 : 10;
    return top + (1 - (a + (b - a) * m)) * (this.H - top - bot) + Math.sin(t * 9 + T * 1.3) * 1.5;
  }
  draw(dt, T, grow) {
    const x = this.x, W = this.W, H = this.H, d = this.props.data, n = d.length - 1, padX = 14, X = t => padX + t * (W - padX * 2);
    const calm = this.props.calm ? .4 : 1, hi = this.props.hi;
    x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
    // baseline grid
    x.fillStyle = 'rgba(233,236,210,.05)'; for (let i = 1; i < 4; i++) x.fillRect(0, Math.round(H * i / 4), W, 1);
    // drifting dust
    x.fillStyle = P.acc;
    for (const p of this.dust) { p.y -= dt * p.sp * calm; if (p.y < 0) { p.y = 1; p.x = Math.random(); } x.globalAlpha = .15 + p.s * .25; x.fillRect(p.x * W, p.y * H, 1.2, 1.2); }
    // glowing line, drawn up to `grow`
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = `rgba(${P.rgb},.35)`; x.lineWidth = 1.2; x.beginPath();
    for (let t = 0; t <= grow + 1e-6; t += .01) { const px = X(t), py = this.y(t, T); t ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
    // particles flowing along the line
    for (const p of this.pts) {
      p.t = (p.t + dt * p.sp * calm) % 1; if (p.t > grow) continue;
      const px = X(p.t), py = this.y(p.t, T) + p.o * 7 * (1 + Math.sin(T * 2 + p.ph) * .5);
      x.globalAlpha = .35 + .5 * p.s; x.fillStyle = p.s > .8 ? '#fffbe2' : P.acc; const z = .8 + p.s * 1.6; x.fillRect(px, py, z, z);
    }
    // data points
    x.globalCompositeOperation = 'source-over';
    x.font = "10px 'IBM Plex Mono', monospace"; x.textAlign = 'center';
    d.forEach((v, i) => {
      const t = i / n; if (t > grow + 1e-6) return;
      const px = X(t), py = this.y(t, T), on = i === hi;
      x.globalAlpha = 1; x.fillStyle = on ? P.hi : P.acc;
      if (on) { const g = x.createRadialGradient(px, py, 0, px, py, 16); g.addColorStop(0, `rgba(${P.rgb},.55)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - 16, py - 16, 32, 32); x.fillStyle = P.hi; }
      x.beginPath(); x.arc(px, py, on ? 3.2 : 2, 0, 6.283); x.fill();
      if (on && this.props.fmt) { x.fillStyle = P.hi; x.textAlign = px < 50 ? 'left' : px > W - 50 ? 'right' : 'center'; x.fillText(this.props.fmt(v), px < 50 ? px - 4 : px > W - 50 ? px + 4 : px, py - 9); x.textAlign = 'center'; }
      if (this.props.labels) { x.fillStyle = on ? P.acc : P.mute; x.fillText(this.props.labels[i], px, H - 6); }
    });
    x.globalAlpha = 1;
  }
  render() { return h('div', { ref: this.wrap, style: { position: 'relative', width: '100%', height: this.props.height || 110 } }, h('canvas', { ref: this.ref, style: { display: 'block', position: 'absolute', top: 0, left: 0 } })); }
}

/* Text that "decodes" from random glyphs into the real words. */
const GLYPH = '#%&*/<>=+01ABCDEFGHJKLMNPRSTVXZ';
class Decode extends React.Component {
  constructor(p) { super(p); this.state = { t: RM ? p.text : '' }; }
  componentDidMount() { this.run(); }
  componentDidUpdate(pp) { if (pp.text !== this.props.text) this.run(); }
  componentWillUnmount() { cancelAnimationFrame(this.raf); }
  run() {
    cancelAnimationFrame(this.raf); const full = String(this.props.text);
    if (RM) return this.setState({ t: full });
    const t0 = performance.now() + (this.props.delay || 0), dur = this.props.dur || 600; let last = 0;
    const step = now => {
      const k = Math.max(0, Math.min(1, (now - t0) / dur)), n = Math.floor(k * full.length);
      if (now - last > 45 || k >= 1) { last = now; let o = full.slice(0, n); for (let i = n; i < full.length; i++) o += full[i] === ' ' ? ' ' : GLYPH[(Math.random() * GLYPH.length) | 0]; this.setState({ t: o }); }
      if (k < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  render() { return h('span', { style: this.props.style, 'aria-label': this.props.text }, this.state.t); }
}

/* Background dust: a few points rising slowly behind every screen. */
class Dust extends React.Component {
  constructor(p) { super(p); this.ref = React.createRef(); }
  componentDidMount() {
    const c = this.ref.current, x = c.getContext('2d');
    const size = () => { const d = Math.min(2, window.devicePixelRatio || 1); this.W = window.innerWidth; this.H = window.innerHeight; c.width = this.W * d; c.height = this.H * d; x.setTransform(d, 0, 0, d, 0, 0);
      const n = Math.min(80, Math.round(this.W * this.H / 16000)); this.pts = Array.from({ length: n }, () => ({ x: Math.random() * this.W, y: Math.random() * this.H, sp: 6 + Math.random() * 16, s: Math.random(), ph: Math.random() * 6.28 })); };
    size(); this.onR = () => size(); window.addEventListener('resize', this.onR);
    let t0 = performance.now();
    const loop = now => {
      const dt = Math.min(50, now - t0) / 1000, T = now / 1000, calm = this.props.calm ? .35 : 1; t0 = now;
      x.clearRect(0, 0, this.W, this.H); x.fillStyle = P.acc;
      for (const p of this.pts) {
        p.y -= dt * p.sp * calm; if (p.y < -4) { p.y = this.H + 4; p.x = Math.random() * this.W; }
        const tw = .5 + .5 * Math.sin(T * (1 + p.s) + p.ph);
        x.globalAlpha = (.06 + p.s * .22) * (.4 + .6 * tw); const z = .8 + p.s * 1.4;
        x.fillRect(p.x + Math.sin(T * .5 + p.ph) * 6, p.y, z, z);
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  componentWillUnmount() { cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.onR); }
  render() { return h('canvas', { ref: this.ref, 'aria-hidden': true, style: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: -1 } }); }
}

/* Interface sounds, synthesised on the fly (no audio files). */
const SFX = { on: true, ac: null };
const sfx = kind => {
  if (!SFX.on) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = SFX.ac || (SFX.ac = new AC()); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime;
    const tone = (f, f2, d, type, vol, dl = 0) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + dl);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dl + d);
      g.gain.setValueAtTime(.0001, t + dl); g.gain.exponentialRampToValueAtTime(vol, t + dl + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dl + d);
      o.connect(g); g.connect(ac.destination); o.start(t + dl); o.stop(t + dl + d + .03);
    };
    if (kind === 'tap') { tone(170, 85, .2, 'sine', .14); tone(1700, 2500, .07, 'sine', .025, .02); }
    else if (kind === 'nav') { tone(880, 1320, .05, 'triangle', .035); tone(1320, 0, .04, 'sine', .015, .04); }
    else if (kind === 'save') { tone(660, 0, .14, 'sine', .07); tone(990, 0, .2, 'sine', .06, .09); tone(1480, 0, .34, 'sine', .04, .18); }
    else if (kind === 'beat') { tone(523, 0, .16, 'sine', .06); tone(784, 0, .24, 'sine', .05, .17); }
    else if (kind === 'click') tone(1400, 900, .03, 'square', .012);
  } catch (e) {}
};

/* Film grain (static noise tile) and terminal scanlines. */
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/* Thin line icons for the phone navigation. */
const ICON = {
  home: [['circle', { cx: 12, cy: 12, r: 2.2, fill: 'currentColor', stroke: 'none' }], ['ellipse', { cx: 12, cy: 12, rx: 9.5, ry: 3.6 }], ['ellipse', { cx: 12, cy: 12, rx: 9.5, ry: 3.6, transform: 'rotate(60 12 12)' }], ['ellipse', { cx: 12, cy: 12, rx: 9.5, ry: 3.6, transform: 'rotate(-60 12 12)' }]],
  cal: [['rect', { x: 3.5, y: 5, width: 17, height: 15, rx: 2 }], ['path', { d: 'M3.5 9.5h17M8 3v4M16 3v4' }], ['circle', { cx: 8.5, cy: 14, r: .9, fill: 'currentColor', stroke: 'none' }], ['circle', { cx: 12, cy: 14, r: .9, fill: 'currentColor', stroke: 'none' }], ['circle', { cx: 15.5, cy: 14, r: .9, fill: 'currentColor', stroke: 'none' }]],
  review: [['path', { d: 'M3.5 20.5h17M3.5 20.5V4' }], ['path', { d: 'M6.5 16l4-5 3.5 3 5.5-7' }], ['circle', { cx: 19.5, cy: 7, r: 1.3, fill: 'currentColor', stroke: 'none' }]],
  set: [['path', { d: 'M4 7h9M17 7h3M4 17h3M11 17h9M4 12h4M12 12h8' }], ['circle', { cx: 15, cy: 7, r: 2 }], ['circle', { cx: 9, cy: 17, r: 2 }], ['circle', { cx: 10, cy: 12, r: 2 }]],
};
const icon = k => h('svg', { viewBox: '0 0 24 24', width: 23, height: 23, fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', 'aria-hidden': true }, ICON[k].map(([t, a], i) => h(t, Object.assign({ key: i }, a))));

/* Radar of the five life areas: this week, last week and the target (the outer edge). */
class Radar extends React.Component {
  constructor(p) { super(p); this.state = { on: RM }; }
  componentDidMount() { this.t = setTimeout(() => this.setState({ on: true }), 60); }
  componentWillUnmount() { clearTimeout(this.t); }
  render() {
    const { areas, prev } = this.props, n = areas.length, cx = 150, cy = 128, R = 92, on = this.state.on;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n, r = R * Math.min(1.15, v / 100); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const poly = vals => vals.map((v, i) => pt(i, v).join(',')).join(' ');
    const grow = { transformOrigin: `${cx}px ${cy}px`, transform: on ? 'scale(1)' : 'scale(0)', transition: 'transform 1.1s cubic-bezier(.2,.8,.2,1)' };
    return h('svg', { viewBox: '-46 0 392 262', style: { width: '100%', maxWidth: 420, display: 'block', margin: '0 auto', overflow: 'visible' }, role: 'img', 'aria-label': 'Radar delle aree: ' + areas.map(a => a[0] + ' ' + a[1] + '%').join(', ') },
      h('polygon', { points: poly(areas.map(() => 50)), style: { fill: 'none', stroke: P.line2, strokeWidth: 1 } }),
      h('polygon', { points: poly(areas.map(() => 100)), style: { fill: 'none', stroke: P.faint, strokeWidth: 1, strokeDasharray: '3 4' } }),
      areas.map((a, i) => { const [x, y] = pt(i, 100); return h('line', { key: 'ax' + i, x1: cx, y1: cy, x2: x, y2: y, style: { stroke: P.line2, strokeWidth: 1 } }); }),
      h('polygon', { points: poly(prev), style: Object.assign({ fill: 'none', stroke: P.mute, strokeWidth: 1, strokeDasharray: '2 3' }, grow) }),
      h('polygon', { points: poly(areas.map(a => a[1])), style: Object.assign({ fill: `rgba(${P.rgb},.16)`, stroke: P.acc, strokeWidth: 1.6, filter: `drop-shadow(0 0 6px rgba(${P.rgb},.5))` }, grow) }),
      areas.map((a, i) => { const [x, y] = pt(i, a[1]); return h('circle', { key: 'p' + i, cx: x, cy: y, r: 3.2, style: Object.assign({ fill: a[2] ? P.warn : P.hi }, grow) }); }),
      areas.map((a, i) => { const [x, y] = pt(i, 128), anchor = Math.abs(x - cx) < 8 ? 'middle' : x < cx ? 'end' : 'start';
        return h('text', { key: 'l' + i, x, y: y + 3, textAnchor: anchor, style: { fontFamily: "'IBM Plex Mono', monospace", fontSize: 10, fill: P.dim, letterSpacing: '.04em' } }, a[0].toUpperCase() + ' ', h('tspan', { style: { fill: a[2] ? P.warn : P.hi } }, a[1] + '%')); }));
  }
}

/* Number that counts up on mount. */
class CountUp extends React.Component {
  constructor(p) { super(p); this.state = { v: 0 }; }
  componentDidMount() {
    const t0 = performance.now(), dur = this.props.dur || 1000;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); this.setState({ v: this.props.value * e }); if (k < 1) this.raf = requestAnimationFrame(step); };
    this.raf = requestAnimationFrame(step);
  }
  componentWillUnmount() { cancelAnimationFrame(this.raf); }
  render() { const f = this.props.fmt || (v => Math.round(v)); return h('span', { style: this.props.style }, f(this.state.v)); }
}

/* Bar that grows from zero on mount. */
class Grow extends React.Component {
  constructor(p) { super(p); this.state = { on: false }; }
  componentDidMount() { this.t = setTimeout(() => this.setState({ on: true }), 40 + (this.props.delay || 0)); }
  componentWillUnmount() { clearTimeout(this.t); }
  render() {
    const { w, style, vertical } = this.props, on = this.state.on;
    return h('div', { style: Object.assign({ transition: 'width .9s cubic-bezier(.2,.8,.2,1), height .9s cubic-bezier(.2,.8,.2,1)' }, style, vertical ? { height: on ? w : 0 } : { width: on ? w : 0 }) });
  }
}

const DOW = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'];
const DOWL = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const EVENTS = {
  0: [['10:30', 'Brunch con Maya', 'Café Lune', 'PERS'], ['14:00', 'Deck per la review', 'Scadenza', 'LAVORO'], ['18:30', 'Yoga', 'Studio 4', 'SALUTE']],
  1: [['09:30', 'Standup del team', 'Zoom', 'LAVORO'], ['14:00', 'Design review', 'Sala B', 'LAVORO']],
  2: [['07:00', 'Corsa 5 km', 'Spostata da domenica da VEGA', 'SALUTE']],
  3: [['19:00', 'Cena dalla mamma', 'Via Roma', 'PERS']],
  4: [['11:00', '1:1 con Priya', 'Zoom', 'LAVORO'], ['17:30', 'Dentista', 'Dott. Lin', 'SALUTE']],
  5: [], 6: [['09:00', 'Mercato', 'Piazza', 'CASA']],
};
const DEST = { Evento: 'aggiunto all’agenda', Attività: 'aggiunto a oggi', Spesa: 'registrato in finanze', Nota: 'salvato nelle note', Abitudine: 'aggiunto alle abitudini' };
const PHRASES = ['Palestra giovedì alle 7', 'Com’è andata la settimana?', 'Pranzo con Luca 18 euro', 'Leggere 20 minuti ogni sera', 'Chiamare il commercialista domani alle 10'];
const REPLY = [
  [/sonno|dormit|stanc/i, 'Media 6:40 questa settimana, 38 minuti sotto la tua base. Le notti migliori arrivano con schermi spenti prima delle 23:00.'],
  [/spes|soldi|budget|speso/i, '€312 contro un obiettivo di €280. Ristoranti: €96, erano €54 la settimana scorsa.'],
  [/settimana|review|andat/i, 'Indice 78, +4. Deep work 4,2 ore, +35%. Due punti deboli: sonno e spese.'],
  [/oggi|priorit|prossim|dopo/i, 'Il deck per la review, entro le 14:00. Blocco libero dalle 10:00. Unico conflitto: brunch alle 10:30.'],
];
const PERSONA = {
  analyst: { label: 'Analista', hint: 'Prima i dati. Niente drammi, niente applausi.', wrap: t => t },
  coach: { label: 'Coach', hint: 'Diretto. Spinge quando cali.', wrap: t => t + ' Chiudi il divario.' },
  butler: { label: 'Maggiordomo', hint: 'Cortese, asciutto, un filo ironico.', wrap: t => 'Se posso permettermi: ' + t.charAt(0).toLowerCase() + t.slice(1) },
};

/* Local natural-language parser (used when no AI backend is available). */
function parse(t) {
  const l = t.toLowerCase();
  const money = l.match(/€\s?(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s?(?:€|euro)/);
  let dayIdx = null, dayLabel = '';
  if (l.includes('domani')) { dayIdx = 1; dayLabel = 'lun 7 dic'; }
  else if (l.includes('oggi')) { dayIdx = 0; dayLabel = 'oggi'; }
  else DOWL.forEach((d, i) => { if (l.includes(d)) { dayIdx = i === 0 ? null : i; dayLabel = `${DOW[i].toLowerCase()} ${i === 0 ? 13 : 6 + i} dic`; } });
  const tm = l.match(/alle (\d{1,2})(?:[:.](\d{2}))?/);
  let tipo = 'Attività';
  if (money) tipo = 'Spesa';
  else if (/ogni (giorno|sera|mattina|settimana)|tutti i giorni/.test(l)) tipo = 'Abitudine';
  else if (/^idea|nota|ricorda che/.test(l)) tipo = 'Nota';
  else if (dayLabel || tm) tipo = /chiama|scriv|invia|pag/.test(l) ? 'Attività' : 'Evento';
  let area = 'Personale';
  if (money) area = 'Finanze';
  else if (/legger|medit/.test(l)) area = 'Crescita';
  else if (/palestra|corsa|dentista|medico|yoga|dormi/.test(l)) area = 'Salute';
  else if (/riunione|call|cliente|deck|lavoro|report|commercialista/.test(l)) area = 'Lavoro';
  else if (/casa|bolletta|affitto/.test(l)) area = 'Casa';
  const time = tm ? `${tm[1].padStart(2, '0')}:${tm[2] || '00'}` : '';
  const quando = tipo === 'Abitudine' ? (l.includes('sera') ? 'ogni sera' : 'ogni giorno') : [dayLabel || 'oggi', time].filter(Boolean).join(' · ');
  const fields = [['TIPO', tipo.toUpperCase()], ['QUANDO', quando], ['AREA', area.toLowerCase()]];
  if (money) fields.push(['IMPORTO', '€' + (money[1] || money[2])]);
  const title = t.replace(/\s?(€\s?\d+([.,]\d+)?|\d+([.,]\d+)?\s?(€|euro))/i, '').trim();
  return { tipo, fields, title: title.charAt(0).toUpperCase() + title.slice(1), dayIdx: dayLabel ? (dayIdx ?? null) : 0, time, area };
}
const isQuestion = t => /\?\s*$/.test(t) || /^(come|com’|com'|cosa|quanto|quanti|qual|quando|perché|dimmi|mostra)/i.test(t.trim());
const STAT = { idle: 'DOM 06 DIC · IN ASCOLTO', input: 'IN ATTESA', listen: 'TI ASCOLTO', think: 'ELABORO', confirm: 'CONFERMA', speak: 'VEGA PARLA' };
const CORE_ST = { idle: 'idle', input: 'listening', listen: 'voice', think: 'working', confirm: 'speaking', speak: 'speaking' };

/* ───────────────────────── App ───────────────────────── */
const LBL = 'font-size:8.5px;letter-spacing:.18em;text-transform:uppercase;color:' + P.mute;
const rise = i => ({ animation: `rise .5s ${i * .06}s both` });

class App extends React.Component {
  constructor(p) {
    super(p);
    this.state = {
      screen: 'onb', step: 0, ph: 'idle', text: '', parsed: null, n: 0, log: [], typing: false,
      sources: { Agenda: true, Salute: true, Banca: false, Note: true, Abitudini: false },
      tgt: { deep: 5, steps: 60, budget: 280 }, day: 0, items: [],
      persona: 'analyst', voice: true, calm: false, briefing: true, locked: false, toast: '', toastOn: false,
      onboarded: false, now: Date.now(), wipeArm: false, pulse: 0, absorb: null, flash: null, view: 'auto', desk: false, hue: BASE_HUE, cycle: false, cyc: 0, lineUntil: 0, introOn: false, beat: null, beatOn: false, theme: 'holo', sound: true, mirror: true, rph: null, rtext: '', user: null, authReady: !FB, offline: false, others: [], sendN: 0, remoteOpen: false, lgEmail: '', lgPass: '', lgErr: '', lgBusy: false, cloudOk: false, vw: window.innerWidth, vh: window.innerHeight,
    };
    const saved = load();
    SAVED.forEach(k => { if (saved[k] !== undefined) this.state[k] = saved[k]; });
    this.timers = []; this.inputRef = React.createRef();
  }
  componentDidMount() {
    this.setState({ desk: isDesk(this.state.view) });
    if (this.state.onboarded) this.enterHome();
    this.tick = setInterval(() => { this.setState({ now: Date.now() }); this.checkBeat(); }, 1000);
    if (this.state.onboarded && !RM) { this.setState({ introOn: true }); this.later(() => this.setState({ introOn: false }), 2600); }
    if (!(window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function')) startTilt();
    this.beatDone = {};
    this.cloudBoot();
    this.onResize = () => { clearTimeout(this.rt); this.rt = setTimeout(() => this.setState({ desk: isDesk(this.state.view), vw: window.innerWidth, vh: window.innerHeight }), 150); };
    window.addEventListener('resize', this.onResize); window.addEventListener('orientationchange', this.onResize); window.addEventListener('pageshow', this.onResize);
    this.later(this.onResize, 300); this.later(this.onResize, 1200);
    this.syncCycle();
  }
  /* ───── Cloud sync ───── */
  cloudBoot() {
    if (!FB) return;
    this.authT = setTimeout(() => this.setState({ authReady: true }), 5000);
    FB.auth.onAuthStateChanged(u => {
      clearTimeout(this.authT);
      this.cloudStop();
      this.setState({ user: u ? { uid: u.uid, email: u.email } : null, authReady: true, lgBusy: false, lgPass: '' });
      if (u) this.cloudStart(u.uid);
    });
  }
  cloudStart(uid) {
    const root = FB.db.ref('users/' + uid); this.root = root; this.firstSnap = true; this.lastSync = null; this.liveBase = null; this.liveSeen = {};
    const stRef = root.child('state'), liveRef = root.child('live'), presRef = root.child('presence'), me = presRef.child(DEV), con = FB.db.ref('.info/connected');
    stRef.on('value', snap => this.onRemoteState(snap.val()));
    liveRef.on('value', snap => this.onLive(snap.val() || {}));
    presRef.on('value', snap => { const v = snap.val() || {}, now = Date.now(); this.setState({ others: Object.keys(v).filter(k => k !== DEV && v[k] && (!v[k].t || now - v[k].t < 180000)).map(k => Object.assign({ id: k }, v[k])) }); });
    con.on('value', snap => { const ok = !!snap.val(); this.setState({ cloudOk: ok }); if (ok) { me.onDisconnect().remove(); this.lastPres = null; this.presence(true); } });
    this.hb = setInterval(() => this.presence(true), 60000);
    this.cloudOff = () => { stRef.off(); liveRef.off(); presRef.off(); con.off(); clearInterval(this.hb); try { me.remove(); } catch (e) {} };
  }
  cloudStop() { if (this.cloudOff) this.cloudOff(); this.cloudOff = null; this.root = null; clearTimeout(this.pushT); }
  sharedOf(st) { const o = {}; SHARED.forEach(k => { o[k] = st[k]; }); return o; }
  onRemoteState(v) {
    const loc = this.sharedOf(this.state);
    if (this.firstSnap) {
      this.firstSnap = false;
      if (!v) { this.lastSync = null; this.cloudPush(true); return; }
      const rItems = arr(v.items), seen = new Set(rItems.map(itemKey)), extra = arr(loc.items).filter(it => !seen.has(itemKey(it)));
      const next = Object.assign({}, loc); SHARED.forEach(k => { if (v[k] !== undefined) next[k] = v[k]; }); next.items = [...extra, ...rItems];
      this.lastSync = extra.length ? null : JSON.stringify(next);
      this.setState(next); if (extra.length) this.cloudPush(true);
      return;
    }
    if (!v || v._by === DEV) return;
    const next = {}; SHARED.forEach(k => { next[k] = k === 'items' ? arr(v.items) : v[k] !== undefined ? v[k] : this.state[k]; });
    this.lastSync = JSON.stringify(next); this.setState(next);
  }
  cloudPush(now) {
    if (!this.root || this.firstSnap) return;
    const cur = this.sharedOf(this.state), js = JSON.stringify(cur);
    if (js === this.lastSync) return;
    clearTimeout(this.pushT);
    this.pushT = setTimeout(() => {
      if (!this.root) return; const c = this.sharedOf(this.state), j = JSON.stringify(c); this.lastSync = j;
      this.root.child('state').set(Object.assign(JSON.parse(j), { _by: DEV, _t: FB.TS })).catch(e => console.warn('sync', e));
    }, now ? 0 : 350);
  }
  presence(force) {
    if (!this.root) return; const s = this.state, d = { kind: s.desk ? 'desk' : 'phone', screen: s.screen };
    const k = JSON.stringify(d); if (!force && k === this.lastPres) return; this.lastPres = k;
    this.root.child('presence/' + DEV).set(Object.assign(d, { t: FB.TS })).catch(() => {});
  }
  /* Live events between the two devices: one slot per kind, the newest wins. */
  sendLive(type, d) { if (!this.root) return; this.root.child('live/' + type).set({ from: DEV, ses: SES, kind: this.state.desk ? 'desk' : 'phone', n: Math.random().toString(36).slice(2, 9), d: d || {}, t: FB.TS }).catch(() => {}); }
  onLive(v) {
    if (!this.liveBase) { this.liveBase = true; Object.keys(v).forEach(k => { this.liveSeen[k] = v[k] && v[k].n; if (k === 'core' && v[k]) this.coreLast = { ses: v[k].ses, tap: v[k].d.tap, acc: v[k].d.acc }; }); return; }
    Object.keys(v).forEach(k => {
      const e = v[k]; if (!e || e.n === this.liveSeen[k]) return; this.liveSeen[k] = e.n; if (e.from === DEV) return;
      const who = e.kind === 'desk' ? 'Dal PC' : 'Dal telefono', d = e.d || {};
      if (k === 'save') {
        this.setState(x => ({ absorb: d.title, absN: (x.absN || 0) + 1 }));
        this.later(() => { sfx('save'); this.setState(x => ({ pulse: (x.pulse || 0) + 1 })); }, 560);
        clearTimeout(this.absT); this.absT = setTimeout(() => this.setState({ absorb: null }), 900);
        this.later(() => this.flashToast(who + ' · ' + d.title), 650);
      } else if (k === 'core') {
        const last = this.coreLast && this.coreLast.ses === e.ses ? this.coreLast : { tap: d.tap, acc: 0 };
        if (d.tap !== last.tap) REMOTE.tapN++;
        const dd = (d.acc || 0) - (last.acc || 0); if (Math.abs(dd) < 60) REMOTE.spinAcc += dd;
        this.coreLast = { ses: e.ses, tap: d.tap, acc: d.acc };
      } else if (k === 'go' && d.screen && this.state.mirror && this.state.onboarded && this.state.screen !== 'onb') { this.go(d.screen, true); this.setState({ linkFx: Date.now() }); }
      else if (k === 'day' && this.state.mirror && typeof d.day === 'number') { this.pickDay(d.day, true); if (this.state.screen !== 'cal') this.go('cal', true); }
      else if (k === 'ph') { clearTimeout(this.rphT); this.setState({ rph: d.ph && d.ph !== 'idle' ? d.ph : null, rtext: d.text || '' }); if (d.ph && d.ph !== 'idle') this.rphT = setTimeout(() => this.setState({ rph: null }), 15000); else this.setState({ rUntil: Date.now() + 6000 }); }
      else if (k === 'nav' && d.to === DEV && d.screen) { this.go(d.screen); this.flashToast(who + ' · ' + ({ home: 'Nucleo', cal: 'Agenda', review: 'Review', set: 'Impostazioni' })[d.screen]); }
      else if (k === 'ping' && d.to === DEV) { sfx('beat'); try { navigator.vibrate && navigator.vibrate([30, 80, 30]); } catch (x) {} this.flashToast(who + ' · ciao'); this.setState(x => ({ pulse: (x.pulse || 0) + 1 })); }
    });
  }
  /* The other device's core listens, thinks and speaks together with this one. */
  phLink() {
    if (!this.root || !this.state.others.length) return;
    const s = this.state, ph = ['listen', 'think', 'speak', 'confirm'].includes(s.ph) ? s.ph : 'idle', text = ph === 'idle' ? '' : ph === 'confirm' ? (s.parsed ? s.parsed.title : '') : this.line();
    const key = ph + '|' + text; if (key === this.phKey) return; this.phKey = key; if (ph !== 'idle' && text) this.phLastText = text;
    clearTimeout(this.phT); const send = () => { this.phLast = Date.now(); this.sendLive('ph', { ph, text: (ph === 'idle' ? this.phLastText || '' : text).slice(0, 240) }); if (ph === 'idle') this.phLastText = ''; };
    if (ph !== 'idle' && Date.now() - (this.phLast || 0) < 160) this.phT = setTimeout(send, 160); else send();
  }
  /* Taps and drags on a core are mirrored on the other device's core (throttled). */
  link(kind, v) {
    if (!this.root || !this.state.others.length) return;
    this.lk = this.lk || { tap: 0, acc: 0 };
    if (kind === 'tap') this.lk.tap++; else this.lk.acc += v || 0;
    if (this.lkT) return;
    this.lkT = setTimeout(() => { this.lkT = null; this.sendLive('core', { tap: this.lk.tap, acc: Math.round(this.lk.acc * 1000) / 1000 }); }, 90);
  }
  login() {
    const s = this.state; if (!FB || s.lgBusy) return;
    this.setState({ lgBusy: true, lgErr: '' });
    FB.auth.signInWithEmailAndPassword(s.lgEmail.trim(), s.lgPass).catch(e => this.setState({ lgBusy: false, lgErr: AUTH_ERR[e.code] || 'Accesso non riuscito (' + (e.code || e.message) + ').' }));
  }
  resetPass() {
    const em = this.state.lgEmail.trim(); if (!FB) return;
    if (!em) return this.setState({ lgErr: 'Scrivi prima la tua email.' });
    FB.auth.sendPasswordResetEmail(em).then(() => this.setState({ lgErr: 'Ti ho mandato un’email per cambiare la password.' })).catch(e => this.setState({ lgErr: AUTH_ERR[e.code] || 'Invio non riuscito.' }));
  }
  logout() { if (FB) FB.auth.signOut(); this.setState({ offline: false, remoteOpen: false }); }
  /* Mic level drives the core while you talk (not on iPhone, where it can clash with dictation). */
  startMic() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (IOS || this.mic || !AC || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    this.mic = { pending: true };
    navigator.mediaDevices.getUserMedia({ audio: true }).then(st => {
      if (!this.mic || this.state.ph !== 'listen') { st.getTracks().forEach(t => t.stop()); this.mic = null; return; }
      const ac = new AC(), an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(st).connect(an);
      const buf = new Uint8Array(an.fftSize); this.mic = { st, ac }; VOX.real = true;
      const loop = () => { an.getByteTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) { const d = (buf[i] - 128) / 128; sum += d * d; } VOX.lvl += (Math.min(1, Math.sqrt(sum / buf.length) * 7) - VOX.lvl) * .35; this.micRaf = requestAnimationFrame(loop); };
      loop();
    }).catch(() => { this.mic = null; });
  }
  stopMic() {
    cancelAnimationFrame(this.micRaf); const m = this.mic; this.mic = null; VOX.real = false; VOX.lvl = 0;
    if (m && m.st) { m.st.getTracks().forEach(t => t.stop()); try { m.ac.close(); } catch (e) {} }
  }
  /* Next appointment: a beat leaves the core with a heads-up (once soon after opening, and 15 min before each one). */
  checkBeat() {
    const s = this.state; if (!this.beatDone || s.screen !== 'home' || s.ph !== 'idle' || !s.onboarded || s.absorb) return;
    const d = new Date(), mins = d.getHours() * 60 + d.getMinutes();
    const nx = (EVENTS[0] || []).map(e => { const [a, b] = e[0].split(':').map(Number); return { m: a * 60 + b, e }; }).filter(v => v.m > mins).sort((a, b) => a.m - b.m)[0];
    if (!nx) return;
    const left = nx.m - mins, first = !this.beatIntro && this.homeAt && Date.now() - this.homeAt > 7000, soon = left <= 15 && !this.beatDone[nx.e[1]];
    if (!first && !soon) return;
    this.beatIntro = true; sfx('beat'); if (soon) { this.beatDone[nx.e[1]] = true; navigator.vibrate && navigator.vibrate([20, 60, 20]); }
    this.setState(x => ({ beat: { n: (x.beat ? x.beat.n : 0) + 1, title: nx.e[1], at: nx.e[0], left }, beatOn: true }));
    clearTimeout(this.bt); this.bt = setTimeout(() => this.setState({ beatOn: false }), 6500);
  }
  beatEls(beamTop, beamH, chipStyle) {
    const s = this.state, b = s.beat; if (!s.beatOn || !b || s.ph !== 'idle') return null;
    const left = b.left >= 60 ? `tra ${Math.floor(b.left / 60)} h ${b.left % 60} min` : `tra ${b.left} min`;
    return [
      h('div', { key: 'beam' + b.n, 'aria-hidden': true, style: { position: 'absolute', left: '50%', top: beamTop, height: beamH, width: 2, marginLeft: -1, pointerEvents: 'none', transformOrigin: 'top', background: `linear-gradient(${P.hi}, rgba(${P.rgb},.6) 60%, rgba(${P.rgb},0))`, boxShadow: `0 0 12px rgba(${P.rgb},.7)`, animation: 'beam 2.4s cubic-bezier(.2,.8,.2,1) .35s both', zIndex: 2 } }),
      h('div', { key: 'chip' + b.n, role: 'status', style: Object.assign({ position: 'absolute', left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', padding: '8px 13px', borderRadius: 8, border: `1px solid ${P.dim}`, background: 'rgba(7,7,5,.75)', fontSize: 11, color: P.ink, animation: 'chip 6.2s ease-out .9s both', zIndex: 3, pointerEvents: 'none' }, chipStyle) },
        h('span', { style: { color: P.acc } }, '● '), h(Decode, { text: `${b.at} · ${b.title}`, delay: 900 }), h('span', { style: { color: P.mute, marginLeft: 10 } }, left)),
    ];
  }
  /* Colour cycle: turns the hue a little every frame-ish, ~50 s for a full turn. */
  syncCycle() {
    if (this.state.cycle && !this.cyc) { this.setState(x => ({ cyc: x.hue })); this.cyc = setInterval(() => this.setState(x => ({ cyc: (x.cyc + .9) % 360 })), 125); }
    if (!this.state.cycle && this.cyc) { clearInterval(this.cyc); this.cyc = null; }
  }
  componentDidUpdate() {
    this.syncCycle();
    if (this.state.ph !== 'listen' && this.mic) this.stopMic();
    this.cloudPush();
    this.presence();
    this.phLink();
    const o = {}; SAVED.forEach(k => { o[k] = this.state[k]; });
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) {}
  }
  componentWillUnmount() { this.cloudStop(); clearInterval(this.tick); clearInterval(this.cyc); this.stopMic(); window.removeEventListener('resize', this.onResize); this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  flashToast(t) { this.setState({ toast: t, toastOn: true }); clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toastOn: false }), 1900); }
  push(lines) { const ts = clock(new Date()); this.setState(s => ({ log: [...s.log, ...lines.map(l => ({ ts, ...l }))].slice(-14) })); }
  enterHome() {
    this.homeAt = Date.now();
    this.setState({ screen: 'home', onboarded: true, log: [{ ts: clock(new Date()), t: this.state.briefing ? 'Buongiorno. Priorità di oggi: il deck, entro le 14:00.' : 'Buongiorno. Tocca il nucleo per parlare.' }] });
  }
  go(k, remote) {
    if (k === this.state.screen) return; sfx('nav'); this.navN = (this.navN || 0) + 1; this.setState({ screen: k, wipeArm: false, remoteOpen: false });
    if (!remote && this.state.mirror && this.state.screen !== 'onb') this.sendLive('go', { screen: k });
  }
  pickDay(i, remote) { if (i === this.state.day) return; this.setState({ day: i }); if (!remote && this.state.mirror) this.sendLive('day', { day: i }); }
  openType() { if (['think', 'speak', 'listen'].includes(this.state.ph)) return; this.setState({ typing: true, ph: this.state.ph === 'confirm' ? 'confirm' : 'input' }); this.later(() => this.inputRef.current && this.inputRef.current.focus(), 30); }
  wipe() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    this.setState({ items: [], locked: false, onboarded: false, screen: 'onb', step: 0, wipeArm: false, log: [] });
  }
  setTgt(key, d, min, max) { this.setState(x => ({ tgt: { ...x.tgt, [key]: Math.max(min, Math.min(max, x.tgt[key] + d)) } })); }
  startVoice() {
    const s = this.state; startTilt();
    if (s.ph === 'listen' && this.rec) { this.rec.stop(); return; }
    if (s.ph === 'listen' || s.ph === 'think' || s.ph === 'speak') return;
    sfx('tap');
    window.speechSynthesis && window.speechSynthesis.cancel();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR && !this.srFailed) {
      try {
        const rec = new SR(); this.rec = rec;
        rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = false;
        let heard = false;
        rec.onresult = e => { heard = true; kick(); this.setState({ text: Array.from(e.results).map(r => r[0].transcript).join('') }); };
        rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { this.srFailed = true; this.rec = null; this.setState({ ph: 'idle' }, () => this.startVoice()); } };
        rec.onend = () => { this.rec = null; if (heard && this.state.text.trim()) { this.setState({ ph: 'input' }, () => this.submit()); } else if (this.state.ph === 'listen') this.setState({ ph: 'idle', text: '' }); };
        this.setState({ screen: 'home', ph: 'listen', text: '', parsed: null });
        rec.start(); this.startMic(); return;
      } catch (e) { this.srFailed = true; }
    }
    // Fallback: simulated dictation of a sample phrase.
    const full = PHRASES[s.n % PHRASES.length];
    this.setState({ screen: 'home', ph: 'listen', text: '', parsed: null, n: s.n + 1 });
    let i = 0;
    const iv = setInterval(() => {
      i += 1; this.setState({ text: full.slice(0, i) }); if (/[aeiouàèéìòù]/i.test(full[i - 1] || '')) kick();
      if (i >= full.length) { clearInterval(iv); this.later(() => this.submit(), 450); }
    }, 50);
    this.timers.push(iv);
  }

  submit() {
    const s = this.state, text = s.text.trim();
    if (!text || s.ph === 'think' || s.ph === 'speak') return;
    if (s.ph === 'confirm') return this.confirm();
    this.setState({ screen: 'home', ph: 'think', text: '', typing: false });
    this.push([{ t: '› ' + text, ink: '#e9ecd2' }, { t: 'VEGA › elaboro…', ink: '#6a6d55' }]);
    this.askAI(text).then(res => {
      this.setState(x => ({ log: x.log.slice(0, -1) }));
      if (res && res.kind === 'answer' && res.text) return this.speak(res.text, true);
      if (res && res.kind === 'capture' && res.title) return this.toConfirm(this.fromAI(res));
      if (isQuestion(text)) {
        const hit = REPLY.find(([re]) => re.test(text));
        this.speak(hit ? hit[1] : 'Non ho abbastanza dati su questo. Lo segnalo nella prossima revisione.');
      } else this.toConfirm(parse(text));
    });
  }
  toConfirm(p) { this.setState({ ph: 'confirm', parsed: p }); this.push([{ t: 'ho capito così', ink: '#cfe06a' }]); }
  fromAI(r) {
    const tipo = ['Attività', 'Evento', 'Spesa', 'Nota', 'Abitudine'].includes(r.tipo) ? r.tipo : 'Attività';
    const area = r.area || 'Personale';
    const dayIdx = Number.isInteger(r.dayIdx) && r.dayIdx >= 0 && r.dayIdx <= 6 ? r.dayIdx : (tipo === 'Evento' || tipo === 'Attività' ? 0 : null);
    const fields = [['TIPO', tipo.toUpperCase()], ['QUANDO', r.quando || 'oggi'], ['AREA', area.toLowerCase()]];
    if (r.importo) fields.push(['IMPORTO', r.importo]);
    return { tipo, area, dayIdx, time: r.time || '', title: r.title.charAt(0).toUpperCase() + r.title.slice(1), fields };
  }

  /* Uses window.claude.complete when the host provides it; otherwise returns null
     and VEGA falls back to the local parser and canned replies. */
  async askAI(text) {
    if (!window.claude || !window.claude.complete) return null;
    const s = this.state;
    const agenda = Object.entries(EVENTS).map(([i, evs]) => `${DOWL[i]} ${6 + +i} dic: ` + (evs.map(e => `${e[0]} ${e[1]}`).join(', ') || 'libero')).join('\n');
    const items = s.items.map(i => `- ${i.tipo}: ${i.title} (${i.fields.map(f => f[1]).join(', ')})`).join('\n') || 'nessuno';
    const system = `Sei VEGA, l'assistente personale di un'app mobile per organizzare la vita e migliorarsi ogni settimana. Rispondi SEMPRE in italiano e SOLO con un oggetto JSON valido, senza testo prima o dopo.
Oggi è domenica 6 dicembre 2026, ore 09:41, settimana 49.
Personalità: ${PERSONA[s.persona].label} — ${PERSONA[s.persona].hint} Massimo 2 frasi brevi. Usa i dati, niente frasi motivazionali vuote, niente emoji.
DATI DELL'UTENTE (settimana 49 vs 48):
Life Index 78 (+4). Deep work 4,2h (3,1h; obiettivo ${s.tgt.deep}h). Allenamenti 3 (2). Sonno medio 6:40 (7:18), 3 notti corte. Spese €312 (€280; tetto €${s.tgt.budget}), ristoranti €96 (€54). Passi 41k (obiettivo ${s.tgt.steps}k). Diario 5/7 giorni (3/7).
AGENDA (dayIdx 0 = dom 6 dic … 6 = sab 12 dic):
${agenda}
REGISTRATI OGGI:
${items}
Se l'utente vuole registrare qualcosa (attività, evento, spesa, nota, abitudine), rispondi:
{"kind":"capture","title":"titolo breve senza importo","tipo":"Attività|Evento|Spesa|Nota|Abitudine","area":"Lavoro|Salute|Casa|Finanze|Personale|Crescita","dayIdx":0-6 oppure null,"time":"HH:MM oppure vuoto","importo":"€18 oppure vuoto","quando":"etichetta breve, es. gio 10 dic · 07:00, oggi, ogni sera"}
In tutti gli altri casi (domande, consigli, pianificazione) rispondi:
{"kind":"answer","text":"risposta"}`;
    this.hist = [...(this.hist || []), { role: 'user', content: text }].slice(-8);
    try {
      const raw = await window.claude.complete({ system, max_tokens: 400, messages: this.hist });
      const m = raw.match(/\{[\s\S]*\}/); const res = m ? JSON.parse(m[0]) : null;
      this.hist = [...this.hist, { role: 'assistant', content: m ? m[0] : raw }].slice(-8);
      return res;
    } catch (e) { this.hist = this.hist.slice(0, -1); return null; }
  }

  speak(full, fromAI) {
    if (!fromAI) full = PERSONA[this.state.persona].wrap(full);
    if (this.state.voice && window.speechSynthesis) {
      try { const u = new SpeechSynthesisUtterance(full); u.lang = 'it-IT'; u.rate = 1.02; const v = window.speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('it')); if (v) u.voice = v; u.onboundary = kick; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
    }
    this.setState({ ph: 'speak' }); this.push([{ t: '', ink: '#f3f5e2' }]);
    let i = 0;
    const iv = setInterval(() => {
      i += 2; if (/ /.test(full.slice(i - 2, i)) || i === 2) kick();
      this.setState(x => { const lg = x.log.slice(); lg[lg.length - 1] = { ...lg[lg.length - 1], t: full.slice(0, i) }; return { log: lg }; });
      if (i >= full.length) { clearInterval(iv); this.later(() => this.setState({ ph: 'idle', lineUntil: Date.now() + 6000 }), 500); }
    }, 26);
    this.timers.push(iv);
  }
  confirm() {
    const p0 = this.state.parsed; if (!p0) return; const p = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, p0);
    const dest = { Evento: 'cal', Attività: 'cal', Spesa: 'review', Abitudine: 'review' }[p.tipo] || null;
    this.setState(x => ({ ph: 'idle', parsed: null, items: [p, ...x.items], absorb: p.title, absN: (x.absN || 0) + 1, flash: dest, typing: false, text: '' }));
    this.push([{ t: '✓ ' + p.title.toLowerCase() + ' · ' + DEST[p.tipo], ink: '#cfe06a' }]);
    try { navigator.vibrate && navigator.vibrate([18, 60, 28]); } catch (e) {}
    this.later(() => { sfx('save'); this.setState(x => ({ pulse: (x.pulse || 0) + 1 })); }, 560);
    clearTimeout(this.absT); this.absT = setTimeout(() => this.setState({ absorb: null }), 900);
    clearTimeout(this.flT); this.flT = setTimeout(() => this.setState({ flash: null }), 2600);
    this.later(() => this.flashToast('Salvato · ' + DEST[p.tipo] + (this.state.others.length ? ' · inviato' : '')), 650);
    if (this.root && this.state.others.length) { this.sendLive('save', { title: p.title }); this.later(() => this.setState(x => ({ sendN: x.sendN + 1 })), 950); }
  }
  edit() { const p = this.state.parsed; this.setState({ ph: 'input', text: p ? p.title : '', parsed: null, typing: true }); this.later(() => this.inputRef.current && this.inputRef.current.focus(), 50); }
  cancel() { this.setState({ ph: 'idle', parsed: null, text: '' }); this.push([{ t: 'VEGA › annullato.', ink: '#6a6d55' }]); }

  /* ── shared pieces (used by phone and desktop) ── */
  sourceList() {
    const s = this.state;
    return Object.keys(s.sources).map(k => ({ k, on: s.sources[k], toggle: () => this.setState(x => ({ sources: { ...x.sources, [k]: !x.sources[k] } })) }));
  }
  agendaFor(day) {
    const s = this.state;
    const evs = EVENTS[day].map(([time, title, sub, tag]) => ({ time, title, sub, tag, vega: false }));
    const its = s.items.filter(i => (i.tipo === 'Evento' || i.tipo === 'Attività') && i.dayIdx === day).map(i => ({ time: i.time || '—', title: i.title, sub: 'Registrato con VEGA', tag: i.area.toUpperCase(), vega: true }));
    const key = t => t === '—' ? 'zz' : t;
    return [...evs, ...its].sort((a, b) => key(a.time).localeCompare(key(b.time)));
  }
  dayLoad() { const s = this.state; return Array.from({ length: 7 }, (_, i) => EVENTS[i].length + s.items.filter(it => it.dayIdx === i && (it.tipo === 'Evento' || it.tipo === 'Attività')).length); }
  line() {
    const s = this.state, ph = s.ph;
    if (ph === 'idle' && (s.rph || Date.now() < (s.rUntil || 0)) && s.rtext) return s.rtext;
    return ph === 'think' ? '…' : ph === 'listen' ? (s.text || '…') : ((s.log.filter(l => l.t).slice(-1)[0] || { t: '' }).t.replace(/^VEGA › /, ''));
  }
  inputEl(extra) {
    const s = this.state;
    return h('input', {
      value: s.text, ref: this.inputRef, autoFocus: true, enterKeyHint: 'send', 'aria-label': 'Scrivi a VEGA', placeholder: 'Scrivi a VEGA',
      onChange: e => this.setState({ text: e.target.value, ph: this.state.ph === 'idle' ? 'input' : this.state.ph }),
      onKeyDown: e => {
        if (e.key === 'Enter') { this.state.ph === 'confirm' && !this.state.text.trim() ? this.confirm() : this.submit(); }
        if (e.key === 'Escape') this.state.ph === 'confirm' ? this.cancel() : this.setState({ typing: false, text: '', ph: 'idle' });
      },
      onBlur: () => { if (!this.state.text.trim()) this.setState({ typing: false, ph: this.state.ph === 'input' ? 'idle' : this.state.ph }); },
      style: st(`width:100%;background:transparent;border:none;outline:none;color:${P.hi};line-height:1.65;caret-color:${P.acc}`, extra),
    });
  }
  confirmBlock(big) {
    const p = this.state.parsed; if (!p) return null;
    const meta = p.fields.filter(([k]) => k !== 'AREA').map(([, v]) => v).join(' · ').toUpperCase();
    return h(React.Fragment, null,
      h('span', { style: st(`font-weight:500;font-family:${BIG};line-height:1.05;color:${P.hi};text-wrap:balance`, { fontSize: big ? 40 : 30 }) }, p.title),
      h('span', { style: css(`font-size:10px;letter-spacing:.16em;color:${P.acc}`) }, meta),
      h('div', { style: css('display:flex;gap:18px;font-size:10px;letter-spacing:.16em;margin-top:4px;justify-content:center') },
        h('span', { onClick: () => this.cancel(), role: 'button', style: css(`cursor:pointer;color:${P.mute};padding:6px 0`) }, 'ANNULLA'),
        h('span', { onClick: () => this.edit(), role: 'button', style: css(`cursor:pointer;color:${P.dim};padding:6px 0`) }, 'MODIFICA'),
        h('span', { onClick: () => this.confirm(), role: 'button', style: css(`cursor:pointer;color:${P.acc};padding:6px 0;border-bottom:1px solid ${P.acc}`) }, 'CONFERMA ↵')));
  }
  weekStrip() {
    const s = this.state, load = this.dayLoad();
    return h('div', { style: css('display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px') },
      Array.from({ length: 7 }, (_, i) => {
        const on = i === s.day;
        return h('div', { key: i, onClick: () => this.pickDay(i), role: 'button', 'aria-pressed': on, style: st('cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px;padding:9px 0;border-radius:8px;transition:all .2s', { border: `1px solid ${on ? P.ink : P.line}`, background: on ? P.ink : 'transparent' }) },
          h('span', { style: css(`font-size:8.5px;letter-spacing:.14em;color:#7e8166`) }, DOW[i]),
          h('span', { style: st(`font:500 20px/1 ${BIG}`, { color: on ? P.bg : P.ink }) }, 6 + i),
          h('span', { style: { width: 3, height: 3, borderRadius: 2, background: load[i] ? (on ? P.bg : P.acc) : 'transparent' } }));
      }));
  }
  loadStream(height) {
    const s = this.state;
    return h(Stream, { key: 'load', data: this.dayLoad().map(v => v + .2), hi: s.day, labels: DOW.map(d => d[0]), fmt: v => Math.round(v - .2) + ' impegni', height, calm: s.calm });
  }
  /* Agenda as a timeline: a rail with a node per appointment and a live "now" marker. */
  agendaList() {
    const s = this.state, agenda = this.agendaFor(s.day), today = s.day === 0, ROW = 66;
    const d = new Date(s.now), nowM = d.getHours() * 60 + d.getMinutes();
    const mins = e => { const m = /^(\d\d):(\d\d)$/.exec(e.time); return m ? +m[1] * 60 + +m[2] : null; };
    const ts = agenda.map(mins);
    let nextI = -1, nowY = null;
    if (today && agenda.length) {
      nextI = ts.findIndex(t => t == null || t > nowM); if (nextI === -1) nextI = agenda.length;
      const c = i => i * ROW + ROW / 2;
      if (nextI === 0) nowY = 4;
      else if (nextI >= agenda.length || ts[nextI] == null) nowY = Math.min(agenda.length * ROW - 4, c(nextI - 1) + ROW / 2);
      else { const a = ts[nextI - 1], b = ts[nextI]; nowY = c(nextI - 1) + Math.max(0, Math.min(1, (nowM - a) / Math.max(1, b - a))) * ROW; }
    }
    const RAIL = 58;
    return h('div', { key: 'list' + s.day, style: css('display:flex;flex-direction:column') },
      h('div', { style: css(`font-size:9px;letter-spacing:.2em;color:${P.acc};padding-bottom:12px;border-bottom:1px solid ${P.line}`) }, h(Decode, { text: s.day === 0 ? 'OGGI · DOMENICA 06' : `${DOWL[s.day].toUpperCase()} ${pad2(6 + s.day)}` })),
      agenda.length > 0 && h('div', { style: { position: 'relative', marginTop: 6, height: agenda.length * ROW } },
        h('div', { 'aria-hidden': true, style: { position: 'absolute', left: RAIL, top: 0, bottom: 0, width: 1, background: `linear-gradient(rgba(${P.rgb},.05), ${P.line2} 12%, ${P.line2} 88%, rgba(${P.rgb},.05))` } }),
        nowY != null && h('div', { 'aria-hidden': true, style: { position: 'absolute', left: RAIL, top: 0, width: 1, height: nowY, background: `rgba(${P.rgb},.55)`, boxShadow: `0 0 8px rgba(${P.rgb},.6)`, transition: 'height .8s' } }),
        agenda.map((e, i) => {
          const past = today && i < nextI, next = today && i === nextI;
          return h('div', { key: i, style: st('position:absolute;left:0;right:0;display:grid;grid-template-columns:46px 24px 1fr auto;gap:0 0;align-items:center;transition:opacity .4s', Object.assign({ top: i * ROW, height: ROW, opacity: past ? .42 : 1 }, rise(i))) },
            h('span', { style: { fontSize: 11, color: next ? P.acc : '#7e8166' } }, e.time),
            h('span', { style: { justifySelf: 'center', marginLeft: 1, width: next ? 9 : 7, height: next ? 9 : 7, borderRadius: '50%', boxSizing: 'border-box', border: `1.5px solid ${past ? P.faint : P.acc}`, background: next ? P.acc : past ? P.faint : P.bg, boxShadow: next ? `0 0 10px ${P.acc}` : 'none', animation: next ? 'nowpulse 2s ease-in-out infinite' : 'none', position: 'relative', zIndex: 1 } }),
            h('div', { style: css('display:flex;flex-direction:column;gap:3px;padding-left:10px;min-width:0') }, h('span', { style: st('font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', { color: next ? P.hi : P.ink }) }, e.title), h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, next && ts[i] != null ? `${e.sub} · tra ${ts[i] - nowM >= 60 ? Math.floor((ts[i] - nowM) / 60) + ' h ' : ''}${(ts[i] - nowM) % 60} min` : e.sub)),
            h('span', { style: st('font-size:8.5px;letter-spacing:.16em', { color: e.vega ? P.acc : '#7e8166' }) }, e.tag));
        }),
        nowY != null && h('div', { 'aria-label': 'Adesso ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()), style: { position: 'absolute', left: 0, right: 0, top: nowY, height: 0, transition: 'top .8s', zIndex: 2, pointerEvents: 'none' } },
          h('span', { style: { position: 'absolute', left: 0, top: -7, fontSize: 9, letterSpacing: '.08em', color: P.hi, background: P.deep, padding: '1px 3px 1px 0' } }, pad2(d.getHours()) + ':' + pad2(d.getMinutes())),
          h('span', { style: { position: 'absolute', left: RAIL - 4, top: -4, width: 9, height: 9, borderRadius: '50%', background: P.hi, boxShadow: `0 0 12px ${P.acc}, 0 0 3px ${P.hi}` } }),
          h('span', { style: { position: 'absolute', left: RAIL + 8, right: 0, top: 0, height: 1, background: `linear-gradient(90deg, ${P.acc}, rgba(${P.rgb},0))` } }),
          h('span', { style: { position: 'absolute', right: 0, top: -12, fontSize: 8, letterSpacing: '.2em', color: P.acc } }, 'ADESSO'))),
      agenda.length === 0 && h('div', { style: css(`padding:40px 0;text-align:center;font-size:12px;color:${P.mute}`) }, 'Niente in programma. Blocco libero.'));
  }

  indexBlock(big) {
    return h('div', { style: css('display:flex;justify-content:space-between;align-items:flex-end') },
      h('div', { style: css('display:flex;flex-direction:column;gap:4px') }, h('span', { style: css(`font-size:9px;letter-spacing:.2em;color:${P.mute}`) }, 'REVISIONE SETTIMANALE'), h('span', { style: st(`font:500 44px/1 ${BIG};letter-spacing:.06em;color:${P.hi}`, big ? { fontSize: 56 } : {}) }, 'SETT. 49')),
      h('div', { style: css('display:flex;flex-direction:column;align-items:flex-end;gap:2px') }, h(CountUp, { value: 78, style: st(`font:500 52px/1 ${BIG};color:${P.hi}`, big ? { fontSize: 72 } : {}) }), h('span', { style: css(`font-size:10px;color:${P.acc}`) }, '▲ 4 vs sett. 48')));
  }
  indexStream(height) { return h(Stream, { key: 'idx', data: INDEX_HIST, hi: INDEX_HIST.length - 1, labels: INDEX_HIST.map((_, i) => 'S' + (42 + i)), fmt: v => String(v), height, calm: this.state.calm }); }
  vegaNote() {
    return h('div', { style: Object.assign(css(`position:relative;font-size:13px;line-height:1.65;color:${P.ink};text-wrap:pretty;padding:14px 16px;border:1px solid ${P.line2};border-radius:10px`), this.glass('rgba(207,224,106,.035)')) }, this.corners(P.acc),
      h('span', { style: css(`display:block;font-size:8.5px;letter-spacing:.2em;color:${P.acc};margin-bottom:6px`) }, 'VEGA'),
      'Miglior settimana di deep work da ottobre. Due punti deboli: sonno in calo di 38 minuti a notte, spese oltre l’obiettivo di €32, soprattutto ristoranti. Consiglio: schermi spenti alle 23:00, una cena fuori in meno.');
  }
  vsRows() {
    const rows = [['Deep work', '4,2h', '3,1h', 4.2, 3.1, 1], ['Allenamenti', '3', '2', 3, 2, 1], ['Sonno medio', '6:40', '7:18', 6.67, 7.3, 0], ['Spese', '€312', '€280', 312, 280, 0], ['Diario', '5/7', '3/7', 5, 3, 1]];
    return h('div', { style: css('display:flex;flex-direction:column') },
      h('div', { style: css(`display:grid;grid-template-columns:1fr 64px 64px 18px;gap:8px;font-size:8.5px;letter-spacing:.16em;color:${P.mute};padding-bottom:8px;border-bottom:1px solid ${P.line}`) }, h('span', null, 'VS TE STESSO'), h('span', { style: { textAlign: 'right' } }, 'S49'), h('span', { style: { textAlign: 'right' } }, 'S48'), h('span')),
      rows.map(([k, now, prev, a, b, up], i) => {
        const c = up ? P.acc : P.warn, m = Math.max(a, b);
        return h('div', { key: k, style: st(`padding:10px 0 8px;border-bottom:1px solid ${P.row};display:flex;flex-direction:column;gap:6px`, rise(i)) },
          h('div', { style: css('display:grid;grid-template-columns:1fr 64px 64px 18px;gap:8px;font-size:12px;align-items:baseline') },
            h('span', { style: { color: '#c9cdb0' } }, k), h('span', { style: { textAlign: 'right', color: P.hi } }, now), h('span', { style: { textAlign: 'right', color: P.mute } }, prev), h('span', { style: { textAlign: 'right', color: c } }, up ? '▲' : '▼')),
          h('div', { style: css('display:flex;flex-direction:column;gap:2px') },
            h(Grow, { w: `${a / m * 100}%`, delay: i * 80, style: { height: 2, background: c } }),
            h(Grow, { w: `${b / m * 100}%`, delay: i * 80 + 120, style: { height: 2, background: P.line2 } })));
      }));
  }
  targetRows() {
    const s = this.state;
    return h('div', { style: css('display:flex;flex-direction:column;gap:14px') },
      h('span', { style: css(`font-size:8.5px;letter-spacing:.16em;color:${P.mute}`) }, 'OBIETTIVI VS REALE'),
      [['Deep work', 4.2, s.tgt.deep, 'h'], ['Passi', 41, s.tgt.steps, 'k'], ['Spese', 312, s.tgt.budget, '€']].map(([k, a, t, u], i) => {
        const over = u === '€' && a > t, pct = Math.min(100, Math.round(a / t * 100)), af = String(a).replace('.', ','), c = over ? P.warn : P.acc;
        return h('div', { key: k, style: css('display:flex;flex-direction:column;gap:7px') },
          h('div', { style: css('display:flex;justify-content:space-between;font-size:11.5px') }, h('span', { style: { color: '#c9cdb0' } }, k), h('span', { style: { color: c } }, u === '€' ? `€${a} / €${t}` : `${af}${u} / ${t}${u}`)),
          h('div', { style: css(`height:1px;background:${P.line};position:relative`) },
            h(Grow, { w: pct + '%', delay: 200 + i * 120, style: { position: 'absolute', left: 0, top: -1, height: 3, background: c, boxShadow: `0 0 8px ${c}` } })));
      }));
  }
  lockBtn() {
    const s = this.state;
    return h('div', { onClick: () => { if (!s.locked) { this.setState({ locked: true }); this.flashToast('Obiettivi sett. 50 fissati'); } }, role: 'button', style: st('cursor:pointer;text-align:center;padding:14px;border-radius:10px;font-size:12px;font-weight:600;letter-spacing:.06em;border:1px solid #3a3d26;transition:all .2s', { background: s.locked ? 'transparent' : P.ink, color: s.locked ? P.acc : P.bg }) }, s.locked ? 'Obiettivi sett. 50 fissati ✓' : 'Fissa gli obiettivi della sett. 50');
  }
  settingsBody() {
    const s = this.state;
    const tog = (key, label, sub) => h('div', { key, onClick: () => { if (key === 'sound') SFX.on = true; sfx('click'); this.setState(x => ({ [key]: !x[key] })); }, role: 'switch', 'aria-checked': !!s[key], style: css(`cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-bottom:1px solid ${P.row}`) },
      h('div', { style: css('display:flex;flex-direction:column;gap:3px') }, h('span', { style: css(`font-size:12.5px;color:${P.ink}`) }, label), h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, sub)),
      h('div', { style: st('width:36px;height:20px;border-radius:10px;position:relative;transition:background .2s;flex:none', { background: s[key] ? P.acc : P.line2 }) },
        h('div', { style: st(`position:absolute;top:2px;width:16px;height:16px;border-radius:8px;background:${P.bg};transition:left .2s`, { left: s[key] ? 18 : 2 }) })));
    return [
      this.accountBlock(),
      h('div', { key: 'core', style: Object.assign(css(`position:relative;display:flex;align-items:center;gap:16px;padding:6px 14px 6px 0;border:1px solid ${P.line2};border-radius:12px`), this.glass()) }, this.corners(),
        h('div', { style: { width: 130, height: 130, flex: 'none' } }, h(Core, { key: 'set', size: 130, count: 650, state: s.voice ? 'listening' : 'idle', calm: s.calm })),
        h('div', { style: css('display:flex;flex-direction:column;gap:4px') },
          h('span', { style: css(`font:500 26px/1 ${BIG};color:${P.hi}`) }, PERSONA[s.persona].label.toUpperCase()),
          h('span', { style: css(`font-size:10.5px;line-height:1.5;color:${P.dim}`) }, PERSONA[s.persona].hint),
          h('span', { style: css(`font-size:9px;letter-spacing:.16em;color:${P.mute}`) }, `${Object.values(s.sources).filter(Boolean).length}/5 FONTI · ${s.calm ? 'CALMO' : 'ATTIVO'}`))),
      !IS_PHONE && h('div', { key: 'v', style: css('display:flex;flex-direction:column;gap:10px') },
        h('span', { style: css(LBL) }, 'VISTA'),
        h('div', { style: css(`display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border:1px solid ${P.line2};border-radius:10px`) },
          [['auto', 'Automatica'], ['desk', 'Cruscotto'], ['phone', 'Telefono']].map(([k, l]) => h('div', { key: k, onClick: () => this.setState({ view: k, desk: isDesk(k) }), role: 'button', 'aria-pressed': s.view === k, style: st('cursor:pointer;text-align:center;padding:9px 0;border-radius:7px;font-size:11px;transition:all .2s', { background: s.view === k ? P.ink : 'transparent', color: s.view === k ? P.bg : P.dim }) }, l))),
        h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, s.view === 'auto' ? 'Cruscotto quando la finestra è larga, telefono quando è stretta.' : s.view === 'desk' ? 'Sempre il cruscotto con i grafici.' : 'Sempre la vista telefono con il nucleo.')),
      this.colorBlock(),
      this.themeBlock(),
      h('div', { key: 'p', style: css('display:flex;flex-direction:column;gap:10px') },
        h('span', { style: css(LBL) }, 'PERSONALITÀ'),
        h('div', { style: css(`display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border:1px solid ${P.line2};border-radius:10px`) },
          Object.entries(PERSONA).map(([k, p]) => h('div', { key: k, onClick: () => this.setState({ persona: k }), role: 'button', 'aria-pressed': s.persona === k, style: st('cursor:pointer;text-align:center;padding:9px 0;border-radius:7px;font-size:11px;transition:all .2s', { background: s.persona === k ? P.ink : 'transparent', color: s.persona === k ? P.bg : P.dim }) }, p.label)))),
      h('div', { key: 't', style: css('display:flex;flex-direction:column') },
        h('span', { style: css(LBL + ';padding-bottom:6px') }, 'COMPORTAMENTO'),
        tog('voice', 'Risposte vocali', 'VEGA legge ad alta voce le risposte'), tog('briefing', 'Briefing mattutino', 'Apri la giornata con la priorità di oggi'), tog('calm', 'Movimento calmo', 'Nucleo e grafici più lenti'), tog('sound', 'Suoni', 'Piccoli suoni quando tocchi, salvi o cambi sezione'), FB && tog('mirror', 'Dispositivi a specchio', 'Telefono e PC cambiano sezione e reagiscono insieme')),
      h('div', { key: 'f', style: css('display:flex;flex-direction:column;gap:10px') },
        h('span', { style: css(LBL) }, 'FONTI'),
        h('div', { style: css('display:flex;flex-wrap:wrap;gap:6px') }, this.sourceList().map(x => h('div', { key: x.k, onClick: x.toggle, role: 'button', 'aria-pressed': x.on, style: st('cursor:pointer;padding:7px 11px;border-radius:6px;font-size:11px;transition:all .2s', { border: `1px solid ${x.on ? '#4a4d33' : P.line}`, background: x.on ? 'rgba(207,224,106,.06)' : 'transparent', color: x.on ? P.hi : '#8a8d74' }) }, x.k)))),
      h('div', { key: 'a', style: css('display:flex;flex-direction:column;gap:4px;font-size:11px') },
        h('div', { onClick: () => this.setState({ screen: 'onb', step: 0 }), role: 'button', style: css(`cursor:pointer;color:${P.dim};text-decoration:underline;text-underline-offset:3px;padding:6px 0`) }, 'Rivedi l’onboarding'),
        h('div', { onClick: () => s.wipeArm ? this.wipe() : this.setState({ wipeArm: true }), role: 'button', style: st('cursor:pointer;text-decoration:underline;text-underline-offset:3px;padding:6px 0', { color: P.warn, fontWeight: s.wipeArm ? 600 : 400 }) }, s.wipeArm ? 'Tocca di nuovo per cancellare tutto' : 'Cancella i dati salvati')),
    ];
  }

  themeBlock() {
    const s = this.state, cur = s.theme || 'holo', T = [['holo', 'Olografico'], ['term', 'Terminale'], ['mini', 'Minimal']];
    const hint = { holo: 'Vetro, bagliori, grana e angoli da interfaccia.', term: 'Verde fosforo, righe da vecchio monitor, tutto a caratteri da computer.', mini: 'Niente grana, bagliori o particelle di fondo: pulito.' };
    return h('div', { key: 'th', style: css('display:flex;flex-direction:column;gap:10px') },
      h('span', { style: css(LBL) }, 'TEMA'),
      h('div', { style: css(`display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border:1px solid ${P.line2};border-radius:10px`) },
        T.map(([k, l]) => h('div', { key: k, onClick: () => { sfx('click'); this.setState(k === 'term' && cur !== 'term' ? { theme: k, hue: 125, cycle: false } : { theme: k }); }, role: 'button', 'aria-pressed': cur === k, style: st('cursor:pointer;text-align:center;padding:9px 0;border-radius:7px;font-size:11px;transition:all .2s', { background: cur === k ? P.ink : 'transparent', color: cur === k ? P.bg : P.dim }) }, l))),
      h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, hint[cur]));
  }
  colorBlock() {
    const s = this.state, cur = Math.round(s.cycle ? s.cyc : s.hue);
    const SW = [['Lime', BASE_HUE], ['Verde', 140], ['Ciano', 182], ['Blu', 212], ['Viola', 262], ['Magenta', 305], ['Rosso', 352], ['Ambra', 38]];
    const pick = v => this.setState({ hue: v, cycle: false });
    const near = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180) < 3;
    return h('div', { key: 'col', style: css('display:flex;flex-direction:column;gap:10px') },
      h('span', { style: css(LBL) }, 'COLORE PRINCIPALE'),
      h('div', { style: css('display:grid;grid-template-columns:repeat(8,1fr);gap:8px') }, SW.map(([l, v]) => {
        const on = !s.cycle && near(s.hue, v), c = hueHex(v);
        return h('div', { key: l, 'data-raw': 1, onClick: () => pick(v), role: 'button', title: l, 'aria-label': 'Colore ' + l, 'aria-pressed': on, style: { cursor: 'pointer', aspectRatio: '1', borderRadius: 9, background: c, boxShadow: on ? `0 0 0 2px #070705, 0 0 0 3.5px ${c}, 0 0 14px ${c}` : 'none', transition: 'box-shadow .2s' } });
      })),
      h('input', { type: 'range', min: 0, max: 359, step: 1, value: cur, 'aria-label': 'Tonalità', 'data-raw': 1, onChange: e => pick(+e.target.value),
        style: { width: '100%', height: 14, margin: '4px 0', appearance: 'none', WebkitAppearance: 'none', borderRadius: 7, outline: 'none', cursor: 'pointer', accentColor: hueHex(cur), background: 'linear-gradient(90deg,' + [0, 45, 90, 135, 180, 225, 270, 315, 360].map(v => hueHex(v)).join(',') + ')' } }),
      h('div', { onClick: () => this.setState(x => ({ cycle: !x.cycle })), role: 'switch', 'aria-checked': !!s.cycle, style: css(`cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:8px 0 4px`) },
        h('div', { style: css('display:flex;flex-direction:column;gap:3px') }, h('span', { style: css(`font-size:12.5px;color:${P.ink}`) }, 'Colore in movimento'), h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, 'Il colore cambia di continuo, piano piano')),
        h('div', { style: st('width:36px;height:20px;border-radius:10px;position:relative;transition:background .2s;flex:none', { background: s.cycle ? P.acc : P.line2 }) },
          h('div', { style: st(`position:absolute;top:2px;width:16px;height:16px;border-radius:8px;background:${P.bg};transition:left .2s`, { left: s.cycle ? 18 : 2 }) }))));
  }
  absorbEl(dy, size) {
    const s = this.state; if (!s.absorb) return null;
    return h('span', { key: 'abs' + s.absN, 'aria-hidden': true, style: { position: 'absolute', left: '50%', top: '50%', '--dy': dy + 'px', font: `500 ${size}px/1.05 ${BIG}`, color: P.hi, whiteSpace: 'nowrap', pointerEvents: 'none', textShadow: `0 0 18px rgba(${P.rgb},.8)`, animation: 'absorb .85s cubic-bezier(.5,0,.75,0) forwards', zIndex: 3 } }, s.absorb);
  }
  navFx(k) { return this.state.flash === k ? { color: P.acc, animation: 'navflash 1.3s ease-out 2' } : {}; }

  /* ───────── PHONE ───────── */
  renderOnb() {
    const s = this.state, vh = s.vh, coreS = Math.round(Math.min(280, Math.min(s.vw, 430) - 60, vh * .3));
    const tg = (key, label, step, fmt, min, max) => ({ key, label, text: fmt(s.tgt[key]), dec: () => this.setTgt(key, -step, min, max), inc: () => this.setTgt(key, step, min, max) });
    const targets = [tg('deep', 'Deep work', 1, v => v + 'H', 1, 40), tg('steps', 'Passi', 5, v => v + 'K', 10, 140), tg('budget', 'Tetto spese', 20, v => '€' + v, 40, 2000)];
    const sq = { cursor: 'pointer', width: 30, height: 30, borderRadius: 6, border: '1px solid #3a3d26', display: 'flex', alignItems: 'center', justifyContent: 'center', userSelect: 'none' };
    return h('div', { style: st('position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;overflow-y:auto', { padding: 'calc(env(safe-area-inset-top) + 16px) 24px calc(env(safe-area-inset-bottom) + 20px)' }) },
      h('div', { style: css(`display:flex;justify-content:space-between;font-size:9px;letter-spacing:.22em;color:${P.mute}`) }, h('span', null, 'VEGA'), h('span', null, `0${s.step + 1} / 03`)),
      h('div', { style: { alignSelf: 'center', marginTop: 4, flex: 'none', width: coreS, height: coreS } }, h(Core, { key: 'onb', size: coreS, count: 900, state: ['idle', 'listening', 'working'][s.step], calm: s.calm })),
      s.step === 0 && h('div', { style: css('display:flex;flex-direction:column;gap:14px;margin-top:8px') },
        h('span', { style: css(`font:500 40px/1.02 ${BIG};letter-spacing:.02em;color:${P.hi}`) }, 'SONO VEGA.', h('br'), 'TENGO IL CONTO, TU VAI AVANTI.'),
        h('span', { style: css(`font-size:12.5px;line-height:1.6;color:${P.dim}`) }, 'Leggo agenda, salute, spese e note, poi ti dico cosa è cambiato e cosa conta adesso. Calma, dati, poche parole.')),
      s.step === 1 && h('div', { style: css('display:flex;flex-direction:column;gap:16px;margin-top:8px') },
        h('span', { style: css(`font:500 36px/1.02 ${BIG};color:${P.hi}`) }, 'COLLEGA LE TUE FONTI'),
        h('span', { style: css(`font-size:12px;line-height:1.6;color:${P.dim}`) }, 'Più fonti, lettura più precisa. Puoi cambiarle dopo.'),
        h('div', { style: css('display:flex;flex-direction:column;gap:6px') }, this.sourceList().map((x, i) => h('div', { key: x.k, onClick: x.toggle, role: 'switch', 'aria-checked': x.on, style: st('cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:11px 14px;border-radius:8px;font-size:12px;transition:all .2s', Object.assign({ border: `1px solid ${x.on ? '#4a4d33' : P.line}`, background: x.on ? 'rgba(207,224,106,.06)' : 'transparent' }, rise(i))) },
          h('span', { style: { color: x.on ? P.hi : '#8a8d74' } }, x.k), h('span', { style: st('font-size:9px;letter-spacing:.18em', { color: x.on ? P.acc : P.faint }) }, x.on ? 'COLLEGATO' : 'SPENTO'))))),
      s.step === 2 && h('div', { style: css('display:flex;flex-direction:column;gap:16px;margin-top:8px') },
        h('span', { style: css(`font:500 36px/1.02 ${BIG};color:${P.hi}`) }, 'OBIETTIVI SETTIMANALI'),
        h('span', { style: css(`font-size:12px;line-height:1.6;color:${P.dim}`) }, 'Ti misuro contro questi e contro te stesso della settimana scorsa.'),
        h('div', { style: css('display:flex;flex-direction:column;gap:6px') }, targets.map(t => h('div', { key: t.key, style: css(`display:flex;justify-content:space-between;align-items:center;padding:8px 8px 8px 14px;border-radius:8px;border:1px solid ${P.line2}`) },
          h('span', { style: css('font-size:12px;color:#c9cdb0') }, t.label),
          h('div', { style: css('display:flex;align-items:center;gap:10px') },
            h('div', { onClick: t.dec, style: sq, role: 'button', 'aria-label': 'Diminuisci ' + t.label }, '−'),
            h('span', { style: css(`font:500 22px ${BIG};min-width:58px;text-align:center;color:${P.hi}`) }, t.text),
            h('div', { onClick: t.inc, style: sq, role: 'button', 'aria-label': 'Aumenta ' + t.label }, '+')))))),
      h('div', { style: css('margin-top:auto;padding-top:20px;display:flex;flex-direction:column;gap:12px') },
        h('div', { className: 'press', onClick: () => s.step < 2 ? this.setState({ step: s.step + 1 }) : this.enterHome(), role: 'button', style: css(`cursor:pointer;text-align:center;padding:15px;border-radius:10px;background:${P.ink};color:${P.bg};font-size:13px;font-weight:600;letter-spacing:.06em;user-select:none`) }, s.step === 2 ? 'Inizia' : 'Continua'),
        h('div', { style: css('display:flex;justify-content:center;gap:6px') }, [0, 1, 2].map(i => h('div', { key: i, style: st('height:3px;border-radius:2px;transition:all .3s', { width: i === s.step ? 22 : 8, background: i === s.step ? P.acc : '#3a3d26' }) })))));
  }

  renderHome() {
    const s = this.state, ph = s.ph, coreS = Math.round(Math.min(560, s.vw * 1.25, s.vh * .64));
    const typing = !!s.typing && ph !== 'confirm', showLine = !s.typing && ph !== 'confirm' && !s.absorb && this.lineOn();
    /* the core sits in the middle of the free space; words appear below it only while VEGA is talking */
    const areaTop = 40, areaBot = s.vh - 64, coreY = (areaTop + areaBot) / 2, boxY = areaBot - 34 - 65;
    return h('div', { style: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' } },
      h('div', { style: st(`position:absolute;left:0;right:0;text-align:center;font-size:8.5px;letter-spacing:.26em;color:${P.mute}`, { top: `calc(${TOP} + 14px)` }) }, h(Decode, { text: STAT[ph], dur: 450 })),
      h('div', { style: { position: 'absolute', left: 0, right: 0, top: TOP, bottom: BOT, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 24 } },
        h('div', { onClick: () => this.startVoice(), role: 'button', 'aria-label': 'Parla con VEGA', style: { cursor: 'pointer', flex: 'none', width: coreS, height: coreS, WebkitTapHighlightColor: 'transparent' } },
          h(Core, { key: 'home', size: coreS, count: 1500, interactive: true, intro: true, onLink: this.linkFn || (this.linkFn = (k, v) => this.link(k, v)), send: s.sendN, beat: s.beat && s.beat.n, state: CORE_ST[ph !== 'idle' ? ph : (s.rph || 'idle')], calm: s.calm, pulse: s.pulse }))),
      this.beatEls(coreY + coreS * .2, Math.max(20, boxY - coreY - coreS * .2 - 10), { top: boxY }),
      h('div', { style: st('position:absolute;left:0;right:0;padding:0 32px;height:130px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;pointer-events:none', { bottom: `calc(${BOT} + 34px)` }) },
        this.absorbEl(-(boxY - coreY), 30),
        showLine && h('span', { key: 'line' + s.absN, style: st('font-size:13px;line-height:1.65;text-wrap:balance;transition:color .3s;animation:rise .5s both;text-shadow:0 0 12px #070705,0 0 4px #070705', { color: ph === 'listen' ? P.dim : P.ink }) }, this.line()),
        typing && h('div', { style: { pointerEvents: 'auto', width: '100%' } }, this.inputEl({ fontSize: 16, textAlign: 'center' })),
        ph === 'confirm' && h('div', { style: { pointerEvents: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textShadow: '0 0 12px #070705' } }, this.confirmBlock())),
      !typing && ph !== 'confirm' && h('div', { onClick: () => this.openType(), role: 'button', 'aria-label': 'Scrivi a VEGA', style: st('position:absolute;right:14px;cursor:pointer;padding:12px;font-size:15px;line-height:1;-webkit-tap-highlight-color:transparent', { bottom: `calc(${BOT} + 4px)`, color: P.faint }) }, '⌨'));
  }

  phoneScroll(children) {
    return h('div', { style: st('position:absolute;left:0;right:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 24px 24px;display:flex;flex-direction:column;gap:22px', { top: TOP, bottom: BOT }) }, children);
  }
  renderCal() {
    return this.phoneScroll([
      h('div', { key: 'h', style: css('display:flex;justify-content:space-between;align-items:baseline') }, h('span', { style: css(`font:500 44px/1 ${BIG};letter-spacing:.06em;color:${P.hi}`) }, h(Decode, { text: 'DICEMBRE' })), h('span', { style: css(`font-size:9px;letter-spacing:.2em;color:${P.mute}`) }, 'SETT. 49')),
      h('div', { key: 'w' }, this.weekStrip()),
      this.card('s', h('div', { style: css(LBL + ';padding:0 12px') }, 'CARICO SETTIMANA'), this.loadStream(110)),
      h('div', { key: 'l' }, this.agendaList()),
    ]);
  }
  renderReview() {
    return this.phoneScroll([
      h('div', { key: 'i' }, this.indexBlock()),
      this.card('s', h('div', { style: css(LBL + ';padding:0 12px') }, 'LIFE INDEX · 8 SETTIMANE'), this.indexStream(120)),
      h('div', { key: 'n' }, this.vegaNote()),
      this.card('r', h('div', { style: css(LBL + ';padding:0 12px') }, 'AREE · QUESTA SETTIMANA VS OBIETTIVO'), h('div', { style: { padding: '6px 12px 14px' } }, h(Radar, { areas: AREAS, prev: AREAS_PREV }), this.radarKey())),
      h('div', { key: 'v' }, this.vsRows()),
      h('div', { key: 't' }, this.targetRows()),
      h('div', { key: 'b' }, this.lockBtn()),
    ]);
  }
  renderSet() {
    return this.phoneScroll([h('span', { key: 't', style: css(`font:500 44px/1 ${BIG};letter-spacing:.06em;color:${P.hi}`) }, h(Decode, { text: 'IMPOSTAZIONI' })), ...this.settingsBody()]);
  }
  renderPhone() {
    const s = this.state, nav = [['home', 'NUCLEO'], ['cal', 'AGENDA'], ['review', 'REVIEW'], ['set', 'IMPOST.']];
    return h('div', { style: Object.assign({ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', background: `radial-gradient(90% 46% at 50% 46%,#1f220d 0%,${P.bg} 55%,${P.deep} 100%)` }, this.rootFx()) },
      THEME !== 'mini' && h(Dust, { calm: s.calm }),
      h('div', { key: 'scr-' + s.screen, style: Object.assign({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, this.enterFx()) },
        s.screen === 'onb' && this.renderOnb(),
        s.screen === 'home' && this.renderHome(),
        s.screen === 'cal' && this.renderCal(),
        s.screen === 'review' && this.renderReview(),
        s.screen === 'set' && this.renderSet()),
      this.scanEl(),
      this.introEl(),
      s.screen === 'home' && this.linkBadge(true),
      this.remoteSheet(),
      this.fxLayer(),
      s.screen !== 'onb' && h('nav', { style: Object.assign({ position: 'absolute', left: 0, right: 0, bottom: 0, height: 'calc(64px + env(safe-area-inset-bottom))', padding: '0 14px env(safe-area-inset-bottom)', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', alignItems: 'stretch', zIndex: 4, borderTop: `1px solid ${THEME === 'mini' ? P.line : 'rgba(207,224,106,.08)'}`, boxSizing: 'border-box' }, this.glass('rgba(7,7,5,.6)')) },
        nav.map(([k, l]) => { const on = s.screen === k, fl = this.state.flash === k;
          return h('div', { key: k, onClick: () => this.go(k), role: 'button', 'aria-label': l, 'aria-current': on ? 'page' : undefined, style: { cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: on || fl ? (fl && !on ? P.acc : P.hi) : P.faint, transition: 'color .25s', filter: on || fl ? `drop-shadow(0 0 6px rgba(${P.rgb},.75))` : 'none', WebkitTapHighlightColor: 'transparent' } },
            h('span', { style: { display: 'flex', animation: fl ? 'navpulse 1.3s ease-out 2' : 'none' } }, icon(k))); }),
        h('span', { 'aria-hidden': true, style: { position: 'absolute', bottom: 'calc(env(safe-area-inset-bottom) + 8px)', left: `calc(14px + (100% - 28px) * ${(Math.max(0, nav.findIndex(n => n[0] === s.screen)) + .5) / 4})`, width: 18, marginLeft: -9, height: 2, borderRadius: 1, background: P.acc, boxShadow: `0 0 10px ${P.acc}`, transition: 'left .4s cubic-bezier(.2,.8,.2,1)' } })),
      this.toastEl('calc(env(safe-area-inset-top) + 12px)'));
  }
  toastEl(top) {
    const s = this.state;
    return h('div', { role: 'status', style: st(`position:absolute;left:50%;transform:translateX(-50%);z-index:10;padding:9px 14px;border-radius:8px;border:1px solid #3a3d26;background:#16170f;font-size:11px;color:${P.ink};white-space:nowrap;transition:opacity .3s;pointer-events:none`, { top, opacity: s.toastOn ? 1 : 0 }) }, h('span', { style: { color: P.acc } }, '● '), s.toast);
  }

  /* ───────── DESKTOP DASHBOARD ───────── */
  pane(title, right, body, style, key) {
    return h('section', { key: key || title, style: Object.assign(st(`position:relative;border:1px solid ${P.line2};border-radius:12px;display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden`, this.glass()), style) },
      this.corners(),
      h('div', { style: css(`position:relative;display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid ${P.row}`) }, this.ticks(),
        h('span', { style: css(LBL + ';color:' + P.dim) }, h('span', { style: { color: P.acc } }, '● '), h(Decode, { text: title })), right != null && h('span', { style: css(LBL) }, right)),
      h('div', { style: css('padding:12px 14px;display:flex;flex-direction:column;gap:12px;flex:1;min-height:0;overflow:auto') }, body));
  }
  deskHeader() {
    const s = this.state, nav = [['home', 'NUCLEO'], ['cal', 'AGENDA'], ['review', 'REVIEW'], ['set', 'IMPOSTAZIONI']];
    const metrics = [['INDICE', '78', '▲4', P.acc], ['DEEP WORK', '4,2H', '▲35%', P.acc], ['SONNO', '6:40', '▼38m', P.warn], ['SPESE', '€312', '▲€32', P.warn]];
    return h('header', { style: css(`display:flex;align-items:center;gap:28px;padding:0 24px;border-bottom:1px solid ${P.line}`) },
      h('div', { style: css('display:flex;align-items:baseline;gap:10px') }, h('span', { style: css(`font:500 32px/1 ${BIG};letter-spacing:.16em;color:${P.hi}`) }, h(Decode, { text: 'VEGA', dur: 900 })), h('span', { style: css(LBL) }, 'life os · sett. 49')),
      h('nav', { style: css('display:flex;gap:4px') }, nav.map(([k, l]) => h('div', { key: k, onClick: () => this.go(k), role: 'button', 'aria-current': s.screen === k ? 'page' : undefined, style: st('cursor:pointer;padding:8px 12px;border-radius:7px;font-size:10px;letter-spacing:.18em;transition:all .2s', Object.assign({ background: s.screen === k ? P.ink : 'transparent', color: s.screen === k ? P.bg : P.mute }, this.navFx(k))) }, l))),
      h('div', { style: css('display:flex;gap:22px;margin-left:auto') }, metrics.map(([k, v, d, c]) => h('div', { key: k, style: css('display:flex;flex-direction:column;gap:1px') },
        h('span', { style: css(LBL) }, k), h('span', { style: css('display:flex;gap:6px;align-items:baseline') }, h('span', { style: css(`font:500 22px/1 ${BIG};color:${P.hi}`) }, v), h('span', { style: st('font-size:9.5px', { color: c }) }, d))))),
      this.linkBadge(),
      h('div', { style: css(`font-size:11px;color:${P.dim};display:flex;gap:6px;align-items:center;white-space:nowrap`) }, clock(new Date(s.now)), h('span', { style: { color: P.acc, animation: 'blink 1.4s steps(1) infinite' } }, '●'), 'LIVE'));
  }
  logPane() {
    const s = this.state;
    return this.pane('registro', s.log.length + ' righe', s.log.filter(l => l.t).slice(-12).map((l, i, a) => h('div', { key: i + l.ts + l.t.length, style: st('font-size:11px;line-height:1.5;display:grid;grid-template-columns:62px 1fr;gap:8px', i === a.length - 1 ? rise(0) : {}) },
      h('span', { style: { color: P.mute } }, l.ts || ''), h('span', { style: { color: /^✓/.test(l.t) ? P.acc : /^›/.test(l.t) ? P.hi : P.dim } }, l.t))), { flex: '1 1 0' });
  }
  weekPane() {
    return this.pane('ore di deep work', 'sett. 49', h('div', { style: css('display:flex;align-items:flex-end;gap:8px;height:120px') },
      WEEK_H.map((v, i) => h('div', { key: i, style: css('flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;height:100%;justify-content:flex-end') },
        h('span', { style: st('font-size:9px', { color: i === 0 ? P.acc : P.mute }) }, String(v).replace('.', ',')),
        h(Grow, { vertical: true, w: `${v / 7 * 80}%`, delay: i * 70, style: { width: '100%', borderRadius: 3, background: i === 0 ? P.acc : 'rgba(207,224,106,.28)', boxShadow: i === 0 ? `0 0 14px rgba(${P.rgb},.5)` : 'none' } }),
        h('span', { style: st('font-size:9px', { color: i === 0 ? P.acc : P.mute }) }, DOW[i][0])))), { flex: 'none' });
  }
  radarKey() {
    const k = (c, dash, l) => h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, h('span', { style: { width: 14, height: 0, borderTop: `1.5px ${dash ? 'dashed' : 'solid'} ${c}` } }), l);
    return h('div', { style: css(`display:flex;justify-content:center;gap:16px;font-size:9.5px;letter-spacing:.06em;color:${P.mute};margin-top:6px`) }, k(P.acc, 0, 'sett. 49'), k(P.mute, 1, 'sett. 48'), k(P.faint, 1, 'obiettivo'));
  }
  areasPane() {
    return this.pane('aree', 'vs obiettivo', AREAS.map(([k, v, bad], i) => h('div', { key: k, style: css('display:grid;grid-template-columns:70px 1fr 36px;gap:10px;align-items:center;font-size:11px') },
      h('span', { style: { color: '#c9cdb0' } }, k),
      h('div', { style: css(`height:6px;background:${P.row};border-radius:3px;overflow:hidden`) }, h(Grow, { w: Math.min(100, v) + '%', delay: 150 + i * 90, style: { height: '100%', background: bad ? P.warn : P.acc } })),
      h('span', { style: { color: bad ? P.warn : P.dim, textAlign: 'right' } }, v + '%'))), { flex: 'none' });
  }
  todayPane() {
    const list = this.agendaFor(0);
    return this.pane('oggi · dom 06', list.length + ' voci', list.map((e, i) => h('div', { key: i, style: st(`display:grid;grid-template-columns:46px 1fr;gap:10px;padding-bottom:8px;border-bottom:1px solid ${P.row}`, rise(i)) },
      h('span', { style: css(`font-size:11px;color:${P.acc}`) }, e.time),
      h('div', { style: css('display:flex;flex-direction:column;gap:2px') }, h('span', { style: css(`font-size:12.5px;color:${P.ink}`) }, e.title), h('span', { style: css(`font-size:10px;color:${P.mute}`) }, e.sub + ' · ' + e.tag.toLowerCase())))), { flex: 'none' });
  }
  fieldPane(height) {
    const s = this.state;
    return this.pane('campo dati', 'live', h('div', { style: { position: 'relative', height, margin: '-12px -14px', borderRadius: 0 } }, h(Field, { key: 'field', count: 2000, theme: FIELD_THEME, state: CORE_ST[s.ph], calm: s.calm, links: [{ x: .3, y: .22, u: .45 }] }),
      h('div', { style: css(`position:absolute;left:12px;top:12px;padding:4px 8px;border:1px solid ${P.acc};background:rgba(7,7,5,.7);font-size:9px;letter-spacing:.14em;color:${P.acc}`) }, 'GATE 0.85')), { flex: 'none' });
  }
  deskHome() {
    const s = this.state, ph = s.ph;
    const coreS = Math.round(Math.max(300, Math.min(680, s.vh - 250, s.vw - 740)));
    return h('div', { style: css('display:grid;grid-template-columns:310px minmax(0,1fr) 330px;gap:18px;padding:18px 22px 22px;min-height:0') },
      h('div', { style: css('display:flex;flex-direction:column;gap:14px;min-height:0') }, this.logPane(), this.weekPane(), this.areasPane()),
      h('div', { style: css('display:flex;flex-direction:column;align-items:center;min-height:0;position:relative') },
        h('div', { style: css(`font-size:9px;letter-spacing:.26em;color:${P.mute};margin-top:6px`) }, h(Decode, { text: STAT[ph], dur: 450 })),
        h('div', { style: css('position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;width:100%') },
          h('div', { onClick: () => this.startVoice(), role: 'button', 'aria-label': 'Parla con VEGA', style: { cursor: 'pointer', width: coreS, height: coreS, position: 'relative' } },
            this.beatEls(coreS * .7, coreS * .3 + 40, { top: coreS + 46 }),
            h(Core, { key: 'dhome', size: coreS, count: 1900, interactive: true, intro: true, onLink: this.linkFn || (this.linkFn = (k, v) => this.link(k, v)), send: s.sendN, beat: s.beat && s.beat.n, state: CORE_ST[ph !== 'idle' ? ph : (s.rph || 'idle')], calm: s.calm, pulse: s.pulse }),
            h('div', { style: css(`position:absolute;left:-6%;top:14%;padding:5px 9px;border:1px solid ${P.dim};background:rgba(7,7,5,.6);font-size:9.5px;line-height:1.5;color:${P.ink}`) }, h('div', { style: css(LBL) }, 'stato'), STAT[ph].toLowerCase()),
            h('div', { style: css(`position:absolute;right:-8%;bottom:20%;padding:5px 9px;background:${P.acc};color:${P.bg};font-size:10px;font-weight:600`) }, s.parsed ? `→ ${s.parsed.tipo.toLowerCase()} · ${s.parsed.area.toLowerCase()}` : '→ priorità · deck 0.97'))),
        h('div', { style: css('min-height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;max-width:560px;position:relative;width:100%') },
          this.absorbEl(-(coreS * .5 + 60), 40),
          ph === 'confirm' ? this.confirmBlock(true) : !s.absorb && this.lineOn() && h('span', { key: 'dl' + s.absN, style: st('font-size:15px;line-height:1.6;text-wrap:balance;animation:rise .5s both', { color: ph === 'listen' ? P.dim : P.ink }) }, this.line())),
        h('div', { style: css(`width:min(560px,100%);display:flex;align-items:center;gap:10px;margin-top:14px;padding:0 6px 0 16px;height:48px;border:1px solid ${P.line2};border-radius:12px;background:rgba(7,7,5,.5)`) },
          h('span', { style: { color: P.acc } }, '›'),
          this.inputEl({ fontSize: 14 }),
          h('div', { onClick: () => s.text.trim() ? this.submit() : this.startVoice(), role: 'button', style: st('cursor:pointer;padding:9px 14px;border-radius:8px;font-size:10px;letter-spacing:.16em;font-weight:600', { background: ph === 'listen' ? P.warn : P.ink, color: P.bg }) }, s.text.trim() ? 'INVIA' : ph === 'listen' ? 'STOP' : 'VOCE'))),
      h('div', { style: css('display:flex;flex-direction:column;gap:14px;min-height:0;overflow:auto') }, this.todayPane(), this.fieldPane(200), this.pane('obiettivi', 'sett. 49', this.targetRows(), { flex: 'none' })));
  }
  deskCal() {
    return h('div', { style: css('display:grid;grid-template-columns:420px minmax(0,1fr);gap:18px;padding:18px 22px 22px;min-height:0') },
      h('div', { style: css('display:flex;flex-direction:column;gap:14px;min-height:0') },
        this.pane('dicembre', 'sett. 49', [h('div', { key: 'w' }, this.weekStrip()), h('div', { key: 's', style: { margin: '0 -14px' } }, this.loadStream(170))], { flex: 'none' }),
        this.fieldPane(220)),
      this.pane('agenda', null, h('div', { style: { maxWidth: 720 } }, this.agendaList()), { flex: '1 1 0' }));
  }
  deskReview() {
    return h('div', { style: css('display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr);gap:18px;padding:18px 22px 22px;min-height:0') },
      this.pane('life index', '8 settimane', [h('div', { key: 'i' }, this.indexBlock(true)), h('div', { key: 's', style: { margin: '0 -14px' } }, this.indexStream(220)), h('div', { key: 'n' }, this.vegaNote())]),
      this.pane('vs te stesso', 'S49 · S48', this.vsRows()),
      this.pane('obiettivi', 'sett. 50', [h('div', { key: 't' }, this.targetRows()), h('div', { key: 'a', style: { marginTop: 8 } }, this.pane('aree', 'radar', [h(Radar, { key: 'r', areas: AREAS, prev: AREAS_PREV }), h('div', { key: 'k' }, this.radarKey())], { flex: 'none' })), h('div', { key: 'b', style: { marginTop: 'auto' } }, this.lockBtn())]));
  }
  deskSet() {
    return h('div', { style: css('display:grid;grid-template-columns:minmax(0,640px);justify-content:center;padding:18px 22px 22px;min-height:0;overflow:auto') },
      this.pane('impostazioni', null, h('div', { style: css('display:flex;flex-direction:column;gap:22px') }, this.settingsBody()), { overflow: 'visible' }));
  }
  renderDesk() {
    const s = this.state;
    const bg = { position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', background: `radial-gradient(70% 60% at 50% 40%,#1a1d0b 0%,${P.bg} 55%,${P.deep} 100%)`, color: P.ink }; Object.assign(bg, this.rootFx());
    if (s.screen === 'onb') return h('div', { style: bg }, THEME !== 'mini' && h(Dust, { calm: s.calm }), this.fxLayer(), h('div', { style: { position: 'relative', width: 440, height: '100%', margin: '0 auto' } }, this.renderOnb()));
    return h('div', { style: Object.assign({ display: 'grid', gridTemplateRows: '72px minmax(0,1fr)' }, bg) },
      THEME !== 'mini' && h(Dust, { calm: s.calm }),
      this.deskHeader(),
      h('div', { key: 'scr-' + s.screen, style: Object.assign({ display: 'grid', gridTemplateRows: 'minmax(0,1fr)', minHeight: 0 }, this.enterFx()) },
        s.screen === 'home' && this.deskHome(),
        s.screen === 'cal' && this.deskCal(),
        s.screen === 'review' && this.deskReview(),
        s.screen === 'set' && this.deskSet()),
      this.scanEl(72),
      this.introEl(),
      this.fxLayer(),
      this.toastEl(86));
  }
  render() { setHue(this.state.cycle ? this.state.cyc : this.state.hue); THEME = this.state.theme || 'holo'; BIG = THEME === 'term' ? BIG_T : BIG_H; SFX.on = !!this.state.sound;
    const s = this.state;
    if (FB && !s.authReady) return h('div', { style: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: P.deep } });
    if (FB && !s.user && !s.offline) return this.renderLogin();
    return s.desk ? this.renderDesk() : this.renderPhone(); }
  /* ───── Account, link badge, remote control ───── */
  deskOther() { return this.state.others.find(o => o.kind === 'desk'); }
  linkBadge(phone) {
    const s = this.state; if (!s.user) return null;
    const other = s.others.find(o => o.kind !== (s.desk ? 'desk' : 'phone')) || s.others[0], on = !!other && s.cloudOk;
    const label = s.desk ? 'TELEFONO' : 'PC';
    if (phone) {
      if (!on || other.kind !== 'desk') return null;
      return h('div', { key: 'lb', onClick: () => { sfx('click'); this.setState({ remoteOpen: true }); }, role: 'button', 'aria-label': 'Telecomando del PC', style: { position: 'absolute', right: 14, top: `calc(${TOP} + 6px)`, zIndex: 5, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 7, border: `1px solid ${P.line2}`, fontSize: 9, letterSpacing: '.2em', color: P.acc, background: 'rgba(7,7,5,.5)', WebkitTapHighlightColor: 'transparent' } },
        h('span', { style: { width: 6, height: 6, borderRadius: 3, background: P.acc, boxShadow: `0 0 8px ${P.acc}`, animation: 'nowpulse 2s ease-in-out infinite' } }), 'PC');
    }
    return h('div', { key: 'lb' + (s.linkFx || 0), title: on ? 'Collegato in tempo reale' : 'Non collegato', style: { animation: s.linkFx && Date.now() - s.linkFx < 1500 ? 'navpulse .9s ease-out' : 'none', display: 'flex', alignItems: 'center', gap: 7, fontSize: 9.5, letterSpacing: '.2em', whiteSpace: 'nowrap', color: on ? P.acc : P.faint } },
      h('span', { style: { width: 6, height: 6, borderRadius: 3, background: on ? P.acc : 'transparent', border: `1px solid ${on ? P.acc : P.faint}`, boxShadow: on ? `0 0 8px ${P.acc}` : 'none' } }), label, on ? ' · COLLEGATO' : '');
  }
  remoteSheet() {
    const s = this.state, dk = this.deskOther(); if (!s.remoteOpen) return null;
    const close = () => this.setState({ remoteOpen: false });
    const SC = [['home', 'Nucleo'], ['cal', 'Agenda'], ['review', 'Review'], ['set', 'Impostazioni']];
    const pad = this.pad || (this.pad = { down: false, x: 0, moved: 0 });
    return h('div', { key: 'rs', style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 8, background: 'rgba(7,7,5,.55)', animation: 'rise .3s both' }, onClick: close },
      h('div', { onClick: e => e.stopPropagation(), style: Object.assign({ position: 'absolute', left: 10, right: 10, bottom: 'calc(env(safe-area-inset-bottom) + 10px)', borderRadius: 16, border: `1px solid ${P.line2}`, padding: '16px 16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }, this.glass('rgba(16,17,10,.82)')) },
        this.corners(P.acc),
        h('div', { style: css('display:flex;justify-content:space-between;align-items:center') },
          h('span', { style: css(LBL + ';color:' + P.acc) }, h(Decode, { text: 'TELECOMANDO · PC' })),
          h('span', { onClick: close, role: 'button', 'aria-label': 'Chiudi', style: { cursor: 'pointer', fontSize: 16, color: P.dim, padding: '0 4px' } }, '×')),
        !dk ? h('span', { style: { fontSize: 12, color: P.mute } }, 'Il PC non è collegato in questo momento.') : [
          h('div', { key: 'g', style: css('display:grid;grid-template-columns:1fr 1fr;gap:6px') }, SC.map(([k, l]) => h('div', { key: k, onClick: () => { sfx('nav'); this.sendLive('nav', { to: dk.id, screen: k }); }, role: 'button', style: st('cursor:pointer;text-align:center;padding:13px 0;border-radius:9px;font-size:11.5px;letter-spacing:.06em;transition:all .2s', { border: `1px solid ${dk.screen === k ? P.acc : P.line2}`, color: dk.screen === k ? P.hi : P.dim, background: dk.screen === k ? `rgba(${P.rgb},.1)` : 'transparent' }) }, l))),
          h('div', { key: 'p', style: { position: 'relative', height: 150, borderRadius: 12, border: `1px dashed ${P.line2}`, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 16, fontSize: 10.5, lineHeight: 1.6, color: P.mute, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' },
            onPointerDown: e => { pad.down = true; pad.x = e.clientX; pad.moved = 0; },
            onPointerMove: e => { if (!pad.down) return; const dx = e.clientX - pad.x; pad.x = e.clientX; pad.moved += Math.abs(dx); this.link('spin', dx * .03); },
            onPointerUp: () => { if (pad.down && pad.moved < 8) { sfx('tap'); this.link('tap'); } pad.down = false; },
            onPointerCancel: () => { pad.down = false; } },
            h('span', null, 'TRASCINA per far girare il nucleo del PC', h('br'), 'TOCCA per un impulso')),
          h('div', { key: 'pi', onClick: () => { this.sendLive('ping', { to: dk.id }); sfx('click'); this.flashToast('Segnale inviato al PC'); }, role: 'button', style: { cursor: 'pointer', textAlign: 'center', fontSize: 10, letterSpacing: '.18em', color: P.dim, padding: '4px 0' } }, 'MANDA UN SEGNALE AL PC'),
        ]));
  }
  accountBlock() {
    const s = this.state; if (!FB) return null;
    const on = s.others.length > 0 && s.cloudOk;
    return h('div', { key: 'acc', style: Object.assign({ position: 'relative', display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px', border: `1px solid ${P.line2}`, borderRadius: 12 }, this.glass()) }, this.corners(),
      h('span', { style: css(LBL) }, 'ACCOUNT · SINCRONIZZAZIONE'),
      s.user ? [
        h('span', { key: 'e', style: { fontSize: 12.5, color: P.ink } }, s.user.email),
        h('span', { key: 's', style: { fontSize: 10.5, color: s.cloudOk ? P.acc : P.warn } }, !s.cloudOk ? 'Offline · le modifiche partono appena torna la connessione' : on ? `Sincronizzato · ${s.others.map(o => o.kind === 'desk' ? 'PC' : 'telefono').join(', ')} collegato` : 'Sincronizzato · nessun altro dispositivo aperto'),
        h('div', { key: 'o', onClick: () => this.logout(), role: 'button', style: { cursor: 'pointer', fontSize: 11, color: P.dim, textDecoration: 'underline', textUnderlineOffset: 3, alignSelf: 'flex-start', paddingTop: 4 } }, 'Esci dall’account'),
      ] : [
        h('span', { key: 'n', style: { fontSize: 10.5, color: P.mute } }, 'Non sei collegato: i dati restano solo su questo dispositivo.'),
        h('div', { key: 'l', onClick: () => this.setState({ offline: false }), role: 'button', style: { cursor: 'pointer', fontSize: 11, color: P.acc, textDecoration: 'underline', textUnderlineOffset: 3, alignSelf: 'flex-start' } }, 'Accedi'),
      ]);
  }
  renderLogin() {
    const s = this.state, field = (k, type, ph, auto) => h('input', { type, value: s[k], placeholder: ph, autoComplete: auto, 'aria-label': ph, autoCapitalize: 'none', spellCheck: false,
      onChange: e => this.setState({ [k]: e.target.value, lgErr: '' }), onKeyDown: e => { if (e.key === 'Enter') this.login(); },
      style: { width: '100%', boxSizing: 'border-box', background: 'transparent', border: 'none', borderBottom: `1px solid ${P.line2}`, outline: 'none', padding: '12px 2px', fontSize: 16, fontFamily: 'inherit', color: P.hi, caretColor: P.acc } });
    const ok = s.lgEmail.trim() && s.lgPass;
    return h('div', { style: Object.assign({ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, overflow: 'auto', background: `radial-gradient(90% 50% at 50% 30%,#1f220d 0%,${P.bg} 55%,${P.deep} 100%)`, color: P.ink }, this.rootFx()) },
      THEME !== 'mini' && h(Dust, { calm: s.calm }), this.fxLayer(),
      h('div', { style: { position: 'relative', maxWidth: 360, margin: '0 auto', minHeight: '100%', boxSizing: 'border-box', padding: 'calc(env(safe-area-inset-top) + 20px) 28px calc(env(safe-area-inset-bottom) + 24px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18 } },
        h('div', { style: { width: 210, height: 210 } }, h(Core, { key: 'login', size: 210, count: 900, state: s.lgBusy ? 'working' : 'idle', calm: s.calm })),
        h('span', { style: { font: `500 44px/1 ${BIG}`, letterSpacing: '.3em', marginRight: '-.3em', color: P.hi } }, h(Decode, { text: 'VEGA', dur: 900 })),
        h('span', { style: css(LBL + ';letter-spacing:.3em') }, h(Decode, { text: 'ACCESSO PRIVATO', delay: 300 })),
        h('form', { onSubmit: e => { e.preventDefault(); this.login(); }, style: { width: '100%', display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 } },
          field('lgEmail', 'email', 'Email', 'username'), field('lgPass', 'password', 'Password', 'current-password'),
          h('button', { type: 'submit', disabled: !ok || s.lgBusy, style: { marginTop: 18, padding: '14px 0', borderRadius: 10, border: 'none', fontFamily: 'inherit', fontSize: 11, letterSpacing: '.22em', fontWeight: 600, cursor: ok ? 'pointer' : 'default', background: ok ? P.ink : P.line2, color: ok ? P.bg : P.mute, transition: 'all .2s' } }, s.lgBusy ? 'ACCESSO…' : 'ACCEDI')),
        h('span', { role: 'alert', style: { minHeight: 16, fontSize: 11, textAlign: 'center', color: /email per cambiare/.test(s.lgErr) ? P.acc : P.warn } }, s.lgErr),
        h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, fontSize: 10.5 } },
          h('span', { onClick: () => this.resetPass(), role: 'button', style: { cursor: 'pointer', color: P.dim, textDecoration: 'underline', textUnderlineOffset: 3 } }, 'Password dimenticata?'),
          h('span', { onClick: () => this.setState({ offline: true }), role: 'button', style: { cursor: 'pointer', color: P.faint } }, 'Continua senza account (solo questo dispositivo)'))));
  }
  /* HUD look: corner brackets, glass panels, grain / scanlines, per theme. */
  corners(c) {
    if (THEME === 'mini') return null; const col = c || P.dim;
    return ['tl', 'tr', 'bl', 'br'].map(k => h('span', { key: 'c' + k, 'aria-hidden': true, style: { position: 'absolute', width: 8, height: 8, pointerEvents: 'none', [k[0] === 't' ? 'top' : 'bottom']: 4, [k[1] === 'l' ? 'left' : 'right']: 4,
      [k[0] === 't' ? 'borderTop' : 'borderBottom']: `1.5px solid ${col}`, [k[1] === 'l' ? 'borderLeft' : 'borderRight']: `1.5px solid ${col}`, opacity: .8 } }));
  }
  glass(base) {
    if (THEME === 'mini') return { background: 'rgba(16,17,11,.9)' };
    return { background: base || 'rgba(18,20,10,.5)', backdropFilter: 'blur(14px) saturate(1.25)', WebkitBackdropFilter: 'blur(14px) saturate(1.25)' };
  }
  card(key, ...kids) {
    return h('div', { key, style: Object.assign({ position: 'relative', border: `1px solid ${P.line2}`, borderRadius: 10, padding: '8px 0 0' }, this.glass('rgba(207,224,106,.025)')) }, ...kids, this.corners());
  }
  ticks() {
    if (THEME === 'mini') return null;
    return h('div', { 'aria-hidden': true, style: { position: 'absolute', left: 14, right: 14, bottom: -1, height: 4, pointerEvents: 'none', backgroundImage: `repeating-linear-gradient(90deg, ${P.line2} 0 1px, transparent 1px 9px)`, opacity: .9 } });
  }
  fxLayer() {
    const t = THEME; if (t === 'mini') return null;
    return [
      h('div', { key: 'grain', 'aria-hidden': true, style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 9, backgroundImage: GRAIN, backgroundSize: '180px 180px', opacity: t === 'term' ? .05 : .065, mixBlendMode: 'screen' } }),
      t === 'term' && h('div', { key: 'scan', 'aria-hidden': true, style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 9, backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,.28) 0 1px, transparent 1px 3px)', animation: 'flicker 5s steps(1) infinite' } }),
      t === 'term' && h('div', { key: 'vig', 'aria-hidden': true, style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 9, background: 'radial-gradient(120% 90% at 50% 50%, transparent 55%, rgba(0,0,0,.55) 100%)' } }),
    ];
  }
  rootFx() { return THEME === 'term' ? { textShadow: `0 0 5px rgba(${P.rgb},.45)` } : {}; }
  /* Section change: the new screen materialises top-down behind a scan line. */
  enterFx() { return RM || !this.navN ? {} : { animation: 'materialize .75s cubic-bezier(.2,.8,.2,1) backwards' }; }
  scanEl(top) {
    if (RM || !this.navN) return null;
    return h('div', { key: 'scan' + this.navN, 'aria-hidden': true, style: { position: 'absolute', left: 0, right: 0, top: top || 0, bottom: 0, pointerEvents: 'none', zIndex: 6, overflow: 'hidden' } },
      h('div', { style: { position: 'absolute', left: 0, right: 0, height: 2, background: `linear-gradient(90deg, rgba(${P.rgb},0), ${P.hi} 50%, rgba(${P.rgb},0))`, boxShadow: `0 0 18px 3px rgba(${P.rgb},.55)`, animation: 'scanline .75s cubic-bezier(.2,.8,.2,1) both' } }));
  }
  /* Opening: VEGA spells itself out while the particles gather. */
  introEl() {
    if (!this.state.introOn) return null;
    return h('div', { 'aria-hidden': true, style: { position: 'absolute', left: 0, right: 0, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, pointerEvents: 'none', zIndex: 7, animation: 'introfade 2.5s ease-in-out both' } },
      h(Decode, { text: 'VEGA', dur: 900, delay: 150, style: { font: `500 58px/1 ${BIG}`, letterSpacing: '.42em', marginRight: '-.42em', color: P.hi, textShadow: `0 0 24px rgba(${P.rgb},.8)` } }),
      h(Decode, { text: 'LIFE OS · ONLINE', dur: 800, delay: 600, style: { fontSize: 9, letterSpacing: '.3em', color: P.dim } }));
  }
  lineOn() { const s = this.state; return ['listen', 'think', 'speak'].includes(s.ph) || (s.ph === 'idle' && (!!s.rph || Date.now() < (s.rUntil || 0)) && !!s.rtext) || s.now < s.lineUntil || Date.now() < s.lineUntil; }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

ReactDOM.createRoot(document.getElementById('root')).render(h(App));
window.__vegaStarted = true;
})();
