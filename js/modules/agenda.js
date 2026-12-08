// Agenda: vistas día y semana por profesional, crear/mover citas, estados, recordatorio WhatsApp.
import { alCancelar } from './espera.js';
import { h, cabecera, select, campo, modal, toast, badge, whatsappUrl, confirmar } from '../ui.js';
import { ESTADOS } from '../config-giros.js';
import { hoyISO, addDays, lunesDe, minutos, hhmm, fechaLarga, diaCorto, esFechaValida, diaSemana } from '../fechas.js';
import { giro, txt, cliente, servicio, profesional, mascota, horarioDelDia, validarCita, puedeCambiar, facturaVigente, etiquetaCliente } from '../dominio.js';
import { nuevoId, obtener } from '../store.js';

const SLOT_PX = 22;

export function render(ctx) {
  const { s, usuario, params } = ctx;
  const t = txt(s);
  const esPro = usuario.rol === 'profesional';
  const puedeEditar = !esPro;
  const fecha = esFechaValida(params.get('fecha') || '') ? params.get('fecha') : hoyISO();
  const vista = params.get('vista') === 'semana' ? 'semana' : 'dia';
  const pros = esPro ? s.profesionales.filter((p) => p.id === usuario.profesionalId) : s.profesionales.filter((p) => p.activo);
  const proSel = pros.find((p) => p.id === params.get('pro')) || pros[0];

  const ir = (cambios) => {
    const p = new URLSearchParams({ fecha, vista, ...(proSel ? { pro: proSel.id } : {}) });
    for (const [k, v] of Object.entries(cambios)) p.set(k, v);
    ctx.nav(`#/agenda?${p}`);
  };
  const paso = vista === 'semana' ? 7 : 1;

  // Columnas a dibujar
  let columnas;
  if (vista === 'dia') {
    columnas = pros.map((p) => ({ clave: p.id, titulo: p.nombre, sub: p.especialidad, fecha, profesionalId: p.id, color: p.color }));
  } else {
    const lun = lunesDe(fecha);
    columnas = Array.from({ length: 7 }, (_, i) => addDays(lun, i)).filter((d) => s.config.dias.includes(diaSemana(d)))
      .map((d) => ({ clave: d, titulo: `${diaCorto(d)} ${d.slice(8)}/${d.slice(5, 7)}`, sub: d === hoyISO() ? 'Hoy' : '', fecha: d, profesionalId: proSel?.id, color: proSel?.color, hoy: d === hoyISO() }));
  }

  const ini = minutos(s.config.horaInicio), fin = minutos(s.config.horaFin);
  const nSlots = Math.ceil((fin - ini) / s.config.intervalo);

  const titulo = vista === 'dia' ? fechaLarga(fecha) : `Semana del ${fechaLarga(lunesDe(fecha))}`;
  const controles = h('div', { class: 'agenda-ctrl' },
    h('div', { class: 'grupo-btn', role: 'group', 'aria-label': 'Navegar fechas' },
      h('button', { class: 'btn btn-sec', type: 'button', 'aria-label': 'Anterior', onclick: () => ir({ fecha: addDays(fecha, -paso) }) }, '‹'),
      h('button', { class: 'btn btn-sec', type: 'button', onclick: () => ir({ fecha: hoyISO() }) }, 'Hoy'),
      h('button', { class: 'btn btn-sec', type: 'button', 'aria-label': 'Siguiente', onclick: () => ir({ fecha: addDays(fecha, paso) }) }, '›')),
    (() => { const i = h('input', { type: 'date', value: fecha, 'aria-label': 'Ir a fecha' }); i.addEventListener('change', () => esFechaValida(i.value) && ir({ fecha: i.value })); return i; })(),
    h('div', { class: 'grupo-btn segmentado', role: 'group', 'aria-label': 'Vista' },
      h('button', { class: `btn btn-sec ${vista === 'dia' ? 'activo' : ''}`, type: 'button', 'aria-pressed': String(vista === 'dia'), onclick: () => ir({ vista: 'dia' }) }, 'Día'),
      h('button', { class: `btn btn-sec ${vista === 'semana' ? 'activo' : ''}`, type: 'button', 'aria-pressed': String(vista === 'semana'), onclick: () => ir({ vista: 'semana' }) }, 'Semana')),
    vista === 'semana' && pros.length > 1
      ? (() => { const sel = select(pros.map((p) => [p.id, p.nombre]), proSel?.id, { 'aria-label': t.profesional }); sel.addEventListener('change', () => ir({ pro: sel.value })); return sel; })()
      : null);

  const abrirNueva = (pref = {}) => formularioCita(ctx, { fecha, profesionalId: proSel?.id, ...pref });

  // Arrastrar y soltar para mover citas
  const soltar = (col, min) => (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('sobre');
    const idc = e.dataTransfer.getData('text/plain');
    const c = s.citas.find((x) => x.id === idc);
    if (!c) return;
    moverCita(ctx, c, { fecha: col.fecha, hora: hhmm(min), profesionalId: col.profesionalId });
  };

  const grid = h('div', { class: 'agenda-grid', style: { gridTemplateColumns: `64px repeat(${columnas.length}, minmax(150px, 1fr))` } },
    h('div', { class: 'ag-esquina' }),
    columnas.map((col) => h('div', { class: `ag-cab ${col.hoy ? 'hoy' : ''}` }, h('span', { class: 'punto', style: { background: col.color } }), h('strong', {}, col.titulo), col.sub ? h('small', {}, col.sub) : null)),
    h('div', { class: 'ag-horas', style: { height: `${nSlots * SLOT_PX}px` } },
      Array.from({ length: nSlots }, (_, i) => ini + i * s.config.intervalo).filter((m) => m % 60 === 0)
        .map((m) => h('span', { style: { top: `${((m - ini) / s.config.intervalo) * SLOT_PX}px` } }, hhmm(m)))),
    columnas.map((col) => {
      const hd = horarioDelDia(s, col.fecha);
      const colEl = h('div', { class: 'ag-col', style: { height: `${nSlots * SLOT_PX}px` } });
      for (let i = 0; i < nSlots; i++) {
        const m = ini + i * s.config.intervalo;
        const habil = hd && m >= hd.inicio && m < hd.fin;
        const pro = profesional(s, col.profesionalId);
        const slot = h(puedeEditar && habil ? 'button' : 'div', {
          class: `ag-slot ${habil ? '' : 'cerrado'} ${m % 60 === 0 ? 'hora' : ''}`, type: puedeEditar && habil ? 'button' : null,
          style: { top: `${i * SLOT_PX}px`, height: `${SLOT_PX}px` },
          'aria-label': puedeEditar && habil ? `Agendar ${hhmm(m)} con ${pro?.nombre}, ${col.fecha}` : null,
          onclick: puedeEditar && habil ? () => abrirNueva({ fecha: col.fecha, hora: hhmm(m), profesionalId: col.profesionalId }) : null,
        });
        if (puedeEditar && habil) {
          slot.addEventListener('dragover', (e) => { e.preventDefault(); slot.classList.add('sobre'); });
          slot.addEventListener('dragleave', () => slot.classList.remove('sobre'));
          slot.addEventListener('drop', soltar(col, m));
        }
        colEl.append(slot);
      }
      const citas = s.citas.filter((c) => c.fecha === col.fecha && c.profesionalId === col.profesionalId)
        .sort((a, b) => (a.estado === 'cancelada') - (b.estado === 'cancelada'));
      for (const c of citas) {
        if (c.estado === 'cancelada' && citas.some((o) => o !== c && o.estado !== 'cancelada' && o.hora === c.hora)) continue;
        const cli = cliente(s, c.clienteId);
        const sv = servicio(s, c.servicioId);
        const top = ((minutos(c.hora) - ini) / s.config.intervalo) * SLOT_PX;
        const alto = Math.max(SLOT_PX, (c.duracion / s.config.intervalo) * SLOT_PX) - 2;
        const bloque = h('button', {
          type: 'button', 'data-cita': c.id, class: `ag-cita ${ESTADOS[c.estado].clase} ${alto < 40 ? 'compacta' : alto < 60 ? 'media' : ''}`,
          style: { top: `${top + 1}px`, height: `${alto}px`, borderLeftColor: col.color },
          draggable: puedeEditar && ['agendada', 'confirmada'].includes(c.estado) ? 'true' : 'false',
          'aria-label': `${c.hora}, ${etiquetaCliente(s, c, cli)}, ${sv?.nombre}, ${ESTADOS[c.estado].etiqueta}`,
          onclick: () => detalleCita(ctx, c.id),
        },
        h('span', { class: 'agc-hora' }, `${c.hora}–${hhmm(minutos(c.hora) + c.duracion)}`),
        h('span', { class: 'agc-cli' }, etiquetaCliente(s, c, cli)),
        h('span', { class: 'agc-serv' }, sv?.nombre),
        c.facturaId && facturaVigente(s, c) ? h('span', { class: 'agc-fac', title: 'Facturada' }, '$') : null);
        bloque.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; });
        colEl.append(bloque);
      }
      return colEl;
    }));

  const leyenda = h('ul', { class: 'leyenda' }, Object.values(ESTADOS).map((e) => h('li', {}, badge(e.etiqueta, e.clase))));

  const cont = h('div', { class: 'pagina' },
    cabecera('Agenda', titulo, puedeEditar ? h('button', { class: 'btn', type: 'button', onclick: () => abrirNueva() }, '+ Nueva cita') : null),
    h('div', { class: 'tarjeta tarjeta-agenda' }, controles, leyenda,
      puedeEditar ? h('p', { class: 'ayuda' }, 'Toca un espacio libre para agendar. Arrastra una cita para moverla; los cruces de horario se bloquean.') : null,
      h('div', { class: 'agenda-scroll' }, grid)));

  // Abrir acciones solicitadas por parámetro (desde el dashboard u otros módulos)
  const pedirCita = params.get('cita');
  const pedirNueva = params.get('nueva');
  if (pedirCita || pedirNueva) {
    const pedirCliente = params.get('cliente');
    params.delete('cita'); params.delete('nueva'); params.delete('cliente');
    history.replaceState(null, '', `#/agenda?${params}`);
    setTimeout(() => (pedirCita ? detalleCita(ctx, pedirCita) : abrirNueva(pedirCliente ? { clienteId: pedirCliente } : {})), 0);
  }
  return cont;
}

function moverCita(ctx, c, cambios) {
  const { s } = ctx;
  const propuesta = { ...c, ...cambios };
  const errores = validarCita(s, propuesta);
  if (errores.length) { toast(errores[0], 'error'); return; }
  ctx.actualizar((st) => {
    const x = st.citas.find((y) => y.id === c.id);
    Object.assign(x, cambios);
    if (x.estado === 'confirmada') x.estado = 'agendada';
  });
  toast(`Cita movida a ${cambios.fecha} ${cambios.hora}`);
}

function opcionesHora(s, fecha) {
  const hd = horarioDelDia(s, fecha) || { inicio: minutos(s.config.horaInicio), fin: minutos(s.config.horaFin) };
  const r = [];
  for (let m = hd.inicio; m < hd.fin; m += s.config.intervalo) r.push(hhmm(m));
  return r;
}

export function formularioCita(ctx, pref = {}, existente = null) {
  const { s } = ctx;
  const t = txt(s);
  const g = giro(s);
  const c = existente ? { ...existente } : {
    clienteId: pref.clienteId || '', mascotaId: '', servicioId: pref.servicioId || s.servicios.find((x) => x.activo)?.id,
    profesionalId: pref.profesionalId || s.profesionales[0].id, fecha: pref.fecha || hoyISO(), hora: pref.hora || s.config.horaInicio, notas: '',
  };

  const buscar = h('input', { type: 'search', placeholder: `Buscar ${t.cliente.toLowerCase()} por nombre o cédula`, autocomplete: 'off' });
  const clientesOrd = [...s.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const selCli = h('select', { required: true });
  const llenarClientes = () => {
    const q = buscar.value.trim().toLowerCase();
    const lista = clientesOrd.filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.identificacion.includes(q));
    selCli.replaceChildren(h('option', { value: '' }, `— Selecciona (${lista.length}) —`), ...lista.map((x) => {
      const o = h('option', { value: x.id }, `${x.nombre} · ${x.identificacion}`); if (x.id === c.clienteId) o.selected = true; return o;
    }));
  };
  buscar.addEventListener('input', () => { llenarClientes(); if (selCli.options.length === 2) { selCli.selectedIndex = 1; selCli.dispatchEvent(new Event('change')); } });
  llenarClientes();

  const selMasc = h('select', {});
  const llenarMascotas = () => {
    const cli = cliente(s, selCli.value);
    const ms = cli?.mascotas || [];
    selMasc.replaceChildren(h('option', { value: '' }, ms.length ? '— Selecciona —' : 'Primero elige el cliente'), ...ms.map((m) => {
      const o = h('option', { value: m.id }, `${m.nombre} (${m.especie}, ${m.raza})`); if (m.id === c.mascotaId) o.selected = true; return o;
    }));
    if (ms.length === 1) selMasc.value = ms[0].id;
  };
  if (g.features.mascotas) { llenarMascotas(); selCli.addEventListener('change', llenarMascotas); }

  const selServ = select(s.servicios.filter((x) => x.activo || x.id === c.servicioId).map((x) => [x.id, `${x.nombre} · ${x.duracion} min`]), c.servicioId, { required: true });
  const selPro = select(s.profesionales.filter((x) => x.activo || x.id === c.profesionalId).map((x) => [x.id, x.nombre]), c.profesionalId);
  const inFecha = h('input', { type: 'date', value: c.fecha, required: true });
  const selHora = h('select', { required: true });
  const llenarHoras = () => {
    const actual = selHora.value || c.hora;
    selHora.replaceChildren(...opcionesHora(s, inFecha.value || c.fecha).map((x) => { const o = h('option', { value: x }, x); if (x === actual) o.selected = true; return o; }));
  };
  llenarHoras();
  inFecha.addEventListener('change', llenarHoras);
  const notas = h('textarea', { rows: 2, maxlength: 300 }, c.notas || '');
  const estadoDisp = h('div', { class: 'disponibilidad', 'aria-live': 'polite' });
  const errores = h('ul', { class: 'errores', role: 'alert' });

  const leer = () => {
    const sv = servicio(s, selServ.value);
    return { ...c, clienteId: selCli.value, mascotaId: g.features.mascotas ? selMasc.value : undefined, servicioId: selServ.value, profesionalId: selPro.value,
      fecha: inFecha.value, hora: selHora.value, duracion: sv?.duracion || 0, notas: notas.value.trim() };
  };
  const revisar = () => {
    const p = leer();
    const e = validarCita(s, { ...p, clienteId: p.clienteId || s.clientes[0].id, mascotaId: p.mascotaId || 'x' }).filter((x) => !x.startsWith('Selecciona'));
    estadoDisp.className = `disponibilidad ${e.length ? 'mal' : 'bien'}`;
    estadoDisp.textContent = e.length ? `✕ ${e[0]}` : `✓ Horario disponible: ${p.hora}–${hhmm(minutos(p.hora) + p.duracion)}`;
  };
  [selServ, selPro, inFecha, selHora].forEach((x) => x.addEventListener('change', revisar));
  revisar();

  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const p = leer();
      const errs = validarCita(s, p);
      errores.replaceChildren(...errs.filter((x) => !x.startsWith('Cruce')).map((x) => h('li', {}, x)));
      if (errs.length) estadoDisp.focus?.();
      if (errs.length) return;
      m.cerrar();
      ctx.actualizar((st) => {
        if (existente) {
          const x = st.citas.find((y) => y.id === existente.id);
          const reprogramada = x.fecha !== p.fecha || x.hora !== p.hora || x.profesionalId !== p.profesionalId;
          Object.assign(x, p);
          if (reprogramada && x.estado === 'confirmada') x.estado = 'agendada';
        } else {
          st.citas.push({ ...p, id: nuevoId(st, 'a'), estado: 'agendada', notasAtencion: '', facturaId: null, creada: hoyISO() });
        }
      });
      toast(existente ? 'Cita actualizada' : 'Cita agendada');
    },
  },
  campo(`Buscar ${t.cliente.toLowerCase()}`, buscar),
  campo(t.cliente, selCli),
  g.features.mascotas ? campo('Mascota', selMasc) : null,
  h('div', { class: 'fila-2' }, campo('Servicio', selServ), campo(t.profesional, selPro)),
  h('div', { class: 'fila-2' }, campo('Fecha', inFecha), campo('Hora', selHora)),
  estadoDisp,
  campo('Notas para la cita (opcional)', notas),
  errores,
  h('div', { class: 'acciones' },
    h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'),
    h('button', { class: 'btn', type: 'submit' }, existente ? 'Guardar cambios' : 'Agendar cita')));

  const m = modal(existente ? 'Reprogramar cita' : 'Nueva cita', form, { ancho: '620px' });
  setTimeout(() => buscar.focus(), 40);
}

export function detalleCita(ctx, id) {
  const { s, usuario } = ctx;
  const c = s.citas.find((x) => x.id === id);
  if (!c) { toast('La cita ya no existe', 'error'); return; }
  const t = txt(s);
  const g = giro(s);
  const cli = cliente(s, c.clienteId);
  const sv = servicio(s, c.servicioId);
  const pro = profesional(s, c.profesionalId);
  const masc = mascota(s, cli, c.mascotaId);
  const esPro = usuario.rol === 'profesional';
  const fac = facturaVigente(s, c);

  const cambiar = async (nuevo) => {
    if (nuevo === 'cancelada' && !(await confirmar('Cancelar cita', '¿Seguro que deseas cancelar esta cita? El horario quedará libre.', 'Sí, cancelar', true))) return;
    m.cerrar();
    ctx.actualizar((st) => {
      const x = st.citas.find((y) => y.id === c.id);
      if (!puedeCambiar(x.estado, nuevo)) throw new Error('Transición no permitida');
      x.estado = nuevo;
      if (nuevo === 'atendida' && sv?.vacuna && masc) {
        const cl = st.clientes.find((y) => y.id === cli.id);
        const mm = cl.mascotas.find((y) => y.id === masc.id);
        if (!mm.vacunas.some((v) => v.citaId === x.id)) mm.vacunas.push({ id: nuevoId(st, 'v'), nombre: sv.vacuna, fecha: x.fecha, proxima: addDays(x.fecha, 365), citaId: x.id });
      }
    });
    toast(`Cita marcada como ${ESTADOS[nuevo].etiqueta.toLowerCase()}`);
    if (nuevo === 'cancelada') setTimeout(() => alCancelar({ ...ctx, s: obtener() }, c), 350);
  };
  // Llamar a sala: aparece en la pantalla de la sala de espera (sala.html) con un aviso sonoro.
  const llamar = () => {
    const consultorio = `Consultorio ${s.profesionales.filter((p) => p.activo !== false).findIndex((p) => p.id === c.profesionalId) + 1}`;
    m.cerrar();
    ctx.actualizar((st) => { st.llamadas ||= []; st.llamadas.push({ id: nuevoId(st, 'l'), citaId: c.id, en: new Date().toISOString(), consultorio }); st.llamadas = st.llamadas.slice(-20); });
    toast(`Llamando a sala: ${consultorio}`);
  };

  const accionesEstado = (TRANSICIONES_UI[usuario.rol] || []).filter((e) => puedeCambiar(c.estado, e))
    .map((e) => h('button', { class: `btn btn-sm ${e === 'cancelada' || e === 'no_asistio' ? 'btn-sec' : ''}`, type: 'button', onclick: () => cambiar(e) }, ESTADOS[e].etiqueta));

  const msg = `Hola ${cli.nombre.split(' ')[0]}, le recordamos su cita en ${s.negocio.nombre} el ${fechaLarga(c.fecha)} a las ${c.hora} para ${sv.nombre}${masc ? ` de ${masc.nombre}` : ''}. Por favor confirme respondiendo este mensaje. ¡Gracias!`;

  // Notas de atención (profesional y administración)
  let bloqueNotas = null;
  if ((esPro || usuario.rol === 'admin') && ['agendada', 'confirmada', 'atendida'].includes(c.estado)) {
    const ta = h('textarea', { rows: 3, maxlength: 600 }, c.notasAtencion || '');
    const selPieza = g.features.piezas && sv.pieza ? select([['', '— Pieza dental —'], ...g.piezas.map((p) => [String(p), `Pieza ${p}`])], c.pieza ? String(c.pieza) : '') : null;
    bloqueNotas = h('form', {
      class: 'form notas-at', novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        m.cerrar();
        ctx.actualizar((st) => { const x = st.citas.find((y) => y.id === c.id); x.notasAtencion = ta.value.trim(); if (selPieza) x.pieza = selPieza.value ? Number(selPieza.value) : null; });
        toast('Notas guardadas');
      },
    }, h('h3', {}, `Notas de ${t.atencion.toLowerCase()}`), selPieza ? campo('Pieza tratada (FDI)', selPieza) : null, campo('Notas', ta),
    h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sm', type: 'submit' }, 'Guardar notas')));
  }

  const contenido = h('div', { class: 'detalle-cita' },
    h('div', { class: 'dc-cab' }, badge(ESTADOS[c.estado].etiqueta, ESTADOS[c.estado].clase), h('span', {}, `${fechaLarga(c.fecha)} · ${c.hora}–${hhmm(minutos(c.hora) + c.duracion)}`)),
    h('dl', { class: 'dl' },
      h('dt', {}, t.cliente), h('dd', {}, h('a', { href: `#/clientes/${cli.id}` }, cli.nombre), ` · ${cli.telefono}`),
      masc ? [h('dt', {}, 'Mascota'), h('dd', {}, `${masc.nombre} — ${masc.especie}, ${masc.raza}, ${masc.edad} años, ${masc.peso} kg`)] : null,
      h('dt', {}, 'Servicio'), h('dd', {}, `${sv.nombre} (${c.duracion} min)`),
      h('dt', {}, t.profesional), h('dd', {}, pro.nombre),
      c.pieza ? [h('dt', {}, 'Pieza'), h('dd', {}, String(c.pieza))] : null,
      c.notas ? [h('dt', {}, 'Notas'), h('dd', {}, c.notas)] : null,
      !bloqueNotas && c.notasAtencion ? [h('dt', {}, `Notas de ${t.atencion.toLowerCase()}`), h('dd', {}, c.notasAtencion)] : null,
      fac ? [h('dt', {}, 'Factura'), h('dd', {}, h('a', { href: `#/facturas/${fac.id}` }, fac.numero))] : null),
    accionesEstado.length ? h('div', { class: 'acciones izq' }, h('span', { class: 'sub' }, 'Cambiar estado:'), accionesEstado) : null,
    h('div', { class: 'acciones izq' },
      c.fecha === hoyISO() && ['agendada', 'confirmada'].includes(c.estado)
        ? h('button', { class: 'btn btn-sm btn-llamar', type: 'button', onclick: llamar }, 'Llamar a sala') : null,
      !esPro && ['agendada', 'confirmada'].includes(c.estado)
        ? h('a', { class: 'btn btn-wa btn-sm', href: whatsappUrl(cli.telefono, msg), target: '_blank', rel: 'noopener noreferrer' }, 'Recordatorio por WhatsApp') : null,
      !esPro && ['agendada', 'confirmada'].includes(c.estado)
        ? h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => { m.cerrar(); formularioCita(ctx, {}, c); } }, 'Reprogramar') : null,
      !esPro && c.estado === 'atendida' && !fac
        ? h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { m.cerrar(); ctx.nav(`#/facturas/nueva?cita=${c.id}`); } }, 'Facturar') : null),
    bloqueNotas);
  const m = modal('Detalle de la cita', contenido, { ancho: '600px' });
}

const TRANSICIONES_UI = {
  admin: ['confirmada', 'atendida', 'no_asistio', 'cancelada'],
  recepcion: ['confirmada', 'atendida', 'no_asistio', 'cancelada'],
  profesional: ['atendida', 'no_asistio'],
};
