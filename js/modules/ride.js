// RIDE (Representación Impresa del Documento Electrónico) simulado, con código de barras Code 128.
import { h, dinero } from '../ui.js';
import { FORMAS_PAGO } from '../sri.js';
import { fechaCorta } from '../fechas.js';
import { GIROS } from '../config-giros.js';

const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];

// Code 128: subconjunto C para pares de dígitos y B para un dígito final impar.
function codigos128(digitos) {
  const vals = [105];
  let i = 0;
  for (; i + 1 < digitos.length; i += 2) vals.push(Number(digitos.slice(i, i + 2)));
  if (i < digitos.length) { vals.push(100); vals.push(digitos.charCodeAt(i) - 32); }
  const check = vals.reduce((a, v, k) => a + v * (k === 0 ? 1 : k), 0) % 103;
  vals.push(check, 106);
  return vals;
}

export function codigoBarras(digitos, alto = 46) {
  const NS = 'http://www.w3.org/2000/svg';
  const patron = codigos128(digitos).map((v) => C128[v]).join('');
  const total = [...patron].reduce((a, n) => a + Number(n), 0) + 20;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${total} ${alto}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'barcode');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Código de barras de la clave de acceso ${digitos}`);
  let x = 10;
  [...patron].forEach((n, k) => {
    const w = Number(n);
    if (k % 2 === 0) {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', x); r.setAttribute('y', 0); r.setAttribute('width', w); r.setAttribute('height', alto);
      svg.append(r);
    }
    x += w;
  });
  return svg;
}

export function ride(s, doc, { tipo = 'factura', factura = null } = {}) {
  const n = s.negocio;
  const esNC = tipo === 'nc';
  const f = esNC ? factura : doc;
  const comp = f.comprador;
  const tot = f.totales;
  const formaTxt = f.credito ? `${FORMAS_PAGO[f.formaPago]} — crédito` : FORMAS_PAGO[f.formaPago];
  const fila = (k, v, fuerte) => h('tr', { class: fuerte ? 'fuerte' : '' }, h('th', { scope: 'row' }, k), h('td', { class: 'num' }, v));

  return h('article', { class: 'ride', 'aria-label': esNC ? `Nota de crédito ${doc.numero}` : `Factura ${doc.numero}` },
    h('div', { class: 'ride-marca', 'aria-hidden': 'true' }, 'SIMULACIÓN — SIN VALIDEZ TRIBUTARIA'),
    h('div', { class: 'ride-sup' },
      h('div', { class: 'ride-emisor' },
        h('div', { class: 'ride-logo', 'aria-hidden': 'true' }, GIROS[s.giro]?.inicial || n.nombre[0]),
        h('h2', {}, n.nombre),
        h('p', {}, h('strong', {}, n.razonSocial)),
        h('p', {}, h('span', { class: 'et' }, 'Dir. matriz: '), n.direccion),
        h('p', {}, h('span', { class: 'et' }, 'Dir. establecimiento: '), n.direccion),
        h('p', {}, h('span', { class: 'et' }, 'Obligado a llevar contabilidad: '), n.obligadoContabilidad)),
      h('div', { class: 'ride-comp' },
        h('p', { class: 'ride-ruc' }, `R.U.C.: ${n.ruc}`),
        h('p', { class: 'ride-tipo' }, esNC ? 'NOTA DE CRÉDITO' : 'FACTURA'),
        h('p', {}, h('span', { class: 'et' }, 'No. '), doc.numero),
        h('p', { class: 'et' }, 'NÚMERO DE AUTORIZACIÓN'),
        h('p', { class: 'mono' }, doc.claveAcceso),
        h('p', {}, h('span', { class: 'et' }, 'AMBIENTE: '), n.ambiente === '2' ? 'PRODUCCIÓN' : 'PRUEBAS'),
        h('p', {}, h('span', { class: 'et' }, 'EMISIÓN: '), 'NORMAL'),
        h('p', { class: 'et' }, 'CLAVE DE ACCESO'),
        codigoBarras(doc.claveAcceso),
        h('p', { class: 'mono centro' }, doc.claveAcceso))),
    h('div', { class: 'ride-comprador' },
      h('p', {}, h('span', { class: 'et' }, 'Razón social / Nombres y apellidos: '), comp.nombre),
      h('p', {}, h('span', { class: 'et' }, 'Identificación: '), comp.identificacion),
      h('p', {}, h('span', { class: 'et' }, 'Fecha de emisión: '), fechaCorta(doc.fecha)),
      comp.direccion ? h('p', {}, h('span', { class: 'et' }, 'Dirección: '), comp.direccion) : null,
      esNC ? [
        h('p', {}, h('span', { class: 'et' }, 'Comprobante que se modifica: '), `FACTURA ${f.numero}`),
        h('p', {}, h('span', { class: 'et' }, 'Fecha de emisión (comprobante a modificar): '), fechaCorta(f.fecha)),
        h('p', {}, h('span', { class: 'et' }, 'Razón de modificación: '), doc.motivo)] : null),
    h('table', { class: 'ride-items' },
      h('thead', {}, h('tr', {}, ['Cód.', 'Cant.', 'Descripción', 'P. unitario', 'Descuento', 'Precio total'].map((x, i) => h('th', { scope: 'col', class: i === 0 || i === 2 ? '' : 'num' }, x)))),
      h('tbody', {}, f.items.map((it, i) => h('tr', {},
        h('td', {}, `S${String(i + 1).padStart(3, '0')}`), h('td', { class: 'num' }, String(it.cantidad)),
        h('td', {}, it.descripcion, it.iva > 0 ? '' : ' (0 %)'), h('td', { class: 'num' }, dinero(it.precio)),
        h('td', { class: 'num' }, dinero(it.descuento || 0)), h('td', { class: 'num' }, dinero(it.cantidad * it.precio - (it.descuento || 0))))))),
    h('div', { class: 'ride-inf' },
      h('div', {},
        h('table', { class: 'ride-adic' }, h('caption', {}, 'Información adicional'), h('tbody', {},
          comp.email ? h('tr', {}, h('th', { scope: 'row' }, 'Email'), h('td', {}, comp.email)) : null,
          comp.telefono ? h('tr', {}, h('th', { scope: 'row' }, 'Teléfono'), h('td', {}, comp.telefono)) : null,
          f.profesionalNombre ? h('tr', {}, h('th', { scope: 'row' }, 'Atendido por'), h('td', {}, f.profesionalNombre)) : null,
          f.credito ? h('tr', {}, h('th', { scope: 'row' }, 'Vencimiento'), h('td', {}, fechaCorta(f.vencimiento))) : null)),
        !esNC ? h('table', { class: 'ride-pago' }, h('caption', {}, 'Forma de pago'),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Forma de pago'), h('th', { scope: 'col', class: 'num' }, 'Valor'), h('th', { scope: 'col', class: 'num' }, 'Plazo'))),
          h('tbody', {}, h('tr', {}, h('td', {}, `${f.formaPago} - ${formaTxt}`), h('td', { class: 'num' }, dinero(tot.total)), h('td', { class: 'num' }, f.credito ? `${f.plazoDias} días` : '—')))) : null),
      h('table', { class: 'ride-tot' }, h('tbody', {},
        fila(`SUBTOTAL ${f.tarifaIva} %`, dinero(tot.subtotalIva)),
        fila('SUBTOTAL 0 %', dinero(tot.subtotal0)),
        fila('SUBTOTAL NO OBJETO DE IVA', dinero(0)),
        fila('SUBTOTAL SIN IMPUESTOS', dinero(tot.subtotal)),
        fila('TOTAL DESCUENTO', dinero(tot.descuento)),
        fila(`IVA ${f.tarifaIva} %`, dinero(tot.iva)),
        fila(esNC ? 'VALOR DE LA MODIFICACIÓN' : 'VALOR TOTAL', dinero(tot.total), true)))),
    h('p', { class: 'ride-pie' }, 'Documento generado por una demo con datos ficticios. No ha sido enviado ni autorizado por el SRI.'));
}

export function imprimir(nodo) {
  const area = document.getElementById('print-area');
  area.replaceChildren(nodo.cloneNode(true));
  document.body.classList.add('imprimiendo');
  const fin = () => { document.body.classList.remove('imprimiendo'); area.replaceChildren(); window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin);
  window.print();
  setTimeout(() => { if (!matchMedia('print').matches) fin(); }, 1500);
}
