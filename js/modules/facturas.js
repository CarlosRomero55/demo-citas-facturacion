// Facturación simulada: emisión desde cita o venta directa, clave de acceso, RIDE y nota de crédito.
import { h, cabecera, tabla, campo, select, modal, toast, dinero, badge } from '../ui.js';
import { FORMAS_PAGO, FORMAS_CORTAS, CONSUMIDOR_FINAL, claveAcceso, numeroComprobante, calcularTotales, round2 } from '../sri.js';
import { hoyISO, ahoraHHMM, addDays, fechaCorta, esFechaValida } from '../fechas.js';
import { txt, cliente, servicio, profesional, facturaVigente, pagado, saldo, registrarMovimiento, MAX_CONSUMIDOR_FINAL, etiquetaCliente } from '../dominio.js';
import { nuevoId } from '../store.js';
import { ride, imprimir } from './ride.js';
import { formCliente } from './clientes.js';

export function render(ctx) {
  const [sub] = ctx.resto;
  if (sub === 'nueva') return nueva(ctx);
  if (sub) return detalle(ctx, sub);
  return lista(ctx);
}

function lista(ctx) {
  const { s, params } = ctx;
  const hoy = hoyISO();
  const desde = esFechaValida(params.get('desde') || '') ? params.get('desde') : hoy.slice(0, 8) + '01';
  const hasta = esFechaValida(params.get('hasta') || '') ? params.get('hasta') : hoy;
  const estado = params.get('estado') || 'todas';
  const q = (params.get('q') || '').toLowerCase();
  const filas = s.facturas.filter((f) => f.fecha >= desde && f.fecha <= hasta
    && (estado === 'todas' || (estado === 'anulada' ? f.estado === 'anulada' : estado === 'credito' ? saldo(f) > 0 : f.estado === 'emitida'))
    && (!q || f.numero.includes(q) || f.comprador.nombre.toLowerCase().includes(q) || f.comprador.identificacion.includes(q)))
    .sort((a, b) => b.secuencial - a.secuencial);
  const vig = filas.filter((f) => f.estado === 'emitida');
  const total = round2(vig.reduce((a, f) => a + f.totales.total, 0));
  const iva = round2(vig.reduce((a, f) => a + f.totales.iva, 0));

  const pendientes = s.citas.filter((c) => c.estado === 'atendida' && !facturaVigente(s, c)).sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));

  const inDesde = h('input', { type: 'date', value: desde, 'aria-label': 'Desde' });
  const inHasta = h('input', { type: 'date', value: hasta, 'aria-label': 'Hasta' });
  const selEst = select([['todas', 'Todas'], ['emitida', 'Emitidas'], ['credito', 'Con saldo'], ['anulada', 'Anuladas']], estado, { 'aria-label': 'Estado' });
  const inQ = h('input', { type: 'search', value: params.get('q') || '', placeholder: 'Número, cliente o identificación', 'aria-label': 'Buscar factura' });
  const filtrar = (e) => { e.preventDefault(); ctx.nav(`#/facturas?${new URLSearchParams({ desde: inDesde.value, hasta: inHasta.value, estado: selEst.value, q: inQ.value })}`); };

  return h('div', { class: 'pagina' },
    cabecera('Facturación', `Comprobantes simulados · Serie ${s.negocio.establecimiento}-${s.negocio.puntoEmision} · Próxima: ${numeroComprobante(s.negocio.establecimiento, s.negocio.puntoEmision, s.secuenciales.factura + 1)}`,
      h('button', { class: 'btn', type: 'button', onclick: () => ctx.nav('#/facturas/nueva') }, '+ Venta directa')),
    pendientes.length ? h('section', { class: 'tarjeta' },
      h('h2', {}, `Citas atendidas por facturar (${pendientes.length})`),
      tabla([
        { titulo: 'Fecha', render: (c) => `${fechaCorta(c.fecha)} ${c.hora}` },
        { titulo: txt(s).cliente, render: (c) => etiquetaCliente(s, c, cliente(s, c.clienteId)) },
        { titulo: 'Servicio', render: (c) => servicio(s, c.servicioId)?.nombre },
        { titulo: '', render: (c) => h('button', { class: 'btn btn-sm', type: 'button', onclick: () => ctx.nav(`#/facturas/nueva?cita=${c.id}`) }, 'Facturar') },
      ], pendientes.slice(0, 6), { clase: 'tabla-mini' })) : null,
    h('section', { class: 'tarjeta' },
      h('form', { class: 'filtros', onsubmit: filtrar }, inDesde, inHasta, selEst, inQ, h('button', { class: 'btn btn-sec', type: 'submit' }, 'Filtrar')),
      h('p', { class: 'sub' }, `${filas.length} comprobante(s) · Total vigente ${dinero(total)} · IVA ${dinero(iva)}`),
      tabla([
        { titulo: 'Número', render: (f) => h('a', { href: `#/facturas/${f.id}` }, f.numero) },
        { titulo: 'Fecha', render: (f) => `${fechaCorta(f.fecha)} ${f.hora}` },
        { titulo: 'Comprador', render: (f) => f.comprador.nombre },
        { titulo: 'Forma', render: (f) => (f.credito ? 'Crédito' : FORMAS_CORTAS[f.formaPago]) },
        { titulo: 'Total', clase: 'num', render: (f) => dinero(f.totales.total) },
        { titulo: 'Estado', render: (f) => (f.estado === 'anulada' ? badge('Anulada (NC)', 'st-cancelada') : saldo(f) > 0 ? badge(`Saldo ${dinero(saldo(f))}`, 'st-noasistio') : badge('Emitida', 'st-atendida')) },
      ], filas.slice(0, 150), { vacio: 'No hay facturas en ese rango' }),
      filas.length > 150 ? h('p', { class: 'sub' }, 'Se muestran las 150 más recientes; ajusta el filtro para ver más.') : null));
}

function nueva(ctx) {
  const { s, params, usuario } = ctx;
  const t = txt(s);
  const citaId = params.get('cita');
  const cita = citaId ? s.citas.find((c) => c.id === citaId) : null;
  if (citaId && !cita) return aviso(ctx, 'La cita no existe.');
  if (cita && cita.estado !== 'atendida') return aviso(ctx, 'Solo se pueden facturar citas en estado "Atendida".');
  if (cita && facturaVigente(s, cita)) return aviso(ctx, `Esta cita ya fue facturada (${facturaVigente(s, cita).numero}). No se puede facturar dos veces.`, `#/facturas/${cita.facturaId}`);

  const activos = s.servicios.filter((x) => x.activo);
  let items = cita
    ? [{ servicioId: cita.servicioId, cantidad: 1, descuento: 0 }]
    : [{ servicioId: activos[0].id, cantidad: 1, descuento: 0 }];

  // Comprador
  const selTipoComp = select([['cliente', `${t.cliente} registrado`], ['consumidor', 'Consumidor final']], 'cliente', { 'aria-label': 'Tipo de comprador' });
  const buscar = h('input', { type: 'search', placeholder: 'Buscar por nombre o identificación', 'aria-label': `Buscar ${t.cliente.toLowerCase()}` });
  const selCli = h('select', { 'aria-label': t.cliente });
  const clientesOrd = [...s.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre));
  let clienteSel = cita ? cita.clienteId : '';
  const llenarCli = () => {
    const q = buscar.value.trim().toLowerCase();
    const l = clientesOrd.filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.identificacion.includes(q)).slice(0, 80);
    selCli.replaceChildren(h('option', { value: '' }, '— Selecciona —'), ...l.map((x) => { const o = h('option', { value: x.id }, `${x.nombre} · ${x.identificacion}`); if (x.id === clienteSel) o.selected = true; return o; }));
  };
  buscar.addEventListener('input', () => { llenarCli(); if (selCli.options.length === 2) { selCli.selectedIndex = 1; clienteSel = selCli.value; recalcular(); } });
  selCli.addEventListener('change', () => { clienteSel = selCli.value; recalcular(); });
  llenarCli();
  const btnNuevoCli = h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => formCliente(ctx, null, (c) => { ctx.nav(`#/facturas/nueva?${new URLSearchParams({ ...(citaId ? { cita: citaId } : {}), cliente: c.id })}`); }) }, `+ Nuevo ${t.cliente.toLowerCase()}`);
  if (params.get('cliente')) clienteSel = params.get('cliente'), llenarCli();
  const zonaCli = h('div', { class: 'fila-2' }, campo('Buscar', buscar), campo(t.cliente, selCli));
  selTipoComp.addEventListener('change', () => { zonaCli.hidden = selTipoComp.value === 'consumidor'; btnNuevoCli.hidden = zonaCli.hidden; recalcular(); });

  // Ítems
  const cuerpoItems = h('tbody');
  const dibujarItems = () => {
    cuerpoItems.replaceChildren(...items.map((it, i) => {
      const sv = servicio(s, it.servicioId);
      const selS = select(s.servicios.filter((x) => x.activo || x.id === it.servicioId).map((x) => [x.id, x.nombre]), it.servicioId, { 'aria-label': `Servicio línea ${i + 1}`, disabled: !!cita && i === 0 });
      selS.addEventListener('change', () => { it.servicioId = selS.value; it.descuento = 0; dibujarItems(); recalcular(); });
      const inCant = h('input', { type: 'number', min: 1, max: 99, step: 1, value: it.cantidad, 'aria-label': `Cantidad línea ${i + 1}`, class: 'in-num' });
      inCant.addEventListener('input', () => { it.cantidad = Number(inCant.value); recalcular(); });
      const inDesc = h('input', { type: 'number', min: 0, step: 0.01, value: it.descuento, 'aria-label': `Descuento línea ${i + 1}`, class: 'in-num' });
      inDesc.addEventListener('input', () => { it.descuento = Number(inDesc.value); recalcular(); });
      return h('tr', {},
        h('td', { 'data-label': 'Servicio' }, selS),
        h('td', { 'data-label': 'Cant.' }, inCant),
        h('td', { class: 'num', 'data-label': 'P. unit.' }, dinero(sv.precio)),
        h('td', { 'data-label': 'Desc. $' }, inDesc),
        h('td', { class: 'num', 'data-label': 'IVA' }, sv.iva > 0 ? `${s.config.tarifaIva} %` : '0 %'),
        h('td', { 'data-label': '' }, items.length > 1 && !(cita && i === 0) ? h('button', { class: 'btn-icono', type: 'button', 'aria-label': `Quitar línea ${i + 1}`, onclick: () => { items.splice(i, 1); dibujarItems(); recalcular(); } }, '✕') : null));
    }));
  };

  // Pago
  const selForma = select([...Object.entries(FORMAS_PAGO).map(([k, v]) => [k, `${k} · ${v}`]), ['CR', 'Crédito (cuenta por cobrar)']], '01', { 'aria-label': 'Forma de pago' });
  const selPlazo = select([[15, '15 días'], [30, '30 días'], [45, '45 días'], [60, '60 días']], 30, { 'aria-label': 'Plazo' });
  const zonaPlazo = campo('Plazo del crédito', selPlazo);
  zonaPlazo.hidden = true;
  const inEfectivo = h('input', { type: 'number', min: 0, step: 0.01, placeholder: '0,00' });
  const vuelto = h('output', { class: 'vuelto' });
  const zonaEf = h('div', { class: 'fila-2' }, campo('Recibido en efectivo (opcional)', inEfectivo), h('div', { class: 'campo' }, h('span', { class: 'lbl' }, 'Vuelto'), vuelto));
  selForma.addEventListener('change', () => { zonaPlazo.hidden = selForma.value !== 'CR'; zonaEf.hidden = selForma.value !== '01'; recalcular(); });
  inEfectivo.addEventListener('input', () => recalcular());

  const resumen = h('table', { class: 'tot-tabla' });
  const errores = h('ul', { class: 'errores', role: 'alert' });
  const avisoCaja = s.caja.abierta ? null : h('div', { class: 'aviso aviso-alerta' }, 'La caja está cerrada: solo puedes emitir facturas a crédito. ', h('a', { href: '#/caja' }, 'Abrir caja'));

  const lineas = () => items.map((it) => {
    const sv = servicio(s, it.servicioId);
    return { servicioId: sv.id, descripcion: sv.nombre, cantidad: it.cantidad, precio: sv.precio, descuento: round2(it.descuento || 0), iva: sv.iva };
  });
  const validar = () => {
    const errs = [];
    const ls = lineas();
    if (!ls.length) errs.push('Agrega al menos un servicio.');
    ls.forEach((l, i) => {
      if (!Number.isInteger(l.cantidad) || l.cantidad < 1 || l.cantidad > 99) errs.push(`Línea ${i + 1}: cantidad entre 1 y 99.`);
      if (!(l.descuento >= 0) || l.descuento > l.cantidad * l.precio) errs.push(`Línea ${i + 1}: el descuento no puede superar el valor de la línea.`);
    });
    const tot = calcularTotales(ls, s.config.tarifaIva);
    const consumidor = selTipoComp.value === 'consumidor';
    if (!consumidor && !cliente(s, clienteSel)) errs.push(`Selecciona el ${t.cliente.toLowerCase()} o usa consumidor final.`);
    if (consumidor && tot.total > MAX_CONSUMIDOR_FINAL) errs.push(`A consumidor final solo se puede facturar hasta ${dinero(MAX_CONSUMIDOR_FINAL)}. Registra los datos del comprador.`);
    if (consumidor && selForma.value === 'CR') errs.push('Las ventas a crédito requieren un comprador identificado.');
    if (selForma.value !== 'CR' && !s.caja.abierta) errs.push('Abre la caja para registrar cobros de contado.');
    if (selForma.value === '01' && inEfectivo.value && Number(inEfectivo.value) < tot.total) errs.push('El efectivo recibido es menor al total.');
    if (tot.total <= 0) errs.push('El total debe ser mayor a cero.');
    return { errs, tot, ls, consumidor };
  };
  const recalcular = () => {
    const { tot } = validar();
    const fila = (k, v, c) => h('tr', { class: c || '' }, h('th', { scope: 'row' }, k), h('td', { class: 'num' }, dinero(v)));
    resumen.replaceChildren(h('tbody', {}, fila(`Subtotal ${s.config.tarifaIva} %`, tot.subtotalIva), fila('Subtotal 0 %', tot.subtotal0), fila('Descuento', tot.descuento),
      fila(`IVA ${s.config.tarifaIva} %`, tot.iva), fila('Total', tot.total, 'fuerte')));
    const r = Number(inEfectivo.value);
    vuelto.textContent = r && r >= tot.total ? dinero(round2(r - tot.total)) : '—';
  };

  let emitiendo = false;
  const emitir = (e) => {
    e.preventDefault();
    if (emitiendo) return;
    const { errs, tot, ls, consumidor } = validar();
    errores.replaceChildren(...errs.map((x) => h('li', {}, x)));
    if (errs.length) { errores.scrollIntoView({ block: 'center' }); return; }
    emitiendo = true;
    let nuevaId;
    try {
      nuevaId = ctx.actualizar((st) => {
        if (citaId) {
          const c = st.citas.find((x) => x.id === citaId);
          if (c.facturaId && st.facturas.find((f) => f.id === c.facturaId)?.estado === 'emitida') throw new Error('La cita ya fue facturada.');
        }
        const cli = consumidor ? null : st.clientes.find((x) => x.id === clienteSel);
        const sec = ++st.secuenciales.factura;
        const fecha = hoyISO();
        const credito = selForma.value === 'CR';
        const f = {
          id: nuevoId(st, 'f'), secuencial: sec, numero: numeroComprobante(st.negocio.establecimiento, st.negocio.puntoEmision, sec),
          claveAcceso: claveAcceso({ fecha, ruc: st.negocio.ruc, ambiente: st.negocio.ambiente, establecimiento: st.negocio.establecimiento, puntoEmision: st.negocio.puntoEmision, secuencial: sec, codigoNumerico: codigoNumerico() }),
          fecha, hora: ahoraHHMM(), clienteId: cli?.id || (cita ? cita.clienteId : null), citaId: citaId || null, profesionalId: cita?.profesionalId || null,
          comprador: cli ? { tipoId: cli.tipoId, identificacion: cli.identificacion, nombre: cli.nombre, direccion: cli.direccion, email: cli.email, telefono: cli.telefono }
            : { tipoId: 'consumidor', identificacion: CONSUMIDOR_FINAL, nombre: 'CONSUMIDOR FINAL', direccion: '', email: '', telefono: '' },
          items: ls, totales: tot, tarifaIva: st.config.tarifaIva,
          formaPago: credito ? '20' : selForma.value, credito, plazoDias: credito ? Number(selPlazo.value) : 0, vencimiento: credito ? addDays(fecha, Number(selPlazo.value)) : null,
          abonos: [], estado: 'emitida', notaCreditoId: null, usuario: usuario.usuario,
        };
        if (!credito) {
          registrarMovimiento(st, { tipo: 'ingreso', categoria: 'Cobro factura', concepto: `Factura ${f.numero}`, monto: tot.total, forma: f.formaPago, facturaId: f.id }, usuario);
          f.cajaId = st.caja.abierta.id;
        }
        st.facturas.push(f);
        if (citaId) st.citas.find((x) => x.id === citaId).facturaId = f.id;
        return f.id;
      });
    } catch (err) {
      emitiendo = false; toast(err.message, 'error'); return;
    }
    toast('Factura emitida (simulada)');
    ctx.nav(`#/facturas/${nuevaId}`);
  };

  dibujarItems();
  const form = h('form', { class: 'pagina', novalidate: true, onsubmit: emitir },
    h('nav', { class: 'migas', 'aria-label': 'Ruta' }, h('a', { href: '#/facturas' }, 'Facturación'), ' / Nueva'),
    cabecera(cita ? 'Facturar cita atendida' : 'Venta directa', `Se emitirá ${numeroComprobante(s.negocio.establecimiento, s.negocio.puntoEmision, s.secuenciales.factura + 1)} · ${hoyISO()}`),
    avisoCaja,
    cita ? h('div', { class: 'aviso' }, `Cita del ${fechaCorta(cita.fecha)} ${cita.hora} · ${etiquetaCliente(s, cita, cliente(s, cita.clienteId))} · ${profesional(s, cita.profesionalId)?.nombre}`) : null,
    h('section', { class: 'tarjeta' }, h('div', { class: 'tarjeta-cab' }, h('h2', {}, 'Comprador'), btnNuevoCli), campo('Facturar a', selTipoComp), zonaCli),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', {}, 'Detalle'),
        h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => { items.push({ servicioId: activos[0].id, cantidad: 1, descuento: 0 }); dibujarItems(); recalcular(); } }, '+ Agregar servicio')),
      h('div', { class: 'tabla-cont' }, h('table', { class: 'tabla tabla-items' },
        h('thead', {}, h('tr', {}, ['Servicio', 'Cant.', 'P. unit.', 'Desc. $', 'IVA', ''].map((x) => h('th', { scope: 'col' }, x)))), cuerpoItems))),
    h('div', { class: 'grid-2' },
      h('section', { class: 'tarjeta' }, h('h2', {}, 'Pago'), campo('Forma de pago (código SRI)', selForma), zonaPlazo, zonaEf),
      h('section', { class: 'tarjeta' }, h('h2', {}, 'Totales'), resumen, errores,
        h('div', { class: 'acciones' }, h('a', { class: 'btn btn-sec', href: '#/facturas' }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Emitir factura')))));
  recalcular();
  return form;
}

function codigoNumerico() {
  const a = new Uint32Array(1); crypto.getRandomValues(a);
  return 10000000 + (a[0] % 90000000);
}

function aviso(ctx, msg, enlace) {
  return h('div', { class: 'pagina' }, h('div', { class: 'aviso aviso-alerta' }, msg, ' ', enlace ? h('a', { href: enlace }, 'Ver factura') : null),
    h('p', {}, h('a', { href: '#/facturas' }, '← Volver a facturación')));
}

function detalle(ctx, id) {
  const { s, usuario } = ctx;
  const f = s.facturas.find((x) => x.id === id);
  if (!f) return aviso(ctx, 'Factura no encontrada.');
  const nc = f.notaCreditoId ? s.notasCredito.find((x) => x.id === f.notaCreditoId) : null;
  const conPro = { ...f, profesionalNombre: f.profesionalId ? profesional(s, f.profesionalId)?.nombre : null };
  const nodoRide = ride(s, conPro);
  const nodoNC = nc ? ride(s, nc, { tipo: 'nc', factura: conPro }) : null;

  return h('div', { class: 'pagina' },
    h('nav', { class: 'migas', 'aria-label': 'Ruta' }, h('a', { href: '#/facturas' }, 'Facturación'), ' / ', f.numero),
    cabecera(`Factura ${f.numero}`, `${fechaCorta(f.fecha)} ${f.hora} · ${f.comprador.nombre}`,
      h('button', { class: 'btn', type: 'button', onclick: () => imprimir(nodoRide) }, 'Imprimir RIDE'),
      nc ? h('button', { class: 'btn btn-sec', type: 'button', onclick: () => imprimir(nodoNC) }, 'Imprimir nota de crédito') : null,
      f.estado === 'emitida' && usuario.rol !== 'profesional' ? h('button', { class: 'btn btn-sec', type: 'button', onclick: () => anular(ctx, f) }, 'Anular con nota de crédito') : null),
    f.estado === 'anulada' ? h('div', { class: 'aviso aviso-alerta' }, `Factura anulada con la nota de crédito ${nc?.numero} (${fechaCorta(nc?.fecha || f.fecha)}). Motivo: ${nc?.motivo}. Las facturas no se borran: quedan como respaldo.`) : null,
    f.credito ? h('section', { class: 'tarjeta' }, h('h2', {}, 'Crédito'),
      h('p', {}, `Total ${dinero(f.totales.total)} · Abonado ${dinero(pagado(f))} · Saldo `, h('strong', {}, dinero(saldo(f))), ` · Vence ${fechaCorta(f.vencimiento)}`),
      f.abonos.length ? tabla([{ titulo: 'Fecha', render: (a) => fechaCorta(a.fecha) }, { titulo: 'Forma', render: (a) => FORMAS_CORTAS[a.forma] }, { titulo: 'Monto', clase: 'num', render: (a) => dinero(a.monto) }], f.abonos, { clase: 'tabla-mini' }) : null,
      saldo(f) > 0 ? h('a', { class: 'btn btn-sm', href: `#/cxc?abonar=${f.id}` }, 'Registrar abono') : null) : null,
    h('div', { class: 'ride-marco' }, nodoRide),
    nodoNC ? h('div', { class: 'ride-marco' }, nodoNC) : null);
}

async function anular(ctx, f) {
  const { s, usuario } = ctx;
  if (f.credito && f.abonos.length) { toast('Esta factura tiene abonos registrados; revierte los abonos antes de anularla.', 'error'); return; }
  if (!f.credito && !s.caja.abierta) { toast('Abre la caja para registrar la devolución del dinero.', 'error'); return; }
  const inMotivo = h('textarea', { rows: 2, maxlength: 200, required: true });
  const err = h('p', { class: 'error', role: 'alert' });
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const motivo = inMotivo.value.trim();
      if (motivo.length < 5) { err.textContent = 'Indica el motivo de la anulación (mínimo 5 caracteres).'; return; }
      m.cerrar();
      try {
        ctx.actualizar((st) => {
          const x = st.facturas.find((y) => y.id === f.id);
          if (x.estado !== 'emitida') throw new Error('La factura ya está anulada.');
          const sec = ++st.secuenciales.notaCredito;
          const fecha = hoyISO();
          const nc = {
            id: nuevoId(st, 'nc'), secuencial: sec, numero: numeroComprobante(st.negocio.establecimiento, st.negocio.puntoEmision, sec),
            claveAcceso: claveAcceso({ fecha, tipo: '04', ruc: st.negocio.ruc, ambiente: st.negocio.ambiente, establecimiento: st.negocio.establecimiento, puntoEmision: st.negocio.puntoEmision, secuencial: sec, codigoNumerico: codigoNumerico() }),
            fecha, hora: ahoraHHMM(), facturaId: x.id, motivo, total: x.totales.total, usuario: usuario.usuario,
          };
          if (!x.credito) registrarMovimiento(st, { tipo: 'egreso', categoria: 'Devolución', concepto: `Nota de crédito ${nc.numero}`, monto: x.totales.total, forma: x.formaPago, facturaId: x.id }, usuario);
          x.estado = 'anulada'; x.notaCreditoId = nc.id;
          st.notasCredito.push(nc);
        });
        toast('Factura anulada con nota de crédito');
      } catch (er) { toast(er.message, 'error'); }
    },
  },
  h('p', {}, `Se emitirá una nota de crédito por ${dinero(f.totales.total)} que anula la factura ${f.numero}. ${f.credito ? 'El saldo por cobrar quedará en cero.' : `Se registrará la devolución (${FORMAS_CORTAS[f.formaPago]}) en la caja abierta.`} Si la factura venía de una cita, la cita podrá facturarse de nuevo.`),
  campo('Motivo', inMotivo), err,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn btn-peligro', type: 'submit' }, 'Emitir nota de crédito')));
  const m = modal('Anular factura', form, { ancho: '520px' });
}

