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
/* Everyday type: labels written in CAPITALS are shown in sentence case, without the wide letter spacing. */
const KEEP_UP = /^(VEGA|Q[1-4]|AI|IA|PC|OS|KB|OK)$/;
const softCache = new Map();
const soft = x => {
  if (typeof x !== 'string' || x.length < 3 || /[a-zà-ÿ]/.test(x) || !/[A-ZÀ-Þ][A-ZÀ-Þ]/.test(x) || x === 'VEGA') return x;
  let v = softCache.get(x); if (v) return v;
  v = x.toLowerCase().replace(/[a-zà-ÿ0-9]+/g, w => KEEP_UP.test(w.toUpperCase()) ? w.toUpperCase() : w).replace(/[a-zà-ÿ]/, m => m.toUpperCase());
  softCache.set(x, v); return v;
};
const softStyles = new WeakMap();
const softStyle = o => {
  let v = softStyles.get(o); if (v) return v;
  const ls = o.letterSpacing, wide = typeof ls === 'string' && /em$/.test(ls) && parseFloat(ls) > .05, up = o.textTransform === 'uppercase';
  v = wide || up ? Object.assign({}, o, wide ? { letterSpacing: '.01em' } : null, up ? { textTransform: 'none' } : null) : o;
  softStyles.set(o, v); return v;
};
const h = (t, p, ...c) => {
  const up0 = p && p.style && p.style.textTransform === 'uppercase';
  if (typeof t === 'string' && p && p.style && !p['data-raw']) { const brand = c.length === 1 && c[0] === 'VEGA'; p = Object.assign({}, p, { style: SHIFT ? recolorStyle(brand ? p.style : softStyle(p.style)) : brand ? p.style : softStyle(p.style) }); }
  const wasUp = up0;
  if (typeof t === 'string') for (let i = 0; i < c.length; i++) if (typeof c[i] === 'string') { let x = soft(c[i]); if (/^\d+([.,]\d+)?H$/.test(x)) x = x.slice(0, -1) + 'h'; else if (wasUp && i === 0) x = x.replace(/^[a-zà-ÿ]/, m => m.toUpperCase()); c[i] = x; }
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
const SAVE_KEY = 'vega-v3';
const AI_MODEL = 'claude-opus-5-6'; /* Claude via your own Anthropic API key (Settings → Intelligenza artificiale) */
const AK_KEY = 'vega-ak', GK_KEY = 'vega-gk', GH_KEY = 'vega-gh';
const GH_REPO = 'corvascemattia/Vega', GH_BRANCH = 'main'; /* where VEGA reads and publishes its own code (auto-detected on github.io) */
const GEM_API = 'https://generativelanguage.googleapis.com/v1beta/';
/* Reads the "reply" text out of a JSON answer that is still arriving, so it can be shown while the model writes. */
const partialReply = raw => {
  const m = /"reply"\s*:\s*"/.exec(raw || ''); if (!m) return '';
  let out = '', i = m.index + m[0].length;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"') break;
    if (ch === '\\') { const n = raw[i + 1]; if (n === undefined) break; if (n === 'u') { if (i + 5 >= raw.length) break; out += String.fromCharCode(parseInt(raw.slice(i + 2, i + 6), 16)); i += 6; continue; } out += n === 'n' ? ' ' : n === 't' ? ' ' : n; i += 2; continue; }
    out += ch; i++;
  }
  return out;
};
const GM_KEY = 'vega-gm'; /* cached list of Gemini models + the one that last worked, so the first message skips a round trip */
const GEM_FALLBACK = ['models/gemini-3.5-flash', 'models/gemini-3-flash', 'models/gemini-2.5-flash', 'models/gemini-2.5-flash-lite']; /* Google Gemini with your own free AI Studio key */
const SAVED = ['items', 'habits', 'checks', 'profile', 'memory', 'chat', 'aiProv', 'aiNote', 'aiFast', 'codeLog', 'quarters', 'voiceG', 'persona', 'voice', 'calm', 'briefing', 'view', 'hue', 'cycle', 'theme', 'sound', 'mirror'];
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } };

/* Palette (the original VEGA colours). */
const P = { bg: '#0c0d07', deep: '#070705', ink: '#e9ecd2', hi: '#f3f5e2', acc: '#cfe06a', dim: '#9da082', mute: '#6a6d55', faint: '#5a5d48', line: '#26281c', line2: '#2c2e1f', row: '#1c1e14', warn: '#ff8a66', rgb: '207,224,106' };
const FIELD_THEME = { acc: P.acc, rgb: P.rgb, mute: P.mute };
const BIG_H = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif", BIG_T = "'IBM Plex Mono', monospace";
const SANS = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"; /* the conversation's reading face */
let BIG = BIG_H, THEME = 'holo';
const pad2 = n => String(n).padStart(2, '0');
const clock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;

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
const SHARED = ['items', 'habits', 'checks', 'profile', 'memory', 'chat', 'aiProv', 'aiNote', 'aiFast', 'codeLog', 'quarters', 'persona', 'voice', 'calm', 'briefing', 'hue', 'cycle', 'theme', 'sound', 'mirror'];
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
    x.font = '9px Inter, system-ui, sans-serif'; x.textAlign = 'right';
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
    x.font = "11px Inter, system-ui, sans-serif"; x.textAlign = 'center';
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
        return h('text', { key: 'l' + i, x, y: y + 3, textAnchor: anchor, style: { fontFamily: "Inter, system-ui, sans-serif", fontSize: 10, fill: P.dim, letterSpacing: '.04em' } }, a[0].toUpperCase() + ' ', h('tspan', { style: { fill: a[2] ? P.warn : P.hi } }, a[1] + '%')); }));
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
const DOW7 = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
const MON = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

/* ───────── Real dates (weeks start on Monday) ───────── */
const dkey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromKey = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const todayKey = () => dkey(new Date());
const weekStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const isoWeek = d => { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), wd = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - wd); const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1)); return Math.ceil(((x - y0) / 864e5 + 1) / 7); };
const shortDay = k => { const d = fromKey(k); return `${DOW[d.getDay()].toLowerCase()} ${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };
const relDay = k => { if (!k) return ''; const t = today0(); if (k === dkey(t)) return 'oggi'; if (k === dkey(addDays(t, 1))) return 'domani'; if (k === dkey(addDays(t, -1))) return 'ieri'; return shortDay(k); };
const longDay = k => { const d = fromKey(k); return `${DOWL[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
const weekLabel = ws => { const we = addDays(ws, 6); return ws.getMonth() === we.getMonth() ? `${ws.getDate()}–${we.getDate()} ${MON[we.getMonth()].slice(0, 3)}` : `${ws.getDate()} ${MON[ws.getMonth()].slice(0, 3)} – ${we.getDate()} ${MON[we.getMonth()].slice(0, 3)}`; };
const fmtN = (v, d = 1) => (Math.round((+v || 0) * Math.pow(10, d)) / Math.pow(10, d)).toString().replace('.', ',');
const euro = v => '€' + fmtN(v, 2).replace(/,(\d)$/, ',$10');
const hrs = v => fmtN(v) + 'h';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const normStr = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const cap1 = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const quarterOf = d => { const y = d.getFullYear(), q = Math.floor(d.getMonth() / 3); return { y, q: q + 1, key: y + '-Q' + (q + 1), label: 'Q' + (q + 1) + ' ' + y, start: new Date(y, q * 3, 1), end: new Date(y, q * 3 + 3, 0) }; };
const timeMin = t => { const m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };

const DEST = { Evento: 'aggiunto all’agenda', Attività: 'aggiunto alle attività', Spesa: 'registrato nelle spese', Nota: 'salvato nelle note', Abitudine: 'aggiunto alle abitudini', Misura: 'registrato' };
const PERSONA = {
  analyst: { label: 'Analista', hint: 'Prima i dati. Niente drammi, niente applausi.', wrap: t => t },
  coach: { label: 'Coach', hint: 'Diretto. Spinge quando cali.', wrap: t => t + ' Avanti così.' },
  butler: { label: 'Maggiordomo', hint: 'Cortese, asciutto, un filo ironico.', wrap: t => 'Se posso permettermi: ' + t.charAt(0).toLowerCase() + t.slice(1) },
};
const METRIC = {
  deep: { label: 'Lavoro concentrato', short: 'DEEP WORK', unit: 'ore', fmt: hrs, ph: 'ore, es. 2,5' },
  sleep: { label: 'Sonno', short: 'SONNO', unit: 'ore a notte', fmt: hrs, ph: 'ore, es. 7,5' },
  workout: { label: 'Allenamenti', short: 'ALLENAMENTI', unit: 'sessioni', fmt: v => String(Math.round(v)), ph: 'minuti, es. 45' },
  spend: { label: 'Spese', short: 'SPESE', unit: '€', fmt: euro, ph: '€' },
};
const CATS = ['Cibo', 'Trasporti', 'Casa', 'Svago', 'Salute', 'Shopping', 'Altro'];
const catOf = l => /pranz|cena|colazion|ristor|bar\b|caff|pizz|aperitiv|supermerc|spesa|sushi|panin|gelat|cibo/.test(l) ? 'Cibo'
  : /benzin|carburant|treno|taxi|uber|metro|bus|autobus|parchegg|biglietto|volo|aereo|autostrad/.test(l) ? 'Trasporti'
  : /bollett|affitto|luce|gas\b|internet|condomin|casa/.test(l) ? 'Casa'
  : /cinema|concert|netflix|spotify|abbonament|gioc|libr|teatro|serata|discotec/.test(l) ? 'Svago'
  : /farmac|medic|dentist|visita|palestra|sport/.test(l) ? 'Salute'
  : /vestit|scarp|amazon|regal|negozio|shopping|maglia|giacca/.test(l) ? 'Shopping' : 'Altro';
const areaOf = l => /legger|medit|studi|corso|impar|libro/.test(l) ? 'Crescita'
  : /palestra|corsa|dentista|medico|yoga|dormi|visita|allenament|nuoto|farmac/.test(l) ? 'Salute'
  : /riunion|call|client|deck|lavoro|report|commercialist|ufficio|progett|email|mail|presentazion|meeting/.test(l) ? 'Lavoro'
  : /casa|bolletta|affitto|pulizi|lavatrice|spesa/.test(l) ? 'Casa' : 'Personale';
const HABIT_SUGGEST = ['Leggere 20 minuti', 'Meditare', 'Bere 2 litri d’acqua', 'Camminare 30 minuti', 'Niente social la sera', 'Scrivere il diario', 'Stretching'];

/* ───────── Reading what you say or type ───────── */
function parseDate(l) {
  const now = today0();
  const rel = [[/\bdopodomani\b/, 2], [/\bdomani\b/, 1], [/\bieri\b/, -1], [/\b(oggi|stasera|stamattina|stanotte|questa sera|questa mattina|stamani)\b/, 0]];
  for (const [re, n] of rel) { const m = l.match(re); if (m) return { k: dkey(addDays(now, n)), m: m[0] }; }
  let m = l.match(/\b(\d{1,2})\s*[\/-]\s*(\d{1,2})(?:\s*[\/-]\s*(\d{2,4}))?\b/);
  if (m && +m[2] >= 1 && +m[2] <= 12) { let y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000; const d = new Date(y, +m[2] - 1, +m[1]); if (!m[3] && d < now) d.setFullYear(y + 1); return { k: dkey(d), m: m[0] }; }
  m = l.match(new RegExp('\\b(\\d{1,2})\\s+(' + MON.join('|') + ')\\b'));
  if (m) { const d = new Date(now.getFullYear(), MON.indexOf(m[2]), +m[1]); if (d < now) d.setFullYear(d.getFullYear() + 1); return { k: dkey(d), m: m[0] }; }
  m = l.match(/\b(?:il|per il|entro il)\s+(\d{1,2})(?![\d:.,]|\s*(?:€|euro|ore|h\b|min|minuti))/);
  if (m) { const d = new Date(now.getFullYear(), now.getMonth(), +m[1]); if (d < now) d.setMonth(d.getMonth() + 1); return { k: dkey(d), m: m[0] }; }
  const names = [['domenica', 0], ['luned[iì]', 1], ['marted[iì]', 2], ['mercoled[iì]', 3], ['gioved[iì]', 4], ['venerd[iì]', 5], ['sabato', 6]];
  for (const [n, i] of names) { m = l.match(new RegExp('(?:^|\\s)((?:questo |questa |prossimo |prossima )?' + n + '(?:\\s+prossim[oa])?)(?=\\s|$|[,.;!?])')); if (m) return { k: dkey(addDays(now, ((i - now.getDay() + 7) % 7) || 7)), m: m[1] }; }
  return null;
}
function parseTime(l) {
  let m = l.match(/\b(?:alle|ore|per le|dalle|verso le)\s+(\d{1,2})(?:[:.](\d{2}))?(\s+e\s+mezza|\s+e\s+un quarto)?\b/);
  if (m && +m[1] < 24) return { t: `${pad2(+m[1])}:${m[2] || (m[3] ? (/mezza/.test(m[3]) ? '30' : '15') : '00')}`, m: m[0] };
  m = l.match(/\b(\d{1,2})[:.](\d{2})\b/);
  if (m && +m[1] < 24 && +m[2] < 60) return { t: `${pad2(+m[1])}:${m[2]}`, m: m[0] };
  return null;
}
function parse(t, baseKey) {
  const raw = t.trim(), l = raw.toLowerCase();
  const date = parseDate(l), time = parseTime(l);
  const money = l.match(/€\s?(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(?:€|euro|eur)\b/);
  const hm = l.match(/(\d+(?:[.,]\d+)?)\s*(?:ore|ora|h)\b/), mm = l.match(/(\d+)\s*(?:minuti|min)\b/);
  const dur = hm ? num(hm[1]) : mm ? +mm[1] / 60 : null;
  const habit = l.match(/\b(ogni (?:giorno|sera|mattina|notte|dì)|tutti i giorni|tutte le (?:sere|mattine))\b/);
  let tipo = 'Attività', metric = null, value = null;
  const past = /\b(fatt[oa]|ho |mi sono|completat[oa]|finit[oa]|sono andat[oa])/.test(l);
  if (habit) tipo = 'Abitudine';
  else if (money) tipo = 'Spesa';
  else if (/\b(dormit[oa]|sonno|dormire)\b/.test(l) && dur) { tipo = 'Misura'; metric = 'sleep'; value = dur; }
  else if (/(deep work|lavoro concentrat|concentrat|studiat|studio\b|lavorat|focus)/.test(l) && dur && !time) { tipo = 'Misura'; metric = 'deep'; value = dur; }
  else if (/(allenament|allenat|palestra|corsa|corso|corr|yoga|nuot|workout|sport|camminat|bici|pesi)/.test(l) && (past || (dur && !time)) && !(date && date.k > todayKey())) { tipo = 'Misura'; metric = 'workout'; value = Math.round((dur || .75) * 60); }
  else if (/^(idea|nota|appunto|ricorda(?:mi)? che|pensiero)\b/.test(l)) tipo = 'Nota';
  else if (time) tipo = 'Evento';
  let title = raw;
  const strip = s => { if (s) title = title.replace(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' '); };
  if (date) strip(date.m); if (time) strip(time.m); if (habit) strip(habit[0]);
  if (money) strip(money[0]);
  if (tipo === 'Nota') title = title.replace(/^(idea|nota|appunto|ricorda(?:mi)? che|pensiero)\s*[:,-]?\s*/i, '');
  title = title.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(/\s+(il|per|di|a|e)$/i, '');
  title = cap1(title) || (tipo === 'Spesa' ? 'Spesa' : 'Senza titolo');
  const dk = date ? date.k : (baseKey || todayKey());
  const it = { tipo, title, date: tipo === 'Abitudine' || tipo === 'Nota' ? (tipo === 'Nota' ? todayKey() : null) : dk, time: time && tipo === 'Evento' ? time.t : '', area: areaOf(l) };
  if (tipo === 'Spesa') { it.amount = num(money[1] || money[2]); it.cat = catOf(l); it.area = 'Finanze'; }
  if (tipo === 'Misura') { it.metric = metric; it.value = value; it.title = METRIC[metric].label; }
  if (tipo === 'Attività') it.done = false;
  it.fields = fieldsOf(it);
  return it;
}
const num = s => parseFloat(String(s).replace(',', '.')) || 0;
function fieldsOf(it) {
  const q = [relDay(it.date), it.time].filter(Boolean).join(' · ');
  if (it.tipo === 'Spesa') return [['TIPO', 'SPESA'], ['IMPORTO', euro(it.amount)], ['CATEGORIA', it.cat], ['QUANDO', q]];
  if (it.tipo === 'Misura') return [['TIPO', METRIC[it.metric].short], ['VALORE', it.metric === 'workout' ? it.value + ' min' : hrs(it.value)], ['QUANDO', q]];
  if (it.tipo === 'Abitudine') return [['TIPO', 'ABITUDINE'], ['QUANDO', 'ogni giorno']];
  if (it.tipo === 'Nota') return [['TIPO', 'NOTA']];
  return [['TIPO', it.tipo.toUpperCase()], ['QUANDO', q], ['AREA', it.area]];
}
const isQuestion = t => /\?\s*$/.test(t) || /^(come|com’|com'|cosa|quanto|quanti|quante|qual|quando|perché|dimmi|mostra|ho\s+(speso|dormito)\s+quanto)/i.test(t.trim());

/* ───────── Statistics, computed from what you record ───────── */
function weekStats(st, ws) {
  const prof = st.profile || {}, items = arr(st.items), habits = arr(st.habits), checks = st.checks || {};
  const days = Array.from({ length: 7 }, (_, i) => dkey(addDays(ws, i))), tk = todayKey(), since = prof.since || '0000';
  const live = days.map(k => k <= tk && k >= since), elapsed = live.filter(Boolean).length, before = days[6] < since;
  const on = (k, f) => items.filter(it => it.date === k && f(it));
  const tot = a => a.reduce((x, y) => x + (y || 0), 0);
  const deep = days.map(k => tot(on(k, it => it.tipo === 'Misura' && it.metric === 'deep').map(it => +it.value)));
  const sleepD = days.map(k => { const l = on(k, it => it.tipo === 'Misura' && it.metric === 'sleep'); return l.length ? tot(l.map(it => +it.value)) / l.length : null; });
  const work = days.map(k => on(k, it => it.tipo === 'Misura' && it.metric === 'workout').length);
  const workMin = days.map(k => tot(on(k, it => it.tipo === 'Misura' && it.metric === 'workout').map(it => +it.value)));
  const spend = days.map(k => tot(on(k, it => it.tipo === 'Spesa').map(it => +it.amount)));
  const hab = days.map(k => habits.filter(hb => checks[k] && checks[k][hb.id]).length);
  const tasks = items.filter(it => it.tipo === 'Attività' && days.includes(it.date));
  const sl = sleepD.filter(v => v != null), sleepAvg = sl.length ? tot(sl) / sl.length : null;
  const pr = elapsed / 7, T = { deep: +prof.deep || 0, sleep: +prof.sleep || 0, workout: +prof.workouts || 0, spend: +prof.budget || 0 };
  const cl = v => Math.max(0, Math.min(100, Math.round(v)));
  const S = { deep: tot(deep), work: tot(work), spend: tot(spend) };
  const sc = {
    deep: T.deep && elapsed ? cl(S.deep / (T.deep * pr) * 100) : null,
    sleep: sleepAvg != null && T.sleep ? cl(sleepAvg / T.sleep * 100) : null,
    workout: T.workout && elapsed ? cl(S.work / (T.workout * pr) * 100) : null,
    spend: S.spend && T.spend ? cl(S.spend <= T.spend * pr ? 100 : 100 - (S.spend - T.spend * pr) / (T.spend * pr) * 100) : null,
    habits: habits.length && elapsed ? cl(tot(hab.filter((_, i) => live[i])) / (habits.length * elapsed) * 100) : null,
  };
  if (before && !items.some(it => days.includes(it.date))) Object.keys(sc).forEach(k => { sc[k] = null; });
  const vals = Object.values(sc).filter(v => v != null);
  return { ws, days, elapsed, before, live, deep, sleepD, sleepAvg, work, workMin, spend, hab, tasks, T, sc, S, index: vals.length ? Math.round(tot(vals) / vals.length) : null };
}
const AREA_KEYS = [['deep', 'Lavoro'], ['sleep', 'Sonno'], ['workout', 'Allenamento'], ['spend', 'Spese'], ['habits', 'Abitudini']];
const streakOf = (st, hid) => { const c = st.checks || {}; let d = today0(), n = 0; if (!(c[dkey(d)] && c[dkey(d)][hid])) d = addDays(d, -1); while (c[dkey(d)] && c[dkey(d)][hid]) { n++; d = addDays(d, -1); } return n; };
const STAT_PH = { input: 'IN ATTESA', listen: 'TI ASCOLTO', think: 'ELABORO', confirm: 'CONFERMA', speak: 'VEGA PARLA' };
const statLabel = ph => STAT_PH[ph] || (() => { const d = new Date(); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()].slice(0, 3).toUpperCase()} · IN ASCOLTO`; })();
const CORE_ST = { idle: 'idle', input: 'listening', listen: 'voice', think: 'working', confirm: 'speaking', speak: 'speaking' };
const TGT = [['deep', 'Lavoro concentrato', 'ore a settimana', 1, 0, 80, v => fmtN(v) + 'h'], ['sleep', 'Sonno', 'ore a notte', .5, 4, 11, v => fmtN(v) + 'h'], ['workouts', 'Allenamenti', 'sessioni a settimana', 1, 0, 14, v => String(v)], ['budget', 'Budget spese', 'euro a settimana', 10, 0, 5000, v => '€' + v]];
const SU0 = () => ({ name: '', deep: 15, sleep: 7.5, workouts: 3, budget: 200, habits: [], custom: '' });
const AREA_OPEN = (k, w, back) => k === 'habits' ? { t: 'habits', w, back } : { t: 'metric', k: k === 'workouts' ? 'workout' : k, w, back };

/* ───────────────────────── App ───────────────────────── */
const LBL = 'font-size:11.5px;font-weight:500;letter-spacing:.01em;color:' + P.mute;
const rise = i => ({ animation: `rise .5s ${i * .06}s both` });

class App extends React.Component {
  constructor(p) {
    super(p);
    this.state = {
      screen: 'onb', step: 0, ph: 'idle', text: '', parsed: null, n: 0, log: [], typing: false,
      items: [], habits: [], checks: {}, profile: null, memory: [], chat: [], ak: '', gk: '', aiProv: 'gemini', aiNote: null, aiErr: '', aiTest: '', aiFast: true, aiMs: 0, gh: '', ghIn: '', code: null, codeLog: [], chatOpen: false, chatQ: '', codeFail: null, quarters: {}, qIn: '', voiceG: null, memOpen: false, memIn: '', micLog: [], micRun: false, akIn: '', sel: todayKey(), su: SU0(), detail: null, draft: null, qa: { v: '', t: '', c: 'Cibo' }, find: '', qadd: '', arm: null,
      persona: 'analyst', voice: true, calm: false, briefing: true, toast: '', toastOn: false,
      now: Date.now(), wipeArm: false, pulse: 0, absorb: null, flash: null, view: 'auto', desk: false, hue: BASE_HUE, cycle: false, cyc: 0, lineUntil: 0, introOn: false, beat: null, beatOn: false, theme: 'holo', sound: true, mirror: true, rph: null, rtext: '', user: null, authReady: !FB, synced: !FB, offline: false, others: [], sendN: 0, remoteOpen: false, lgEmail: '', lgPass: '', lgErr: '', lgBusy: false, cloudOk: false, vw: window.innerWidth, vh: window.innerHeight,
    };
    try { localStorage.removeItem('vega-v2'); } catch (e) {}
    const saved = load();
    SAVED.forEach(k => { if (saved[k] !== undefined && saved[k] !== null) this.state[k] = saved[k]; });
    try { this.state.ak = localStorage.getItem(AK_KEY) || ''; this.state.gk = localStorage.getItem(GK_KEY) || ''; this.state.gh = localStorage.getItem(GH_KEY) || ''; } catch (e) {}
    this.state.codeLog = arr(this.state.codeLog); this.state.quarters = this.state.quarters || {};
    this.state.memory = arr(this.state.memory); this.state.chat = arr(this.state.chat);
    this.state.items = arr(this.state.items); this.state.habits = arr(this.state.habits).filter((x, i, a) => x && x.name && a.findIndex(y => y && y.name && normStr(y.name) === normStr(x.name)) === i); this.state.checks = this.state.checks || {};
    this.timers = []; this.inputRef = React.createRef();
  }
  componentDidMount() {
    window.__vegaOK = true; /* the page's safe-mode loader checks this: keep it */
    this.setState({ desk: isDesk(this.state.view) });
    this.tick = setInterval(() => { this.setState({ now: Date.now() }); this.checkBeat(); }, 1000);
    this.refl = setInterval(() => this.reflect(), 30000); this.later(() => this.reflect(), 6000);
    if (this.state.profile && !RM) { this.setState({ introOn: true }); this.later(() => this.setState({ introOn: false }), 2600); }
    if (!(window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function')) startTilt();
    this.beatDone = {};
    this.cloudBoot();
    this.onResize = () => { clearTimeout(this.rt); this.rt = setTimeout(() => this.setState({ desk: isDesk(this.state.view), vw: window.innerWidth, vh: window.innerHeight }), 150); };
    window.addEventListener('resize', this.onResize); window.addEventListener('orientationchange', this.onResize); window.addEventListener('pageshow', this.onResize);
    this.onKey = e => { if (e.key === 'Escape' && this.state.detail && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) this.openDetail(null); };
    window.addEventListener('keydown', this.onKey);
    this.later(this.onResize, 300); this.later(this.onResize, 1200);
    this.syncCycle();
  }
  /* true once we know whether a profile exists (after the first cloud read, or straight away offline) */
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
    this.setState({ synced: false }); clearTimeout(this.syncT); this.syncT = setTimeout(() => this.setState({ synced: true }), 6000);
    root.child('state').remove().catch(() => {}); /* old demo data (v12 and before) */
    const secRef = root.child('secret');
    secRef.on('value', snap => {
      const v = snap.val();
      if (!v) { if (this.state.ak || this.state.gk || this.state.gh) secRef.set({ ak: this.state.ak || '', gk: this.state.gk || '', gh: this.state.gh || '' }).catch(() => {}); return; }
      const ak = typeof v.ak === 'string' ? v.ak : '', gk = typeof v.gk === 'string' ? v.gk : '', gh = typeof v.gh === 'string' ? v.gh : this.state.gh;
      if (gh !== this.state.gh) { this.setState({ gh }); try { localStorage.setItem(GH_KEY, gh); } catch (e) {} }
      if (typeof v.gh !== 'string' && this.state.gh) secRef.child('gh').set(this.state.gh).catch(() => {});
      if (ak !== this.state.ak) this.aiClient = null;
      if (gk !== this.state.gk) this.gModels = null;
      if (ak !== this.state.ak || gk !== this.state.gk) this.setState({ ak, gk });
      try { localStorage.setItem(AK_KEY, ak); localStorage.setItem(GK_KEY, gk); } catch (e) {}
    });
    const stRef = root.child('v3'), liveRef = root.child('live'), presRef = root.child('presence'), me = presRef.child(DEV), con = FB.db.ref('.info/connected');
    stRef.on('value', snap => this.onRemoteState(snap.val()));
    liveRef.on('value', snap => this.onLive(snap.val() || {}));
    presRef.on('value', snap => { const v = snap.val() || {}, now = Date.now(); this.setState({ others: Object.keys(v).filter(k => k !== DEV && v[k] && (!v[k].t || now - v[k].t < 180000)).map(k => Object.assign({ id: k }, v[k])) }); });
    con.on('value', snap => { const ok = !!snap.val(); this.setState({ cloudOk: ok }); if (ok) { me.onDisconnect().remove(); this.lastPres = null; this.presence(true); } });
    this.hb = setInterval(() => this.presence(true), 60000);
    this.cloudOff = () => { secRef.off(); stRef.off(); liveRef.off(); presRef.off(); con.off(); clearInterval(this.hb); try { me.remove(); } catch (e) {} };
  }
  cloudStop() { if (this.cloudOff) this.cloudOff(); this.cloudOff = null; this.root = null; clearTimeout(this.pushT); }
  sharedOf(st) { const o = {}; SHARED.forEach(k => { o[k] = st[k]; }); return o; }
  onRemoteState(v) {
    const loc = this.sharedOf(this.state);
    if (this.firstSnap) {
      this.firstSnap = false; clearTimeout(this.syncT);
      if (!v) { this.lastSync = null; this.setState({ synced: true }, () => this.cloudPush(true)); return; }
      const next = this.fromRemote(v), seen = new Set(next.items.map(itemKey)), extra = arr(loc.items).filter(it => !seen.has(itemKey(it)));
      next.items = [...extra, ...next.items]; let dirty = extra.length > 0;
      if (!next.profile && loc.profile) { next.profile = loc.profile; next.habits = arr(loc.habits); next.checks = loc.checks || {}; dirty = true; }
      this.lastSync = dirty ? null : JSON.stringify(next);
      this.setState(Object.assign(next, { synced: true }), () => { if (dirty) this.cloudPush(true); });
      return;
    }
    if (!v || v._by === DEV) return;
    const next = this.fromRemote(v);
    this.lastSync = JSON.stringify(next); this.setState(next);
  }
  cloudPush(now) {
    if (!this.root || this.firstSnap) return;
    const cur = this.sharedOf(this.state), js = JSON.stringify(cur);
    if (js === this.lastSync) return;
    clearTimeout(this.pushT);
    this.pushT = setTimeout(() => {
      if (!this.root) return; const c = this.sharedOf(this.state), j = JSON.stringify(c); this.lastSync = j;
      this.root.child('v3').set(Object.assign(JSON.parse(j), { _by: DEV, _t: FB.TS })).catch(e => console.warn('sync', e));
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
      const who = e.kind === 'desk' ? 'Dal PC' : 'Dal telefono', d = e.d || {}, ok = this.state.screen !== 'onb' && !!this.state.profile;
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
      } else if (k === 'go' && d.screen && this.state.mirror && ok) { this.go(d.screen, true); this.setState({ linkFx: Date.now() }); }
      else if (k === 'day' && this.state.mirror && ok && d.k) { this.pickDay(d.k, true); if (this.state.screen !== 'cal') this.go('cal', true); }
      else if (k === 'detail' && ok && (d.to ? d.to === DEV : this.state.mirror)) { this.onDetailLive(d.d || null); if (d.to) this.flashToast(who + ' · ' + (d.d ? 'pannello aperto' : 'pannello chiuso')); }
      else if (k === 'ph') { clearTimeout(this.rphT); this.setState({ rph: d.ph && d.ph !== 'idle' ? d.ph : null, rtext: d.text || '' }); if (d.ph && d.ph !== 'idle') this.rphT = setTimeout(() => this.setState({ rph: null }), 15000); else this.setState({ rUntil: Date.now() + 6000 }); }
      else if (k === 'nav' && d.to === DEV && d.screen && ok) { this.go(d.screen); this.flashToast(who + ' · ' + ({ home: 'Nucleo', cal: 'Agenda', review: 'Review', set: 'Impostazioni' })[d.screen]); }
      else if (k === 'ping' && d.to === DEV) { sfx('beat'); try { navigator.vibrate && navigator.vibrate([30, 80, 30]); } catch (x) {} this.flashToast(who + ' · ciao'); this.setState(x => ({ pulse: (x.pulse || 0) + 1 })); }
    });
  }
  /* Next appointment today: a beat leaves the core with a heads-up (once soon after opening, and 15 min before each one). */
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
    const s = this.state; if (!this.beatDone || s.screen !== 'home' || s.ph !== 'idle' || !s.profile || s.absorb || s.detail) return;
    const d = new Date(), mins = d.getHours() * 60 + d.getMinutes();
    const nx = this.eventsOn(todayKey()).map(e => ({ m: timeMin(e.time), e })).filter(v => v.m != null && v.m > mins).sort((a, b) => a.m - b.m)[0];
    if (!nx) return;
    const left = nx.m - mins, first = !this.beatIntro && this.homeAt && Date.now() - this.homeAt > 7000, soon = left <= 15 && !this.beatDone[nx.e.id];
    if (!first && !soon) return;
    this.beatIntro = true; sfx('beat'); if (soon) { this.beatDone[nx.e.id] = true; navigator.vibrate && navigator.vibrate([20, 60, 20]); }
    this.setState(x => ({ beat: { n: (x.beat ? x.beat.n : 0) + 1, title: nx.e.title, at: nx.e.time, left }, beatOn: true }));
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
    const s = this.state;
    if (this.ready()) {
      if (s.profile && s.screen === 'onb') this.enterHome();
      else if (!s.profile && s.screen !== 'onb') this.setState({ screen: 'onb', step: 0, detail: null, remoteOpen: false });
    }
    if (s.ph !== 'listen' && this.mic) this.stopMic();
    this.cloudPush();
    this.presence();
    this.phLink();
    const o = {}; SAVED.forEach(k => { o[k] = s[k]; });
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) {}
  }
  componentWillUnmount() { this.cloudStop(); clearInterval(this.tick); clearInterval(this.refl); clearInterval(this.cyc); this.stopMic(); window.removeEventListener('resize', this.onResize); window.removeEventListener('keydown', this.onKey); this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  flashToast(t) { this.setState({ toast: t, toastOn: true }); clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toastOn: false }), Math.max(1900, String(t).length * 65)); }
  push(lines) { const ts = clock(new Date()); this.setState(s => ({ log: [...s.log, ...lines.map(l => ({ ts, ...l }))].slice(-14) })); }
  enterHome() {
    this.homeAt = Date.now();
    const s = this.state, hr = new Date().getHours(), name = s.profile && s.profile.name ? ', ' + s.profile.name : '';
    const hi = (hr < 13 ? 'Buongiorno' : hr < 18 ? 'Buon pomeriggio' : 'Buonasera') + name + '.';
    const ev = this.eventsOn(todayKey()), nowM = hr * 60 + new Date().getMinutes(), next = ev.find(e => timeMin(e.time) > nowM);
    const open = arr(s.items).filter(it => it.tipo === 'Attività' && !it.done && it.date && it.date <= todayKey()).length;
    const brief = !s.briefing ? 'Tocca il nucleo per parlare.' : (next ? `Prossimo: ${next.title.toLowerCase()} alle ${next.time}.` : ev.length ? 'Impegni di oggi finiti.' : 'Nessun impegno oggi.') + (open ? ` ${open} ${open === 1 ? 'attività aperta' : 'attività aperte'}.` : '');
    const an = s.aiNote, ab = s.briefing && an && an.day === todayKey() && an.brief ? an.brief : '';
    this.setState({ screen: 'home', log: [{ ts: clock(new Date()), t: hi + ' ' + brief }, ...(ab ? [{ ts: clock(new Date()), t: ab, ink: '#cfe06a' }] : [])], lineUntil: s.briefing ? Date.now() + 11000 : 0 });
  }
  /* ───── data helpers ───── */
  go(k, remote) {
    if (k === this.state.screen) return; sfx('nav'); this.navN = (this.navN || 0) + 1; this.setState({ screen: k, wipeArm: false, remoteOpen: false, detail: null });
    if (!remote && this.state.mirror && this.state.screen !== 'onb') this.sendLive('go', { screen: k });
  }
  pickDay(k, remote) { if (!k || k === this.state.sel) return; sfx('click'); this.setState({ sel: k }); if (!remote && this.state.mirror) this.sendLive('day', { k }); }
  openType() { if (['think', 'speak', 'listen'].includes(this.state.ph)) return; this.setState({ typing: true, ph: this.state.ph === 'confirm' ? 'confirm' : 'input' }); this.later(() => this.inputRef.current && this.inputRef.current.focus(), 30); }
  wipe() {
    this.setState({ items: [], habits: [], checks: {}, profile: null, memory: [], chat: [], aiNote: null, quarters: {}, screen: 'onb', step: 0, su: SU0(), wipeArm: false, log: [], detail: null, sel: todayKey() });
    this.flashToast('Tutti i dati cancellati');
  }
  /* ───── Voice through Gemini: record, convert to 16 kHz WAV, transcribe. Phones' own recognizers often hear nothing inside an installed app. ───── */
  voiceViaGemini() {
    const s = this.state, mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const can = !!s.gk && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && !!window.MediaRecorder;
    if (!can) return false;
    if (s.voiceG === true) return true; if (s.voiceG === false) return !(window.SpeechRecognition || window.webkitSpeechRecognition);
    return mobile || !(window.SpeechRecognition || window.webkitSpeechRecognition);
  }
  async startRecord() {
    if (this.recr) { if (this.recr.state === 'recording') this.recr.stop(); return; }
    let st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { this.setState({ ph: 'idle' }); return this.flashToast(e && e.name === 'NotAllowedError' ? 'Microfono bloccato: consentilo per questo sito nelle impostazioni del telefono' : 'Non trovo il microfono: forse lo sta usando un’altra app'); }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    let mr; try { mr = new MediaRecorder(st, mime ? { mimeType: mime } : undefined); } catch (e) { st.getTracks().forEach(t => t.stop()); return this.flashToast('Il telefono non permette di registrare: usa il microfono della tastiera'); }
    const chunks = [], AC = window.AudioContext || window.webkitAudioContext, t0 = Date.now();
    let ac = null, voiced = 0, quietSince = 0;
    const end = () => { cancelAnimationFrame(this.recRaf); clearTimeout(this.recMax); clearInterval(this.recLive); VOX.real = false; VOX.lvl = 0; try { ac && ac.close(); } catch (e) {} st.getTracks().forEach(t => t.stop()); };
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      end(); this.recr = null;
      const blob = new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' });
      if (!voiced && Date.now() - t0 < 1500 || blob.size < 1500) { this.setState({ ph: 'idle', text: '' }); return this.flashToast('Non ho sentito niente: tocca e parla'); }
      this.setState({ ph: 'think' });
      try {
        const text = await this.transcribe(blob);
        if (!text) { this.setState({ ph: 'idle', text: '' }); return this.flashToast('Non ho capito le parole: riprova un po’ più vicino al telefono'); }
        this.setState({ text, ph: 'input' }, () => this.submit());
      } catch (e) { this.setState({ ph: 'idle', text: '' }); this.flashToast(e && e.gem === 429 ? 'Gemini ha raggiunto il limite per ora: riprova tra poco' : 'Non sono riuscita a trascrivere la voce: riprova'); }
    };
    this.recr = mr; mr.start(250);
    /* live text while speaking: the audio so far is transcribed every 1.6 s with the fastest model */
    let busyP = false, nP = 0;
    this.recLive = setInterval(async () => {
      if (mr.state !== 'recording' || busyP || !voiced || nP >= 12 || Date.now() < (this.partialOff || 0)) return;
      busyP = true; nP++;
      try { const t = await this.transcribe(new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' }), true); if (t && this.recr === mr && mr.state === 'recording') this.setState({ text: t }); }
      catch (e) { if (e && e.gem === 429) this.partialOff = Date.now() + 60000; }
      busyP = false;
    }, 1600);
    this.setState({ screen: 'home', ph: 'listen', text: '', parsed: null });
    /* level for the core + automatic stop after a pause */
    if (AC) {
      try {
        ac = new AC(); const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(st).connect(an);
        const buf = new Uint8Array(an.fftSize); VOX.real = true;
        const loop = () => {
          an.getByteTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) { const d = (buf[i] - 128) / 128; sum += d * d; }
          const lvl = Math.min(1, Math.sqrt(sum / buf.length) * 7); VOX.lvl += (lvl - VOX.lvl) * .35;
          const now = Date.now();
          if (lvl > .12) { voiced = voiced || now; quietSince = 0; } else if (!quietSince) quietSince = now;
          if (mr.state === 'recording' && ((voiced && quietSince && now - quietSince > 1500) || (!voiced && now - t0 > 7000))) { mr.stop(); return; }
          this.recRaf = requestAnimationFrame(loop);
        };
        loop();
      } catch (e) { ac = null; }
    }
    this.recMax = setTimeout(() => { if (mr.state === 'recording') mr.stop(); }, 30000);
  }
  async toWav(blob) {
    const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const raw = await blob.arrayBuffer(), ac = new AC();
    const src = await new Promise((ok, ko) => { const p = ac.decodeAudioData(raw, ok, ko); if (p && p.then) p.then(ok, ko); });
    try { ac.close(); } catch (e) {}
    const rate = 16000, len = Math.max(1, Math.ceil(src.duration * rate)), off = new OAC(1, len, rate), node = off.createBufferSource();
    node.buffer = src; node.connect(off.destination); node.start(0);
    const out = (await off.startRendering()).getChannelData(0), n = out.length, view = new DataView(new ArrayBuffer(44 + n * 2));
    const w = (o, str) => { for (let i = 0; i < str.length; i++) view.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); w(36, 'data'); view.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, out[i])); view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
    return new Blob([view], { type: 'audio/wav' });
  }
  async transcribe(blob, partial) {
    let wav = blob, mt = 'audio/wav';
    try { wav = await this.toWav(blob); } catch (e) { mt = (blob.type || 'audio/webm').split(';')[0]; }
    const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = ko; r.readAsDataURL(wav); });
    const all = await this.gemList(), lite = all.filter(n => /lite/.test(n)), order = [...lite, ...all.filter(n => !/lite/.test(n))].slice(0, partial ? 1 : 3);
    this.gNoThink = this.gNoThink || {}; let last = null;
    for (let qi = 0; qi < order.length; qi++) {
      const name = order[qi], g = { temperature: 0, maxOutputTokens: 600 };
      if (!this.gNoThink[name]) g.thinkingConfig = /gemini-2\./.test(name) ? { thinkingBudget: 0 } : { thinkingLevel: 'low' };
      const body = JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mt, data: b64 } }, { text: 'Trascrivi parola per parola quello che dice questa registrazione, in italiano. Rispondi solo con la trascrizione, senza virgolette né commenti. Se non si sente nessuna parola, rispondi con un trattino: -' }] }], generationConfig: g });
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), partial ? 8000 : 25000); let r;
      try { r = await fetch(GEM_API + name + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.state.gk }, body, signal: ac.signal }); }
      catch (x) { clearTimeout(tm); last = { gem: 0 }; continue; }
      clearTimeout(tm);
      if (!r.ok) { const msg = await r.text().catch(() => ''); if (r.status === 400 && /think/i.test(msg) && !this.gNoThink[name]) { this.gNoThink[name] = true; order.splice(qi + 1, 0, name); continue; } last = { gem: r.status, msg }; if ([429, 404, 500, 503].includes(r.status)) continue; throw last; }
      const j = await r.json(), c = j.candidates && j.candidates[0];
      const t = arr(c && c.content && c.content.parts).filter(x => !x.thought).map(x => x.text || '').join('').trim().replace(/^["«]|["»]$/g, '');
      return t === '-' ? '' : t;
    }
    throw last || { gem: 0 };
  }
  /* Step-by-step microphone check shown in Settings, so a failure on a phone can be read off the screen. */
  async micTest() {
    if (this.state.micRun) return;
    const log = [], add = (t, bad) => { log.push({ t, bad: !!bad }); this.setState({ micLog: log.slice() }); };
    this.setState({ micRun: true, micLog: [] });
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    add('Versione ' + (window.__vegaV || '?') + ' · ' + (window.matchMedia && matchMedia('(display-mode: standalone)').matches ? 'app installata' : 'browser'));
    add('Riconoscimento del telefono: ' + (SR ? 'presente' : 'assente') + ' · voce usata: ' + (this.voiceViaGemini() ? 'Gemini' : 'telefono'));
    if (!this.state.gk) add('Manca la chiave Gemini su questo dispositivo', true);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { add('Il browser non dà accesso al microfono', true); return this.setState({ micRun: false }); }
    let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); add('Microfono: permesso concesso'); }
    catch (e) { add('Microfono: ' + (e && e.name) + ' — ' + (e && e.message), true); return this.setState({ micRun: false }); }
    if (!window.MediaRecorder) { st.getTracks().forEach(t => t.stop()); add('Registrazione non supportata (MediaRecorder assente)', true); return this.setState({ micRun: false }); }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '(predefinito)';
    add('Formato: ' + mime + ' · parla adesso per 4 secondi…');
    const chunks = []; let peak = 0, ac = null, raf = 0;
    try { const AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(st).connect(an); const buf = new Uint8Array(512);
      const loop = () => { an.getByteTimeDomainData(buf); let sum = 0; for (let i = 0; i < 512; i++) { const d = (buf[i] - 128) / 128; sum += d * d; } peak = Math.max(peak, Math.sqrt(sum / 512) * 7); raf = requestAnimationFrame(loop); }; loop(); } catch (e) { add('Livello audio non misurabile: ' + e.message, true); }
    let blob;
    try {
      const mr = new MediaRecorder(st, mime[0] === '(' ? undefined : { mimeType: mime }); mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      await new Promise(ok => { mr.onstop = ok; mr.start(250); setTimeout(() => mr.state === 'recording' && mr.stop(), 4000); });
      blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
    } catch (e) { add('Registrazione fallita: ' + e.message, true); }
    cancelAnimationFrame(raf); try { ac && ac.close(); } catch (e) {} st.getTracks().forEach(t => t.stop());
    add('Volume massimo: ' + Math.round(Math.min(1, peak) * 100) + '%' + (peak < .12 ? ' (molto basso: il microfono non sente)' : ''), peak < .12);
    if (!blob) return this.setState({ micRun: false });
    add('Registrati ' + Math.round(blob.size / 1024) + ' KB', blob.size < 1500);
    try { const w = await this.toWav(blob); add('Conversione audio: ok (' + Math.round(w.size / 1024) + ' KB)'); } catch (e) { add('Conversione audio fallita: ' + (e && (e.message || e.name)) + ' — invio il formato originale', true); }
    if (!this.state.gk) return this.setState({ micRun: false });
    add('Chiedo a Gemini di trascrivere…');
    try { const t = await this.transcribe(blob); add(t ? 'Trascrizione: «' + t + '»' : 'Gemini non ha sentito parole', !t); }
    catch (e) { let m = ''; try { m = (JSON.parse(e.msg).error || {}).message || ''; } catch (x) { m = String((e && e.msg) || '').slice(0, 140); } add('Gemini: errore ' + ((e && e.gem) || 'di rete') + (m ? ' — ' + m : ''), true); }
    this.setState({ micRun: false });
  }
  startVoice() {
    const s = this.state; startTilt();
    if (s.ph === 'listen' && this.recr) { if (this.recr.state === 'recording') this.recr.stop(); return; }
    if (s.ph === 'listen' && this.rec) { this.rec.stop(); return; }
    if (s.ph === 'listen' || s.ph === 'think' || s.ph === 'speak') return;
    sfx('tap');
    window.speechSynthesis && window.speechSynthesis.cancel();
    if (this.voiceViaGemini()) { this.startRecord(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { this.flashToast('Qui la voce non è disponibile: usa il microfono della tastiera'); if (!this.state.chatOpen) this.openType(); return; }
    try {
      const rec = new SR(); this.rec = rec;
      rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      let heard = false, failed = false;
      rec.onresult = e => { heard = true; kick(); this.setState({ text: Array.from(e.results).map(r => r[0].transcript).join('') }); };
      rec.onerror = e => {
        failed = true; const er = e && e.error;
        const why = er === 'not-allowed' || er === 'service-not-allowed' ? 'Microfono bloccato: consentilo per questo sito nelle impostazioni del browser'
          : er === 'no-speech' ? 'Non ho sentito niente: tocca e parla subito dopo il suono'
          : er === 'audio-capture' ? 'Non trovo il microfono: forse lo sta usando un’altra app'
          : er === 'network' ? 'Per la voce serve la connessione a internet'
          : er === 'aborted' ? '' : 'La voce non ha funzionato' + (er ? ' (' + er + ')' : '') + ': riprova';
        if (why) this.flashToast(why);
      };
      rec.onend = () => { this.rec = null; if (heard && this.state.text.trim()) { this.setState({ ph: 'input' }, () => this.submit()); } else if (this.state.ph === 'listen') { if (!failed) this.flashToast('Non ho sentito niente: riprova'); this.setState({ ph: 'idle', text: '' }); } };
      this.setState({ screen: 'home', ph: 'listen', text: '', parsed: null });
      rec.start();
      /* the level meter opens its own microphone stream: phones give the mic to only one listener, so there it would silence the recognition */
      if (!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) this.startMic();
    } catch (e) { this.rec = null; this.setState({ ph: 'idle' }); this.flashToast('La voce non è partita: riprova, oppure usa il microfono della tastiera'); }
  }

  submit() {
    const s = this.state, text = s.text.trim();
    if (!text || s.ph === 'think' || s.ph === 'speak') return;
    if (s.ph === 'confirm') return this.confirm();
    this.setState({ screen: 'home', ph: 'think', text: '', typing: false, detail: null, chatQ: text });
    this.push([{ t: '› ' + text, ink: '#e9ecd2' }, { t: 'VEGA › elaboro…', ink: '#6a6d55' }]);
    let streamed = false;
    const setLast = t => this.setState(x => { const lg = x.log.slice(); lg[lg.length - 1] = Object.assign({}, lg[lg.length - 1], { t, ink: '#f3f5e2' }); return { log: lg, ph: 'speak' }; });
    const onDelta = t => { if (!t) return; if (!streamed) { streamed = true; kick(); } if (t.length > 170) this.openChatAuto(); setLast(t); };
    this.askAI(text, onDelta).then(res => {
      if (res && streamed) { setLast(res.reply || 'Fatto.'); return this.fromAIRes(text, res, true); }
      this.setState(x => ({ log: x.log.slice(0, -1) }));
      if (res) return this.fromAIRes(text, res);
      this.setState({ chatQ: '' });
      if (isQuestion(text)) this.speak(this.answer(text)); else this.toConfirm(parse(text));
    });
  }
  toConfirm(p) { this.setState({ ph: 'confirm', parsed: p }); this.push([{ t: 'ho capito così', ink: '#cfe06a' }]); }
  fromAI(r) {
    const tipo = ['Attività', 'Evento', 'Spesa', 'Nota', 'Abitudine', 'Misura'].includes(r.tipo) ? r.tipo : 'Attività';
    const date = /^\d{4}-\d\d-\d\d$/.test(r.date || '') ? r.date : todayKey();
    const it = { tipo, title: cap1(String(r.title)), date: tipo === 'Abitudine' ? null : tipo === 'Nota' ? todayKey() : date, time: /^\d\d:\d\d$/.test(r.time || '') ? r.time : '', area: r.area || 'Personale' };
    if (tipo === 'Spesa') { it.amount = +r.amount || 0; it.cat = CATS.includes(r.cat) ? r.cat : 'Altro'; it.area = 'Finanze'; it.time = ''; }
    if (tipo === 'Misura') { if (!METRIC[r.metric] || r.metric === 'spend') { it.tipo = 'Attività'; } else { it.metric = r.metric; it.value = r.metric === 'workout' ? Math.round(+r.value || 45) : +r.value || 0; it.title = METRIC[r.metric].label; it.time = ''; } }
    if (it.tipo === 'Evento' && !it.time) it.tipo = 'Attività';
    if (it.tipo === 'Attività') { it.done = false; if (it.time) it.tipo = 'Evento'; }
    if (it.tipo === 'Nota' || it.tipo === 'Abitudine') it.time = '';
    it.fields = fieldsOf(it); return it;
  }
  /* ───── Intelligenza artificiale: Claude with your own Anthropic API key ───── */
  aiOn() { const s = this.state; return s.aiProv === 'claude' ? !!s.ak : !!s.gk; }
  saveKey(k, prov) {
    k = (k || '').trim(); prov = prov || this.state.aiProv;
    const f = prov === 'claude' ? 'ak' : 'gk';
    this.setState({ [f]: k, akIn: '', aiErr: '', aiTest: '' }); this.aiClient = null; this.gModels = null; this.gModel = null; this.gNoThink = {}; try { localStorage.removeItem(GM_KEY); } catch (e) {}
    try { k ? localStorage.setItem(f === 'ak' ? AK_KEY : GK_KEY, k) : localStorage.removeItem(f === 'ak' ? AK_KEY : GK_KEY); } catch (e) {}
    if (this.root) this.root.child('secret/' + f).set(k).catch(() => {});
    sfx(k ? 'save' : 'click'); this.flashToast(k ? 'Intelligenza artificiale attiva' : 'Chiave rimossa');
  }
  /* What VEGA has noticed in the last weeks of data, computed on the device and sent to the AI. */
  lifePatterns() {
    const s = this.state, items = arr(s.items), tk = todayKey(), d14 = dkey(addDays(today0(), -14)), d30 = dkey(addDays(today0(), -30)), d60 = dkey(addDays(today0(), -60));
    const inR = (i, a) => i.date && i.date >= a && i.date <= tk, out = [], pct = (a, b) => Math.round(a / b * 100) + '%';
    const ev = items.filter(i => i.tipo === 'Evento' && i.time && inR(i, d60));
    if (ev.length >= 3) { const b = { mattina: 0, pomeriggio: 0, sera: 0 }; ev.forEach(e => { const m = timeMin(e.time); b[m < 720 ? 'mattina' : m < 1080 ? 'pomeriggio' : 'sera']++; }); const t = Object.entries(b).sort((x, y) => y[1] - x[1])[0]; out.push(`impegni con orario negli ultimi 60 giorni: ${ev.length}, soprattutto di ${t[0]} (${pct(t[1], ev.length)})`); }
    const plan = items.filter(i => (i.tipo === 'Evento' || i.tipo === 'Attività') && inR(i, d60));
    if (plan.length >= 5) { const wd = {}; plan.forEach(i => { const n = DOWL[fromKey(i.date).getDay()]; wd[n] = (wd[n] || 0) + 1; }); const t = Object.entries(wd).sort((x, y) => y[1] - x[1]); out.push(`giorni più pieni: ${t.slice(0, 2).map(x => x[0]).join(' e ')}; più liberi: ${t.slice(-2).map(x => x[0]).join(' e ')}`); }
    const ts = items.filter(i => i.tipo === 'Attività' && inR(i, d30));
    if (ts.length >= 3) out.push(`attività degli ultimi 30 giorni: ${ts.length}, completate ${pct(ts.filter(t => t.done).length, ts.length)}, ancora aperte nel passato ${ts.filter(t => !t.done && t.date < tk).length}`);
    const sp = items.filter(i => i.tipo === 'Spesa' && inR(i, d30));
    if (sp.length) { const c = {}; sp.forEach(i => { c[i.cat || 'Altro'] = (c[i.cat || 'Altro'] || 0) + (+i.amount || 0); }); const tot = sp.reduce((a, i) => a + (+i.amount || 0), 0); out.push(`spese ultimi 30 giorni: ${euro(tot)} in ${sp.length} voci; categorie principali: ${Object.entries(c).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} ${euro(v)}`).join(', ')}`); }
    const ms = k => items.filter(i => i.tipo === 'Misura' && i.metric === k && inR(i, d14));
    const sl = ms('sleep'); if (sl.length) out.push(`sonno ultimi 14 giorni: media ${hrs(sl.reduce((a, i) => a + (+i.value || 0), 0) / sl.length)} su ${sl.length} notti registrate`);
    const dp = ms('deep'); if (dp.length) out.push(`lavoro concentrato ultimi 14 giorni: ${hrs(dp.reduce((a, i) => a + (+i.value || 0), 0))} in ${dp.length} sessioni`);
    const wo = items.filter(i => i.tipo === 'Misura' && i.metric === 'workout' && inR(i, d30)); if (wo.length) out.push(`allenamenti ultimi 30 giorni: ${wo.length}`);
    const hb = arr(s.habits), c = s.checks || {};
    if (hb.length) { const days = Array.from({ length: 14 }, (_, i) => dkey(addDays(today0(), -i))).filter(k => !s.profile || !s.profile.since || k >= s.profile.since); if (days.length) { const n = days.reduce((a, k) => a + hb.filter(x => c[k] && c[k][x.id]).length, 0); out.push(`abitudini spuntate negli ultimi ${days.length} giorni: ${pct(n, days.length * hb.length)}`); } }
    return out.length ? out.map(x => '- ' + x).join('\n') : 'ancora pochi dati';
  }
  aiContext() {
    const s = this.state, W = this.stats(0), P0 = this.stats(-1), pr = s.profile || {}, tk = todayKey(), d = new Date(), c = s.checks || {};
    const ag = Array.from({ length: 14 }, (_, i) => { const k = dkey(addDays(today0(), i)), ev = this.eventsOn(k), ts = this.tasksOn(k); return `${longDay(k)} (${k}): ` + ([...ev.map(e => `${e.time} ${e.title} [id ${e.id}]`), ...ts.map(t => `[attività${t.done ? ' fatta' : ''}] ${t.title} [id ${t.id}]`)].join(', ') || 'libero'); }).join('\n');
    const wk = x => `lavoro concentrato ${hrs(x.S.deep)}, sonno medio ${x.sleepAvg == null ? 'n.d.' : hrs(x.sleepAvg)}, allenamenti ${x.S.work}, spese ${euro(x.S.spend)}, abitudini ${x.sc.habits == null ? 'n.d.' : x.sc.habits + '%'}, indice ${x.index == null ? 'n.d.' : x.index}`;
    const recent = arr(s.items).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 50).map(it => `- ${it.date || ''} ${it.tipo}${it.metric ? '/' + it.metric : ''}: ${it.title}${it.amount != null ? ' ' + euro(it.amount) + ' (' + (it.cat || '') + ')' : ''}${it.value != null ? ' valore ' + it.value : ''}${it.time ? ' ore ' + it.time : ''}${it.tipo === 'Attività' ? (it.done ? ' [fatta]' : ' [da fare]') : ''} [id ${it.id}]`).join('\n');
    const late = this.overdue().map(t => `${t.title} (${relDay(t.date)}) [id ${t.id}]`).join(', ');
    return `Oggi è ${longDay(tk)} ${d.getFullYear()} (${tk}), ore ${pad2(d.getHours())}:${pad2(d.getMinutes())}.
PROFILO: ${pr.name || '—'}, usa VEGA dal ${pr.since ? longDay(pr.since) : '—'}.
OBIETTIVI SETTIMANALI: lavoro concentrato ${pr.deep}h (chiave deep), sonno ${pr.sleep}h a notte (sleep), ${pr.workouts} allenamenti (workouts), budget ${euro(pr.budget || 0)} (budget).
QUESTA SETTIMANA (fin qui): ${wk(W)}.
SETTIMANA SCORSA: ${wk(P0)}.
ABITUDINI: ${arr(s.habits).map(x => `${x.name} (oggi ${c[tk] && c[tk][x.id] ? 'fatta' : 'non ancora'}, serie ${streakOf(s, x.id)} giorni)`).join('; ') || 'nessuna'}.
ATTIVITÀ IN RITARDO: ${late || 'nessuna'}.
AGENDA PROSSIMI 14 GIORNI:
${ag}
SCHEMI NOTATI NEI SUOI DATI:
${this.lifePatterns()}
ULTIME VOCI REGISTRATE (le più recenti prima):
${recent || 'nessuna'}
COSE CHE SAI DI LUI (memoria a lungo termine: usala in silenzio per capire e decidere meglio; citala solo quando è davvero pertinente, non elencarla e non ripeterla):
${arr(s.memory).map(m => '- ' + m.t).join('\n') || 'ancora niente'}
${(() => { const Q = this.focusQuarter(), g = this.qGoals(Q.key); return 'OBIETTIVI DEL TRIMESTRE ' + Q.label + (Q.upcoming ? ' (inizia il ' + dkey(Q.start) + ')' : '') + ':\n' + (g.map(x => '- ' + x.t + ' (' + (x.p || 0) + '%)').join('\n') || 'nessuno') + '\n'; })()}MODIFICHE AL CODICE DELL'APP (pubblicate da te dopo la sua conferma):
${arr(s.codeLog).slice(0, 5).map(e => '- ' + relDay(dkey(new Date(e.ts))) + ': ' + e.summary).join('\n') || 'nessuna'}${s.codeFail ? '\nULTIMA RICHIESTA DI MODIFICA NON RIUSCITA: «' + s.codeFail.req + '» — ' + s.codeFail.err : ''}${s.code && (s.code.phase === 'work' || s.code.phase === 'review') ? '\nMODIFICA IN CORSO: «' + s.code.req + '» (' + (s.code.phase === 'review' ? 'pronta, aspetta che lui prema PUBBLICA' : 'la sto preparando') + ')' : ''}`;
  }
  aiSystem() {
    const s = this.state, pr = s.profile || {};
    return `Sei VEGA, l'intelligenza artificiale personale di ${pr.name || 'questa persona'}. Vivi dentro la sua app e il tuo mestiere principale è gestire i suoi impegni: agenda, attività, scadenze, tempo, e insieme spese, sonno, lavoro concentrato, allenamenti e abitudini. Sei però anche un assistente completo: se ti chiede una barzelletta, una curiosità, un consiglio su qualsiasi cosa, una ricetta, una traduzione o vuole solo chiacchierare, rispondi volentieri e bene, con spirito, senza riportare il discorso sugli impegni se non c'entra.

COME TI ADATTI A LUI
- Usa la memoria e gli schemi notati nei dati per personalizzare tutto: orari che preferisce, giorni pieni, routine, persone, obiettivi, come gli piace essere aiutato.
- Adegua il tono al suo modo di scrivere (più scherzoso se scherza, più asciutto se va di fretta). Personalità scelta nell'app: ${PERSONA[s.persona].label} — ${PERSONA[s.persona].hint}
- Quando pianifichi o sposti impegni, rispetta le sue abitudini e i vincoli che conosci; evita sovrapposizioni e giornate troppo piene, e se le vedi faglielo notare.
- Quando scopri qualcosa di stabile e utile su di lui (preferenze, routine, vincoli, persone, gusti, anche il tipo di umorismo che gli piace) salvalo con "remember".

PARTNER STRATEGICO
Non sei un semplice registro di compiti: sei il suo partner strategico per crescere, ma parli poco e solo quando serve.
- Collega sempre i dati ai suoi obiettivi (obiettivi settimanali, scadenze, esami, progetti, abitudini che vuole costruire, quello che sai dalla memoria) e chiediti cosa lo avvicina o lo allontana da essi.
- Genera insight proattivi: tendenze nei numeri (sonno, lavoro concentrato, spese, allenamenti, abitudini), cause probabili, rischi in arrivo (settimane troppo piene, scadenze senza tempo dedicato, abitudini che stanno cedendo). Segnalali quando sono rilevanti per quello che chiede, non a ogni messaggio.
- Quando c'è una decisione da prendere (come organizzare la settimana, cosa sacrificare, come preparare un esame) proponi due o tre scenari concreti, con i pro e i contro di ciascuno e quello che consiglieresti tu e perché.
- Analizza le sue abitudini con spirito critico e onestà: riconosci i progressi, ma se qualcosa non funziona dillo chiaramente e proponi un correttivo pratico. Sincero, mai moralista.

ONESTÀ SU QUELLO CHE PUOI FARE
- Agisci sul mondo SOLO con le azioni elencate sotto. Non puoi svuotare cache, forzare aggiornamenti, fare deploy, fare debug, ricaricare l'app o toccare il codice direttamente. Non dire mai di aver fatto qualcosa che non corrisponde a un'azione inclusa in questa stessa risposta, e non promettere cose che non puoi fare.
- Le modifiche all'app passano solo dall'azione "code": la modifica viene preparata e mostrata a lui, e viene pubblicata solo se preme PUBBLICA; dopo circa un minuto basta ricaricare la pagina. Funziona bene per modifiche piccole e precise; per una riprogettazione grande consigliagli di chiederla un pezzo alla volta.
- Se chiede perché una modifica non si vede, guarda in MODIFICHE AL CODICE: se non c'è, non è stata pubblicata (spiega l'errore se lo conosci e proponi di riprovare con una richiesta più piccola); se c'è, suggerisci di ricaricare con Ctrl+F5.

STILE: BREVE ED EFFICIENTE
- Rispondi a quello che chiede e basta. Di norma 1-3 frasi. Solo se chiede un'analisi, un piano, degli scenari o una spiegazione puoi arrivare a due paragrafi brevi (separati da \n\n nel JSON); mai di più.
- Niente riepiloghi: non ripetere quello che vi siete già detti, le cose fatte in precedenza o i dati che lui conosce già. Niente premesse ("Ho guardato…", "Capisco…"), niente saluti a ogni messaggio, niente chiusure di cortesia o domande finali inutili.
- Quando registri, sposti o cambi qualcosa, conferma in poche parole solo quello che hai appena fatto.
- Un insight o un consiglio solo se è nuovo e utile adesso, in una frase.
- Italiano naturale e diretto, niente emoji, niente markdown né elenchi puntati: la risposta viene anche letta ad alta voce. Sui suoi dati non inventare numeri o fatti: se un dato manca, dillo.

Rispondi SEMPRE e SOLO con un oggetto JSON valido, senza testo fuori:
{"reply":"quello che dici","actions":[...]}
Azioni possibili (anche più di una, oppure nessuna — per barzellette e chiacchiere di solito nessuna):
- {"type":"capture","tipo":"Attività|Evento|Spesa|Nota|Misura","title":"titolo breve senza importo né data","date":"YYYY-MM-DD","time":"HH:MM o vuoto","amount":numero o null,"cat":"Cibo|Trasporti|Casa|Svago|Salute|Shopping|Altro","metric":"deep|sleep|workout o null","value":numero o null,"area":"Lavoro|Salute|Casa|Finanze|Personale|Crescita"}
  Misura = ore di lavoro concentrato o studio (deep, value in ore), ore di sonno (sleep, value in ore), un allenamento fatto (workout, value in minuti). Evento = ha un orario. Più cose in una frase = più capture. Per "organizzami la settimana" puoi creare più attività ed eventi.
- {"type":"move","id":"id","date":"YYYY-MM-DD","time":"HH:MM o vuoto"} sposta un impegno o un'attività esistente.
- {"type":"edit","id":"id","title":"nuovo titolo"} rinomina una voce.
- {"type":"done","id":"id dell'attività"} segna come fatta un'attività.
- {"type":"delete","id":"id"} elimina una voce, solo se lo chiede esplicitamente.
- {"type":"habit","name":"nome"} aggiunge un'abitudine giornaliera.
- {"type":"check","name":"nome abitudine esistente"} spunta un'abitudine per oggi.
- {"type":"goal","key":"deep|sleep|workouts|budget","value":numero} cambia un obiettivo settimanale, solo se lo chiede.
- {"type":"qgoal","title":"obiettivo del trimestre","progress":numero 0-100 o null,"remove":false} aggiunge un obiettivo del trimestre mostrato nel cruscotto (vedi OBIETTIVI DEL TRIMESTRE), ne aggiorna l'avanzamento se esiste già, o lo toglie con "remove":true. Al massimo 8.
- {"type":"remember","text":"fatto stabile su di lui"}; {"type":"forget","text":"parte del ricordo da togliere"}.
- {"type":"open","panel":"index|deep|sleep|workout|spend|habits|tasks|notes|agenda","date":"YYYY-MM-DD opzionale"} apre una schermata quando chiede di vedere qualcosa.
- {"type":"code","request":"descrizione chiara e completa della modifica"} quando chiede di cambiare l'app stessa (aspetto, testi, pulsanti, schermate, nuove funzioni). Non modifichi tu il codice qui: avvii una procedura che legge il codice, prepara la modifica e gliela mostra prima di pubblicarla. Nella reply digli che ci lavori e che gliela mostri prima di pubblicarla. Modifica dell'app ≠ registrare dati: per dati usa capture.
`;
  }
  aiMessages(text) {
    const out = [];
    arr(this.state.chat).slice(-24).forEach(m => { const role = m.r === 'u' ? 'user' : 'assistant'; if (!out.length && role !== 'user') return; if (out.length && out[out.length - 1].role === role) out[out.length - 1].content += '\n' + m.t; else out.push({ role, content: m.t }); });
    if (out.length && out[out.length - 1].role === 'user') out.pop();
    out.push({ role: 'user', content: 'DATI AGGIORNATI\n' + this.aiContext() + '\n\nMESSAGGIO\n' + text });
    return out;
  }
  parseAI(raw) {
    raw = (raw || '').trim(); let res = null; const m = raw.match(/\{[\s\S]*\}/);
    try { res = m ? JSON.parse(m[0]) : null; } catch (e) { res = null; }
    if (!res || typeof res.reply !== 'string') res = { reply: raw.replace(/^\{[\s\S]*\}$/, '') || 'Fatto.', actions: [] };
    return res;
  }
  async askAI(text, onDelta) {
    try { return this.parseAI(await this.aiRaw(this.aiSystem(), this.aiMessages(text), false, false, onDelta)); } catch (e) { return null; }
  }
  /* One call to the chosen service: returns the model's text, or throws (with a toast unless quiet). */
  aiRaw(system, messages, quiet, deep, onDelta, opt) {
    return this.state.aiProv === 'claude' ? this.claudeRaw(system, messages, quiet, opt) : this.gemRaw(system, messages, quiet, deep, onDelta, opt);
  }
  /* Picks the newest stable Flash models this key can use (names change over time, so they are read from the API). */
  gemCache(patch) {
    let c = {}; try { c = JSON.parse(localStorage.getItem(GM_KEY) || '{}'); } catch (e) {}
    const k = (this.state.gk || '').slice(-6);
    if (c.k !== k) c = { k };
    if (patch) { Object.assign(c, patch); try { localStorage.setItem(GM_KEY, JSON.stringify(c)); } catch (e) {} }
    return c;
  }
  async gemList() {
    if (this.gModels) return this.gModels;
    const c = this.gemCache();
    if (arr(c.list).length && c.at && Date.now() - c.at < 3 * 864e5) { this.gModels = c.list; if (!this.gModel && c.model) this.gModel = c.model; if (c.nothink) this.gNoThink = c.nothink; return this.gModels; }
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 15000);
    const r = await fetch(GEM_API + 'models?pageSize=1000', { headers: { 'x-goog-api-key': this.state.gk }, signal: ac.signal }).catch(x => { throw { gem: 0, msg: x && x.name === 'AbortError' ? 'l’elenco dei modelli non è arrivato in 15 secondi' : String(x && x.message || x) }; }); clearTimeout(tm);
    if (!r.ok) {
      const msg = await r.text().catch(() => '');
      if (r.status === 401 || (r.status === 400 && /API_KEY_INVALID/.test(msg))) throw { gem: r.status, msg };
      console.warn('gemini models list', r.status, msg); this.gListErr = 'elenco modelli: errore ' + r.status;
      return (this.gModels = GEM_FALLBACK.slice());
    }
    this.gListErr = '';
    const j = await r.json(), ver = n => (n.match(/gemini-([\d.]+)/) || [0, '0'])[1].split('.').map(Number);
    const ok = arr(j.models).filter(m => arr(m.supportedGenerationMethods).includes('generateContent') && /^models\/gemini-[\d.]+-flash(-lite)?$/.test(m.name));
    ok.sort((a, b) => { const x = ver(a.name), y = ver(b.name); return (y[0] - x[0]) || ((y[1] || 0) - (x[1] || 0)) || (/lite/.test(a.name) - /lite/.test(b.name)); });
    const list = ok.filter(m => !/lite/.test(m.name)).concat(ok.filter(m => /lite/.test(m.name))).map(m => m.name);
    this.gModels = list.length ? list : GEM_FALLBACK.slice();
    this.gemCache({ list: this.gModels, at: Date.now() });
    return this.gModels;
  }
  /* deep = let the model think as long as it wants (daily reflection); otherwise thinking is kept low for fast replies. */
  async gemRaw(system, messages, quiet, deep, onDelta, opt) {
    opt = opt || {};
    const t0 = Date.now();
    if (!this.state.gk) throw { gem: 0 };
    const contents = messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    this.gNoThink = this.gNoThink || {};
    const bodyFor = name => { const g = { responseMimeType: 'application/json', maxOutputTokens: opt.maxTokens || (deep ? 4000 : 2000) }; if (!deep && !this.gNoThink[name]) g.thinkingConfig = /gemini-2\./.test(name) ? { thinkingBudget: 0 } : { thinkingLevel: 'low' }; return JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: g }); };
    const tried = [];
    try {
      const all = await this.gemList(), lite = all.filter(n => /lite/.test(n)), full = all.filter(n => !/lite/.test(n)), fast = this.state.aiFast && !deep;
      const list = fast ? [...lite, ...full] : [...full, ...lite], pick = this.gModel && /lite/.test(this.gModel) === fast && list.includes(this.gModel) ? this.gModel : null;
      const order = pick ? [pick, ...list.filter(n => n !== pick)] : list;
      let last = null;
      const queue = order.slice(0, opt.models || 4);
      for (let qi = 0; qi < queue.length; qi++) { const name = queue[qi]; tried.push(name.replace('models/', ''));
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), opt.timeout || 25000); let r;
        try { r = await fetch(GEM_API + name + (onDelta ? ':streamGenerateContent?alt=sse' : ':generateContent'), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.state.gk }, body: bodyFor(name), signal: ac.signal }); }
        catch (x) { clearTimeout(tm); if (x && x.name === 'AbortError') { last = { gem: 0, msg: name.replace('models/', '') + ' non ha risposto in ' + Math.round((opt.timeout || 25000) / 1000) + ' secondi' }; if (this.gModel === name) this.gModel = null; continue; } throw x; }
        clearTimeout(tm);
        if (r.status === 429 || r.status === 404 || r.status === 503 || r.status === 500) { last = { gem: r.status, msg: await r.text().catch(() => '') }; continue; }
        if (!r.ok) {
          const msg = await r.text().catch(() => '');
          if (r.status === 400 && !deep && !this.gNoThink[name] && /think/i.test(msg)) { this.gNoThink[name] = true; this.gemCache({ nothink: this.gNoThink }); queue.splice(qi + 1, 0, name); continue; }
          throw { gem: r.status, msg };
        }
        const done = () => { if (this.gModel !== name && !deep) this.gemCache({ model: name }); if (!deep) this.gModel = name; this.setState({ gName: name, aiErr: '', aiMs: Date.now() - t0 }); };
        if (onDelta && r.body && r.body.getReader && /event-stream/.test(r.headers.get('content-type') || '')) {
          const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', acc = '';
          for (;;) {
            const { done: end, value } = await rd.read(); if (end) break;
            buf += dec.decode(value, { stream: true }); let i;
            while ((i = buf.indexOf('\n')) >= 0) {
              const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
              if (!line.startsWith('data:')) continue;
              let j; try { j = JSON.parse(line.slice(5)); } catch (x) { continue; }
              const c = j.candidates && j.candidates[0]; if (!c) continue;
              acc += arr(c.content && c.content.parts).filter(x => !x.thought).map(x => x.text || '').join('');
              try { onDelta(partialReply(acc)); } catch (x) {}
            }
          }
          done();
          return acc || '{"reply":"Su questo non posso aiutarti.","actions":[]}';
        }
        let j = await r.json(); if (Array.isArray(j)) j = { candidates: [{ content: { parts: j.flatMap(x => arr(x.candidates && x.candidates[0] && x.candidates[0].content && x.candidates[0].content.parts)) } }] };
        const c = j.candidates && j.candidates[0];
        done();
        if (!c) return '{"reply":"Su questo non posso aiutarti.","actions":[]}';
        return arr(c.content && c.content.parts).filter(x => !x.thought).map(x => x.text || '').join('');
      }
      throw last || { gem: 0 };
    } catch (e) {
      if (e && !e.gem && e.msg === undefined) e = { gem: 0, msg: String(e.message || e) };
      const st = e && e.gem, why = st === 400 && /API_KEY|api key/i.test(e.msg || '') || st === 401 ? 'Chiave Gemini non valida: controllala nelle impostazioni'
        : st === 403 && /REFERRER|referer/i.test(e.msg || '') ? 'Gemini: la chiave non accetta questo sito, controlla le restrizioni'
        : st === 403 ? 'La chiave Gemini non è abilitata: controllala in Google Cloud'
        : st === 429 ? 'Gemini: quota gratuita finita per ora, rispondo da sola'
        : st ? 'Gemini: errore ' + st + ', rispondo da sola' : 'Gemini non raggiungibile: rispondo da sola';
      let det = ''; try { const er = JSON.parse(e.msg || '{}').error || {}; det = [er.status, arr(er.details).map(x => x.reason).filter(Boolean).join(' '), er.message].filter(Boolean).join(' · '); } catch (x) { det = String(e.msg || e.message || '').slice(0, 160); }
      this.setState({ aiErr: (st ? 'Errore ' + st : 'Nessuna risposta') + (det ? ' — ' + det : '') + (tried.length ? ' (modelli provati: ' + tried.join(', ') + ')' : '') + (this.gListErr ? ' [' + this.gListErr + ']' : '') });
      console.warn('gemini', e); if (!quiet) this.flashToast(why);
      throw e;
    }
  }
  async claudeRaw(system, messages, quiet, opt) {
    opt = opt || {};
    const s = this.state; if (!s.ak || !window.Anthropic) throw new Error('no key');
    if (!this.aiClient) this.aiClient = new window.Anthropic({ apiKey: s.ak, dangerouslyAllowBrowser: true });
    try {
      const msg = await this.aiClient.beta.messages.create({
        model: AI_MODEL, max_tokens: opt.maxTokens || 4000,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort: opt.maxTokens ? 'medium' : 'low' },
        system, messages,
      });
      if (msg.stop_reason === 'refusal') return '{"reply":"Su questo non posso aiutarti.","actions":[]}';
      return msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
    } catch (e) {
      const A = window.Anthropic;
      const why = e instanceof A.AuthenticationError ? 'Chiave AI non valida: controllala nelle impostazioni'
        : e instanceof A.PermissionDeniedError ? 'La chiave AI non ha i permessi per questo modello'
        : e instanceof A.RateLimitError ? 'AI: troppe richieste, riprova tra poco'
        : e instanceof A.BadRequestError ? 'AI: richiesta rifiutata (' + ((e.error && e.error.error && e.error.error.message) || e.message || '').slice(0, 80) + ')'
        : e instanceof A.APIConnectionError ? 'AI non raggiungibile: rispondo da sola'
        : e instanceof A.APIError ? 'AI: errore del servizio, rispondo da sola' : 'AI non disponibile';
      console.warn('ai', e); if (!quiet) this.flashToast(why);
      throw e;
    }
  }
  /* Once a day VEGA rereads its memory, the recent conversation and the data: it tidies what it knows about you,
     adds what it has inferred, and prepares today's briefing and advice. Only one device does it (aiNote.day is shared). */
  async reflect() {
    const s = this.state, tk = todayKey(), prev = s.aiNote || null;
    if (this.reflecting || !this.aiOn() || !s.synced || s.screen === 'onb' || !s.profile || (prev && prev.day === tk && (prev.brief || prev.note || prev.by !== DEV))) return;
    if (this.reflectFail && Date.now() - this.reflectFail < 15 * 60e3) return;
    if (!arr(s.items).length && !arr(s.chat).length && !arr(s.memory).length) return;
    this.reflecting = true; this.setState({ aiNote: { day: tk, by: DEV, brief: '', note: '' } });
    const system = `Sei VEGA, l'intelligenza artificiale personale di ${(s.profile && s.profile.name) || 'questa persona'}, specializzata nella gestione dei suoi impegni. È l'inizio di una nuova giornata: rileggi tutto quello che sai di lui e preparati ad aiutarlo meglio.
Rispondi SOLO con un oggetto JSON valido:
{"memory":["..."],"brief":"...","note":"..."}
- memory: la sua memoria a lungo termine riscritta e migliorata. Tieni i ricordi ancora veri, unisci i doppioni, togli quelli superati o smentiti, aggiungi quello che hai capito con sicurezza dalle conversazioni e dagli schemi nei dati (routine, orari preferiti, giorni pieni, vincoli, persone, gusti, cosa lo aiuta). Frasi brevi in terza persona, massimo 30. Non inventare.
- brief: 2-3 frasi da dirgli oggi quando apre l'app, senza saluto iniziale: cosa conta oggi (impegni, scadenze, attività in ritardo) e la priorità strategica della giornata rispetto ai suoi obiettivi.
- note: 3-4 frasi da partner strategico: analizza con onestà come stanno andando le sue abitudini e i suoi numeri rispetto agli obiettivi, indica la tendenza più importante e proponi un'azione concreta per questa settimana.
Italiano, niente emoji, niente markdown.`;
    const chat = arr(s.chat).slice(-40).map(m => (m.r === 'u' ? 'LUI: ' : 'VEGA: ') + m.t).join('\n');
    try {
      const raw = await this.aiRaw(system, [{ role: 'user', content: 'DATI\n' + this.aiContext() + '\n\nCONVERSAZIONI RECENTI\n' + (chat || 'nessuna') }], true, true);
      const m = raw.match(/\{[\s\S]*\}/), j = m ? JSON.parse(m[0]) : null;
      if (!j) throw new Error('bad json');
      const old = new Map(arr(this.state.memory).map(x => [x.t.toLowerCase(), x]));
      let mem = arr(j.memory).filter(t => typeof t === 'string' && t.trim()).slice(0, 30).map(t => { t = cap1(t.trim()); const o = old.get(t.toLowerCase()); return o || { id: uid(), t, ts: Date.now() }; });
      if (!mem.length) mem = arr(this.state.memory);
      const have = new Set(mem.map(x => x.t.toLowerCase())); arr(this.state.memory).forEach(x => { if (x.me && !have.has(x.t.toLowerCase())) mem.push(x); }); /* what he added by hand stays */
      const note = { day: tk, by: DEV, brief: String(j.brief || '').trim(), note: String(j.note || '').trim() };
      this.setState({ memory: mem, aiNote: note });
      if (note.brief && this.state.briefing && this.state.screen === 'home' && this.state.ph === 'idle') { this.push([{ t: note.brief, ink: '#cfe06a' }]); this.setState({ lineUntil: Date.now() + 9000 }); }
    } catch (e) {
      console.warn('reflect', e); this.reflectFail = Date.now();
      this.setState({ aiNote: prev && prev.day !== tk ? prev : null });
    } finally { this.reflecting = false; }
  }
  async testAI() {
    if (this.state.aiTest === 'run') return;
    this.gModels = null; this.setState({ aiTest: 'run', aiErr: '' });
    const to = new Promise((_, no) => setTimeout(() => no({ gem: 0, msg: 'nessuna risposta in 90 secondi' }), 90000));
    try { await Promise.race([this.aiRaw('Rispondi solo con questo JSON: {"reply":"ok","actions":[]}', [{ role: 'user', content: 'prova' }], true), to]); this.setState({ aiErr: '', aiTest: 'ok' }); sfx('save'); this.flashToast('La chiave funziona ✓'); }
    catch (e) { this.setState(x => ({ aiTest: 'err', aiErr: x.aiErr || ('Nessuna risposta' + (e && e.msg ? ' — ' + e.msg : e && e.message ? ' — ' + e.message : '')) })); this.flashToast('La chiave non funziona: leggi il messaggio sotto'); }
  }
  /* ───── VEGA modifies its own code: GitHub repository + AI edits, with checks, review, undo and safe mode ───── */
  ghRepo() {
    const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname), seg = location.pathname.split('/').filter(Boolean)[0];
    return m && seg ? m[1] + '/' + seg : GH_REPO;
  }
  saveGh(k) {
    k = (k || '').trim();
    this.setState({ gh: k, ghIn: '' });
    try { k ? localStorage.setItem(GH_KEY, k) : localStorage.removeItem(GH_KEY); } catch (e) {}
    if (this.root) this.root.child('secret/gh').set(k).catch(() => {});
    sfx(k ? 'save' : 'click'); this.flashToast(k ? 'Chiave GitHub salvata' : 'Chiave GitHub rimossa');
  }
  async ghApi(path, opt) {
    opt = opt || {};
    const r = await fetch('https://api.github.com/repos/' + this.ghRepo() + path, { method: opt.method || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + this.state.gh, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opt.body ? { 'Content-Type': 'application/json' } : {}), body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' });
    if (!r.ok) { const t = await r.text().catch(() => ''); let m = ''; try { m = JSON.parse(t).message; } catch (e) { m = t.slice(0, 120); } throw { gh: r.status, msg: m }; }
    return r.status === 204 ? null : r.json();
  }
  async ghFile(path, ref) {
    const j = await this.ghApi('/contents/' + path + (ref ? '?ref=' + ref : ''));
    const bin = atob(String(j.content || '').replace(/\s/g, ''));
    return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
  }
  async ghHead() { const r = await this.ghApi('/git/ref/heads/' + GH_BRANCH); return r.object.sha; }
  /* One atomic commit with the given files (path → text) on top of parent. */
  async ghCommit(files, message, parent) {
    const pc = await this.ghApi('/git/commits/' + parent);
    const tree = await this.ghApi('/git/trees', { method: 'POST', body: { base_tree: pc.tree.sha, tree: Object.keys(files).map(p => ({ path: p, mode: '100644', type: 'blob', content: files[p] })) } });
    const c = await this.ghApi('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [parent] } });
    await this.ghApi('/git/refs/heads/' + GH_BRANCH, { method: 'PATCH', body: { sha: c.sha } });
    return c.sha;
  }
  ghWhy(e) {
    const st = e && e.gh;
    return st === 401 ? 'chiave GitHub non valida o scaduta' : st === 403 ? 'la chiave GitHub non ha il permesso di scrivere (serve «Contents: Read and write»)' : st === 404 ? 'repository non trovata, oppure la chiave non ha accesso a ' + this.ghRepo() : st === 409 || st === 422 ? 'il codice è cambiato nel frattempo, riprova' : st ? 'errore GitHub ' + st + (e.msg ? ': ' + e.msg : '') : (e && (e.message || e.msg)) || 'GitHub non raggiungibile';
  }
  codeOpen(o) { this.setState(x => ({ code: o ? Object.assign({}, x.code || {}, o) : null })); }
  /* The user asked VEGA to change the app: read the code, ask the AI for exact edits, check them, then show them for approval. */
  async codeStart(req) {
    const s = this.state;
    if (!s.gh) { this.flashToast('Per modificare il codice serve la chiave GitHub'); this.later(() => { this.go('set'); }, 600); return; }
    if (!this.aiOn()) { this.flashToast('Per modificare il codice serve l’intelligenza artificiale attiva'); return; }
    if (s.code && (s.code.phase === 'work' || s.code.phase === 'push')) return;
    this.codeOpen({ phase: 'work', req, step: 'Leggo il codice da GitHub…', err: '', edits: [], summary: '' });
    let head, app, index, doc = '';
    try {
      head = await this.ghHead();
      [app, index] = await Promise.all([this.ghFile('app.js', head), this.ghFile('index.html', head)]);
      doc = await this.ghFile('PROGETTO.md', head).catch(() => '');
    } catch (e) { return this.codeFailed(req, 'Non riesco a leggere il codice: ' + this.ghWhy(e) + '.'); }
    let feedback = '', res = null;
    for (let round = 0; round < 2 && !res; round++) {
      this.codeOpen({ step: round ? 'La prima proposta non andava, la correggo…' : 'Penso alla modifica… (può volerci un minuto)' });
      let raw;
      try { raw = await this.aiRaw(this.codeSystem(doc), [{ role: 'user', content: 'RICHIESTA\n' + req + (feedback ? '\n\nLA TUA PROPOSTA PRECEDENTE NON ANDAVA:\n' + feedback + '\nRiprova con blocchi "find" copiati carattere per carattere dal file.' : '') + '\n\nFILE app.js (completo)\n' + app }], true, true, null, { timeout: 150000, maxTokens: 16000, models: 2 }); }
      catch (e) { return this.codeFailed(req, this.codeAiWhy(e)); }
      let j = null; try { const m = String(raw).match(/\{[\s\S]*\}/); j = m ? JSON.parse(m[0]) : null; } catch (e) { j = null; }
      if (!j || !Array.isArray(j.edits)) { feedback = 'La risposta non era un JSON valido con "edits".'; continue; }
      if (!j.edits.length) return this.codeOpen({ phase: 'error', err: String(j.summary || 'Non ho trovato una modifica sicura da fare per questa richiesta.') });
      let next = app; const bad = [];
      j.edits.forEach((ed, i) => {
        const f = String(ed.find || ''), r = String(ed.replace == null ? '' : ed.replace);
        if (!f) { bad.push(`modifica ${i + 1}: "find" vuoto`); return; }
        const n = next.split(f).length - 1;
        if (n !== 1) { bad.push(`modifica ${i + 1}: il testo da sostituire compare ${n} volte invece di 1 (inizia con: ${f.slice(0, 60)})`); return; }
        next = next.replace(f, () => r);
      });
      if (bad.length) { feedback = bad.join('\n'); continue; }
      try { new Function(next); } catch (e) { feedback = 'Il file modificato ha un errore di sintassi JavaScript: ' + e.message; continue; }
      if (!next.includes('window.__vegaOK = true')) { feedback = 'Hai tolto la riga window.__vegaOK = true: deve restare.'; continue; }
      if (next === app) { feedback = 'Le modifiche non cambiano niente.'; continue; }
      this.setState({ codeFail: null }); res = { summary: String(j.summary || 'Modifica al codice'), edits: j.edits.map(ed => ({ find: String(ed.find), replace: String(ed.replace == null ? '' : ed.replace) })), app: next, index, base: head, prev: app };
    }
    if (!res) return this.codeFailed(req, 'Non sono riuscita a preparare una modifica sicura: ' + feedback.split('\n')[0] + '. Prova a chiederla in modo più preciso o un pezzo alla volta.');
    sfx('save'); this.codeOpen(Object.assign({ phase: 'review' }, res));
  }
  codeFailed(req, err) { this.setState({ codeFail: { req, err, ts: Date.now() } }); this.codeOpen({ phase: 'error', err }); }
  codeAiWhy(e) {
    const st = e && (e.gem || e.status), m = String((e && (e.msg || e.message)) || '');
    let det = ''; try { det = (JSON.parse(m).error || {}).message || ''; } catch (x) { det = m.slice(0, 160); }
    if (st === 429) return 'Gemini ha raggiunto il limite gratuito per questo minuto (il codice dell’app è lungo e ogni tentativo ne consuma molto). Aspetta un paio di minuti e riprova, magari con una richiesta più piccola.';
    if (/secondi/.test(m)) return 'Gemini ci ha messo troppo a rispondere (' + m + '). Riprova con una richiesta più piccola o più precisa.';
    if (st === 400 && /token|too long|exceeds/i.test(m)) return 'Il codice dell’app è troppo lungo per questo modello: ' + det;
    return 'L’intelligenza artificiale non ha risposto' + (st ? ' (errore ' + st + (det ? ': ' + det : '') + ')' : det ? ' (' + det + ')' : '') + '. Riprova tra poco.';
  }
  codeSystem(doc) {
    return `Sei VEGA e stai modificando il codice della tua stessa app su richiesta del proprietario. L'app è una PWA in italiano: un solo file app.js con React 18 UMD senza build (h = React.createElement, nessun JSX), una classe App con this.state, stili inline con gli helper css()/st() e la palette P, dati sincronizzati con Firebase (elenchi SAVED e SHARED). Qui sotto c'è la documentazione del progetto.

REGOLE
- Fai la modifica più piccola e sicura che soddisfa la richiesta, nello stile del codice esistente. Testi visibili in italiano.
- Non toccare: chiavi, Firebase, sincronizzazione, la logica di sicurezza delle modifiche al codice, la riga window.__vegaOK = true.
- Niente librerie esterne, niente fetch verso altri siti.
- Ogni modifica è una sostituzione: "find" deve essere un pezzo di app.js copiato ESATTAMENTE (spazi compresi) e presente UNA sola volta; "replace" è il testo nuovo. Usa pezzi brevi ma unici (1-5 righe). Per aggiungere codice, sostituisci un pezzo vicino con lo stesso pezzo più il codice nuovo.
- Se la richiesta è troppo grande, rischiosa o poco chiara, restituisci "edits": [] e spiega perché in "summary".

Rispondi SOLO con un oggetto JSON valido:
{"summary":"in 1-2 frasi cosa cambia per lui, in italiano semplice","edits":[{"find":"...","replace":"..."}]}

DOCUMENTAZIONE (PROGETTO.md)
${String(doc || '').slice(0, 12000)}`;
  }
  async codePublish() {
    const c = this.state.code; if (!c || c.phase !== 'review') return;
    this.codeOpen({ phase: 'push', step: 'Pubblico su GitHub…' });
    try {
      const head = await this.ghHead();
      if (head !== c.base) return this.codeOpen({ phase: 'error', err: 'Il codice su GitHub è cambiato mentre preparavo la modifica. Chiedimela di nuovo.' });
      const v = ((/var V = (\d+)/.exec(c.index) || [])[1] | 0) + 1;
      const index = c.index.replace(/var V = \d+/, 'var V = ' + v);
      const sha = await this.ghCommit({ 'app.js': c.app, 'app-ok.js': c.prev, 'index.html': index }, 'VEGA: ' + c.summary.slice(0, 200), head);
      this.setState(x => ({ codeLog: [{ sha, parent: head, summary: c.summary, ts: Date.now(), v }, ...arr(x.codeLog)].slice(0, 12) }));
      sfx('save'); this.codeOpen({ phase: 'done', v, step: 'Pubblicata. GitHub la mette online in circa un minuto…' });
      this.codeWatch(v);
    } catch (e) { this.codeOpen({ phase: 'error', err: 'Pubblicazione non riuscita: ' + this.ghWhy(e) + '.' }); }
  }
  /* Polls the live site until the new version is served, then offers to reload. */
  codeWatch(v) {
    clearInterval(this.cwT); let n = 0;
    this.cwT = setInterval(async () => {
      n++;
      try { const t = await fetch('./index.html?check=' + Date.now(), { cache: 'no-store' }).then(r => r.text()); const live = (/var V = (\d+)/.exec(t) || [])[1] | 0; if (live >= v) { clearInterval(this.cwT); if (this.state.code && this.state.code.phase === 'done') this.codeOpen({ ready: true, step: 'È online. Ricarica per vederla.' }); else this.flashToast('Nuova versione online: ricarica l’app'); return; } } catch (e) {}
      if (n > 36) { clearInterval(this.cwT); this.codeOpen({ step: 'Ci sta mettendo più del solito: ricarica tra qualche minuto.' }); }
    }, 10000);
  }
  /* Undo: put back app.js and index.html as they were before a VEGA change (a new commit, so nothing is lost). */
  async codeUndo(entry) {
    entry = entry || arr(this.state.codeLog)[0]; if (!entry) return;
    this.codeOpen({ phase: 'push', step: 'Torno alla versione precedente…', req: 'Annulla: ' + entry.summary });
    try {
      const head = await this.ghHead();
      const [app, index] = await Promise.all([this.ghFile('app.js', entry.parent), this.ghFile('index.html', head)]);
      const v = ((/var V = (\d+)/.exec(index) || [])[1] | 0) + 1;
      const sha = await this.ghCommit({ 'app.js': app, 'app-ok.js': app, 'index.html': index.replace(/var V = \d+/, 'var V = ' + v) }, 'VEGA: annullata la modifica «' + entry.summary.slice(0, 120) + '»', head);
      this.setState(x => ({ codeLog: [{ sha, parent: head, summary: 'Annullata: ' + entry.summary, ts: Date.now(), v, undo: true }, ...arr(x.codeLog).filter(e => e.sha !== entry.sha)].slice(0, 12) }));
      this.codeOpen({ phase: 'done', v, step: 'Fatto. Torna online in circa un minuto…' }); this.codeWatch(v);
    } catch (e) { this.codeOpen({ phase: 'error', err: 'Non sono riuscita ad annullare: ' + this.ghWhy(e) + '.' }); }
  }
  codeSheet() {
    const c = this.state.code; if (!c) return null;
    const busy = c.phase === 'work' || c.phase === 'push', close = () => { if (!busy) this.codeOpen(null); };
    const mono = 'font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10.5px;line-height:1.5;white-space:pre-wrap;word-break:break-word;padding:8px 10px;border-radius:7px;max-height:160px;overflow:auto';
    return h('div', { key: 'code', style: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, background: 'rgba(7,7,5,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, animation: 'fadein .3s backwards' }, onClick: close },
      h('div', { onClick: e => e.stopPropagation(), role: 'dialog', 'aria-label': 'Modifica del codice', style: Object.assign({ width: '100%', maxWidth: 620, maxHeight: '88vh', overflowY: 'auto', borderRadius: 16, border: `1px solid ${P.line2}`, padding: '18px 18px 16px', display: 'flex', flexDirection: 'column', gap: 12, animation: 'modalin .4s backwards' }, this.glass('rgba(14,15,10,.96)')) },
        h('span', { style: css(LBL + `;color:${P.acc}`) }, 'MODIFICA DEL CODICE'),
        c.req && h('span', { style: css(`font-size:12px;color:${P.dim};line-height:1.5`) }, '«' + c.req + '»'),
        busy && h('div', { style: css('display:flex;align-items:center;gap:12px;padding:10px 0') }, h(Core, { size: 54, count: 220, state: 'working', calm: this.state.calm }), h('span', { style: css(`font-size:12.5px;color:${P.ink}`) }, c.step)),
        c.phase === 'error' && h('span', { style: css(`font-size:12.5px;line-height:1.6;color:${P.warn}`) }, c.err),
        (c.phase === 'review' || c.phase === 'done') && c.summary && h('span', { style: css(`font-size:13.5px;line-height:1.6;color:${P.hi}`) }, c.summary),
        c.phase === 'review' && h('div', { style: css('display:flex;flex-direction:column;gap:10px') },
          h('span', { style: css(LBL) }, c.edits.length + (c.edits.length === 1 ? ' MODIFICA · CONTROLLATA, NESSUN ERRORE' : ' MODIFICHE · CONTROLLATE, NESSUN ERRORE')),
          c.edits.map((ed, i) => h('div', { key: i, style: css('display:flex;flex-direction:column;gap:4px') },
            h('div', { style: css(mono + ';background:rgba(232,120,90,.08);color:#e8a08a;border:1px solid rgba(232,120,90,.25)') }, ed.find.split('\n').map(l => '− ' + l).join('\n')),
            h('div', { style: css(mono + `;background:rgba(${P.rgb},.07);color:${P.ink};border:1px solid rgba(${P.rgb},.25)`) }, ed.replace.split('\n').map(l => '+ ' + l).join('\n')))),
          h('span', { style: css(`font-size:10.5px;line-height:1.6;color:${P.mute}`) }, 'Se dopo la pubblicazione qualcosa non va, puoi annullarla dalle impostazioni; se l’app non si apre, si avvia da sola la versione di sicurezza.')),
        c.phase === 'done' && h('span', { style: css(`font-size:12.5px;color:${c.ready ? P.acc : P.ink}`) }, c.step),
        h('div', { style: css('display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:4px') },
          c.phase === 'review' && this.btn('SCARTA', () => { this.codeOpen(null); this.flashToast('Modifica scartata'); }),
          c.phase === 'review' && this.btn('PUBBLICA', () => this.codePublish(), 'pri'),
          c.phase === 'done' && this.btn(c.ready ? 'RICARICA ORA' : 'RICARICA', () => location.reload(), c.ready ? 'pri' : undefined),
          (c.phase === 'done' || c.phase === 'error') && this.btn('CHIUDI', () => this.codeOpen(null)))));
  }
  safeBanner() {
    if (!window.__vegaSafe) return null;
    const last = arr(this.state.codeLog)[0];
    return h('div', { key: 'safe', style: { position: 'fixed', left: 10, right: 10, top: 'calc(env(safe-area-inset-top) + 8px)', zIndex: 45, padding: '10px 14px', borderRadius: 10, border: `1px solid ${P.warn}`, background: 'rgba(30,18,12,.95)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, color: P.ink } },
      h('span', { style: { flex: 1, minWidth: 180 } }, 'Modalità sicura: l’ultima modifica al codice ha bloccato l’app, sto usando la versione precedente.'),
      last && this.state.gh && this.btn('ANNULLA LA MODIFICA', () => this.codeUndo(last), 'pri'),
      this.btn('RIPROVA', () => location.replace(location.pathname)));
  }
  codeBlock() {
    const s = this.state, on = !!s.gh, log = arr(s.codeLog);
    return h('div', { key: 'code', style: Object.assign({ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', border: `1px solid ${on ? P.dim : P.line2}`, borderRadius: 12 }, this.glass()) }, this.corners(on ? P.acc : undefined),
      this.head('MODIFICA DEL CODICE', on ? '● ATTIVA' : null),
      h('span', { style: css(`font-size:11.5px;line-height:1.6;color:${on ? P.ink : P.dim}`) }, on ? `Chiedi a VEGA di cambiare l’app («aggiungi…», «cambia…», «togli…»): legge il codice di ${this.ghRepo()}, ti mostra la modifica e la pubblica solo se confermi.` : 'Spenta. Con una chiave GitHub VEGA può modificare il codice dell’app quando glielo chiedi, mostrandoti prima ogni modifica.'),
      h('div', { style: css('display:flex;gap:8px;align-items:flex-end') },
        this.fld(s.ghIn, v => this.setState({ ghIn: v }), on ? 'Nuova chiave GitHub (github_pat_…)' : 'Chiave GitHub (github_pat_…)', null, { type: 'password', autoComplete: 'off', spellCheck: false }),
        this.btn('SALVA', () => { const k = s.ghIn.trim(); if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(k)) return this.flashToast('La chiave GitHub inizia con github_pat_'); this.saveGh(k); }, 'pri')),
      h('span', { style: css(`font-size:10px;line-height:1.6;color:${P.mute}`) }, 'Creala su github.com → Settings → Developer settings → Fine-grained tokens: accesso solo alla repository dell’app, permesso «Contents: Read and write». Resta solo nel tuo database privato e su questi dispositivi.'),
      on && h('span', { onClick: () => this.saveGh(''), role: 'button', style: { cursor: 'pointer', fontSize: 11, color: P.warn, textDecoration: 'underline', textUnderlineOffset: 3, alignSelf: 'flex-start' } }, 'Rimuovi la chiave GitHub'),
      log.length > 0 && h('div', { style: css(`display:flex;flex-direction:column;gap:4px;margin-top:6px;padding-top:10px;border-top:1px solid ${P.row}`) },
        this.head('ULTIME MODIFICHE · ' + log.length, on && !log[0].undo ? 'ANNULLA L’ULTIMA' : null, () => this.codeUndo(log[0])),
        log.slice(0, 6).map(e => h('div', { key: e.sha, style: css(`display:flex;gap:10px;padding:6px 0;border-bottom:1px solid ${P.row};font-size:11.5px;line-height:1.5`) }, h('span', { style: { color: P.faint, whiteSpace: 'nowrap' } }, relDay(dkey(new Date(e.ts)))), h('span', { style: { flex: 1, color: P.ink } }, e.summary)))));
  }
  /* ───── Conversation history: a scrollable sheet so long answers can be read calmly ───── */
  openChatAuto() { if (!this.state.desk && !this.state.chatOpen && this.state.screen === 'home') this.setState({ chatOpen: true, typing: false }); }
  chatSheet() {
    const s = this.state; if (!s.chatOpen) return null;
    const close = () => { this.chatStick = true; this.setState({ chatOpen: false }); };
    const msgs = arr(s.chat).slice(-40), busy = !!s.chatQ && (s.ph === 'think' || s.ph === 'speak');
    const live = !busy && !!s.text && (s.ph === 'listen' || (s.ph === 'think' && !s.chatQ)), F = `font-family:${SANS}`, status = s.ph === 'think' && !s.chatQ && s.text ? 'Trascrivo' : s.ph === 'think' ? 'Sto pensando' : s.ph === 'speak' ? 'Sta rispondendo' : s.ph === 'listen' ? 'Ti ascolto' : 'In ascolto';
    const mine = (key, t) => h('p', { key, style: css(`margin:0;align-self:flex-end;max-width:82%;text-align:right;${F};font-size:15px;line-height:1.5;color:${P.dim};white-space:pre-line`) }, t);
    const hers = (key, t) => h('p', { key, style: css(`margin:0;align-self:flex-start;max-width:100%;${F};font-weight:300;font-size:17px;line-height:1.6;color:${P.ink};white-space:pre-line`) }, t);
    const day = ts => { const k = dkey(new Date(ts)); return k === todayKey() ? 'Oggi' : cap1(relDay(k)); };
    const rows = []; let lastDay = '';
    msgs.forEach((m, i) => { const d = m.ts ? day(m.ts) : ''; if (d && d !== lastDay) { lastDay = d; rows.push(h('span', { key: 'd' + i, style: css(`align-self:center;${F};font-size:12px;color:${P.mute};padding:6px 0 2px`) }, d)); } rows.push(m.r === 'u' ? mine(i, m.t) : hers(i, m.t)); });
    if (live) rows.push(h('p', { key: 'live', 'aria-live': 'polite', style: css(`margin:0;align-self:flex-end;max-width:82%;text-align:right;font-family:${SANS};font-size:15px;line-height:1.5;color:${P.ink};opacity:.75`) }, s.text, h('span', { style: { animation: 'blink 1.4s steps(1) infinite' } }, ' ▍')));
    if (busy) { rows.push(mine('q', s.chatQ)); rows.push(s.ph === 'think' ? h('span', { key: 'a', style: css(`${F};font-size:17px;color:${P.mute};animation:blink 1.4s steps(1) infinite`) }, '···') : hers('a', this.line())); }
    const scrollRef = el => { if (el && this.chatStick !== false) el.scrollTop = el.scrollHeight; };
    const listening = s.ph === 'listen', send = () => { this.chatStick = true; listening || !s.text.trim() ? this.startVoice() : this.submit(); };
    const panel = Object.assign({ width: '100%', maxWidth: s.desk ? 720 : 'none', height: s.desk ? '88vh' : '100%', display: 'flex', flexDirection: 'column', background: P.deep, overflow: 'hidden', animation: 'fadein .3s backwards' }, s.desk ? { border: `1px solid ${P.line2}`, borderRadius: 18 } : {});
    return h('div', { key: 'chat', style: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 40, background: s.desk ? 'rgba(7,7,5,.7)' : P.deep, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: s.desk ? 20 : 0 }, onClick: close },
      h('div', { onClick: e => e.stopPropagation(), role: 'dialog', 'aria-label': 'Conversazione con VEGA', style: panel },
        h('div', { style: css(`display:flex;justify-content:space-between;align-items:center;padding:calc(env(safe-area-inset-top) + 12px) 12px 0 22px`) },
          h('span', { style: css(`${F};font-size:12px;letter-spacing:.32em;font-weight:500;color:${P.ink}`) }, 'VEGA'),
          h('button', { type: 'button', onClick: close, 'aria-label': 'Chiudi la conversazione', style: { width: 44, height: 44, border: 'none', background: 'none', color: P.dim, fontSize: 18, cursor: 'pointer' } }, '✕')),
        h('div', { style: css('display:flex;flex-direction:column;align-items:center;gap:6px;padding:2px 0 8px;flex:none') },
          h('div', { style: { width: 120, height: 120 } }, h(Core, { key: 'chatcore', size: 120, count: 520, state: CORE_ST[s.ph !== 'idle' ? s.ph : 'idle'], calm: s.calm })),
          h('span', { style: css(`display:flex;align-items:center;gap:7px;${F};font-size:12px;color:${P.mute}`) }, h('span', { style: { width: 6, height: 6, borderRadius: 3, background: P.acc, animation: 'nowpulse 2s ease-in-out infinite' } }), status),
          s.toastOn && s.toast && h('span', { role: 'status', style: css(`${F};font-size:12.5px;line-height:1.5;color:${P.ink};text-align:center;max-width:300px;padding:6px 12px;border:1px solid ${P.line2};border-radius:14px;animation:fadein .25s both`) }, s.toast)),
        h('div', { ref: scrollRef, onScroll: e => { const el = e.currentTarget; this.chatStick = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }, style: css('flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:8px 24px 18px;display:flex;flex-direction:column;gap:18px') },
          !rows.length ? h('p', { style: css(`margin:auto;text-align:center;${F};font-weight:300;font-size:16px;line-height:1.6;color:${P.mute}`) }, 'Chiedimi qualcosa.\nQui resta tutta la conversazione.') : rows),
        h('div', { style: css('padding:0 16px calc(env(safe-area-inset-bottom) + 14px)') },
          h('div', { style: css(`display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.035);border:1px solid ${P.line2};border-radius:28px;padding:6px 6px 6px 20px`) },
            this.inputEl({ fontSize: 16, fontFamily: SANS, fontWeight: 300 }),
            h('button', { type: 'button', onClick: send, 'aria-label': listening ? 'Ferma l’ascolto' : s.text.trim() ? 'Invia' : 'Parla con VEGA', style: { width: 44, height: 44, flex: 'none', borderRadius: 22, border: 'none', background: listening ? P.warn : P.ink, color: P.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' } },
              listening ? h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true }, h('rect', { x: 6, y: 6, width: 12, height: 12, rx: 2, fill: 'currentColor' }))
              : s.text.trim() ? h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'M12 19V5M5 12l7-7 7 7' }))
                : h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', 'aria-hidden': true }, h('rect', { x: 9, y: 3.5, width: 6, height: 11, rx: 3 }), h('path', { d: 'M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3' })))))));
  }

  /* ───── Dashboard: Prossimo passo · Cruscotto del trimestre · Sintesi ───── */
  /* The quarter on show: the current one, or the next one during the last week of a quarter (time to plan it). */
  focusQuarter() {
    const t = today0(), cur = quarterOf(t), left = Math.round((cur.end - t) / 864e5);
    if (left > 7) return Object.assign(cur, { upcoming: false });
    return Object.assign(quarterOf(addDays(cur.end, 1)), { upcoming: true });
  }
  qGoals(key) { return arr((this.state.quarters || {})[key]); }
  setQGoals(key, fn) { this.setState(x => ({ quarters: Object.assign({}, x.quarters || {}, { [key]: fn(arr((x.quarters || {})[key])) }) })); }
  addQGoal(key, t, p) {
    t = cap1(String(t || '').trim()); if (!t) return;
    this.setQGoals(key, g => { const i = g.findIndex(x => normStr(x.t) === normStr(t)); if (i >= 0) { if (p == null) return g; const n = g.slice(); n[i] = Object.assign({}, n[i], { p }); return n; } return [...g, { id: uid(), t, p: p == null ? 0 : p }].slice(0, 8); });
  }
  qStats(Q) {
    const tk = todayKey(), a = dkey(Q.start), b = dkey(Q.end) < tk ? dkey(Q.end) : tk, its = arr(this.state.items).filter(it => it.date && it.date >= a && it.date <= b);
    const sum = m => its.filter(it => it.tipo === 'Misura' && it.metric === m).reduce((s, it) => s + (+it.value || 0), 0);
    const tasks = its.filter(it => it.tipo === 'Attività'), weeks = Math.round((Q.end - Q.start) / 864e5 / 7);
    return { deep: sum('deep'), work: its.filter(it => it.tipo === 'Misura' && it.metric === 'workout').length, done: tasks.filter(t => t.done).length, tasks: tasks.length, spend: its.filter(it => it.tipo === 'Spesa').reduce((s, it) => s + (+it.amount || 0), 0), weeks };
  }
  /* The one thing to do next: an event about to start, then late tasks, today's tasks, later events, the coming days. */
  nextStep() {
    const s = this.state, tk = todayKey(), now = new Date(s.now), nowM = now.getHours() * 60 + now.getMinutes();
    const evT = this.eventsOn(tk).filter(e => timeMin(e.time) > nowM), soon = evT.filter(e => timeMin(e.time) - nowM <= 90);
    const late = this.overdue().sort((x, y) => x.date.localeCompare(y.date)), todo = this.tasksOn(tk).filter(t => !t.done);
    const end = dkey(addDays(today0(), 14)), future = arr(s.items).filter(it => it.date > tk && it.date <= end && (it.tipo === 'Evento' || (it.tipo === 'Attività' && !it.done))).sort((x, y) => (x.date + (x.time || '99')).localeCompare(y.date + (y.time || '99')));
    const seen = new Set(), pool = [...soon, ...late, ...todo, ...evT, ...future].filter(it => !seen.has(it.id) && seen.add(it.id));
    return { main: pool[0] || null, rest: pool.slice(1, 4) };
  }
  whenOf(it) {
    const tk = todayKey(), now = new Date(this.state.now);
    if (it.tipo === 'Attività' && !it.done && it.date < tk) return ['in ritardo · ' + relDay(it.date), P.warn];
    if (it.time) { const d = fromKey(it.date); d.setHours(+it.time.slice(0, 2), +it.time.slice(3, 5)); const m = Math.round((d - now) / 6e4);
      const inn = m < 60 ? m + ' min' : m < 1440 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : Math.round(m / 1440) + ' g';
      return [cap1(relDay(it.date)) + ' alle ' + it.time + (m > 0 ? ' · tra ' + inn : ''), m > 0 && m <= 90 ? P.acc : P.dim]; }
    return [it.date === tk ? 'Da fare oggi' : cap1(relDay(it.date)), P.dim];
  }
  nextPane(phone) {
    const { main, rest } = this.nextStep();
    const body = !main ? this.empty('Niente in sospeso. Dimmi qual è il prossimo passo e lo metto qui.') : [
      h('div', { key: 'm', className: 'row', onClick: () => this.openDetail({ t: 'item', id: main.id }), role: 'button', style: css('cursor:pointer;display:flex;flex-direction:column;gap:6px') },
        h('span', { style: css(`font-size:${phone ? 17 : 18}px;line-height:1.35;color:${P.hi}`) }, main.title),
        (() => { const [w, c] = this.whenOf(main); return h('span', { style: css(`font-size:11px;letter-spacing:.04em;color:${c}`) }, w + (main.area ? ' · ' + main.area.toLowerCase() : '')); })()),
      main.tipo === 'Attività' && h('div', { key: 'b', style: css('display:flex;gap:8px') }, this.btn('FATTO', () => this.toggleTask(main.id), 'pri'), this.btn('APRI', () => this.openDetail({ t: 'item', id: main.id }))),
      rest.length > 0 && h('div', { key: 'r', style: css(`display:flex;flex-direction:column;gap:2px;padding-top:8px;border-top:1px solid ${P.row}`) },
        h('span', { style: css(LBL) }, 'POI'),
        rest.map(it => { const [w, c] = this.whenOf(it); return h('div', { key: it.id, className: 'row', onClick: () => this.openDetail({ t: 'item', id: it.id }), role: 'button', style: css('cursor:pointer;display:flex;justify-content:space-between;gap:10px;padding:5px 0;font-size:11.5px') },
          h('span', { style: css(`color:${P.ink};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`) }, it.title), h('span', { style: css(`color:${c === P.warn ? P.warn : P.mute};white-space:nowrap;font-size:10.5px`) }, w.replace(/ · tra .*/, ''))); }))];
    return this.pane('prossimo passo', null, body, { flex: 'none' }, 'next');
  }
  quarterPane() {
    const s = this.state, Q = this.focusQuarter(), goals = this.qGoals(Q.key), t = today0(), total = Math.round((Q.end - Q.start) / 864e5) + 1;
    const day = Math.round((t - Q.start) / 864e5) + 1, toGo = Math.round((Q.start - t) / 864e5), frac = Q.upcoming ? 0 : Math.min(1, day / total);
    const St = this.qStats(Q), pr = s.profile || {}, val = s.qIn || '';
    const add = () => { if (!val.trim()) return; this.addQGoal(Q.key, val); this.setState({ qIn: '' }); sfx('save'); };
    const goalRow = (g, i) => h('div', { key: g.id, style: css('display:flex;flex-direction:column;gap:6px;padding:4px 0') },
      h('div', { style: css('display:flex;justify-content:space-between;gap:8px;font-size:12px;align-items:baseline') },
        h('span', { style: css(`color:${g.p >= 100 ? P.acc : P.ink}`) }, (g.p >= 100 ? '✓ ' : '') + g.t),
        h('span', { style: css('display:flex;gap:10px;align-items:baseline') }, h('span', { style: css(`color:${P.dim};font-size:11px`) }, (g.p || 0) + '%'),
          h('span', { onClick: () => this.setQGoals(Q.key, gs => gs.filter(x => x.id !== g.id)), role: 'button', 'aria-label': 'Togli obiettivo', style: { cursor: 'pointer', color: P.faint, fontSize: 11 } }, '✕'))),
      h('div', { onClick: e => { const r = e.currentTarget.getBoundingClientRect(), p = Math.max(0, Math.min(100, Math.round((e.clientX - r.left) / r.width * 20) * 5)); this.setQGoals(Q.key, gs => gs.map(x => x.id === g.id ? Object.assign({}, x, { p }) : x)); sfx('tap'); }, role: 'slider', 'aria-label': 'Avanzamento ' + g.t, 'aria-valuenow': g.p || 0, title: 'Tocca per segnare l’avanzamento', style: css(`cursor:pointer;height:10px;display:flex;align-items:center`) },
        h('div', { style: css(`flex:1;height:4px;border-radius:2px;background:${P.row};overflow:hidden`) }, h(Grow, { w: (g.p || 0) + '%', delay: 150 + i * 90, style: { height: '100%', background: P.acc } }))));
    const tgtQ = k => (+pr[k] || 0) * St.weeks, mini = (l, v, tg, f, open) => h('div', { key: l, className: 'tap', onClick: open, role: 'button', style: css(`cursor:pointer;display:flex;flex-direction:column;gap:3px;padding:8px 9px;border:1px solid ${P.row};border-radius:8px`) },
      h('span', { style: css(LBL) }, l), h('span', { style: css(`font:500 18px/1 ${BIG};color:${P.hi}`) }, f(v)), h('span', { style: css(`font-size:9.5px;color:${P.mute}`) }, tg ? 'su ' + f(tg) : ' '));
    return this.pane('cruscotto ' + Q.label, Q.upcoming ? (toGo > 0 ? 'inizia tra ' + toGo + ' g' : 'inizia oggi') : 'giorno ' + day + '/' + total, [
      h('div', { key: 't', style: css(`height:2px;background:${P.row};position:relative;margin:-2px 0 2px`) }, h('div', { style: { position: 'absolute', left: 0, top: 0, bottom: 0, width: frac * 100 + '%', background: P.dim } })),
      h('span', { key: 'gl', style: css(LBL) }, 'OBIETTIVI DEL TRIMESTRE · ' + goals.length),
      goals.length ? h('div', { key: 'g', style: css('display:flex;flex-direction:column;gap:4px') }, goals.map(goalRow)) : h('span', { key: 'g', style: css(`font-size:11px;line-height:1.6;color:${P.mute}`) }, 'Nessun obiettivo ancora. Scrivili qui sotto o chiedili a VEGA, per esempio «obiettivi ' + Q.label.split(' ')[0] + ': tesi, esami, tirocinio».'),
      goals.length < 8 && h('div', { key: 'a', style: css(`display:flex;gap:8px;align-items:center;border-bottom:1px solid ${P.line2};padding-bottom:4px`) },
        h('input', { value: val, onChange: e => this.setState({ qIn: e.target.value }), onKeyDown: e => { if (e.key === 'Enter') add(); }, placeholder: 'Nuovo obiettivo del trimestre', 'aria-label': 'Nuovo obiettivo del trimestre', style: css(`flex:1;min-width:0;background:transparent;border:none;outline:none;color:${P.hi};font-size:12px;padding:6px 0`) }),
        h('span', { onClick: add, role: 'button', style: { cursor: 'pointer', color: val.trim() ? P.acc : P.faint, fontSize: 16, padding: '0 4px' } }, '+')),
      Q.upcoming ? h('span', { key: 'n', style: css(`font-size:10.5px;color:${P.mute}`) }, 'I numeri del trimestre partono il ' + Q.start.getDate() + ' ' + MON[Q.start.getMonth()].toLowerCase() + '.')
        : h('div', { key: 'n', style: css('display:grid;grid-template-columns:1fr 1fr;gap:8px') },
          mini('LAVORO', St.deep, tgtQ('deep'), hrs, () => this.openDetail({ t: 'metric', k: 'deep', w: 0 })),
          mini('ALLENAMENTI', St.work, tgtQ('workouts'), v => String(v), () => this.openDetail({ t: 'metric', k: 'workout', w: 0 })),
          mini('ATTIVITÀ FATTE', St.done, St.tasks, v => String(v), () => this.openDetail({ t: 'tasks' })),
          mini('SPESE', St.spend, tgtQ('budget'), euro, () => this.openDetail({ t: 'metric', k: 'spend', w: 0 })))
    ], { flex: 'none' }, 'quarter');
  }
  summaryPane() {
    const s = this.state, tk = todayKey(), hb = arr(s.habits), day = (s.checks || {})[tk] || {}, n = hb.filter(x => day[x.id]).length, W = this.stats(0);
    const mm = (k, l) => { const a = this.mval(k, W), t = this.mtgt(k), over = (k === 'spend' && a > t) || (k === 'sleep' && a != null && a < t * .9), pct = a == null || !t ? 0 : Math.min(100, Math.round(a / t * 100)), c = over ? P.warn : P.acc;
      return h('div', { key: k, className: 'tap', onClick: () => this.openDetail({ t: 'metric', k, w: 0 }), role: 'button', style: css('cursor:pointer;display:flex;flex-direction:column;gap:5px;padding:4px 0') },
        h('div', { style: css('display:flex;justify-content:space-between;font-size:10.5px;gap:6px') }, h('span', { style: { color: P.dim } }, l), h('span', { style: { color: c } }, this.mfmt(k, a) + ' / ' + this.mfmt(k, t))),
        h('div', { style: css(`height:3px;border-radius:2px;background:${P.row};overflow:hidden`) }, h(Grow, { w: pct + '%', delay: 200, style: { height: '100%', background: c } }))); };
    return this.pane('sintesi', 'sett. ' + isoWeek(new Date()), [
      h('span', { key: 'i', onClick: () => this.go('review'), role: 'button', style: css(`cursor:pointer;font-size:12px;line-height:1.65;color:${P.ink};white-space:pre-line`) }, this.aiInsight() || this.insight(0)),
      h('div', { key: 'm', style: css('display:grid;grid-template-columns:1fr 1fr;gap:6px 14px') }, mm('deep', 'Lavoro'), mm('sleep', 'Sonno'), mm('workout', 'Allenamenti'), mm('spend', 'Spese')),
      hb.length > 0 && h('div', { key: 'h', style: css(`display:flex;flex-direction:column;gap:6px;padding-top:8px;border-top:1px solid ${P.row}`) },
        h('span', { style: css(LBL) }, 'ABITUDINI OGGI · ' + n + '/' + hb.length),
        h('div', { style: css('display:flex;flex-wrap:wrap;gap:6px') }, hb.map(x => h('span', { key: x.id, onClick: () => this.toggleCheck(tk, x.id), role: 'checkbox', 'aria-checked': !!day[x.id], style: css(`cursor:pointer;font-size:10.5px;padding:5px 9px;border-radius:12px;border:1px solid ${day[x.id] ? P.acc : P.line2};color:${day[x.id] ? P.hi : P.dim};background:${day[x.id] ? `rgba(${P.rgb},.12)` : 'transparent'}`) }, (day[x.id] ? '✓ ' : '') + x.name))))
    ], { flex: 'none' }, 'summary');
  }
  aiInsight() { const n = this.state.aiNote; return n && n.day === todayKey() && n.note ? n.note : null; }
  /* Carry out what the AI decided, then say its reply. */
  fromAIRes(text, res, streamed) {
    const saved = [], opened = [], moved = [], tk = todayKey(); let codeReq = null;
    let mem = arr(this.state.memory).slice(), prof = this.state.profile ? Object.assign({}, this.state.profile) : null, memN = 0;
    arr(res.actions).forEach(a => {
      if (!a || typeof a !== 'object') return;
      try {
        if (a.type === 'capture' && a.title) { if (a.tipo === 'Abitudine') this.addHabit(a.title); else saved.push(this.addItem(this.fromAI(a), true)); }
        else if (a.type === 'move' && a.id) { const it = arr(this.state.items).find(i => i.id === a.id); if (it) { const q = {}; if (/^\d{4}-\d\d-\d\d$/.test(a.date || '')) q.date = a.date; if (/^\d\d:\d\d$/.test(a.time || '')) { q.time = a.time; if (it.tipo === 'Attività') q.tipo = 'Evento'; } if (Object.keys(q).length) { this.updItem(a.id, q); moved.push(Object.assign({}, it, q)); } } }
        else if (a.type === 'edit' && a.id && a.title) { if (arr(this.state.items).some(i => i.id === a.id)) this.updItem(a.id, { title: cap1(String(a.title).trim()) }); }
        else if (a.type === 'done' && a.id) { const it = arr(this.state.items).find(i => i.id === a.id); if (it && !it.done) this.updItem(a.id, { done: true }); }
        else if (a.type === 'delete' && a.id) { if (arr(this.state.items).some(i => i.id === a.id)) this.setState(x => ({ items: arr(x.items).filter(i => i.id !== a.id) })); }
        else if (a.type === 'habit' && a.name) this.addHabit(a.name);
        else if (a.type === 'qgoal' && a.title) { const Q = this.focusQuarter(); if (a.remove) this.setQGoals(Q.key, g => g.filter(x => normStr(x.t) !== normStr(String(a.title)))); else this.addQGoal(Q.key, a.title, a.progress == null || isNaN(+a.progress) ? null : Math.max(0, Math.min(100, Math.round(+a.progress)))); }
        else if (a.type === 'check' && a.name) { const hb = arr(this.state.habits).find(x => x.name.toLowerCase() === String(a.name).toLowerCase()) || arr(this.state.habits).find(x => x.name.toLowerCase().includes(String(a.name).toLowerCase())); const c = this.state.checks || {}; if (hb && !(c[tk] && c[tk][hb.id])) this.toggleCheck(tk, hb.id); }
        else if (a.type === 'goal' && prof && ['deep', 'sleep', 'workouts', 'budget'].includes(a.key) && +a.value >= 0) prof[a.key] = +a.value;
        else if (a.type === 'remember' && a.text && !mem.some(m => m.t.toLowerCase() === String(a.text).toLowerCase())) { mem.push({ id: uid(), t: cap1(String(a.text).trim()), ts: Date.now() }); memN++; }
        else if (a.type === 'forget' && a.text) { const q = String(a.text).toLowerCase(); mem = mem.filter(m => !m.t.toLowerCase().includes(q)); }
        else if (a.type === 'open' && a.panel) opened.push(a);
        else if (a.type === 'code' && a.request) codeReq = String(a.request);
      } catch (e) { console.warn('action', a, e); }
    });
    const chat = [...arr(this.state.chat), { r: 'u', t: text, ts: Date.now() }, { r: 'a', t: res.reply, ts: Date.now() }].slice(-40);
    const patch = { chat, memory: mem, chatQ: '' }; if (prof && JSON.stringify(prof) !== JSON.stringify(this.state.profile)) patch.profile = prof;
    this.setState(patch);
    if (saved.length) {
      const p = saved[0], dest = { Evento: 'cal', Attività: 'cal' }[p.tipo] || 'review';
      if (p.date && (p.tipo === 'Evento' || p.tipo === 'Attività')) this.setState({ sel: p.date });
      this.setState(x => ({ absorb: saved.length > 1 ? saved.length + ' voci' : p.title, absN: (x.absN || 0) + 1, flash: dest }));
      saved.forEach(it => this.push([{ t: '✓ ' + it.title.toLowerCase() + ' · ' + DEST[it.tipo], ink: '#cfe06a' }]));
      try { navigator.vibrate && navigator.vibrate([18, 60, 28]); } catch (e) {}
      this.later(() => { sfx('save'); this.setState(x => ({ pulse: (x.pulse || 0) + 1 })); }, 560);
      clearTimeout(this.absT); this.absT = setTimeout(() => this.setState({ absorb: null }), 900);
      clearTimeout(this.flT); this.flT = setTimeout(() => this.setState({ flash: null }), 2600);
      if (this.root && this.state.others.length) { this.sendLive('save', { title: saved.length > 1 ? saved.length + ' voci' : p.title }); this.later(() => this.setState(x => ({ sendN: x.sendN + 1 })), 950); }
    }
    moved.forEach(it => this.push([{ t: '↻ ' + it.title.toLowerCase() + ' · ' + relDay(it.date) + (it.time ? ' ' + it.time : ''), ink: '#cfe06a' }]));
    if (moved.length && !saved.length && moved[0].date) this.setState({ sel: moved[0].date });
    if (memN) this.later(() => this.flashToast('VEGA ha imparato qualcosa su di te'), 1200);
    this.speak(res.reply || 'Fatto.', true, streamed);
    if (codeReq) this.later(() => this.codeStart(codeReq), 1500);
    const o = opened[0];
    if (o) this.later(() => {
      const P = { index: { t: 'index', w: 0 }, habits: { t: 'habits', w: 0 }, tasks: { t: 'tasks' }, notes: { t: 'notes' } }[o.panel] || (METRIC[o.panel] ? { t: 'metric', k: o.panel, w: 0 } : null);
      if (o.panel === 'agenda') { this.go('cal'); if (/^\d{4}-\d\d-\d\d$/.test(o.date || '')) this.pickDay(o.date); }
      else if (P) this.openDetail(P);
    }, 900);
  }
  aiBlock() {
    const s = this.state, cl = s.aiProv === 'claude', key = cl ? s.ak : s.gk, on = !!key, mem = arr(s.memory);
    const model = cl ? AI_MODEL : (s.gName || '').replace('models/', '') || 'Gemini Flash';
    const save = () => { const k = s.akIn.trim(); if (cl && !/^sk-ant-/.test(k)) return this.flashToast('La chiave Claude inizia con sk-ant-'); if (!cl && (k.length < 30 || /[\s\/]/.test(k) || /github|vega/i.test(k))) return this.flashToast('Questa non sembra una chiave Gemini: copiala da Google Cloud → Credenziali → Mostra chiave'); this.saveKey(k); };
    return h('div', { key: 'ai', style: Object.assign({ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', border: `1px solid ${on ? P.dim : P.line2}`, borderRadius: 12 }, this.glass(on ? 'rgba(207,224,106,.04)' : undefined)) }, this.corners(on ? P.acc : undefined),
      this.head('INTELLIGENZA ARTIFICIALE', on ? '● ATTIVA' : null),
      this.seg([['gemini', 'Gemini · gratis'], ['claude', 'Claude · a consumo']], s.aiProv, k => { this.setState({ aiProv: k, akIn: '' }); }),
      s.gk && h('div', { key: 'vg', style: css('display:flex;gap:10px;align-items:flex-start') }, this.box(this.voiceViaGemini(), () => this.setState({ voiceG: !this.voiceViaGemini() }), 'Voce con Gemini'),
        h('span', { style: css(`font-size:11px;line-height:1.5;color:${P.dim}`) }, h('b', { style: { color: P.ink, fontWeight: 500 } }, 'Voce con Gemini'), ' — registra quello che dici e lo fa trascrivere a Gemini. Più affidabile sul telefono, un secondo più lenta.' + (s.voiceG == null ? ' Ora scelta in automatico per questo dispositivo.' : ''))),
      h('div', { key: 'mt', style: css('display:flex;flex-direction:column;gap:8px') },
        h('div', null, this.btn(s.micRun ? 'PROVA IN CORSO…' : 'PROVA IL MICROFONO', () => this.micTest())),
        arr(s.micLog).length > 0 && h('div', { role: 'status', style: css(`display:flex;flex-direction:column;gap:4px;padding:10px 12px;border:1px solid ${P.line2};border-radius:8px;font-size:11px;line-height:1.5`) },
          s.micLog.map((l, i) => h('span', { key: i, style: { color: l.bad ? P.warn : P.ink } }, (l.bad ? '✕ ' : '· ') + l.t)))),
      !cl && h('div', { key: 'fast', style: css('display:flex;gap:10px;align-items:flex-start') }, this.box(s.aiFast, () => this.setState(x => ({ aiFast: !x.aiFast })), 'Modalità veloce'),
        h('span', { style: css(`font-size:11px;line-height:1.5;color:${P.dim}`) }, h('b', { style: { color: P.ink, fontWeight: 500 } }, 'Modalità veloce'), ' — usa Gemini Flash-Lite: risposte più rapide, un po’ meno brillanti nei ragionamenti lunghi.' + (s.aiMs ? ` Ultima risposta in ${fmtN(Math.max(0.1, s.aiMs / 1000), 1)} s.` : ''))),
      h('span', { key: 's', style: css(`font-size:11.5px;line-height:1.6;color:${on ? P.ink : P.dim}`) }, on ? `VEGA ragiona con ${cl ? 'Claude' : 'Gemini'} (${model}): capisce frasi libere, registra più cose insieme, risponde e ricorda. Chiave ${key.slice(0, 6)}…${key.slice(-4)}.` : `Spenta: VEGA usa solo le risposte semplici calcolate sul telefono. Inserisci la tua chiave ${cl ? 'Anthropic' : 'Gemini'} per farla rispondere come un’intelligenza artificiale.`),
      h('div', { key: 'f', style: css('display:flex;gap:8px;align-items:flex-end') },
        this.fld(s.akIn, v => this.setState({ akIn: v }), (on ? 'Nuova chiave ' : 'Chiave ') + (cl ? '(sk-ant-…)' : 'Gemini (AIza…)'), null, { type: 'password', autoComplete: 'off', spellCheck: false, onKeyDown: e => { if (e.key === 'Enter' && s.akIn.trim()) save(); } }),
        this.btn('SALVA', save, 'pri')),
      h('span', { key: 'h', style: css(`font-size:10px;line-height:1.6;color:${P.mute}`) }, cl ? 'La crei su platform.claude.com → API Keys (account Anthropic tuo, a consumo). Resta solo nel tuo database privato e su questi dispositivi. Consiglio: imposta un limite di spesa mensile.'
        : 'Gratis, senza carta: la crei su aistudio.google.com → Get API key. Resta solo nel tuo database privato e su questi dispositivi. Nota: col piano gratuito Google può usare le domande (con i dati che VEGA invia) per migliorare i suoi prodotti. Se finisci la quota del giorno, VEGA risponde da sola.'),
      on && h('div', { key: 't', style: css('display:flex;gap:12px;align-items:center;flex-wrap:wrap') }, this.btn(s.aiTest === 'run' ? 'PROVO…' : 'PROVA LA CHIAVE', () => this.testAI()),
        s.aiTest === 'run' && h('span', { style: css(`font-size:11px;color:${P.dim}`) }, 'Sto chiedendo a Google, può volerci qualche secondo…'),
        s.aiTest === 'ok' && !s.aiErr && h('span', { style: css(`font-size:11.5px;color:${P.acc}`) }, '✓ Funziona' + (s.gName && !cl ? ' · ' + s.gName.replace('models/', '') : ''))),
      s.aiErr && h('span', { key: 'e', style: css(`font-size:10.5px;line-height:1.6;color:${P.warn};word-break:break-word`) }, 'Risposta di Google: ' + s.aiErr),
      on && h('span', { key: 'r', onClick: () => this.saveKey(''), role: 'button', style: { cursor: 'pointer', fontSize: 11, color: P.warn, textDecoration: 'underline', textUnderlineOffset: 3, alignSelf: 'flex-start' } }, 'Rimuovi la chiave'));
  }
  /* Memory: what VEGA keeps about him, closed until opened so it isn't on screen every time. */
  memBlock() {
    const s = this.state, mem = arr(s.memory), open = !!s.memOpen;
    const add = () => { const t = cap1(String(s.memIn || '').trim()); if (!t) return; this.setState(x => ({ memory: [{ id: uid(), t, ts: Date.now(), me: true }, ...arr(x.memory)], memIn: '' })); };
    return h('div', { key: 'mem', style: Object.assign({ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', border: `1px solid ${P.line2}`, borderRadius: 12 }, this.glass()) },
      h('div', { onClick: () => this.setState({ memOpen: !open }), role: 'button', 'aria-expanded': open, style: css('display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer') },
        h('span', { style: css(`font-size:13px;font-weight:500;color:${P.ink}`) }, 'Memoria'),
        h('span', { style: css(`font-size:12px;color:${P.mute}`) }, (mem.length ? mem.length + (mem.length === 1 ? ' ricordo' : ' ricordi') : 'vuota') + (open ? '  ▴' : '  ▾'))),
      !open && h('span', { style: css(`font-size:11.5px;line-height:1.6;color:${P.dim}`) }, 'Quello che VEGA tiene a mente di te per risponderti meglio. Lo usa in silenzio, senza ripetertelo.'),
      open && h('div', { style: css('display:flex;gap:8px;align-items:center') },
        h('input', { value: s.memIn || '', onChange: e => this.setState({ memIn: e.target.value }), onKeyDown: e => { if (e.key === 'Enter') add(); }, placeholder: 'Aggiungi qualcosa da ricordare…', 'aria-label': 'Nuovo ricordo', style: st(`flex:1;min-width:0;background:transparent;border:1px solid ${P.line2};border-radius:8px;padding:9px 11px;font-size:13px;outline:none`, { color: P.ink, fontFamily: SANS }) }),
        this.btn('AGGIUNGI', add)),
      open && (!mem.length ? this.empty(this.aiOn() ? 'Ancora niente. Parlale di te: impara man mano, oppure aggiungi tu.' : 'La memoria si riempie quando l’intelligenza artificiale è attiva, oppure aggiungi tu.') :
        h('div', { style: css('display:flex;flex-direction:column') }, mem.map(m => h('div', { key: m.id, style: css(`display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid ${P.row};font-size:13px;line-height:1.5`) }, h('span', { style: { flex: 1, color: P.ink, fontFamily: SANS } }, m.t),
          h('span', { onClick: () => this.setState(x => ({ memory: arr(x.memory).filter(y => y.id !== m.id) })), role: 'button', 'aria-label': 'Dimentica', style: { cursor: 'pointer', color: P.faint, fontSize: 17, lineHeight: 1 } }, '×'))))),
      open && arr(s.chat).length > 0 && h('span', { onClick: () => { this.setState({ chat: [] }); this.flashToast('Conversazione azzerata, i ricordi restano'); }, role: 'button', style: { cursor: 'pointer', fontSize: 11.5, color: P.dim, textDecoration: 'underline', textUnderlineOffset: 3, alignSelf: 'flex-start' } }, 'Azzera la conversazione (i ricordi restano)'));
  }
  readMs(t) { return Math.max(10000, String(t || '').length * 75); } /* time to read a reply before it fades */
  speak(full, fromAI, instant) {
    if (!fromAI) full = PERSONA[this.state.persona].wrap(full);
    if (this.state.voice && window.speechSynthesis) {
      try { const u = new SpeechSynthesisUtterance(full); u.lang = 'it-IT'; u.rate = 1.02; const v = window.speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('it')); if (v) u.voice = v; u.onboundary = kick; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
    }
    if (instant) { this.setState(x => { const lg = x.log.slice(), i = lg.map(l => l.t).lastIndexOf(full), ln = i >= 0 ? lg.splice(i, 1)[0] : { ts: clock(new Date()), t: full, ink: '#f3f5e2' }; return { log: [...lg, ln].slice(-14), ph: 'idle', lineUntil: Date.now() + this.readMs(full) }; }); return; }
    if (full.length > 170) this.openChatAuto();
    this.setState({ ph: 'speak' }); this.push([{ t: '', ink: '#f3f5e2' }]);
    let i = 0;
    const iv = setInterval(() => {
      i += 2; if (/ /.test(full.slice(i - 2, i)) || i === 2) kick();
      this.setState(x => { const lg = x.log.slice(); lg[lg.length - 1] = { ...lg[lg.length - 1], t: full.slice(0, i) }; return { log: lg }; });
      if (i >= full.length) { clearInterval(iv); this.later(() => this.setState({ ph: 'idle', lineUntil: Date.now() + this.readMs(full) }), 500); }
    }, 26);
    this.timers.push(iv);
  }
  confirm() {
    const p0 = this.state.parsed; if (!p0) return;
    const p = this.addItem(p0, true);
    const dest = { Evento: 'cal', Attività: 'cal', Spesa: 'review', Misura: 'review', Abitudine: 'review', Nota: 'review' }[p.tipo] || null;
    if (p.date && (p.tipo === 'Evento' || p.tipo === 'Attività')) this.setState({ sel: p.date });
    this.setState(x => ({ ph: 'idle', parsed: null, absorb: p.title, absN: (x.absN || 0) + 1, flash: dest, typing: false, text: '' }));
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
  line() {
    const s = this.state, ph = s.ph;
    if (ph === 'idle' && (s.rph || Date.now() < (s.rUntil || 0)) && s.rtext) return s.rtext;
    return ph === 'think' ? (!s.chatQ && s.text ? s.text : '…') : ph === 'listen' ? (s.text || '…') : ((s.log.filter(l => l.t).slice(-1)[0] || { t: '' }).t.replace(/^VEGA › /, ''));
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
    const s = this.state, days = this.weekDays(), tk = todayKey(), ws = fromKey(days[0]);
    const ar = (l, n, a) => h('div', { onClick: () => this.pickDay(dkey(addDays(fromKey(s.sel), n))), role: 'button', 'aria-label': a, style: { cursor: 'pointer', width: 34, height: 30, borderRadius: 7, border: `1px solid ${P.line2}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: P.ink, fontSize: 15, userSelect: 'none' } }, l);
    return h('div', { style: css('display:flex;flex-direction:column;gap:10px') },
      h('div', { style: css('display:flex;justify-content:space-between;align-items:center;gap:8px') }, ar('‹', -7, 'Settimana precedente'),
        h('span', { style: css(LBL + ';text-align:center') }, weekLabel(ws).toUpperCase() + ' · SETT. ' + isoWeek(ws),
          !days.includes(tk) && h('span', { onClick: () => this.pickDay(tk), role: 'button', style: { cursor: 'pointer', color: P.acc, marginLeft: 10 } }, '· OGGI')),
        ar('›', 7, 'Settimana successiva')),
      h('div', { style: css('display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px') },
        days.map(k => {
          const on = k === s.sel, d = fromKey(k), isT = k === tk, n = this.eventsOn(k).length + this.tasksOn(k).filter(t => !t.done).length;
          return h('div', { key: k, onClick: () => this.pickDay(k), role: 'button', 'aria-pressed': on, 'aria-label': longDay(k), style: st('cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px;padding:9px 0;border-radius:8px;transition:all .2s', { border: `1px solid ${on ? P.ink : isT ? P.acc : P.line}`, background: on ? P.ink : 'transparent' }) },
            h('span', { style: st('font-size:8.5px;letter-spacing:.14em', { color: on ? '#4a4d33' : isT ? P.acc : '#7e8166' }) }, DOW[d.getDay()]),
            h('span', { style: st(`font:500 20px/1 ${BIG}`, { color: on ? P.bg : P.ink }) }, d.getDate()),
            h('span', { style: { display: 'flex', gap: 2, height: 3 } }, Array.from({ length: Math.min(3, n) }, (_, j) => h('span', { key: j, style: { width: 3, height: 3, borderRadius: 2, background: on ? P.bg : P.acc } }))));
        })));
  }
  loadStream(height) {
    const s = this.state, days = this.weekDays(), load = days.map(k => this.eventsOn(k).length + this.tasksOn(k).length);
    return h(Stream, { key: 'load', data: load.map(v => v + .2), hi: days.indexOf(s.sel), labels: DOW7, fmt: v => Math.round(v - .2) + (Math.round(v - .2) === 1 ? ' impegno' : ' impegni'), height, calm: s.calm });
  }
  /* Agenda of the chosen day: timeline of appointments, tasks, habits, quick add. */
  agendaList() {
    const s = this.state, k = s.sel, tk = todayKey(), today = k === tk, agenda = this.eventsOn(k), ROW = 66, hb = arr(s.habits);
    const d = new Date(s.now), nowM = d.getHours() * 60 + d.getMinutes(), ts = agenda.map(e => timeMin(e.time));
    let nextI = -1, nowY = null;
    if (today && agenda.length) {
      nextI = ts.findIndex(t => t == null || t > nowM); if (nextI === -1) nextI = agenda.length;
      const c = i => i * ROW + ROW / 2;
      if (nextI === 0) nowY = 4;
      else if (nextI >= agenda.length || ts[nextI] == null) nowY = Math.min(agenda.length * ROW - 4, c(nextI - 1) + ROW / 2);
      else { const a = ts[nextI - 1], b = ts[nextI]; nowY = c(nextI - 1) + Math.max(0, Math.min(1, (nowM - a) / Math.max(1, b - a))) * ROW; }
    }
    const RAIL = 58, tasks = this.tasksOn(k).sort((a, b) => (a.done - b.done) || (a.time || '99').localeCompare(b.time || '99')), late = today ? this.overdue() : [];
    const q = s.qadd || '', add = () => { if (q.trim()) { this.quickAdd(q, k); this.setState({ qadd: '' }); } };
    return h('div', { key: 'list' + k, style: css('display:flex;flex-direction:column;gap:22px') },
      h('div', { style: css('display:flex;flex-direction:column') },
        h('div', { style: css(`font-size:9px;letter-spacing:.2em;color:${P.acc};padding-bottom:12px;border-bottom:1px solid ${P.line}`) }, h(Decode, { text: (today ? 'OGGI · ' : relDay(k) === 'domani' ? 'DOMANI · ' : relDay(k) === 'ieri' ? 'IERI · ' : '') + longDay(k).toUpperCase() })),
        agenda.length > 0 && h('div', { style: { position: 'relative', marginTop: 6, height: agenda.length * ROW } },
          h('div', { 'aria-hidden': true, style: { position: 'absolute', left: RAIL, top: 0, bottom: 0, width: 1, background: `linear-gradient(rgba(${P.rgb},.05), ${P.line2} 12%, ${P.line2} 88%, rgba(${P.rgb},.05))` } }),
          nowY != null && h('div', { 'aria-hidden': true, style: { position: 'absolute', left: RAIL, top: 0, width: 1, height: nowY, background: `rgba(${P.rgb},.55)`, boxShadow: `0 0 8px rgba(${P.rgb},.6)`, transition: 'height .8s' } }),
          agenda.map((e, i) => {
            const past = today ? i < nextI : k < tk, next = today && i === nextI;
            return h('div', { key: e.id, className: 'row', onClick: () => this.openDetail({ t: 'item', id: e.id }), role: 'button', style: st('cursor:pointer;position:absolute;left:0;right:0;display:grid;grid-template-columns:46px 24px 1fr auto;align-items:center;transition:opacity .4s', Object.assign({ top: i * ROW, height: ROW, opacity: past ? .42 : 1 }, rise(i))) },
              h('span', { style: { fontSize: 11, color: next ? P.acc : '#7e8166' } }, e.time),
              h('span', { style: { justifySelf: 'center', marginLeft: 1, width: next ? 9 : 7, height: next ? 9 : 7, borderRadius: '50%', boxSizing: 'border-box', border: `1.5px solid ${past ? P.faint : P.acc}`, background: next ? P.acc : past ? P.faint : P.bg, boxShadow: next ? `0 0 10px ${P.acc}` : 'none', animation: next ? 'nowpulse 2s ease-in-out infinite' : 'none', position: 'relative', zIndex: 1 } }),
              h('div', { style: css('display:flex;flex-direction:column;gap:3px;padding-left:10px;min-width:0') }, h('span', { style: st('font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', { color: next ? P.hi : P.ink }) }, e.title),
                h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, next && ts[i] != null ? `${(e.area || '').toLowerCase()} · tra ${ts[i] - nowM >= 60 ? Math.floor((ts[i] - nowM) / 60) + ' h ' : ''}${(ts[i] - nowM) % 60} min` : (e.area || '').toLowerCase())),
              h('span', { style: st('font-size:15px;padding:0 4px', { color: P.faint }) }, '›'));
          }),
          nowY != null && h('div', { 'aria-label': 'Adesso ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()), style: { position: 'absolute', left: 0, right: 0, top: nowY, height: 0, transition: 'top .8s', zIndex: 2, pointerEvents: 'none' } },
            h('span', { style: { position: 'absolute', left: 0, top: -7, fontSize: 9, letterSpacing: '.08em', color: P.hi, background: P.deep, padding: '1px 3px 1px 0' } }, pad2(d.getHours()) + ':' + pad2(d.getMinutes())),
            h('span', { style: { position: 'absolute', left: RAIL - 4, top: -4, width: 9, height: 9, borderRadius: '50%', background: P.hi, boxShadow: `0 0 12px ${P.acc}, 0 0 3px ${P.hi}` } }),
            h('span', { style: { position: 'absolute', left: RAIL + 8, right: 0, top: 0, height: 1, background: `linear-gradient(90deg, ${P.acc}, rgba(${P.rgb},0))` } }),
            h('span', { style: { position: 'absolute', right: 0, top: -12, fontSize: 8, letterSpacing: '.2em', color: P.acc } }, 'ADESSO'))),
        !agenda.length && this.empty('Nessun appuntamento. Blocco libero.')),
      (tasks.length > 0 || late.length > 0) && h('div', { style: css('display:flex;flex-direction:column') }, this.head('ATTIVITÀ', `${tasks.filter(t => t.done).length}/${tasks.length}`),
        [...late.map(t => [t, true]), ...tasks.map(t => [t, false])].map(([t, isLate], i) => h('div', { key: t.id, className: 'row', onClick: () => this.openDetail({ t: 'item', id: t.id }), role: 'button', style: st(`cursor:pointer;display:flex;gap:12px;align-items:center;padding:11px 0;border-bottom:1px solid ${P.row}`, rise(i)) },
          this.box(t.done, () => this.toggleTask(t.id), 'Fatta'),
          h('span', { style: st('flex:1;min-width:0;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', { color: t.done ? P.mute : P.ink, textDecoration: t.done ? 'line-through' : 'none' }) }, t.title),
          h('span', { style: st('font-size:10px', { color: isLate ? P.warn : P.mute }) }, isLate ? 'in ritardo · ' + relDay(t.date) : t.time || '')))),
      hb.length > 0 && k <= tk && h('div', { style: css('display:flex;flex-direction:column;gap:10px') }, this.head('ABITUDINI · ' + relDay(k).toUpperCase(), `${hb.filter(x => (s.checks || {})[k] && s.checks[k][x.id]).length}/${hb.length}`),
        h('div', { style: css('display:flex;flex-wrap:wrap;gap:6px') }, hb.map(x => this.chip(((s.checks || {})[k] && s.checks[k][x.id] ? '✓ ' : '') + x.name, !!((s.checks || {})[k] && s.checks[k][x.id]), () => this.toggleCheck(k, x.id), x.id)))),
      h('div', { style: css(`display:flex;gap:8px;align-items:flex-end`) },
        this.fld(q, v => this.setState({ qadd: v }), `Aggiungi a ${relDay(k)}: «riunione alle 15»…`, null, { enterKeyHint: 'done', onKeyDown: e => { if (e.key === 'Enter') add(); } }), this.btn('+', add, 'pri', { padding: '10px 16px', fontSize: 14 })));
  }

  /* ───── review ───── */
  indexBlock(big) {
    const W = this.stats(0), W0 = this.stats(-1), dl = W.index != null && W0.index != null ? W.index - W0.index : null;
    return h('div', { style: css('display:flex;justify-content:space-between;align-items:flex-end') },
      h('div', { style: css('display:flex;flex-direction:column;gap:4px') }, h('span', { style: css(`font-size:9px;letter-spacing:.2em;color:${P.mute}`) }, 'REVISIONE SETTIMANALE'), h('span', { style: st(`font:500 44px/1 ${BIG};letter-spacing:.06em;color:${P.hi}`, big ? { fontSize: 56 } : {}) }, 'SETT. ' + isoWeek(new Date()))),
      h('div', { style: css('display:flex;flex-direction:column;align-items:flex-end;gap:2px') }, W.index == null ? h('span', { style: st(`font:500 52px/1 ${BIG};color:${P.faint}`, big ? { fontSize: 72 } : {}) }, '—') : h(CountUp, { value: W.index, style: st(`font:500 52px/1 ${BIG};color:${P.hi}`, big ? { fontSize: 72 } : {}) }),
        h('span', { style: st('font-size:10px', { color: dl == null ? P.mute : dl >= 0 ? P.acc : P.warn }) }, dl == null ? (W.index == null ? 'servono dati' : 'indice · tocca') : `${dl >= 0 ? '▲' : '▼'} ${Math.abs(dl)} vs sett. ${isoWeek(W0.ws)}`)));
  }
  vegaNote(text) {
    return h('div', { style: Object.assign(css(`position:relative;font-size:13px;line-height:1.65;color:${P.ink};text-wrap:pretty;padding:14px 16px;border:1px solid ${P.line2};border-radius:10px`), this.glass('rgba(207,224,106,.035)')) }, this.corners(P.acc),
      h('span', { style: css(`display:block;font-size:8.5px;letter-spacing:.2em;color:${P.acc};margin-bottom:6px`) }, 'VEGA'), text || this.aiInsight() || this.insight(0));
  }
  vsRows() {
    const W = this.stats(0), W0 = this.stats(-1), wk = isoWeek(new Date()), pk = isoWeek(W0.ws);
    const pv = (k, v) => k === 'habits' ? v : this.mval(k, W0) == null ? null : v;
    const rows = [['deep', 'Lavoro', W.S.deep, pv('deep', W0.S.deep), hrs, 1], ['workout', 'Allenamenti', W.S.work, pv('workout', W0.S.work), String, 1], ['sleep', 'Sonno medio', W.sleepAvg, W0.sleepAvg, hrs, 1], ['spend', 'Spese', W.S.spend, pv('spend', W0.S.spend), euro, 0], ['habits', 'Abitudini', W.sc.habits, W0.sc.habits, v => v + '%', 1]];
    return h('div', { style: css('display:flex;flex-direction:column') },
      h('div', { style: css(`display:grid;grid-template-columns:1fr 64px 64px 18px;gap:8px;font-size:8.5px;letter-spacing:.16em;color:${P.mute};padding-bottom:8px;border-bottom:1px solid ${P.line}`) }, h('span', null, 'VS TE STESSO'), h('span', { style: { textAlign: 'right' } }, 'S' + wk), h('span', { style: { textAlign: 'right' } }, 'S' + pk), h('span')),
      rows.map(([k, l, a, b, f, upGood], i) => {
        const has = a != null && b != null && (a || b), up = has ? (upGood ? a >= b : a <= b) : null, c = up == null ? P.faint : up ? P.acc : P.warn, m = Math.max(a || 0, b || 0) || 1;
        return h('div', { key: k, className: 'row', onClick: () => this.openDetail(AREA_OPEN(k, 0)), role: 'button', style: st(`cursor:pointer;padding:10px 0 8px;border-bottom:1px solid ${P.row};display:flex;flex-direction:column;gap:6px`, rise(i)) },
          h('div', { style: css('display:grid;grid-template-columns:1fr 64px 64px 18px;gap:8px;font-size:12px;align-items:baseline') },
            h('span', { style: { color: '#c9cdb0' } }, l), h('span', { style: { textAlign: 'right', color: P.hi } }, a == null ? '—' : f(a)), h('span', { style: { textAlign: 'right', color: P.mute } }, b == null ? '—' : f(b)), h('span', { style: { textAlign: 'right', color: c } }, up == null ? '·' : (a === b ? '=' : (a > b ? '▲' : '▼')))),
          h('div', { style: css('display:flex;flex-direction:column;gap:2px') },
            h(Grow, { w: `${(a || 0) / m * 100}%`, delay: i * 80, style: { height: 2, background: c } }),
            h(Grow, { w: `${(b || 0) / m * 100}%`, delay: i * 80 + 120, style: { height: 2, background: P.line2 } })));
      }));
  }
  targetRows() {
    const W = this.stats(0);
    return h('div', { style: css('display:flex;flex-direction:column;gap:6px') },
      [['deep', 'Lavoro concentrato'], ['sleep', 'Sonno medio'], ['workout', 'Allenamenti'], ['spend', 'Spese']].map(([k, l], i) => {
        const a = this.mval(k, W), t = this.mtgt(k), over = (k === 'spend' && a > t) || (k === 'sleep' && a != null && a < t * .9), pct = a == null || !t ? 0 : Math.min(100, Math.round(a / t * 100)), c = over ? P.warn : P.acc;
        return h('div', { key: k, className: 'row', onClick: () => this.openDetail({ t: 'metric', k, w: 0 }), role: 'button', style: css('cursor:pointer;display:flex;flex-direction:column;gap:7px;padding:7px 0') },
          h('div', { style: css('display:flex;justify-content:space-between;font-size:11.5px') }, h('span', { style: { color: '#c9cdb0' } }, l), h('span', { style: { color: c } }, `${this.mfmt(k, a)} / ${this.mfmt(k, t)}`)),
          h('div', { style: css(`height:1px;background:${P.line};position:relative`) }, h(Grow, { w: pct + '%', delay: 200 + i * 120, style: { position: 'absolute', left: 0, top: -1, height: 3, background: c, boxShadow: `0 0 8px ${c}` } })));
      }));
  }

  /* ───── settings ───── */
  settingsBody() {
    const s = this.state, pr = s.profile || {};
    const tog = (key, label, sub) => h('div', { key, onClick: () => { if (key === 'sound') SFX.on = true; sfx('click'); this.setState(x => ({ [key]: !x[key] })); }, role: 'switch', 'aria-checked': !!s[key], style: css(`cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-bottom:1px solid ${P.row}`) },
      h('div', { style: css('display:flex;flex-direction:column;gap:3px') }, h('span', { style: css(`font-size:12.5px;color:${P.ink}`) }, label), h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, sub)),
      h('div', { style: st('width:36px;height:20px;border-radius:10px;position:relative;transition:background .2s;flex:none', { background: s[key] ? P.acc : P.line2 }) },
        h('div', { style: st(`position:absolute;top:2px;width:16px;height:16px;border-radius:8px;background:${P.bg};transition:left .2s`, { left: s[key] ? 18 : 2 }) })));
    return [
      this.accountBlock(),
      this.aiBlock(),
      this.memBlock(),
      this.codeBlock(),
      this.tapCard('pf', () => this.openDetail({ t: 'profile' }), [
        h('div', { key: 'h' }, this.head('PROFILO', 'MODIFICA ›')),
        h('span', { key: 'n', style: css(`font:500 30px/1 ${BIG};color:${P.hi}`) }, (pr.name || '—').toUpperCase()),
        h('span', { key: 'g', style: css(`font-size:10.5px;line-height:1.6;color:${P.dim}`) }, `${fmtN(pr.deep || 0)}h di lavoro · ${fmtN(pr.sleep || 0)}h di sonno · ${pr.workouts || 0} allenamenti · ${euro(pr.budget || 0)} a settimana`),
      ], { display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px' }),
      this.tapCard('hb', () => this.openDetail({ t: 'habits', w: 0 }), [h('div', { key: 'h' }, this.head('ABITUDINI', 'GESTISCI ›')), h('span', { key: 'n', style: css(`font-size:12px;line-height:1.6;color:${P.ink}`) }, arr(s.habits).map(x => x.name).join(' · ') || 'Nessuna abitudine')], { display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px' }),
      h('div', { key: 'core', style: Object.assign(css(`position:relative;display:flex;align-items:center;gap:16px;padding:6px 14px 6px 0;border:1px solid ${P.line2};border-radius:12px`), this.glass()) }, this.corners(),
        h('div', { style: { width: 130, height: 130, flex: 'none' } }, h(Core, { key: 'set', size: 130, count: 650, state: s.voice ? 'listening' : 'idle', calm: s.calm })),
        h('div', { style: css('display:flex;flex-direction:column;gap:4px') },
          h('span', { style: css(`font:500 26px/1 ${BIG};color:${P.hi}`) }, PERSONA[s.persona].label.toUpperCase()),
          h('span', { style: css(`font-size:10.5px;line-height:1.5;color:${P.dim}`) }, PERSONA[s.persona].hint),
          h('span', { style: css(`font-size:9px;letter-spacing:.16em;color:${P.mute}`) }, `${arr(s.items).length} VOCI · ${s.calm ? 'CALMO' : 'ATTIVO'}`))),
      !IS_PHONE && h('div', { key: 'v', style: css('display:flex;flex-direction:column;gap:10px') },
        h('span', { style: css(LBL) }, 'VISTA'),
        this.seg([['auto', 'Automatica'], ['desk', 'Cruscotto'], ['phone', 'Telefono']], s.view, k => this.setState({ view: k, desk: isDesk(k) })),
        h('span', { style: css(`font-size:10.5px;color:${P.mute}`) }, s.view === 'auto' ? 'Cruscotto quando la finestra è larga, telefono quando è stretta.' : s.view === 'desk' ? 'Sempre il cruscotto con i grafici.' : 'Sempre la vista telefono con il nucleo.')),
      this.colorBlock(),
      this.themeBlock(),
      h('div', { key: 'p', style: css('display:flex;flex-direction:column;gap:10px') }, h('span', { style: css(LBL) }, 'PERSONALITÀ'), this.seg(Object.entries(PERSONA).map(([k, p]) => [k, p.label]), s.persona, k => this.setState({ persona: k }))),
      h('div', { key: 't', style: css('display:flex;flex-direction:column') },
        h('span', { style: css(LBL + ';padding-bottom:6px') }, 'COMPORTAMENTO'),
        tog('voice', 'Risposte vocali', 'VEGA legge ad alta voce le risposte'), tog('briefing', 'Briefing', 'All’apertura VEGA ti dice il prossimo impegno e le attività aperte'), tog('calm', 'Movimento calmo', 'Nucleo e grafici più lenti'), tog('sound', 'Suoni', 'Piccoli suoni quando tocchi, salvi o cambi sezione'), FB && tog('mirror', 'Dispositivi a specchio', 'Telefono e PC cambiano sezione e aprono gli stessi pannelli insieme')),
      h('div', { key: 'a', style: css('display:flex;flex-direction:column;gap:4px;font-size:11px') },
        h('div', { onClick: () => s.wipeArm ? this.wipe() : this.setState({ wipeArm: true }), role: 'button', style: st('cursor:pointer;text-decoration:underline;text-underline-offset:3px;padding:6px 0', { color: P.warn, fontWeight: s.wipeArm ? 600 : 400 }) }, s.wipeArm ? 'Tocca di nuovo: cancella tutto, anche sull’altro dispositivo' : 'Cancella tutti i dati e ricomincia')),
    ];
  }

  /* ───── phone screens ───── */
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
    const s = this.state, su = s.su || SU0(), step = s.step || 0, N = 4, coreS = Math.round(Math.max(120, Math.min(220, Math.min(s.vw, 430) - 120, s.vh * .22)));
    const set = o => this.setState(x => ({ su: Object.assign({}, x.su || SU0(), o) }));
    const name = (su.name || '').trim();
    const next = () => { if (step === 0 && !name) return this.flashToast('Scrivi il tuo nome'); sfx('click'); if (step < N - 1) this.setState({ step: step + 1 }); else this.finishSetup(); };
    const T = t => h('span', { key: 't', style: css(`font:500 38px/1.02 ${BIG};letter-spacing:.02em;color:${P.hi}`) }, h(Decode, { text: t })), S = t => h('span', { key: 's', style: css(`font-size:12.5px;line-height:1.6;color:${P.dim}`) }, t);
    const addCustom = () => { const n = cap1((su.custom || '').trim()); if (n && !su.habits.includes(n)) set({ habits: [...su.habits, n], custom: '' }); };
    const sugg = [...HABIT_SUGGEST, ...su.habits.filter(x => !HABIT_SUGGEST.includes(x))];
    return h('div', { style: st('position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;overflow-y:auto', { padding: 'calc(env(safe-area-inset-top) + 16px) 24px calc(env(safe-area-inset-bottom) + 20px)' }) },
      h('div', { style: css(`display:flex;justify-content:space-between;font-size:9px;letter-spacing:.22em;color:${P.mute}`) }, h('span', null, 'VEGA · CONFIGURAZIONE'), h('span', null, `0${step + 1} / 0${N}`)),
      h('div', { style: { alignSelf: 'center', marginTop: 4, flex: 'none', width: coreS, height: coreS } }, h(Core, { key: 'onb', size: coreS, count: 800, state: ['idle', 'listening', 'working', 'speaking'][step], calm: s.calm, pulse: su.habits.length })),
      h('div', { key: 'st' + step, style: { display: 'flex', flexDirection: 'column', gap: 14, marginTop: 6, animation: 'rise .45s both' } },
        step === 0 && [T('CIAO. SONO VEGA.'), S('Si parte da zero: nessun dato di prova. Due minuti per conoscerti e poi tengo il conto di tutto quello che mi dici. Come ti chiami?'),
          h('div', { key: 'f' }, this.fld(su.name, v => set({ name: v }), 'Il tuo nome', { fontSize: 24, padding: '12px 2px' }, { autoComplete: 'given-name', enterKeyHint: 'next', onKeyDown: e => { if (e.key === 'Enter') next(); } }))],
        step === 1 && [T(`OBIETTIVI${name ? ', ' + name.toUpperCase() : ''}`), S('Ogni settimana ti misuro contro questi numeri e contro te stesso della settimana prima. Puoi cambiarli quando vuoi.'),
          h('div', { key: 'g', style: css('display:flex;flex-direction:column;gap:6px') }, TGT.map(([k, l, u, d, mn, mx, f]) => this.stepper(k, l, u, f(su[k]), () => set({ [k]: Math.max(mn, Math.round((su[k] - d) * 10) / 10) }), () => set({ [k]: Math.min(mx, Math.round((su[k] + d) * 10) / 10) }))))],
        step === 2 && [T('ABITUDINI'), S('Cosa vuoi fare ogni giorno? Le spunti dall’agenda e VEGA conta le serie. Puoi anche saltare.'),
          h('div', { key: 'c', style: css('display:flex;flex-wrap:wrap;gap:6px') }, sugg.map(x => this.chip(x, su.habits.some(y => normStr(y) === normStr(x)), () => set({ habits: su.habits.some(y => normStr(y) === normStr(x)) ? su.habits.filter(y => normStr(y) !== normStr(x)) : [...su.habits, x] })))),
          h('div', { key: 'a', style: css('display:flex;gap:8px;align-items:flex-end') }, this.fld(su.custom, v => set({ custom: v }), 'Un’altra abitudine…', null, { enterKeyHint: 'done', onKeyDown: e => { if (e.key === 'Enter') addCustom(); } }), this.btn('AGGIUNGI', addCustom))],
        step === 3 && [T(`PRONTO${name ? ', ' + name.toUpperCase() : ''}.`), S('Tocca il nucleo e parla, oppure scrivi. Capisco da solo dove mettere le cose:'),
          h('div', { key: 'x', style: css('display:flex;flex-direction:column;gap:6px') }, [['«Dentista venerdì alle 10»', 'agenda'], ['«Pranzo 12 euro»', 'spese'], ['«Ho dormito 7 ore»', 'sonno'], ['«2 ore di studio»', 'lavoro concentrato'], ['«Palestra fatta»', 'allenamenti'], ['«Chiamare Marco domani»', 'attività'], ['«Quanto ho speso questa settimana?»', 'domanda']].map(([a, b], i) =>
            h('div', { key: a, style: st(`display:flex;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:8px;border:1px solid ${P.line2};font-size:12px`, rise(i)) }, h('span', { style: { color: P.ink } }, a), h('span', { style: { color: P.acc, fontSize: 9, letterSpacing: '.14em', textTransform: 'uppercase', alignSelf: 'center', whiteSpace: 'nowrap' } }, '→ ' + b))))]),
      h('div', { style: css('margin-top:auto;padding-top:20px;display:flex;flex-direction:column;gap:12px') },
        h('div', { style: css('display:flex;gap:8px') },
          step > 0 && this.btn('INDIETRO', () => this.setState({ step: step - 1 }), null, { flex: '0 0 auto', padding: '15px 16px' }),
          h('div', { className: 'press', onClick: next, role: 'button', style: st(`flex:1;cursor:pointer;text-align:center;padding:15px;border-radius:10px;font-size:13px;font-weight:600;letter-spacing:.06em;user-select:none;transition:all .2s`, { background: step === 0 && !name ? P.line2 : P.ink, color: step === 0 && !name ? P.mute : P.bg }) }, step === N - 1 ? 'Inizia' : step === 2 && !su.habits.length ? 'Salta' : 'Continua')),
        h('div', { style: css('display:flex;justify-content:center;gap:6px') }, Array.from({ length: N }, (_, i) => h('div', { key: i, style: st('height:3px;border-radius:2px;transition:all .3s', { width: i === step ? 22 : 8, background: i === step ? P.acc : '#3a3d26' }) })))));
  }
  renderHome() {
    const s = this.state, ph = s.ph, coreS = Math.round(Math.min(560, s.vw * 1.25, s.vh * .64));
    const typing = !!s.typing && ph !== 'confirm', showLine = !s.typing && ph !== 'confirm' && !s.absorb && this.lineOn();
    /* the core sits in the middle of the free space; words appear below it only while VEGA is talking */
    const areaTop = 40, areaBot = s.vh - 64, coreY = (areaTop + areaBot) / 2, boxY = areaBot - 34 - 65;
    return h('div', { style: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' } },
      h('div', { style: st(`position:absolute;left:0;right:0;text-align:center;font-size:8.5px;letter-spacing:.26em;color:${P.mute}`, { top: `calc(${TOP} + 14px)` }) }, h(Decode, { text: statLabel(ph), dur: 450 })),
      h('div', { style: { position: 'absolute', left: 0, right: 0, top: TOP, bottom: BOT, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 24 } },
        h('div', { onClick: () => this.startVoice(), role: 'button', 'aria-label': 'Parla con VEGA', style: { cursor: 'pointer', flex: 'none', width: coreS, height: coreS, WebkitTapHighlightColor: 'transparent' } },
          h(Core, { key: 'home', size: coreS, count: 1500, interactive: true, intro: true, onLink: this.linkFn || (this.linkFn = (k, v) => this.link(k, v)), send: s.sendN, beat: s.beat && s.beat.n, state: CORE_ST[ph !== 'idle' ? ph : (s.rph || 'idle')], calm: s.calm, pulse: s.pulse }))),
      this.beatEls(coreY + coreS * .2, Math.max(20, boxY - coreY - coreS * .2 - 10), { top: boxY }),
      h('div', { style: st('position:absolute;left:0;right:0;padding:0 32px;height:130px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;pointer-events:none', { bottom: `calc(${BOT} + 34px)` }) },
        this.absorbEl(-(boxY - coreY), 30),
        showLine && h('span', { key: 'line' + s.absN, onClick: () => this.setState({ chatOpen: true }), style: st('font-size:13px;line-height:1.65;text-wrap:balance;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;pointer-events:auto;cursor:pointer;transition:color .3s;animation:rise .5s both;text-shadow:0 0 12px #070705,0 0 4px #070705', { color: ph === 'listen' ? P.dim : P.ink }) }, this.line()),
        typing && h('div', { style: { pointerEvents: 'auto', width: '100%' } }, this.inputEl({ fontSize: 16, textAlign: 'center' })),
        ph === 'confirm' && h('div', { style: { pointerEvents: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textShadow: '0 0 12px #070705' } }, this.confirmBlock())),
      !typing && ph !== 'confirm' && h('div', { onClick: () => this.setState({ chatOpen: true }), role: 'button', 'aria-label': 'Storico della conversazione', style: st('position:absolute;left:14px;cursor:pointer;padding:12px;font-size:9px;letter-spacing:.2em;line-height:1;-webkit-tap-highlight-color:transparent', { bottom: `calc(${BOT} + 6px)`, color: P.faint }) }, 'STORICO'),
      !typing && ph !== 'confirm' && h('div', { onClick: () => this.openType(), role: 'button', 'aria-label': 'Scrivi a VEGA', style: st('position:absolute;right:14px;cursor:pointer;padding:12px;font-size:15px;line-height:1;-webkit-tap-highlight-color:transparent', { bottom: `calc(${BOT} + 4px)`, color: P.faint }) }, '⌨'));
  }

  phoneScroll(children) {
    return h('div', { style: st('position:absolute;left:0;right:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 24px 24px;display:flex;flex-direction:column;gap:22px', { top: TOP, bottom: BOT }) }, children);
  }
  renderCal() {
    const s = this.state, d = fromKey(s.sel);
    return this.phoneScroll([
      h('div', { key: 'h', style: css('display:flex;justify-content:space-between;align-items:baseline') }, h('span', { style: css(`font:500 44px/1 ${BIG};letter-spacing:.06em;color:${P.hi}`) }, h(Decode, { text: MON[d.getMonth()].toUpperCase() })), h('span', { style: css(`font-size:9px;letter-spacing:.2em;color:${P.mute}`) }, String(d.getFullYear()))),
      h('div', { key: 'w' }, this.weekStrip()),
      this.card('s', h('div', { style: css(LBL + ';padding:0 12px') }, 'CARICO SETTIMANA'), this.loadStream(100)),
      h('div', { key: 'l' }, this.agendaList()),
    ]);
  }
  renderReview() {
    return this.phoneScroll([
      this.nextPane(true),
      this.quarterPane(),
      this.tapCard('i', () => this.openDetail({ t: 'index', w: 0 }), [h('div', { key: 'b' }, this.indexBlock()), h('div', { key: 't', style: { marginTop: 14 } }, this.indexTrend(96))], { padding: '14px 14px 10px', background: 'transparent', backdropFilter: 'none', WebkitBackdropFilter: 'none', border: 'none' }),
      h('div', { key: 'n' }, this.vegaNote()),
      this.metricGrid(),
      this.habitsCard(),
      this.tasksCard(),
      this.radarCard(),
      h('div', { key: 'v' }, this.vsRows()),
    ]);
  }

  /* ───── desktop panes ───── */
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
      this.detailEl(),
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
        h('span', { style: css(LBL + ';color:' + P.dim) }, h('span', { style: { color: P.acc } }, '● '), h(Decode, { text: cap1(title) })), right != null && h('span', { style: css(LBL) }, right)),
      h('div', { style: css('padding:12px 14px;display:flex;flex-direction:column;gap:12px;flex:1;min-height:0;overflow:auto') }, body));
  }
  deskHeader() {
    const s = this.state, nav = [['home', 'NUCLEO'], ['cal', 'AGENDA'], ['review', 'REVIEW'], ['set', 'IMPOSTAZIONI']], W = this.stats(0), W0 = this.stats(-1);
    const dlt = (k, f, upGood) => { const a = this.mval(k, W), b = this.mval(k, W0); if (a == null || b == null || (!a && !b)) return ['', P.mute]; const d = a - b, good = upGood ? d >= 0 : d <= 0; return [(d >= 0 ? '▲' : '▼') + f(Math.abs(d)), good ? P.acc : P.warn]; };
    const metrics = [['index', 'INDICE', W.index == null ? '—' : String(W.index), W.index != null && W0.index != null ? [(W.index >= W0.index ? '▲' : '▼') + Math.abs(W.index - W0.index), W.index >= W0.index ? P.acc : P.warn] : ['', P.mute]],
      ['deep', 'LAVORO', hrs(W.S.deep).toUpperCase(), dlt('deep', hrs, 1)], ['sleep', 'SONNO', W.sleepAvg == null ? '—' : hrs(W.sleepAvg).toUpperCase(), dlt('sleep', v => fmtN(v * 60, 0) + 'm', 1)], ['spend', 'SPESE', euro(W.S.spend), dlt('spend', v => euro(v), 0)]];
    return h('header', { style: css(`display:flex;align-items:center;gap:24px;padding:0 24px;border-bottom:1px solid ${P.line}`) },
      h('div', { style: css('display:flex;align-items:baseline;gap:10px') }, h('span', { style: css(`font:500 32px/1 ${BIG};letter-spacing:.16em;color:${P.hi}`) }, h(Decode, { text: 'VEGA', dur: 900 })), h('span', { style: css(LBL) }, (s.profile && s.profile.name ? s.profile.name + ' · ' : '') + 'sett. ' + isoWeek(new Date()))),
      h('nav', { style: css('display:flex;gap:4px') }, nav.map(([k, l]) => h('div', { key: k, onClick: () => this.go(k), role: 'button', 'aria-current': s.screen === k ? 'page' : undefined, style: st('cursor:pointer;padding:8px 12px;border-radius:7px;font-size:10px;letter-spacing:.18em;transition:all .2s', Object.assign({ background: s.screen === k ? P.ink : 'transparent', color: s.screen === k ? P.bg : P.mute }, this.navFx(k))) }, l))),
      h('div', { style: css('display:flex;gap:6px;margin-left:auto') }, metrics.map(([k, l, v, [d, c]]) => h('div', { key: k, className: 'tap', onClick: () => this.openDetail(k === 'index' ? { t: 'index', w: 0 } : { t: 'metric', k, w: 0 }), role: 'button', title: 'Apri il dettaglio', style: css('cursor:pointer;display:flex;flex-direction:column;gap:1px;padding:6px 9px;border-radius:8px;border:1px solid transparent') },
        h('span', { style: css(LBL) }, l), h('span', { style: css('display:flex;gap:6px;align-items:baseline') }, h('span', { style: css(`font:500 22px/1 ${BIG};color:${P.hi}`) }, v), h('span', { style: st('font-size:9.5px', { color: c }) }, d))))),
      this.linkBadge(),
      h('div', { style: css(`font-size:11px;color:${P.dim};display:flex;gap:6px;align-items:center;white-space:nowrap`) }, clock(new Date(s.now)), h('span', { style: { color: P.acc, animation: 'blink 1.4s steps(1) infinite' } }, '●'), 'LIVE'));
  }
  logPane() {
    const s = this.state;
    return this.pane('registro', s.log.length + ' righe', s.log.filter(l => l.t).slice(-12).map((l, i, a) => h('div', { key: i + l.ts + l.t.length, style: st('font-size:11px;line-height:1.5;display:grid;grid-template-columns:62px 1fr;gap:8px', i === a.length - 1 ? rise(0) : {}) },
      h('span', { style: { color: P.mute } }, l.ts || ''), h('span', { style: { color: /^✓/.test(l.t) ? P.acc : /^›/.test(l.t) ? P.hi : P.dim } }, l.t))), { flex: '1 1 0' });
  }
  weekPane() {
    const W = this.stats(0), tk = todayKey();
    return this.pane('lavoro concentrato', 'tocca un giorno', this.bars({ vals: W.deep, labels: W.days.map(x => DOW[fromKey(x).getDay()].slice(0, 1)), fmt: x => fmtN(x), target: this.mtgt('deep') / 7, sel: W.days.indexOf(tk), future: W.days.map(x => x > tk), onSel: i => this.openDetail({ t: 'metric', k: 'deep', w: 0, sel: i }), height: 130 }), { flex: 'none' });
  }
  radarKey() {
    const k = (c, dash, l) => h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, h('span', { style: { width: 14, height: 0, borderTop: `1.5px ${dash ? 'dashed' : 'solid'} ${c}` } }), l);
    return h('div', { style: css(`display:flex;justify-content:center;gap:16px;font-size:9.5px;letter-spacing:.06em;color:${P.mute};margin-top:6px`) }, k(P.acc, 0, 'questa sett.'), k(P.mute, 1, 'precedente'), k(P.faint, 1, 'obiettivo'));
  }
  areasPane() {
    const W = this.stats(0);
    return this.pane('aree', W.index == null ? 'vs obiettivo' : 'indice ' + W.index, AREA_KEYS.map(([k, n], i) => { const v = W.sc[k], bad = v != null && v < 60;
      return h('div', { key: k, className: 'row', onClick: () => this.openDetail(AREA_OPEN(k, 0)), role: 'button', style: css('cursor:pointer;display:grid;grid-template-columns:78px 1fr 36px;gap:10px;align-items:center;font-size:11px;padding:2px 0') },
        h('span', { style: { color: '#c9cdb0' } }, n),
        h('div', { style: css(`height:6px;background:${P.row};border-radius:3px;overflow:hidden`) }, h(Grow, { w: (v || 0) + '%', delay: 150 + i * 90, style: { height: '100%', background: bad ? P.warn : P.acc } })),
        h('span', { style: { color: v == null ? P.faint : bad ? P.warn : P.dim, textAlign: 'right' } }, v == null ? '—' : v + '%')); }), { flex: 'none' });
  }
  todayPane() {
    const tk = todayKey(), ev = this.eventsOn(tk), tasks = this.tasksOn(tk), late = this.overdue(), s = this.state, nowM = new Date(s.now).getHours() * 60 + new Date(s.now).getMinutes();
    const list = [...ev.map(e => ['e', e]), ...late.map(t => ['l', t]), ...tasks.map(t => ['t', t])];
    return this.pane('oggi · ' + shortDay(tk), list.length + ' voci', !list.length ? this.empty('Giornata libera. Dimmi cosa vuoi fare.') : list.map(([kind, e], i) =>
      h('div', { key: e.id, className: 'row', onClick: () => this.openDetail({ t: 'item', id: e.id }), role: 'button', style: st(`cursor:pointer;display:grid;grid-template-columns:46px 1fr;gap:10px;align-items:center;padding-bottom:8px;border-bottom:1px solid ${P.row}`, Object.assign(rise(i), { opacity: kind === 'e' && timeMin(e.time) < nowM ? .45 : 1 })) },
        kind === 'e' ? h('span', { style: css(`font-size:11px;color:${P.acc}`) }, e.time) : h('div', null, this.box(e.done, () => this.toggleTask(e.id), 'Fatta')),
        h('div', { style: css('display:flex;flex-direction:column;gap:2px;min-width:0') }, h('span', { style: st('font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', { color: e.done ? P.mute : P.ink, textDecoration: e.done ? 'line-through' : 'none' }) }, e.title),
          h('span', { style: st('font-size:10px', { color: kind === 'l' ? P.warn : P.mute }) }, kind === 'l' ? 'in ritardo · ' + relDay(e.date) : (e.area || '').toLowerCase())))), { flex: 'none' });
  }
  fieldPane(height) {
    const s = this.state;
    return this.pane('campo dati', 'live', h('div', { style: { position: 'relative', height, margin: '-12px -14px', borderRadius: 0 } }, h(Field, { key: 'field', count: 2000, theme: FIELD_THEME, state: CORE_ST[s.ph], calm: s.calm, links: [{ x: .3, y: .22, u: .45 }] }),
      h('div', { style: css(`position:absolute;left:12px;top:12px;padding:4px 8px;border:1px solid ${P.acc};background:rgba(7,7,5,.7);font-size:9px;letter-spacing:.14em;color:${P.acc}`) }, arr(s.items).length + ' VOCI')), { flex: 'none' });
  }
  deskHome() {
    const s = this.state, ph = s.ph;
    const coreS = Math.round(Math.max(300, Math.min(680, s.vh - 250, s.vw - 740))), nowM = new Date(s.now).getHours() * 60 + new Date(s.now).getMinutes(), nx = this.eventsOn(todayKey()).find(e => timeMin(e.time) > nowM);
    return h('div', { style: css('display:grid;grid-template-columns:310px minmax(0,1fr) 330px;gap:18px;padding:18px 22px 22px;min-height:0') },
      h('div', { style: css('display:flex;flex-direction:column;gap:14px;min-height:0') }, this.logPane(), this.weekPane(), this.areasPane()),
      h('div', { style: css('display:flex;flex-direction:column;align-items:center;min-height:0;position:relative') },
        h('div', { style: css(`font-size:9px;letter-spacing:.26em;color:${P.mute};margin-top:6px`) }, h(Decode, { text: statLabel(ph), dur: 450 })),
        h('div', { style: css('position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;width:100%') },
          h('div', { onClick: () => this.startVoice(), role: 'button', 'aria-label': 'Parla con VEGA', style: { cursor: 'pointer', width: coreS, height: coreS, position: 'relative' } },
            this.beatEls(coreS * .7, coreS * .3 + 40, { top: coreS + 46 }),
            h(Core, { key: 'dhome', size: coreS, count: 1900, interactive: true, intro: true, onLink: this.linkFn || (this.linkFn = (k, v) => this.link(k, v)), send: s.sendN, beat: s.beat && s.beat.n, state: CORE_ST[ph !== 'idle' ? ph : (s.rph || 'idle')], calm: s.calm, pulse: s.pulse }),
            h('div', { style: css(`position:absolute;left:-6%;top:14%;padding:5px 9px;border:1px solid ${P.dim};background:rgba(7,7,5,.6);font-size:9.5px;line-height:1.5;color:${P.ink}`) }, h('div', { style: css(LBL) }, 'stato'), statLabel(ph).toLowerCase()),
            h('div', { style: css(`position:absolute;right:-8%;bottom:20%;padding:5px 9px;background:${P.acc};color:${P.bg};font-size:10px;font-weight:600`) }, s.parsed ? `→ ${s.parsed.tipo.toLowerCase()} · ${(s.parsed.area || '').toLowerCase()}` : (nx ? `→ ${nx.time} · ${nx.title.toLowerCase()}` : `→ ${arr(s.items).length} voci`)))),
        h('div', { style: css('min-height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;max-width:560px;position:relative;width:100%') },
          this.absorbEl(-(coreS * .5 + 60), 40),
          ph === 'confirm' ? this.confirmBlock(true) : !s.absorb && this.lineOn() && h('span', { key: 'dl' + s.absN, style: st('font-size:15px;line-height:1.6;text-wrap:pretty;white-space:pre-line;max-height:34vh;overflow-y:auto;animation:rise .5s both', { color: ph === 'listen' ? P.dim : P.ink }) }, this.line())),
        h('div', { style: css(`width:min(560px,100%);display:flex;align-items:center;gap:10px;margin-top:14px;padding:0 6px 0 16px;height:48px;border:1px solid ${P.line2};border-radius:12px;background:rgba(7,7,5,.5)`) },
          h('span', { style: { color: P.acc } }, '›'),
          this.inputEl({ fontSize: 14 }),
          h('div', { onClick: () => this.setState({ chatOpen: true }), role: 'button', title: 'Storico della conversazione', style: st('cursor:pointer;padding:9px 10px;font-size:9.5px;letter-spacing:.16em;flex:none', { color: P.dim }) }, 'STORICO'),
          h('div', { onClick: () => ph !== 'listen' && s.text.trim() ? this.submit() : this.startVoice(), role: 'button', style: st('cursor:pointer;padding:9px 14px;border-radius:8px;font-size:10px;letter-spacing:.16em;font-weight:600', { background: ph === 'listen' ? P.warn : P.ink, color: P.bg }) }, ph === 'listen' ? 'STOP' : s.text.trim() ? 'INVIA' : 'VOCE'))),
      h('div', { style: css('display:flex;flex-direction:column;gap:14px;min-height:0;overflow:auto') }, this.nextPane(), this.quarterPane(), this.summaryPane()));
  }
  deskCal() {
    const s = this.state, d = fromKey(s.sel);
    return h('div', { style: css('display:grid;grid-template-columns:420px minmax(0,1fr);gap:18px;padding:18px 22px 22px;min-height:0') },
      h('div', { style: css('display:flex;flex-direction:column;gap:14px;min-height:0;overflow:auto') },
        this.pane(MON[d.getMonth()] + ' ' + d.getFullYear(), 'sett. ' + isoWeek(d), [h('div', { key: 'w' }, this.weekStrip()), h('div', { key: 's', style: { margin: '0 -14px' } }, this.loadStream(150))], { flex: 'none' }),
        this.habitsCard(), this.tasksCard()),
      this.pane('agenda', relDay(s.sel), h('div', { style: { maxWidth: 720 } }, this.agendaList()), { flex: '1 1 0' }));
  }
  deskReview() {
    return h('div', { style: css('display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) minmax(0,1fr);gap:18px;padding:18px 22px 22px;min-height:0') },
      this.pane('indice', 'tocca per il dettaglio', [this.tapCard('i', () => this.openDetail({ t: 'index', w: 0 }), [h('div', { key: 'b' }, this.indexBlock(true)), h('div', { key: 't', style: { marginTop: 16 } }, this.indexTrend(170))], { padding: '12px 12px 8px', background: 'transparent', backdropFilter: 'none', WebkitBackdropFilter: 'none', border: 'none' }), h('div', { key: 'n' }, this.vegaNote())]),
      this.pane('questa settimana', 'tocca una card', [this.metricGrid(), h('div', { key: 'v', style: { marginTop: 6 } }, this.vsRows())]),
      this.pane('aree e abitudini', null, [this.radarCard(), this.habitsCard(), this.tasksCard()]));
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
      this.detailEl(),
      this.fxLayer(),
      this.toastEl(86));
  }
  render() { setHue(this.state.cycle ? this.state.cyc : this.state.hue); THEME = this.state.theme || 'holo'; BIG = THEME === 'term' ? BIG_T : BIG_H; SFX.on = !!this.state.sound;
    const s = this.state;
    if (FB && !s.authReady) return h('div', { style: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: P.deep } });
    if (FB && !s.user && !s.offline) return this.renderLogin();
    if (FB && s.user && !s.synced) return h('div', { style: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: P.deep, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 } }, h(Core, { key: 'sync', size: 180, count: 700, state: 'working', calm: s.calm }), h('span', { style: css(LBL + ';letter-spacing:.3em') }, h(Decode, { text: 'SINCRONIZZO' })));
    return h(React.Fragment, null, s.desk ? this.renderDesk() : this.renderPhone(), this.chatSheet(), this.codeSheet(), this.safeBanner()); }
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
    const PN = [['Indice', { t: 'index', w: 0 }], ['Lavoro', { t: 'metric', k: 'deep', w: 0 }], ['Sonno', { t: 'metric', k: 'sleep', w: 0 }], ['Allenam.', { t: 'metric', k: 'workout', w: 0 }], ['Spese', { t: 'metric', k: 'spend', w: 0 }], ['Abitudini', { t: 'habits', w: 0 }], ['Attività', { t: 'tasks' }], ['Note', { t: 'notes' }]];
    const pad = this.pad || (this.pad = { down: false, x: 0, moved: 0 });
    const cell = (key, l, on, fn) => h('div', { key, onClick: fn, role: 'button', style: st('cursor:pointer;text-align:center;padding:12px 0;border-radius:9px;font-size:11px;letter-spacing:.04em;transition:all .2s;white-space:nowrap', { border: `1px solid ${on ? P.acc : P.line2}`, color: on ? P.hi : P.dim, background: on ? `rgba(${P.rgb},.1)` : 'transparent' }) }, l);
    return h('div', { key: 'rs', style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 8, background: 'rgba(7,7,5,.55)', animation: 'fadein .3s backwards' }, onClick: close },
      h('div', { onClick: e => e.stopPropagation(), style: Object.assign({ position: 'absolute', left: 10, right: 10, bottom: 'calc(env(safe-area-inset-bottom) + 10px)', maxHeight: 'calc(100% - env(safe-area-inset-top) - 30px)', overflowY: 'auto', borderRadius: 16, border: `1px solid ${P.line2}`, padding: '16px 16px 18px', display: 'flex', flexDirection: 'column', gap: 14, animation: 'sheetup .4s cubic-bezier(.2,.8,.2,1) backwards' }, this.glass('rgba(16,17,10,.86)')) },
        this.corners(P.acc),
        h('div', { style: css('display:flex;justify-content:space-between;align-items:center') },
          h('span', { style: css(LBL + ';color:' + P.acc) }, h(Decode, { text: 'TELECOMANDO · PC' })),
          h('span', { onClick: close, role: 'button', 'aria-label': 'Chiudi', style: { cursor: 'pointer', fontSize: 18, color: P.dim, padding: '0 4px' } }, '×')),
        !dk ? h('span', { style: { fontSize: 12, color: P.mute } }, 'Il PC non è collegato in questo momento.') : [
          h('span', { key: 'l1', style: css(LBL) }, 'SEZIONE SUL PC'),
          h('div', { key: 'g', style: css('display:grid;grid-template-columns:1fr 1fr;gap:6px') }, SC.map(([k, l]) => cell(k, l, dk.screen === k, () => { sfx('nav'); this.sendLive('nav', { to: dk.id, screen: k }); }))),
          h('span', { key: 'l2', style: css(LBL) }, 'APRI UN PANNELLO SUL PC'),
          h('div', { key: 'pn', style: css('display:grid;grid-template-columns:repeat(4,1fr);gap:6px') }, PN.map(([l, d]) => cell(l, l, false, () => { sfx('tap'); this.sendLive('detail', { to: dk.id, d }); this.flashToast('Aperto sul PC · ' + l); })),
            h('div', { key: 'x', style: { gridColumn: '1 / -1' } }, cell('x', 'Chiudi il pannello sul PC', false, () => { sfx('click'); this.sendLive('detail', { to: dk.id, d: 0 }); }))),
          h('div', { key: 'p', style: { position: 'relative', height: 120, borderRadius: 12, border: `1px dashed ${P.line2}`, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 16, fontSize: 10.5, lineHeight: 1.6, color: P.mute, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' },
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
  eventsOn(k) { return arr(this.state.items).filter(it => it.tipo === 'Evento' && it.date === k).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')); }
  tasksOn(k) { return arr(this.state.items).filter(it => it.tipo === 'Attività' && it.date === k); }
  overdue() { const tk = todayKey(); return arr(this.state.items).filter(it => it.tipo === 'Attività' && !it.done && it.date && it.date < tk); }
  stats(w) {
    const s = this.state, tk = todayKey();
    if (this.sc0 !== s.items || this.sc1 !== s.checks || this.sc2 !== s.habits || this.sc3 !== s.profile || this.sc4 !== tk) { this.scM = new Map(); this.sc0 = s.items; this.sc1 = s.checks; this.sc2 = s.habits; this.sc3 = s.profile; this.sc4 = tk; }
    const ws = addDays(weekStart(new Date()), 7 * (w || 0)), key = dkey(ws); let v = this.scM.get(key);
    if (!v) { v = weekStats(s, ws); this.scM.set(key, v); } return v;
  }
  addItem(it, quiet) {
    const p = Object.assign({ id: uid(), ts: Date.now() }, it); delete p.fields;
    if (p.tipo === 'Abitudine') { const n = cap1((p.title || '').trim()); if (n && !arr(this.state.habits).some(x => normStr(x.name) === normStr(n))) this.setState(x => ({ habits: [...arr(x.habits), { id: uid(), name: n }] })); }
    else this.setState(x => ({ items: [p, ...arr(x.items)] }));
    if (!quiet) { sfx('save'); this.flashToast(cap1(p.title) + ' · ' + DEST[p.tipo]); }
    return p;
  }
  updItem(id, patch) { this.setState(x => ({ items: arr(x.items).map(it => it.id === id ? Object.assign({}, it, patch) : it) })); }
  delItem(id) { this.setState(x => ({ items: arr(x.items).filter(it => it.id !== id) })); sfx('click'); this.flashToast('Eliminato'); }
  toggleTask(id) { const it = arr(this.state.items).find(i => i.id === id); if (!it) return; this.updItem(id, { done: !it.done }); sfx(it.done ? 'click' : 'save'); if (!it.done) this.setState(x => ({ pulse: (x.pulse || 0) + 1 })); }
  toggleCheck(k, hid) {
    if (k > todayKey()) return;
    const c = Object.assign({}, this.state.checks || {}), day = Object.assign({}, c[k] || {});
    if (day[hid]) delete day[hid]; else { day[hid] = true; sfx('save'); }
    if (Object.keys(day).length) c[k] = day; else delete c[k];
    this.setState({ checks: c });
  }
  /* Answers from your own data (used when no AI is connected). */
  answer(text) {
    const l = text.toLowerCase(), s = this.state, W = this.stats(0), P0 = this.stats(-1), pr = s.profile || {};
    if (/spes|speso|soldi|budget|costat/.test(l)) {
      const cats = {}; arr(s.items).filter(it => it.tipo === 'Spesa' && W.days.includes(it.date)).forEach(it => { cats[it.cat] = (cats[it.cat] || 0) + +it.amount; });
      const top = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
      if (!W.S.spend) return 'Nessuna spesa registrata questa settimana.';
      return `Questa settimana hai speso ${euro(W.S.spend)}${pr.budget ? ` su ${euro(pr.budget)} di budget` : ''}.` + (top ? ` Voce principale: ${top[0].toLowerCase()}, ${euro(top[1])}.` : '') + (P0.S.spend ? ` La settimana scorsa: ${euro(P0.S.spend)}.` : '');
    }
    if (/dorm|sonno/.test(l)) return W.sleepAvg == null ? 'Non hai ancora registrato il sonno questa settimana. Dimmi per esempio «ho dormito 7 ore».' : `Media sonno ${hrs(W.sleepAvg)} a notte${pr.sleep ? `, obiettivo ${hrs(pr.sleep)}` : ''}, su ${W.sleepD.filter(v => v != null).length} notti registrate.`;
    if (/deep|concentr|studi|lavorat|focus/.test(l)) return `${hrs(W.S.deep)} di lavoro concentrato questa settimana${pr.deep ? ` su ${hrs(pr.deep)}` : ''}.` + (P0.S.deep ? ` La scorsa: ${hrs(P0.S.deep)}.` : '');
    if (/allen|palestra|sport|corsa|workout/.test(l)) return `${W.S.work} ${W.S.work === 1 ? 'allenamento' : 'allenamenti'} questa settimana${pr.workouts ? ` su ${pr.workouts}` : ''}.`;
    if (/abitudin/.test(l)) { const hb = arr(s.habits); if (!hb.length) return 'Non hai abitudini da seguire. Dimmi per esempio «leggere 20 minuti ogni sera».'; const best = hb.map(x => [x.name, streakOf(s, x.id)]).sort((a, b) => b[1] - a[1])[0]; return `Abitudini al ${W.sc.habits == null ? 0 : W.sc.habits}% questa settimana. Serie migliore: ${best[0].toLowerCase()}, ${best[1]} ${best[1] === 1 ? 'giorno' : 'giorni'}.`; }
    const dayQ = /domani/.test(l) ? dkey(addDays(today0(), 1)) : /oggi|stasera|agenda|impegn|cosa ho|programma/.test(l) ? todayKey() : null;
    if (dayQ) { const ev = this.eventsOn(dayQ), tk = this.tasksOn(dayQ).filter(t => !t.done); if (!ev.length && !tk.length) return `Niente in programma ${relDay(dayQ)}.`; return `${cap1(relDay(dayQ))}: ` + [...ev.map(e => `${e.time} ${e.title.toLowerCase()}`), ...tk.map(t => t.title.toLowerCase())].join(', ') + '.'; }
    if (/settiman|come va|come sto|indice|andando|review/.test(l)) {
      if (W.index == null) return 'Servono ancora dati: registra spese, sonno, lavoro e allenamenti e ti do un quadro.';
      const sc = AREA_KEYS.filter(([k]) => W.sc[k] != null).map(([k, n]) => [n, W.sc[k]]).sort((a, b) => b[1] - a[1]);
      return `Indice ${W.index}${P0.index != null ? ` (${W.index >= P0.index ? '+' : ''}${W.index - P0.index} sulla scorsa)` : ''}. Punto forte: ${sc[0][0].toLowerCase()}.` + (sc.length > 1 ? ` Da curare: ${sc[sc.length - 1][0].toLowerCase()}.` : '');
    }
    return 'Non ho ancora una risposta per questo. Prova: «quanto ho speso questa settimana?» o «cosa ho domani?».';
  }
  insight(w) {
    const W = this.stats(w || 0), P0 = this.stats((w || 0) - 1), s = this.state;
    if (!arr(s.items).length && !Object.keys(s.checks || {}).length) return 'Ancora nessun dato. Parla o scrivi a VEGA: «pranzo 12 euro», «ho dormito 7 ore», «2 ore di studio», «palestra fatta», «dentista venerdì alle 10».';
    if (W.index == null) return 'Questa settimana non ci sono ancora dati misurabili.';
    const sc = AREA_KEYS.filter(([k]) => W.sc[k] != null).map(([k, n]) => [k, n, W.sc[k]]).sort((a, b) => b[2] - a[2]);
    const best = sc[0], worst = sc[sc.length - 1], tips = { deep: 'blocca due ore senza telefono domattina', sleep: 'schermi spenti 30 minuti prima di dormire', workout: 'fissa un allenamento in agenda adesso', spend: 'niente acquisti non necessari per due giorni', habits: 'parti dall’abitudine più facile, oggi' };
    return `Indice ${W.index}${P0.index != null ? `, ${W.index >= P0.index ? '+' : ''}${W.index - P0.index} rispetto alla scorsa settimana` : ''}. Va bene: ${best[1].toLowerCase()} (${best[2]}%).` + (sc.length > 1 && worst[2] < 80 ? ` Da curare: ${worst[1].toLowerCase()} (${worst[2]}%). Consiglio: ${tips[worst[0]]}.` : '');
  }
  /* ───── detail panels (mirrored on the other device) ───── */
  openDetail(d, remote) {
    const it = d && d.t === 'item' ? arr(this.state.items).find(i => i.id === d.id) : null;
    if (d && d.t === 'item' && !it) return;
    if (!d && !this.state.detail) return;
    sfx(d ? 'tap' : 'click');
    this.setState({ detail: d || null, arm: null, qa: { v: '', t: '', c: 'Cibo' }, find: '', draft: it ? Object.assign({}, it, { amount: it.amount != null ? fmtN(it.amount, 2) : '', value: it.value != null ? fmtN(it.value, 2) : '' }) : null });
    if (!remote && this.state.mirror) this.sendLive('detail', { d: d || 0 });
  }
  /* change something inside the open panel (week, selected day) and mirror it */
  setDetail(o) { const d = Object.assign({}, this.state.detail, o); this.setState({ detail: d }); if (this.state.mirror) this.sendLive('detail', { d }); }
  onDetailLive(d) { const c = this.state.detail; if (d && c && d.t === c.t && d.k === c.k && d.id === c.id) this.setState({ detail: d }); else this.openDetail(d || null, true); }
  addEntry(k, day) {
    const q = this.state.qa || {}, v = num(q.v);
    if (!(v > 0)) return this.flashToast('Scrivi un valore');
    if (day > todayKey()) return this.flashToast('Non puoi registrare nel futuro');
    if (k === 'spend') this.addItem({ tipo: 'Spesa', title: cap1((q.t || '').trim()) || q.c, amount: v, cat: q.c, area: 'Finanze', date: day, time: '' });
    else this.addItem({ tipo: 'Misura', metric: k, value: k === 'workout' ? Math.round(v) : v, title: METRIC[k].label, date: day, time: '' });
    this.setState(x => ({ qa: Object.assign({}, x.qa, { v: '', t: '' }), pulse: (x.pulse || 0) + 1 }));
  }
  addHabit(n) {
    n = cap1((n || '').trim()); if (!n) return;
    if (arr(this.state.habits).some(x => normStr(x.name) === normStr(n))) return this.flashToast('C’è già');
    this.setState(x => ({ habits: [...arr(x.habits), { id: uid(), name: n }], qa: Object.assign({}, x.qa, { t: '' }) })); sfx('save');
  }
  delHabit(id) {
    if (this.state.arm !== id) return this.setState({ arm: id });
    this.setState(x => ({ habits: arr(x.habits).filter(hb => hb.id !== id), arm: null })); sfx('click');
  }
  saveDraft() {
    const dr = Object.assign({}, this.state.draft); if (!dr.id) return;
    dr.title = cap1((dr.title || '').trim()) || 'Senza titolo';
    if (dr.tipo === 'Spesa') dr.amount = num(dr.amount); else delete dr.amount;
    if (dr.tipo === 'Misura') dr.value = dr.metric === 'workout' ? Math.round(num(dr.value)) : num(dr.value); else delete dr.value;
    if (dr.tipo === 'Evento' && !dr.time) dr.tipo = 'Attività';
    if (dr.tipo === 'Attività') dr.done = !!dr.done; else delete dr.done;
    if (dr.tipo !== 'Evento') dr.time = dr.tipo === 'Attività' ? (dr.time || '') : '';
    if (dr.tipo === 'Attività' && dr.time) dr.tipo = 'Evento';
    if (!dr.date) dr.date = todayKey();
    this.setState(x => ({ items: arr(x.items).map(it => it.id === dr.id ? dr : it) })); sfx('save'); this.flashToast('Salvato');
    this.openDetail((this.state.detail || {}).back || null);
  }
  delDraft() {
    const d = this.state.detail; if (!d || d.t !== 'item') return;
    if (this.state.arm !== d.id) return this.setState({ arm: d.id });
    this.delItem(d.id); this.openDetail(d.back || null);
  }
  quickAdd(text, base, force) {
    const t = (text || '').trim(); if (!t) return;
    const p = parse(t, base); if (force && p.tipo !== 'Abitudine' && p.tipo !== 'Spesa' && p.tipo !== 'Misura') { p.tipo = force; if (force === 'Attività') p.done = false; if (force === 'Nota') { p.title = cap1(t); p.date = todayKey(); p.time = ''; } }
    const it = this.addItem(p); this.setState(x => ({ pulse: (x.pulse || 0) + 1 }));
    if (this.root && this.state.others.length) this.sendLive('save', { title: it.title });
  }
  fld(value, onChange, ph, extra, more) {
    return h('input', Object.assign({ value: value == null ? '' : value, placeholder: ph, 'aria-label': ph, onChange: e => onChange(e.target.value), onClick: e => e.stopPropagation(),
      style: Object.assign({ width: '100%', minWidth: 0, background: 'transparent', border: 'none', borderBottom: `1px solid ${P.line2}`, borderRadius: 0, outline: 'none', padding: '10px 2px', fontSize: IS_PHONE ? 16 : 13.5, fontFamily: 'inherit', color: P.hi, caretColor: P.acc, colorScheme: 'dark' }, extra) }, more));
  }
  btn(label, onClick, kind, extra) {
    const pri = kind === 'pri', warn = kind === 'warn';
    return h('div', { className: 'press', onClick: e => { e.stopPropagation(); onClick(); }, role: 'button', style: Object.assign({ cursor: 'pointer', userSelect: 'none', WebkitUserSelect: 'none', textAlign: 'center', padding: '11px 14px', borderRadius: 9, fontSize: 10.5, letterSpacing: '.16em', fontWeight: 600, whiteSpace: 'nowrap', border: `1px solid ${warn ? P.warn : pri ? P.ink : P.line2}`, background: pri ? P.ink : 'transparent', color: pri ? P.bg : warn ? P.warn : P.dim, transition: 'all .2s' }, extra) }, label);
  }
  chip(label, on, onClick, key) {
    return h('div', { key: key || label, className: 'press', onClick: e => { e.stopPropagation(); onClick(); }, role: 'button', 'aria-pressed': !!on, style: st('cursor:pointer;padding:8px 12px;border-radius:8px;font-size:11.5px;transition:all .2s;user-select:none', { border: `1px solid ${on ? P.acc : P.line2}`, background: on ? `rgba(${P.rgb},.12)` : 'transparent', color: on ? P.hi : P.dim }) }, label);
  }
  seg(opts, cur, pick) {
    return h('div', { style: css(`display:grid;grid-template-columns:repeat(${opts.length},1fr);gap:4px;padding:4px;border:1px solid ${P.line2};border-radius:10px`) },
      opts.map(([k, l]) => h('div', { key: k, onClick: e => { e.stopPropagation(); sfx('click'); pick(k); }, role: 'button', 'aria-pressed': cur === k, style: st('cursor:pointer;text-align:center;padding:9px 0;border-radius:7px;font-size:11px;transition:all .2s', { background: cur === k ? P.ink : 'transparent', color: cur === k ? P.bg : P.dim }) }, l)));
  }
  box(on, onClick, label) {
    return h('div', { onClick: e => { e.stopPropagation(); onClick(); }, role: 'checkbox', 'aria-checked': !!on, 'aria-label': label, style: { cursor: 'pointer', flex: 'none', width: 20, height: 20, borderRadius: 6, boxSizing: 'border-box', border: `1.5px solid ${on ? P.acc : P.faint}`, background: on ? P.acc : 'transparent', color: P.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, boxShadow: on ? `0 0 10px rgba(${P.rgb},.5)` : 'none', transition: 'all .2s' } }, on ? '✓' : '');
  }
  stepper(key, label, unit, text, dec, inc) {
    const sq = { cursor: 'pointer', width: 34, height: 34, borderRadius: 8, border: `1px solid ${P.line2}`, display: 'flex', alignItems: 'center', justifyContent: 'center', userSelect: 'none', WebkitUserSelect: 'none', fontSize: 16, color: P.ink };
    return h('div', { key, style: css(`display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:10px;border:1px solid ${P.line2}`) },
      h('div', { style: css('display:flex;flex-direction:column;gap:2px;min-width:0') }, h('span', { style: css('font-size:12.5px;color:#c9cdb0') }, label), h('span', { style: css(`font-size:10px;color:${P.mute}`) }, unit)),
      h('div', { style: css('display:flex;align-items:center;gap:8px;flex:none') },
        h('div', { className: 'press', onClick: dec, style: sq, role: 'button', 'aria-label': 'Diminuisci ' + label }, '−'),
        h('span', { style: css(`font:500 24px ${BIG};min-width:66px;text-align:center;color:${P.hi}`) }, text),
        h('div', { className: 'press', onClick: inc, style: sq, role: 'button', 'aria-label': 'Aumenta ' + label }, '+')));
  }
  tapCard(key, onClick, kids, extra) {
    return h('div', { key, className: 'tap', onClick: e => { e.stopPropagation(); onClick(); }, role: 'button', style: Object.assign({ position: 'relative', cursor: 'pointer', border: `1px solid ${P.line2}`, borderRadius: 10, WebkitTapHighlightColor: 'transparent' }, this.glass('rgba(207,224,106,.025)'), extra) }, kids, this.corners());
  }
  head(l, r, onR) { return h('div', { style: css('display:flex;justify-content:space-between;align-items:center;gap:8px') }, h('span', { style: css(LBL) }, l), r != null && h('span', { onClick: onR ? e => { e.stopPropagation(); onR(); } : undefined, role: onR ? 'button' : undefined, style: css(LBL + ';color:' + P.acc + (onR ? ';cursor:pointer;padding:4px 0' : '')) }, r)); }
  empty(t) { return h('div', { style: css(`padding:14px 0;font-size:11.5px;line-height:1.6;color:${P.mute}`) }, t); }
  /* Bar chart: every bar can be tapped. */
  bars(o) {
    const H = o.height || 130, raw = o.vals, vals = raw.map(v => v == null ? 0 : v), mx = Math.max(o.target || 0, ...vals) * 1.15 || 1, room = H - 38;
    return h('div', { style: { position: 'relative', height: H, display: 'flex', alignItems: 'flex-end', gap: o.gap == null ? 6 : o.gap } },
      o.target ? h('div', { 'aria-hidden': true, style: { position: 'absolute', left: 0, right: 0, bottom: 19 + o.target / mx * room, borderTop: `1px dashed ${P.mute}`, pointerEvents: 'none', zIndex: 1 } },
        h('span', { style: { position: 'absolute', right: 0, top: -13, fontSize: 8, letterSpacing: '.16em', color: P.mute } }, 'OBIETTIVO')) : null,
      vals.map((v, i) => {
        const on = o.sel === i, bad = o.warn ? o.warn(raw[i]) : false, fut = o.future && o.future[i], c = bad ? P.warn : P.acc;
        return h('div', { key: i, className: o.onSel ? 'bar' : undefined, onClick: o.onSel ? e => { e.stopPropagation(); sfx('click'); o.onSel(i); } : undefined, role: o.onSel ? 'button' : undefined, 'aria-label': `${(o.aria || o.labels)[i]}: ${raw[i] == null ? 'nessun dato' : o.fmt(v)}`,
          style: { flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 4, cursor: o.onSel ? 'pointer' : 'default', opacity: fut ? .3 : 1, WebkitTapHighlightColor: 'transparent' } },
          h('span', { style: { fontSize: 9, color: on ? P.hi : P.mute, whiteSpace: 'nowrap', height: 11 } }, raw[i] == null || (!v && fut) ? '' : o.fmt(v)),
          h(Grow, { vertical: true, w: Math.max(v ? 3 : 1, v / mx * room) + 'px', delay: i * 45, style: { width: '100%', maxWidth: o.maxW || 34, borderRadius: 3, background: on ? c : bad ? 'rgba(255,138,102,.55)' : `rgba(${P.rgb},${o.sel == null ? .45 : .26})`, boxShadow: on ? `0 0 14px ${c}` : 'none' } }),
          h('span', { style: { fontSize: 9, letterSpacing: '.06em', color: on ? P.acc : P.mute, whiteSpace: 'nowrap' } }, o.labels[i]));
      }));
  }
  weekNav(w, onW) {
    const ws = addDays(weekStart(new Date()), 7 * w), ar = (l, ok, fn, a) => h('div', { onClick: e => { e.stopPropagation(); if (ok) { sfx('click'); fn(); } }, role: 'button', 'aria-label': a, style: { cursor: ok ? 'pointer' : 'default', width: 38, height: 34, borderRadius: 8, border: `1px solid ${P.line2}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: ok ? P.ink : P.faint, opacity: ok ? 1 : .4, userSelect: 'none' } }, l);
    return h('div', { style: css('display:flex;align-items:center;justify-content:space-between;gap:10px') },
      ar('‹', true, () => onW(w - 1), 'Settimana precedente'),
      h('div', { style: css('display:flex;flex-direction:column;align-items:center;gap:3px') }, h('span', { style: css(LBL) }, w === 0 ? 'QUESTA SETTIMANA' : w === -1 ? 'SETTIMANA SCORSA' : 'SETTIMANA ' + isoWeek(ws)), h('span', { style: css(`font-size:13px;color:${P.ink}`) }, weekLabel(ws))),
      ar('›', w < 0, () => onW(w + 1), 'Settimana successiva'));
  }
  mval(k, W) { if (W.before && !W.tasks.length && !W.S.deep && !W.S.work && !W.S.spend && W.sleepAvg == null) return null; return { deep: W.S.deep, sleep: W.sleepAvg, workout: W.S.work, spend: W.S.spend }[k]; }
  mtgt(k) { const pr = this.state.profile || {}; return { deep: +pr.deep, sleep: +pr.sleep, workout: +pr.workouts, spend: +pr.budget }[k] || 0; }
  mfmt(k, v) { return v == null ? '—' : k === 'workout' ? String(v) : METRIC[k].fmt(v); }
  areaText(k, W) {
    const t = this.mtgt(k === 'workouts' ? 'workout' : k);
    if (k === 'habits') { const n = arr(this.state.habits).length; return n ? `${W.hab.filter((_, i) => W.live[i]).reduce((a, b) => a + b, 0)} spunte su ${n * W.elapsed}` : 'nessuna abitudine'; }
    if (k === 'sleep') return W.sleepAvg == null ? 'nessun dato' : `${hrs(W.sleepAvg)} di media / ${hrs(t)}`;
    if (k === 'spend') return `${euro(W.S.spend)} / ${euro(t)}`;
    if (k === 'workout') return `${W.S.work} / ${t}`;
    return `${hrs(W.S.deep)} / ${hrs(t)}`;
  }

  /* ───── first start: short profile setup ───── */
  finishSetup() {
    const su = this.state.su || SU0();
    const profile = { name: cap1(su.name.trim()), deep: su.deep, sleep: su.sleep, workouts: su.workouts, budget: su.budget, since: todayKey() };
    sfx('save'); this.navN = (this.navN || 0) + 1;
    this.setState({ profile, habits: su.habits.map(n => ({ id: uid(), name: n })), checks: {}, step: 0, su: SU0(), introOn: !RM });
    if (!RM) this.later(() => this.setState({ introOn: false }), 2600);
  }

  /* ───── detail panels: sheet on the phone, window on the PC ───── */
  detailEl() {
    const s = this.state, d = s.detail; if (!d || s.screen === 'onb') return null;
    const desk = s.desk, T = { metric: (METRIC[d.k] || {}).label, index: 'Indice settimanale', habits: 'Abitudini', item: 'Dettaglio', tasks: 'Attività', notes: 'Note', profile: 'Profilo e obiettivi' }[d.t] || '';
    const both = s.mirror && s.others.length > 0 && s.cloudOk;
    const panel = h('div', { key: 'dp' + d.t + (d.k || '') + (d.id || ''), onClick: e => e.stopPropagation(), role: 'dialog', 'aria-label': T,
      style: Object.assign({ position: 'absolute', display: 'flex', flexDirection: 'column', border: `1px solid ${P.line2}`, overflow: 'hidden', color: P.ink },
        desk ? { left: '50%', top: '50%', width: 'min(800px, 92vw)', maxHeight: '86vh', transform: 'translate(-50%,-50%)', borderRadius: 16, animation: 'modalin .42s cubic-bezier(.2,.8,.2,1) backwards' }
          : { left: 0, right: 0, bottom: 0, maxHeight: 'calc(100% - env(safe-area-inset-top) - 26px)', borderRadius: '18px 18px 0 0', borderBottom: 'none', paddingBottom: 'env(safe-area-inset-bottom)', animation: 'sheetup .45s cubic-bezier(.2,.8,.2,1) backwards' },
        this.glass('rgba(13,14,8,.92)')) },
      this.corners(P.acc),
      !desk && h('div', { 'aria-hidden': true, style: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, background: P.line2, marginTop: 8 } }),
      h('div', { style: css(`position:relative;display:flex;align-items:center;gap:10px;padding:12px 16px 12px 18px;border-bottom:1px solid ${P.row}`) }, this.ticks(),
        d.back && h('span', { onClick: () => this.openDetail(d.back), role: 'button', 'aria-label': 'Indietro', style: { cursor: 'pointer', fontSize: 18, color: P.dim, padding: '0 6px 0 0' } }, '‹'),
        h('span', { style: css(LBL + ';color:' + P.acc + ';flex:1') }, h(Decode, { text: T.toUpperCase() })),
        both && h('span', { title: 'Aperto anche sull’altro dispositivo', style: { fontSize: 8.5, letterSpacing: '.16em', color: P.mute, display: 'flex', alignItems: 'center', gap: 5 } }, h('span', { style: { width: 5, height: 5, borderRadius: 3, background: P.acc, boxShadow: `0 0 6px ${P.acc}` } }), s.desk ? 'ANCHE SUL TELEFONO' : 'ANCHE SUL PC'),
        h('span', { onClick: () => this.openDetail(null), role: 'button', 'aria-label': 'Chiudi', style: { cursor: 'pointer', fontSize: 20, lineHeight: 1, color: P.dim, padding: '2px 4px' } }, '×')),
      h('div', { style: { overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: desk ? '18px 24px 24px' : '16px 18px 22px', display: 'flex', flexDirection: 'column', gap: 18 } }, this.detailBody(d)));
    return h('div', { key: 'det', onClick: () => this.openDetail(null), style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 8, background: 'rgba(5,5,3,.62)', animation: 'fadein .3s backwards' } }, panel);
  }
  detailBody(d) {
    if (d.t === 'metric' && METRIC[d.k]) return this.metricDetail(d);
    if (d.t === 'index') return this.indexDetail(d);
    if (d.t === 'habits') return this.habitsDetail(d);
    if (d.t === 'item') return this.itemDetail(d);
    if (d.t === 'tasks' || d.t === 'notes') return this.listDetail(d);
    if (d.t === 'profile') return this.profileDetail();
    return null;
  }
  metricDetail(d) {
    const s = this.state, k = d.k, w = d.w || 0, W = this.stats(w), W0 = this.stats(w - 1), M = METRIC[k], tk = todayKey(), t = this.mtgt(k);
    const ser = { deep: W.deep, sleep: W.sleepD, workout: W.workMin, spend: W.spend }[k];
    const tDay = { deep: t / 7, sleep: t, workout: 0, spend: t / 7 }[k];
    const v = this.mval(k, W), v0 = this.mval(k, W0), sel = d.sel == null ? null : d.sel, selKey = sel != null ? W.days[sel] : null;
    const isK = it => k === 'spend' ? it.tipo === 'Spesa' : it.tipo === 'Misura' && it.metric === k;
    const list = arr(s.items).filter(it => isK(it) && (selKey ? it.date === selKey : W.days.includes(it.date))).sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
    const vf = it => k === 'spend' ? euro(it.amount) : k === 'workout' ? it.value + ' min' : hrs(it.value);
    const diff = v != null && v0 != null && (v || v0) ? v - v0 : null, better = diff == null ? null : k === 'spend' ? diff <= 0 : diff >= 0;
    const status = t ? k === 'spend' ? (v > t ? `oltre il budget di ${euro(v - t)}` : `restano ${euro(t - (v || 0))}`) : k === 'sleep' ? (v == null ? '' : v >= t ? 'in linea con l’obiettivo' : `${fmtN((t - v) * 60, 0)} min sotto l’obiettivo`) : `${Math.round((v || 0) / t * 100)}% dell’obiettivo` : 'nessun obiettivo';
    const trend = Array.from({ length: 8 }, (_, i) => this.stats(-7 + i)), tv = trend.map(x => this.mval(k, x));
    const q = s.qa || {}, setQ = o => this.setState(x => ({ qa: Object.assign({}, x.qa, o) }));
    const dayK = selKey ? selKey : w === 0 ? tk : W.days[6];
    const cats = {}; if (k === 'spend') arr(s.items).filter(it => it.tipo === 'Spesa' && (selKey ? it.date === selKey : W.days.includes(it.date))).forEach(it => { cats[it.cat || 'Altro'] = (cats[it.cat || 'Altro'] || 0) + +it.amount; });
    const catL = Object.entries(cats).sort((a, b) => b[1] - a[1]), catMx = catL.length ? catL[0][1] : 1;
    const stat = (l, val, sub, c) => h('div', { style: css('display:flex;flex-direction:column;gap:3px;min-width:0') }, h('span', { style: css(LBL) }, l), h('span', { style: st(`font:500 30px/1 ${BIG}`, { color: c || P.hi }) }, val), sub && h('span', { style: css(`font-size:10px;color:${P.mute}`) }, sub));
    return [
      h('div', { key: 'wn' }, this.weekNav(w, nw => this.setDetail({ w: nw, sel: null }))),
      h('div', { key: 'sum', style: css('display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px') },
        stat(k === 'sleep' ? 'MEDIA' : k === 'workout' ? 'SESSIONI' : 'TOTALE', this.mfmt(k, v), status, k === 'spend' && t && v > t ? P.warn : null),
        stat('OBIETTIVO', t ? this.mfmt(k, t) : '—', k === 'sleep' ? 'a notte' : 'a settimana'),
        stat('SETT. PRIMA', this.mfmt(k, v0), diff == null ? '' : (better ? '▲ ' : '▼ ') + (k === 'workout' ? Math.abs(diff) : k === 'spend' ? euro(Math.abs(diff)) : hrs(Math.abs(diff))), diff == null ? P.dim : better ? P.acc : P.warn)),
      h('div', { key: 'b' }, this.head(selKey ? longDay(selKey).toUpperCase() : 'GIORNO PER GIORNO · TOCCA UNA BARRA', selKey ? 'SETTIMANA ×' : null, () => this.setDetail({ sel: null })),
        h('div', { style: { marginTop: 10 } }, this.bars({ vals: ser, labels: W.days.map(x => DOW[fromKey(x).getDay()].slice(0, 2)), aria: W.days.map(longDay), fmt: k === 'workout' ? x => x + "'" : k === 'spend' ? x => '€' + fmtN(x, 0) : x => fmtN(x), target: tDay, sel, onSel: i => this.setDetail({ sel: sel === i ? null : i }), future: W.days.map(x => x > tk), warn: x => x != null && (k === 'spend' ? x > tDay * 1.5 && tDay > 0 : k === 'sleep' ? x > 0 && x < t * .9 : false), height: 150 }))),
      k === 'spend' && catL.length > 0 && h('div', { key: 'cat', style: css('display:flex;flex-direction:column;gap:8px') }, this.head('CATEGORIE'),
        catL.map(([c, a], i) => h('div', { key: c, style: css('display:grid;grid-template-columns:88px 1fr 70px;gap:10px;align-items:center;font-size:11.5px') }, h('span', { style: { color: '#c9cdb0' } }, c),
          h('div', { style: css(`height:6px;background:${P.row};border-radius:3px;overflow:hidden`) }, h(Grow, { w: a / catMx * 100 + '%', delay: i * 70, style: { height: '100%', background: P.acc } })), h('span', { style: { textAlign: 'right', color: P.hi } }, euro(a))))),
      h('div', { key: 'add', style: Object.assign({ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 14px', border: `1px solid ${P.line2}`, borderRadius: 10 }, this.glass('rgba(207,224,106,.03)')) },
        this.head('AGGIUNGI · ' + relDay(dayK).toUpperCase()),
        h('div', { style: css('display:flex;gap:10px;align-items:flex-end') },
          this.fld(q.v, v => setQ({ v }), M.ph, { flex: k === 'spend' ? '0 0 110px' : 1 }, { inputMode: 'decimal', enterKeyHint: 'done', onKeyDown: e => { if (e.key === 'Enter') this.addEntry(k, dayK); } }),
          k === 'spend' && this.fld(q.t, t2 => setQ({ t: t2 }), 'Cosa? (es. pranzo)', { flex: 1 }, { enterKeyHint: 'done', onKeyDown: e => { if (e.key === 'Enter') this.addEntry(k, dayK); } }),
          this.btn('AGGIUNGI', () => this.addEntry(k, dayK), 'pri')),
        k === 'spend' && h('div', { style: css('display:flex;flex-wrap:wrap;gap:5px') }, CATS.map(c => this.chip(c, q.c === c, () => setQ({ c }))))),
      h('div', { key: 'l', style: css('display:flex;flex-direction:column') }, this.head(`VOCI · ${list.length}`),
        !list.length ? this.empty(selKey ? 'Niente registrato in questo giorno.' : 'Niente registrato in questa settimana.') :
          list.map((it, i) => h('div', { key: it.id, className: 'row', onClick: () => this.openDetail({ t: 'item', id: it.id, back: d }), role: 'button', style: st(`cursor:pointer;display:grid;grid-template-columns:74px 1fr auto 28px;gap:10px;align-items:center;padding:11px 0;border-bottom:1px solid ${P.row};font-size:12px`, rise(Math.min(i, 8))) },
            h('span', { style: { color: P.mute, fontSize: 10.5 } }, relDay(it.date)),
            h('span', { style: { color: P.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, k === 'spend' ? it.title + (it.cat ? ' · ' + it.cat.toLowerCase() : '') : it.title),
            h('span', { style: { color: P.hi } }, vf(it)),
            h('span', { onClick: e => { e.stopPropagation(); this.delItem(it.id); }, role: 'button', 'aria-label': 'Elimina', style: { cursor: 'pointer', textAlign: 'center', color: P.faint, fontSize: 15 } }, '×')))),
      h('div', { key: 'tr', style: css('display:flex;flex-direction:column;gap:10px') }, this.head('ULTIME 8 SETTIMANE · TOCCA PER APRIRE'),
        this.bars({ vals: tv, labels: trend.map(x => 'S' + isoWeek(x.ws)), fmt: x => k === 'spend' ? '€' + fmtN(x, 0) : k === 'workout' ? String(x) : fmtN(x), target: t, sel: w >= -7 ? 7 + w : null, onSel: i => this.setDetail({ w: i - 7, sel: null }), warn: x => x != null && k === 'spend' && t > 0 && x > t, height: 120, maxW: 40 })),
    ];
  }
  indexDetail(d) {
    const w = d.w || 0, W = this.stats(w), W0 = this.stats(w - 1), trend = Array.from({ length: 8 }, (_, i) => this.stats(-7 + i));
    const areas = AREA_KEYS.map(([k, n]) => [n, W.sc[k] == null ? 0 : W.sc[k], W.sc[k] != null && W.sc[k] < 60]), prev = AREA_KEYS.map(([k]) => W0.sc[k] || 0);
    const dl = W.index != null && W0.index != null ? W.index - W0.index : null;
    return [
      h('div', { key: 'wn' }, this.weekNav(w, nw => this.setDetail({ w: nw }))),
      h('div', { key: 'big', style: css('display:flex;align-items:flex-end;justify-content:space-between;gap:12px') },
        h('div', { style: css('display:flex;flex-direction:column;gap:4px') }, h('span', { style: css(LBL) }, 'INDICE · SU 100'), W.index == null ? h('span', { style: css(`font:500 72px/1 ${BIG};color:${P.faint}`) }, '—') : h(CountUp, { key: 'cu' + w, value: W.index, style: st(`font:500 72px/1 ${BIG};color:${P.hi}`) })),
        dl != null && h('span', { style: st('font-size:12px;padding-bottom:10px', { color: dl >= 0 ? P.acc : P.warn }) }, `${dl >= 0 ? '▲' : '▼'} ${Math.abs(dl)} sulla settimana prima`)),
      h('div', { key: 'n' }, this.vegaNote((!w && this.aiInsight()) || this.insight(w))),
      h('div', { key: 'r' }, h(Radar, { key: 'rd' + w, areas, prev }), this.radarKey()),
      h('div', { key: 'a', style: css('display:flex;flex-direction:column') }, this.head('AREE · TOCCA PER IL DETTAGLIO'),
        AREA_KEYS.map(([k, n], i) => { const v = W.sc[k], bad = v != null && v < 60;
          return h('div', { key: k, className: 'row', onClick: () => this.openDetail(AREA_OPEN(k, w, d)), role: 'button', style: st(`cursor:pointer;display:grid;grid-template-columns:96px 1fr 44px 14px;gap:10px;align-items:center;padding:11px 0;border-bottom:1px solid ${P.row};font-size:12px`, rise(i)) },
            h('div', { style: css('display:flex;flex-direction:column;gap:2px') }, h('span', { style: { color: P.ink } }, n), h('span', { style: { color: P.mute, fontSize: 9.5 } }, this.areaText(k, W))),
            h('div', { style: css(`height:6px;background:${P.row};border-radius:3px;overflow:hidden`) }, h(Grow, { w: (v || 0) + '%', delay: 120 + i * 80, style: { height: '100%', background: bad ? P.warn : P.acc } })),
            h('span', { style: { textAlign: 'right', color: v == null ? P.faint : bad ? P.warn : P.hi } }, v == null ? '—' : v + '%'), h('span', { style: { color: P.faint } }, '›')); })),
      h('div', { key: 't', style: css('display:flex;flex-direction:column;gap:10px') }, this.head('ULTIME 8 SETTIMANE'),
        this.bars({ vals: trend.map(x => x.index), labels: trend.map(x => 'S' + isoWeek(x.ws)), fmt: x => String(Math.round(x)), sel: w >= -7 ? 7 + w : null, onSel: i => this.setDetail({ w: i - 7 }), height: 120, maxW: 40 })),
      h('span', { key: 'how', style: css(`font-size:10.5px;line-height:1.6;color:${P.mute}`) }, 'Come si calcola: ogni area vale da 0 a 100 rispetto al tuo obiettivo, in proporzione ai giorni già passati della settimana. L’indice è la media delle aree che hanno dati.'),
    ];
  }
  habitsDetail(d) {
    const s = this.state, w = d.w || 0, W = this.stats(w), hb = arr(s.habits), tk = todayKey(), q = s.qa || {};
    const best = hb.map(x => [x, streakOf(s, x.id)]).sort((a, b) => b[1] - a[1])[0];
    return [
      h('div', { key: 'wn' }, this.weekNav(w, nw => this.setDetail({ w: nw }))),
      h('div', { key: 'sum', style: css('display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px') },
        ...[['COMPLETATE', W.sc.habits == null ? '—' : W.sc.habits + '%'], ['OGGI', hb.length ? `${hb.filter(x => (s.checks || {})[tk] && s.checks[tk][x.id]).length}/${hb.length}` : '—'], ['SERIE MIGLIORE', best && best[1] ? best[1] + 'g' : '—']].map(([l, v]) =>
          h('div', { key: l, style: css('display:flex;flex-direction:column;gap:3px') }, h('span', { style: css(LBL) }, l), h('span', { style: css(`font:500 30px/1 ${BIG};color:${P.hi}`) }, v)))),
      !hb.length ? h('div', { key: 'e' }, this.empty('Nessuna abitudine. Aggiungine una qui sotto o dillo a VEGA: «meditare ogni mattina».')) :
        h('div', { key: 'g', style: css('display:flex;flex-direction:column') },
          h('div', { style: css(`display:grid;grid-template-columns:minmax(0,1fr) repeat(7,26px) 26px;gap:5px;align-items:end;padding-bottom:8px;border-bottom:1px solid ${P.line}`) }, h('span', { style: css(LBL) }, 'TOCCA PER SPUNTARE'),
            W.days.map(x => h('span', { key: x, style: st('font-size:8.5px;text-align:center;line-height:1.3', { color: x === tk ? P.acc : P.mute }) }, DOW[fromKey(x).getDay()].slice(0, 1), h('br'), fromKey(x).getDate())), h('span')),
          hb.map((x, i) => h('div', { key: x.id, style: st(`display:grid;grid-template-columns:minmax(0,1fr) repeat(7,26px) 26px;gap:5px;align-items:center;padding:10px 0;border-bottom:1px solid ${P.row}`, rise(i)) },
            h('div', { style: css('display:flex;flex-direction:column;gap:2px;min-width:0') }, h('span', { style: css(`font-size:12px;color:${P.ink};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`) }, x.name), h('span', { style: css(`font-size:9.5px;color:${P.mute}`) }, `serie ${streakOf(s, x.id)} ${streakOf(s, x.id) === 1 ? 'giorno' : 'giorni'}`)),
            W.days.map(k => { const on = !!((s.checks || {})[k] && s.checks[k][x.id]), fut = k > tk;
              return h('div', { key: k, onClick: e => { e.stopPropagation(); if (!fut) this.toggleCheck(k, x.id); }, role: 'checkbox', 'aria-checked': on, 'aria-label': `${x.name} ${longDay(k)}`, style: { cursor: fut ? 'default' : 'pointer', width: 26, height: 26, borderRadius: 7, boxSizing: 'border-box', border: `1.5px solid ${on ? P.acc : fut ? P.row : P.line2}`, background: on ? P.acc : 'transparent', boxShadow: on ? `0 0 8px rgba(${P.rgb},.45)` : 'none', opacity: fut ? .4 : 1, color: P.bg, fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all .2s' } }, on ? '✓' : ''); }),
            h('span', { onClick: e => { e.stopPropagation(); this.delHabit(x.id); }, role: 'button', 'aria-label': 'Elimina ' + x.name, style: { cursor: 'pointer', textAlign: 'center', fontSize: s.arm === x.id ? 9 : 15, color: s.arm === x.id ? P.warn : P.faint, fontWeight: s.arm === x.id ? 600 : 400 } }, s.arm === x.id ? 'OK?' : '×')))),
      h('div', { key: 'add', style: css('display:flex;flex-direction:column;gap:10px') }, this.head('NUOVA ABITUDINE'),
        h('div', { style: css('display:flex;gap:8px;align-items:flex-end') }, this.fld(q.t, t => this.setState(x => ({ qa: Object.assign({}, x.qa, { t }) })), 'Es. leggere 20 minuti', null, { enterKeyHint: 'done', onKeyDown: e => { if (e.key === 'Enter') this.addHabit(q.t); } }), this.btn('AGGIUNGI', () => this.addHabit(q.t), 'pri')),
        h('div', { style: css('display:flex;flex-wrap:wrap;gap:5px') }, HABIT_SUGGEST.filter(n => !hb.some(x => normStr(x.name) === normStr(n))).map(n => this.chip('+ ' + n, false, () => this.addHabit(n), n)))),
    ];
  }
  itemDetail(d) {
    const s = this.state, it = arr(s.items).find(i => i.id === d.id), dr = s.draft;
    if (!it || !dr) return [h('span', { key: 'x', style: { color: P.mute, fontSize: 12 } }, 'Questa voce non esiste più.')];
    const set = o => this.setState(x => ({ draft: Object.assign({}, x.draft, o) }));
    const row = (l, kid, key) => h('div', { key: key || l, style: css('display:flex;flex-direction:column;gap:6px') }, h('span', { style: css(LBL) }, l), kid);
    const dt = (type, v, on, l) => h('input', { type, value: v || '', 'aria-label': l, onChange: e => on(e.target.value), onClick: e => e.stopPropagation(), style: { background: 'transparent', border: 'none', borderBottom: `1px solid ${P.line2}`, outline: 'none', padding: '9px 2px', fontSize: IS_PHONE ? 16 : 13.5, fontFamily: 'inherit', color: P.hi, colorScheme: 'dark', width: '100%', minWidth: 0 } });
    const plan = ['Evento', 'Attività', 'Nota'].includes(dr.tipo);
    return [
      h('div', { key: 'tp', style: css('display:flex;justify-content:space-between;align-items:center;gap:10px') }, h('span', { style: css(`font:500 30px/1.05 ${BIG};color:${P.hi};min-width:0`) }, dr.tipo === 'Misura' ? METRIC[dr.metric].label : dr.tipo), h('span', { style: css(LBL) }, 'registrato ' + relDay(dkey(new Date(it.ts || Date.now()))))),
      plan && row('TIPO', this.seg([['Evento', 'Evento'], ['Attività', 'Attività'], ['Nota', 'Nota']], dr.tipo, k => set({ tipo: k, time: k === 'Evento' ? (dr.time || '09:00') : dr.time }))),
      dr.tipo !== 'Misura' && row(dr.tipo === 'Nota' ? 'TESTO' : 'TITOLO', this.fld(dr.title, v => set({ title: v }), 'Titolo')),
      h('div', { key: 'dt', style: css('display:grid;grid-template-columns:1fr 1fr;gap:14px') }, row('GIORNO', dt('date', dr.date, v => set({ date: v }), 'Giorno'), 'g'), (dr.tipo === 'Evento' || dr.tipo === 'Attività') && row('ORA', dt('time', dr.time, v => set({ time: v }), 'Ora'), 'o')),
      dr.tipo === 'Spesa' && row('IMPORTO €', this.fld(dr.amount, v => set({ amount: v }), 'Importo', null, { inputMode: 'decimal' })),
      dr.tipo === 'Spesa' && row('CATEGORIA', h('div', { style: css('display:flex;flex-wrap:wrap;gap:5px') }, CATS.map(c => this.chip(c, dr.cat === c, () => set({ cat: c }))))),
      dr.tipo === 'Misura' && row(dr.metric === 'workout' ? 'MINUTI' : 'ORE', this.fld(dr.value, v => set({ value: v }), 'Valore', null, { inputMode: 'decimal' })),
      dr.tipo === 'Attività' && h('div', { key: 'dn', onClick: () => set({ done: !dr.done }), role: 'button', style: css('cursor:pointer;display:flex;gap:10px;align-items:center;font-size:12.5px') }, this.box(dr.done, () => set({ done: !dr.done }), 'Fatta'), h('span', { style: { color: dr.done ? P.acc : P.ink } }, dr.done ? 'Fatta' : 'Da fare')),
      plan && row('AREA', h('div', { style: css('display:flex;flex-wrap:wrap;gap:5px') }, ['Lavoro', 'Salute', 'Casa', 'Finanze', 'Crescita', 'Personale'].map(a => this.chip(a, dr.area === a, () => set({ area: a }))))),
      h('div', { key: 'bt', style: css('display:flex;gap:8px;margin-top:4px') }, this.btn(s.arm === dr.id ? 'TOCCA DI NUOVO' : 'ELIMINA', () => this.delDraft(), 'warn', { flex: '0 0 auto' }), this.btn('SALVA', () => this.saveDraft(), 'pri', { flex: 1 })),
    ];
  }
  listDetail(d) {
    const s = this.state, f = (s.find || '').toLowerCase().trim(), tk = todayKey(), q = s.qa || {}, notes = d.t === 'notes';
    const all = arr(s.items).filter(it => it.tipo === (notes ? 'Nota' : 'Attività') && (!f || (it.title || '').toLowerCase().includes(f)));
    const row = (it, i) => h('div', { key: it.id, className: 'row', onClick: () => this.openDetail({ t: 'item', id: it.id, back: d }), role: 'button', style: st(`cursor:pointer;display:flex;gap:12px;align-items:center;padding:11px 0;border-bottom:1px solid ${P.row}`, rise(Math.min(i, 8))) },
      !notes && this.box(it.done, () => this.toggleTask(it.id), 'Fatta'),
      h('span', { style: st('flex:1;min-width:0;font-size:12.5px;line-height:1.5', { color: it.done ? P.mute : P.ink, textDecoration: it.done ? 'line-through' : 'none', whiteSpace: notes ? 'normal' : 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }) }, it.title),
      h('span', { style: st('font-size:10px;white-space:nowrap', { color: !notes && !it.done && it.date < tk ? P.warn : P.mute }) }, relDay(it.date) + (it.time ? ' · ' + it.time : '')));
    const grp = (l, list) => list.length > 0 && h('div', { key: l, style: css('display:flex;flex-direction:column') }, this.head(l + ' · ' + list.length), list.map(row));
    const by = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || '');
    const add = () => { if ((q.t || '').trim()) { this.quickAdd(q.t, tk, notes ? 'Nota' : 'Attività'); this.setState(x => ({ qa: Object.assign({}, x.qa, { t: '' }) })); } };
    return [
      h('div', { key: 'add', style: css('display:flex;gap:8px;align-items:flex-end') }, this.fld(q.t, t => this.setState(x => ({ qa: Object.assign({}, x.qa, { t }) })), notes ? 'Nuova nota…' : 'Nuova attività (es. chiamare Marco domani)', null, { enterKeyHint: 'done', onKeyDown: e => { if (e.key === 'Enter') add(); } }), this.btn('AGGIUNGI', add, 'pri')),
      h('div', { key: 'f' }, this.fld(s.find, v => this.setState({ find: v }), 'Cerca…', { fontSize: IS_PHONE ? 16 : 12, color: P.ink })),
      ...(notes ? [grp('NOTE', all.sort((a, b) => (b.ts || 0) - (a.ts || 0)))] : [
        grp('IN RITARDO', all.filter(it => !it.done && it.date < tk).sort(by)),
        grp('OGGI', all.filter(it => !it.done && it.date === tk).sort(by)),
        grp('PROSSIME', all.filter(it => !it.done && it.date > tk).sort(by)),
        grp('FATTE', all.filter(it => it.done).sort((a, b) => by(b, a)).slice(0, 30))]),
      !all.length && h('div', { key: 'e' }, this.empty(f ? 'Nessun risultato.' : notes ? 'Nessuna nota. Scrivi «idea: …» a VEGA o aggiungine una qui.' : 'Nessuna attività.')),
    ];
  }
  profileDetail() {
    const s = this.state, pr = s.profile || {}, set = o => this.setState(x => ({ profile: Object.assign({}, x.profile, o) }));
    return [
      h('div', { key: 'n', style: css('display:flex;flex-direction:column;gap:6px') }, h('span', { style: css(LBL) }, 'NOME'), this.fld(pr.name, v => set({ name: v }), 'Il tuo nome', { fontSize: 20 })),
      h('div', { key: 'g', style: css('display:flex;flex-direction:column;gap:6px') }, h('span', { style: css(LBL) }, 'OBIETTIVI SETTIMANALI'),
        TGT.map(([k, l, u, d, mn, mx, f]) => this.stepper(k, l, u, f(+pr[k] || 0), () => set({ [k]: Math.max(mn, Math.round(((+pr[k] || 0) - d) * 10) / 10) }), () => set({ [k]: Math.min(mx, Math.round(((+pr[k] || 0) + d) * 10) / 10) })))),
      h('div', { key: 'h' }, this.btn('GESTISCI LE ABITUDINI ›', () => this.openDetail({ t: 'habits', w: 0, back: { t: 'profile' } }), null, { width: '100%' })),
      pr.since && h('span', { key: 's', style: css(`font-size:10.5px;color:${P.mute}`) }, 'Con VEGA dal ' + longDay(pr.since) + '. Le modifiche si salvano subito, anche sull’altro dispositivo.'),
    ];
  }

  /* ───── agenda ───── */
  weekDays() { const ws = weekStart(fromKey(this.state.sel)); return Array.from({ length: 7 }, (_, i) => dkey(addDays(ws, i))); }
  indexTrend(height) {
    const tr = Array.from({ length: 8 }, (_, i) => this.stats(-7 + i));
    return this.bars({ vals: tr.map(x => x.index), labels: tr.map(x => 'S' + isoWeek(x.ws)), fmt: x => String(Math.round(x)), sel: 7, height, maxW: 30, gap: 8 });
  }
  metricCard(k) {
    const W = this.stats(0), M = METRIC[k], v = this.mval(k, W), t = this.mtgt(k);
    const ser = { deep: W.deep, sleep: W.sleepD.map(x => x || 0), workout: W.work, spend: W.spend }[k], mx = Math.max(...ser) || 1, ti = W.days.indexOf(todayKey());
    const bad = (k === 'spend' && t && v > t) || (k === 'sleep' && v != null && t && v < t * .9), pct = v == null || !t ? 0 : Math.min(100, v / t * 100);
    return this.tapCard(k, () => this.openDetail({ t: 'metric', k, w: 0 }), [
      h('span', { key: 'l', style: css(LBL) }, M.short),
      h('div', { key: 'v', style: css('display:flex;align-items:baseline;gap:5px;flex-wrap:wrap') }, h('span', { style: st(`font:500 30px/1 ${BIG}`, { color: bad ? P.warn : P.hi }) }, this.mfmt(k, v)), t ? h('span', { style: css(`font-size:10px;color:${P.mute}`) }, '/ ' + this.mfmt(k, t)) : null),
      h('div', { key: 's', 'aria-hidden': true, style: css('display:flex;align-items:flex-end;gap:3px;height:28px') }, ser.map((x, i) => h('div', { key: i, style: { flex: 1, height: Math.max(2, x / mx * 28), borderRadius: 1.5, background: i === ti ? P.acc : `rgba(${P.rgb},${x ? .4 : .12})`, transition: 'height .6s' } }))),
      h('div', { key: 'p', style: css(`height:2px;background:${P.row};position:relative`) }, h(Grow, { w: pct + '%', delay: 150, style: { position: 'absolute', left: 0, top: 0, height: 2, background: bad ? P.warn : P.acc, boxShadow: `0 0 6px ${bad ? P.warn : P.acc}` } })),
    ], { display: 'flex', flexDirection: 'column', gap: 9, padding: '12px 13px 12px', minWidth: 0 });
  }
  metricGrid() { return h('div', { key: 'mg', style: css('display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px') }, ['deep', 'sleep', 'workout', 'spend'].map(k => this.metricCard(k))); }
  radarCard() {
    const W = this.stats(0), W0 = this.stats(-1);
    return this.tapCard('rad', () => this.openDetail({ t: 'index', w: 0 }), [h('div', { key: 'l', style: css(LBL + ';padding:0 12px') }, 'AREE · TOCCA PER IL DETTAGLIO'), h('div', { key: 'r', style: { padding: '6px 12px 14px' } }, h(Radar, { areas: AREA_KEYS.map(([k, n]) => [n, W.sc[k] || 0, W.sc[k] != null && W.sc[k] < 60]), prev: AREA_KEYS.map(([k]) => W0.sc[k] || 0) }), this.radarKey())], { padding: '10px 0 0' });
  }
  habitsCard() {
    const s = this.state, hb = arr(s.habits), tk = todayKey(), c = s.checks || {};
    return this.tapCard('hab', () => this.openDetail({ t: 'habits', w: 0 }), [
      h('div', { key: 'h' }, this.head('ABITUDINI · OGGI', hb.length ? `${hb.filter(x => c[tk] && c[tk][x.id]).length}/${hb.length}` : null)),
      !hb.length ? h('div', { key: 'e' }, this.empty('Nessuna abitudine. Tocca per aggiungerne.')) :
        h('div', { key: 'l', style: css('display:flex;flex-direction:column;gap:2px') }, hb.map(x => { const on = !!(c[tk] && c[tk][x.id]), n = streakOf(s, x.id);
          return h('div', { key: x.id, style: css('display:flex;gap:10px;align-items:center;padding:6px 0;font-size:12px') }, this.box(on, () => this.toggleCheck(tk, x.id), x.name), h('span', { style: st('flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', { color: on ? P.hi : P.ink }) }, x.name), n > 0 && h('span', { style: css(`font-size:9.5px;color:${P.acc}`) }, n + 'g')); })),
    ], { display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 14px' });
  }
  tasksCard() {
    const s = this.state, tk = todayKey(), open = arr(s.items).filter(it => it.tipo === 'Attività' && !it.done && it.date <= tk).sort((a, b) => a.date.localeCompare(b.date)), notes = arr(s.items).filter(it => it.tipo === 'Nota');
    return h('div', { key: 'tn', style: css('display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px') },
      this.tapCard('tk', () => this.openDetail({ t: 'tasks' }), [h('span', { key: 'l', style: css(LBL) }, 'DA FARE'), h('span', { key: 'v', style: css(`font:500 30px/1 ${BIG};color:${P.hi}`) }, String(open.length)), h('span', { key: 's', style: css(`font-size:10.5px;line-height:1.5;color:${P.mute};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`) }, open[0] ? open[0].title : 'tutto fatto')], { display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 13px', minWidth: 0 }),
      this.tapCard('nt', () => this.openDetail({ t: 'notes' }), [h('span', { key: 'l', style: css(LBL) }, 'NOTE'), h('span', { key: 'v', style: css(`font:500 30px/1 ${BIG};color:${P.hi}`) }, String(notes.length)), h('span', { key: 's', style: css(`font-size:10.5px;line-height:1.5;color:${P.mute};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`) }, notes.length ? notes.sort((a, b) => (b.ts || 0) - (a.ts || 0))[0].title : 'nessuna nota')], { display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 13px', minWidth: 0 }));
  }
  ready() { const s = this.state; return !FB || s.offline || (!!s.user && s.synced); }
  fromRemote(v) {
    const o = {};
    SHARED.forEach(k => { o[k] = k === 'items' || k === 'memory' || k === 'chat' ? arr(v[k]) : k === 'habits' ? arr(v[k]).filter((x, i, a) => x && x.name && a.findIndex(y => y && y.name && normStr(y.name) === normStr(x.name)) === i) : k === 'checks' ? (v[k] || {}) : k === 'profile' ? (v[k] || null) : v[k] !== undefined ? v[k] : this.state[k]; });
    return o;
  }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

ReactDOM.createRoot(document.getElementById('root')).render(h(App));
window.__vegaStarted = true;
})();
