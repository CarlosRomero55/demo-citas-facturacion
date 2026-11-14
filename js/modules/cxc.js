// Cuentas por cobrar: facturas a crédito, abonos parciales, saldo por cliente y antigüedad.
import { h, cabecera, tabla, campo, select, modal, toast, dinero, badge, tarjetaKpi } from '../ui.js';
import { FORMAS_PAGO, round2 } from '../sri.js';
import { hoyISO, fechaCorta } from '../fechas.js';
import { pagado, saldo, diasVencida, registrarMovimiento, txt } from '../dominio.js';
import { nuevoId } from '../store.js';

const TRAMOS = [
  { clave: 'vigente', titulo: 'Por vencer', ok: (d) => d <= 0 },
  { clave: '1-30', titulo: '1–30 días', ok: (d) => d >= 1 && d <= 30 },
  { clave: '31-60', titulo: '31–60 días', ok: (d) => d >= 31 && d <= 60 },
  { clave: '61-90', titulo: '61–90 días', ok: (d) => d >= 61 && d <= 90 },
  { clave: '90+', titulo: 'Más de 90', ok: (d) => d > 90 },
];

export function render(ctx) {
  const { s, params } = ctx;
  const hoy = hoyISO();
  const t = txt(s);
  const abiertas = s.facturas.filter((f) => saldo(f) > 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const total = round2(abiertas.reduce((a, f) => a + saldo(f), 0));
  const porTramo = TRAMOS.map((tr) => ({ ...tr, monto: round2(abiertas.filter((f) => tr.ok(diasVencida(f, hoy))).reduce((a, f) => a + saldo(f), 0)), n: abiertas.filter((f) => tr.ok(diasVencida(f, hoy))).length }));
  const porCliente = {};
  for (const f of abiertas) {
    const k = f.clienteId;
    porCliente[k] = porCliente[k] || { clienteId: k, nombre: f.comprador.nombre, telefono: f.comprador.telefono, n: 0, saldo: 0, maxDias: -999 };
    porCliente[k].n++; porCliente[k].saldo = round2(porCliente[k].saldo + saldo(f)); porCliente[k].maxDias = Math.max(porCliente[k].maxDias, diasVencida(f, hoy));
  }
  const clientesOrd = Object.values(porCliente).sort((a, b) => b.saldo - a.saldo);
  const cobradoMes = round2(s.facturas.flatMap((f) => f.abonos).filter((a) => a.fecha.startsWith(hoy.slice(0, 7))).reduce((a, b) => a + b.monto, 0));

  const pedir = params.get('abonar');
  if (pedir) {
    params.delete('abonar'); history.replaceState(null, '', `#/cxc?${params}`);
    const f = s.facturas.find((x) => x.id === pedir);
    if (f && saldo(f) > 0) setTimeout(() => formAbono(ctx, f), 0);
  }

  return h('div', { class: 'pagina' },
    cabecera('Cuentas por cobrar', `${abiertas.length} facturas con saldo · ${clientesOrd.length} ${t.clientes.toLowerCase()}`),
    h('section', { class: 'kpis' },
      tarjetaKpi('Saldo total por cobrar', dinero(total), `${abiertas.length} facturas`, 'kpi-destacado'),
      ...porTramo.map((tr) => tarjetaKpi(tr.titulo, dinero(tr.monto), `${tr.n} factura(s)`, tr.clave !== 'vigente' && tr.monto > 0 ? 'kpi-alerta' : '')),
      tarjetaKpi('Abonos del mes', dinero(cobradoMes))),
    h('section', { class: 'tarjeta' }, h('h2', {}, 'Facturas con saldo'),
      tabla([
        { titulo: 'Factura', render: (f) => h('a', { href: `#/facturas/${f.id}` }, f.numero) },
        { titulo: t.cliente, render: (f) => (f.clienteId ? h('a', { href: `#/clientes/${f.clienteId}` }, f.comprador.nombre) : f.comprador.nombre) },
        { titulo: 'Emisión', render: (f) => fechaCorta(f.fecha) },
        { titulo: 'Vence', render: (f) => fechaCorta(f.vencimiento) },
        { titulo: 'Antigüedad', render: (f) => { const d = diasVencida(f, hoy); return d <= 0 ? badge(`Vence en ${-d} d`, 'st-confirmada') : badge(`${d} d vencida`, d > 30 ? 'st-noasistio' : 'st-agendada'); } },
        { titulo: 'Total', clase: 'num', render: (f) => dinero(f.totales.total) },
        { titulo: 'Abonado', clase: 'num', render: (f) => dinero(pagado(f)) },
        { titulo: 'Saldo', clase: 'num', render: (f) => h('strong', {}, dinero(saldo(f))) },
        { titulo: '', render: (f) => h('button', { class: 'btn btn-sm', type: 'button', onclick: () => formAbono(ctx, f) }, 'Abonar') },
      ], abiertas, { vacio: 'No hay facturas pendientes de cobro' })),
    h('section', { class: 'tarjeta' }, h('h2', {}, `Saldo por ${t.cliente.toLowerCase()}`),
      tabla([
        { titulo: t.cliente, render: (c) => (c.clienteId ? h('a', { href: `#/clientes/${c.clienteId}` }, c.nombre) : c.nombre) },
        { titulo: 'Teléfono', render: (c) => c.telefono || '—' },
        { titulo: 'Facturas', clase: 'num', render: (c) => String(c.n) },
        { titulo: 'Mayor atraso', render: (c) => (c.maxDias > 0 ? `${c.maxDias} días` : 'Al día') },
        { titulo: 'Saldo', clase: 'num', render: (c) => h('strong', {}, dinero(c.saldo)) },
      ], clientesOrd, { clase: 'tabla-mini', vacio: 'Sin saldos pendientes' })));
}

export function formAbono(ctx, f) {
  const { s, usuario } = ctx;
  const pendiente = saldo(f);
  const inMonto = h('input', { type: 'number', min: 0.01, max: pendiente, step: 0.01, value: pendiente, required: true });
  const selForma = select(Object.entries(FORMAS_PAGO).map(([k, v]) => [k, `${k} · ${v}`]), '01');
  const err = h('p', { class: 'error', role: 'alert' });
  let enviando = false;
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (enviando) return;
      const monto = round2(Number(inMonto.value));
      if (!(monto > 0)) { err.textContent = 'El abono debe ser mayor a cero.'; return; }
      if (monto > pendiente) { err.textContent = `El abono no puede superar el saldo (${dinero(pendiente)}).`; return; }
      if (!s.caja.abierta) { err.textContent = 'Abre la caja antes de registrar abonos.'; return; }
      enviando = true;
      m.cerrar();
      try {
        ctx.actualizar((st) => {
          const x = st.facturas.find((y) => y.id === f.id);
          if (monto > saldo(x)) throw new Error('El saldo cambió; vuelve a intentarlo.');
          const ab = { id: nuevoId(st, 'ab'), fecha: hoyISO(), monto, forma: selForma.value, cajaId: st.caja.abierta?.id, usuario: usuario.usuario };
          registrarMovimiento(st, { tipo: 'ingreso', categoria: 'Abono CxC', concepto: `Abono factura ${x.numero}`, monto, forma: ab.forma, facturaId: x.id, abonoId: ab.id }, usuario);
          x.abonos.push(ab);
        });
        toast(monto === pendiente ? 'Factura pagada por completo' : `Abono registrado. Saldo: ${dinero(round2(pendiente - monto))}`);
      } catch (er) { toast(er.message, 'error'); }
    },
  },
  h('p', {}, `Factura ${f.numero} · ${f.comprador.nombre}`), h('p', { class: 'sub' }, `Total ${dinero(f.totales.total)} · Abonado ${dinero(pagado(f))} · Saldo ${dinero(pendiente)}`),
  !s.caja.abierta ? h('div', { class: 'aviso aviso-alerta' }, 'La caja está cerrada. ', h('a', { href: '#/caja' }, 'Abrir caja')) : null,
  h('div', { class: 'fila-2' }, campo('Monto del abono', inMonto), campo('Forma de pago', selForma)), err,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Registrar abono')));
  const m = modal('Registrar abono', form, { ancho: '520px' });
}
