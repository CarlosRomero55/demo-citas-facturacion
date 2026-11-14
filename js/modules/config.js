// Configuración: giro, datos del negocio, IVA, horarios, profesionales y restablecer demo.
import { h, cabecera, campo, select, toast, confirmar, tabla, badge } from '../ui.js';
import { GIROS } from '../config-giros.js';
import { validarRuc } from '../sri.js';
import { esHoraValida, minutos } from '../fechas.js';
import * as store from '../store.js';

const DIAS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];

export function render(ctx) {
  const { s } = ctx;
  const n = s.negocio, c = s.config;

  // Giro y restablecer
  const selGiro = select(Object.values(GIROS).map((g) => [g.id, g.etiqueta]), s.giro);
  const bloqueDemo = h('section', { class: 'tarjeta' }, h('h2', {}, 'Demo'),
    h('div', { class: 'fila-inline' }, campo('Giro del negocio', selGiro),
      h('button', { class: 'btn btn-sec', type: 'button', onclick: async () => {
        if (selGiro.value === s.giro) return;
        if (await confirmar('Cambiar de giro', `Se cargarán los datos de ejemplo de "${GIROS[selGiro.value].etiqueta}" y se perderán los cambios actuales.`, 'Cambiar giro')) { store.restablecer(selGiro.value); toast('Giro cambiado'); ctx.refrescar(); }
      } }, 'Aplicar giro')),
    h('p', { class: 'sub' }, 'Los datos se guardan solo en este navegador (localStorage). Restablecer vuelve a generar clientes, citas, facturas y cierres de ejemplo.'),
    h('div', { class: 'acciones izq' }, h('button', { class: 'btn btn-peligro', type: 'button', onclick: async () => {
      if (await confirmar('Restablecer demo', 'Se borrarán todos los cambios y se cargarán de nuevo los datos de ejemplo del giro actual.', 'Restablecer', true)) { store.restablecer(s.giro); toast('Demo restablecida'); ctx.refrescar(); }
    } }, 'Restablecer demo')));

  // Datos del negocio
  const inNom = h('input', { value: n.nombre, maxlength: 80 });
  const inRazon = h('input', { value: n.razonSocial, maxlength: 120 });
  const inRuc = h('input', { value: n.ruc, maxlength: 13, inputmode: 'numeric' });
  const inDir = h('input', { value: n.direccion, maxlength: 200 });
  const inTel = h('input', { value: n.telefono, maxlength: 20 });
  const inWa = h('input', { value: n.whatsapp, maxlength: 10, inputmode: 'tel' });
  const inEst = h('input', { value: n.establecimiento, maxlength: 3, inputmode: 'numeric' });
  const inPto = h('input', { value: n.puntoEmision, maxlength: 3, inputmode: 'numeric' });
  const selObl = select([['SI', 'Sí'], ['NO', 'No']], n.obligadoContabilidad);
  const errN = h('ul', { class: 'errores', role: 'alert' });
  const formNegocio = h('form', { class: 'tarjeta form', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const d = { nombre: inNom.value.trim(), razonSocial: inRazon.value.trim().toUpperCase(), ruc: inRuc.value.trim(), direccion: inDir.value.trim(), telefono: inTel.value.trim(), whatsapp: inWa.value.trim(), establecimiento: inEst.value.trim(), puntoEmision: inPto.value.trim(), obligadoContabilidad: selObl.value };
    const errs = [];
    if (d.nombre.length < 3) errs.push('Nombre comercial requerido.');
    if (d.razonSocial.length < 3) errs.push('Razón social requerida.');
    if (!validarRuc(d.ruc)) errs.push('El RUC no es válido (13 dígitos y dígito verificador).');
    if (!/^\d{3}$/.test(d.establecimiento) || d.establecimiento === '000') errs.push('Establecimiento: 3 dígitos (ej. 001).');
    if (!/^\d{3}$/.test(d.puntoEmision) || d.puntoEmision === '000') errs.push('Punto de emisión: 3 dígitos (ej. 001).');
    if (d.whatsapp && !/^09\d{8}$/.test(d.whatsapp)) errs.push('WhatsApp: celular de 10 dígitos que empiece con 09.');
    errN.replaceChildren(...errs.map((x) => h('li', {}, x)));
    if (errs.length) return;
    ctx.actualizar((st) => { Object.assign(st.negocio, d); });
    toast('Datos del negocio guardados');
  } }, h('h2', {}, 'Datos del negocio (emisor)'),
  h('div', { class: 'fila-2' }, campo('Nombre comercial', inNom), campo('Razón social', inRazon)),
  h('div', { class: 'fila-3' }, campo('RUC', inRuc, 'RUC ficticio para la demo'), campo('Establecimiento', inEst), campo('Punto de emisión', inPto)),
  campo('Dirección', inDir),
  h('div', { class: 'fila-3' }, campo('Teléfono', inTel), campo('WhatsApp del negocio', inWa), campo('Obligado a llevar contabilidad', selObl)),
  errN, h('div', { class: 'acciones izq' }, h('button', { class: 'btn', type: 'submit' }, 'Guardar datos')));

  // IVA y horario
  const inIva = h('input', { type: 'number', min: 0, max: 30, step: 1, value: c.tarifaIva });
  const inIni = h('input', { type: 'time', value: c.horaInicio, step: 900 });
  const inFin = h('input', { type: 'time', value: c.horaFin, step: 900 });
  const inFinSab = h('input', { type: 'time', value: c.horaFinSabado || c.horaFin, step: 900 });
  const selInt = select([[15, '15 minutos'], [30, '30 minutos']], c.intervalo);
  const checks = DIAS.map(([d, t]) => { const i = h('input', { type: 'checkbox', id: `dia-${d}`, checked: c.dias.includes(d) }); i.dataset.dia = d; return h('span', { class: 'check' }, i, h('label', { for: `dia-${d}` }, t)); });
  const errC = h('ul', { class: 'errores', role: 'alert' });
  const formConfig = h('form', { class: 'tarjeta form', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const dias = checks.map((x) => x.querySelector('input')).filter((i) => i.checked).map((i) => Number(i.dataset.dia));
    const d = { tarifaIva: Number(inIva.value), horaInicio: inIni.value, horaFin: inFin.value, horaFinSabado: inFinSab.value, intervalo: Number(selInt.value), dias };
    const errs = [];
    if (!Number.isInteger(d.tarifaIva) || d.tarifaIva < 0 || d.tarifaIva > 30) errs.push('La tarifa de IVA debe ser un entero entre 0 y 30.');
    if (![d.horaInicio, d.horaFin, d.horaFinSabado].every(esHoraValida)) errs.push('Revisa las horas.');
    else {
      if (minutos(d.horaFin) <= minutos(d.horaInicio) || minutos(d.horaFinSabado) <= minutos(d.horaInicio)) errs.push('La hora de cierre debe ser posterior a la de apertura.');
      if ([d.horaInicio, d.horaFin, d.horaFinSabado].some((x) => minutos(x) % d.intervalo !== 0)) errs.push(`Las horas deben coincidir con bloques de ${d.intervalo} minutos.`);
    }
    if (!dias.length) errs.push('Selecciona al menos un día de atención.');
    if (s.servicios.some((x) => x.duracion % d.intervalo !== 0)) errs.push('Hay servicios cuya duración no es múltiplo del intervalo elegido.');
    errC.replaceChildren(...errs.map((x) => h('li', {}, x)));
    if (errs.length) return;
    ctx.actualizar((st) => { Object.assign(st.config, d); });
    toast('Configuración guardada. Las citas existentes no se modifican.');
  } }, h('h2', {}, 'Impuestos y horario de atención'),
  h('div', { class: 'fila-2' }, campo('Tarifa general de IVA (%)', inIva, 'Se aplica a servicios gravados en facturas nuevas. Verificar con contador.'), campo('Intervalo de la agenda', selInt)),
  h('div', { class: 'fila-3' }, campo('Apertura', inIni), campo('Cierre (lun–vie)', inFin), campo('Cierre sábado', inFinSab)),
  h('fieldset', { class: 'dias' }, h('legend', {}, 'Días de atención'), checks),
  errC, h('div', { class: 'acciones izq' }, h('button', { class: 'btn', type: 'submit' }, 'Guardar configuración')));

  const usuarios = h('section', { class: 'tarjeta' }, h('h2', {}, 'Usuarios de la demo'),
    tabla([
      { titulo: 'Usuario', render: (u) => h('code', {}, u.usuario) }, { titulo: 'Nombre', campo: 'nombre' },
      { titulo: 'Rol', render: (u) => badge(u.rol === 'admin' ? 'Administrador' : u.rol === 'recepcion' ? 'Recepción' : 'Profesional') },
    ], s.usuarios, { clase: 'tabla-mini' }),
    h('p', { class: 'sub' }, 'En la demo las claves son visibles. En producción se guardan con hash (argon2/bcrypt) y la autorización se valida en el servidor.'));

  return h('div', { class: 'pagina' }, cabecera('Configuración', 'Ajustes del negocio y de la demo'), bloqueDemo, formNegocio, formConfig, usuarios);
}
