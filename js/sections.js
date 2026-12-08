/* Los siete apartados de Owlet. Cada uno tiene su propio método, su herramienta y sus sugerencias.
   suggest() devuelve ideas { text, sub, act, id, w }: act es una acción de app.js y w su peso. */
'use strict';

const ORDER = ['laboral', 'hobbies', 'finanzas', 'fitness', 'concentracion', 'sueno', 'cotidianas'];
const QUADS = [['hacer', 'Hacer ya', 'Importante y urgente'], ['agendar', 'Agendar', 'Importante, sin apuro'], ['delegar', 'Acortar', 'Urgente, poco importante'], ['soltar', 'Soltar', 'Ni lo uno ni lo otro']];
const quadOf = (t) => (t.imp && t.urg ? 'hacer' : t.imp ? 'agendar' : t.urg ? 'delegar' : 'soltar');
const HOBBY_CHIPS = ['Guitarra', 'Dibujo', 'Escritura', 'Fotografía', 'Cocina', 'Lectura', 'Idiomas', 'Videojuegos con calma'];
const FIT_TYPES = ['Caminar', 'Gimnasio', 'Deporte', 'Bicicleta', 'Yoga', 'Baile'];

const SEC = {
  /* ---------------------------------------------------------------- LABORAL */
  laboral: {
    name: 'Laboral', short: 'Prioridades y las 3 de hoy', color: '#34467a', dark: '#121830',
    glyph: '<path d="M21 2C14 3 9 8 7.5 15l1.5 1.5C16 15 21 10 22 3z"/><path d="M3 22l7-7M12 9l4 4"/>',
    labels: ['Pendientes', 'Notas', 'Logros'],
    method: {
      name: 'La Matriz y las 3 de hoy',
      why: 'Con TDAH todo parece urgente a la vez. Separar lo importante de lo urgente, y elegir solo tres cosas por día, baja el ruido y hace posible empezar.',
      steps: ['Cada pendiente se clasifica: ¿es importante? ¿es urgente?', 'Cada mañana eliges solo tres «de hoy», empezando por lo importante.', 'La primera se empieza con una sesión de foco corta: 10 minutos bastan para romper la inercia.', 'Lo que no es importante ni urgente se suelta, sin culpa.'],
    },
    taskFields: (t) => `<div class="chips">
      <label class="chip radio"><input type="checkbox" name="imp" ${t.imp ? 'checked' : ''}><span>Importante</span></label>
      <label class="chip radio"><input type="checkbox" name="urg" ${t.urg ? 'checked' : ''}><span>Urgente</span></label></div>`,
    readFields: (t, d) => { t.imp = !!d.get('imp'); t.urg = !!d.get('urg'); },
    taskSub: (t) => QUADS.find(([q]) => q === quadOf(t))[1],
    tool() {
      const k = dayKey();
      const top = S.tasks.filter((t) => t.sec === 'laboral' && t.top === k);
      const slots = [0, 1, 2].map((i) => {
        const t = top[i];
        if (!t) return `<li><button class="slot3" data-action="top-pick"><span class="num">${roman(i + 1)}</span><em>Elegir una</em></button></li>`;
        return `<li class="top3 ${t.done ? 'done' : ''}"><span class="num">${roman(i + 1)}</span>
          <button class="check ${t.done ? 'on' : ''}" data-action="task-done" data-id="${t.id}" ${t.done ? 'disabled' : ''} aria-label="Hecha">${ICON.check}</button>
          <span class="t" data-action="task-edit" data-id="${t.id}">${esc(t.title)}</span>
          ${t.done ? '' : `<button class="ib fire" data-action="focus-task" data-id="${t.id}" aria-label="Empezar con foco">${ICON.hourglass}</button>`}</li>`;
      }).join('');
      const open = openTasks('laboral');
      const counts = Object.fromEntries(QUADS.map(([q]) => [q, open.filter((t) => quadOf(t) === q).length]));
      return `<section class="card">
        <div class="card-head"><p class="eyebrow">Las 3 de hoy</p><button class="link small" data-action="top-pick">Cambiar</button></div>
        <ul class="top-list">${slots}</ul>
        <p class="whisper small">Si haces más, es un regalo. Con estas tres, el día ya vale.</p>
      </section>
      <section class="card plain">
        <p class="eyebrow center">La matriz</p>
        <div class="matrix">${QUADS.map(([q, n, d]) => `<button class="quad q-${q} ${UI.quad === q ? 'on' : ''}" data-action="quad-filter" data-id="${q}"><b>${counts[q]}</b><strong>${n}</strong><small>${d}</small></button>`).join('')}</div>
        <div class="matrix-axis"><span>← importante</span><span>urgente ↑</span></div>
      </section>`;
    },
    pendList(list) {
      const groups = QUADS.filter(([q]) => !UI.quad || UI.quad === q)
        .map(([q, n]) => [n, list.filter((t) => quadOf(t) === q)]).filter(([, l]) => l.length);
      if (!groups.length) return '';
      return groups.map(([n, l]) => `<p class="group-t">${n}</p><ul class="tasks">${l.map(taskItem).join('')}</ul>`).join('')
        + (UI.quad ? '<p class="center"><button class="link" data-action="quad-filter" data-id="">Ver todas</button></p>' : '');
    },
    suggest() {
      const k = dayKey(), open = openTasks('laboral'), out = [];
      const top = open.filter((t) => t.top === k);
      if (top[0]) out.push({ text: `Empieza «${top[0].title}»`, sub: 'La primera de tus 3 de hoy · 10 minutos de foco bastan', act: 'focus-task', id: top[0].id, w: 9 });
      else if (open.length) out.push({ text: 'Elige tus 3 de hoy', sub: 'Solo tres. Lo importante primero.', act: 'top-pick', w: 8 });
      const hacer = open.filter((t) => quadOf(t) === 'hacer' && t.top !== k).sort(sortByDue)[0];
      if (hacer) out.push({ text: `«${hacer.title}»`, sub: 'Importante y urgente', act: 'focus-task', id: hacer.id, w: 7 });
      const late = open.filter((t) => isLate(t) && t !== hacer && t.top !== k)[0];
      if (late) out.push({ text: `Retomar «${late.title}»`, sub: 'Se pasó la fecha. Un paso pequeño basta.', act: 'focus-task', id: late.id, w: 6 });
      return out;
    },
  },

  /* ---------------------------------------------------------------- HOBBIES */
  hobbies: {
    name: 'Hobbies', short: 'Un proyecto en el atril', color: '#5e3b78', dark: '#24132f',
    glyph: '<path d="M12 2a10 10 0 1 0 0 20c1.6 0 2.2-1 2.2-2.1 0-1.4-1.1-1.7-1.1-2.8s1-1.6 2.2-1.6H17a5 5 0 0 0 5-5C22 6 17.5 2 12 2z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="6.8" r="1.2"/><circle cx="15" cy="6.8" r="1.2"/>',
    labels: ['Pendientes', 'Chispas', 'Logros'],
    method: {
      name: 'Un proyecto en el atril',
      why: 'El cerebro con TDAH salta de hobby en hobby: empieza diez y no disfruta ninguno. Aquí hay uno solo activo; los demás esperan en el baúl, sin culpa.',
      steps: ['Un solo proyecto en el atril. Los demás duermen en el baúl, listos para cuando quieras cambiar.', 'Se miden minutos, no resultados: practicar cuenta, aunque salga feo.', 'Siempre queda escrito el próximo pasito, para que retomar sea fácil.', 'Las ideas nuevas van al frasco de chispas, no a la acción inmediata.'],
    },
    tool() {
      const ps = S.hob.projects, act = ps.find((p) => p.active), rest = ps.filter((p) => !p.active);
      const weekMins = S.hob.practice.filter((x) => inThisWeek(x.at)).reduce((a, x) => a + x.mins, 0);
      if (!ps.length) {
        return `<section class="card center"><p class="eyebrow">El atril está vacío</p><h2>¿Qué te gustaría cultivar?</h2>
          <p class="muted fell">Elige uno. Solo uno, por ahora.</p>
          <div class="chips center">${HOBBY_CHIPS.map((c) => `<button class="chip" data-action="hob-quick" data-id="${esc(c)}">${esc(c)}</button>`).join('')}</div>
          <form data-form="hob-add" class="row-form" style="margin-top:12px"><input name="name" placeholder="Otro: ej. tocar piano" maxlength="60" required autocomplete="off"><button class="btn">Añadir</button></form></section>`;
      }
      let h = '';
      if (act) {
        const n = S.hob.practice.filter((x) => x.proj === act.id).length;
        h += `<section class="card easel">
          <p class="eyebrow center">En el atril</p>
          <h2 class="center easel-name">${esc(act.name)}</h2>
          <div class="stats3"><div><b>${fmtMin(act.minutes || 0)}</b><span>en total</span></div><div><b>${n}</b><span>sesiones</span></div><div><b>${act.last ? ago(act.last) : '—'}</b><span>última vez</span></div></div>
          <button class="scroll-btn" data-action="hob-next"><span class="label">Próximo pasito</span><p>${act.next ? esc(act.next) : '<em>Toca para escribirlo</em>'}</p></button>
          <button class="btn btn-primary btn-block" data-action="hob-focus">${ICON.hourglass} Practicar ahora</button>
          <p class="eyebrow center" style="margin-top:14px">o anota lo que ya practicaste</p>
          <div class="chips center">${[15, 30, 60].map((m) => `<button class="chip" data-action="hob-log" data-id="${m}">${m} min</button>`).join('')}</div>
        </section>`;
      } else {
        h += `<section class="card center"><p class="muted fell">El atril está libre. Saca un proyecto del baúl.</p></section>`;
      }
      h += `<section class="card plain"><div class="card-head"><p class="eyebrow">El baúl</p><span class="muted small">${fmtMin(weekMins)} esta semana</span></div>
        ${rest.length ? `<ul class="shelf">${rest.map((p) => `<li><span class="spine"></span><div class="txt">${esc(p.name)}<small>${fmtMin(p.minutes || 0)} · ${p.last ? ago(p.last) : 'sin empezar'}</small></div>
          <button class="btn btn-sm" data-action="hob-activate" data-id="${p.id}">Al atril</button><button class="ib" data-action="hob-del" data-id="${p.id}" aria-label="Quitar">${ICON.trash}</button></li>`).join('')}</ul>`
          : '<p class="empty small">Nada en el baúl. Los proyectos que pauses esperarán aquí.</p>'}
        <form data-form="hob-add" class="row-form" style="margin-top:10px"><input name="name" placeholder="Guardar otro proyecto…" maxlength="60" required autocomplete="off"><button class="btn btn-sm">Guardar</button></form></section>`;
      return h;
    },
    suggest() {
      const act = S.hob.projects.find((p) => p.active);
      if (act) {
        const d = daysSince(act.last);
        return [{ text: `${act.name}: ${act.next || '15 minutos de práctica'}`, sub: act.last ? `Última vez ${ago(act.last)}` : 'Aún no empiezas. Hoy puede ser.', act: 'hob-focus', w: 3 + Math.min(d === Infinity ? 3 : d, 4) }];
      }
      return [{ text: S.hob.projects.length ? 'Pon un proyecto en el atril' : 'Elige un hobby para cultivar', sub: 'Uno solo. Lo demás espera.', act: 'go-sec', id: 'hobbies', w: 2 }];
    },
  },

  /* ---------------------------------------------------------------- FINANZAS */
  finanzas: {
    name: 'Finanzas', short: 'Sobres y la regla de 72 h', color: '#1f5a44', dark: '#0b2219',
    glyph: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v4c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 10v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4M5 14v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/>',
    labels: ['Cuentas', 'Notas', 'Logros'],
    method: {
      name: 'Sobres y la regla de las 72 horas',
      why: 'El TDAH empuja a comprar por impulso y a olvidar cuentas. Ver cuánto queda en cada sobre, esperar antes de comprar y que la lechuza avise de los pagos lo cambia todo.',
      steps: ['Anota cada gasto en 10 segundos, en su sobre. Sin juicio: anotar ya es ganar.', 'Cada sobre tiene un tope mensual. Cuando se vacía, se vacía.', 'Lo que quieras comprar y no necesites va a la lista de espera: 72 horas. Si aún lo quieres, adelante.', 'Las cuentas fijas se anotan una vez, con su lechuza, y se repiten solas cada mes.'],
    },
    taskFields: (t) => `<label class="field"><span>Monto (opcional)</span><input name="amount" type="number" inputmode="numeric" min="0" value="${t.amount || ''}" placeholder="Ej: 25000"></label>`,
    readFields: (t, d) => { t.amount = Number(d.get('amount')) || 0; },
    taskSub: (t) => (t.amount ? money(t.amount) : ''),
    defaults: { repeat: 'mensual' },
    tool() {
      const m = monthKey(), tx = S.fin.tx.filter((x) => x.date.slice(0, 7) === m);
      const out = tx.filter((x) => x.type === 'gasto').reduce((a, x) => a + x.amount, 0);
      const inc = tx.filter((x) => x.type === 'ingreso').reduce((a, x) => a + x.amount, 0);
      const spent = (id) => tx.filter((x) => x.type === 'gasto' && x.sobre === id).reduce((a, x) => a + x.amount, 0);
      const g = S.fin.goal, gf = g.target ? clamp01(g.saved / g.target) : 0;
      const wishes = S.fin.wishes.filter((w) => !w.status);
      const recent = S.fin.tx.slice(-6).reverse();
      const mname = new Date().toLocaleDateString('es', { month: 'long' });
      return `<section class="card">
        <p class="eyebrow center">Anotar en 10 segundos</p>
        <form data-form="fin-tx" class="stack">
          <div class="seg2"><label><input type="radio" name="type" value="gasto" checked><span>Gasto</span></label><label><input type="radio" name="type" value="ingreso"><span>Ingreso</span></label></div>
          <input name="amount" type="number" inputmode="numeric" min="1" placeholder="Monto" required>
          ${chipRadio('sobre', S.fin.sobres.map((s) => [s.id, s.name]), S.fin.sobres[0]?.id)}
          <div class="row-form"><input name="note" placeholder="¿En qué? (opcional)" maxlength="60" autocomplete="off"><button class="btn btn-primary">Anotar</button></div>
        </form>
      </section>
      <section class="card plain">
        <div class="stats3"><div><b>${money(inc)}</b><span>ingresos</span></div><div><b>${money(out)}</b><span>gastos</span></div><div><b class="${inc - out < 0 ? 'neg' : ''}">${money(inc - out)}</b><span>balance de ${mname}</span></div></div>
      </section>
      <section class="card plain">
        <div class="card-head"><p class="eyebrow">Los sobres de ${mname}</p><button class="link small" data-action="fin-sobres">Ajustar</button></div>
        <ul class="sobres">${S.fin.sobres.map((s) => {
          const sp = spent(s.id), f = s.budget ? sp / s.budget : 0;
          return `<li><div class="sobre-h"><span>${esc(s.name)}</span><small>${money(sp)} de ${money(s.budget)}</small></div>
            <div class="bar ${f >= 1 ? 'over' : f >= 0.8 ? 'warn' : ''}"><i style="width:${Math.round(clamp01(f) * 100)}%"></i></div></li>`;
        }).join('')}</ul>
      </section>
      <section class="card plain">
        <p class="eyebrow">Lista de espera · 72 horas</p>
        <p class="muted fell small" style="margin:0 0 8px">¿Te dieron ganas de comprar algo? Anótalo aquí y espera. Si en 72 horas aún lo quieres, es tuyo.</p>
        ${wishes.length ? `<ul class="wishes">${wishes.map((w) => {
          const left = w.at + 72 * 36e5 - Date.now();
          return `<li><div class="txt">${esc(w.name)}<small>${money(w.price)}</small></div>${left > 0
            ? `<span class="wait">${ICON.hourglass} faltan ${Math.ceil(left / 36e5)} h</span><button class="ib" data-action="wish-skip" data-id="${w.id}" aria-label="Ya no lo quiero">${ICON.x}</button>`
            : `<button class="btn btn-sm" data-action="wish-buy" data-id="${w.id}">Lo compro</button><button class="btn btn-sm" data-action="wish-skip" data-id="${w.id}">Ya no</button>`}</li>`;
        }).join('')}</ul>` : ''}
        <form data-form="wish-add" class="row-form"><input name="name" placeholder="¿Qué quieres comprar?" maxlength="60" required autocomplete="off"><input name="price" type="number" inputmode="numeric" min="0" placeholder="$" style="max-width:96px"><button class="btn btn-sm">Esperar</button></form>
      </section>
      <section class="card plain jar-card">
        ${jarSVG(gf)}
        <div class="jar-txt"><p class="eyebrow">El frasco</p><h3>${esc(g.name)}</h3><p class="muted small">${money(g.saved)} de ${money(g.target)} · ${Math.round(gf * 100)}%</p>
          <form data-form="fin-save" class="row-form"><input name="amount" type="number" inputmode="numeric" min="1" placeholder="Guardar $" required><button class="btn btn-sm btn-gold">+</button></form>
          <button class="link small" data-action="fin-goal">Cambiar meta</button></div>
      </section>
      ${recent.length ? `<section class="card plain"><p class="eyebrow">Últimos movimientos</p><ul class="txs">${recent.map((x) => `<li><span class="${x.type}">${x.type === 'gasto' ? '−' : '+'}${money(x.amount)}</span><div class="txt">${esc(x.note || S.fin.sobres.find((s) => s.id === x.sobre)?.name || 'Ingreso')}<small>${relDay(x.date)}</small></div><button class="ib" data-action="tx-del" data-id="${x.id}" aria-label="Borrar">${ICON.x}</button></li>`).join('')}</ul></section>` : ''}`;
    },
    suggest() {
      const out = [], soon = addDays(dayKey(), 3);
      openTasks('finanzas').filter((t) => t.due && t.due <= soon).sort(sortByDue).slice(0, 2)
        .forEach((t) => out.push({ text: `Pagar «${t.title}»`, sub: `Vence ${relDay(t.due)}${t.amount ? ' · ' + money(t.amount) : ''}`, act: 'go-sec', id: 'finanzas', w: t.due <= dayKey() ? 10 : 7 }));
      const ready = S.fin.wishes.find((w) => !w.status && Date.now() - w.at >= 72 * 36e5);
      if (ready) out.push({ text: `¿Aún quieres «${ready.name}»?`, sub: 'Pasaron las 72 horas. Decide con calma.', act: 'go-sec', id: 'finanzas', w: 5 });
      if (hour() >= 18 && !S.fin.tx.some((x) => x.date === dayKey())) out.push({ text: 'Anota los gastos de hoy', sub: 'Un minuto. Sin juicio.', act: 'go-sec', id: 'finanzas', w: 5 });
      if (!out.length) out.push({ text: 'Guarda algo en tu frasco', sub: 'Aunque sea poco. Lo que cuenta es el hábito.', act: 'go-sec', id: 'finanzas', w: 1 });
      return out;
    },
  },

  /* ---------------------------------------------------------------- FITNESS */
  fitness: {
    name: 'Fitness', short: 'Dosis mínima y rutinas guiadas', color: '#8a2a30', dark: '#330c10',
    glyph: '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>',
    labels: ['Pendientes', 'Notas', 'Logros'],
    method: {
      name: 'Dosis mínima y rutinas guiadas',
      why: 'El ejercicio es de lo que más ayuda al TDAH: mejora foco y ánimo por horas. Lo difícil es empezar, así que el método baja la barrera al mínimo y decide por ti.',
      steps: ['Regla de los 5 minutos: te comprometes solo a 5. Si quieres seguir, sigues.', 'Una meta semanal pequeña (por ejemplo 3 sesiones), no diaria. Un día sin moverte no rompe nada.', 'Rutinas guiadas con temporizador: no tienes que pensar qué sigue, la lechuza te lo canta.', 'Cualquier movimiento cuenta: caminar, bailar, jugar. Variedad para un cerebro que busca novedad.'],
    },
    tool() {
      const f = S.fit, ws = weekStartKey();
      const week = Array.from({ length: 7 }, (_, i) => {
        const k = addDays(ws, i), n = f.sessions.filter((x) => dayKey(new Date(x.at)) === k).length;
        const lbl = parseDay(k).toLocaleDateString('es', { weekday: 'short' }).slice(0, 2);
        return `<div class="medal ${n ? 'on' : ''} ${k === dayKey() ? 'today' : ''}"><i></i><span>${lbl}</span></div>`;
      }).join('');
      const n = f.sessions.filter((x) => inThisWeek(x.at)).length;
      const recent = f.sessions.slice(-4).reverse();
      return `<section class="card">
        <div class="card-head"><p class="eyebrow">Esta semana</p><span class="count"><b>${n}</b> de ${f.target}</span></div>
        <div class="medals">${week}</div>
        <div class="chips center small-chips"><span class="muted small">Meta semanal:</span>${[2, 3, 4, 5].map((x) => `<button class="chip ${f.target === x ? 'on' : ''}" data-action="fit-target" data-id="${x}">${x}</button>`).join('')}</div>
      </section>
      <div class="section-head"><h2>Rutinas guiadas</h2><p>Toca una y sigue al temporizador</p></div>
      <div class="routines">${ROUTINES.map((r) => `<button class="routine" data-action="routine-start" data-id="${r.id}">
        <span class="mins">${Math.round(routineSecs(r) / 60)}<small>min</small></span><span class="txt"><strong>${esc(r.name)}</strong><small>${esc(r.desc)}</small></span><span class="go">${ICON.play}</span></button>`).join('')}</div>
      <section class="card plain">
        <p class="eyebrow">Anotar otro movimiento</p>
        <form data-form="fit-log" class="stack">${chipRadio('type', FIT_TYPES.map((x) => [x, x]), 'Caminar')}
          <div class="row-form"><input name="mins" type="number" inputmode="numeric" min="1" max="600" value="30" required><span class="unit">min</span><button class="btn btn-primary">Anotar</button></div></form>
        ${recent.length ? `<ul class="txs" style="margin-top:12px">${recent.map((x) => `<li><span class="ingreso">${x.mins} min</span><div class="txt">${esc(x.type)}<small>${ago(x.at)}</small></div></li>`).join('')}</ul>` : ''}
      </section>`;
    },
    suggest() {
      const n = S.fit.sessions.filter((x) => inThisWeek(x.at)).length, out = [];
      const today = S.fit.sessions.some((x) => isToday(x.at));
      openTasks('fitness').filter((t) => t.due && t.due <= dayKey()).slice(0, 1).forEach((t) => out.push({ text: t.title, sub: 'Pendiente de hoy', act: 'go-sec', id: 'fitness', w: 6 }));
      if (today) out.push({ text: 'Estírate 8 minutos', sub: 'Ya te moviste hoy. Esto es un regalo para el cuerpo.', act: 'routine-start', id: 'rnoche', w: 1 });
      else if (hour() >= 21) out.push({ text: 'Estiramiento nocturno', sub: '8 minutos que ayudan a dormir', act: 'routine-start', id: 'rnoche', w: 4 });
      else if (n < S.fit.target) out.push({ text: 'Cinco que cuentan', sub: `5 minutos guiados · llevas ${n} de ${S.fit.target} esta semana`, act: 'routine-start', id: 'r5', w: 5 + (S.fit.target - n) });
      else out.push({ text: 'Una caminata de 20 minutos', sub: 'Semana cumplida. Esto suma ánimo y foco.', act: 'routine-start', id: 'rwalk', w: 2 });
      return out;
    },
  },

  /* ---------------------------------------------------------------- CONCENTRACIÓN */
  concentracion: {
    name: 'Concentración', short: 'Reloj de arena y distracciones', color: '#8a5a1c', dark: '#2e1d08',
    glyph: '<path d="M6 2h12M6 22h12M7 2c0 5 5 6 5 10s-5 5-5 10M17 2c0 5-5 6-5 10s5 5 5 10"/>',
    labels: ['Pendientes', 'Distracciones', 'Logros'],
    method: {
      name: 'El reloj de arena',
      why: 'Con TDAH el tiempo es invisible y cualquier idea secuestra la atención. Un bloque corto con un final visible, y un lugar donde dejar las distracciones sin seguirlas, devuelve el control.',
      steps: ['Una sola tarea por sesión. Se nombra antes de girar el reloj.', 'Bloques cortos: 10 minutos para arrancar, 25 lo normal, 45 si estás en racha.', 'Si aparece una distracción, se estaciona con una línea y se sigue. Después la revisas.', 'Siempre una pausa después: agua, estirarse, mirar lejos. El descanso es parte del método.'],
    },
    tool() {
      const opts = focusOptions();
      const today = S.focus.sessions.filter((x) => isToday(x.at));
      const mins = today.reduce((a, x) => a + x.mins, 0);
      const ws = weekStartKey();
      const bars = Array.from({ length: 7 }, (_, i) => {
        const k = addDays(ws, i), m = S.focus.sessions.filter((x) => dayKey(new Date(x.at)) === k).reduce((a, x) => a + x.mins, 0);
        return `<div class="vbar ${k === dayKey() ? 'today' : ''}"><i style="height:${Math.min(100, Math.round(m / 1.2))}%"></i><span>${parseDay(k).toLocaleDateString('es', { weekday: 'short' }).slice(0, 2)}</span></div>`;
      }).join('');
      const c = checksFor();
      return `<section class="card center">
        <div class="hg-wrap">${hourglass(1)}</div>
        <form data-form="focus-start" class="stack" style="text-align:left">
          <label class="field"><span>¿En qué vas a trabajar?</span>
            <select name="task"><option value="">— Escribir otra cosa —</option>${opts.map((t) => `<option value="${t.id}">${esc(SEC[t.sec].name)} · ${esc(t.title)}</option>`).join('')}</select></label>
          <input name="label" placeholder="O escríbelo aquí" maxlength="80" autocomplete="off">
          <p class="eyebrow">Duración</p>${chipRadio('mins', [[10, '10 min'], [25, '25 min'], [45, '45 min']], S.focus.mins)}
          <p class="eyebrow">Sonido</p>${chipRadio('sound', [['silencio', 'Silencio'], ['marron', 'Ruido marrón'], ['lluvia', 'Lluvia'], ['432', '432 Hz']], S.focus.sound)}
          <button class="btn btn-primary btn-big">Girar el reloj</button>
        </form>
      </section>
      <section class="card plain"><p class="eyebrow">Antes de empezar</p>
        ${checkList(FOCUS_PREP, c.prep, 'prep-toggle')}</section>
      <section class="card plain">
        <div class="stats3"><div><b>${today.length}</b><span>sesiones hoy</span></div><div><b>${fmtMin(mins)}</b><span>de foco hoy</span></div><div><b>${fmtMin(S.focus.sessions.filter((x) => inThisWeek(x.at)).reduce((a, x) => a + x.mins, 0))}</b><span>esta semana</span></div></div>
        <div class="vbars">${bars}</div>
      </section>`;
    },
    suggest() {
      const n = S.focus.sessions.filter((x) => isToday(x.at)).length;
      const t = focusOptions()[0];
      if (n >= 4) return [{ text: 'Pausa larga: camina 10 minutos', sub: `Ya llevas ${n} sesiones hoy. El cerebro también se carga.`, act: 'go-sec', id: 'concentracion', w: 2 }];
      return [{ text: n ? 'Otra sesión de foco' : 'Una sesión corta de 10 minutos', sub: t ? `con «${t.title}»` : 'Elige en qué y gira el reloj', act: 'focus-quick', id: t?.id || '', w: n ? 3 : 4 }];
    },
  },

  /* ---------------------------------------------------------------- SUEÑO */
  sueno: {
    name: 'Sueño', short: 'Higiene del sueño y 432 Hz', color: '#2a3768', dark: '#0b1029',
    glyph: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/><path d="M17 3l.6 1.4L19 5l-1.4.6L17 7l-.6-1.4L15 5l1.4-.6z"/>',
    labels: ['Pendientes', 'Mente vaciada', 'Logros'],
    method: {
      name: 'Higiene del sueño y 432 Hz',
      why: 'Con TDAH el reloj interno suele ir atrasado y la mente se acelera justo al acostarse. Un horario fijo, una preparación repetida cada noche y un sonido calmo le enseñan al cuerpo cuándo apagarse.',
      steps: ['La misma hora para acostarte y levantarte, también el fin de semana. Es lo que más ayuda.', 'Una hora antes, la lechuza avisa: pantallas fuera, luz baja, cuarto fresco.', 'Lo que da vueltas en la cabeza se escribe en «Mente vaciada». En papel deja de girar.', 'El 432 Hz (solo o con lluvia) se apaga solo, bajando lento. No hay pruebas de que esa frecuencia sea especial; lo que sirve es que te calma y es siempre igual.', 'Cada mañana, 20 segundos en el diario: así ves qué noches te funcionan.'],
    },
    tool() {
      const sl = S.sleep, c = checksFor();
      const bed = toMin(sl.bed), m = nowMin(), until = (bed - m + 1440) % 1440;
      const hrs = ((toMin(sl.wake) - bed + 1440) % 1440) / 60;
      const status = until <= 60 ? 'Hora de prepararte para dormir' : until > 1260 ? 'Ya es tu hora de dormir' : `Faltan ${fmtMin(until)} para acostarte`;
      const last = sl.diary.slice(-7);
      const avg = last.length ? last.reduce((a, x) => a + x.hrs, 0) / last.length : 0;
      const todayEntry = sl.diary.find((x) => x.date === dayKey());
      return `<section class="card night-card">
        <p class="eyebrow center">${status}</p>
        <form data-form="sleep-times" data-auto class="times"><label><span>Me acuesto</span><input type="time" name="bed" value="${sl.bed}"></label><label><span>Me levanto</span><input type="time" name="wake" value="${sl.wake}"></label></form>
        <p class="center muted small">${hrs.toFixed(1).replace('.0', '')} horas de sueño · preparación desde las ${fromMin(bed - 60)}</p>
        <button class="moon-btn" data-action="sleep-play" aria-label="Escuchar 432 Hz"><span class="rings"><i></i><i></i><i></i></span><span class="moon"></span><b>432 Hz</b></button>
        <div class="chips center">${[15, 30, 60].map((x) => `<button class="chip ${sl.mins === x ? 'on' : ''}" data-action="sleep-mins" data-id="${x}">${x} min</button>`).join('')}</div>
        <div class="chips center">${[['432', 'Solo 432 Hz'], ['432+lluvia', '432 Hz con lluvia'], ['lluvia', 'Solo lluvia']].map(([k, l]) => `<button class="chip ${sl.mix === k ? 'on' : ''}" data-action="sleep-mix" data-id="${k}">${l}</button>`).join('')}</div>
      </section>
      <section class="card plain"><div class="card-head"><p class="eyebrow">Preparación de esta noche</p><span class="count"><b>${c.sleep.length}</b>/${SLEEP_CHECK.length}</span></div>
        ${checkList(SLEEP_CHECK, c.sleep, 'sleep-check')}</section>
      <section class="card plain"><p class="eyebrow">Diario del sueño</p>
        ${todayEntry ? `<p class="fell">Hoy anotaste: ${todayEntry.bed} → ${todayEntry.wake} · ${todayEntry.hrs.toFixed(1)} h · ${'☾'.repeat(todayEntry.q)}</p>`
          : `<form data-form="sleep-diary" class="stack"><div class="times"><label><span>Anoche me acosté</span><input type="time" name="bed" value="${sl.bed}" required></label><label><span>Hoy me levanté</span><input type="time" name="wake" value="${sl.wake}" required></label></div>
          <p class="eyebrow">¿Cómo dormiste?</p>${chipRadio('q', [[1, '☾'], [2, '☾☾'], [3, '☾☾☾'], [4, '☾☾☾☾'], [5, '☾☾☾☾☾']], 3)}
          <button class="btn btn-primary">Guardar</button></form>`}
        ${last.length ? `<div class="vbars sleep-bars">${last.map((x) => `<div class="vbar"><i style="height:${Math.round(clamp01(x.hrs / 10) * 100)}%"></i><span>${parseDay(x.date).toLocaleDateString('es', { weekday: 'short' }).slice(0, 2)}</span></div>`).join('')}</div>
          <p class="center muted small">Promedio: ${avg.toFixed(1)} h por noche</p>` : ''}
      </section>`;
    },
    suggest() {
      const bed = toMin(S.sleep.bed), m = nowMin(), until = (bed - m + 1440) % 1440;
      if (until > 1260) return [{ text: 'Pon el 432 Hz y a dormir', sub: 'Se apaga solo, bajando lento', act: 'sleep-play', w: 14 }];
      if (until <= 90) return [{ text: 'Empieza tu preparación para dormir', sub: `Te acuestas a las ${S.sleep.bed}`, act: 'go-sec', id: 'sueno', w: 11 }];
      if (hour() < 12 && !S.sleep.diary.some((x) => x.date === dayKey())) return [{ text: 'Anota cómo dormiste', sub: '20 segundos en el diario', act: 'go-sec', id: 'sueno', w: 4 }];
      return [];
    },
  },

  /* ---------------------------------------------------------------- COTIDIANAS */
  cotidianas: {
    name: 'Cotidianas', short: 'La rotación del hogar', color: '#4c5a2a', dark: '#1a200c',
    glyph: '<path d="M19 2l-7 11"/><path d="M12 13l-3-1-5 9c4 0 8-1.5 10-4l1-3z"/><path d="M7 15l2 5M10 14.5l1.5 4.5"/>',
    labels: ['Recados', 'Notas', 'Logros'],
    method: {
      name: 'La rotación del hogar',
      why: 'Con TDAH las tareas de la casa se olvidan hasta que se vuelven una montaña. Aquí cada una tiene su frecuencia y la app te dice qué toca hoy: no tienes que acordarte de nada.',
      steps: ['Cada tarea de la casa tiene su ritmo: la loza cada día, el baño cada semana.', 'Solo miras «Toca hoy». Lo que no toca, no existe hoy.', 'Regla de los 2 minutos: si un recado toma menos de 2 minutos, se hace al tiro.', 'Modo escoba: 10 minutos con temporizador, lo que alcances. Siempre alcanza para algo.'],
    },
    tool() {
      const due = dueChores();
      const all = [...S.casa.chores].sort((a, b) => a.every - b.every);
      return `<section class="card">
        <div class="card-head"><p class="eyebrow">Toca hoy</p><span class="count"><b>${due.length}</b></span></div>
        ${due.length ? `<ul class="chores">${due.map((c) => `<li><button class="broom-check" data-action="chore-done" data-id="${c.id}" aria-label="Hecho">${ICON.check}</button>
          <div class="txt">${esc(c.name)}<small>cada ${c.every === 1 ? 'día' : c.every + ' días'} · ${c.last ? 'última vez ' + ago(c.last) : 'sin registrar'}</small></div></li>`).join('')}</ul>`
          : '<p class="empty">Todo al día. La casa respira.</p>'}
      </section>
      <button class="feature broom-feature" data-action="escoba-start">${BROOM}<div><strong>Modo escoba · 10 minutos</strong><small>Pon música y ordena lo que alcances. Al final, la lechuza te avisa.</small></div><span class="arrow">›</span></button>
      <section class="card plain"><details><summary class="eyebrow">Todas las tareas de la casa (${all.length})</summary>
        <ul class="chores all">${all.map((c) => `<li><div class="txt" data-action="chore-edit" data-id="${c.id}">${esc(c.name)}<small>cada ${c.every === 1 ? 'día' : c.every + ' días'} · ${c.last ? ago(c.last) : 'nunca'}</small></div><button class="ib" data-action="chore-edit" data-id="${c.id}" aria-label="Editar">${ICON.edit}</button></li>`).join('')}</ul>
        <form data-form="chore-add" class="row-form"><input name="name" placeholder="Nueva tarea de la casa" maxlength="50" required autocomplete="off"><input name="every" type="number" min="1" max="90" value="7" style="max-width:70px" aria-label="Cada cuántos días"><button class="btn btn-sm">Añadir</button></form>
        <p class="muted small fell">El número es cada cuántos días toca.</p></details></section>`;
    },
    suggest() {
      const out = dueChores().slice(0, 2).map((c) => ({ text: c.name, sub: c.last ? `Toca cada ${c.every === 1 ? 'día' : c.every + ' días'} · ${ago(c.last)}` : 'Aún sin registrar', act: 'chore-done', id: c.id, w: 2 + Math.min(3, choreRatio(c)) }));
      const quick = openTasks('cotidianas').filter((t) => !t.due || t.due <= dayKey()).sort(sortByDue)[0];
      if (quick) out.push({ text: quick.title, sub: '¿Toma menos de 2 minutos? Hazlo al tiro', act: 'go-sec', id: 'cotidianas', w: 3 });
      if (out.length > 1) out.push({ text: 'Modo escoba: 10 minutos', sub: 'Lo que alcances. Siempre alcanza.', act: 'escoba-start', w: 2 });
      return out;
    },
  },
};

/* ---------- ayudantes de los apartados ---------- */
function choreRatio(c) { return c.last ? daysSince(c.last) / c.every : 1.5; }
function dueChores() { return S.casa.chores.filter((c) => !c.last || daysSince(c.last) >= c.every).sort((a, b) => choreRatio(b) - choreRatio(a)); }
function focusOptions() {
  const k = dayKey();
  const rank = (t) => (t.sec === 'laboral' && t.top === k ? 0 : t.sec === 'laboral' && quadOf(t) === 'hacer' ? 1 : isLate(t) ? 2 : t.sec === 'laboral' ? 3 : 4);
  return openTasks().filter((t) => t.sec !== 'finanzas').sort((a, b) => rank(a) - rank(b) || sortByDue(a, b)).slice(0, 14);
}
function jarSVG(f) {
  const h = 70 * f, y = 96 - h;
  const coins = Array.from({ length: Math.round(f * 9) }, (_, i) => `<ellipse cx="${30 + ((i * 17) % 40)}" cy="${94 - i * 7.5}" rx="8" ry="3" fill="#ecd08e" stroke="#8a6a30" stroke-width=".6"/>`).join('');
  return `<svg class="jar" viewBox="0 0 100 110" aria-hidden="true">
    <defs><clipPath id="jarc"><path d="M24 30h52v58q0 10-10 10H34q-10 0-10-10z"/></clipPath></defs>
    <rect x="30" y="14" width="40" height="10" rx="2" fill="#5a3e28" stroke="#c9a45c" stroke-opacity=".7"/>
    <g clip-path="url(#jarc)"><rect x="20" y="${y.toFixed(1)}" width="60" height="${(h + 4).toFixed(1)}" fill="rgba(201,164,92,.22)"/>${coins}</g>
    <path d="M28 24h44v6H28zM24 30h52v58q0 10-10 10H34q-10 0-10-10z" fill="rgba(236,223,195,.05)" stroke="rgba(236,223,195,.5)"/>
    <path d="M31 38v44" stroke="rgba(255,255,255,.25)" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}
