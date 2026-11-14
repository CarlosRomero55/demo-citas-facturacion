// Utilidades de fecha en hora local (formato ISO YYYY-MM-DD y HH:MM)

const pad = (n) => String(n).padStart(2, '0');

export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hoyISO = () => isoDate(new Date());
export const ahoraHHMM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export function parseISO(s) {
  const [a, m, d] = s.split('-').map(Number);
  return new Date(a, m - 1, d);
}
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return isoDate(d); };
export const diaSemana = (s) => parseISO(s).getDay(); // 0 domingo … 6 sábado
export function lunesDe(s) {
  const d = parseISO(s); const w = d.getDay();
  d.setDate(d.getDate() - (w === 0 ? 6 : w - 1));
  return isoDate(d);
}
export const diffDias = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

export const minutos = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const hhmm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const nombreDia = (s) => DIAS[diaSemana(s)];
export const diaCorto = (s) => DIAS_CORTOS[diaSemana(s)];
export function fechaLarga(s) { const d = parseISO(s); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; }
export function fechaCorta(s) { const [a, m, d] = s.split('-'); return `${d}/${m}/${a}`; }
export const nombreMes = (i) => MESES[i];
export const esFechaValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDate(parseISO(s)) === s;
export const esHoraValida = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
