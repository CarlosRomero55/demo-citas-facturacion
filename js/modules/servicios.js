// Catálogo de servicios con precio, duración y tarifa de IVA configurable.
import { h, cabecera, tabla, campo, select, modal, toast, dinero, badge } from '../ui.js';
import { round2 } from '../sri.js';
import { nuevoId } from '../store.js';

export function render(ctx) {
  const { s } = ctx;
  const vendidos = {};
  for (const f of s.facturas) if (f.estado === 'emitida') for (const it of f.items) vendidos[it.servicioId] = (vendidos[it.servicioId] || 0) + it.cantidad;
  const filas = [...s.servicios].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre));
  return h('div', { class: 'pagina' },
    cabecera('Servicios', `${s.servicios.filter((x) => x.activo).length} activos · IVA general ${s.config.tarifaIva} %`,
      h('button', { class: 'btn', type: 'button', onclick: () => formServicio(ctx) }, '+ Nuevo servicio')),
    h('div', { class: 'aviso' }, h('strong', {}, 'Tarifa de IVA: '), 'en Ecuador los servicios de salud humana suelen gravar 0 % y los demás la tarifa general. Cada servicio es configurable; verifica la tarifa con tu contador.'),
    h('div', { class: 'tarjeta' }, tabla([
      { titulo: 'Servicio', render: (x) => h('span', { class: x.activo ? '' : 'inactivo' }, x.nombre) },
      { titulo: 'Duración', clase: 'num', render: (x) => `${x.duracion} min` },
      { titulo: 'Precio', clase: 'num', render: (x) => dinero(x.precio) },
      { titulo: 'IVA', render: (x) => badge(x.iva > 0 ? `${s.config.tarifaIva} %` : '0 %', x.iva > 0 ? 'st-agendada' : '') },
      { titulo: 'Precio final', clase: 'num', render: (x) => dinero(round2(x.precio * (1 + (x.iva > 0 ? s.config.tarifaIva : 0) / 100))) },
      { titulo: 'Vendidos', clase: 'num', render: (x) => String(vendidos[x.id] || 0) },
      { titulo: 'Estado', render: (x) => (x.activo ? badge('Activo', 'st-atendida') : badge('Inactivo', 'st-cancelada')) },
      { titulo: '', render: (x) => h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => formServicio(ctx, x) }, 'Editar') },
    ], filas)));
}

function formServicio(ctx, existente = null) {
  const { s } = ctx;
  const x = existente ? { ...existente } : { nombre: '', precio: '', duracion: 30, iva: 15, activo: true };
  const inNom = h('input', { value: x.nombre, maxlength: 80, required: true });
  const inPrecio = h('input', { type: 'number', min: 0.01, max: 10000, step: 0.01, value: x.precio, required: true });
  const selDur = select(Array.from({ length: 32 }, (_, i) => (i + 1) * 15).filter((d) => d % s.config.intervalo === 0).map((d) => [d, `${d} min`]), x.duracion);
  const selIva = select([[15, `Gravado (tarifa general ${s.config.tarifaIva} %)`], [0, 'Tarifa 0 %']], x.iva > 0 ? 15 : 0);
  const chk = h('input', { type: 'checkbox', checked: x.activo, id: 'srv-activo' });
  const errores = h('ul', { class: 'errores', role: 'alert' });
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const d = { nombre: inNom.value.trim(), precio: round2(Number(inPrecio.value)), duracion: Number(selDur.value), iva: Number(selIva.value), activo: chk.checked };
      const errs = [];
      if (d.nombre.length < 3) errs.push('Escribe el nombre del servicio.');
      if (s.servicios.some((y) => y.nombre.toLowerCase() === d.nombre.toLowerCase() && y.id !== x.id)) errs.push('Ya existe un servicio con ese nombre.');
      if (!(d.precio > 0 && d.precio <= 10000)) errs.push('El precio debe estar entre $0,01 y $10.000.');
      errores.replaceChildren(...errs.map((y) => h('li', {}, y)));
      if (errs.length) return;
      m.cerrar();
      ctx.actualizar((st) => {
        if (existente) Object.assign(st.servicios.find((y) => y.id === x.id), d);
        else st.servicios.push({ id: nuevoId(st, 's'), ...d, vacuna: null, pieza: false });
      });
      toast(existente ? 'Servicio actualizado' : 'Servicio creado');
    },
  },
  campo('Nombre', inNom),
  h('div', { class: 'fila-2' }, campo('Precio sin IVA (USD)', inPrecio), campo('Duración', selDur)),
  campo('Tarifa de IVA', selIva, 'Verificar con contador. El cambio aplica a facturas nuevas, no a las ya emitidas.'),
  h('div', { class: 'check' }, chk, h('label', { for: 'srv-activo' }, 'Servicio activo (aparece al agendar y facturar)')),
  errores,
  h('div', { class: 'acciones' }, h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'), h('button', { class: 'btn', type: 'submit' }, 'Guardar')));
  const m = modal(existente ? 'Editar servicio' : 'Nuevo servicio', form, { ancho: '520px' });
}
