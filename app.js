/* VEGA — HUD edition. Standalone React app (no build step). */
(() => {
'use strict';
const h = React.createElement;

// CSS declaration string → React style object (cached).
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

/* On a phone (or installed) VEGA fills the screen; on desktop it sits in a device mock-up. */
const mq = q => window.matchMedia && window.matchMedia(q).matches;
const MOBILE = mq('(max-width: 600px)') || mq('(display-mode: standalone)') || !!navigator.standalone;
const VH = window.innerHeight;
const TOP = MOBILE ? 'calc(env(safe-area-inset-top) + 6px)' : '50px';
const SAFE_B = MOBILE ? 'env(safe-area-inset-bottom)' : '18px';
const SHORT = MOBILE ? VH < 680 : false;

/* Saved between visits (this device only). */
const SAVE_KEY = 'vega-v2';
const SAVED = ['items', 'sources', 'tgt', 'persona', 'voice', 'calm', 'briefing', 'locked', 'onboarded', 'theme'];
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } };

/* Colour themes. */
const THEMES = {
  verde: { label: 'Verde', acc: '#46ff7a', rgb: '70,255,122', warn: '#ff4d3d', ink: '#e4f7e8', dim: '#8fa894', mute: '#55695a', line: '#1c2a1f', bg: '#030604' },
  mono: { label: 'Mono', acc: '#f4f4f4', rgb: '244,244,244', warn: '#9c9c9c', ink: '#eeeeee', dim: '#9a9a9a', mute: '#5c5c5c', line: '#262626', bg: '#020202' },
  ciano: { label: 'Ciano', acc: '#5cf2d6', rgb: '92,242,214', warn: '#ff6f91', ink: '#e2f7f4', dim: '#8aa8a3', mute: '#4f6a66', line: '#16302c', bg: '#020909' },
  ambra: { label: 'Ambra', acc: '#ffb24a', rgb: '255,178,74', warn: '#ff5a36', ink: '#f7ebdc', dim: '#a8957d', mute: '#6a5a43', line: '#2e2416', bg: '#070402' },
  rosa: { label: 'Rosa', acc: '#ff5fb0', rgb: '255,95,176', warn: '#ff3d63', ink: '#fbe4f0', dim: '#ad8a9c', mute: '#6c5060', line: '#33182a', bg: '#090207' },
};
const pad2 = n => String(n).padStart(2, '0');
const clock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;

/* ───────────── Particle field: a flowing ribbon with a grainy edge ───────────── */
const FS = {
  idle: { spd: .5, amp: .15, ripple: 0, bright: .72, scan: 0 },
  listening: { spd: .8, amp: .3, ripple: .4, bright: .86, scan: 0 },
  voice: { spd: 1.3, amp: .65, ripple: 1, bright: 1, scan: 0 },
  working: { spd: 2.4, amp: .25, ripple: .2, bright: .95, scan: 1 },
  speaking: { spd: 1, amp: .42, ripple: .7, bright: 1, scan: .3 },
};
const nz = (x, y, t) => Math.sin(x * 2.1 + t * .6) * Math.sin(y * 1.8 - t * .45) + .5 * Math.sin(x * 4.2 - t * .9 + y);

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
    const N = this.props.count || 2600, P = [], OFF = [-.62, -.34, -.1, .12, .38];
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
    x.font = '8px "JetBrains Mono", monospace'; x.textAlign = 'right';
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
    // ribbon stripes
    x.lineWidth = 1.4; x.strokeStyle = '#f6f8f6';
    for (const v of [-.62, -.34, -.1, .12, .38]) {
      x.globalAlpha = .16 * b; x.beginPath();
      for (let u = .02; u <= 1.001; u += .02) {
        const [cx, cy] = this.pt(u, T, amp), [qx, qy] = this.pt(u + .01, T, amp), dx = qx - cx, dy = qy - cy, ln = Math.hypot(dx, dy) || 1;
        const off = v * H * (.055 + .26 * u), px = cx - dy / ln * off, py = cy + dx / ln * off;
        u < .03 ? x.moveTo(px, py) : x.lineTo(px, py);
      }
      x.stroke();
    }
    // soft glow along the ribbon
    const [gx, gy] = this.pt(.55, T, amp), gr = x.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * .55);
    gr.addColorStop(0, `rgba(${th.rgb},${.13 * b})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 1; x.fillStyle = gr; x.fillRect(0, 0, W, H);
    for (const [col, test] of groups) {
      x.fillStyle = col;
      for (const p of this.P) {
        if (!test(p)) continue;
        const u = p.u, [cx, cy] = this.pt(u, T, amp), [nx2, ny2] = this.pt(u + .01, T, amp);
        let dx = nx2 - cx, dy = ny2 - cy; const len = Math.hypot(dx, dy) || 1; const nx = -dy / len, ny = dx / len;
        const w = H * (.055 + .26 * u);
        let off = p.v * w;
        if (p.k === 1) off += nz(u * 6, p.ph, T * .7) * w * .35 * (1 + amp * 2);
        const px = cx + nx * off, py = cy + ny * off;
        const pulse = L.ripple * Math.exp(-((u - pp) ** 2) / .003);
        const fade = Math.min(1, u * 6) * Math.min(1, (1 - u) * 8);
        let al = (p.k === 0 ? .42 : .62 + .3 * Math.sin(T * 1.7 + p.ph)) * b * fade + pulse * .5;
        x.globalAlpha = Math.max(0, Math.min(1, al));
        const z = p.k === 0 ? 1.1 + p.s * .9 : 1 + p.s * p.s * 2.8 + pulse * 1.6;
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
const C = { acc: 'var(--acc)', warn: 'var(--warn)', ink: 'var(--ink)', dim: 'var(--dim)', mute: 'var(--mute)', line: 'var(--line)', bg: 'var(--bg)', soft: 'rgba(var(--rgb),.08)' };
const LBL = 'font-size:8.5px;letter-spacing:.18em;text-transform:uppercase;color:var(--mute)';
const WEEK_H = [6.5, 4.1, 5.2, 3.4, 6.0, 2.2, 1.0];
const INDEX_HIST = [61, 66, 64, 70, 69, 72, 74, 78];

class App extends React.Component {
  constructor(p) {
    super(p);
    this.state = {
      screen: 'onb', step: 0, ph: 'idle', text: '', parsed: null, n: 0, log: [], typing: false,
      sources: { Agenda: true, Salute: true, Banca: false, Note: true, Abitudini: false },
      tgt: { deep: 5, steps: 60, budget: 280 }, day: 0, items: [],
      persona: 'analyst', voice: true, calm: false, briefing: true, locked: false, toast: '', toastOn: false,
      onboarded: false, theme: 'verde', now: Date.now(), wipeArm: false,
    };
    const saved = load();
    SAVED.forEach(k => { if (saved[k] !== undefined) this.state[k] = saved[k]; });
    if (!THEMES[this.state.theme]) this.state.theme = 'verde';
    this.timers = []; this.inputRef = React.createRef();
  }
  componentDidMount() {
    if (this.state.onboarded) this.enterHome();
    this.tick = setInterval(() => this.setState({ now: Date.now() }), 1000);
    this.paintChrome();
  }
  componentDidUpdate(_, prev) {
    const o = {}; SAVED.forEach(k => { o[k] = this.state[k]; });
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) {}
    if (prev.theme !== this.state.theme) this.paintChrome();
  }
  componentWillUnmount() { clearInterval(this.tick); this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); }
  paintChrome() {
    const t = THEMES[this.state.theme];
    document.body.style.background = t.bg; document.documentElement.style.background = t.bg;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t.bg);
  }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  flashToast(t) { this.setState({ toast: t, toastOn: true }); clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toastOn: false }), 1900); }
  push(lines) { const ts = clock(new Date()); this.setState(s => ({ log: [...s.log, ...lines.map(l => ({ ts, ...l }))].slice(-14) })); }
  enterHome() {
    this.setState({ screen: 'home', onboarded: true, log: [{ ts: clock(new Date()), t: this.state.briefing ? 'Buongiorno. Priorità di oggi: il deck, entro le 14:00.' : 'Buongiorno. Tocca il campo per parlare.' }] });
  }
  go(k) { if (k === 'home' && this.state.screen === 'home') return; this.setState({ screen: k, wipeArm: false }); }
  openType() { if (['think', 'speak', 'listen'].includes(this.state.ph)) return; this.setState({ typing: true, ph: this.state.ph === 'confirm' ? 'confirm' : 'input' }); this.later(() => this.inputRef.current && this.inputRef.current.focus(), 30); }
  wipe() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    this.setState({ items: [], locked: false, onboarded: false, screen: 'onb', step: 0, wipeArm: false, log: [] });
  }
  startVoice() {
    const s = this.state;
    if (s.ph === 'listen' && this.rec) { this.rec.stop(); return; }
    if (s.ph === 'listen' || s.ph === 'think' || s.ph === 'speak') return;
    window.speechSynthesis && window.speechSynthesis.cancel();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR && !this.srFailed) {
      try {
        const rec = new SR(); this.rec = rec;
        rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = false;
        let heard = false;
        rec.onresult = e => { heard = true; this.setState({ text: Array.from(e.results).map(r => r[0].transcript).join('') }); };
        rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { this.srFailed = true; this.rec = null; this.setState({ ph: 'idle' }, () => this.startVoice()); } };
        rec.onend = () => { this.rec = null; if (heard && this.state.text.trim()) { this.setState({ ph: 'input' }, () => this.submit()); } else if (this.state.ph === 'listen') this.setState({ ph: 'idle', text: '' }); };
        this.setState({ screen: 'home', ph: 'listen', text: '', parsed: null });
        rec.start(); return;
      } catch (e) { this.srFailed = true; }
    }
    // Fallback: simulated dictation of a sample phrase.
    const full = PHRASES[s.n % PHRASES.length];
    this.setState({ screen: 'home', ph: 'listen', text: '', parsed: null, n: s.n + 1 });
    let i = 0;
    const iv = setInterval(() => {
      i += 1; this.setState({ text: full.slice(0, i) });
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
      try { const u = new SpeechSynthesisUtterance(full); u.lang = 'it-IT'; u.rate = 1.02; const v = window.speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('it')); if (v) u.voice = v; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
    }
    this.setState({ ph: 'speak' }); this.push([{ t: '', ink: '#f3f5e2' }]);
    let i = 0;
    const iv = setInterval(() => {
      i += 2;
      this.setState(x => { const lg = x.log.slice(); lg[lg.length - 1] = { ...lg[lg.length - 1], t: full.slice(0, i) }; return { log: lg }; });
      if (i >= full.length) { clearInterval(iv); this.later(() => this.setState({ ph: 'idle' }), 500); }
    }, 26);
    this.timers.push(iv);
  }
  confirm() {
    const p = this.state.parsed; if (!p) return;
    this.setState(x => ({ ph: 'idle', parsed: null, items: [p, ...x.items] }));
    this.push([{ t: '✓ ' + p.title.toLowerCase() + ' · ' + DEST[p.tipo], ink: '#cfe06a' }]);
  }
  edit() { const p = this.state.parsed; this.setState({ ph: 'input', text: p ? p.title : '', parsed: null, typing: true }); this.later(() => this.inputRef.current && this.inputRef.current.focus(), 50); }
  cancel() { this.setState({ ph: 'idle', parsed: null, text: '' }); this.push([{ t: 'VEGA › annullato.', ink: '#6a6d55' }]); }

  /* ── small HUD pieces ── */
  panel(title, right, body, extra) {
    return h('div', { style: st('border:1px solid var(--line);background:rgba(255,255,255,.012);display:flex;flex-direction:column;min-width:0', extra || {}) },
      h('div', { style: css('display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 8px;border-bottom:1px solid var(--line)') },
        h('span', { style: css(LBL + ';color:var(--dim)') }, h('span', { style: { color: C.acc } }, '■ '), title),
        right != null && h('span', { style: css(LBL) }, right)),
      h('div', { style: css('padding:8px;min-width:0;display:flex;flex-direction:column;gap:6px;flex:1') }, body));
  }
  chip(label, on, onClick, key, warn) {
    return h('div', { key: key || label, onClick, role: 'button', 'aria-pressed': !!on, style: st('cursor:pointer;padding:7px 10px;font-size:11px;letter-spacing:.06em;transition:all .15s;user-select:none', { border: `1px solid ${on ? (warn ? C.warn : C.acc) : C.line}`, background: on ? (warn ? C.warn : C.acc) : 'transparent', color: on ? C.bg : C.dim, fontWeight: on ? 700 : 400 }) }, label);
  }
  btn(label, onClick, ghost) {
    return h('div', { className: 'press', onClick, role: 'button', style: st('cursor:pointer;text-align:center;padding:14px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;user-select:none', ghost ? { border: `1px solid ${C.acc}`, color: C.acc } : { background: C.acc, color: C.bg }) }, label);
  }
  sourceList() {
    const s = this.state;
    return Object.keys(s.sources).map(k => ({ k, on: s.sources[k], toggle: () => this.setState(x => ({ sources: { ...x.sources, [k]: !x.sources[k] } })) }));
  }
  agendaFor(day) {
    const s = this.state;
    const evs = EVENTS[day].map(([time, title, sub, tag]) => ({ time, title, sub, tag, vega: false }));
    const its = s.items.filter(i => (i.tipo === 'Evento' || i.tipo === 'Attività') && i.dayIdx === day).map(i => ({ time: i.time || '—', title: i.title, sub: 'registrato con VEGA', tag: i.area.toUpperCase(), vega: true }));
    const key = t => t === '—' ? 'zz' : t;
    return [...evs, ...its].sort((a, b) => key(a.time).localeCompare(key(b.time)));
  }
  header(title, right) {
    return h('div', { style: css('display:flex;justify-content:space-between;align-items:center;font-size:10px;letter-spacing:.16em') },
      h('span', { style: { color: C.ink, fontWeight: 700 } }, h('span', { style: { color: C.acc } }, '■ '), 'VEGA', h('span', { style: { color: C.mute, fontWeight: 400 } }, ' / ' + title)),
      h('span', { style: { color: C.dim } }, right));
  }

  /* ── screens ── */
  renderOnb() {
    const s = this.state, th = THEMES[s.theme];
    const tg = (key, label, step, fmt, min, max) => ({ key, label, text: fmt(s.tgt[key]),
      dec: () => this.setState(x => ({ tgt: { ...x.tgt, [key]: Math.max(min, x.tgt[key] - step) } })),
      inc: () => this.setState(x => ({ tgt: { ...x.tgt, [key]: Math.min(max, x.tgt[key] + step) } })) });
    const targets = [tg('deep', 'Deep work', 1, v => v + 'H', 1, 40), tg('steps', 'Passi', 5, v => v + 'K', 10, 140), tg('budget', 'Tetto spese', 20, v => '€' + v, 40, 2000)];
    const sq = { cursor: 'pointer', width: 34, height: 34, border: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.acc, userSelect: 'none' };
    const heads = [['SONO VEGA.', 'Tengo il conto, tu vai avanti.'], ['FONTI', 'Più fonti collegate, lettura più precisa. Puoi cambiarle dopo.'], ['OBIETTIVI', 'Ti misuro contro questi e contro te stesso della settimana scorsa.']];
    return h('div', { style: st('position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;overflow-y:auto;gap:14px', { padding: `${MOBILE ? 'calc(env(safe-area-inset-top) + 12px)' : '58px'} 20px calc(${SAFE_B} + 18px)` }) },
      this.header('AVVIO', `0${s.step + 1} / 03`),
      h('div', { style: st('position:relative;flex:none;border:1px solid var(--line)', { height: SHORT ? 190 : 250 }) },
        h(Field, { key: 'onb', count: 1800, theme: th, state: ['idle', 'listening', 'working'][s.step], calm: s.calm, links: [{ x: .3, y: .2, u: .45 }] }),
        h('div', { style: css('position:absolute;left:8px;top:10px;padding:5px 8px;border:1px solid var(--acc);background:var(--bg);font-size:9px;letter-spacing:.14em;color:var(--acc)') }, ['NUCLEO · ONLINE', 'FONTI · ' + Object.values(s.sources).filter(Boolean).length + '/5', 'CALIBRAZIONE'][s.step])),
      h('div', { style: css('display:flex;flex-direction:column;gap:8px') },
        h('span', { style: css('font-size:28px;line-height:1.05;font-weight:700;letter-spacing:.02em;color:var(--ink)') }, heads[s.step][0]),
        h('span', { style: css('font-size:12.5px;line-height:1.6;color:var(--dim)') }, heads[s.step][1])),
      s.step === 0 && this.panel('protocollo', 'v2', ['legge agenda, salute, spese, note', 'segnala cosa è cambiato', 'ti dice cosa conta adesso'].map((t, i) => h('div', { key: i, style: css('font-size:11.5px;color:var(--ink)') }, h('span', { style: { color: C.acc } }, `[${pad2(i + 1)}] `), t))),
      s.step === 1 && h('div', { style: css('display:flex;flex-direction:column;gap:6px') },
        this.sourceList().map(x => h('div', { key: x.k, onClick: x.toggle, role: 'switch', 'aria-checked': x.on, style: st('cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:11px 12px;font-size:12px', { border: `1px solid ${x.on ? C.acc : C.line}`, background: x.on ? C.soft : 'transparent' }) },
          h('span', { style: { color: x.on ? C.ink : C.dim } }, x.k),
          h('span', { style: st('font-size:9px;letter-spacing:.16em', { color: x.on ? C.acc : C.mute }) }, x.on ? '[ COLLEGATO ]' : '[ SPENTO ]')))),
      s.step === 2 && h('div', { style: css('display:flex;flex-direction:column;gap:6px') },
        targets.map(t => h('div', { key: t.key, style: css('display:flex;justify-content:space-between;align-items:center;padding:6px 6px 6px 12px;border:1px solid var(--line)') },
          h('span', { style: css('font-size:12px;color:var(--dim)') }, t.label),
          h('div', { style: css('display:flex;align-items:center;gap:8px') },
            h('div', { onClick: t.dec, style: sq, role: 'button', 'aria-label': 'Diminuisci ' + t.label }, '−'),
            h('span', { style: css('font-size:18px;font-weight:700;min-width:64px;text-align:center;color:var(--ink)') }, t.text),
            h('div', { onClick: t.inc, style: sq, role: 'button', 'aria-label': 'Aumenta ' + t.label }, '+'))))),
      h('div', { style: css('margin-top:auto;display:flex;flex-direction:column;gap:12px') },
        this.btn(s.step === 2 ? 'Inizia ›' : 'Continua ›', () => s.step < 2 ? this.setState({ step: s.step + 1 }) : this.enterHome()),
        h('div', { style: css('display:flex;justify-content:center;gap:4px') },
          [0, 1, 2].map(i => h('div', { key: i, style: st('height:3px;transition:all .3s', { width: i === s.step ? 26 : 10, background: i <= s.step ? C.acc : C.line }) })))));
  }

  renderHome() {
    const s = this.state, ph = s.ph, th = THEMES[s.theme];
    const busy = ph === 'think' || ph === 'listen';
    const line = ph === 'think' ? 'elaboro' : ph === 'listen' ? (s.text || 'ti ascolto') : ((s.log.filter(l => l.t).slice(-1)[0] || { t: '' }).t.replace(/^VEGA › /, ''));
    const p = s.parsed;
    const metrics = [['INDICE', '78', '▲4', C.acc], ['DEEP', '4,2H', '▲35%', C.acc], ['SONNO', '6:40', '▼38m', C.warn], ['SPESE', '€312', '▲€32', C.warn]];
    const callB = p ? `→ ${p.tipo.toLowerCase()} · ${p.area.toLowerCase()}` : ph === 'speak' ? '→ risposta · 0.94' : '→ priorità · deck 0.97';
    return h('div', { style: st('position:absolute;top:0;right:0;left:0;display:flex;flex-direction:column;gap:8px', { paddingTop: TOP, bottom: `calc(${SAFE_B} + 50px)`, paddingLeft: 12, paddingRight: 12 }) },
      // header + live metrics
      h('div', { style: css('display:flex;flex-direction:column;gap:7px;padding-top:6px') },
        this.header('LIFE OS', h(React.Fragment, null, clock(new Date(s.now)), h('span', { style: { color: C.acc, animation: 'blink 1.4s steps(1) infinite' } }, ' ● '), 'LIVE')),
        h('div', { style: css('display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line)') },
          metrics.map(([k, v, d, c], i) => h('div', { key: k, style: st('padding:6px 7px;display:flex;flex-direction:column;gap:2px;min-width:0', { borderLeft: i ? `1px solid ${C.line}` : 'none' }) },
            h('span', { style: css(LBL) }, k),
            h('span', { style: css('font-size:14px;font-weight:700;color:var(--ink);white-space:nowrap') }, v),
            h('span', { style: st('font-size:9px;white-space:nowrap', { color: c }) }, d)))),
        h('div', { style: css('height:1px;background:var(--line);position:relative') }, h('div', { style: css('position:absolute;left:0;top:-1px;height:3px;width:62%;background:var(--acc)') }))),
      // field
      h('div', { onClick: () => this.startVoice(), role: 'button', 'aria-label': 'Parla con VEGA', style: css('position:relative;flex:1 1 auto;min-height:190px;cursor:pointer;-webkit-tap-highlight-color:transparent;border:1px solid var(--line)') },
        h(Field, { key: 'home', count: SHORT ? 2000 : 2600, theme: th, state: CORE_ST[ph], calm: s.calm, links: [{ x: .36, y: .2, u: .4 }, { x: .6, y: .66, u: .58 }, { x: .5, y: .1, u: .86 }] }),
        h('div', { style: css('position:absolute;left:8px;top:8px;font-size:8.5px;letter-spacing:.16em;color:var(--mute)') }, 'CAMPO / ' + (ph === 'listen' ? 'VOCE' : 'MONO')),
        h('div', { style: css('position:absolute;left:4%;top:12%;padding:5px 8px;border:1px solid var(--ink);background:rgba(0,0,0,.55);font-size:9px;line-height:1.5;color:var(--ink);max-width:40%') },
          h('div', { style: css(LBL + ';color:var(--dim)') }, 'stato'), STAT[ph].toLowerCase()),
        h('div', { style: css('position:absolute;left:40%;top:3%;padding:3px 7px;background:var(--ink);color:var(--bg);font-size:9px;font-weight:700;letter-spacing:.1em') }, 'GATE 0.85'),
        h('div', { style: css('position:absolute;left:52%;top:68%;padding:4px 8px;background:var(--acc);color:var(--bg);font-size:10px;font-weight:700;white-space:nowrap;max-width:46%;overflow:hidden;text-overflow:ellipsis') }, callB),
        h('div', { style: css('position:absolute;left:8px;bottom:6px;font-size:8.5px;letter-spacing:.16em;color:var(--mute)') }, ph === 'listen' ? 'TOCCA PER FERMARE' : 'TOCCA PER PARLARE')),
      // VEGA output / confirmation
      this.panel('vega ›', STAT[ph], ph === 'confirm' && p
        ? [h('div', { key: 't', style: css('font-size:17px;font-weight:700;color:var(--ink);line-height:1.2') }, p.title),
          h('div', { key: 'f', style: css('display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:10.5px') },
            p.fields.map(([k, v]) => [h('span', { key: k + 'k', style: css(LBL + ';line-height:16px') }, k), h('span', { key: k + 'v', style: { color: C.acc } }, v)])),
          h('div', { key: 'b', style: css('display:flex;gap:6px;margin-top:4px') },
            h('div', { onClick: () => this.cancel(), role: 'button', style: css('cursor:pointer;flex:1;text-align:center;padding:9px 0;border:1px solid var(--line);font-size:10px;letter-spacing:.12em;color:var(--dim)') }, 'ANNULLA'),
            h('div', { onClick: () => this.edit(), role: 'button', style: css('cursor:pointer;flex:1;text-align:center;padding:9px 0;border:1px solid var(--line);font-size:10px;letter-spacing:.12em;color:var(--ink)') }, 'MODIFICA'),
            h('div', { onClick: () => this.confirm(), role: 'button', style: css('cursor:pointer;flex:1.3;text-align:center;padding:9px 0;background:var(--acc);font-size:10px;font-weight:700;letter-spacing:.12em;color:var(--bg)') }, 'CONFERMA ↵'))]
        : h('div', { style: st('font-size:13px;line-height:1.55;min-height:40px', { color: ph === 'listen' ? C.dim : C.ink }) }, line, busy && h('span', { style: { color: C.acc, animation: 'blink 1s steps(1) infinite' } }, ' █')),
        { flex: 'none' }),
      // log + week
      !SHORT && h('div', { style: css('display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:6px;flex:none;height:112px') },
        this.panel('log', s.log.length, s.log.filter(l => l.t).slice(-5).map((l, i) => h('div', { key: i, style: css('font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dim)') },
          h('span', { style: { color: C.mute } }, (l.ts || '') + ' '), h('span', { style: { color: /^✓/.test(l.t) ? C.acc : /^›/.test(l.t) ? C.ink : C.dim } }, l.t))), { overflow: 'hidden' }),
        this.panel('sett. 49', 'ore', h('div', { style: css('display:flex;align-items:flex-end;gap:4px;flex:1;min-height:0') },
          WEEK_H.map((v, i) => h('div', { key: i, style: css('flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;height:100%;justify-content:flex-end') },
            h('div', { style: st('width:100%', { height: `${v / 7 * 100}%`, background: i === 0 ? C.acc : 'rgba(var(--rgb),.35)' }) }),
            h('span', { style: st('font-size:7.5px', { color: i === 0 ? C.acc : C.mute }) }, DOW[i][0])))), { overflow: 'hidden' })),
      // prompt
      h('div', { style: css('flex:none;display:flex;align-items:center;gap:8px;border:1px solid var(--line);padding:0 0 0 10px;height:44px') },
        h('span', { style: { color: C.acc, fontWeight: 700 } }, '›'),
        s.typing
          ? h('input', {
            value: s.text, ref: this.inputRef, autoFocus: true, enterKeyHint: 'send', 'aria-label': 'Scrivi a VEGA', placeholder: 'scrivi a VEGA',
            onChange: e => this.setState({ text: e.target.value, ph: this.state.ph === 'idle' ? 'input' : this.state.ph }),
            onKeyDown: e => {
              if (e.key === 'Enter') { this.state.ph === 'confirm' && !this.state.text.trim() ? this.confirm() : this.submit(); }
              if (e.key === 'Escape') this.state.ph === 'confirm' ? this.cancel() : this.setState({ typing: false, text: '', ph: 'idle' });
            },
            onBlur: () => { if (!this.state.text.trim()) this.setState({ typing: false, ph: this.state.ph === 'input' ? 'idle' : this.state.ph }); },
            style: st('flex:1;min-width:0;background:transparent;border:none;outline:none;color:var(--ink);caret-color:var(--acc)', { fontSize: MOBILE ? 16 : 13 }),
          })
          : h('span', { onClick: () => this.openType(), style: css('flex:1;cursor:text;font-size:13px;color:var(--mute);height:100%;display:flex;align-items:center') }, 'scrivi a VEGA', h('span', { style: { color: C.acc, animation: 'blink 1s steps(1) infinite', marginLeft: 2 } }, '█')),
        h('div', { onClick: () => s.typing && s.text.trim() ? this.submit() : this.startVoice(), role: 'button', 'aria-label': s.typing && s.text.trim() ? 'Invia' : 'Parla', style: st('cursor:pointer;height:100%;padding:0 14px;display:flex;align-items:center;font-size:10px;font-weight:700;letter-spacing:.14em;border-left:1px solid var(--line)', { background: ph === 'listen' ? C.warn : 'transparent', color: ph === 'listen' ? C.bg : C.acc }) }, s.typing && s.text.trim() ? 'INVIA' : ph === 'listen' ? 'STOP' : 'VOCE')));
  }

  scroll(children) {
    return h('div', { style: st('position:absolute;left:0;right:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 14px 24px;display:flex;flex-direction:column;gap:14px', { top: TOP, bottom: `calc(${SAFE_B} + 50px)` }) }, children);
  }

  renderCal() {
    const s = this.state, agenda = this.agendaFor(s.day);
    return this.scroll([
      h('div', { key: 'h', style: { paddingTop: 6 } }, this.header('AGENDA', 'SETT. 49')),
      h('span', { key: 't', style: css('font-size:34px;font-weight:700;letter-spacing:.04em;color:var(--ink);line-height:1') }, 'DICEMBRE'),
      h('div', { key: 'w', style: css('display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px') },
        Array.from({ length: 7 }, (_, i) => {
          const on = i === s.day, n = EVENTS[i].length + s.items.filter(it => it.dayIdx === i && (it.tipo === 'Evento' || it.tipo === 'Attività')).length;
          return h('div', { key: i, onClick: () => this.setState({ day: i }), role: 'button', 'aria-pressed': on, style: st('cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0 7px;transition:all .15s', { border: `1px solid ${on ? C.acc : C.line}`, background: on ? C.acc : 'transparent' }) },
            h('span', { style: st('font-size:8px;letter-spacing:.12em', { color: on ? C.bg : C.mute }) }, DOW[i]),
            h('span', { style: st('font-size:17px;font-weight:700;line-height:1', { color: on ? C.bg : C.ink }) }, 6 + i),
            h('div', { style: css('display:flex;gap:2px;height:3px') }, Array.from({ length: Math.min(4, n) }, (_, j) => h('span', { key: j, style: { width: 4, height: 3, background: on ? C.bg : C.acc } }))));
        })),
      h('div', { key: 'l' }, this.panel(s.day === 0 ? 'oggi · domenica 06' : `${DOWL[s.day]} ${pad2(6 + s.day)}`, `${agenda.length} voci`,
        agenda.length ? agenda.map((e, i) => h('div', { key: i, style: st('display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:10px;align-items:baseline;padding:9px 0', { borderTop: i ? `1px solid ${C.line}` : 'none' }) },
          h('span', { style: css('font-size:11px;color:var(--acc)') }, e.time),
          h('div', { style: css('display:flex;flex-direction:column;gap:2px;min-width:0') },
            h('span', { style: css('font-size:13px;color:var(--ink)') }, e.title),
            h('span', { style: css('font-size:10px;color:var(--mute)') }, e.sub)),
          h('span', { style: st('font-size:8.5px;letter-spacing:.12em;padding:2px 5px', e.vega ? { background: C.acc, color: C.bg, fontWeight: 700 } : { border: `1px solid ${C.line}`, color: C.dim }) }, e.tag)))
          : h('div', { style: css('padding:28px 0;text-align:center;font-size:11px;color:var(--mute)') }, '// nessun evento · blocco libero'))),
    ]);
  }

  renderReview() {
    const s = this.state;
    const rows = [['Deep work', '4,2h', '3,1h', 4.2, 3.1, 1], ['Allenamenti', '3', '2', 3, 2, 1], ['Sonno medio', '6:40', '7:18', 6.67, 7.3, 0], ['Spese', '€312', '€280', 312, 280, 0], ['Diario', '5/7', '3/7', 5, 3, 1]];
    const targets = [['Deep work', 4.2, s.tgt.deep, 'h'], ['Passi', 41, s.tgt.steps, 'k'], ['Spese', 312, s.tgt.budget, '€']];
    const mx = Math.max(...INDEX_HIST), mn = Math.min(...INDEX_HIST);
    const pts = INDEX_HIST.map((v, i) => `${i / (INDEX_HIST.length - 1) * 100},${30 - (v - mn) / (mx - mn) * 26 - 2}`).join(' ');
    return this.scroll([
      h('div', { key: 'h', style: { paddingTop: 6 } }, this.header('REVIEW', 'SETT. 49 vs 48')),
      h('div', { key: 'i', style: css('display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:end') },
        h('div', { style: css('display:flex;flex-direction:column') },
          h('span', { style: css(LBL) }, 'life index'),
          h('span', { style: css('font-size:64px;font-weight:700;line-height:.95;color:var(--ink)') }, '78'),
          h('span', { style: css('font-size:11px;color:var(--acc)') }, '▲ 4 vs S48')),
        h('div', { style: css('display:flex;flex-direction:column;gap:4px') },
          h('svg', { viewBox: '0 0 100 30', preserveAspectRatio: 'none', style: { width: '100%', height: 56, overflow: 'visible' } },
            h('polyline', { points: pts, fill: 'none', stroke: 'var(--acc)', strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' }),
            INDEX_HIST.map((v, i) => h('rect', { key: i, x: i / (INDEX_HIST.length - 1) * 100 - .8, y: 30 - (v - mn) / (mx - mn) * 26 - 3.6, width: 1.6, height: 3.2, fill: i === INDEX_HIST.length - 1 ? 'var(--acc)' : 'var(--ink)' }))),
          h('div', { style: css('display:flex;justify-content:space-between;font-size:8px;color:var(--mute)') }, h('span', null, 'S42'), h('span', null, 'S49')))),
      h('div', { key: 'v' }, this.panel('vega', 'sintesi', h('div', { style: css('font-size:12.5px;line-height:1.6;color:var(--ink)') }, 'Miglior settimana di deep work da ottobre. Due punti deboli: sonno in calo di 38 minuti a notte, spese oltre l’obiettivo di €32, soprattutto ristoranti. Consiglio: schermi spenti alle 23:00, una cena fuori in meno.'))),
      h('div', { key: 'r' }, this.panel('vs te stesso', 'S49 · S48', rows.map(([k, a, b, va, vb, up], i) => {
        const m = Math.max(va, vb), c = up ? C.acc : C.warn;
        return h('div', { key: k, style: st('display:grid;grid-template-columns:minmax(0,1fr) 92px 44px 12px;gap:8px;align-items:center;padding:6px 0', { borderTop: i ? `1px solid ${C.line}` : 'none' }) },
          h('span', { style: css('font-size:11.5px;color:var(--dim)') }, k),
          h('div', { style: css('display:flex;flex-direction:column;gap:2px') },
            h('div', { style: st('height:5px', { width: `${va / m * 100}%`, background: c }) }),
            h('div', { style: st('height:5px', { width: `${vb / m * 100}%`, background: 'var(--mute)', opacity: .6 }) })),
          h('span', { style: css('font-size:11.5px;color:var(--ink);text-align:right;white-space:nowrap') }, a),
          h('span', { style: st('font-size:10px;text-align:right', { color: c }) }, up ? '▲' : '▼'));
      }))),
      h('div', { key: 't' }, this.panel('obiettivi vs reale', 'target', targets.map(([k, a, t, u]) => {
        const over = u === '€' && a > t, pct = Math.min(100, Math.round(a / t * 100)), fill = Math.round(pct / 5), c = over ? C.warn : C.acc;
        const af = String(a).replace('.', ',');
        return h('div', { key: k, style: css('display:flex;flex-direction:column;gap:5px;padding:4px 0') },
          h('div', { style: css('display:flex;justify-content:space-between;font-size:11px') }, h('span', { style: { color: C.dim } }, k), h('span', { style: { color: c } }, u === '€' ? `€${a} / €${t}` : `${af}${u} / ${t}${u} · ${pct}%`)),
          h('div', { style: css('display:grid;grid-template-columns:repeat(20,1fr);gap:2px') }, Array.from({ length: 20 }, (_, j) => h('span', { key: j, style: { height: 8, background: j < fill ? c : C.line } }))));
      }))),
      h('div', { key: 'b' }, s.locked ? this.btn('Obiettivi sett. 50 fissati ✓', () => {}, true) : this.btn('Fissa obiettivi sett. 50', () => { this.setState({ locked: true }); this.flashToast('Obiettivi sett. 50 fissati'); })),
    ]);
  }

  renderSet() {
    const s = this.state;
    const tog = (key, label, sub) => h('div', { key, onClick: () => this.setState(x => ({ [key]: !x[key] })), role: 'switch', 'aria-checked': !!s[key], style: css('cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0') },
      h('div', { style: css('display:flex;flex-direction:column;gap:2px') }, h('span', { style: css('font-size:12.5px;color:var(--ink)') }, label), h('span', { style: css('font-size:10px;color:var(--mute)') }, sub)),
      h('span', { style: st('font-size:10px;font-weight:700;letter-spacing:.1em;padding:4px 7px;flex:none', s[key] ? { background: C.acc, color: C.bg } : { border: `1px solid ${C.line}`, color: C.mute }) }, s[key] ? 'ON ' : 'OFF'));
    return this.scroll([
      h('div', { key: 'h', style: { paddingTop: 6 } }, this.header('IMPOSTAZIONI', 'v2')),
      h('div', { key: 'th' }, this.panel('tema', THEMES[s.theme].label.toLowerCase(), h('div', { style: css('display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px') },
        Object.entries(THEMES).map(([k, t]) => h('div', { key: k, onClick: () => this.setState({ theme: k }), role: 'button', 'aria-pressed': s.theme === k, style: st('cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;padding:9px 0 7px', { border: `1px solid ${s.theme === k ? C.acc : C.line}` }) },
          h('span', { style: { width: 18, height: 18, background: t.acc, boxShadow: `0 0 12px ${t.acc}` } }),
          h('span', { style: st('font-size:9px', { color: s.theme === k ? C.ink : C.mute }) }, t.label)))))),
      h('div', { key: 'p' }, this.panel('personalità', null, [
        h('div', { key: 'c', style: css('display:flex;gap:4px;flex-wrap:wrap') }, Object.entries(PERSONA).map(([k, p]) => this.chip(p.label, s.persona === k, () => this.setState({ persona: k }), k))),
        h('span', { key: 'hint', style: css('font-size:11px;color:var(--dim)') }, '// ' + PERSONA[s.persona].hint)])),
      h('div', { key: 'b' }, this.panel('comportamento', null, [tog('voice', 'Risposte vocali', 'VEGA legge ad alta voce le risposte'), tog('briefing', 'Briefing mattutino', 'Apri la giornata con la priorità di oggi'), tog('calm', 'Movimento calmo', 'Campo più lento e quieto')])),
      h('div', { key: 'f' }, this.panel('fonti', Object.values(s.sources).filter(Boolean).length + '/5', h('div', { style: css('display:flex;gap:4px;flex-wrap:wrap') }, this.sourceList().map(x => this.chip(x.k, x.on, x.toggle, x.k))))),
      h('div', { key: 'a', style: css('display:flex;flex-direction:column;gap:2px;font-size:11.5px') },
        h('div', { onClick: () => this.setState({ screen: 'onb', step: 0 }), role: 'button', style: css('cursor:pointer;padding:10px 0;color:var(--dim)') }, '› rivedi l’onboarding'),
        h('div', { onClick: () => s.wipeArm ? this.wipe() : this.setState({ wipeArm: true }), role: 'button', style: st('cursor:pointer;padding:10px 0', { color: C.warn, fontWeight: s.wipeArm ? 700 : 400 }) }, s.wipeArm ? '› tocca di nuovo per cancellare tutto' : '› cancella i dati salvati')),
    ]);
  }

  render() {
    const s = this.state, th = THEMES[s.theme];
    const vars = { '--acc': th.acc, '--rgb': th.rgb, '--warn': th.warn, '--ink': th.ink, '--dim': th.dim, '--mute': th.mute, '--line': th.line, '--bg': th.bg };
    const nav = [['home', 'NUCLEO'], ['cal', 'AGENDA'], ['review', 'REVIEW'], ['set', 'IMPOST.']];
    const screen = h('div', { style: st("position:relative;overflow:hidden;font-family:'JetBrains Mono',ui-monospace,monospace;color:var(--ink)", Object.assign({ background: `radial-gradient(120% 60% at 60% 30%, rgba(${th.rgb},.07) 0%, ${th.bg} 60%)` }, MOBILE ? { position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 } : { width: '100%', height: '100%', borderRadius: 40 })) },
      !MOBILE && h('div', { style: css('position:absolute;top:0;left:0;right:0;height:46px;display:flex;align-items:center;justify-content:space-between;padding:4px 26px 0;font-weight:700;font-size:13px;z-index:6') },
        h('span', null, clock(new Date(s.now)).slice(0, 5)),
        h('div', { style: css('position:absolute;left:50%;top:10px;transform:translateX(-50%);width:110px;height:30px;border-radius:18px;background:#000') }),
        h('span', { style: css('width:24px;height:11px;border:1.4px solid var(--ink);border-radius:3px;padding:1.5px') }, h('span', { style: css('display:block;width:70%;height:100%;background:var(--ink);border-radius:1px') }))),
      s.screen === 'onb' && this.renderOnb(),
      s.screen === 'home' && this.renderHome(),
      s.screen === 'cal' && this.renderCal(),
      s.screen === 'review' && this.renderReview(),
      s.screen === 'set' && this.renderSet(),
      s.screen !== 'onb' && h('nav', { style: st('position:absolute;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(4,1fr);z-index:4;border-top:1px solid var(--line)', { paddingBottom: SAFE_B, background: th.bg }) },
        nav.map(([k, l], i) => h('div', { key: k, onClick: () => this.go(k), role: 'button', 'aria-current': s.screen === k ? 'page' : undefined, style: st('cursor:pointer;height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:9px;letter-spacing:.16em;-webkit-tap-highlight-color:transparent', { color: s.screen === k ? C.acc : C.mute, boxShadow: s.screen === k ? `inset 0 2px 0 ${th.acc}` : 'none' }) },
          h('span', { style: { fontSize: 7.5, opacity: .7 } }, pad2(i + 1)), l))),
      // scanlines
      h('div', { 'aria-hidden': true, style: css('position:absolute;top:0;right:0;bottom:0;left:0;pointer-events:none;z-index:8;background:repeating-linear-gradient(0deg,rgba(255,255,255,.022) 0 1px,transparent 1px 3px)') }),
      h('div', { role: 'status', style: st('position:absolute;left:50%;transform:translateX(-50%);z-index:10;padding:8px 12px;background:var(--acc);color:var(--bg);font-size:11px;font-weight:700;white-space:nowrap;transition:opacity .3s;pointer-events:none', { top: MOBILE ? 'calc(env(safe-area-inset-top) + 10px)' : 56, opacity: s.toastOn ? 1 : 0 }) }, '■ ' + s.toast));
    if (MOBILE) return h('div', { style: vars }, screen);
    return h('div', { style: st("min-height:100vh;display:flex;flex-wrap:wrap;gap:56px;align-items:center;justify-content:center;padding:40px 24px;font-family:'JetBrains Mono',ui-monospace,monospace", vars) },
      h('div', { style: css('max-width:270px;display:flex;flex-direction:column;gap:12px') },
        h('span', { style: css(LBL) }, 'prototipo · hud'),
        h('span', { style: css('font-size:44px;font-weight:700;letter-spacing:.12em;color:var(--ink)') }, h('span', { style: { color: C.acc } }, '■'), 'VEGA'),
        h('span', { style: css('font-size:12px;line-height:1.6;color:var(--dim)') }, 'Tocca il campo per parlare, oppure scrivi nella riga in basso. VEGA mostra cosa ha capito prima di salvare.'),
        h('span', { style: css('font-size:11px;line-height:1.6;color:var(--mute)') }, 'Prova: “pranzo 18 euro”, “palestra giovedì alle 7”, “com’è andata la settimana?”. Cambia colore in Impostazioni → Tema.')),
      h('div', { style: css('width:390px;height:844px;border-radius:48px;background:#000;padding:8px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8),0 0 0 1px var(--line);flex:none') }, screen));
  }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

ReactDOM.createRoot(document.getElementById('root')).render(h(App));
window.__vegaStarted = true;
})();
