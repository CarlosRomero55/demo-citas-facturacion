// Generador de datos semilla coherentes y deterministas por giro.
// Todos los datos son ficticios.
import { GIROS } from './config-giros.js';
import { generarCedula, generarRucSociedad, claveAcceso, numeroComprobante, calcularTotales, round2 } from './sri.js';
import { isoDate, addDays, diaSemana, lunesDe, minutos, hhmm, diffDias } from './fechas.js';

export const SCHEMA_VERSION = 1;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const semillaTexto = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

const NOMBRES = ['María', 'José', 'Ana', 'Luis', 'Carmen', 'Carlos', 'Rosa', 'Jorge', 'Patricia', 'Fernando', 'Gabriela', 'Diego', 'Daniela', 'Ricardo', 'Verónica', 'Esteban', 'Mariela', 'Pablo', 'Andrea', 'Kevin', 'Sofía', 'Javier', 'Paula', 'Roberto', 'Karla', 'Miguel', 'Elena', 'Bryan', 'Jessica', 'Héctor'];
const APELLIDOS = ['Moreira', 'Vélez', 'Cedeño', 'Zambrano', 'Bravo', 'Macías', 'Mendoza', 'Alvarado', 'Villacís', 'Pazmiño', 'Quiñónez', 'Guerrero', 'Castro', 'León', 'Franco', 'Suárez', 'Espinoza', 'Murillo', 'Chávez', 'Aguirre', 'Montalvo', 'Reyes', 'Loor', 'Intriago'];
const SECTORES = ['Urdesa', 'Alborada', 'Sauces 6', 'Ceibos', 'Garzota', 'Samanes', 'Kennedy', 'Centro', 'Vía a Samborondón', 'Mapasingue', 'Los Esteros', 'Guayacanes'];
const CATEGORIAS_EGRESO = ['Insumos', 'Limpieza', 'Movilización', 'Servicios básicos', 'Alimentación personal', 'Otros'];
export const DENOMINACIONES = [
  { valor: 100, tipo: 'Billete' }, { valor: 50, tipo: 'Billete' }, { valor: 20, tipo: 'Billete' }, { valor: 10, tipo: 'Billete' },
  { valor: 5, tipo: 'Billete' }, { valor: 1, tipo: 'Billete/Moneda' }, { valor: 0.5, tipo: 'Moneda' }, { valor: 0.25, tipo: 'Moneda' },
  { valor: 0.1, tipo: 'Moneda' }, { valor: 0.05, tipo: 'Moneda' }, { valor: 0.01, tipo: 'Moneda' },
];

export function desglosar(monto) {
  let c = Math.round(monto * 100); const r = {};
  for (const d of DENOMINACIONES) {
    const v = Math.round(d.valor * 100); const n = Math.floor(c / v);
    r[d.valor] = n; c -= n * v;
  }
  return r;
}

export function buildSeed(giroId = 'veterinaria', ahora = new Date()) {
  const g = GIROS[giroId] || GIROS.veterinaria;
  const rand = mulberry32(semillaTexto(g.id) ^ 20261113);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const entre = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const prob = (p) => rand() < p;
  let seq = 1;
  const id = (p) => `${p}${seq++}`;

  const hoy = isoDate(ahora);
  const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();

  const negocio = {
    ...g.negocio, ruc: generarRucSociedad(rand), establecimiento: '001', puntoEmision: '001',
    ambiente: '1', obligadoContabilidad: 'SI', whatsapp: '0991234567',
  };
  const config = { tarifaIva: 15, horaInicio: '08:00', horaFin: '18:00', horaFinSabado: '13:00', dias: [1, 2, 3, 4, 5, 6], intervalo: 15 };

  const profesionales = g.profesionales.map((p) => ({ id: id('p'), ...p, activo: true }));

  const usuarios = [
    { id: id('u'), usuario: 'admin', clave: 'admin123', nombre: 'Administración', rol: 'admin' },
    { id: id('u'), usuario: 'recepcion', clave: 'recep123', nombre: 'Andrea Lozano', rol: 'recepcion' },
    ...profesionales.map((p, i) => ({ id: id('u'), usuario: `pro${i + 1}`, clave: 'pro123', nombre: p.nombre, rol: 'profesional', profesionalId: p.id })),
  ];
  const servicios = g.servicios.map((s) => ({ id: id('s'), nombre: s.nombre, precio: s.precio, duracion: s.duracion, iva: s.iva, activo: true, vacuna: s.vacuna || null, pieza: !!s.pieza }));

  // --- Clientes ---
  const clientes = [];
  const usados = new Set();
  for (let i = 0; i < 50; i++) {
    let nombre;
    do { nombre = `${pick(NOMBRES)} ${pick(APELLIDOS)} ${pick(APELLIDOS)}`; } while (usados.has(nombre));
    usados.add(nombre);
    const ced = generarCedula(rand);
    const esRuc = prob(0.12);
    const partes = nombre.split(' ');
    const c = {
      id: id('c'), tipoId: esRuc ? 'ruc' : 'cedula', identificacion: esRuc ? ced + '001' : ced,
      nombre, telefono: `09${entre(10000000, 99999999)}`,
      email: `${partes[0]}.${partes[1]}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() + '@ejemplo.com',
      direccion: `${pick(SECTORES)}, Guayaquil`, notas: '', creado: addDays(hoy, -entre(40, 400)),
    };
    if (g.features.mascotas) {
      c.mascotas = [];
      const n = prob(0.3) ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const especie = prob(0.62) ? 'Perro' : prob(0.85) ? 'Gato' : pick(['Conejo', 'Ave']);
        c.mascotas.push({
          id: id('m'), nombre: pick(g.nombresMascota), especie, raza: pick(g.razas[especie]),
          edad: entre(1, 12), peso: especie === 'Perro' ? entre(4, 32) : especie === 'Gato' ? entre(3, 6) : 1,
          vacunas: prob(0.6) ? [{ id: id('v'), nombre: pick(g.vacunas.slice(0, 2)), fecha: addDays(hoy, -entre(120, 330)), proxima: null }] : [],
        });
      }
      for (const m of c.mascotas) for (const v of m.vacunas) v.proxima = addDays(v.fecha, 365);
    }
    if (g.features.preferencias) c.preferencias = prob(0.7) ? [pick(g.preferencias)] : [];
    clientes.push(c);
  }

  // --- Citas: 4 semanas pasadas, semana actual y la siguiente ---
  const inicio = addDays(lunesDe(hoy), -28);
  const fin = addDays(lunesDe(hoy), 12);
  const citas = [];
  for (let f = inicio; f <= fin; f = addDays(f, 1)) {
    const dow = diaSemana(f);
    if (!config.dias.includes(dow)) continue;
    const finDia = minutos(dow === 6 ? config.horaFinSabado : config.horaFin);
    profesionales.forEach((p, pi) => {
      let t = minutos(config.horaInicio) + pick([0, 0, 15, 30, 60]);
      while (t < finDia) {
        const s = servicios[pick(g.afinidad[pi])];
        if (t + s.duracion > finDia) break;
        const cli = pick(clientes);
        const finCita = t + s.duracion;
        const pasada = f < hoy || (f === hoy && finCita <= ahoraMin);
        let estado;
        if (pasada) estado = prob(0.84) ? 'atendida' : prob(0.62) ? 'no_asistio' : 'cancelada';
        else if (prob(0.03)) estado = 'cancelada';
        else estado = diffDias(hoy, f) <= 1 && prob(0.6) ? 'confirmada' : 'agendada';
        const cita = {
          id: id('a'), clienteId: cli.id, servicioId: s.id, profesionalId: p.id, fecha: f, hora: hhmm(t), duracion: s.duracion,
          estado, notas: '', notasAtencion: '', facturaId: null, creada: addDays(f, -entre(1, 10)),
        };
        if (cli.mascotas) cita.mascotaId = pick(cli.mascotas).id;
        if (estado === 'atendida') {
          cita.notasAtencion = pick(g.notas);
          if (s.pieza && g.piezas) cita.pieza = pick(g.piezas);
          if (s.vacuna && cli.mascotas) {
            const m = cli.mascotas.find((x) => x.id === cita.mascotaId);
            m.vacunas.push({ id: id('v'), nombre: s.vacuna, fecha: f, proxima: addDays(f, 365), citaId: cita.id });
          }
        }
        citas.push(cita);
        t = finCita + pick([0, 0, 15, 15, 30, 30, 45, 60, 90]);
      }
    });
  }

  // --- Facturas y pagos ---
  const facturas = [];
  const pagos = []; // {fecha, hora, monto, forma, categoria, concepto, facturaId}
  let secFactura = 140;
  const formas = () => { const r = rand(); return r < 0.45 ? '01' : r < 0.65 ? '16' : r < 0.8 ? '19' : r < 0.92 ? '20' : 'CR'; };
  const atendidas = citas.filter((c) => c.estado === 'atendida').sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  for (const c of atendidas) {
    const s = servicios.find((x) => x.id === c.servicioId);
    const cli = clientes.find((x) => x.id === c.clienteId);
    const items = [{ servicioId: s.id, descripcion: s.nombre, cantidad: 1, precio: s.precio, descuento: prob(0.08) ? round2(s.precio * 0.1) : 0, iva: s.iva }];
    const tot = calcularTotales(items, config.tarifaIva);
    const forma = formas();
    secFactura++;
    const hora = hhmm(minutos(c.hora) + c.duracion);
    const consumidor = prob(0.08);
    const fac = {
      id: id('f'), secuencial: secFactura, numero: numeroComprobante('001', '001', secFactura),
      claveAcceso: claveAcceso({ fecha: c.fecha, ruc: negocio.ruc, establecimiento: '001', puntoEmision: '001', secuencial: secFactura, codigoNumerico: entre(10000000, 99999999) }),
      fecha: c.fecha, hora, clienteId: cli.id, citaId: c.id, profesionalId: c.profesionalId,
      comprador: consumidor
        ? { tipoId: 'consumidor', identificacion: '9999999999999', nombre: 'CONSUMIDOR FINAL', direccion: '', email: '', telefono: '' }
        : { tipoId: cli.tipoId, identificacion: cli.identificacion, nombre: cli.nombre, direccion: cli.direccion, email: cli.email, telefono: cli.telefono },
      items, totales: tot, tarifaIva: config.tarifaIva,
      formaPago: forma === 'CR' ? '20' : forma, credito: forma === 'CR', plazoDias: forma === 'CR' ? 30 : 0,
      vencimiento: forma === 'CR' ? addDays(c.fecha, 30) : null, abonos: [], estado: 'emitida', notaCreditoId: null, usuario: 'recepcion',
    };
    if (consumidor && fac.credito) { fac.credito = false; fac.formaPago = '01'; fac.plazoDias = 0; fac.vencimiento = null; }
    c.facturaId = fac.id;
    facturas.push(fac);
    if (!fac.credito) {
      pagos.push({ fecha: fac.fecha, hora, monto: tot.total, forma: fac.formaPago, categoria: 'Cobro factura', concepto: `Factura ${fac.numero}`, facturaId: fac.id });
    } else {
      const edad = diffDias(fac.fecha, hoy);
      if (edad > 6) {
        const r = rand();
        if (r < 0.4) { // pagada en 1-2 abonos
          const a1 = prob(0.5) ? tot.total : round2(tot.total * 0.5);
          const f1 = addDays(fac.fecha, entre(3, Math.min(edad - 1, 20)));
          fac.abonos.push({ id: id('ab'), fecha: f1, monto: a1, forma: '01' });
          if (a1 < tot.total) fac.abonos.push({ id: id('ab'), fecha: addDays(f1, entre(1, Math.max(1, diffDias(f1, hoy) - 1))), monto: round2(tot.total - a1), forma: '20' });
        } else if (r < 0.75) {
          fac.abonos.push({ id: id('ab'), fecha: addDays(fac.fecha, entre(2, edad - 1)), monto: round2(Math.floor(tot.total * 0.4)), forma: '01' });
        }
        for (const ab of fac.abonos) {
          if (ab.fecha >= hoy) ab.fecha = addDays(hoy, -1);
          if (config.dias.includes(diaSemana(ab.fecha)) === false) ab.fecha = addDays(ab.fecha, -1);
          pagos.push({ fecha: ab.fecha, hora: '11:30', monto: ab.monto, forma: ab.forma, categoria: 'Abono CxC', concepto: `Abono factura ${fac.numero}`, facturaId: fac.id, abonoId: ab.id });
        }
      }
    }
  }

  // --- Notas de crédito de ejemplo (2 anulaciones en semanas pasadas) ---
  const notasCredito = [];
  let secNC = 7;
  const anulables = facturas.filter((f) => !f.credito && f.formaPago === '01' && diffDias(f.fecha, hoy) > 8);
  for (const f of [anulables[5], anulables[Math.floor(anulables.length / 2)]].filter(Boolean)) {
    secNC++;
    const nc = {
      id: id('nc'), secuencial: secNC, numero: numeroComprobante('001', '001', secNC),
      claveAcceso: claveAcceso({ fecha: f.fecha, tipo: '04', ruc: negocio.ruc, establecimiento: '001', puntoEmision: '001', secuencial: secNC, codigoNumerico: entre(10000000, 99999999) }),
      fecha: f.fecha, hora: '17:00', facturaId: f.id, motivo: 'Error en datos del comprador; se emite nueva factura', total: f.totales.total, usuario: 'admin',
    };
    f.estado = 'anulada'; f.notaCreditoId = nc.id;
    notasCredito.push(nc);
    pagos.push({ fecha: f.fecha, hora: '17:00', monto: -f.totales.total, forma: '01', categoria: 'Devolución', concepto: `Nota de crédito ${nc.numero}`, facturaId: f.id, egreso: true });
  }

  // --- Caja: un turno por día laborable con movimientos ---
  const cierres = [];
  let abierta = null;
  const dias = [...new Set(pagos.map((p) => p.fecha))].sort();
  for (const dia of dias) {
    const movs = pagos.filter((p) => p.fecha === dia).map((p) => ({
      id: id('mv'), fecha: dia, hora: p.hora, tipo: p.egreso ? 'egreso' : 'ingreso', categoria: p.categoria, concepto: p.concepto,
      monto: Math.abs(p.monto), forma: p.forma, facturaId: p.facturaId, abonoId: p.abonoId || null,
    }));
    const nEg = entre(0, 2);
    for (let k = 0; k < nEg; k++) {
      const cat = pick(CATEGORIAS_EGRESO);
      movs.push({ id: id('mv'), fecha: dia, hora: hhmm(entre(9 * 60, 16 * 60)), tipo: 'egreso', categoria: cat, concepto: `${cat} (gasto menor)`, monto: round2(entre(300, 2500) / 100), forma: '01' });
    }
    movs.sort((a, b) => a.hora.localeCompare(b.hora));
    const turno = { id: id('cj'), fechaApertura: dia, horaApertura: '07:55', montoInicial: 50, usuarioApertura: 'recepcion', movimientos: movs };
    for (const m of movs) if (m.facturaId) {
      const f = facturas.find((x) => x.id === m.facturaId);
      if (m.abonoId) { const ab = f.abonos.find((a) => a.id === m.abonoId); if (ab) ab.cajaId = turno.id; } else if (m.tipo === 'ingreso') f.cajaId = turno.id;
    }
    if (dia === hoy) { abierta = turno; continue; }
    const res = resumenCaja(turno);
    const r = rand();
    const dif = r < 0.8 ? 0 : r < 0.9 ? -round2(entre(25, 500) / 100) : round2(entre(50, 200) / 100);
    const contado = round2(Math.max(0, res.esperadoEfectivo + dif));
    cierres.push({
      ...turno, fechaCierre: dia, horaCierre: dow(dia) === 6 ? '13:20' : '18:20', usuarioCierre: 'recepcion',
      resumen: { ...res, contadoEfectivo: contado, diferencia: round2(contado - res.esperadoEfectivo) },
      arqueo: desglosar(contado), observacion: dif < 0 ? 'Faltante revisado con recepción' : dif > 0 ? 'Sobrante por vuelto no entregado' : '',
    });
  }

  return {
    version: SCHEMA_VERSION, giro: g.id, creado: ahora.toISOString(), seq,
    negocio, config, profesionales, servicios, usuarios, clientes, citas, facturas, notasCredito,
    caja: { abierta, cierres },
    secuenciales: { factura: secFactura, notaCredito: secNC },
  };
}

const dow = (f) => diaSemana(f);

// Resumen de un turno de caja: ingresos por forma, egresos y efectivo esperado
export function resumenCaja(turno) {
  const porForma = { '01': 0, '16': 0, '19': 0, '20': 0 };
  let egresosEf = 0, egresosOtros = 0, ingresos = 0;
  for (const m of turno.movimientos) {
    if (m.tipo === 'ingreso') { porForma[m.forma] = round2((porForma[m.forma] || 0) + m.monto); ingresos += m.monto; }
    else if (m.forma === '01') egresosEf += m.monto; else egresosOtros += m.monto;
  }
  return {
    ingresosPorForma: porForma, totalIngresos: round2(ingresos), egresosEfectivo: round2(egresosEf), egresosOtros: round2(egresosOtros),
    esperadoEfectivo: round2(turno.montoInicial + porForma['01'] - egresosEf),
  };
}
