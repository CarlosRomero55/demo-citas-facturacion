// Clientes / pacientes: CRUD con validación de cédula/RUC, mascotas y vacunas, preferencias e historial.
import { h, cabecera, tabla, campo, select, modal, toast, dinero, badge, confirmar } from '../ui.js';
import { giro, txt, servicio, profesional, saldo } from '../dominio.js';
import { validarIdentificacion, CONSUMIDOR_FINAL } from '../sri.js';
import { hoyISO, fechaCorta, addDays, esFechaValida } from '../fechas.js';
import { ESTADOS } from '../config-giros.js';
import { nuevoId } from '../store.js';

const TIPOS_ID = [['cedula', 'Cédula'], ['ruc', 'RUC'], ['pasaporte', 'Pasaporte']];

export function render(ctx) {
  const id = ctx.resto[0];
  if (id) return detalle(ctx, id);
  return lista(ctx);
}

function lista(ctx) {
  const { s, usuario, params } = ctx;
  const t = txt(s);
  const g = giro(s);
  const q = (params.get('q') || '').toLowerCase();
  const ultima = {};
  for (const c of s.citas) if (c.estado === 'atendida' && (!ultima[c.clienteId] || c.fecha > ultima[c.clienteId])) ultima[c.clienteId] = c.fecha;
  const saldos = {};
  for (const f of s.facturas) { const x = saldo(f); if (x) saldos[f.clienteId] = (saldos[f.clienteId] || 0) + x; }

  const filas = s.clientes
    .filter((c) => !q || c.nombre.toLowerCase().includes(q) || c.identificacion.includes(q) || c.telefono.includes(q) || (c.mascotas || []).some((m) => m.nombre.toLowerCase().includes(q)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));

  const buscar = h('input', { type: 'search', value: params.get('q') || '', placeholder: `Buscar por nombre, cédula, teléfono${g.features.mascotas ? ' o mascota' : ''}`, 'aria-label': `Buscar ${t.clientes.toLowerCase()}` });
  let tm;
  buscar.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { ctx.nav(`#/clientes?q=${encodeURIComponent(buscar.value)}`); setTimeout(() => { const b = document.querySelector('.buscador input'); if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); } }, 0); }, 250); });

  const cols = [
    { titulo: t.cliente, render: (c) => h('a', { href: `#/clientes/${c.id}` }, c.nombre) },
    { titulo: 'Identificación', render: (c) => `${c.tipoId === 'ruc' ? 'RUC' : c.tipoId === 'pasaporte' ? 'Pas.' : 'C.I.'} ${c.identificacion}` },
    { titulo: 'Teléfono', campo: 'telefono' },
    g.features.mascotas ? { titulo: 'Mascotas', render: (c) => c.mascotas.map((m) => m.nombre).join(', ') } : null,
    { titulo: 'Última visita', render: (c) => (ultima[c.id] ? fechaCorta(ultima[c.id]) : '—') },
    usuario.rol !== 'profesional' ? { titulo: 'Saldo', clase: 'num', render: (c) => (saldos[c.id] ? h('span', { class: 'txt-alerta' }, dinero(saldos[c.id])) : '—') } : null,
  ].filter(Boolean);

  return h('div', { class: 'pagina' },
    cabecera(t.clientes, `${s.clientes.length} registrados`,
      usuario.rol !== 'profesional' ? h('button', { class: 'btn', type: 'button', onclick: () => formCliente(ctx) }, `+ Nuevo ${t.cliente.toLowerCase()}`) : null),
    h('div', { class: 'tarjeta' },
      h('div', { class: 'buscador' }, buscar),
      h('p', { class: 'sub' }, `${filas.length} resultado(s)`),
      tabla(cols, filas.slice(0, 200), { vacio: 'No se encontraron registros' })));
}

export function formCliente(ctx, existente = null, alGuardar) {
  const { s } = ctx;
  const t = txt(s);
  const g = giro(s);
  const c = existente ? { ...existente } : { tipoId: 'cedula', identificacion: '', nombre: '', telefono: '', email: '', direccion: '', notas: '' };
  const selTipo = select(TIPOS_ID, c.tipoId);
  const inId = h('input', { value: c.identificacion, inputmode: 'numeric', maxlength: 20, required: true, autocomplete: 'off' });
  const inNom = h('input', { value: c.nombre, maxlength: 120, required: true, autocomplete: 'off' });
  const inTel = h('input', { value: c.telefono, inputmode: 'tel', maxlength: 10, placeholder: '09XXXXXXXX', required: true });
  const inMail = h('input', { value: c.email, type: 'email', maxlength: 120 });
  const inDir = h('input', { value: c.direccion, maxlength: 200 });
  const inNotas = h('textarea', { rows: 2, maxlength: 400 }, c.notas || '');
  const estadoId = h('small', { class: 'ayuda', 'aria-live': 'polite' });
  const errores = h('ul', { class: 'errores', role: 'alert' });

  const revisarId = () => {
    const v = inId.value.trim();
    if (!v) { estadoId.textContent = 'Cédula: 10 dígitos · RUC: 13 dígitos'; inId.removeAttribute('aria-invalid'); return; }
    const ok = validarIdentificacion(selTipo.value, v);
    estadoId.textContent = ok ? '✓ Dígito verificador correcto' : selTipo.value === 'pasaporte' ? 'Pasaporte: 5 a 20 letras o números' : '✕ Número inválido (revisa el dígito verificador)';
    inId.setAttribute('aria-invalid', ok ? 'false' : 'true');
  };
  inId.addEventListener('input', revisarId); selTipo.addEventListener('change', revisarId); revisarId();

  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const d = { tipoId: selTipo.value, identificacion: inId.value.trim(), nombre: inNom.value.trim().replace(/\s+/g, ' '), telefono: inTel.value.trim(), email: inMail.value.trim(), direccion: inDir.value.trim(), notas: inNotas.value.trim() };
      const errs = [];
      if (!validarIdentificacion(d.tipoId, d.identificacion) || d.identificacion === CONSUMIDOR_FINAL) errs.push('La identificación no es válida.');
      if (s.clientes.some((x) => x.identificacion === d.identificacion && x.id !== c.id)) errs.push('Ya existe un registro con esa identificación.');
      if (d.nombre.length < 3) errs.push('Escribe el nombre completo.');
      if (!/^09\d{8}$/.test(d.telefono)) errs.push('El celular debe tener 10 dígitos y empezar con 09.');
      if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) errs.push('El correo no es válido.');
      errores.replaceChildren(...errs.map((x) => h('li', {}, x)));
      if (errs.length) return;
      m.cerrar();
      let nuevo = null;
      ctx.actualizar((st) => {
        if (existente) Object.assign(st.clientes.find((x) => x.id === c.id), d);
        else {
          nuevo = { id: nuevoId(st, 'c'), ...d, creado: hoyISO() };
          if (g.features.mascotas) nuevo.mascotas = [];
          if (g.features.preferencias) nuevo.preferencias = [];
          st.clientes.push(nuevo);
        }
      });
      toast(existente ? 'Datos actualizados' : `${t.cliente} registrado`);
      if (nuevo) (alGuardar ? alGuardar(nuevo) : ctx.nav(`#/clientes/${nuevo.id}`));
    },
  },
  h('div', { class: 'fila-2' }, campo('Tipo de identificación', selTipo), h('div', {}, campo('Número', inId), estadoId)),
  campo('Nombre completo', inNom),
  h('div', { class: 'fila-2' }, campo('Celular', inTel), campo('Correo (opcional)', inMail)),
  campo('Dirección', inDir),
  campo('Notas internas', inNotas),
  errores,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Guardar')));
  const m = modal(existente ? `Editar ${t.cliente.toLowerCase()}` : `Nuevo ${t.cliente.toLowerCase()}`, form, { ancho: '620px' });
}

function formMascota(ctx, cli, existente = null) {
  const g = giro(ctx.s);
  const ms = existente ? { ...existente } : { nombre: '', especie: 'Perro', raza: '', edad: 1, peso: 5 };
  const inNom = h('input', { value: ms.nombre, maxlength: 40, required: true });
  const selEsp = select(g.especies, ms.especie);
  const inRaza = h('input', { value: ms.raza, maxlength: 40, list: 'razas-dl' });
  const dl = h('datalist', { id: 'razas-dl' });
  const llenarRazas = () => dl.replaceChildren(...(g.razas[selEsp.value] || []).map((r) => h('option', { value: r })));
  selEsp.addEventListener('change', llenarRazas); llenarRazas();
  const inEdad = h('input', { type: 'number', min: 0, max: 30, step: 1, value: ms.edad });
  const inPeso = h('input', { type: 'number', min: 0.1, max: 120, step: 0.1, value: ms.peso });
  const errores = h('ul', { class: 'errores', role: 'alert' });
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const d = { nombre: inNom.value.trim(), especie: selEsp.value, raza: inRaza.value.trim() || 'Mestizo', edad: Number(inEdad.value), peso: Number(inPeso.value) };
      const errs = [];
      if (d.nombre.length < 2) errs.push('Escribe el nombre de la mascota.');
      if (!Number.isInteger(d.edad) || d.edad < 0 || d.edad > 30) errs.push('La edad debe estar entre 0 y 30 años.');
      if (!(d.peso > 0 && d.peso <= 120)) errs.push('El peso debe estar entre 0,1 y 120 kg.');
      errores.replaceChildren(...errs.map((x) => h('li', {}, x)));
      if (errs.length) return;
      m.cerrar();
      ctx.actualizar((st) => {
        const c = st.clientes.find((x) => x.id === cli.id);
        if (existente) Object.assign(c.mascotas.find((x) => x.id === existente.id), d);
        else c.mascotas.push({ id: nuevoId(st, 'm'), ...d, vacunas: [] });
      });
      toast('Mascota guardada');
    },
  }, campo('Nombre', inNom), h('div', { class: 'fila-2' }, campo('Especie', selEsp), campo('Raza', inRaza)), dl,
  h('div', { class: 'fila-2' }, campo('Edad (años)', inEdad), campo('Peso (kg)', inPeso)), errores,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Guardar')));
  const m = modal(existente ? 'Editar mascota' : 'Nueva mascota', form, { ancho: '480px' });
}

function formVacuna(ctx, cli, ms) {
  const g = giro(ctx.s);
  const selV = select(g.vacunas, g.vacunas[0]);
  const inF = h('input', { type: 'date', value: hoyISO() });
  const inP = h('input', { type: 'date', value: addDays(hoyISO(), 365) });
  inF.addEventListener('change', () => { if (esFechaValida(inF.value)) inP.value = addDays(inF.value, 365); });
  const err = h('p', { class: 'error', role: 'alert' });
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!esFechaValida(inF.value) || !esFechaValida(inP.value) || inP.value <= inF.value) { err.textContent = 'Revisa las fechas: la próxima dosis debe ser posterior a la aplicación.'; return; }
      if (inF.value > hoyISO()) { err.textContent = 'La fecha de aplicación no puede ser futura.'; return; }
      m.cerrar();
      ctx.actualizar((st) => {
        st.clientes.find((x) => x.id === cli.id).mascotas.find((x) => x.id === ms.id).vacunas.push({ id: nuevoId(st, 'v'), nombre: selV.value, fecha: inF.value, proxima: inP.value });
      });
      toast('Vacuna registrada');
    },
  }, campo('Vacuna', selV), h('div', { class: 'fila-2' }, campo('Aplicada el', inF), campo('Próxima dosis', inP)), err,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Registrar')));
  const m = modal(`Registrar vacuna · ${ms.nombre}`, form, { ancho: '460px' });
}

function detalle(ctx, id) {
  const { s, usuario } = ctx;
  const t = txt(s);
  const g = giro(s);
  const cli = s.clientes.find((x) => x.id === id);
  if (!cli) return h('div', { class: 'pagina' }, h('p', {}, 'Registro no encontrado. '), h('a', { href: '#/clientes' }, 'Volver'));
  const esPro = usuario.rol === 'profesional';
  const hoy = hoyISO();
  const citas = s.citas.filter((c) => c.clienteId === id && (!esPro || c.profesionalId === usuario.profesionalId)).sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  const atendidas = citas.filter((c) => c.estado === 'atendida');
  const proximas = citas.filter((c) => c.fecha >= hoy && ['agendada', 'confirmada'].includes(c.estado)).reverse();
  const facturas = s.facturas.filter((f) => f.clienteId === id).sort((a, b) => b.secuencial - a.secuencial);
  const saldoTotal = facturas.reduce((a, f) => a + saldo(f), 0);
  const noAsistio = citas.filter((c) => c.estado === 'no_asistio').length;

  const eliminar = async () => {
    if (citas.length || facturas.length) { toast('No se puede eliminar: tiene citas o facturas registradas.', 'error'); return; }
    if (!(await confirmar('Eliminar registro', `¿Eliminar a ${cli.nombre}? Esta acción no se puede deshacer.`, 'Eliminar', true))) return;
    ctx.actualizar((st) => { st.clientes = st.clientes.filter((x) => x.id !== id); });
    toast('Registro eliminado'); ctx.nav('#/clientes');
  };

  // Mascotas y vacunas
  const bloqueMascotas = g.features.mascotas ? h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' }, h('h2', {}, 'Mascotas'), !esPro ? h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => formMascota(ctx, cli) }, '+ Mascota') : null),
    cli.mascotas.length ? h('div', { class: 'mascotas' }, cli.mascotas.map((ms) => h('article', { class: 'mascota' },
      h('div', { class: 'tarjeta-cab' },
        h('h3', {}, `${ms.nombre}`, h('span', { class: 'sub' }, ` · ${ms.especie}, ${ms.raza}`)),
        h('div', { class: 'pag-acc' },
          !esPro ? h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => formMascota(ctx, cli, ms) }, 'Editar') : null,
          h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => formVacuna(ctx, cli, ms) }, '+ Vacuna'))),
      h('p', { class: 'sub' }, `${ms.edad} años · ${ms.peso} kg`),
      ms.vacunas.length ? tabla([
        { titulo: 'Vacuna', campo: 'nombre' },
        { titulo: 'Aplicada', render: (v) => fechaCorta(v.fecha) },
        { titulo: 'Próxima', render: (v) => h('span', {}, fechaCorta(v.proxima), ' ', v.proxima < hoy ? badge('Vencida', 'st-noasistio') : v.proxima <= addDays(hoy, 30) ? badge('Pronto', 'st-agendada') : null) },
      ], [...ms.vacunas].sort((a, b) => b.fecha.localeCompare(a.fecha)), { clase: 'tabla-mini' }) : h('p', { class: 'sub' }, 'Sin vacunas registradas.'))))
      : h('p', { class: 'sub' }, 'Aún no tiene mascotas registradas.')) : null;

  // Preferencias (peluquería/spa)
  let bloquePref = null;
  if (g.features.preferencias) {
    const inPref = h('input', { maxlength: 100, placeholder: 'Ej.: prefiere atención temprano', 'aria-label': 'Nueva preferencia' });
    bloquePref = h('section', { class: 'tarjeta' }, h('h2', {}, 'Preferencias'),
      cli.preferencias.length ? h('ul', { class: 'chips' }, cli.preferencias.map((p, i) => h('li', {}, p,
        !esPro ? h('button', { type: 'button', class: 'chip-x', 'aria-label': `Quitar ${p}`, onclick: () => ctx.actualizar((st) => { st.clientes.find((x) => x.id === id).preferencias.splice(i, 1); }) }, '✕') : null)))
        : h('p', { class: 'sub' }, 'Sin preferencias registradas.'),
      h('form', { class: 'fila-inline', novalidate: true, onsubmit: (e) => {
        e.preventDefault(); const v = inPref.value.trim(); if (v.length < 3) return;
        ctx.actualizar((st) => { st.clientes.find((x) => x.id === id).preferencias.push(v); }); toast('Preferencia agregada');
      } }, inPref, h('button', { class: 'btn btn-sec btn-sm', type: 'submit' }, 'Agregar')));
  }

  const historial = h('section', { class: 'tarjeta' }, h('h2', {}, t.historial),
    atendidas.length ? h('ol', { class: 'timeline' }, atendidas.map((c) => {
      const ms = (cli.mascotas || []).find((x) => x.id === c.mascotaId);
      return h('li', {},
        h('div', { class: 'tl-cab' }, h('strong', {}, fechaCorta(c.fecha)), h('span', {}, ` · ${servicio(s, c.servicioId)?.nombre}`), ms ? h('span', { class: 'sub' }, ` · ${ms.nombre}`) : null,
          c.pieza ? badge(`Pieza ${c.pieza}`, 'st-confirmada') : null),
        h('div', { class: 'sub' }, profesional(s, c.profesionalId)?.nombre),
        c.notasAtencion ? h('p', { class: 'tl-nota' }, c.notasAtencion) : null);
    })) : h('p', { class: 'sub' }, 'Sin atenciones registradas.'));

  return h('div', { class: 'pagina' },
    h('nav', { class: 'migas', 'aria-label': 'Ruta' }, h('a', { href: '#/clientes' }, t.clientes), ' / ', cli.nombre),
    cabecera(cli.nombre, `${cli.tipoId === 'ruc' ? 'RUC' : cli.tipoId === 'pasaporte' ? 'Pasaporte' : 'C.I.'} ${cli.identificacion}`,
      !esPro ? h('button', { class: 'btn', type: 'button', onclick: () => ctx.nav(`#/agenda?nueva=1&cliente=${cli.id}`) }, '+ Agendar cita') : null,
      !esPro ? h('button', { class: 'btn btn-sec', type: 'button', onclick: () => formCliente(ctx, cli) }, 'Editar') : null,
      usuario.rol === 'admin' ? h('button', { class: 'btn btn-sec', type: 'button', onclick: eliminar }, 'Eliminar') : null),
    h('section', { class: 'kpis' },
      h('div', { class: 'kpi' }, h('span', { class: 'kpi-tit' }, 'Contacto'), h('strong', { class: 'kpi-txt' }, cli.telefono), h('span', { class: 'kpi-det' }, cli.email || 'Sin correo')),
      h('div', { class: 'kpi' }, h('span', { class: 'kpi-tit' }, 'Atenciones'), h('strong', { class: 'kpi-val' }, String(atendidas.length)), h('span', { class: 'kpi-det' }, `${noAsistio} inasistencia(s)`)),
      h('div', { class: 'kpi' }, h('span', { class: 'kpi-tit' }, 'Próxima cita'), h('strong', { class: 'kpi-txt' }, proximas[0] ? `${fechaCorta(proximas[0].fecha)} ${proximas[0].hora}` : '—'), h('span', { class: 'kpi-det' }, proximas[0] ? servicio(s, proximas[0].servicioId)?.nombre : 'Sin citas pendientes')),
      !esPro ? h('div', { class: `kpi ${saldoTotal > 0 ? 'kpi-alerta' : ''}` }, h('span', { class: 'kpi-tit' }, 'Saldo por cobrar'), h('strong', { class: 'kpi-val' }, dinero(saldoTotal)), h('span', { class: 'kpi-det' }, `${facturas.length} factura(s)`)) : null),
    cli.direccion || cli.notas ? h('section', { class: 'tarjeta' }, h('dl', { class: 'dl' },
      cli.direccion ? [h('dt', {}, 'Dirección'), h('dd', {}, cli.direccion)] : null,
      cli.notas ? [h('dt', {}, 'Notas'), h('dd', {}, cli.notas)] : null)) : null,
    bloqueMascotas, bloquePref,
    h('div', { class: 'grid-2' }, historial,
      h('section', { class: 'tarjeta' }, h('h2', {}, 'Citas'),
        tabla([
          { titulo: 'Fecha', render: (c) => h('a', { href: `#/agenda?fecha=${c.fecha}&cita=${c.id}` }, `${fechaCorta(c.fecha)} ${c.hora}`) },
          { titulo: 'Servicio', render: (c) => servicio(s, c.servicioId)?.nombre },
          { titulo: 'Estado', render: (c) => badge(ESTADOS[c.estado].etiqueta, ESTADOS[c.estado].clase) },
        ], citas.slice(0, 15), { clase: 'tabla-mini', vacio: 'Sin citas' }),
        !esPro && facturas.length ? [h('h3', { class: 'mt' }, 'Facturas'), tabla([
          { titulo: 'Número', render: (f) => h('a', { href: `#/facturas/${f.id}` }, f.numero) },
          { titulo: 'Fecha', render: (f) => fechaCorta(f.fecha) },
          { titulo: 'Total', clase: 'num', render: (f) => dinero(f.totales.total) },
          { titulo: 'Estado', render: (f) => (f.estado === 'anulada' ? badge('Anulada', 'st-cancelada') : saldo(f) > 0 ? badge(`Saldo ${dinero(saldo(f))}`, 'st-noasistio') : badge('Pagada', 'st-atendida')) },
        ], facturas.slice(0, 10), { clase: 'tabla-mini' })] : null)));
}
