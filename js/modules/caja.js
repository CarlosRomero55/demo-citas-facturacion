// Caja: apertura, ingresos automáticos, egresos manuales, cierre con arqueo por denominación e historial.
import { h, cabecera, tabla, campo, select, modal, toast, dinero, badge, confirmar, tarjetaKpi } from '../ui.js';
import { FORMAS_CORTAS, round2 } from '../sri.js';
import { hoyISO, ahoraHHMM, fechaCorta, fechaLarga } from '../fechas.js';
import { resumenCaja, DENOMINACIONES } from '../seed.js';
import { registrarMovimiento, CATEGORIAS_EGRESO } from '../dominio.js';
import { nuevoId, obtener } from '../store.js';
import { imprimir } from './ride.js';

export function render(ctx) {
  const { s } = ctx;
  const ab = s.caja.abierta;
  return h('div', { class: 'pagina' },
    cabecera('Caja', ab ? `Turno abierto el ${fechaLarga(ab.fechaApertura)} a las ${ab.horaApertura}` : 'La caja está cerrada'),
    ab ? turnoAbierto(ctx, ab) : apertura(ctx),
    historial(ctx));
}

function apertura(ctx) {
  const { s, usuario } = ctx;
  const ult = s.caja.cierres[s.caja.cierres.length - 1];
  const inMonto = h('input', { type: 'number', min: 0, max: 10000, step: 0.01, value: ult ? 50 : 0, required: true });
  const err = h('p', { class: 'error', role: 'alert' });
  return h('section', { class: 'tarjeta tarjeta-estrecha' },
    h('h2', {}, 'Abrir caja'),
    h('p', { class: 'sub' }, 'Registra el fondo de cambio con el que inicia el turno. Los cobros de contado se suman automáticamente.'),
    h('form', {
      class: 'form', novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        const v = round2(Number(inMonto.value));
        if (!(v >= 0 && v <= 10000) || inMonto.value === '') { err.textContent = 'El monto inicial debe estar entre $0 y $10.000.'; return; }
        try {
          ctx.actualizar((st) => {
            if (st.caja.abierta) throw new Error('Ya hay una caja abierta.');
            st.caja.abierta = { id: nuevoId(st, 'cj'), fechaApertura: hoyISO(), horaApertura: ahoraHHMM(), montoInicial: v, usuarioApertura: usuario.usuario, movimientos: [] };
          });
          toast('Caja abierta');
        } catch (er) { toast(er.message, 'error'); }
      },
    }, campo('Monto inicial (fondo de cambio)', inMonto, ult ? `Último cierre: ${fechaCorta(ult.fechaCierre)} con ${dinero(ult.resumen.contadoEfectivo)} contados.` : null), err,
    h('div', { class: 'acciones izq' }, h('button', { class: 'btn', type: 'submit' }, 'Abrir caja'))));
}

function turnoAbierto(ctx, ab) {
  const { s } = ctx;
  const r = resumenCaja(ab);
  const antigua = ab.fechaApertura < hoyISO();
  const movs = [...ab.movimientos].reverse();
  return h('div', { class: 'pila' },
    antigua ? h('div', { class: 'aviso aviso-alerta' }, `Esta caja se abrió el ${fechaCorta(ab.fechaApertura)} y no se ha cerrado. Haz el arqueo y ciérrala antes de iniciar un nuevo turno.`) : null,
    h('section', { class: 'kpis' },
      tarjetaKpi('Fondo inicial', dinero(ab.montoInicial)),
      tarjetaKpi('Cobros en efectivo', dinero(r.ingresosPorForma['01'])),
      tarjetaKpi('Cobros otros medios', dinero(r.ingresosPorForma['16'] + r.ingresosPorForma['19'] + r.ingresosPorForma['20']), 'Tarjetas y transferencias'),
      tarjetaKpi('Egresos en efectivo', dinero(r.egresosEfectivo)),
      tarjetaKpi('Efectivo esperado', dinero(r.esperadoEfectivo), 'Fondo + cobros − egresos', 'kpi-destacado')),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', {}, `Movimientos del turno (${ab.movimientos.length})`),
        h('div', { class: 'pag-acc' },
          h('button', { class: 'btn btn-sec', type: 'button', onclick: () => formEgreso(ctx, r) }, '− Registrar egreso'),
          h('button', { class: 'btn', type: 'button', onclick: () => formCierre(ctx) }, 'Cerrar caja (arqueo)'))),
      tablaMovs(movs)));
}

function tablaMovs(movs) {
  return tabla([
    { titulo: 'Hora', render: (m) => (m.fecha ? `${fechaCorta(m.fecha).slice(0, 5)} ${m.hora}` : m.hora) },
    { titulo: 'Tipo', render: (m) => (m.tipo === 'ingreso' ? badge('Ingreso', 'st-atendida') : badge('Egreso', 'st-noasistio')) },
    { titulo: 'Categoría', campo: 'categoria' },
    { titulo: 'Concepto', render: (m) => (m.facturaId ? h('a', { href: `#/facturas/${m.facturaId}` }, m.concepto) : m.concepto) },
    { titulo: 'Forma', render: (m) => FORMAS_CORTAS[m.forma] || m.forma },
    { titulo: 'Monto', clase: 'num', render: (m) => h('span', { class: m.tipo === 'egreso' ? 'txt-error' : '' }, `${m.tipo === 'egreso' ? '−' : ''}${dinero(m.monto)}`) },
  ], movs, { vacio: 'Aún no hay movimientos en este turno', clase: 'tabla-mini' });
}

function formEgreso(ctx, r) {
  const { usuario } = ctx;
  const selCat = select(CATEGORIAS_EGRESO, CATEGORIAS_EGRESO[0]);
  const inConc = h('input', { maxlength: 120, required: true, placeholder: 'Ej.: compra de guantes y alcohol' });
  const inMonto = h('input', { type: 'number', min: 0.01, step: 0.01, required: true });
  const err = h('p', { class: 'error', role: 'alert' });
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const monto = round2(Number(inMonto.value));
      if (inConc.value.trim().length < 3) { err.textContent = 'Describe el egreso.'; return; }
      if (!(monto > 0)) { err.textContent = 'El monto debe ser mayor a cero.'; return; }
      if (monto > r.esperadoEfectivo) { err.textContent = `No hay suficiente efectivo en caja (disponible ${dinero(r.esperadoEfectivo)}).`; return; }
      m.cerrar();
      try {
        ctx.actualizar((st) => { registrarMovimiento(st, { tipo: 'egreso', categoria: selCat.value, concepto: inConc.value.trim(), monto, forma: '01' }, usuario); });
        toast('Egreso registrado');
      } catch (er) { toast(er.message, 'error'); }
    },
  }, campo('Categoría', selCat), campo('Concepto', inConc), campo('Monto en efectivo (USD)', inMonto, `Disponible: ${dinero(r.esperadoEfectivo)}`), err,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Registrar egreso')));
  const m = modal('Registrar egreso', form, { ancho: '460px' });
}

function formCierre(ctx) {
  const { s, usuario } = ctx;
  const ab = s.caja.abierta;
  const r = resumenCaja(ab);
  const conteo = {};
  const totalOut = h('output', { class: 'arq-total' });
  const difOut = h('output', { class: 'arq-dif' });
  const inObs = h('textarea', { rows: 2, maxlength: 200, placeholder: 'Obligatoria si hay diferencia' });
  const err = h('p', { class: 'error', role: 'alert' });
  const contado = () => round2(DENOMINACIONES.reduce((a, d) => a + (conteo[d.valor] || 0) * d.valor, 0));
  const actualizar = () => {
    const c = contado(); const dif = round2(c - r.esperadoEfectivo);
    totalOut.textContent = dinero(c);
    difOut.textContent = dif === 0 ? 'Cuadra ✓' : dif < 0 ? `Faltante ${dinero(-dif)}` : `Sobrante ${dinero(dif)}`;
    difOut.className = `arq-dif ${dif === 0 ? 'ok' : dif < 0 ? 'mal' : 'alerta'}`;
  };
  const filas = DENOMINACIONES.map((d) => {
    const inp = h('input', { type: 'number', min: 0, max: 9999, step: 1, value: '', class: 'in-num', 'aria-label': `Cantidad de ${d.tipo.toLowerCase()} de ${dinero(d.valor)}`, inputmode: 'numeric' });
    const sub = h('output', { class: 'num' }, dinero(0));
    inp.addEventListener('input', () => { const n = Math.max(0, Math.floor(Number(inp.value) || 0)); conteo[d.valor] = n; sub.textContent = dinero(n * d.valor); actualizar(); });
    return h('tr', {}, h('td', {}, d.tipo), h('td', { class: 'num' }, dinero(d.valor)), h('td', {}, inp), h('td', { class: 'num' }, sub));
  });
  actualizar();
  let cerrando = false;
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async (e) => {
      e.preventDefault();
      if (cerrando) return;
      const c = contado(); const dif = round2(c - r.esperadoEfectivo);
      if (dif !== 0 && inObs.value.trim().length < 5) { err.textContent = 'Explica la diferencia en la observación.'; inObs.focus(); return; }
      if (!(await confirmar('Confirmar cierre', `Contado ${dinero(c)} · Esperado ${dinero(r.esperadoEfectivo)} · ${dif === 0 ? 'Sin diferencia' : dif < 0 ? `Faltante ${dinero(-dif)}` : `Sobrante ${dinero(dif)}`}. El cierre no se puede deshacer.`, 'Cerrar caja', dif < 0))) return;
      cerrando = true;
      m.cerrar();
      let cierreId;
      try {
        cierreId = ctx.actualizar((st) => {
          if (!st.caja.abierta || st.caja.abierta.id !== ab.id) throw new Error('Esta caja ya fue cerrada.');
          const t = st.caja.abierta; const res = resumenCaja(t);
          const cierre = { ...t, fechaCierre: hoyISO(), horaCierre: ahoraHHMM(), usuarioCierre: usuario.usuario,
            resumen: { ...res, contadoEfectivo: c, diferencia: round2(c - res.esperadoEfectivo) },
            arqueo: Object.fromEntries(DENOMINACIONES.map((d) => [d.valor, conteo[d.valor] || 0])), observacion: inObs.value.trim() };
          st.caja.cierres.push(cierre);
          st.caja.abierta = null;
          return cierre.id;
        });
        toast(dif === 0 ? 'Caja cerrada sin diferencias' : `Caja cerrada con ${dif < 0 ? 'faltante' : 'sobrante'} de ${dinero(Math.abs(dif))}`, dif < 0 ? 'error' : 'ok');
        setTimeout(() => detalleCierre(ctx, cierreId), 50);
      } catch (er) { toast(er.message, 'error'); }
    },
  },
  h('dl', { class: 'dl' },
    h('dt', {}, 'Fondo inicial'), h('dd', {}, dinero(ab.montoInicial)),
    h('dt', {}, '+ Cobros en efectivo'), h('dd', {}, dinero(r.ingresosPorForma['01'])),
    h('dt', {}, '− Egresos en efectivo'), h('dd', {}, dinero(r.egresosEfectivo)),
    h('dt', {}, h('strong', {}, '= Efectivo esperado')), h('dd', {}, h('strong', {}, dinero(r.esperadoEfectivo)))),
  h('h3', {}, 'Conteo por denominación'),
  h('div', { class: 'tabla-cont' }, h('table', { class: 'tabla tabla-mini tabla-arqueo' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Tipo'), h('th', { scope: 'col', class: 'num' }, 'Valor'), h('th', { scope: 'col' }, 'Cantidad'), h('th', { scope: 'col', class: 'num' }, 'Subtotal'))),
    h('tbody', {}, filas),
    h('tfoot', {}, h('tr', {}, h('th', { scope: 'row', colspan: 3 }, 'Total contado'), h('td', { class: 'num' }, totalOut))))),
  h('div', { class: 'arq-resumen', 'aria-live': 'polite' }, difOut),
  campo('Observación', inObs), err,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Cerrar caja')));
  const m = modal('Cierre de caja con arqueo', form, { ancho: '620px' });
}

function historial(ctx) {
  const { s } = ctx;
  const cierres = [...s.caja.cierres].reverse();
  return h('section', { class: 'tarjeta' }, h('h2', {}, 'Historial de cierres'),
    tabla([
      { titulo: 'Fecha', render: (c) => h('button', { class: 'enlace', type: 'button', onclick: () => detalleCierre(ctx, c.id) }, `${fechaCorta(c.fechaCierre)} ${c.horaCierre}`) },
      { titulo: 'Fondo', clase: 'num', render: (c) => dinero(c.montoInicial) },
      { titulo: 'Ingresos', clase: 'num', render: (c) => dinero(c.resumen.totalIngresos) },
      { titulo: 'Egresos ef.', clase: 'num', render: (c) => dinero(c.resumen.egresosEfectivo) },
      { titulo: 'Esperado', clase: 'num', render: (c) => dinero(c.resumen.esperadoEfectivo) },
      { titulo: 'Contado', clase: 'num', render: (c) => dinero(c.resumen.contadoEfectivo) },
      { titulo: 'Diferencia', clase: 'num', render: (c) => difBadge(c.resumen.diferencia) },
      { titulo: 'Usuario', campo: 'usuarioCierre' },
    ], cierres.slice(0, 40), { vacio: 'Sin cierres registrados', clase: 'tabla-mini' }));
}

const difBadge = (d) => (d === 0 ? badge('Cuadra', 'st-atendida') : d < 0 ? badge(`Faltante ${dinero(-d)}`, 'st-noasistio') : badge(`Sobrante ${dinero(d)}`, 'st-agendada'));

export function detalleCierre(ctx, id) {
  const store = obtener();
  const c = store.caja.cierres.find((x) => x.id === id);
  if (!c) return;
  const r = c.resumen;
  const hoja = h('article', { class: 'hoja-cierre' },
    h('header', {}, h('h2', {}, `Cierre de caja · ${store.negocio.nombre}`), h('p', { class: 'sub' }, `Apertura ${fechaCorta(c.fechaApertura)} ${c.horaApertura} (${c.usuarioApertura}) · Cierre ${fechaCorta(c.fechaCierre)} ${c.horaCierre} (${c.usuarioCierre})`)),
    h('div', { class: 'grid-2 cierre-grid' },
      h('table', { class: 'tabla tabla-mini' }, h('caption', {}, 'Resumen'), h('tbody', {},
        ...[['Fondo inicial', c.montoInicial], ['Cobros efectivo', r.ingresosPorForma['01']], ['Tarjeta de débito', r.ingresosPorForma['16']], ['Tarjeta de crédito', r.ingresosPorForma['19']], ['Transferencias', r.ingresosPorForma['20']], ['Egresos efectivo', -r.egresosEfectivo], ['Efectivo esperado', r.esperadoEfectivo], ['Efectivo contado', r.contadoEfectivo]]
          .map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', { class: 'num' }, dinero(v)))),
        h('tr', { class: 'fuerte' }, h('th', { scope: 'row' }, 'Diferencia'), h('td', { class: 'num' }, difBadge(r.diferencia))))),
      h('table', { class: 'tabla tabla-mini' }, h('caption', {}, 'Arqueo'), h('tbody', {},
        DENOMINACIONES.filter((d) => c.arqueo[d.valor]).map((d) => h('tr', {}, h('th', { scope: 'row' }, `${c.arqueo[d.valor]} × ${dinero(d.valor)}`), h('td', { class: 'num' }, dinero(c.arqueo[d.valor] * d.valor))))))),
    c.observacion ? h('p', {}, h('strong', {}, 'Observación: '), c.observacion) : null,
    h('h3', {}, `Movimientos (${c.movimientos.length})`), tablaMovs(c.movimientos),
    h('p', { class: 'firmas' }, h('span', {}, 'Entregado por'), h('span', {}, 'Recibido por')));
  modal(`Cierre del ${fechaCorta(c.fechaCierre)}`, [hoja, h('div', { class: 'acciones' }, h('button', { class: 'btn', type: 'button', onclick: () => imprimir(hoja) }, 'Imprimir cierre'))], { ancho: '820px' });
}
