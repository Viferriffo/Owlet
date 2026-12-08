/* Owlet — núcleo: estado, utilidades, sonido, lechuzas (recordatorios) e ilustraciones.
   Sin dependencias. Todo se guarda en este dispositivo (localStorage). */
'use strict';

const KEY = 'grimorio:v1';
const DAY = 864e5;

/* ================= utilidades ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const addMonths = (k, n) => {
  const d = parseDay(k); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return dayKey(d);
};
const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const toMin = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const fromMin = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fmtClock = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${pad(t % 60)}`; };
const fmtMin = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`; };
const money = (n) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n || 0);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const hour = () => new Date().getHours();
const isNight = () => { const h = hour(); return h >= 19 || h < 6; };
function roman(n) {
  const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = ''; for (const [v, r] of m) while (n >= v) { s += r; n -= v; } return s;
}
function longDate(d = new Date()) {
  return `${d.toLocaleDateString('es', { weekday: 'long' })}, ${roman(d.getDate())} de ${d.toLocaleDateString('es', { month: 'long' })}`;
}
function relDay(k) {
  const t = dayKey();
  if (k === t) return 'hoy';
  if (k === addDays(t, 1)) return 'mañana';
  if (k === addDays(t, -1)) return 'ayer';
  return parseDay(k).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
}
const daysSince = (ts) => (ts ? Math.round((parseDay(dayKey()) - parseDay(dayKey(new Date(ts)))) / DAY) : Infinity);
const ago = (ts) => { const d = daysSince(ts); return d === Infinity ? 'nunca' : d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`; };
function weekStartKey() { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d); }
const inThisWeek = (ts) => dayKey(new Date(ts)) >= weekStartKey();
const isToday = (ts) => dayKey(new Date(ts)) === dayKey();
function download(text, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

/* ================= datos por defecto ================= */
const DEFAULT_SOBRES = [['comida', 'Comida', 200000], ['transporte', 'Transporte', 50000], ['casa', 'Casa y cuentas', 150000], ['gustos', 'Gustos', 60000], ['salud', 'Salud', 30000], ['otros', 'Otros', 40000]];
const DEFAULT_CHORES = [['Lavar la loza', 1], ['Hacer la cama', 1], ['Sacar la basura', 3], ['Regar las plantas', 3], ['Lavar ropa', 4], ['Barrer o aspirar', 7], ['Limpiar el baño', 7], ['Compras del súper', 7], ['Cambiar las sábanas', 14]];
/* rutinas guiadas: [ejercicio, segundos de trabajo, segundos de descanso] */
const ROUTINES = [
  { id: 'r5', name: 'Cinco que cuentan', desc: 'Para los días sin ganas. Solo 5 minutos.', rounds: 1,
    ex: [['Sentadillas', 40, 20], ['Flexiones en la pared', 40, 20], ['Plancha', 30, 20], ['Zancadas', 40, 20], ['Saltos suaves', 40, 0]] },
  { id: 'r15', name: 'Fuerza en casa', desc: '3 rondas sin equipo. Cuerpo completo.', rounds: 3,
    ex: [['Sentadillas', 45, 15], ['Flexiones', 40, 20], ['Puente de glúteo', 45, 15], ['Plancha', 40, 20], ['Escaladores', 30, 30]] },
  { id: 'rnoche', name: 'Estiramiento nocturno', desc: 'Suelta el cuerpo antes de dormir.', rounds: 1,
    ex: [['Cuello y hombros', 60, 10], ['Gato y vaca', 60, 10], ['Parte de atrás de las piernas', 60, 10], ['Cadera', 60, 10], ['Torsión acostado', 60, 10], ['Respiración lenta', 60, 0]] },
  { id: 'rwalk', name: 'Caminata', desc: '20 minutos a paso vivo. Te aviso al final.', rounds: 1, ex: [['Caminar a paso vivo', 1200, 0]] },
];
const routineSecs = (r) => r.ex.reduce((a, [, w, x]) => a + w + x, 0) * r.rounds;

const SLEEP_CHECK = [['pantallas', 'Sin pantallas 30 min antes'], ['luz', 'Luz baja y cálida'], ['cuarto', 'Cuarto fresco y oscuro'], ['cafe', 'Sin cafeína después de las 14:00'], ['descarga', 'Vaciar la mente en papel'], ['hora', 'Acostarme a mi hora']];
const FOCUS_PREP = [['tel', 'Teléfono en otra pieza'], ['agua', 'Agua cerca'], ['ventana', 'Una sola ventana abierta'], ['primero', 'Sé qué hago primero']];

/* ================= estado ================= */
const blank = () => ({
  v: 1, name: '', created: Date.now(),
  tasks: [], notes: [], logs: [], fired: {}, checks: {}, tabs: {},
  fixed: { plan: true, mover: false, gastos: true, sueno: true },
  fin: { tx: [], sobres: DEFAULT_SOBRES.map(([id, name, budget]) => ({ id, name, budget })), wishes: [], goal: { name: 'Fondo de emergencia', target: 300000, saved: 0 } },
  fit: { target: 3, sessions: [] },
  focus: { mins: 25, sound: 'marron', sessions: [] },
  sleep: { bed: '23:30', wake: '07:30', mins: 30, mix: '432', diary: [] },
  hob: { projects: [], practice: [] },
  casa: { chores: DEFAULT_CHORES.map(([name, every]) => ({ id: uid(), name, every, last: null })) },
});
/* completa lo que falte con los valores por defecto (sirve al cargar y al restaurar un respaldo) */
function normalize(s) {
  const b = blank();
  for (const k of Object.keys(b)) {
    if (s[k] === undefined || s[k] === null) s[k] = b[k];
    else if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) s[k] = Object.assign(b[k], s[k]);
  }
  const old = addDays(dayKey(), -40);
  for (const k of Object.keys(s.checks)) if (k < old) delete s.checks[k];
  return s;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : blank();
  } catch { return blank(); }
}
let S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

/* ---------- tareas, notas y logros (comunes a todos los apartados) ---------- */
const task = (id) => S.tasks.find((t) => t.id === id);
const openTasks = (sec) => S.tasks.filter((t) => !t.done && (!sec || t.sec === sec));
function newTask(sec, title, extra = {}) {
  const t = { id: uid(), sec, title, done: false, created: Date.now(), due: '', time: '', repeat: '', ...extra };
  S.tasks.push(t); return t;
}
function addLog(sec, text, extra = {}) {
  S.logs.push({ id: uid(), sec, text, at: Date.now(), ...extra });
  if (S.logs.length > 3000) S.logs.shift();
}
function addNote(sec, text) { S.notes.push({ id: uid(), sec, text, at: Date.now() }); }
const PRAISE = ['Hecho. Una lechuza menos en camino.', 'Bien. Eso ya no vive en tu cabeza.', 'Cumplido y guardado en tus trofeos.', 'Listo. La varita brilla un poco más.', 'Un paso más. Así se avanza.'];
const nextDue = (k, rep) => (rep === 'diario' ? addDays(k, 1) : rep === 'semanal' ? addDays(k, 7) : addMonths(k, 1));
function completeTask(t) {
  addLog(t.sec, t.title);
  if (t.repeat) {
    let n = nextDue(t.due || dayKey(), t.repeat);
    while (n <= dayKey()) n = nextDue(n, t.repeat);
    t.due = n;
    return `Hecho. Vuelve ${relDay(t.due)}.`;
  }
  t.done = true; t.doneAt = Date.now();
  return pick(PRAISE);
}
const taskAt = (t) => (t.due && t.time ? new Date(`${t.due}T${t.time}`) : null);
const isLate = (t) => !!t.due && (t.due < dayKey() || (t.due === dayKey() && !!t.time && toMin(t.time) < nowMin()));
function taskWhen(t) {
  if (!t.due) return t.repeat ? t.repeat : '';
  let s = relDay(t.due);
  if (t.time) s += ' · ' + t.time;
  if (t.repeat) s += ' · ' + t.repeat;
  return s;
}
const checksFor = (k = dayKey()) => (S.checks[k] ||= { sleep: [], prep: [] });
const sortByDue = (a, b) => (a.due || '9999') .localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99') || a.created - b.created;

/* ================= sonido (generado, sin archivos) ================= */
const Sound = {
  ctx: null, master: null, layers: [], playing: '',
  ensure() {
    this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    this.ctx.resume();
    return this.ctx;
  },
  noiseBuffer(kind) {
    const ctx = this.ctx, len = ctx.sampleRate * 8;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    if (kind === 'lluvia') {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056;
        d[i] = (b0 + b1 + b2 + w * 0.12) * 0.32;
      }
    } else {   /* ruido marrón: grave y constante */
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.4; }
    }
    return buf;
  },
  layer(kind) {
    const ctx = this.ctx;
    if (kind === '432') {
      /* tono de 432 Hz con su octava baja y una "respiración" lenta del volumen */
      const g = ctx.createGain(); g.gain.value = 0.16;
      const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
      lfo.frequency.value = 0.1; lfoG.gain.value = 0.05; lfo.connect(lfoG).connect(g.gain);
      const oscs = [[432, 1], [216, 0.55], [864, 0.08]].map(([f, v]) => {
        const o = ctx.createOscillator(), og = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f; og.gain.value = v; o.connect(og).connect(g); o.start(); return o;
      });
      lfo.start(); g.connect(this.master);
      return { stop: (t) => { [...oscs, lfo].forEach((o) => { try { o.stop(t); } catch {} }); } };
    }
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer(kind); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'lluvia' ? 3200 : 900;
    const g = ctx.createGain(); g.gain.value = kind === 'lluvia' ? 0.5 : 0.6;
    src.connect(f).connect(g).connect(this.master); src.start();
    return { stop: (t) => { try { src.stop(t); } catch {} } };
  },
  play(kinds, vol = 0.8) {
    this.stop(0.3);
    const list = (Array.isArray(kinds) ? kinds : [kinds]).filter((k) => k && k !== 'silencio');
    if (!list.length) return;
    const ctx = this.ensure();
    this.master = ctx.createGain();
    this.master.gain.setValueAtTime(0, ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(vol, ctx.currentTime + 3);
    this.master.connect(ctx.destination);
    this.layers = list.map((k) => this.layer(k));
    this.playing = list.join('+');
  },
  fadeOut(secs = 40) {
    if (!this.master) return;
    const t = this.ctx.currentTime, m = this.master, ls = this.layers;
    m.gain.cancelScheduledValues(t); m.gain.setValueAtTime(m.gain.value, t); m.gain.linearRampToValueAtTime(0, t + secs);
    ls.forEach((l) => l.stop(t + secs + 0.2));
    this.master = null; this.layers = []; this.playing = '';
  },
  stop(fade = 0.6) { if (this.master) this.fadeOut(fade); },
  tone(freqs, gap = 0.16, vol = 0.16, len = 2.2) {
    try {
      const ctx = this.ensure();
      freqs.forEach((fq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = fq;
        const t = ctx.currentTime + i * gap;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.1);
      });
    } catch {}
  },
  chime() { this.tone([523.25, 783.99, 1046.5]); if (navigator.vibrate) navigator.vibrate([120, 80, 120]); },
  beep(high) { this.tone([high ? 880 : 587.33], 0, 0.14, 0.5); if (navigator.vibrate) navigator.vibrate(60); },

  /* temas de bienvenida: piezas originales sintetizadas (no son copias de ninguna banda sonora) */
  /* ulular de lechuza sintetizado: "hu… huuu" — tono que cae un poco, armónico suave, soplo de aire y un temblor al final */
  hoot() {
    try {
      const ctx = this.ensure(), t0 = ctx.currentTime + 0.05;
      const out = ctx.createGain(); out.gain.value = 0.85; out.connect(ctx.destination);
      const verb = ctx.createConvolver(), len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
      verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.3; verb.connect(wet).connect(out);
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const one = (at, dur, f0, f1, vol, quaver) => {
        const t = t0 + at, end = t + dur;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.07);
        g.gain.setValueAtTime(vol, end - dur * 0.35); g.gain.linearRampToValueAtTime(0, end);
        g.connect(out); g.connect(verb);
        /* temblor del final, como el "huuu-u-u" de una lechuza */
        if (quaver) { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 11; lg.gain.value = vol * 0.35; lfo.connect(lg).connect(g.gain); lfo.start(t + dur * 0.45); lfo.stop(end); }
        [[1, 1], [2, 0.12]].forEach(([mul, k]) => {
          const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine';
          o.frequency.setValueAtTime(f0 * mul, t); o.frequency.exponentialRampToValueAtTime(f1 * mul, end);
          og.gain.value = k; o.connect(og).connect(g); o.start(t); o.stop(end + 0.05);
        });
        const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
        src.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f0 * 1.5; bp.Q.value = 1.2; ng.gain.value = 0.35;
        src.connect(bp).connect(ng).connect(g); src.start(t); src.stop(end + 0.05);
      };
      one(0, 0.22, 430, 400, 0.32, false);
      one(0.34, 0.62, 450, 360, 0.34, true);
    } catch {}
  },
  themeStop() {
    const o = this.themeOut; if (!o) return;
    const t = this.ctx.currentTime; o.gain.cancelScheduledValues(t); o.gain.setValueAtTime(o.gain.value, t); o.gain.linearRampToValueAtTime(0, t + 0.4);
    setTimeout(() => { try { o.disconnect(); } catch {} }, 600); this.themeOut = null;
  },
  theme(id = 'vals', delay = 0) {
    try {
      this.themeStop();
      const song = SONGS[id] || SONGS.vals;
      const ctx = this.ensure(), t0 = ctx.currentTime + 0.08 + delay, beat = song.beat;
      const out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination); this.themeOut = out;
      /* duración máxima: el eco se apaga suave antes del límite */
      if (song.max) { out.gain.setValueAtTime(0.9, t0 + song.max - 0.7); out.gain.linearRampToValueAtTime(0.0001, t0 + song.max); }
      /* eco de salón de piedra: respuesta de impulso hecha con ruido que se apaga */
      const verb = ctx.createConvolver(), len = ctx.sampleRate * (song.room || 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
      verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = song.wet || 0.35; verb.connect(wet).connect(out);
      const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
      const env = (g, t, peak, atk, end) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, end); };
      const voice = (type, f, g, t, end) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); o.start(t); o.stop(end + 0.05); return o; };
      const send = (g) => { g.connect(out); g.connect(verb); };
      const INSTR = {
        /* celesta: fundamental + armónicos breves */
        bell(m, t, d, v) {
          [[1, 1], [2, 0.32], [4, 0.1], [3.01, 0.06]].forEach(([mul, k]) => {
            const g = ctx.createGain(), end = t + Math.max(1.2, d * beat * 2.2) / mul; env(g, t, v * k, 0.008, end); send(g); voice('sine', hz(m) * mul, g, t, end);
          });
        },
        /* caja de música: púa metálica, parciales inarmónicos y caída corta */
        box(m, t, d, v) {
          [[1, 1], [3.98, 0.18], [6.2, 0.05]].forEach(([mul, k]) => {
            const g = ctx.createGain(), end = t + Math.max(0.9, d * beat * 1.6) / Math.sqrt(mul); env(g, t, v * k, 0.004, end); send(g); voice('sine', hz(m) * mul, g, t, end);
          });
        },
        /* arpa: pulsado suave */
        harp(m, t, d, v) { const g = ctx.createGain(), end = t + 1.4; env(g, t, v, 0.006, end); send(g); voice('triangle', hz(m), g, t, end); },
        /* cuerdas: sierra filtrada con entrada lenta y un leve vibrato */
        pad(m, t, d, v) {
          const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.Q.value = 0.5;
          const g = ctx.createGain(), end = t + d * beat;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.6, d * beat * 0.4)); g.gain.setValueAtTime(v, end - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.8);
          f.connect(g); send(g);
          [-6, 6].forEach((cents) => { const o = voice('sawtooth', hz(m), f, t, end + 0.8); o.detune.value = cents; });
        },
        /* bajo: triángulo suave */
        bass(m, t, d, v) { const g = ctx.createGain(), end = t + d * beat + 0.4; env(g, t, v, 0.04, end); send(g); voice('triangle', hz(m), g, t, end); },
      };
      /* cada pista: [instrumento, volumen, [[nota, pulsos] ...]]; una nota puede ser un número o una lista (acorde) y null es silencio */
      song.parts.forEach(([inst, v, notes]) => {
        let at = 0;
        notes.forEach(([m, d]) => {
          if (m != null) [].concat(m).forEach((n) => INSTR[inst](n, t0 + at * beat, d, v));
          at += d;
        });
      });
    } catch {}
  },
};

/* ---- las melodías ---- */
const SONGS = {
  /* tono de bienvenida (3 s): vals de celesta que empieza misterioso en mi menor, da un salto hacia arriba,
     roza notas cromáticas y se ilumina al final en mi MAYOR, como un hechizo que sale bien. Pieza original. */
  vals: {
    beat: 0.38, wet: 0.42, room: 2.3, max: 3,
    parts: [
      ['bell', 0.21, [[79, 1], [75, 0.5], [76, 0.5], [84, 1], [83, 0.5], [82, 0.5], [83, 1], [80, 3]]],
      ['box', 0.06, [[null, 5.4], [88, 0.25], [92, 0.25], [95, 0.25], [100, 1.5]]],
      ['harp', 0.034, [[null, 1], [[64, 67], 1], [[64, 67], 0.5], [[64, 72], 0.5], [[63, 66], 1], [[63, 69], 1], [[64, 68, 71], 3]]],
      ['pad', 0.014, [[[59, 64, 67], 2], [[60, 64, 67], 1], [[59, 63, 66], 2], [[59, 64, 68], 3]]],
      ['bass', 0.085, [[52, 2], [48, 1], [47, 2], [40, 3]]],
    ],
  },
};

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}

/* ================= ilustraciones ================= */
const ICON = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  hourglass: '<svg viewBox="0 0 24 24"><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/></svg>',
  owl: '<svg viewBox="0 0 24 24"><path d="M6 5l2.5 2.5q3.5-1.5 7 0L18 5v9q0 6-6 7-6-1-6-7z"/><circle cx="9.5" cy="11" r="1.8"/><circle cx="14.5" cy="11" r="1.8"/><path d="M11.3 14l.7 1.3.7-1.3"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.2 5 5.3.5-4 3.6 1.2 5.3L12 14.6 7.3 17.4l1.2-5.3-4-3.6 5.3-.5z"/></svg>',
};

/* escudo de cada apartado */
function crest(sec, cls = '') {
  const s = SEC[sec];
  return `<svg class="crest ${cls}" viewBox="0 0 48 56" aria-hidden="true" style="--c:${s.color}">
    <defs><linearGradient id="cg-${sec}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}"/><stop offset="1" stop-color="${s.dark}"/></linearGradient></defs>
    <path d="M4 4h40v20c0 14-9 23-20 28C13 47 4 38 4 24z" fill="url(#cg-${sec})" stroke="#c9a45c" stroke-width="1.4"/>
    <path d="M8 8h32v16c0 11-7 18.5-16 22.6C15 42.5 8 35 8 24z" fill="none" stroke="#ecd08e" stroke-opacity=".35" stroke-width=".7"/>
    <g transform="translate(12 12)" fill="none" stroke="#ecd08e" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${s.glyph}</g>
  </svg>`;
}

const OWL_SMALL = `<svg class="owl-ic" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 7l3 3q5-2 10 0l3-3v12q0 8-8 9-8-1-8-9z" fill="#2a1f19" stroke="#c9a45c" stroke-width="1"/><circle cx="12.5" cy="15" r="3" fill="#ecd08e"/><circle cx="19.5" cy="15" r="3" fill="#ecd08e"/><circle cx="12.5" cy="15" r="1.3" fill="#0e0a09"/><circle cx="19.5" cy="15" r="1.3" fill="#0e0a09"/><path d="M15 18.5l1 2 1-2z" fill="#e8833a"/><path d="M11 23q5 3 10 0" fill="none" stroke="#c9a45c" stroke-opacity=".5" stroke-width=".8"/></svg>`;

/* lechuza en vuelo con una carta en las patas */
const OWL_FLY = `<svg class="owl-fly" viewBox="0 0 120 90" aria-hidden="true">
  <g class="wing wl"><path d="M52 40C38 22 18 18 4 24c12 4 20 12 26 22 8-4 15-6 22-6z" fill="#3a2a20" stroke="#c9a45c" stroke-opacity=".5"/></g>
  <g class="wing wr"><path d="M68 40c14-18 34-22 48-16-12 4-20 12-26 22-8-4-15-6-22-6z" fill="#3a2a20" stroke="#c9a45c" stroke-opacity=".5"/></g>
  <path d="M46 34l5 5q9-4 18 0l5-5v20q0 15-14 17-14-2-14-17z" fill="#4a3526" stroke="#c9a45c" stroke-width="1"/>
  <circle cx="54" cy="45" r="5" fill="#ecd08e"/><circle cx="66" cy="45" r="5" fill="#ecd08e"/>
  <circle cx="54" cy="45" r="2.2" fill="#0e0a09"/><circle cx="66" cy="45" r="2.2" fill="#0e0a09"/>
  <path d="M58 51l2 3 2-3z" fill="#e8833a"/>
  <path d="M52 60q8 4 16 0M53 65q7 3 14 0" fill="none" stroke="#c9a45c" stroke-opacity=".45"/>
  <rect x="49" y="72" width="22" height="14" rx="1" fill="#ecdfc3" transform="rotate(-6 60 79)"/>
  <path d="M49.5 73l10.5 7 10.5-8" fill="none" stroke="#a3917a" stroke-width=".8" transform="rotate(-6 60 79)"/>
  <circle cx="60" cy="80" r="2.6" fill="#7a2430"/>
</svg>`;

const WAND = `<svg class="wand" viewBox="0 0 48 48" aria-hidden="true">
  <path d="M8 41L31 18" stroke="#3a2618" stroke-width="5" stroke-linecap="round"/>
  <path d="M8 41L31 18" stroke="#8a6440" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M10 39l3-3M13.5 35.5l2-2" stroke="#c9a45c" stroke-width="1.2"/>
  <g class="tip"><path d="M36 6l1.8 4.6L42.5 12l-4.7 1.6L36 18l-1.8-4.4L29.5 12l4.7-1.4z" fill="#ecd08e"/><circle cx="36" cy="12" r="7" fill="#ecd08e" opacity=".18"/></g>
  <circle class="sp s1" cx="44" cy="5" r="1.2" fill="#ecd08e"/><circle class="sp s2" cx="28" cy="4" r="1" fill="#ecd08e"/><circle class="sp s3" cx="44" cy="21" r="1" fill="#ecd08e"/>
</svg>`;

/* reloj de arena que se vacía (frac = lo que queda) */
function hourglass(frac) {
  const top = 14 + 61 * (1 - frac), bot = 136 - 60 * (1 - frac);
  return `<svg class="hg" viewBox="0 0 120 150" aria-hidden="true">
    <defs><clipPath id="hgt"><path d="M24 14h72c0 26-26 38-34 61h-4C50 52 24 40 24 14z"/></clipPath>
      <clipPath id="hgb"><path d="M24 136h72c0-26-26-38-34-61h-4C50 98 24 110 24 136z"/></clipPath></defs>
    <rect x="14" y="4" width="92" height="10" rx="3" fill="#3a2618" stroke="#c9a45c" stroke-opacity=".7"/>
    <rect x="14" y="136" width="92" height="10" rx="3" fill="#3a2618" stroke="#c9a45c" stroke-opacity=".7"/>
    <path d="M20 14v122M100 14v122" stroke="#3a2618" stroke-width="5"/>
    <path d="M24 14h72c0 26-26 38-34 61 8 23 34 35 34 61H24c0-26 26-38 34-61C50 52 24 40 24 14z" fill="rgba(236,223,195,.06)" stroke="rgba(236,223,195,.45)"/>
    <rect id="hg-top" x="20" y="${top.toFixed(1)}" width="80" height="80" fill="#e8b45a" clip-path="url(#hgt)"/>
    <rect id="hg-bot" x="20" y="${bot.toFixed(1)}" width="80" height="80" fill="#e8b45a" clip-path="url(#hgb)"/>
    <path class="hg-stream" d="M60 75v58" stroke="#e8b45a" stroke-width="1.6" stroke-dasharray="3 4"/>
  </svg>`;
}

/* anillo de progreso (rutinas y sueño) */
const ring = (frac, cls = '') => `<svg class="ring ${cls}" viewBox="0 0 200 200" aria-hidden="true">
  <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(201,164,92,.15)" stroke-width="6"/>
  <circle id="ring-p" cx="100" cy="100" r="88" fill="none" stroke="url(#ringg)" stroke-width="6" stroke-linecap="round"
    stroke-dasharray="553" stroke-dashoffset="${(553 * (1 - frac)).toFixed(1)}" transform="rotate(-90 100 100)"/>
  <defs><linearGradient id="ringg"><stop offset="0" stop-color="#e8833a"/><stop offset="1" stop-color="#ecd08e"/></linearGradient></defs>
</svg>`;

const BROOM = `<svg class="broom" viewBox="0 0 100 120" aria-hidden="true">
  <path d="M70 6L46 70" stroke="#8a6440" stroke-width="5" stroke-linecap="round"/>
  <path d="M42 66l12 5-4 8-14-4z" fill="#7a2430" stroke="#c9a45c" stroke-width=".8"/>
  <path d="M36 75l14 4-6 34c-12-2-24-8-30-16z" fill="#c9a45c"/>
  <path d="M40 80l-12 26M44 82l-8 30M47 82l-3 30" stroke="#8a6a30" stroke-width="1"/>
</svg>`;

/* el ventanal del castillo (portada) */
const STAR_DECOR = [[92, 60, 0.9], [110, 38, 0.7], [128, 96, 1.1], [168, 34, 0.8], [182, 118, 0.7], [205, 58, 0.9], [99, 122, 0.8], [140, 30, 0.6], [214, 102, 1], [118, 70, 0.6], [160, 104, 0.7], [190, 40, 0.6]];

const FLOAT = [[5, 18, 0], [15, 74, 1.4], [8, 132, 0.6], [84, 30, 2.1], [92, 96, 0.9], [80, 146, 1.8]];
function floatingCandles() {
  return `<div class="floating" aria-hidden="true">${FLOAT.map(([x, y, d]) => `<span class="fc" style="left:${x}%;top:${y}px;animation-delay:-${d}s"><i></i></span>`).join('')}</div>`;
}

function windowSVG(night) {
  const sky = night ? ['#070b1c', '#18223f', '#2a3460'] : ['#3a3150', '#8c5b58', '#e39f5a'];
  const stars = night ? STAR_DECOR.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff6dc" class="tw" style="animation-delay:${(i * 0.37).toFixed(2)}s"/>`).join('') : '';
  const orb = night
    ? `<g mask="url(#cres)"><circle cx="196" cy="84" r="13" fill="#f3e7c4"/></g><circle cx="196" cy="84" r="26" fill="#f3e7c4" opacity=".07"/>`
    : `<circle cx="150" cy="96" r="40" fill="#ffd9a0" opacity=".14"/><circle cx="150" cy="96" r="20" fill="#ffd9a0" opacity=".8"/>`;
  const lit = [[117, 134], [117, 147], [146, 150], [152, 150], [149, 163], [180, 124], [180, 138], [196, 154], [101, 157], [128, 168], [170, 168]]
    .map(([x, y], i) => `<rect x="${x}" y="${y}" width="2.2" height="3.4" rx=".8" fill="#ffcf80" class="lit" style="animation-delay:${(i * 0.7).toFixed(1)}s"/>`).join('');
  const refl = [[117, 196], [149, 198], [180, 195], [196, 199]].map(([x, y]) => `<rect x="${x}" y="${y}" width="2" height="7" fill="#ffcf80" opacity=".28"/>`).join('');
  const merlons = Array.from({ length: 13 }, (_, i) => `<rect x="${100 + i * 8}" y="158.5" width="4" height="4"/>`).join('');
  const owl = night ? `<g class="owl"><path d="M0 0q5-6 10-1q2-1 3 0q1-1 3 0q5-5 10 1q-6-2-11 3q-1 1-2 0q-6-5-13-3z" fill="#0b080c"/></g>` : '';
  return `<svg class="window" viewBox="0 0 300 212" aria-hidden="true">
    <defs>
      <linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".62" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
      <clipPath id="arch"><path d="M75 210V100Q75 34 150 10Q225 34 225 100V210Z"/></clipPath>
      <pattern id="lead" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H15M0 0V15" stroke="#0e0a09" stroke-opacity=".38" stroke-width="1"/></pattern>
      <mask id="cres"><rect width="300" height="212" fill="#fff"/><circle cx="202" cy="79" r="12" fill="#000"/></mask>
    </defs>
    <g clip-path="url(#arch)">
      <rect width="300" height="212" fill="url(#skyg)"/>
      ${stars}${orb}
      ${owl}
      <path d="M75 186Q108 170 150 176T225 180V212H75Z" fill="#120d12"/>
      <g fill="#0b080c">
        <path d="M181.5 92v-7l6 2.2-6 2.2" stroke="#0b080c" stroke-width=".8"/>
        <rect x="98" y="150" width="9" height="34"/><path d="M96.5 150L102.5 135 108.5 150z"/>
        <rect x="112" y="127" width="12" height="57"/><path d="M110 127L118 102 126 127z"/>
        <rect x="135" y="140" width="30" height="44"/><path d="M133 140L150 110 167 140z"/>
        <rect x="176" y="117" width="11" height="67"/><path d="M174 117L181.5 90 189 117z"/>
        <rect x="192" y="146" width="10" height="38"/><path d="M190 146L197 131 204 146z"/>
        <rect x="100" y="162" width="100" height="22"/>${merlons}
      </g>
      ${lit}
      <rect x="75" y="190" width="150" height="22" fill="${night ? '#0c1124' : '#3a2533'}" opacity=".9"/>
      ${refl}
      <rect width="300" height="212" fill="url(#lead)"/>
    </g>
    <path d="M63 210V100Q63 28 150 3Q237 28 237 100V210" fill="none" stroke="#c9a45c" stroke-opacity=".22"/>
    <path d="M75 210V100Q75 34 150 10Q225 34 225 100V210" fill="none" stroke="#2a1f19" stroke-width="12"/>
    <path d="M75 210V100Q75 34 150 10Q225 34 225 100V210" fill="none" stroke="#c9a45c" stroke-opacity=".6" stroke-width="1.2"/>
    <path d="M150 74V210M75 140H225" stroke="#2a1f19" stroke-width="6"/>
    <path d="M150 74V210M75 140H225" stroke="#c9a45c" stroke-opacity=".4" stroke-width=".8"/>
    <circle cx="150" cy="56" r="17" fill="none" stroke="#2a1f19" stroke-width="5"/>
    <circle cx="150" cy="56" r="17" fill="none" stroke="#c9a45c" stroke-opacity=".6" stroke-width=".8"/>
    <g fill="none" stroke="#c9a45c" stroke-opacity=".5" stroke-width=".8"><circle cx="150" cy="49" r="6"/><circle cx="157" cy="56" r="6"/><circle cx="150" cy="63" r="6"/><circle cx="143" cy="56" r="6"/></g>
    <rect x="56" y="201" width="188" height="10" rx="2" fill="#2a1f19" stroke="#c9a45c" stroke-opacity=".45"/>
  </svg>`;
}

