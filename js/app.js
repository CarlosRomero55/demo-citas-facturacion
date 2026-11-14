// Punto de entrada: sesión, layout, navegación por hash y montaje de módulos.
import * as store from './store.js';
import { GIROS, ROLES } from './config-giros.js';
import { h, limpiar, select, confirmar, toast, cerrarModales } from './ui.js';
import * as dashboard from './modules/dashboard.js';
import * as agenda from './modules/agenda.js';
import * as clientes from './modules/clientes.js';
import * as servicios from './modules/servicios.js';
import * as facturas from './modules/facturas.js';
import * as caja from './modules/caja.js';
import * as cxc from './modules/cxc.js';
import * as reportes from './modules/reportes.js';
import * as config from './modules/config.js';

const MODULOS = {
  dashboard: { titulo: 'Inicio', icono: '◧', mod: dashboard },
  agenda: { titulo: 'Agenda', icono: '▦', mod: agenda },
  clientes: { titulo: 'Clientes', icono: '◉', mod: clientes },
  servicios: { titulo: 'Servicios', icono: '☰', mod: servicios },
  facturas: { titulo: 'Facturación', icono: '▤', mod: facturas },
  caja: { titulo: 'Caja', icono: '◫', mod: caja },
  cxc: { titulo: 'Cuentas por cobrar', icono: '◐', mod: cxc },
  reportes: { titulo: 'Reportes', icono: '▥', mod: reportes },
  config: { titulo: 'Configuración', icono: '⚙', mod: config },
};

const raiz = document.getElementById('app');
let usuario = null;

function aplicarTema(s) {
  const g = GIROS[s.giro];
  document.documentElement.style.setProperty('--acento', g.acento);
  document.documentElement.style.setProperty('--acento-suave', g.acentoSuave);
  document.title = `${s.negocio.nombre} · Demo citas y facturación`;
}

function banner() {
  return h('div', { class: 'banner', role: 'note' },
    h('strong', {}, 'Demo con datos ficticios'), ' — se guarda solo en tu navegador. Facturas simuladas sin validez ante el SRI.');
}

async function cambiarGiro(nuevo, alTerminar) {
  const ok = await confirmar('Cambiar de giro', `Se cargarán datos de ejemplo de "${GIROS[nuevo].etiqueta}" y se perderán los cambios hechos en esta demo.`, 'Cambiar y recargar datos');
  if (!ok) return false;
  store.restablecer(nuevo);
  toast(`Giro cambiado a ${GIROS[nuevo].etiqueta}`);
  alTerminar?.();
  return true;
}

function pantallaLogin() {
  const s = store.obtener();
  aplicarTema(s);
  const err = h('p', { class: 'error', role: 'alert' });
  const inUser = h('input', { name: 'usuario', autocomplete: 'username', required: true, value: 'admin' });
  const inClave = h('input', { name: 'clave', type: 'password', autocomplete: 'current-password', required: true, value: 'admin123' });
  const selGiro = select(Object.values(GIROS).map((g) => [g.id, g.etiqueta]), s.giro, { 'aria-label': 'Giro del negocio' });
  selGiro.addEventListener('change', async () => {
    if (!(await cambiarGiro(selGiro.value, pantallaLogin))) selGiro.value = s.giro;
  });
  const llenar = (u, c) => { inUser.value = u; inClave.value = c; inClave.focus(); };
  const pros = s.usuarios.filter((u) => u.rol === 'profesional');
  const form = h('form', {
    class: 'login-form', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const u = store.iniciarSesion(inUser.value, inClave.value);
      if (!u) { err.textContent = 'Usuario o clave incorrectos.'; return; }
      location.hash = u.rol === 'profesional' ? '#/agenda' : '#/dashboard';
      iniciar();
    },
  },
  h('div', { class: 'campo' }, h('label', { for: 'lg-u' }, 'Usuario'), Object.assign(inUser, { id: 'lg-u' })),
  h('div', { class: 'campo' }, h('label', { for: 'lg-c' }, 'Clave'), Object.assign(inClave, { id: 'lg-c' })),
  err,
  h('button', { class: 'btn btn-bloque', type: 'submit' }, 'Ingresar'));

  limpiar(raiz).append(
    banner(),
    h('main', { class: 'login' },
      h('section', { class: 'login-tarjeta' },
        h('p', { class: 'eyebrow' }, 'Demo · Citas, facturación y caja'),
        h('h1', {}, s.negocio.nombre),
        h('div', { class: 'campo' }, h('label', {}, 'Giro de la demo'), selGiro),
        form),
      h('aside', { class: 'login-cred', 'aria-label': 'Credenciales de prueba' },
        h('h2', {}, 'Credenciales de prueba'),
        h('p', { class: 'sub' }, 'Toca una fila para llenar el formulario.'),
        h('ul', { class: 'cred-lista' },
          credencial('admin', 'admin123', 'Administrador', 'Todo el sistema', llenar),
          credencial('recepcion', 'recep123', 'Recepción', 'Agenda, cobros, caja y cuentas por cobrar', llenar),
          ...pros.map((p) => credencial(p.usuario, p.clave, 'Profesional', `${p.nombre}: su agenda y notas`, llenar))))));
}

function credencial(u, c, rol, desc, llenar) {
  return h('li', {}, h('button', { type: 'button', class: 'cred', onclick: () => llenar(u, c) },
    h('span', { class: 'cred-rol' }, rol), h('code', {}, `${u} / ${c}`), h('span', { class: 'cred-desc' }, desc)));
}

function layout(s, actual) {
  const permitidos = ROLES[usuario.rol].modulos;
  const g = GIROS[s.giro];
  const navLinks = permitidos.map((k) => {
    let titulo = MODULOS[k].titulo;
    if (k === 'clientes') titulo = g.textos.clientes;
    return h('a', { href: `#/${k}`, class: k === actual ? 'activo' : '', 'aria-current': k === actual ? 'page' : null },
      h('span', { class: 'ico', 'aria-hidden': 'true' }, MODULOS[k].icono), titulo);
  });
  const menuBtn = h('button', { class: 'btn-icono menu-btn', type: 'button', 'aria-label': 'Abrir menú', 'aria-expanded': 'false',
    onclick: () => { const ab = document.body.classList.toggle('nav-abierta'); menuBtn.setAttribute('aria-expanded', String(ab)); } }, '☰');
  const selGiro = select(Object.values(GIROS).map((x) => [x.id, x.etiqueta]), s.giro, { 'aria-label': 'Giro de la demo', class: 'sel-giro' });
  selGiro.addEventListener('change', async () => { if (!(await cambiarGiro(selGiro.value, () => render()))) selGiro.value = s.giro; });

  const contenido = h('main', { id: 'contenido', class: 'contenido', tabindex: '-1' });
  const shell = h('div', { class: 'shell' },
    h('nav', { class: 'lateral', 'aria-label': 'Principal' },
      h('div', { class: 'marca' }, h('span', { class: 'marca-logo', 'aria-hidden': 'true' }, g.inicial),
        h('div', {}, h('strong', {}, s.negocio.nombre), h('small', {}, g.etiqueta))),
      h('div', { class: 'nav-links', onclick: () => document.body.classList.remove('nav-abierta') }, navLinks)),
    h('div', { class: 'principal' },
      h('header', { class: 'barra' },
        menuBtn,
        h('div', { class: 'barra-giro' }, selGiro),
        h('div', { class: 'barra-user' },
          h('span', { class: 'user-nombre' }, usuario.nombre), h('span', { class: 'badge' }, ROLES[usuario.rol].etiqueta),
          h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => { store.cerrarSesion(); usuario = null; location.hash = ''; pantallaLogin(); } }, 'Salir'))),
      contenido));
  limpiar(raiz).append(banner(), shell);
  return contenido;
}

function parseHash() {
  const [ruta, qs] = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('?');
  const [modulo, ...resto] = ruta.split('/');
  return { modulo, resto, params: new URLSearchParams(qs || '') };
}

function render() {
  const s = store.obtener();
  aplicarTema(s);
  const u = s.usuarios.find((x) => x.id === usuario.id);
  if (u) usuario = { ...usuario, nombre: u.nombre, profesionalId: u.profesionalId || null };
  let { modulo, resto, params } = parseHash();
  const permitidos = ROLES[usuario.rol].modulos;
  if (!permitidos.includes(modulo)) { modulo = permitidos[0]; history.replaceState(null, '', `#/${modulo}`); }
  const cont = layout(s, modulo);
  const def = MODULOS[modulo];
  const ctx = {
    s, usuario, params, resto,
    nav: (hash) => { location.hash = hash; },
    refrescar: () => render(),
    actualizar: (fn) => { const r = store.actualizar(fn); render(); return r; },
  };
  if (def.mod) {
    try { cont.append(def.mod.render(ctx)); }
    catch (e) { console.error(e); cont.append(h('p', { class: 'error' }, 'Ocurrió un error al mostrar este módulo.')); }
  } else {
    cont.append(h('section', { class: 'tarjeta vacio-mod' }, h('h1', {}, def.titulo), h('p', {}, 'Este módulo se construye en la siguiente parte de la demo.')));
  }
}

function iniciar() {
  store.cargar();
  usuario = store.sesion();
  if (!usuario || !store.obtener().usuarios.some((u) => u.id === usuario.id)) { usuario = null; pantallaLogin(); return; }
  render();
}

window.addEventListener('hashchange', () => { cerrarModales(); if (usuario) { render(); document.getElementById('contenido')?.focus({ preventScroll: true }); window.scrollTo(0, 0); } });
iniciar();
