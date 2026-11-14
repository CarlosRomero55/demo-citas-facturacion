// Capa de persistencia: localStorage con versión de esquema, semilla y restablecimiento.
import { buildSeed, SCHEMA_VERSION } from './seed.js';

const KEY = 'demo-citas-facturacion:v' + SCHEMA_VERSION;
const KEY_SESION = 'demo-citas-facturacion:sesion';
let state = null;
let memoria = null; // respaldo si localStorage no está disponible
const oyentes = new Set();

function leer(k) { try { return localStorage.getItem(k); } catch { return memoria?.[k] ?? null; } }
function escribir(k, v) {
  try { localStorage.setItem(k, v); } catch { memoria = memoria || {}; memoria[k] = v; }
}

export function cargar() {
  const raw = leer(KEY);
  if (raw) {
    try {
      const s = JSON.parse(raw);
      if (s && s.version === SCHEMA_VERSION) { state = s; return state; }
    } catch { /* datos corruptos: se regenera la semilla */ }
  }
  state = buildSeed('veterinaria');
  guardar();
  return state;
}

export const obtener = () => state;

export function guardar() { escribir(KEY, JSON.stringify(state)); }

// Aplica un cambio atómico: si fn lanza error, no se guarda nada.
export function actualizar(fn) {
  const copia = structuredClone(state);
  const r = fn(copia);
  state = copia;
  guardar();
  oyentes.forEach((o) => o(state));
  return r;
}

export function restablecer(giro) {
  state = buildSeed(giro || state?.giro || 'veterinaria');
  guardar();
  oyentes.forEach((o) => o(state));
}

export const suscribir = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

export const nuevoId = (s, prefijo) => `${prefijo}${s.seq++}`;

// Sesión del usuario (solo en esta pestaña)
export function sesion() {
  try { const raw = sessionStorage.getItem(KEY_SESION); return raw ? JSON.parse(raw) : null; } catch { return memoria?.sesion || null; }
}
export function iniciarSesion(usuario, clave) {
  const u = state.usuarios.find((x) => x.usuario === usuario.trim().toLowerCase() && x.clave === clave);
  if (!u) return null;
  const s = { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, profesionalId: u.profesionalId || null };
  try { sessionStorage.setItem(KEY_SESION, JSON.stringify(s)); } catch { memoria = memoria || {}; memoria.sesion = s; }
  return s;
}
export function cerrarSesion() {
  try { sessionStorage.removeItem(KEY_SESION); } catch { if (memoria) memoria.sesion = null; }
}
