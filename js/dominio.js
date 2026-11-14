// Reglas de negocio compartidas entre módulos.
import { GIROS, TRANSICIONES } from './config-giros.js';
import { minutos, diaSemana, esFechaValida, esHoraValida } from './fechas.js';
import { round2 } from './sri.js';

export const giro = (s) => GIROS[s.giro];
export const txt = (s) => GIROS[s.giro].textos;
export const porId = (lista, id) => lista.find((x) => x.id === id) || null;
export const cliente = (s, id) => porId(s.clientes, id);
export const servicio = (s, id) => porId(s.servicios, id);
export const profesional = (s, id) => porId(s.profesionales, id);
export const mascota = (s, cli, id) => (cli?.mascotas || []).find((m) => m.id === id) || null;

export function horarioDelDia(s, fecha) {
  const dow = diaSemana(fecha);
  if (!s.config.dias.includes(dow)) return null;
  return { inicio: minutos(s.config.horaInicio), fin: minutos(dow === 6 && s.config.horaFinSabado ? s.config.horaFinSabado : s.config.horaFin) };
}

const ACTIVAS = new Set(['agendada', 'confirmada', 'atendida']);

// Devuelve la cita que se cruza con el horario propuesto (mismo profesional), o null.
export function buscarCruce(s, { profesionalId, fecha, hora, duracion, excluirId }) {
  const ini = minutos(hora), fin = ini + duracion;
  return s.citas.find((c) => c.id !== excluirId && c.profesionalId === profesionalId && c.fecha === fecha && ACTIVAS.has(c.estado)
    && minutos(c.hora) < fin && ini < minutos(c.hora) + c.duracion) || null;
}

// Valida una cita completa; devuelve lista de errores legibles.
export function validarCita(s, c) {
  const e = [];
  if (!cliente(s, c.clienteId)) e.push(`Selecciona un ${txt(s).cliente.toLowerCase()} válido.`);
  if (giro(s).features.mascotas && !c.mascotaId) e.push('Selecciona la mascota.');
  if (!servicio(s, c.servicioId)) e.push('Selecciona un servicio.');
  if (!profesional(s, c.profesionalId)) e.push(`Selecciona un ${txt(s).profesional.toLowerCase()}.`);
  if (!esFechaValida(c.fecha)) e.push('La fecha no es válida.');
  if (!esHoraValida(c.hora)) e.push('La hora no es válida.');
  if (e.length) return e;
  if (minutos(c.hora) % s.config.intervalo !== 0) e.push(`La hora debe ir en bloques de ${s.config.intervalo} minutos.`);
  const hd = horarioDelDia(s, c.fecha);
  if (!hd) e.push('Ese día el negocio no atiende.');
  else if (minutos(c.hora) < hd.inicio || minutos(c.hora) + c.duracion > hd.fin) e.push(`Fuera del horario de atención (${s.config.horaInicio}–${hd.fin === minutos(s.config.horaFin) ? s.config.horaFin : s.config.horaFinSabado}).`);
  const cruce = buscarCruce(s, { ...c, excluirId: c.id });
  if (cruce) {
    const cc = cliente(s, cruce.clienteId);
    e.push(`Cruce de horario: ${profesional(s, c.profesionalId).nombre} ya tiene una cita a las ${cruce.hora} (${servicio(s, cruce.servicioId)?.nombre}, ${cc?.nombre}).`);
  }
  return e;
}

export const puedeCambiar = (de, a) => (TRANSICIONES[de] || []).includes(a);

// Facturas y saldos
export const facturaVigente = (s, cita) => {
  if (!cita.facturaId) return null;
  const f = porId(s.facturas, cita.facturaId);
  return f && f.estado === 'emitida' ? f : null;
};
export const pagado = (f) => round2(f.abonos.reduce((a, b) => a + b.monto, 0));
export const saldo = (f) => (f.credito && f.estado === 'emitida' ? round2(f.totales.total - pagado(f)) : 0);

export function etiquetaCliente(s, c, cli) {
  const m = cli && c.mascotaId ? mascota(s, cli, c.mascotaId) : null;
  return m ? `${m.nombre} (${cli.nombre})` : cli?.nombre || '—';
}

// Caja: registra un movimiento en el turno abierto (lanza error si la caja está cerrada)
export function registrarMovimiento(st, mov, usuario) {
  if (!st.caja.abierta) throw new Error('La caja está cerrada. Ábrela para registrar cobros o egresos.');
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const m = {
    id: `mv${st.seq++}`, fecha: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    usuario: usuario?.usuario || '', ...mov, monto: round2(mov.monto),
  };
  st.caja.abierta.movimientos.push(m);
  return m;
}

export const MAX_CONSUMIDOR_FINAL = 50;
export const CATEGORIAS_EGRESO = ['Insumos', 'Limpieza', 'Movilización', 'Servicios básicos', 'Alimentación personal', 'Otros'];

export function diasVencida(f, hoy) {
  if (!f.vencimiento) return 0;
  const a = new Date(f.vencimiento + 'T00:00:00'), b = new Date(hoy + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}
