// Reportes: ingresos por servicio, profesional y forma de pago; inasistencias; exportación CSV.
import { h, cabecera, tabla, dinero, pct, descargarCSV, tarjetaKpi } from '../ui.js';
import { FORMAS_CORTAS, round2 } from '../sri.js';
import { hoyISO, esFechaValida, fechaCorta } from '../fechas.js';
import { txt, profesional } from '../dominio.js';
import { graficoBarras } from './graficos.js';

export function render(ctx) {
  const { s, params } = ctx;
  const t = txt(s);
  const hoy = hoyISO();
  const desde = esFechaValida(params.get('desde') || '') ? params.get('desde') : hoy.slice(0, 8) + '01';
  const hasta = esFechaValida(params.get('hasta') || '') ? params.get('hasta') : hoy;
  const facs = s.facturas.filter((f) => f.estado === 'emitida' && f.fecha >= desde && f.fecha <= hasta);
  const neto = (it) => it.cantidad * it.precio - (it.descuento || 0);

  const agrupar = (claveFn, valorFn) => {
    const r = {};
    for (const f of facs) for (const [k, v] of claveFn(f)) { r[k] = r[k] || { clave: k, n: 0, monto: 0 }; r[k].n++; r[k].monto = round2(r[k].monto + v); }
    return Object.values(r).sort((a, b) => b.monto - a.monto);
  };
  const porServicio = agrupar((f) => f.items.map((it) => [it.descripcion, neto(it)]));
  const porPro = agrupar((f) => [[f.profesionalId ? profesional(s, f.profesionalId)?.nombre : 'Venta directa', f.totales.subtotal]]);
  const porForma = agrupar((f) => [[f.credito ? 'Crédito' : FORMAS_CORTAS[f.formaPago], f.totales.total]]);

  const citas = s.citas.filter((c) => c.fecha >= desde && c.fecha <= hasta && c.fecha <= hoy);
  const inasist = s.profesionales.map((p) => {
    const cs = citas.filter((c) => c.profesionalId === p.id);
    const at = cs.filter((c) => c.estado === 'atendida').length, na = cs.filter((c) => c.estado === 'no_asistio').length, ca = cs.filter((c) => c.estado === 'cancelada').length;
    return { clave: p.nombre, atendidas: at, noAsistio: na, canceladas: ca, tasa: at + na ? (na / (at + na)) * 100 : 0 };
  });
  const totNA = inasist.reduce((a, x) => a + x.noAsistio, 0), totAt = inasist.reduce((a, x) => a + x.atendidas, 0);

  const totalFact = round2(facs.reduce((a, f) => a + f.totales.total, 0));
  const totalSub = round2(facs.reduce((a, f) => a + f.totales.subtotal, 0));
  const totalIva = round2(facs.reduce((a, f) => a + f.totales.iva, 0));
  const sufijo = `${desde}_a_${hasta}`;

  const inDesde = h('input', { type: 'date', value: desde, 'aria-label': 'Desde' });
  const inHasta = h('input', { type: 'date', value: hasta, 'aria-label': 'Hasta' });
  const rango = (d) => ctx.nav(`#/reportes?desde=${d[0]}&hasta=${d[1]}`);
  const mesAnt = (() => { const d = new Date(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)) - 2, 1); const f = new Date(d.getFullYear(), d.getMonth() + 1, 0); const p = (n) => String(n).padStart(2, '0'); return [`${d.getFullYear()}-${p(d.getMonth() + 1)}-01`, `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}`]; })();

  const bloque = (titulo, filas, cols, csv, grafico) => h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' }, h('h2', {}, titulo), h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => descargarCSV(`${csv.nombre}_${sufijo}.csv`, csv.filas()) }, 'Exportar CSV')),
    grafico, tabla(cols, filas, { clase: 'tabla-mini', vacio: 'Sin datos en el rango' }));

  return h('div', { class: 'pagina' },
    cabecera('Reportes', `Del ${fechaCorta(desde)} al ${fechaCorta(hasta)} · solo facturas vigentes`,
      h('button', { class: 'btn', type: 'button', onclick: () => descargarCSV(`facturas_${sufijo}.csv`, [
        ['Número', 'Fecha', 'Identificación', 'Comprador', 'Subtotal IVA', 'Subtotal 0%', 'Descuento', 'IVA', 'Total', 'Forma de pago', 'Crédito', 'Estado', 'Clave de acceso'],
        ...s.facturas.filter((f) => f.fecha >= desde && f.fecha <= hasta).map((f) => [f.numero, f.fecha, f.comprador.identificacion, f.comprador.nombre, f.totales.subtotalIva, f.totales.subtotal0, f.totales.descuento, f.totales.iva, f.totales.total, f.formaPago, f.credito ? 'SI' : 'NO', f.estado, `'${f.claveAcceso}`])]) }, 'Exportar facturas CSV')),
    h('form', { class: 'tarjeta filtros', onsubmit: (e) => { e.preventDefault(); if (inDesde.value <= inHasta.value) rango([inDesde.value, inHasta.value]); } },
      inDesde, inHasta, h('button', { class: 'btn btn-sec', type: 'submit' }, 'Aplicar'),
      h('button', { class: 'btn btn-sec', type: 'button', onclick: () => rango([hoy.slice(0, 8) + '01', hoy]) }, 'Este mes'),
      h('button', { class: 'btn btn-sec', type: 'button', onclick: () => rango(mesAnt) }, 'Mes anterior')),
    h('section', { class: 'kpis' },
      tarjetaKpi('Facturado (con IVA)', dinero(totalFact), `${facs.length} facturas`),
      tarjetaKpi('Ventas sin impuestos', dinero(totalSub)),
      tarjetaKpi('IVA generado', dinero(totalIva)),
      tarjetaKpi('Ticket promedio', dinero(facs.length ? totalFact / facs.length : 0)),
      tarjetaKpi('Inasistencia', pct(totAt + totNA ? (totNA / (totAt + totNA)) * 100 : 0), `${totNA} citas perdidas`)),
    h('div', { class: 'grid-2 grid-iguales' },
      bloque('Ingresos por servicio (sin IVA)', porServicio, [
        { titulo: 'Servicio', campo: 'clave' }, { titulo: 'Cant.', clase: 'num', render: (x) => String(x.n) }, { titulo: 'Monto', clase: 'num', render: (x) => dinero(x.monto) }],
      { nombre: 'ingresos_por_servicio', filas: () => [['Servicio', 'Cantidad', 'Monto sin IVA'], ...porServicio.map((x) => [x.clave, x.n, x.monto])] },
      porServicio.length ? graficoBarras({ etiquetas: porServicio.slice(0, 8).map((x) => x.clave), valores: porServicio.slice(0, 8).map((x) => x.monto), moneda: true, horizontal: true, alto: 60 + Math.min(8, porServicio.length) * 30, titulo: 'Ingresos por servicio', conTabla: false }) : null),
      bloque(`Ingresos por ${t.profesional.toLowerCase()} (sin IVA)`, porPro, [
        { titulo: t.profesional, campo: 'clave' }, { titulo: 'Facturas', clase: 'num', render: (x) => String(x.n) }, { titulo: 'Monto', clase: 'num', render: (x) => dinero(x.monto) }],
      { nombre: 'ingresos_por_profesional', filas: () => [[t.profesional, 'Facturas', 'Monto sin IVA'], ...porPro.map((x) => [x.clave, x.n, x.monto])] },
      porPro.length ? graficoBarras({ etiquetas: porPro.map((x) => x.clave), valores: porPro.map((x) => x.monto), moneda: true, horizontal: true, alto: 60 + porPro.length * 34, titulo: 'Ingresos por profesional', conTabla: false }) : null)),
    h('div', { class: 'grid-2 grid-iguales' },
      bloque('Ingresos por forma de pago (con IVA)', porForma, [
        { titulo: 'Forma', campo: 'clave' }, { titulo: 'Facturas', clase: 'num', render: (x) => String(x.n) }, { titulo: 'Monto', clase: 'num', render: (x) => dinero(x.monto) },
        { titulo: '%', clase: 'num', render: (x) => pct(totalFact ? (x.monto / totalFact) * 100 : 0) }],
      { nombre: 'ingresos_por_forma_pago', filas: () => [['Forma de pago', 'Facturas', 'Monto'], ...porForma.map((x) => [x.clave, x.n, x.monto])] }, null),
      bloque('Inasistencias por profesional', inasist, [
        { titulo: t.profesional, campo: 'clave' }, { titulo: 'Atendidas', clase: 'num', render: (x) => String(x.atendidas) },
        { titulo: 'No asistió', clase: 'num', render: (x) => String(x.noAsistio) }, { titulo: 'Canceladas', clase: 'num', render: (x) => String(x.canceladas) },
        { titulo: 'Tasa', clase: 'num', render: (x) => pct(x.tasa) }],
      { nombre: 'inasistencias', filas: () => [[t.profesional, 'Atendidas', 'No asistió', 'Canceladas', 'Tasa %'], ...inasist.map((x) => [x.clave, x.atendidas, x.noAsistio, x.canceladas, x.tasa.toFixed(1)])] }, null)));
}
