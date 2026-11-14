// Dashboard: citas de hoy por estado, ingresos, inasistencia, servicios top, caja y CxC.
import { h, dinero, pct, tarjetaKpi, cabecera, badge } from '../ui.js';
import { ESTADOS } from '../config-giros.js';
import { hoyISO, addDays, fechaLarga, diaCorto } from '../fechas.js';
import { resumenCaja } from '../seed.js';
import { servicio, profesional, cliente, etiquetaCliente, saldo } from '../dominio.js';
import { round2 } from '../sri.js';
import { graficoBarras } from './graficos.js';

export function render({ s, usuario, nav }) {
  const hoy = hoyISO();
  const mes = hoy.slice(0, 7);
  const vigentes = s.facturas.filter((f) => f.estado === 'emitida');

  const citasHoy = s.citas.filter((c) => c.fecha === hoy);
  const porEstado = Object.fromEntries(Object.keys(ESTADOS).map((k) => [k, 0]));
  citasHoy.forEach((c) => porEstado[c.estado]++);

  const ingresoHoy = round2(vigentes.filter((f) => f.fecha === hoy).reduce((a, f) => a + f.totales.total, 0));
  const ingresoMes = round2(vigentes.filter((f) => f.fecha.startsWith(mes)).reduce((a, f) => a + f.totales.total, 0));
  const nFactMes = vigentes.filter((f) => f.fecha.startsWith(mes)).length;

  const delMes = s.citas.filter((c) => c.fecha.startsWith(mes) && c.fecha <= hoy);
  const at = delMes.filter((c) => c.estado === 'atendida').length;
  const na = delMes.filter((c) => c.estado === 'no_asistio').length;
  const tasaNA = at + na ? (na / (at + na)) * 100 : 0;

  const caja = s.caja.abierta ? resumenCaja(s.caja.abierta) : null;
  const cxc = round2(s.facturas.reduce((a, f) => a + saldo(f), 0));

  // Ingresos facturados últimos 14 días
  const dias = Array.from({ length: 14 }, (_, i) => addDays(hoy, i - 13));
  const ingresosDia = dias.map((d) => round2(vigentes.filter((f) => f.fecha === d).reduce((a, f) => a + f.totales.total, 0)));

  // Servicios más vendidos del mes (por monto)
  const porServ = {};
  vigentes.filter((f) => f.fecha.startsWith(mes)).forEach((f) => f.items.forEach((it) => {
    porServ[it.descripcion] = (porServ[it.descripcion] || 0) + it.cantidad * it.precio - (it.descuento || 0);
  }));
  const top = Object.entries(porServ).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const proximas = s.citas
    .filter((c) => (c.fecha === hoy || c.fecha === addDays(hoy, 1)) && ['agendada', 'confirmada'].includes(c.estado))
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)).slice(0, 8);

  const cont = h('div', { class: 'pagina' },
    cabecera(`Hola, ${usuario.nombre.split(' ')[0]}`, `Resumen de ${fechaLarga(hoy)}`,
      h('button', { class: 'btn', type: 'button', onclick: () => nav('#/agenda?nueva=1') }, '+ Nueva cita')),

    h('section', { class: 'kpis', 'aria-label': 'Indicadores' },
      tarjetaKpi('Citas de hoy', String(citasHoy.length), `${porEstado.atendida} atendidas · ${porEstado.agendada + porEstado.confirmada} pendientes`),
      tarjetaKpi('Ingresos de hoy', dinero(ingresoHoy), 'Facturado (incluye IVA)'),
      tarjetaKpi('Ingresos del mes', dinero(ingresoMes), `${nFactMes} facturas emitidas`),
      tarjetaKpi('Inasistencia del mes', pct(tasaNA), `${na} de ${at + na} citas`, tasaNA > 12 ? 'kpi-alerta' : ''),
      tarjetaKpi('Efectivo en caja', caja ? dinero(caja.esperadoEfectivo) : 'Cerrada', caja ? 'Esperado según movimientos' : 'Abre la caja para cobrar'),
      tarjetaKpi('Por cobrar', dinero(cxc), 'Saldo de facturas a crédito')),

    h('section', { class: 'grid-2' },
      h('div', { class: 'tarjeta' },
        h('h2', {}, 'Citas de hoy por estado'),
        h('ul', { class: 'estado-lista' }, Object.entries(ESTADOS).map(([k, e]) =>
          h('li', {}, badge(e.etiqueta, e.clase), h('strong', {}, String(porEstado[k]))))),
        h('h3', { class: 'mt' }, 'Próximas citas'),
        proximas.length
          ? h('ul', { class: 'lista-citas' }, proximas.map((c) => {
            const sv = servicio(s, c.servicioId);
            return h('li', {},
              h('a', { href: `#/agenda?fecha=${c.fecha}&cita=${c.id}` },
                h('span', { class: 'lc-hora' }, `${c.fecha === hoy ? 'Hoy' : 'Mañana'} ${c.hora}`),
                h('span', { class: 'lc-desc' }, `${etiquetaCliente(s, c, cliente(s, c.clienteId))} · ${sv?.nombre}`),
                h('span', { class: 'lc-pro' }, profesional(s, c.profesionalId)?.nombre)));
          }))
          : h('p', { class: 'sub' }, 'No hay citas pendientes para hoy ni mañana.')),
      h('div', { class: 'tarjeta' },
        h('h2', {}, 'Ingresos facturados · últimos 14 días'),
        graficoBarras({ etiquetas: dias.map((d) => `${diaCorto(d)} ${d.slice(8)}`), valores: ingresosDia, moneda: true, alto: 240, titulo: 'Ingresos por día' }))),

    h('section', { class: 'tarjeta' },
      h('h2', {}, `Servicios más vendidos · ${mes}`),
      top.length ? graficoBarras({ etiquetas: top.map((x) => x[0]), valores: top.map((x) => round2(x[1])), moneda: true, horizontal: true, alto: 60 + top.length * 34, titulo: 'Ventas por servicio sin IVA' })
        : h('p', { class: 'sub' }, 'Aún no hay ventas este mes.')));
  return cont;
}
