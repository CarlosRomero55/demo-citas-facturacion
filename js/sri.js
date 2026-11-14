// Utilidades tributarias de Ecuador (simuladas, solo para la demo).

export const FORMAS_PAGO = {
  '01': 'Sin utilización del sistema financiero (efectivo)',
  '16': 'Tarjeta de débito',
  '19': 'Tarjeta de crédito',
  '20': 'Otros con utilización del sistema financiero (transferencia)',
};
export const FORMAS_CORTAS = { '01': 'Efectivo', '16': 'T. débito', '19': 'T. crédito', '20': 'Transferencia', CR: 'Crédito' };

export const CONSUMIDOR_FINAL = '9999999999999';

const soloDigitos = (v) => /^\d+$/.test(v);

// Cédula: 10 dígitos, provincia 01-24 o 30, tercer dígito < 6, módulo 10.
export function validarCedula(ced) {
  if (typeof ced !== 'string' || ced.length !== 10 || !soloDigitos(ced)) return false;
  const prov = Number(ced.slice(0, 2));
  if (!((prov >= 1 && prov <= 24) || prov === 30)) return false;
  if (Number(ced[2]) >= 6) return false;
  return Number(ced[9]) === digitoCedula(ced.slice(0, 9));
}

export function digitoCedula(nueve) {
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let p = Number(nueve[i]) * (i % 2 === 0 ? 2 : 1);
    if (p > 9) p -= 9;
    suma += p;
  }
  return (10 - (suma % 10)) % 10;
}

function mod11(digitos, coef) {
  let suma = 0;
  for (let i = 0; i < coef.length; i++) suma += Number(digitos[i]) * coef[i];
  const r = 11 - (suma % 11);
  return r === 11 ? 0 : r;
}

// RUC básico: persona natural (cédula + 001...), sociedad privada (3er dígito 9), pública (3er dígito 6).
export function validarRuc(ruc) {
  if (typeof ruc !== 'string' || ruc.length !== 13 || !soloDigitos(ruc)) return false;
  const prov = Number(ruc.slice(0, 2));
  if (!((prov >= 1 && prov <= 24) || prov === 30)) return false;
  const t = Number(ruc[2]);
  if (t < 6) return validarCedula(ruc.slice(0, 10)) && Number(ruc.slice(10)) > 0;
  if (t === 9) {
    const d = mod11(ruc, [4, 3, 2, 7, 6, 5, 4, 3, 2]);
    return d !== 10 && d === Number(ruc[9]) && Number(ruc.slice(10)) > 0;
  }
  if (t === 6) {
    const d = mod11(ruc, [3, 2, 7, 6, 5, 4, 3, 2]);
    return d !== 10 && d === Number(ruc[8]) && Number(ruc.slice(9)) > 0;
  }
  return false;
}

export function validarIdentificacion(tipo, valor) {
  if (tipo === 'consumidor') return valor === CONSUMIDOR_FINAL;
  if (tipo === 'cedula') return validarCedula(valor);
  if (tipo === 'ruc') return validarRuc(valor);
  if (tipo === 'pasaporte') return /^[A-Za-z0-9]{5,20}$/.test(valor);
  return false;
}

// Generadores de identificaciones ficticias válidas (para la semilla)
export function generarCedula(rand) {
  const prov = String(1 + Math.floor(rand() * 24)).padStart(2, '0');
  let s = prov + String(Math.floor(rand() * 6));
  while (s.length < 9) s += String(Math.floor(rand() * 10));
  return s + digitoCedula(s);
}

export function generarRucSociedad(rand) {
  for (;;) {
    let s = '099';
    while (s.length < 9) s += String(Math.floor(rand() * 10));
    const d = mod11(s, [4, 3, 2, 7, 6, 5, 4, 3, 2]);
    if (d === 10) continue;
    return s + d + '001';
  }
}

// Dígito verificador módulo 11 de la clave de acceso (pesos 2..7 desde la derecha)
export function digitoModulo11(cadena) {
  let suma = 0, peso = 2;
  for (let i = cadena.length - 1; i >= 0; i--) {
    suma += Number(cadena[i]) * peso;
    peso = peso === 7 ? 2 : peso + 1;
  }
  const r = 11 - (suma % 11);
  if (r === 11) return 0;
  if (r === 10) return 1;
  return r;
}

// Clave de acceso de 49 dígitos con la estructura del SRI:
// fecha(ddmmaaaa 8) + tipo comprobante(2) + RUC(13) + ambiente(1) + serie(6)
// + secuencial(9) + código numérico(8) + tipo emisión(1) + dígito verificador(1)
export function claveAcceso({ fecha, tipo = '01', ruc, ambiente = '1', establecimiento, puntoEmision, secuencial, codigoNumerico, tipoEmision = '1' }) {
  const [a, m, d] = fecha.split('-');
  const base = `${d}${m}${a}${tipo}${ruc}${ambiente}${establecimiento}${puntoEmision}${String(secuencial).padStart(9, '0')}${String(codigoNumerico).padStart(8, '0')}${tipoEmision}`;
  if (base.length !== 48 || !soloDigitos(base)) throw new Error('Datos inválidos para la clave de acceso');
  return base + digitoModulo11(base);
}

export function numeroComprobante(establecimiento, puntoEmision, secuencial) {
  return `${establecimiento}-${puntoEmision}-${String(secuencial).padStart(9, '0')}`;
}

// Descompone la clave para mostrarla/validarla
export function partesClave(clave) {
  return {
    fecha: clave.slice(0, 8), tipo: clave.slice(8, 10), ruc: clave.slice(10, 23), ambiente: clave.slice(23, 24),
    serie: clave.slice(24, 30), secuencial: clave.slice(30, 39), codigo: clave.slice(39, 47), emision: clave.slice(47, 48), dv: clave.slice(48),
  };
}

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Calcula totales de una lista de ítems {cantidad, precio, descuento, iva}
export function calcularTotales(items, tarifaIva) {
  let sub15 = 0, sub0 = 0, desc = 0;
  for (const it of items) {
    const bruto = round2(it.cantidad * it.precio);
    const d = round2(Math.min(it.descuento || 0, bruto));
    desc += d;
    if (it.iva > 0) sub15 += bruto - d; else sub0 += bruto - d;
  }
  sub15 = round2(sub15); sub0 = round2(sub0);
  const iva = round2(sub15 * tarifaIva / 100);
  return { subtotalIva: sub15, subtotal0: sub0, descuento: round2(desc), subtotal: round2(sub15 + sub0), iva, total: round2(sub15 + sub0 + iva) };
}
