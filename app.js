/* VEGA · Prototipo V2 — standalone implementation of "VEGA App v2.dc.html". */
(() => {
'use strict';
const h = React.createElement;

// Turn a CSS declaration string into a React style object (cached).
const cssCache = new Map();
const css = str => {
  if (cssCache.has(str)) return cssCache.get(str);
  const o = {};
  for (const decl of str.split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const k = decl.slice(0, i).trim(), v = decl.slice(i + 1).trim();
    if (!k) continue;
    o[k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  cssCache.set(str, o);
  return o;
};
const st = (base, extra) => Object.assign({}, css(base), extra);

/* On a phone (or installed as an app) VEGA fills the screen; on desktop it shows the device mock-up. */
const mq = q => window.matchMedia && window.matchMedia(q).matches;
const MOBILE = mq('(max-width: 600px)') || mq('(display-mode: standalone)') || !!navigator.standalone;
const VW = window.innerWidth, VH = window.innerHeight;
const TOP = MOBILE ? 'calc(env(safe-area-inset-top) + 8px)' : '48px';
const BOT = MOBILE ? 'calc(env(safe-area-inset-bottom) + 64px)' : '84px';
const CORE_HOME = MOBILE ? Math.round(Math.min(360, VW - 16, VH * .46)) : 360;
const CORE_ONB = MOBILE ? Math.round(Math.min(280, VW - 60, VH * .3)) : 280;

/* Saved between visits (one device only). */
const SAVE_KEY = 'vega-v2';
const SAVED = ['items', 'sources', 'tgt', 'persona', 'voice', 'calm', 'briefing', 'locked', 'onboarded'];
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } };

/* ───────────────────────── Particle core ───────────────────────── */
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
  constructor(p) { super(p); this.ref = React.createRef(); this.L = { ...CS.idle }; this.ang = 0; }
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
    let t0 = performance.now();
    const loop = now => {
      const dt = Math.min(50, now - t0) / 1000; t0 = now; const T = now / 1000;
      const tg = CS[this.props.state] || CS.idle, L = this.L, f = Math.min(1, dt * 3), calm = this.props.calm ? .4 : 1;
      for (const k in tg) L[k] += (tg[k] - L[k]) * f;
      this.ang += dt * L.rot * calm;
      const cx = S / 2, R = S * .3, b = L.bright, ct = Math.cos(.3), sn = Math.sin(.3), rip = L.ripple * (this.props.calm ? .5 : 1);
      const env = (.55 + .45 * Math.sin(T * 6.3) * Math.sin(T * 2.1 + 1)) * (.7 + .3 * Math.sin(T * 17));
      x.clearRect(0, 0, S, S); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 1;
      const glow = (r, col) => { const g = x.createRadialGradient(cx, cx, 0, cx, cx, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); };
      glow(R * 1.75, `rgba(170,195,80,${.10 * b})`);
      glow(R * 1.05, `rgba(215,230,120,${.20 * b + .08 * rip * env})`);
      glow(R * .5, `rgba(255,250,205,${.5 * b + .2 * rip * env})`);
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
        const a = this.ang * (p.fil ? 1 : 1 + (1 - p.r) * .9) + L.swirl * (p.fil ? 0 : (1 - p.r) * T * .4);
        const ca = Math.cos(a), sa = Math.sin(a);
        const X2 = X * ca + Z * sa; let Z2 = -X * sa + Z * ca; const Y2 = Y * ct - Z2 * sn; Z2 = Y * sn + Z2 * ct;
        const k = 1.9 / (2.6 - Z2), sx = cx + X2 * R * k, sy = cx + Y2 * R * k, dep = Math.max(0, Math.min(1, (Z2 + 1.3) / 2.6));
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
  render() { return h('canvas', { ref: this.ref, style: { width: this.props.size, height: this.props.size, display: 'block' } }); }
}

/* ───────────────────────── Data ───────────────────────── */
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
class App extends React.Component {
  constructor(p) {
    super(p);
    this.state = {
      screen: 'onb', step: 0, ph: 'idle', text: '', parsed: null, n: 0, log: [], typing: false,
      sources: { Agenda: true, Salute: true, Banca: false, Note: true, Abitudini: false },
      tgt: { deep: 5, steps: 60, budget: 280 }, day: 0, items: [],
      persona: 'analyst', voice: true, calm: false, briefing: true, locked: false, toast: '', toastOn: false, onboarded: false,
    };
    const saved = load();
    SAVED.forEach(k => { if (saved[k] !== undefined) this.state[k] = saved[k]; });
    this.timers = []; this.inputRef = React.createRef();
  }
  componentDidMount() { if (this.state.onboarded) this.enterHome(); }
  componentDidUpdate() {
    const o = {}; SAVED.forEach(k => { o[k] = this.state[k]; });
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) {}
  }
  componentWillUnmount() { this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  flashToast(t) { this.setState({ toast: t, toastOn: true }); clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toastOn: false }), 1900); }
  push(lines) { this.setState(s => ({ log: [...s.log, ...lines].slice(-11) })); }
  enterHome() {
    this.setState({ screen: 'home', onboarded: true, log: [{ t: this.state.briefing ? 'Buongiorno. Priorità di oggi: il deck, entro le 14:00.' : 'Buongiorno. Tocca il nucleo per parlare.', ink: '#e9ecd2' }] });
  }
  go(k) { if (k === 'home' && this.state.screen === 'home') return; this.setState({ screen: k }); }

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
      this.setState(x => { const lg = x.log.slice(); lg[lg.length - 1] = { t: full.slice(0, i), ink: '#f3f5e2' }; return { log: lg }; });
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
  openType() { if (['think', 'speak', 'listen'].includes(this.state.ph)) return; this.setState({ typing: true, ph: 'input' }); this.later(() => this.inputRef.current && this.inputRef.current.focus(), 30); }

  /* ── derived lists ── */
  sourceList() {
    const s = this.state;
    return Object.keys(s.sources).map(k => {
      const on = s.sources[k];
      return { key: k, label: k, state: on ? 'COLLEGATO' : 'SPENTO', tag: on ? '#cfe06a' : '#5a5d48', ink: on ? '#f3f5e2' : '#8a8d74', bg: on ? 'rgba(207,224,106,.06)' : 'transparent', border: on ? '#4a4d33' : '#26281c', toggle: () => this.setState(x => ({ sources: { ...x.sources, [k]: !x.sources[k] } })) };
    });
  }
  agendaFor(day) {
    const s = this.state;
    const evs = EVENTS[day].map(([time, title, sub, tag]) => ({ time, title, sub, tag, tagInk: '#7e8166' }));
    const its = s.items.filter(i => (i.tipo === 'Evento' || i.tipo === 'Attività') && i.dayIdx === day).map(i => ({ time: i.time || '—', title: i.title, sub: 'Registrato con VEGA', tag: i.area.toUpperCase(), tagInk: '#cfe06a' }));
    const key = t => t === '—' ? 'zz' : t;
    return [...evs, ...its].sort((a, b) => key(a.time).localeCompare(key(b.time)));
  }

  /* ── screens ── */
  renderOnb() {
    const s = this.state;
    const tg = (key, label, step, fmt, min, max) => ({ key, label, text: fmt(s.tgt[key]),
      dec: () => this.setState(x => ({ tgt: { ...x.tgt, [key]: Math.max(min, x.tgt[key] - step) } })),
      inc: () => this.setState(x => ({ tgt: { ...x.tgt, [key]: Math.min(max, x.tgt[key] + step) } })) });
    const targets = [tg('deep', 'Deep work', 1, v => v + 'H', 1, 40), tg('steps', 'Passi', 5, v => v + 'K', 10, 140), tg('budget', 'Tetto spese', 20, v => '€' + v, 40, 2000)];
    const stepBtn = { cursor: 'pointer', width: 30, height: 30, borderRadius: 6, border: '1px solid #3a3d26', display: 'flex', alignItems: 'center', justifyContent: 'center', userSelect: 'none' };
    return h('div', { style: st('position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;overflow-y:auto', { padding: MOBILE ? 'calc(env(safe-area-inset-top) + 16px) 24px calc(env(safe-area-inset-bottom) + 20px)' : '60px 28px 40px' }) },
      h('div', { style: css('display:flex;justify-content:space-between;font-size:9px;letter-spacing:.22em;color:#6a6d55') }, h('span', null, 'VEGA'), h('span', null, `0${s.step + 1} / 03`)),
      h('div', { style: st('align-self:center;margin-top:4px;flex:none', { width: CORE_ONB, height: CORE_ONB }) },
        h(Core, { key: 'onb', size: CORE_ONB, count: 900, state: ['idle', 'listening', 'working'][s.step], calm: s.calm })),
      s.step === 0 && h('div', { style: css('display:flex;flex-direction:column;gap:14px;margin-top:8px') },
        h('span', { style: css("font:500 40px/1.02 'Big Shoulders Display';letter-spacing:.02em;color:#f3f5e2") }, 'SONO VEGA.', h('br'), 'TENGO IL CONTO, TU VAI AVANTI.'),
        h('span', { style: css('font-size:12.5px;line-height:1.6;color:#9da082') }, 'Leggo agenda, salute, spese e note, poi ti dico cosa è cambiato e cosa conta adesso. Calma, dati, poche parole.')),
      s.step === 1 && h('div', { style: css('display:flex;flex-direction:column;gap:16px;margin-top:8px') },
        h('span', { style: css("font:500 36px/1.02 'Big Shoulders Display';color:#f3f5e2") }, 'COLLEGA LE TUE FONTI'),
        h('span', { style: css('font-size:12px;line-height:1.6;color:#9da082') }, 'Più fonti, lettura più precisa. Puoi cambiarle dopo.'),
        h('div', { style: css('display:flex;flex-direction:column;gap:6px') },
          this.sourceList().map(x => h('div', { key: x.key, onClick: x.toggle, style: st('cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:11px 14px;border-radius:8px;font-size:12px;transition:all .2s', { border: `1px solid ${x.border}`, background: x.bg }) },
            h('span', { style: { color: x.ink } }, x.label),
            h('span', { style: st('font-size:9px;letter-spacing:.18em', { color: x.tag }) }, x.state))))),
      s.step === 2 && h('div', { style: css('display:flex;flex-direction:column;gap:16px;margin-top:8px') },
        h('span', { style: css("font:500 36px/1.02 'Big Shoulders Display';color:#f3f5e2") }, 'OBIETTIVI SETTIMANALI'),
        h('span', { style: css('font-size:12px;line-height:1.6;color:#9da082') }, 'Ti misuro contro questi e contro te stesso della settimana scorsa.'),
        h('div', { style: css('display:flex;flex-direction:column;gap:6px') },
          targets.map(t => h('div', { key: t.key, style: css('display:flex;justify-content:space-between;align-items:center;padding:8px 8px 8px 14px;border-radius:8px;border:1px solid #2c2e1f') },
            h('span', { style: css('font-size:12px;color:#c9cdb0') }, t.label),
            h('div', { style: css('display:flex;align-items:center;gap:10px') },
              h('div', { onClick: t.dec, style: stepBtn, role: 'button', 'aria-label': 'Diminuisci ' + t.label }, '−'),
              h('span', { style: css("font:500 22px 'Big Shoulders Display';min-width:58px;text-align:center;color:#f3f5e2") }, t.text),
              h('div', { onClick: t.inc, style: stepBtn, role: 'button', 'aria-label': 'Aumenta ' + t.label }, '+')))))),
      h('div', { style: css('margin-top:auto;padding-top:20px;display:flex;flex-direction:column;gap:12px') },
        h('div', { className: 'press', onClick: () => s.step < 2 ? this.setState({ step: s.step + 1 }) : this.enterHome(), style: css('cursor:pointer;text-align:center;padding:15px;border-radius:10px;background:#e9ecd2;color:#0c0d07;font-size:13px;font-weight:600;letter-spacing:.06em;user-select:none') }, s.step === 2 ? 'Inizia' : 'Continua'),
        h('div', { style: css('display:flex;justify-content:center;gap:6px') },
          [0, 1, 2].map(i => h('div', { key: i, style: st('height:3px;border-radius:2px;transition:all .3s', { width: i === s.step ? 22 : 8, background: i === s.step ? '#cfe06a' : '#3a3d26' }) })))));
  }

  renderHome() {
    const s = this.state, ph = s.ph;
    const typing = !!s.typing && ph !== 'confirm', showLine = !s.typing && ph !== 'confirm', isConfirm = ph === 'confirm';
    const line = ph === 'think' ? '…' : ph === 'listen' ? (s.text || '…') : ((s.log.filter(l => l.t).slice(-1)[0] || { t: '' }).t.replace(/^VEGA › /, ''));
    const confMeta = s.parsed ? s.parsed.fields.filter(([k]) => k !== 'AREA').map(([, v]) => v).join(' · ').toUpperCase() : '';
    const M = MOBILE;
    return h('div', { style: M ? { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: TOP, paddingBottom: BOT } : css('position:absolute;top:0;right:0;bottom:0;left:0') },
      h('div', { style: M ? css('margin-top:14px;text-align:center;font-size:8.5px;letter-spacing:.26em;color:#6a6d55') : css('position:absolute;top:66px;left:0;right:0;text-align:center;font-size:8.5px;letter-spacing:.26em;color:#6a6d55') }, STAT[ph]),
      h('div', { onClick: () => this.startVoice(), role: 'button', 'aria-label': 'Parla con VEGA', style: M ? { cursor: 'pointer', flex: 'none', marginTop: 10, width: CORE_HOME, height: CORE_HOME, WebkitTapHighlightColor: 'transparent' } : css('cursor:pointer;position:absolute;left:15px;top:100px;width:360px;height:360px') },
        h(Core, { key: 'home', size: CORE_HOME, count: 1250, state: CORE_ST[ph], calm: s.calm })),
      h('div', { style: M ? css('flex:1;align-self:stretch;padding:0 32px 16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center') : css('position:absolute;left:36px;right:36px;top:480px;bottom:160px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center') },
        showLine && h('span', { onClick: () => this.openType(), style: st('cursor:text;font-size:13px;line-height:1.65;text-wrap:balance;transition:color .3s', { color: ph === 'listen' ? '#9da082' : '#e9ecd2' }) }, line),
        typing && h('input', {
          value: s.text, ref: this.inputRef, autoFocus: true, 'aria-label': 'Scrivi a VEGA', placeholder: 'Scrivi a VEGA',
          onChange: e => this.setState({ text: e.target.value, ph: this.state.ph === 'idle' ? 'input' : this.state.ph }),
          onKeyDown: e => {
            if (e.key === 'Enter') { this.state.ph === 'confirm' && !this.state.text.trim() ? this.confirm() : this.submit(); }
            if (e.key === 'Escape') this.state.ph === 'confirm' ? this.cancel() : this.setState({ typing: false, text: '', ph: 'idle' });
          },
          onBlur: () => { if (!this.state.text.trim()) this.setState({ typing: false, ph: this.state.ph === 'input' ? 'idle' : this.state.ph }); },
          enterKeyHint: 'send',
          style: st('width:100%;background:transparent;border:none;outline:none;color:#f3f5e2;line-height:1.65;text-align:center;caret-color:#cfe06a', { fontSize: M ? 16 : 13 }),
        }),
        isConfirm && h(React.Fragment, null,
          h('span', { style: css("font:500 30px/1.05 'Big Shoulders Display';color:#f3f5e2;text-wrap:balance") }, s.parsed ? s.parsed.title : ''),
          h('span', { style: css('font-size:10px;letter-spacing:.16em;color:#cfe06a') }, confMeta),
          h('div', { style: css('display:flex;gap:18px;font-size:10px;letter-spacing:.16em;margin-top:4px') },
            h('span', { onClick: () => this.cancel(), style: css('cursor:pointer;color:#6a6d55;padding:6px 0') }, 'ANNULLA'),
            h('span', { onClick: () => this.edit(), style: css('cursor:pointer;color:#9da082;padding:6px 0') }, 'MODIFICA'),
            h('span', { onClick: () => this.confirm(), style: css('cursor:pointer;color:#cfe06a;padding:6px 0;border-bottom:1px solid #cfe06a') }, 'CONFERMA ↵')))));
  }

  renderCal() {
    const s = this.state, agenda = this.agendaFor(s.day);
    return h('div', { style: st('position:absolute;left:0;right:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 24px 24px;display:flex;flex-direction:column;gap:20px', { top: TOP, bottom: BOT }) },
      h('div', { style: css('display:flex;justify-content:space-between;align-items:baseline') },
        h('span', { style: css("font:500 44px/1 'Big Shoulders Display';letter-spacing:.06em;color:#f3f5e2") }, 'DICEMBRE'),
        h('span', { style: css('font-size:9px;letter-spacing:.2em;color:#6a6d55') }, 'SETT. 49')),
      h('div', { style: css('display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px') },
        Array.from({ length: 7 }, (_, i) => {
          const on = i === s.day, has = EVENTS[i].length || s.items.some(it => it.dayIdx === i && (it.tipo === 'Evento' || it.tipo === 'Attività'));
          return h('div', { key: i, onClick: () => this.setState({ day: i }), style: st('cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px;padding:9px 0;border-radius:8px;transition:all .2s', { border: `1px solid ${on ? '#e9ecd2' : '#26281c'}`, background: on ? '#e9ecd2' : 'transparent' }) },
            h('span', { style: css('font-size:8.5px;letter-spacing:.14em;color:#7e8166') }, DOW[i]),
            h('span', { style: st("font:500 20px/1 'Big Shoulders Display'", { color: on ? '#0c0d07' : '#e9ecd2' }) }, 6 + i),
            h('span', { style: st('width:3px;height:3px;border-radius:2px', { background: has ? (on ? '#0c0d07' : '#cfe06a') : 'transparent' }) }));
        })),
      h('div', { style: css('display:flex;flex-direction:column') },
        h('div', { style: css('font-size:9px;letter-spacing:.2em;color:#cfe06a;padding-bottom:10px;border-bottom:1px solid #26281c') },
          s.day === 0 ? 'OGGI · DOMENICA 06' : `${DOWL[s.day].toUpperCase()} ${String(6 + s.day).padStart(2, '0')}`),
        agenda.map((e, i) => h('div', { key: i, style: css('display:grid;grid-template-columns:52px 1fr auto;gap:10px;align-items:baseline;padding:13px 0;border-bottom:1px solid #1c1e14') },
          h('span', { style: css('font-size:11px;color:#7e8166') }, e.time),
          h('div', { style: css('display:flex;flex-direction:column;gap:3px') },
            h('span', { style: css('font-size:13px;color:#e9ecd2') }, e.title),
            h('span', { style: css('font-size:10.5px;color:#6a6d55') }, e.sub)),
          h('span', { style: st('font-size:8.5px;letter-spacing:.16em', { color: e.tagInk }) }, e.tag))),
        agenda.length === 0 && h('div', { style: css('padding:40px 0;text-align:center;font-size:12px;color:#6a6d55') }, 'Niente in programma. Blocco libero.')));
  }

  renderReview() {
    const s = this.state;
    const reviewRows = [['Deep work', '4,2h', '3,1h', 1], ['Allenamenti', '3', '2', 1], ['Sonno medio', '6:40', '7:18', 0], ['Spese', '€312', '€280', 0], ['Diario', '5/7', '3/7', 1]];
    const targetRows = [['Deep work', 4.2, s.tgt.deep, 'h'], ['Passi', 41, s.tgt.steps, 'k'], ['Spese', 312, s.tgt.budget, '€']].map(([k, a, t, u]) => {
      const over = u === '€' && a > t, pct = Math.min(100, Math.round(a / t * 100)), af = String(a).replace('.', ',');
      return { k, v: u === '€' ? `€${a} / €${t}` : `${af}${u} / ${t}${u}`, w: pct + '%', c: over ? '#ff8a66' : '#cfe06a' };
    });
    const grid = 'display:grid;grid-template-columns:1fr 64px 64px 18px;gap:8px;';
    return h('div', { style: st('position:absolute;left:0;right:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 24px 24px;display:flex;flex-direction:column;gap:24px', { top: TOP, bottom: BOT }) },
      h('div', { style: css('display:flex;justify-content:space-between;align-items:flex-end') },
        h('div', { style: css('display:flex;flex-direction:column;gap:4px') },
          h('span', { style: css('font-size:9px;letter-spacing:.2em;color:#6a6d55') }, 'REVISIONE SETTIMANALE'),
          h('span', { style: css("font:500 44px/1 'Big Shoulders Display';letter-spacing:.06em;color:#f3f5e2") }, 'SETT. 49')),
        h('div', { style: css('display:flex;flex-direction:column;align-items:flex-end;gap:2px') },
          h('span', { style: css("font:500 52px/1 'Big Shoulders Display';color:#f3f5e2") }, '78'),
          h('span', { style: css('font-size:10px;color:#cfe06a') }, '▲ 4 vs sett. 48'))),
      h('div', { style: css('font-size:13px;line-height:1.65;color:#e9ecd2;text-wrap:pretty;padding:14px 16px;border:1px solid #2c2e1f;border-radius:10px;background:rgba(207,224,106,.03)') },
        h('span', { style: css('display:block;font-size:8.5px;letter-spacing:.2em;color:#cfe06a;margin-bottom:6px') }, 'VEGA'),
        'Miglior settimana di deep work da ottobre. Due punti deboli: sonno in calo di 38 minuti a notte, spese oltre l’obiettivo di €32, soprattutto ristoranti. Consiglio: schermi spenti alle 23:00, una cena fuori in meno.'),
      h('div', { style: css('display:flex;flex-direction:column') },
        h('div', { style: css(grid + 'font-size:8.5px;letter-spacing:.16em;color:#6a6d55;padding-bottom:8px;border-bottom:1px solid #26281c') },
          h('span', null, 'VS TE STESSO'), h('span', { style: { textAlign: 'right' } }, 'S49'), h('span', { style: { textAlign: 'right' } }, 'S48'), h('span')),
        reviewRows.map(([k, now, prev, up]) => h('div', { key: k, style: css(grid + 'padding:10px 0;border-bottom:1px solid #1c1e14;font-size:12px;align-items:baseline') },
          h('span', { style: { color: '#c9cdb0' } }, k),
          h('span', { style: { textAlign: 'right', color: '#f3f5e2' } }, now),
          h('span', { style: { textAlign: 'right', color: '#6a6d55' } }, prev),
          h('span', { style: { textAlign: 'right', color: up ? '#cfe06a' : '#ff8a66' } }, up ? '▲' : '▼')))),
      h('div', { style: css('display:flex;flex-direction:column;gap:14px') },
        h('span', { style: css('font-size:8.5px;letter-spacing:.16em;color:#6a6d55') }, 'OBIETTIVI VS REALE'),
        targetRows.map(t => h('div', { key: t.k, style: css('display:flex;flex-direction:column;gap:7px') },
          h('div', { style: css('display:flex;justify-content:space-between;font-size:11.5px') },
            h('span', { style: { color: '#c9cdb0' } }, t.k), h('span', { style: { color: t.c } }, t.v)),
          h('div', { style: css('height:1px;background:#26281c;position:relative') },
            h('div', { style: st('position:absolute;left:0;top:-1px;height:3px;transition:width .3s', { width: t.w, background: t.c }) }))))),
      h('div', {
        onClick: () => { if (!s.locked) { this.setState({ locked: true }); this.flashToast('Obiettivi sett. 50 fissati'); } },
        style: st('cursor:pointer;text-align:center;padding:14px;border-radius:10px;font-size:12px;font-weight:600;letter-spacing:.06em;border:1px solid #3a3d26;transition:all .2s', { background: s.locked ? 'transparent' : '#e9ecd2', color: s.locked ? '#cfe06a' : '#0c0d07' }),
      }, s.locked ? 'Obiettivi sett. 50 fissati ✓' : 'Fissa gli obiettivi della sett. 50'));
  }

  renderSet() {
    const s = this.state;
    const tog = (key, label, sub) => ({ key, label, sub, on: s[key], toggle: () => this.setState(x => ({ [key]: !x[key] })) });
    const toggles = [tog('voice', 'Risposte vocali', 'VEGA legge ad alta voce le risposte'), tog('briefing', 'Briefing mattutino', 'Apri la giornata con la priorità di oggi'), tog('calm', 'Movimento calmo', 'Nucleo più lento e quieto')];
    return h('div', { style: st('position:absolute;left:0;right:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 24px 24px;display:flex;flex-direction:column;gap:24px', { top: TOP, bottom: BOT }) },
      h('span', { style: css("font:500 44px/1 'Big Shoulders Display';letter-spacing:.06em;color:#f3f5e2") }, 'IMPOSTAZIONI'),
      h('div', { style: css('display:flex;flex-direction:column;gap:10px') },
        h('span', { style: css('font-size:8.5px;letter-spacing:.16em;color:#6a6d55') }, 'PERSONALITÀ'),
        h('div', { style: css('display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border:1px solid #2c2e1f;border-radius:10px') },
          Object.entries(PERSONA).map(([k, p]) => h('div', { key: k, onClick: () => this.setState({ persona: k }), style: st('cursor:pointer;text-align:center;padding:9px 0;border-radius:7px;font-size:11px;transition:all .2s', { background: s.persona === k ? '#e9ecd2' : 'transparent', color: s.persona === k ? '#0c0d07' : '#9da082' }) }, p.label))),
        h('span', { style: css('font-size:11px;line-height:1.5;color:#7e8166') }, PERSONA[s.persona].hint)),
      h('div', { style: css('display:flex;flex-direction:column') },
        h('span', { style: css('font-size:8.5px;letter-spacing:.16em;color:#6a6d55;padding-bottom:6px') }, 'COMPORTAMENTO'),
        toggles.map(t => h('div', { key: t.key, onClick: t.toggle, role: 'switch', 'aria-checked': !!t.on, style: css('cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-bottom:1px solid #1c1e14') },
          h('div', { style: css('display:flex;flex-direction:column;gap:3px') },
            h('span', { style: css('font-size:12.5px;color:#e9ecd2') }, t.label),
            h('span', { style: css('font-size:10.5px;color:#6a6d55') }, t.sub)),
          h('div', { style: st('width:36px;height:20px;border-radius:10px;position:relative;transition:background .2s;flex:none', { background: t.on ? '#cfe06a' : '#2c2e1f' }) },
            h('div', { style: st('position:absolute;top:2px;width:16px;height:16px;border-radius:8px;background:#0c0d07;transition:left .2s', { left: t.on ? 18 : 2 }) }))))),
      h('div', { style: css('display:flex;flex-direction:column;gap:10px') },
        h('span', { style: css('font-size:8.5px;letter-spacing:.16em;color:#6a6d55') }, 'FONTI'),
        h('div', { style: css('display:flex;flex-wrap:wrap;gap:6px') },
          this.sourceList().map(x => h('div', { key: x.key, onClick: x.toggle, style: st('cursor:pointer;padding:7px 11px;border-radius:6px;font-size:11px;transition:all .2s', { border: `1px solid ${x.border}`, background: x.bg, color: x.ink }) }, x.label)))),
      h('div', { onClick: () => this.setState({ screen: 'onb', step: 0 }), style: css('cursor:pointer;font-size:11px;color:#9da082;text-decoration:underline;text-underline-offset:3px') }, 'Rivedi l’onboarding'));
  }

  render() {
    const s = this.state, M = MOBILE;
    const nav = [['home', 'NUCLEO'], ['cal', 'AGENDA'], ['review', 'REVIEW'], ['set', 'IMPOST.']];
    const screen = h('div', { style: st('position:relative;overflow:hidden;background:radial-gradient(90% 46% at 50% 34%,#1f220d 0%,#0c0d07 55%,#070705 100%)', M ? { position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 } : { width: '100%', height: '100%', borderRadius: 44 }) },
      // status bar (mock-up only: a real phone draws its own)
      !M && h('div', { style: css('position:absolute;top:0;left:0;right:0;height:48px;display:flex;align-items:center;justify-content:space-between;padding:4px 28px 0;font-weight:600;font-size:14px;z-index:6') },
        h('span', null, '9:41'),
        h('div', { style: css('position:absolute;left:50%;top:10px;transform:translateX(-50%);width:112px;height:32px;border-radius:18px;background:#000') }),
        h('span', { style: css('width:24px;height:11px;border:1.4px solid #e9ecd2;border-radius:3px;padding:1.5px') },
          h('span', { style: css('display:block;width:70%;height:100%;background:#e9ecd2;border-radius:1px') }))),
      s.screen === 'onb' && this.renderOnb(),
      s.screen === 'home' && this.renderHome(),
      s.screen === 'cal' && this.renderCal(),
      s.screen === 'review' && this.renderReview(),
      s.screen === 'set' && this.renderSet(),
      s.screen !== 'onb' && h('nav', { style: st('position:absolute;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(4,1fr);align-items:center;z-index:4', M ? { height: 'calc(64px + env(safe-area-inset-bottom))', padding: '0 14px env(safe-area-inset-bottom)', background: 'linear-gradient(transparent,#070705 40%)' } : { height: 80, padding: '0 22px 24px' }) },
        nav.map(([k, l]) => h('div', { key: k, onClick: () => this.go(k), role: 'button', style: st('cursor:pointer;text-align:center;font-size:9px;letter-spacing:.2em;padding:14px 0;transition:color .2s;-webkit-tap-highlight-color:transparent', { color: s.screen === k ? '#f3f5e2' : '#5a5d48' }) }, l))),
      // toast
      h('div', { role: 'status', style: st('position:absolute;left:50%;transform:translateX(-50%);z-index:10;padding:9px 14px;border-radius:8px;border:1px solid #3a3d26;background:#16170f;font-size:11px;color:#e9ecd2;white-space:nowrap;transition:opacity .3s;pointer-events:none', { top: M ? 'calc(env(safe-area-inset-top) + 12px)' : 60, opacity: s.toastOn ? 1 : 0 }) },
        h('span', { style: { color: '#cfe06a' } }, '● '), s.toast));
    if (M) return screen;
    return h('div', { style: css('min-height:100vh;display:flex;flex-wrap:wrap;gap:56px;align-items:center;justify-content:center;padding:40px 24px') },
      h('div', { style: css('max-width:260px;display:flex;flex-direction:column;gap:12px') },
        h('span', { style: css('font-size:10px;letter-spacing:.2em;color:#6a6d55') }, 'PROTOTIPO · V2'),
        h('span', { style: css("font:500 44px/1 'Big Shoulders Display';letter-spacing:.16em;color:#f3f5e2") }, 'VEGA'),
        h('span', { style: css('font-size:12px;line-height:1.6;color:#9da082;text-wrap:pretty') }, 'Tocca il nucleo per parlare. Tocca la frase sotto il nucleo per scrivere. VEGA mostra cosa ha capito prima di salvare.'),
        h('span', { style: css('font-size:11px;line-height:1.6;color:#6a6d55') }, 'Chiedi qualsiasi cosa sulla tua settimana o registra in linguaggio naturale. Prova: “sposta la corsa a mercoledì sera?”, “pranzo 18 euro”, “su cosa dovrei concentrarmi oggi?”'),
        h('span', { style: css('font-size:11px;line-height:1.6;color:#6a6d55') }, 'Sul telefono si apre a tutto schermo e si installa: Condividi → Aggiungi a Home (iPhone) o ⋮ → Installa app (Android).')),
      h('div', { style: css('width:390px;height:844px;border-radius:52px;background:#000;padding:9px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8),0 0 0 1px #26281c;flex:none') }, screen));
  }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

ReactDOM.createRoot(document.getElementById('root')).render(h(App));
window.__vegaStarted = true;
})();
