// Helpers de interfaz. Nunca se usa innerHTML con datos: todo texto pasa por textContent / nodos de texto.

export function h(tag, attrs = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  agregar(el, hijos);
  return el;
}

function agregar(el, hijos) {
  for (const c of hijos.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export const limpiar = (el) => { el.replaceChildren(); return el; };

const fmt = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });
export const dinero = (n) => fmt.format(Number(n) || 0);
export const pct = (n) => `${(Number(n) || 0).toFixed(1)} %`;

export function badge(texto, clase = '') { return h('span', { class: `badge ${clase}` }, texto); }

export function toast(mensaje, tipo = 'ok') {
  let zona = document.getElementById('toasts');
  if (!zona) { zona = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(zona); }
  const t = h('div', { class: `toast toast-${tipo}`, role: tipo === 'error' ? 'alert' : 'status' }, mensaje);
  zona.append(t);
  setTimeout(() => t.classList.add('salir'), 3200);
  setTimeout(() => t.remove(), 3700);
}

// Modal accesible: devuelve { cerrar, cuerpo }
export function modal(titulo, contenido, { ancho = '560px', alCerrar } = {}) {
  const previo = document.activeElement;
  const cerrar = () => { fondo.remove(); document.removeEventListener('keydown', onKey); previo?.focus?.(); alCerrar?.(); };
  const onKey = (e) => { if (e.key === 'Escape') cerrar(); if (e.key === 'Tab') atraparFoco(e, caja); };
  const tituloId = 'mt-' + Math.random().toString(36).slice(2, 8);
  const caja = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': tituloId, style: { maxWidth: ancho } },
    h('div', { class: 'modal-cab' },
      h('h2', { id: tituloId }, titulo),
      h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Cerrar', onclick: cerrar }, '✕')),
    h('div', { class: 'modal-cuerpo' }, contenido));
  const fondo = h('div', { class: 'modal-fondo', onmousedown: (e) => { if (e.target === fondo) cerrar(); } }, caja);
  fondo.cerrarModal = cerrar;
  document.body.append(fondo);
  document.addEventListener('keydown', onKey);
  setTimeout(() => (caja.querySelector('input:not([type=hidden]),select,textarea,button.btn') || caja.querySelector('button'))?.focus(), 30);
  return { cerrar, caja };
}

function atraparFoco(e, cont) {
  const f = [...cont.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')];
  if (!f.length) return;
  const [a, z] = [f[0], f[f.length - 1]];
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
}

export function confirmar(titulo, mensaje, textoOk = 'Confirmar', peligro = false) {
  return new Promise((res) => {
    let ok = false;
    const m = modal(titulo, [
      h('p', {}, mensaje),
      h('div', { class: 'acciones' },
        h('button', { class: 'btn btn-sec', type: 'button', onclick: () => m.cerrar() }, 'Cancelar'),
        h('button', { class: `btn ${peligro ? 'btn-peligro' : ''}`, type: 'button', onclick: () => { ok = true; m.cerrar(); } }, textoOk)),
    ], { ancho: '440px', alCerrar: () => res(ok) });
  });
}

// Campo de formulario con etiqueta asociada
let nCampo = 0;
export function campo(etiqueta, control, ayuda) {
  const idc = control.id || `cmp-${++nCampo}`;
  control.id = idc;
  const ayudaId = ayuda ? `${idc}-ayuda` : null;
  if (ayudaId) control.setAttribute('aria-describedby', ayudaId);
  return h('div', { class: 'campo' }, h('label', { for: idc }, etiqueta), control, ayuda ? h('small', { id: ayudaId, class: 'ayuda' }, ayuda) : null);
}

export function select(opciones, valor, attrs = {}) {
  const s = h('select', attrs);
  for (const o of opciones) {
    const [v, t] = Array.isArray(o) ? o : [o.value ?? o, o.label ?? o];
    const op = h('option', { value: v }, t);
    if (String(v) === String(valor)) op.selected = true;
    s.append(op);
  }
  return s;
}

// Listas largas: se muestran de a POR_PAGINA filas con un botón "Mostrar más".
// En el celular las filas son tarjetas más altas: menos por página.
const POR_PAGINA = window.matchMedia?.('(max-width: 640px)').matches ? 12 : 25;

export function tabla(columnas, filas, { vacio = 'Sin registros', clase = '' } = {}) {
  const fila = (f) => h('tr', f._attrs || {}, columnas.map((c) => h('td', { class: c.clase || '', 'data-label': c.titulo }, c.render ? c.render(f) : f[c.campo])));
  const tbody = h('tbody', {}, filas.length ? [] : h('tr', {}, h('td', { colspan: columnas.length, class: 'vacio' }, vacio)));
  const t = h('table', { class: `tabla ${clase}` },
    h('thead', {}, h('tr', {}, columnas.map((c) => h('th', { scope: 'col', class: c.clase || '' }, c.titulo)))), tbody);
  let mostradas = 0;
  const mas = h('button', { type: 'button', class: 'btn btn-sec btn-mas' });
  const pie = h('div', { class: 'tabla-pie' }, mas);
  const pintar = () => {
    const tope = Math.min(filas.length, mostradas + POR_PAGINA);
    for (let i = mostradas; i < tope; i++) tbody.append(fila(filas[i]));
    mostradas = tope;
    const quedan = filas.length - mostradas;
    pie.hidden = quedan <= 0;
    mas.textContent = `Mostrar ${Math.min(POR_PAGINA, quedan)} más · quedan ${quedan}`;
  };
  if (filas.length <= POR_PAGINA + 6) { filas.forEach((f) => tbody.append(fila(f))); mostradas = filas.length; pie.hidden = true; } else pintar();
  mas.addEventListener('click', () => { const antes = mostradas; pintar(); tbody.children[antes]?.querySelector('a, button')?.focus(); });
  return h('div', { class: 'tabla-bloque' }, h('div', { class: 'tabla-cont' }, t), pie);
}

export function tarjetaKpi(titulo, valor, detalle, clase = '') {
  return h('div', { class: `kpi ${clase}` }, h('span', { class: 'kpi-tit' }, titulo), h('strong', { class: 'kpi-val' }, valor), detalle ? h('span', { class: 'kpi-det' }, detalle) : null);
}

export function cabecera(titulo, subtitulo, ...acciones) {
  return h('header', { class: 'pag-cab' },
    h('div', {}, h('h1', {}, titulo), subtitulo ? h('p', { class: 'sub' }, subtitulo) : null),
    h('div', { class: 'pag-acc' }, acciones));
}

export function descargarCSV(nombre, filas) {
  const esc = (v) => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = '﻿' + filas.map((f) => f.map(esc).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = h('a', { href: url, download: nombre });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function whatsappUrl(telefono, texto) {
  const dig = String(telefono || '').replace(/\D/g, '');
  const intl = dig.startsWith('593') ? dig : dig.startsWith('0') ? '593' + dig.slice(1) : '593' + dig;
  return `https://wa.me/${intl}?text=${encodeURIComponent(texto)}`;
}

export function cerrarModales() { document.querySelectorAll('.modal-fondo').forEach((m) => m.cerrarModal?.()); }
