/* Owlet — vistas, varita, lechuzas, temporizadores y acciones */
'use strict';

const UI = { quad: '', trofeo: '', sug: 0, focus: null };
let view = 'salon', secId = null;

/* lechuzas fijas: recordatorios diarios que se encienden y apagan */
const FIXED = [
  { id: 'plan', time: () => '09:00', title: 'Elige tus 3 de hoy', body: 'Abre Laboral y elige solo tres.', sec: 'laboral' },
  { id: 'mover', time: () => '18:00', title: 'Hora de moverte', body: 'Cinco minutos cuentan.', sec: 'fitness' },
  { id: 'gastos', time: () => '21:00', title: 'Anota los gastos de hoy', body: 'Un minuto, sin juicio.', sec: 'finanzas' },
  { id: 'sueno', time: () => fromMin(toMin(S.sleep.bed) - 60), title: 'Prepárate para dormir', body: 'Pantallas fuera, luz baja y 432 Hz.', sec: 'sueno' },
];
/* según el momento del día, la varita empuja unos apartados más que otros */
const BOOST = {
  manana: { laboral: 1.4, fitness: 1.2, concentracion: 1.2, hobbies: 0.8 },
  tarde: { laboral: 1.3, concentracion: 1.2, cotidianas: 1.2, hobbies: 1.1 },
  noche: { hobbies: 1.3, finanzas: 1.2, cotidianas: 1.1, laboral: 0.6, concentracion: 0.7 },
};
const momentNow = () => { const h = hour(); return h < 12 ? 'manana' : h < 19 ? 'tarde' : 'noche'; };

/* ================= piezas comunes ================= */
function chipRadio(name, opts, val) {
  return `<div class="chips">${opts.map(([v, l]) => `<label class="chip radio"><input type="radio" name="${name}" value="${esc(v)}" ${String(v) === String(val) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
}
function checkList(items, done, action) {
  return `<ul class="checks">${items.map(([id, l]) => `<li><button class="chk ${done.includes(id) ? 'on' : ''}" data-action="${action}" data-id="${id}"><i></i><span>${esc(l)}</span></button></li>`).join('')}</ul>`;
}
function taskItem(t) {
  const s = SEC[t.sec];
  const sub = [taskWhen(t), s.taskSub?.(t)].filter(Boolean).join(' · ');
  return `<li class="task ${isLate(t) ? 'late' : ''}">
    <button class="check" data-action="task-done" data-id="${t.id}" aria-label="Marcar como hecha">${ICON.check}</button>
    <div class="task-main" data-action="task-edit" data-id="${t.id}"><span class="t">${esc(t.title)}</span>
      ${sub ? `<span class="s">${t.due && t.time ? `<i class="owl-dot">${ICON.owl}</i>` : ''}${esc(sub)}</span>` : ''}</div>
    ${t.sec !== 'finanzas' ? `<button class="ib fire" data-action="focus-task" data-id="${t.id}" aria-label="Empezar con foco">${ICON.hourglass}</button>` : ''}
  </li>`;
}
function logList(logs, showSec) {
  if (!logs.length) return '<p class="empty">Aún no hay logros aquí. El primero llega pronto.</p>';
  let h = '', cur = '';
  for (const l of logs.slice(0, 150)) {
    const k = dayKey(new Date(l.at));
    if (k !== cur) { if (cur) h += '</ul>'; cur = k; h += `<p class="group-t">${relDay(k)}</p><ul class="logros">`; }
    h += `<li>${showSec ? crest(l.sec, 'xs') : '<i class="star">✦</i>'}<span>${esc(l.text)}</span><small>${new Date(l.at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</small></li>`;
  }
  return h + '</ul>';
}
function allSuggestions() {
  const b = BOOST[momentNow()], out = [];
  for (const id of ORDER) for (const s of SEC[id].suggest()) out.push({ ...s, sec: id, w: s.w * (b[id] || 1) });
  return out.sort((a, b2) => b2.w - a.w);
}
function owlsToday() {
  const k = dayKey();
  const list = openTasks().filter((t) => t.due === k && t.time).map((t) => ({ time: t.time, title: t.title, sec: t.sec }));
  FIXED.filter((f) => S.fixed[f.id]).forEach((f) => list.push({ time: f.time(), title: f.title, sec: f.sec, fixed: true }));
  return list.sort((a, b) => a.time.localeCompare(b.time));
}
const BADGE = {
  laboral: () => { const n = openTasks('laboral').length; return n ? `${n} pendiente${n > 1 ? 's' : ''}` : 'Al día'; },
  hobbies: () => S.hob.projects.find((p) => p.active)?.name || 'Elige uno',
  finanzas: () => { const n = openTasks('finanzas').filter((t) => t.due && t.due <= addDays(dayKey(), 7)).length; return n ? `${n} por pagar` : 'Sin cuentas cerca'; },
  fitness: () => `${S.fit.sessions.filter((x) => inThisWeek(x.at)).length} de ${S.fit.target} esta semana`,
  concentracion: () => `${fmtMin(S.focus.sessions.filter((x) => isToday(x.at)).reduce((a, x) => a + x.mins, 0))} de foco hoy`,
  sueno: () => `A dormir ${S.sleep.bed}`,
  cotidianas: () => { const n = dueChores().length; return n ? `${n} toca${n > 1 ? 'n' : ''} hoy` : 'Todo al día'; },
};

/* ================= vistas ================= */
function wandCard(list, i) {
  if (!list.length) return '';
  const n = list.length, s = list[i % n];
  return `<section class="card wand-card" style="--c:${SEC[s.sec].color}">
    <div class="wand-head">${WAND}<p class="eyebrow">La varita sugiere</p></div>
    <div class="sug">${crest(s.sec, 'sm')}<div><small>${SEC[s.sec].name}</small><h2>${esc(s.text)}</h2>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}</div></div>
    <div class="btn-row"><button class="btn btn-primary" data-action="sug-do" data-id="${i % n}">Hacerlo ahora</button><button class="btn" data-action="sug-next">Otra idea</button></div>
  </section>`;
}

function vSalon() {
  const night = isNight(), h = hour();
  const hi = h < 5 ? 'Aún despierto' : h < 12 ? 'Buen día' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  let o = `<section class="hero ${night ? 'night' : ''}"><div class="light"></div>${floatingCandles()}${windowSVG(night)}
    <p class="date">${longDate()}</p><h1>${hi}${S.name ? ', ' + esc(S.name) : ''}</h1><p>¿Qué hacemos ahora? La varita te ayuda a decidir.</p></section>`;
  if (!S.name) {
    o += `<section class="card center welcome"><p class="eyebrow">Bienvenido a Owlet</p>
      <p class="fell">Tu asistente para el trabajo, el dinero, el cuerpo, la mente, el sueño, la casa y lo que te apasiona. Cada apartado tiene su propio método.</p>
      <form data-form="name" class="row-form"><input name="name" placeholder="¿Cómo te llamo?" maxlength="30" required autocomplete="off"><button class="btn btn-primary">Entrar</button></form></section>`;
  }
  o += wandCard(allSuggestions(), UI.sug);
  const owls = owlsToday(), nm = nowMin();
  o += `<section class="card plain"><div class="card-head"><p class="eyebrow">Lechuzas de hoy</p><button class="link small" data-action="go" data-id="lechuceria">Ver todas</button></div>
    ${owls.length ? `<ul class="owl-list">${owls.map((w) => `<li class="${toMin(w.time) < nm ? 'past' : ''}"><b>${w.time}</b>${crest(w.sec, 'xs')}<span>${esc(w.title)}</span></li>`).join('')}</ul>`
      : '<p class="empty small">Ninguna lechuza en camino hoy.</p>'}</section>`;
  o += `<div class="section-head"><h2>Los siete apartados</h2><p>Cada uno con su propio método</p></div>
    <div class="doors">${ORDER.map((id, i) => `<button class="door" data-action="go-sec" data-id="${id}" style="--c:${SEC[id].color};--d:${SEC[id].dark};animation-delay:${i * 60}ms">
      ${crest(id)}<strong>${SEC[id].name}</strong><small>${SEC[id].short}</small><span class="badge">${esc(BADGE[id]())}</span></button>`).join('')}</div>`;
  const today = S.logs.filter((l) => isToday(l.at)).reverse();
  o += `<section class="card plain"><div class="card-head"><p class="eyebrow">Logros de hoy · ${today.length}</p><button class="link small" data-action="go" data-id="trofeos">Sala de trofeos</button></div>
    ${today.length ? `<ul class="logros">${today.slice(0, 4).map((l) => `<li>${crest(l.sec, 'xs')}<span>${esc(l.text)}</span></li>`).join('')}</ul>` : '<p class="empty small">Lo primero que completes aparecerá aquí.</p>'}</section>`;
  return o;
}

function vSection(id) {
  const s = SEC[id], m = s.method;
  const firstTime = !S.tabs[id + ':seen'];
  let h = `<nav class="sec-switch">${ORDER.map((k) => `<button class="${k === id ? 'on' : ''}" data-action="go-sec" data-id="${k}" style="--c:${SEC[k].color}">${crest(k, 'xs')}<span>${SEC[k].name}</span></button>`).join('')}</nav>`;
  h += `<header class="sec-hero" style="--c:${s.color}">${crest(id, 'lg glow')}<h1>${s.name}</h1><p>${m.name}</p></header>`;
  h += `<details class="method" ${firstTime ? 'open' : ''}><summary><span>${ICON.star}</span>Cómo funciona este método</summary>
    <p class="fell">${m.why}</p><ol>${m.steps.map((x) => `<li>${x}</li>`).join('')}</ol></details>`;
  const sug = s.suggest()[0];
  if (sug) h += `<button class="wand-tip" data-action="${sug.act}" data-id="${sug.id || ''}">${WAND}<div><small>La varita sugiere</small><b>${esc(sug.text)}</b>${sug.sub ? `<span>${esc(sug.sub)}</span>` : ''}</div></button>`;
  h += s.tool();
  h += secTabs(id);
  return h;
}

function secTabs(id) {
  const s = SEC[id], tab = S.tabs[id] || 'pend';
  const pend = openTasks(id).sort(sortByDue);
  const notes = S.notes.filter((n) => n.sec === id).reverse();
  const logs = S.logs.filter((l) => l.sec === id).reverse();
  let h = `<div class="seg tabs3">${[['pend', s.labels[0], pend.length], ['notes', s.labels[1], notes.length], ['logs', s.labels[2], logs.length]]
    .map(([k, l, n]) => `<button class="${tab === k ? 'on' : ''}" data-action="sec-tab" data-id="${id}|${k}">${l}<small>${n}</small></button>`).join('')}</div>`;
  h += '<section class="card plain tab-body">';
  if (tab === 'pend') {
    h += `<form data-form="task-quick" data-sec="${id}" class="row-form"><input name="title" placeholder="${id === 'finanzas' ? 'Nueva cuenta por pagar…' : 'Nuevo pendiente…'}" maxlength="140" required autocomplete="off"><button class="btn btn-sm">Añadir</button></form>
      <p class="center" style="margin:6px 0 0"><button class="link small" data-action="task-new" data-id="${id}">Con fecha, hora y lechuza</button></p>`;
    if (id === 'cotidianas') h += '<p class="tip">Regla de los 2 minutos: si toma menos que eso, hazlo ahora y márcalo.</p>';
    const body = pend.length ? (s.pendList ? s.pendList(pend) : `<ul class="tasks">${pend.map(taskItem).join('')}</ul>`) : '';
    h += body || `<p class="empty">${id === 'finanzas' ? 'Sin cuentas pendientes. Anota las fijas (arriendo, luz, teléfono) con su fecha: se repetirán solas cada mes.' : 'Nada pendiente aquí.'}</p>`;
  } else if (tab === 'notes') {
    h += `<form data-form="note-add" data-sec="${id}" class="stack"><textarea name="text" rows="2" placeholder="${id === 'sueno' ? 'Lo que te da vueltas, una cosa por línea…' : id === 'hobbies' ? 'Una idea para algún día…' : id === 'concentracion' ? 'Algo que te distrajo…' : 'Escribe una nota…'}" required maxlength="1000"></textarea><button class="btn btn-sm">Guardar</button></form>
      ${notes.length ? `<ul class="notes">${notes.map((n) => `<li><p>${esc(n.text)}</p><div class="note-foot"><small>${ago(n.at)}</small><button class="link small" data-action="note-task" data-id="${n.id}">Pasar a pendiente</button><button class="ib" data-action="note-del" data-id="${n.id}" aria-label="Borrar">${ICON.trash}</button></div></li>`).join('')}</ul>`
        : '<p class="empty">Nada anotado todavía.</p>'}`;
  } else {
    h += `<form data-form="log-add" data-sec="${id}" class="row-form"><input name="text" placeholder="Registrar un logro…" maxlength="140" required autocomplete="off"><button class="btn btn-sm btn-gold">Guardar</button></form>${logList(logs, false)}`;
  }
  return h + '</section>';
}

function vLechuceria() {
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const permTxt = { granted: 'Las lechuzas pueden avisarte con notificaciones.', denied: 'Bloqueaste las notificaciones. Actívalas en los permisos del navegador para este sitio.', default: 'Permite las notificaciones para que las lechuzas te avisen aunque estés en otra pestaña.', unsupported: 'Este navegador no permite notificaciones. Los avisos aparecerán dentro de la app.' }[perm];
  const k = dayKey();
  const up = openTasks().filter((t) => t.due && t.time && `${t.due}T${t.time}` >= `${k}T${fromMin(nowMin())}`).sort(sortByDue);
  const noTime = openTasks().filter((t) => t.due && !t.time).sort(sortByDue);
  let h = `<div class="page-hero">${OWL_SMALL.replace('owl-ic', 'owl-hero')}<h1>La Lechucería</h1><p>Aquí viven tus recordatorios. Cada lechuza llega a su hora.</p></div>`;
  h += `<section class="card center"><p class="fell">${permTxt}</p>
    <div class="btn-row">${perm === 'default' ? '<button class="btn btn-primary" data-action="notif-ask">Permitir notificaciones</button>' : ''}<button class="btn" data-action="owl-test">Enviar una lechuza de prueba</button></div>
    <p class="muted small fell" style="margin:12px 0 0">Las lechuzas vuelan mientras la app esté abierta o en segundo plano. Para que te avisen aunque cierres todo, toca ${ICON.cal.replace('<svg', '<svg class="inl"')} en un recordatorio y añádelo al calendario del teléfono.</p></section>`;
  h += `<div class="section-head"><h2>Lechuzas diarias</h2><p>Llegan cada día a la misma hora</p></div>
    <section class="card plain"><ul class="habit-edit">${FIXED.map((f) => `<li>${crest(f.sec, 'xs')}<span>${f.title}<small>${f.time()} · ${SEC[f.sec].name}</small></span><button class="toggle ${S.fixed[f.id] ? 'on' : ''}" data-action="fixed-toggle" data-id="${f.id}" aria-label="Activar"><i></i></button></li>`).join('')}</ul></section>`;
  h += `<div class="section-head"><h2>En camino</h2><p>Tus próximos recordatorios</p></div>
    <section class="card plain">${up.length ? `<ul class="owl-list big">${up.slice(0, 30).map((t) => `<li>${crest(t.sec, 'xs')}<span data-action="task-edit" data-id="${t.id}">${esc(t.title)}<small>${taskWhen(t)}</small></span><button class="ib" data-action="task-ics" data-id="${t.id}" aria-label="Añadir al calendario">${ICON.cal}</button></li>`).join('')}</ul>`
      : '<p class="empty">No hay lechuzas programadas. Al crear un pendiente, ponle día y hora.</p>'}
    <button class="btn btn-block" data-action="capture" style="margin-top:12px">Nuevo recordatorio</button></section>`;
  if (noTime.length) {
    h += `<section class="card plain"><p class="eyebrow">Con fecha pero sin hora</p><p class="muted small fell">Ponles hora para que una lechuza te avise.</p>
      <ul class="owl-list big">${noTime.slice(0, 20).map((t) => `<li>${crest(t.sec, 'xs')}<span data-action="task-edit" data-id="${t.id}">${esc(t.title)}<small>${taskWhen(t)}</small></span></li>`).join('')}</ul></section>`;
  }
  h += `<div class="section-head"><h2>Bienvenida</h2><p>Lo que ves al abrir la app</p></div>
    <section class="card plain"><ul class="habit-edit">
      <li><span>La lechuza al entrar<small>Animación de bienvenida</small></span><button class="toggle ${S.intro !== false ? 'on' : ''}" data-action="intro-toggle" data-id="intro" aria-label="Activar"><i></i></button></li>
      <li><span>El vals de Owlet<small>Música al tocar «Entrar»</small></span><button class="toggle ${S.introMusic !== false ? 'on' : ''}" data-action="intro-toggle" data-id="introMusic" aria-label="Activar"><i></i></button></li>
    </ul></section>`;
  const bk = S.lastBackup, stale = daysSince(bk) >= 14;
  h += `<div class="section-head"><h2>Tus datos</h2><p>Viven solo en este dispositivo</p></div>
    <section class="card plain data-card">
      <p class="fell">Último respaldo: <b class="${stale ? 'warn' : ''}">${ago(bk)}</b>${stale ? ' · conviene hacer uno' : ''}</p>
      <div class="data-btns"><button class="btn btn-gold" data-action="backup">Descargar respaldo</button>
      <label class="btn">Restaurar respaldo<input type="file" id="restore-file" accept=".json,application/json" hidden></label></div>
      <p class="muted small fell">Guarda el archivo en iCloud, Drive o donde quieras. Con él recuperas todo en este u otro teléfono.</p>
      <p class="muted small fell">${persisted ? '🔒 Guardado protegido: el navegador no borrará tus datos aunque falte espacio.' : 'El navegador podría limpiar los datos si el teléfono se queda sin espacio. Un respaldo de vez en cuando te cuida.'}</p>
    </section>`;
  if (deferredInstall) h += '<button class="btn btn-gold btn-block" data-action="install">Instalar Owlet en este dispositivo</button>';
  return h;
}

function vTrofeos() {
  const logs = S.logs.slice().reverse();
  const list = UI.trofeo ? logs.filter((l) => l.sec === UI.trofeo) : logs;
  const week = S.logs.filter((l) => inThisWeek(l.at));
  let h = `<div class="page-hero"><svg class="trophy" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 8h24v12c0 9-5 16-12 16S20 29 20 20z" fill="#c9a45c"/><path d="M20 12h-8c0 8 4 13 10 14M44 12h8c0 8-4 13-10 14" fill="none" stroke="#c9a45c" stroke-width="3"/><path d="M28 36h8v8h-8zM20 46h24v8H20z" fill="#8a6a30"/><path d="M27 15l2 4 4.5.5-3.3 3 1 4.4L27 24.7l-4.2 2.2 1-4.4-3.3-3 4.5-.5z" fill="#fff3d0" opacity=".8"/></svg>
    <h1>Sala de Trofeos</h1><p>Todo lo que ya lograste. Nada de esto se borra.</p></div>`;
  h += `<section class="card plain"><div class="stats3"><div><b>${S.logs.filter((l) => isToday(l.at)).length}</b><span>hoy</span></div><div><b>${week.length}</b><span>esta semana</span></div><div><b>${S.logs.length}</b><span>en total</span></div></div>
    <div class="trophy-row">${ORDER.map((id) => `<button class="${UI.trofeo === id ? 'on' : ''}" data-action="trofeo-filter" data-id="${id}">${crest(id, 'sm')}<b>${week.filter((l) => l.sec === id).length}</b><span>${SEC[id].name}</span></button>`).join('')}</div>
    <p class="center muted small fell" style="margin:6px 0 0">${UI.trofeo ? `Solo ${SEC[UI.trofeo].name}. <button class="link small" data-action="trofeo-filter" data-id="">Ver todos</button>` : 'Logros de esta semana por apartado. Toca uno para filtrar.'}</p></section>`;
  h += `<section class="card plain">${logList(list, true)}</section>`;
  return h;
}

const VIEWS = { salon: vSalon, lechuceria: vLechuceria, trofeos: vTrofeos };
function render() {
  const v = $('#view');
  if (view === 'sec') { v.innerHTML = vSection(secId); S.tabs[secId + ':seen'] = 1; }
  else v.innerHTML = VIEWS[view]();
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
  $$('.tabbar .tab').forEach((b) => b.classList.toggle('active', b.dataset.id === view));
  renderTop();
}
function renderTop() {
  const left = $('#top-left');
  left.innerHTML = view === 'sec'
    ? `<button class="back" data-action="go" data-id="salon">${ICON.back}<span>Salón</span></button>`
    : `<div class="brand" data-action="go" data-id="salon">${crestBrand()}<span>Owlet</span></div>`;
  const nm = nowMin(), n = owlsToday().filter((w) => toMin(w.time) >= nm).length;
  $('#top-owls').innerHTML = `${ICON.owl}<b>${n}</b>`;
}
const crestBrand = () => '<svg class="sigil" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4h22v11c0 7-5 11-11 13C10 26 5 22 5 15z" fill="#5a1a24" stroke="currentColor" stroke-width="1.2"/><path d="M9 21L20 10" stroke="#ecd08e" stroke-width="1.6" stroke-linecap="round"/><path d="M22 6.5l.8 2 2 .7-2 .7-.8 2-.8-2-2-.7 2-.7z" fill="#ecd08e"/></svg>';
function go(v) { view = v; secId = null; render(); window.scrollTo(0, 0); }
function goSec(id) { if (!SEC[id]) return; view = 'sec'; secId = id; UI.quad = ''; render(); window.scrollTo(0, 0); }
const commit = () => { save(); render(); };
const keepScrollRender = () => { const y = window.scrollY; save(); render(); window.scrollTo(0, y); };

/* ================= hojas inferiores ================= */
let askResolve = null;
function openSheet(html) {
  const sh = $('#sheet'), sc = $('#scrim');
  sh.innerHTML = `<div class="grab"></div>${html}`;
  sh.hidden = false; sc.hidden = false; sh.scrollTop = 0;
  requestAnimationFrame(() => { sh.classList.add('show'); sc.classList.add('show'); });
  setTimeout(() => sh.querySelector('[autofocus]')?.focus(), 320);
}
function closeSheet() {
  const sh = $('#sheet'), sc = $('#scrim');
  sh.classList.remove('show'); sc.classList.remove('show');
  setTimeout(() => { if (!sh.classList.contains('show')) { sh.hidden = true; sc.hidden = true; sh.innerHTML = ''; } }, 320);
  if (askResolve) { const r = askResolve; askResolve = null; r(false); }
}
function ask(title, sub, ok = 'Sí', danger = false) {
  return new Promise((res) => {
    if (askResolve) askResolve(false);
    openSheet(`<h2>${esc(title)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
      <div class="actions"><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="ask-yes">${esc(ok)}</button><button class="btn" data-action="sheet-close">Cancelar</button></div>`);
    askResolve = res;
  });
}
const sheetOpen = () => !$('#sheet').hidden && $('#sheet').classList.contains('show');

function varitaSheet() {
  const list = allSuggestions(), n = list.length;
  if (!n) return toast('La varita descansa. Todo está al día.');
  const i = UI.sug % n, s = list[i];
  const stars = Array.from({ length: 14 }, (_, k) => `<i style="--a:${(k / 14) * 360}deg;--r:${50 + (k % 3) * 18}px;animation-delay:${(k % 5) * 0.05}s"></i>`).join('');
  openSheet(`<div class="varita-anim">${WAND}<div class="stars">${stars}</div></div>
    <p class="eyebrow center">La varita sugiere</p>
    <div class="sug big" style="--c:${SEC[s.sec].color}">${crest(s.sec, 'sm')}<div><small>${SEC[s.sec].name}</small><h2>${esc(s.text)}</h2>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}</div></div>
    <div class="actions"><button class="btn btn-primary btn-big" data-action="sug-do" data-id="${i}">Hacerlo ahora</button>
    <button class="btn" data-action="sug-next" data-id="sheet">Otra idea · ${i + 1} de ${n}</button></div>`);
}

function captureSheet(sec = secId || 'laboral') {
  openSheet(`<h2>Anotar</h2><p class="sub">Sácalo de la cabeza. Después se ordena.</p>
    <form data-form="capture" class="stack">
      <textarea name="text" rows="3" placeholder="Escribe aquí…" required maxlength="500" autofocus></textarea>
      <div class="seg2 three">${[['pend', 'Pendiente'], ['nota', 'Nota'], ['logro', 'Logro']].map(([v, l], i) => `<label><input type="radio" name="kind" value="${v}" ${i ? '' : 'checked'}><span>${l}</span></label>`).join('')}</div>
      <p class="eyebrow">¿De qué apartado?</p>${chipRadio('sec', ORDER.map((id) => [id, SEC[id].name]), sec)}
      <details><summary class="link">Ponerle día y hora (lechuza)</summary>
        <div class="times"><label><span>Día</span><input type="date" name="due"></label><label><span>Hora</span><input type="time" name="time"></label></div></details>
      <button class="btn btn-primary btn-block">Guardar</button></form>`);
}

function taskSheet(id, sec) {
  const t = id ? task(id) : { sec, title: '', due: '', time: '', repeat: SEC[sec].defaults?.repeat || '', note: '' };
  if (!t) return;
  const s = SEC[t.sec];
  const reps = [['', 'No se repite'], ['diario', 'Cada día'], ['semanal', 'Cada semana'], ['mensual', 'Cada mes']];
  openSheet(`<h2>${id ? 'Editar' : 'Nuevo pendiente'}</h2><p class="sub">${s.name}</p>
    <form data-form="task-save" data-id="${id || ''}" data-sec="${t.sec}" class="stack">
      <input name="title" value="${esc(t.title)}" placeholder="${t.sec === 'finanzas' ? 'Ej: Pagar la luz' : '¿Qué hay que hacer?'}" required maxlength="140" ${id ? '' : 'autofocus'}>
      ${s.taskFields ? s.taskFields(t) : ''}
      <div class="times"><label><span>Día</span><input type="date" name="due" value="${t.due}"></label><label><span>Hora de la lechuza</span><input type="time" name="time" value="${t.time}"></label></div>
      <label class="field"><span>Se repite</span><select name="repeat">${reps.map(([v, l]) => `<option value="${v}" ${t.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <textarea name="note" placeholder="Detalles (opcional)" rows="2" maxlength="600">${esc(t.note || '')}</textarea>
      <button class="btn btn-primary btn-block">Guardar</button>
      ${id && t.due && t.time ? `<button type="button" class="btn btn-block" data-action="task-ics" data-id="${id}">Añadir al calendario del teléfono</button>` : ''}
      ${id ? `<button type="button" class="btn btn-danger btn-block" data-action="task-del" data-id="${id}">Eliminar</button>` : ''}
    </form>`);
}

function topSheet() {
  const k = dayKey();
  const order = ['hacer', 'agendar', 'delegar', 'soltar'];
  const open = openTasks('laboral').sort((a, b) => order.indexOf(quadOf(a)) - order.indexOf(quadOf(b)) || sortByDue(a, b));
  const n = S.tasks.filter((t) => t.sec === 'laboral' && t.top === k).length;
  openSheet(`<h2>Las 3 de hoy</h2><p class="sub">Elige hasta tres. Empieza por arriba: lo importante y urgente.</p>
    ${open.length ? `<ul class="pick-list">${open.map((t) => `<li><button class="pick ${t.top === k ? 'on' : ''}" data-action="top-toggle" data-id="${t.id}"><span class="bullet"></span><span class="txt">${esc(t.title)}<small>${QUADS.find(([q]) => q === quadOf(t))[1]}${t.due ? ' · ' + relDay(t.due) : ''}</small></span>${t.top === k ? '<span class="tag">Hoy</span>' : ''}</button></li>`).join('')}</ul>` : '<p class="empty">No tienes pendientes laborales. Escribe uno:</p>'}
    <p class="or">${n}/3 elegidas · o escribe una nueva</p>
    <form data-form="top-new" class="row-form"><input name="title" placeholder="Nueva tarea para hoy" maxlength="140" required autocomplete="off"><button class="btn btn-primary">Añadir</button></form>
    <div class="actions"><button class="btn" data-action="sheet-close">Listo</button></div>`);
}

function focusSheet(opts) {
  UI.focus = opts;
  openSheet(`<div class="hg-wrap small">${hourglass(1)}</div><h2>${esc(opts.label || 'Sesión de foco')}</h2>
    <p class="sub">¿Cuánto tiempo? Con TDAH, 10 minutos es un excelente comienzo.</p>
    <div class="grid3">${[10, 25, 45].map((m) => `<button class="btn ${m === 10 ? 'btn-primary' : ''} big-num" data-action="focus-go" data-id="${m}"><b>${m}</b>min</button>`).join('')}</div>
    <p class="eyebrow center" style="margin-top:14px">Sonido</p>
    <div class="chips center">${[['silencio', 'Silencio'], ['marron', 'Ruido marrón'], ['lluvia', 'Lluvia'], ['432', '432 Hz']].map(([k, l]) => `<button class="chip ${S.focus.sound === k ? 'on' : ''}" data-action="focus-sound" data-id="${k}">${l}</button>`).join('')}</div>`);
}

function simpleSheet(title, sub, form, fields, extra = '') {
  openSheet(`<h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}<form data-form="${form}" class="stack">${fields}<button class="btn btn-primary btn-block">Guardar</button>${extra}</form>`);
}

/* ================= notificaciones (lechuzas) ================= */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.innerHTML = `${OWL_SMALL}<span>${esc(msg)}</span>`; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
}
function burst(el) {
  if (!el) return;
  const r = el.getBoundingClientRect(), b = document.createElement('div');
  b.className = 'burst'; b.style.left = r.left + r.width / 2 + 'px'; b.style.top = r.top + r.height / 2 + 'px';
  b.innerHTML = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283, d = 28 + Math.random() * 26; return `<i style="--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d).toFixed(0)}px"></i>`; }).join('');
  document.body.appendChild(b); setTimeout(() => b.remove(), 900);
}
function owlPost(title, body, sec) {
  const box = $('#owlpost'), c = sec ? SEC[sec].color : '#7a2430';
  box.innerHTML = `<div class="owl-path">${OWL_FLY}</div><div class="letter" style="--c:${c}"><div class="wax-seal">${sec ? crest(sec, 'xs') : ''}</div>
    <p class="eyebrow">Llegó una lechuza</p><h3>${esc(title)}</h3>${body ? `<p>${esc(body)}</p>` : ''}
    <div class="btn-row">${sec ? `<button class="btn btn-sm btn-primary" data-action="letter-open" data-id="${sec}">Ver</button>` : ''}<button class="btn btn-sm" data-action="letter-close">Gracias</button></div></div>`;
  box.hidden = false; box.classList.remove('go'); void box.offsetWidth; box.classList.add('go');
}
async function notify(title, body, sec, tag) {
  Sound.chime(); owlPost(title, body, sec);
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag, data: { sec }, renotify: true };
      if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
    } catch {}
  }
}
function checkOwls() {
  const t = Date.now(), k = dayKey(); let ch = false;
  for (const x of S.tasks) {
    if (x.done || !x.due || !x.time) continue;
    const at = +taskAt(x), key = `t:${x.id}:${x.due}T${x.time}`;
    if (t >= at && t - at < 12 * 36e5 && !S.fired[key]) { S.fired[key] = t; ch = true; notify(x.title, `${SEC[x.sec].name} · ${x.time}`, x.sec, key); }
  }
  for (const f of FIXED) {
    if (!S.fixed[f.id]) continue;
    const at = +new Date(`${k}T${f.time()}`), key = `f:${f.id}:${k}`;
    if (t >= at && t - at < 36e5 && !S.fired[key]) { S.fired[key] = t; ch = true; notify(f.title, f.body, f.sec, key); }
  }
  for (const [key, v] of Object.entries(S.fired)) if (t - v > 4 * DAY) { delete S.fired[key]; ch = true; }
  if (ch) save();
  renderTop();
}
function icsFor(t) {
  const start = taskAt(t); if (!start) return toast('Ponle día y hora primero.');
  const f = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  const e = (s) => String(s).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const rr = { diario: 'DAILY', semanal: 'WEEKLY', mensual: 'MONTHLY' }[t.repeat];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Owlet//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${t.id}@grimorio`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(new Date(+start + 15 * 60000))}`,
    ...(rr ? [`RRULE:FREQ=${rr}`] : []), `SUMMARY:${e('🦉 ' + t.title)}`, `DESCRIPTION:${e(SEC[t.sec].name + ' · Owlet' + (t.note ? '\n' + t.note : ''))}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(t.title)}`, 'TRIGGER:-PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  download(lines.join('\r\n'), `lechuza-${t.title.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, '-').slice(0, 30)}.ics`, 'text/calendar');
  toast('Ábrelo para añadirlo a tu calendario.');
}

/* ================= temporizadores a pantalla completa ================= */
let T = null, tickH = null;
function startTimer(o) {
  closeSheet();
  T = { ...o, startedAt: Date.now() };
  if (T.kind === 'routine') {
    const r = ROUTINES.find((x) => x.id === T.rid);
    T.phases = [];
    for (let k = 0; k < r.rounds; k++) r.ex.forEach(([n, w, x], j) => {
      T.phases.push({ name: n, secs: w, rest: false, round: k + 1 });
      const last = k === r.rounds - 1 && j === r.ex.length - 1;
      if (x && !last) T.phases.push({ name: 'Descanso', secs: x, rest: true, next: (r.ex[j + 1] || r.ex[0])[0], round: k + 1 });
    });
    T.i = 0; T.title = r.name; T.rounds = r.rounds;
    T.phaseEnds = Date.now() + T.phases[0].secs * 1000;
    Sound.beep(true);
  } else T.endsAt = T.startedAt + T.mins * 60000;
  if (['focus', 'escoba', 'break'].includes(T.kind)) { S.timer = T; save(); }
  keepAwake(true); document.body.classList.add('staged');
  renderStage(); clearInterval(tickH); tickH = setInterval(tick, 250);
}
function renderStage() {
  const el = $('#stage'); el.hidden = false;
  el.className = `stage st-${T.kind}`;
  const x = '<button class="x" data-action="timer-cancel" aria-label="Cancelar">✕</button>';
  let h = '';
  if (T.kind === 'focus' || T.kind === 'break') {
    h = `<div class="st-top"><span class="eyebrow">${T.kind === 'break' ? 'Pausa' : 'Sesión de foco'}</span>${x}</div>
      <div class="st-body"><p class="st-label">${esc(T.kind === 'break' ? 'Agua, estírate, mira lejos' : T.label || 'Foco')}</p>
        <div class="hg-wrap big">${hourglass(1)}</div><div class="timer" id="st-time">${fmtClock(T.endsAt - Date.now())}</div>
        ${T.kind === 'focus' ? `<form data-form="park" class="row-form park"><input name="text" placeholder="¿Una distracción? Estaciónala aquí" autocomplete="off" maxlength="140"><button class="btn btn-sm">Estacionar</button></form>
          <p class="whisper small" id="st-parked">${T.parked ? `${T.parked} distracción${T.parked > 1 ? 'es' : ''} estacionada${T.parked > 1 ? 's' : ''}` : 'Una sola cosa. El resto puede esperar.'}</p>` : ''}</div>
      <div class="st-foot"><button class="btn btn-block" data-action="timer-finish">${T.kind === 'break' ? 'Volver' : 'Terminé'}</button></div>`;
  } else if (T.kind === 'escoba') {
    h = `<div class="st-top"><span class="eyebrow">Modo escoba</span>${x}</div>
      <div class="st-body"><div class="broom-stage">${BROOM}<div class="dust"><i></i><i></i><i></i><i></i><i></i></div></div>
        <div class="timer" id="st-time">${fmtClock(T.endsAt - Date.now())}</div><p class="whisper">Lo que alcances. Siempre alcanza para algo.</p></div>
      <div class="st-foot"><button class="btn btn-block" data-action="timer-finish">Terminé</button></div>`;
  } else if (T.kind === 'routine') {
    const p = T.phases[T.i], nextEx = T.phases.slice(T.i + 1).find((q) => !q.rest);
    h = `<div class="st-top"><span class="eyebrow">${esc(T.title)}${T.rounds > 1 ? ` · ronda ${p.round} de ${T.rounds}` : ''}</span>${x}</div>
      <div class="st-body"><div class="ring-wrap ${p.rest ? 'rest' : 'work'}">${ring(1)}<div class="ring-in"><small>${p.rest ? 'Descansa' : '¡Ahora!'}</small><div class="timer" id="st-time">${Math.ceil(p.secs)}</div></div></div>
        <h2 class="st-ex">${esc(p.rest ? 'Respira' : p.name)}</h2>
        <p class="whisper">${p.rest ? `Sigue: ${esc(p.next)}` : nextEx ? `Después: ${esc(nextEx.name)}` : 'Es el último. ¡Tú puedes!'}</p>
        <div class="dots">${T.phases.map((q, k) => (q.rest ? '' : `<i class="${k < T.i ? 'on' : k === T.i ? 'now' : ''}"></i>`)).join('')}</div></div>
      <div class="st-foot"><button class="btn btn-block" data-action="routine-skip">Saltar</button><button class="link" data-action="timer-finish">Terminar aquí</button></div>`;
  } else if (T.kind === 'sleep') {
    h = `<div class="st-top"><span class="eyebrow">${S.sleep.mix === 'lluvia' ? 'Lluvia' : '432 Hz'}</span>${x}</div>
      <div class="st-body"><div class="sleep-moon"><span class="rings"><i></i><i></i><i></i></span><span class="moon"></span></div>
        <p class="breath"><span>Inhala…</span><span>Exhala…</span></p>
        <p class="whisper small">Se apaga solo en <b id="st-time">${fmtClock(T.endsAt - Date.now())}</b>, bajando lento.</p></div>
      <div class="st-foot"><button class="btn btn-block" data-action="timer-cancel">Apagar</button></div>`;
  } else if (T.kind === 'done') {
    const sparks = Array.from({ length: 18 }, () => `<i style="--dx:${Math.round(Math.random() * 260 - 130)}px;--dy:${Math.round(-Math.random() * 170 - 20)}px;animation-delay:${(Math.random() * 0.4).toFixed(2)}s"></i>`).join('');
    h = `<div class="st-top"><span></span><button class="x" data-action="stage-close" aria-label="Cerrar">✕</button></div>
      <div class="st-body center"><div class="sparks">${sparks}</div>${crest(T.sec, 'lg glow')}<h1>${esc(T.title)}</h1><p class="lead">${esc(T.text)}</p></div>
      <div class="st-foot">${T.buttons.map(([a, l, p]) => `<button class="btn ${p ? 'btn-primary' : ''} btn-block" data-action="${a}">${esc(l)}</button>`).join('')}</div>`;
  }
  el.innerHTML = `<div class="st-inner">${h}</div>`;
}
function tick() {
  if (!T || T.kind === 'done') return;
  const now = Date.now(), el = $('#st-time');
  if (T.kind === 'routine') {
    if (now >= T.phaseEnds) return nextPhase();
    const p = T.phases[T.i], left = T.phaseEnds - now, s = Math.ceil(left / 1000);
    if (el) el.textContent = s;
    const rp = $('#ring-p'); if (rp) rp.setAttribute('stroke-dashoffset', (553 * (1 - left / (p.secs * 1000))).toFixed(1));
    if (s <= 3 && s !== T.lb) { T.lb = s; Sound.beep(false); }
    return;
  }
  const left = T.endsAt - now, frac = clamp01(left / (T.endsAt - T.startedAt));
  if (el) el.textContent = fmtClock(left);
  const top = $('#hg-top'), bot = $('#hg-bot');
  if (top && bot) { top.setAttribute('y', (14 + 61 * (1 - frac)).toFixed(1)); bot.setAttribute('y', (136 - 60 * (1 - frac)).toFixed(1)); }
  if (left <= 0) timerEnd(true);
}
function nextPhase() {
  T.i++;
  if (T.i >= T.phases.length) return timerEnd(true);
  T.phaseEnds = Date.now() + T.phases[T.i].secs * 1000; T.lb = null;
  Sound.beep(!T.phases[T.i].rest); renderStage();
}
function timerEnd(natural) {
  clearInterval(tickH);
  const k = T.kind, mins = Math.max(1, Math.round((Date.now() - T.startedAt) / 60000));
  if (k === 'sleep') { Sound.fadeOut(natural ? 45 : 2); return closeStage(); }
  Sound.stop(1.5); keepAwake(false); if (natural) Sound.chime();
  let done;
  if (k === 'focus') {
    if (T.projId) hobPractice(T.projId, mins);
    else { S.focus.sessions.push({ at: Date.now(), mins, label: T.label, sec: T.sec }); addLog('concentracion', `${mins} min de foco${T.label ? ': ' + T.label : ''}`); }
    const t = T.taskId && task(T.taskId), open = !!(t && !t.done);
    done = { title: natural ? 'El reloj se vació' : 'Sesión guardada', text: `${fmtMin(mins)} de foco. Eso es avanzar.`, sec: T.projId ? 'hobbies' : 'concentracion',
      buttons: [...(open ? [['focus-donetask', `Marcar «${t.title}» como hecha`, 1]] : []), ['break-start', 'Pausa de 5 minutos', !open], ['focus-again', 'Otra sesión'], ['stage-close', 'Volver']], taskId: T.taskId, label: T.label, projId: T.projId };
  } else if (k === 'break') {
    done = { title: 'Pausa terminada', text: '¿Otra vuelta al reloj, o lo dejamos aquí?', sec: 'concentracion', buttons: [['focus-again', 'Otra sesión', 1], ['stage-close', 'Volver']], taskId: T.taskId, label: T.label, projId: T.projId };
  } else if (k === 'routine') {
    S.fit.sessions.push({ at: Date.now(), type: T.title, mins, routine: T.rid });
    addLog('fitness', `${T.title}: ${fmtMin(mins)}`);
    done = { title: natural ? 'Rutina completa' : 'Hasta aquí está bien', text: natural ? 'Lo hiciste. Tu cerebro te lo agradece por horas.' : `${fmtMin(mins)} de movimiento. Cuenta igual.`, sec: 'fitness', buttons: [['stage-close', 'Volver', 1]] };
  } else if (k === 'escoba') {
    addLog('cotidianas', `Modo escoba: ${fmtMin(mins)}`);
    done = { title: 'Escoba guardada', text: 'Mira lo que avanzaste. La casa lo nota.', sec: 'cotidianas', buttons: [['escoba-start', '10 minutos más'], ['stage-close', 'Volver', 1]] };
  }
  S.timer = null; save();
  T = { kind: 'done', ...done }; renderStage();
}
function closeStage() {
  clearInterval(tickH); T = null; S.timer = null; save(); keepAwake(false);
  $('#stage').hidden = true; $('#stage').innerHTML = ''; document.body.classList.remove('staged');
  render();
}
function startFocus(mins, o = UI.focus || {}) {
  S.focus.mins = mins;
  const snd = S.focus.sound;
  if (snd !== 'silencio') Sound.play([snd], 0.6); else Sound.ensure();
  startTimer({ kind: 'focus', mins, label: o.label || '', taskId: o.taskId || '', projId: o.projId || '', sec: o.sec || 'concentracion' });
}
function hobPractice(pid, mins) {
  const p = S.hob.projects.find((x) => x.id === pid); if (!p) return;
  S.hob.practice.push({ id: uid(), proj: pid, mins, at: Date.now() });
  p.minutes = (p.minutes || 0) + mins; p.last = Date.now();
  addLog('hobbies', `${p.name}: ${fmtMin(mins)} de práctica`);
}

/* ================= acciones ================= */
const ACTIONS = {
  go: (v) => { closeSheet(); go(v); },
  'go-sec': (id) => { closeSheet(); goSec(id); },
  'sec-tab': (v) => { const [id, k] = v.split('|'); S.tabs[id] = k; keepScrollRender(); },
  capture: () => captureSheet(),
  varita: () => { UI.sug = 0; varitaSheet(); },
  'sug-next': (where) => { UI.sug++; if (where === 'sheet') varitaSheet(); else keepScrollRender(); },
  'sug-do': (i) => { const s = allSuggestions()[Number(i)]; closeSheet(); if (s) ACTIONS[s.act]?.(s.id || ''); },

  'task-new': (sec) => taskSheet(null, sec),
  'task-edit': (id) => taskSheet(id),
  'task-done': (id, el) => { const t = task(id); if (!t) return; burst(el); const msg = completeTask(t); save(); setTimeout(() => { keepScrollRender(); toast(msg); }, 250); },
  'task-del': async (id) => { const t = task(id); if (!t || !(await ask('¿Eliminar este pendiente?', t.title, 'Eliminar', true))) return; S.tasks = S.tasks.filter((x) => x.id !== id); keepScrollRender(); },
  'task-ics': (id) => { const t = task(id); if (t) icsFor(t); },
  'focus-task': (id) => { const t = task(id); if (!t) return; focusSheet({ taskId: id, label: t.title, sec: t.sec }); },
  'focus-quick': (id) => { const t = id && task(id); focusSheet(t ? { taskId: id, label: t.title, sec: t.sec } : { label: '' }); },
  'focus-go': (m) => startFocus(Number(m)),
  'focus-sound': (k, el) => { S.focus.sound = k; save(); $$('[data-action="focus-sound"]').forEach((b) => b.classList.toggle('on', b === el)); },
  'note-del': (id) => { S.notes = S.notes.filter((n) => n.id !== id); keepScrollRender(); },
  'note-task': (id) => { const n = S.notes.find((x) => x.id === id); if (!n) return; newTask(n.sec, n.text.slice(0, 140)); S.notes = S.notes.filter((x) => x !== n); S.tabs[n.sec] = 'pend'; keepScrollRender(); toast('Ahora es un pendiente.'); },

  /* laboral */
  'quad-filter': (q) => { UI.quad = UI.quad === q ? '' : q; S.tabs.laboral = 'pend'; keepScrollRender(); },
  'top-pick': () => topSheet(),
  'top-toggle': (id) => {
    const t = task(id), k = dayKey(); if (!t) return;
    if (t.top === k) t.top = '';
    else { if (S.tasks.filter((x) => x.sec === 'laboral' && x.top === k).length >= 3) return toast('Ya tienes tres. Quita una para elegir otra.'); t.top = k; }
    save(); topSheet(); render();
  },

  /* hobbies */
  'hob-quick': (name) => { addHobby(name); commit(); },
  'hob-activate': (id) => { S.hob.projects.forEach((p) => { p.active = p.id === id; }); commit(); toast('Al atril. Los demás esperan en el baúl.'); },
  'hob-del': async (id) => { const p = S.hob.projects.find((x) => x.id === id); if (!p || !(await ask(`¿Quitar «${p.name}»?`, 'Su registro de minutos se pierde. Los logros se quedan.', 'Quitar', true))) return; S.hob.projects = S.hob.projects.filter((x) => x !== p); commit(); },
  'hob-next': () => { const p = S.hob.projects.find((x) => x.active); if (p) simpleSheet('Próximo pasito', 'Algo pequeño y concreto, para retomar sin pensar.', 'hob-next', `<input name="next" value="${esc(p.next || '')}" placeholder="Ej: aprender el acorde de Sol" maxlength="100" autofocus>`); },
  'hob-log': (m, el) => { const p = S.hob.projects.find((x) => x.active); if (!p) return; burst(el); hobPractice(p.id, Number(m)); keepScrollRender(); toast(`${m} minutos de ${p.name}. Practicar cuenta.`); },
  'hob-focus': () => { const p = S.hob.projects.find((x) => x.active); if (!p) return goSec('hobbies'); focusSheet({ projId: p.id, label: `${p.name}${p.next ? ': ' + p.next : ''}`, sec: 'hobbies' }); },

  /* finanzas */
  'fin-sobres': () => simpleSheet('Los sobres', 'Cuánto puede salir de cada uno al mes. Deja el nombre vacío para quitarlo.', 'fin-sobres',
    S.fin.sobres.map((s) => `<div class="row-form"><input name="n_${s.id}" value="${esc(s.name)}" maxlength="30"><input name="b_${s.id}" type="number" inputmode="numeric" min="0" value="${s.budget}" style="max-width:120px"></div>`).join('')
    + '<div class="row-form"><input name="n_new" placeholder="Nuevo sobre" maxlength="30"><input name="b_new" type="number" inputmode="numeric" min="0" placeholder="$" style="max-width:120px"></div>'),
  'fin-goal': () => simpleSheet('El frasco', '¿Para qué estás ahorrando?', 'fin-goal', `<input name="name" value="${esc(S.fin.goal.name)}" maxlength="40" required><label class="field"><span>Meta</span><input name="target" type="number" inputmode="numeric" min="1" value="${S.fin.goal.target}" required></label><label class="field"><span>Ya guardado</span><input name="saved" type="number" inputmode="numeric" min="0" value="${S.fin.goal.saved}"></label>`),
  'tx-del': (id) => { S.fin.tx = S.fin.tx.filter((x) => x.id !== id); keepScrollRender(); },
  'wish-buy': (id) => {
    const w = S.fin.wishes.find((x) => x.id === id); if (!w) return;
    w.status = 'comprado';
    if (w.price) S.fin.tx.push({ id: uid(), type: 'gasto', amount: w.price, sobre: S.fin.sobres.find((s) => s.id === 'gustos') ? 'gustos' : S.fin.sobres[0]?.id, note: w.name, date: dayKey(), at: Date.now() });
    addLog('finanzas', `Compraste «${w.name}» después de pensarlo 72 h`); keepScrollRender(); toast('Comprado con calma. Disfrútalo.');
  },
  'wish-skip': (id, el) => {
    const w = S.fin.wishes.find((x) => x.id === id); if (!w) return;
    w.status = 'resistido'; burst(el);
    addLog('finanzas', `Resististe un impulso${w.price ? ': ' + money(w.price) + ' que siguen siendo tuyos' : ''} («${w.name}»)`);
    keepScrollRender(); toast('Impulso resistido. Eso es un trofeo.');
  },

  /* fitness */
  'fit-target': (n) => { S.fit.target = Number(n); keepScrollRender(); },
  'routine-start': (id) => { Sound.ensure(); startTimer({ kind: 'routine', rid: id || 'r5', sec: 'fitness' }); },
  'routine-skip': () => nextPhase(),

  /* concentración */
  'prep-toggle': (id) => { const c = checksFor().prep; c.includes(id) ? c.splice(c.indexOf(id), 1) : c.push(id); keepScrollRender(); },

  /* sueño */
  'sleep-check': (id, el) => {
    const c = checksFor().sleep;
    if (c.includes(id)) c.splice(c.indexOf(id), 1);
    else { c.push(id); burst(el); if (c.length === SLEEP_CHECK.length) { addLog('sueno', 'Preparación para dormir completa'); toast('Preparación completa. Ahora, a descansar.'); } }
    if (id === 'descarga' && c.includes(id)) S.tabs.sueno = 'notes';
    keepScrollRender();
  },
  'sleep-mins': (n) => { S.sleep.mins = Number(n); keepScrollRender(); },
  'sleep-mix': (k) => { S.sleep.mix = k; keepScrollRender(); },
  'sleep-play': () => {
    const mix = S.sleep.mix;
    Sound.play(mix === '432+lluvia' ? ['432', 'lluvia'] : [mix], 0.7);
    startTimer({ kind: 'sleep', mins: S.sleep.mins, sec: 'sueno' });
  },

  /* cotidianas */
  'chore-done': (id, el) => {
    const c = S.casa.chores.find((x) => x.id === id); if (!c) return;
    burst(el); c.last = Date.now(); addLog('cotidianas', c.name); save();
    setTimeout(() => { closeSheet(); if (view === 'sec' && secId === 'cotidianas') keepScrollRender(); else goSec('cotidianas'); toast(`${c.name}: listo. Vuelve en ${c.every === 1 ? 'un día' : c.every + ' días'}.`); }, 250);
  },
  'chore-edit': (id) => {
    const c = S.casa.chores.find((x) => x.id === id); if (!c) return;
    simpleSheet('Tarea de la casa', '', 'chore-edit', `<input type="hidden" name="id" value="${c.id}"><input name="name" value="${esc(c.name)}" maxlength="50" required>
      <label class="field"><span>Cada cuántos días</span><input name="every" type="number" min="1" max="90" value="${c.every}" required></label>`,
      `<button type="button" class="btn btn-block" data-action="chore-done" data-id="${c.id}">La hice hoy</button><button type="button" class="btn btn-danger btn-block" data-action="chore-del" data-id="${c.id}">Quitar</button>`);
  },
  'chore-del': (id) => { S.casa.chores = S.casa.chores.filter((x) => x.id !== id); closeSheet(); keepScrollRender(); },
  'escoba-start': () => { Sound.ensure(); startTimer({ kind: 'escoba', mins: 10, sec: 'cotidianas' }); },

  /* temporizadores */
  'timer-cancel': () => {
    if (!T) return;
    if (T.kind === 'sleep') { Sound.fadeOut(2); return closeStage(); }
    if (['focus', 'routine', 'escoba'].includes(T.kind) && Date.now() - T.startedAt >= 120000) return timerEnd(false);
    Sound.stop(1); closeStage();
  },
  'timer-finish': () => { if (!T) return; if (T.kind === 'break') { Sound.stop(1); return closeStage(); } timerEnd(false); },
  'stage-close': () => closeStage(),
  'break-start': () => { const o = T; startTimer({ kind: 'break', mins: 5, taskId: o.taskId, label: o.label, projId: o.projId, sec: 'concentracion' }); },
  'focus-again': () => { const o = T || {}; UI.focus = { taskId: o.taskId, label: o.label, projId: o.projId, sec: o.projId ? 'hobbies' : 'concentracion' }; startFocus(S.focus.mins); },
  'focus-donetask': (id, el) => {
    const t = T && task(T.taskId);
    if (t) { burst(el); toast(completeTask(t)); save(); }
    T.buttons = T.buttons.filter(([a]) => a !== 'focus-donetask'); T.buttons[0][2] = 1; renderStage();
  },

  /* lechuzas */
  'notif-ask': async () => { try { await Notification.requestPermission(); } catch {} render(); },
  'owl-test': () => notify('Una lechuza de prueba', 'Así llegarán tus recordatorios.', null, 'test'),
  'fixed-toggle': (id) => { S.fixed[id] = !S.fixed[id]; keepScrollRender(); },
  'letter-open': (sec) => { $('#owlpost').hidden = true; goSec(sec); },
  'letter-close': () => { $('#owlpost').hidden = true; },
  'trofeo-filter': (id) => { UI.trofeo = UI.trofeo === id ? '' : id; keepScrollRender(); },
  install: async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); },
  'ask-yes': () => { const r = askResolve; askResolve = null; closeSheet(); r?.(true); },
  'sheet-close': () => closeSheet(),
};

function addHobby(name) {
  const p = { id: uid(), name: name.trim(), active: !S.hob.projects.some((x) => x.active), minutes: 0, last: null, next: '' };
  S.hob.projects.push(p); return p;
}

/* ================= formularios ================= */
const num = (v) => Math.max(0, Math.round(Number(v) || 0));
const FORMS = {
  name: (f, d) => { S.name = d.get('name').trim(); commit(); toast(`Bienvenido, ${S.name}.`); },
  capture: (f, d) => {
    const text = d.get('text').trim(), sec = d.get('sec') || 'laboral', kind = d.get('kind');
    if (!text) return;
    if (kind === 'nota') { addNote(sec, text); toast(`Nota guardada en ${SEC[sec].name}.`); }
    else if (kind === 'logro') { addLog(sec, text); toast('Logro registrado. Bien hecho.'); }
    else {
      const due = d.get('due') || (d.get('time') ? dayKey() : '');
      newTask(sec, text.slice(0, 140), { due, time: d.get('time') || '', ...(sec === 'laboral' ? { imp: true } : {}) });
      toast(d.get('time') ? `Pendiente guardado. La lechuza llegará a las ${d.get('time')}.` : `Pendiente guardado en ${SEC[sec].name}.`);
    }
    closeSheet(); keepScrollRender();
  },
  'task-quick': (f, d) => {
    const title = d.get('title').trim(); if (!title) return;
    newTask(f.dataset.sec, title, f.dataset.sec === 'laboral' ? { imp: true } : {});
    keepScrollRender(); $('form[data-form="task-quick"] input')?.focus();
  },
  'task-save': (f, d) => {
    const id = f.dataset.id, t = id ? task(id) : newTask(f.dataset.sec, '');
    t.title = d.get('title').trim() || t.title || 'Sin título';
    t.due = d.get('due') || ''; t.time = d.get('time') || ''; t.repeat = d.get('repeat') || ''; t.note = d.get('note').trim();
    if ((t.time || t.repeat) && !t.due) t.due = dayKey();
    SEC[t.sec].readFields?.(t, d);
    closeSheet(); keepScrollRender();
    toast(t.time ? `Guardado. La lechuza llegará ${relDay(t.due)} a las ${t.time}.` : 'Guardado.');
  },
  'note-add': (f, d) => {
    const sec = f.dataset.sec, text = d.get('text').trim(); if (!text) return;
    if (sec === 'sueno') text.split('\n').map((s) => s.trim()).filter(Boolean).forEach((s) => addNote(sec, s)); else addNote(sec, text);
    keepScrollRender(); toast(sec === 'sueno' ? 'Fuera de la cabeza. Ya está guardado.' : 'Nota guardada.');
  },
  'log-add': (f, d) => { const text = d.get('text').trim(); if (!text) return; addLog(f.dataset.sec, text); keepScrollRender(); toast('Logro registrado.'); },
  'top-new': (f, d) => {
    const title = d.get('title').trim(); if (!title) return;
    const k = dayKey(), full = S.tasks.filter((x) => x.sec === 'laboral' && x.top === k).length >= 3;
    newTask('laboral', title, { imp: true, top: full ? '' : k });
    save(); topSheet(); render(); if (full) toast('Guardada, pero ya tienes tres para hoy.');
  },
  'hob-add': (f, d) => { const p = addHobby(d.get('name')); commit(); toast(p.active ? `${p.name} está en el atril.` : `${p.name} guardado en el baúl.`); },
  'hob-next': (f, d) => { const p = S.hob.projects.find((x) => x.active); if (p) p.next = d.get('next').trim(); closeSheet(); keepScrollRender(); },
  'fin-tx': (f, d) => {
    const amount = num(d.get('amount')); if (!amount) return;
    const type = d.get('type');
    S.fin.tx.push({ id: uid(), type, amount, sobre: type === 'gasto' ? d.get('sobre') : '', note: d.get('note').trim(), date: dayKey(), at: Date.now() });
    if (S.fin.tx.length > 3000) S.fin.tx.shift();
    if (!S.logs.some((l) => l.sec === 'finanzas' && l.kind === 'anoto' && isToday(l.at))) addLog('finanzas', 'Anotaste tus movimientos del día', { kind: 'anoto' });
    keepScrollRender(); toast(type === 'gasto' ? `Anotado: ${money(amount)}.` : `Ingreso de ${money(amount)} anotado.`);
  },
  'wish-add': (f, d) => { S.fin.wishes.push({ id: uid(), name: d.get('name').trim(), price: num(d.get('price')), at: Date.now() }); keepScrollRender(); toast('A esperar 72 horas. Si aún lo quieres después, es tuyo.'); },
  'fin-save': (f, d) => { const a = num(d.get('amount')); if (!a) return; S.fin.goal.saved += a; addLog('finanzas', `Guardaste ${money(a)} en «${S.fin.goal.name}»`); keepScrollRender(); toast('Al frasco. Cada moneda cuenta.'); },
  'fin-goal': (f, d) => { Object.assign(S.fin.goal, { name: d.get('name').trim(), target: num(d.get('target')) || 1, saved: num(d.get('saved')) }); closeSheet(); keepScrollRender(); },
  'fin-sobres': (f, d) => {
    const next = [];
    for (const s of S.fin.sobres) { const n = (d.get('n_' + s.id) || '').trim(); if (n) next.push({ id: s.id, name: n, budget: num(d.get('b_' + s.id)) }); }
    const nn = (d.get('n_new') || '').trim(); if (nn) next.push({ id: uid(), name: nn, budget: num(d.get('b_new')) });
    S.fin.sobres = next; closeSheet(); keepScrollRender();
  },
  'fit-log': (f, d) => {
    const mins = num(d.get('mins')), type = d.get('type'); if (!mins) return;
    S.fit.sessions.push({ at: Date.now(), type, mins }); addLog('fitness', `${type}: ${fmtMin(mins)}`);
    keepScrollRender(); toast('Movimiento anotado. Cuenta para tu semana.');
  },
  'focus-start': (f, d) => {
    const t = d.get('task') && task(d.get('task'));
    S.focus.sound = d.get('sound') || 'silencio';
    UI.focus = t ? { taskId: t.id, label: t.title, sec: t.sec } : { label: d.get('label').trim() };
    startFocus(Number(d.get('mins')) || 25);
  },
  park: (f, d) => {
    const text = d.get('text').trim(); if (!text || !T) return;
    addNote('concentracion', text); T.parked = (T.parked || 0) + 1; save();
    f.reset(); const p = $('#st-parked'); if (p) p.textContent = `${T.parked} distracción${T.parked > 1 ? 'es' : ''} estacionada${T.parked > 1 ? 's' : ''}. Sigue.`;
    f.querySelector('input').blur();
  },
  'sleep-times': (f, d) => { S.sleep.bed = d.get('bed') || S.sleep.bed; S.sleep.wake = d.get('wake') || S.sleep.wake; keepScrollRender(); },
  'sleep-diary': (f, d) => {
    const bed = d.get('bed'), wake = d.get('wake'), q = Number(d.get('q')) || 3;
    const hrs = ((toMin(wake) - toMin(bed) + 1440) % 1440) / 60;
    S.sleep.diary = S.sleep.diary.filter((x) => x.date !== dayKey());
    S.sleep.diary.push({ date: dayKey(), bed, wake, q, hrs });
    if (S.sleep.diary.length > 120) S.sleep.diary.shift();
    addLog('sueno', `Dormiste ${hrs.toFixed(1)} h`); keepScrollRender(); toast('Anotado. Con los días verás tu patrón.');
  },
  'chore-add': (f, d) => { S.casa.chores.push({ id: uid(), name: d.get('name').trim(), every: Math.max(1, num(d.get('every'))), last: null }); keepScrollRender(); },
  'chore-edit': (f, d) => { const c = S.casa.chores.find((x) => x.id === d.get('id')); if (c) { c.name = d.get('name').trim(); c.every = Math.max(1, num(d.get('every'))); } closeSheet(); keepScrollRender(); },
};

/* ================= eventos ================= */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) { e.preventDefault(); fn(el.dataset.id, el, e); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  FORMS[f.dataset.form]?.(f, new FormData(f), e.submitter);
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'restore-file') { const file = e.target.files[0]; e.target.value = ''; if (file) restoreBackup(file); return; }
  const f = e.target.closest('form[data-auto]'); if (f) f.requestSubmit();
});

/* ---------- respaldo: un archivo con todo, para guardarlo fuera del teléfono ---------- */
ACTIONS.backup = () => {
  const now = Date.now(), name = `owlet-respaldo-${dayKey()}.json`;
  const body = JSON.stringify({ app: 'owlet', version: 1, at: now, state: { ...S, timer: null } }, null, 1);
  const done = () => { S.lastBackup = now; keepScrollRender(); toast('Respaldo listo. Guárdalo en un lugar seguro.'); };
  const file = new File([body], name, { type: 'application/json' });
  /* en el celular, la hoja de compartir deja guardarlo en Archivos, iCloud o Drive */
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    navigator.share({ files: [file], title: 'Respaldo de Owlet' }).then(done).catch((err) => { if (err.name !== 'AbortError') download(); });
  } else download();
  function download() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); done();
  }
};
async function restoreBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return toast('Ese archivo no es un respaldo de Owlet.'); }
  const state = data && data.app === 'owlet' ? data.state : data;
  if (!state || !Array.isArray(state.tasks)) return toast('Ese archivo no es un respaldo de Owlet.');
  const when = data.at ? new Date(data.at).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }) : 'sin fecha';
  const ok = await ask(`¿Restaurar el respaldo del ${when}?`, `Trae ${state.tasks.length} tareas y todo lo demás del archivo. Lo que hay ahora en este dispositivo se reemplaza.`, 'Restaurar', true);
  if (!ok) return;
  S = normalize(state); S.timer = null; S.lastBackup = data.at || S.lastBackup;
  save(); render(); window.scrollTo(0, 0); toast('Respaldo restaurado. Todo volvió a su lugar.');
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (sheetOpen()) return closeSheet();
  if (!$('#owlpost').hidden) $('#owlpost').hidden = true;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkOwls(); if (T) tick(); } });

/* ================= polvo de luz flotando ================= */
(function motes() {
  const c = $('#motes');
  if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = c.getContext('2d');
  let w = 0, h = 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const resize = () => { w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  resize(); addEventListener('resize', resize);
  const spawn = (any) => ({ x: Math.random() * w, y: any ? Math.random() * h : h + 10, r: Math.random() * 1.5 + 0.4, vy: -(Math.random() * 0.22 + 0.04), vx: (Math.random() - 0.5) * 0.12, a: Math.random() * 0.45 + 0.12, ph: Math.random() * 6.28 });
  const ps = Array.from({ length: Math.round(Math.min(44, (w * h) / 15000)) }, () => spawn(true));
  const frame = (t) => {
    if (!document.hidden && !document.body.classList.contains('staged')) {
      ctx.clearRect(0, 0, w, h);
      ctx.shadowColor = 'rgba(255,170,90,.8)'; ctx.shadowBlur = 6;
      for (const p of ps) {
        p.y += p.vy; p.x += p.vx + Math.sin(t / 2200 + p.ph) * 0.1;
        if (p.y < -10) Object.assign(p, spawn(false));
        ctx.fillStyle = `rgba(255,210,150,${(p.a * (0.6 + 0.4 * Math.sin(t / 900 + p.ph))).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();

/* ================= bienvenida: la lechuza y el vals ================= */
const CASTLE = `<svg class="intro-castle" viewBox="0 0 400 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#07050a" d="M0 130V104q40-14 80-6t60-8V70h8V52l-4-2 10-30 10 30-4 2v18h8v14h10V60h6V40l-3-2 8-24 8 24-3 2v20h6v24h12V48h10V30l-4-2 11-28 11 28-4 2v18h10v40h12V70h6V56l-3-2 8-20 8 20-3 2v14h6v22q30 6 60 2t72 8v38z"/>
  <g fill="#ffcf80"><rect x="196" y="56" width="3" height="5" class="lit"/><rect x="206" y="70" width="3" height="5" class="lit" style="animation-delay:1s"/><rect x="157" y="62" width="3" height="4" class="lit" style="animation-delay:2s"/><rect x="246" y="76" width="3" height="4" class="lit" style="animation-delay:.5s"/><rect x="186" y="84" width="3" height="4" class="lit" style="animation-delay:1.6s"/></g></svg>`;
function showIntro() {
  if (S.intro === false) return;
  const stars = Array.from({ length: 46 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 53) % 62}%;animation-delay:${((i * 0.29) % 4).toFixed(2)}s;--s:${1 + (i % 3)}px"></i>`).join('');
  const el = $('#intro');
  el.innerHTML = `<div class="intro-stars">${stars}</div><div class="intro-moon"></div>${CASTLE}
    <div class="intro-owl">${OWL_FLY}</div>
    <div class="intro-title"><p class="eyebrow">${S.name ? 'Bienvenido, ' + esc(S.name) + ', a' : 'Bienvenido a'}</p><h1>Owlet</h1><p class="fell">Una lechuza trae tu día</p></div>
    <button class="btn btn-primary btn-big intro-go">${ICON.star} Entrar</button><div class="intro-sparks"></div>`;
  el.dataset.action = 'intro-enter';
  el.hidden = false; document.body.classList.add('staged');
}
ACTIONS['intro-enter'] = () => {
  const el = $('#intro'); if (el.classList.contains('open')) return;
  if (S.introMusic !== false) Sound.theme();
  el.querySelector('.intro-sparks').innerHTML = Array.from({ length: 28 }, (_, i) => `<i style="--a:${(i / 28) * 360}deg;--r:${90 + (i % 4) * 40}px;animation-delay:${(i % 6) * 0.04}s"></i>`).join('');
  el.classList.add('open');
  setTimeout(() => el.classList.add('fade'), 1500);
  setTimeout(() => { el.hidden = true; el.className = 'intro'; el.innerHTML = ''; if (!T) document.body.classList.remove('staged'); }, 2400);
};
ACTIONS['intro-toggle'] = (k) => { S[k] = S[k] === false; keepScrollRender(); };

/* ================= arranque ================= */
let deferredInstall = null;
/* pedimos al navegador que no borre los datos aunque falte espacio */
let persisted = false;
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted().then((p) => p || navigator.storage.persist()).then((p) => {
    persisted = !!p; if (view === 'lechuceria') keepScrollRender();
  }).catch(() => {});
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (view === 'lechuceria') render(); });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.go) goSec(e.data.go); });
}

const startSec = new URLSearchParams(location.search).get('sec');
if (startSec && SEC[startSec]) { view = 'sec'; secId = startSec; }
render();
/* si un temporizador quedó corriendo (por ejemplo, al recargar), lo retomamos */
if (S.timer && S.timer.endsAt > Date.now()) {
  T = S.timer; keepAwake(true); document.body.classList.add('staged'); renderStage(); tickH = setInterval(tick, 250);
} else if (S.timer) { S.timer = null; save(); }
checkOwls();
setInterval(checkOwls, 20000);
showIntro();
