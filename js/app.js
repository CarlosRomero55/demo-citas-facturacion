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
import * as espera from './modules/espera.js';
import { iniciarKit } from './demo-kit.js';
import { validarCita, horarioDelDia, cliente, servicio, profesional, etiquetaCliente } from './dominio.js';
import { hoyISO, addDays, minutos, hhmm, ahoraHHMM } from './fechas.js';

const MODULOS = {
  dashboard: { titulo: 'Inicio', icono: '◧', mod: dashboard },
  agenda: { titulo: 'Agenda', icono: '▦', mod: agenda },
  espera: { titulo: 'Lista de espera', icono: '⧗', mod: espera },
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
          ...pros.map((p) => credencial(p.usuario, p.clave, 'Profesional', `${p.nombre}: su agenda y notas`, llenar))),
        h('h2', { class: 'mt' }, 'Lo que ven tus clientes'),
        h('div', { class: 'publicos' },
          h('a', { class: 'publico-link', href: 'reservar.html', target: '_blank', rel: 'noopener' }, h('strong', {}, 'Página de reservas ↗'), h('span', {}, 'El cliente agenda desde su celular')),
          h('a', { class: 'publico-link', href: 'sala.html', target: '_blank', rel: 'noopener' }, h('strong', {}, 'Pantalla de sala de espera ↗'), h('span', {}, 'Para la TV de la recepción'))))));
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
  if (!store.obtener().espera) store.actualizar(espera.sembrarEspera);
  usuario = store.sesion();
  if (!usuario || !store.obtener().usuarios.some((u) => u.id === usuario.id)) { usuario = null; pantallaLogin(); return; }
  render();
}

// La página de reservas (otra pestaña) escribió en el almacenamiento: se recarga y se muestra al instante.
window.addEventListener('storage', (ev) => {
  if (!ev.key || !ev.key.startsWith('demo-citas-facturacion:v')) return;
  const antes = new Set(store.obtener().citas.map((c) => c.id));
  store.cargar();
  const nueva = store.obtener().citas.find((c) => !antes.has(c.id) && c.origen === 'web');
  if (!usuario) return;
  if (!document.querySelector('.modal-fondo')) render();
  if (nueva) {
    const s = store.obtener();
    kit.avisar(`Nueva reserva desde la web: ${etiquetaCliente(s, nueva, cliente(s, nueva.clienteId))}, ${servicio(s, nueva.servicioId)?.nombre}, ${nueva.fecha === hoyISO() ? 'hoy' : nueva.fecha.split('-').reverse().slice(0, 2).join('/')} a las ${nueva.hora}.`,
      { accion: { texto: 'Ver en agenda', ir: () => verCitaEnAgenda(nueva) } });
    requestAnimationFrame(() => document.querySelector(`[data-cita="${nueva.id}"]`)?.classList.add('kit-nuevo'));
  }
});

window.addEventListener('hashchange', () => { cerrarModales(); if (usuario) { render(); document.getElementById('contenido')?.focus({ preventScroll: true }); window.scrollTo(0, 0); } });
iniciar();

// ---------- Kit de demo: recorrido, escenarios y simulación en vivo ----------
function entrarComo(u, clave, ruta) {
  if (!usuario || usuario.usuario !== u) {
    usuario = store.iniciarSesion(u, clave);
  }
  if (location.hash === ruta) render(); else location.hash = ruta;
}
const comoAdmin = (ruta) => () => entrarComo('admin', 'admin123', ruta);

const PASO_FINAL = {
  selector: '.kit-barra__cta',
  titulo: '¿Te sirve algo así?',
  texto: 'Lo adapto a tu negocio: tus servicios, tus horarios y tu forma de cobrar. Escríbeme y lo conversamos sin compromiso.',
  boton: 'Seguir explorando',
};
const PASOS_AGENDA = [
  { preparar: comoAdmin('#/agenda'), selector: '.agenda-grid', titulo: 'La agenda de todo el equipo', texto: 'Cada columna es un profesional. Toca un espacio libre para agendar o arrastra una cita para moverla. Al tocar una cita de hoy puedes "Llamar a sala": el nombre aparece en la TV de la recepción.' },
];
const PASOS_CLIENTES = [
  { preparar: comoAdmin('#/dashboard'), selector: '.publico-tarjeta', titulo: 'Tus clientes reservan solos', texto: 'Comparte la página de reservas: el cliente elige servicio, profesional y hora desde su celular y la cita entra a la agenda al instante. Pruébala abriéndola en otra pestaña.' },
  { selector: '.recordatorios', titulo: 'Recordatorios con un toque', texto: 'Las citas de mañana, cada una con su mensaje de WhatsApp listo. Al enviarlo queda marcado, para no repetir.' },
];
const PASOS_ESPERA = [
  { preparar: comoAdmin('#/espera'), selector: '.espera-lista, .vacio-mod', titulo: 'Lista de espera', texto: 'Si alguien cancela, el sistema propone ofrecer ese horario a quien espera y deja el mensaje listo. Las cancelaciones dejan de ser horas perdidas.' },
];
const PASOS_FACTURA = [
  { preparar: comoAdmin('#/facturas'), selector: '.tabla-mini', titulo: 'Facturar en un clic', texto: 'Las citas atendidas quedan listas para facturar. El comprobante sale con IVA, clave de acceso y RIDE (simulado, sin validez ante el SRI).' },
];
const PASOS_CAJA = [
  { preparar: comoAdmin('#/caja'), selector: '.pila .kpis, .tarjeta-estrecha', titulo: 'Caja que cuadra', texto: 'Abres la caja con el fondo, los cobros en efectivo entran solos, registras egresos y al final haces el arqueo con la diferencia calculada.' },
];

const kit = iniciarKit({
  id: 'citas',
  contacto: 'https://carlosromeroportafolio.vercel.app/es/contacto?desde=demo-citas',
  venta: '¿Quieres uno así? Hablemos',
  recorrido: [
    { titulo: 'Bienvenido a la demo', texto: 'Un negocio de servicios ficticio con citas, facturas y caja. Puedes cambiar el giro (veterinaria, odontología, peluquería) desde la barra superior. Te muestro lo principal en 1 minuto.' },
    { preparar: comoAdmin('#/dashboard'), selector: '.kpis', titulo: 'El día en una mirada', texto: 'Citas de hoy, ingresos del mes y lo que te deben. Se actualiza con cada cita y cada cobro.' },
    ...PASOS_CLIENTES,
    ...PASOS_AGENDA, ...PASOS_ESPERA, ...PASOS_FACTURA, ...PASOS_CAJA, PASO_FINAL,
  ],
  escenarios: {
    agenda: { pasos: [...PASOS_AGENDA, PASO_FINAL] },
    factura: { pasos: [...PASOS_FACTURA, PASO_FINAL] },
    caja: { pasos: [...PASOS_CAJA, PASO_FINAL] },
    reservas: { pasos: [...PASOS_CLIENTES, PASO_FINAL] },
    espera: { pasos: [...PASOS_ESPERA, PASO_FINAL] },
  },
  restablecer: () => { store.restablecer(); store.actualizar(espera.sembrarEspera); if (usuario) render(); else pantallaLogin(); },
  simulacion: { cadaMs: [20000, 35000], tick: simular },
});

// Busca el primer espacio libre (hoy más tarde o mañana) y agenda una cita como si llegara por la web.
function nuevaCitaEnLinea(s) {
  const hoy = hoyISO();
  const ahora = minutos(ahoraHHMM()) + 60;
  const intervalo = s.config.intervalo;
  for (const fecha of [hoy, addDays(hoy, 1), addDays(hoy, 2)]) {
    const hd = horarioDelDia(s, fecha);
    if (!hd) continue;
    const desde = fecha === hoy ? Math.max(hd.inicio, Math.ceil(ahora / intervalo) * intervalo) : hd.inicio + 60;
    const servicios = s.servicios.filter((x) => x.activo !== false);
    const sv = servicios[Math.floor(Math.random() * servicios.length)];
    const cli = s.clientes[Math.floor(Math.random() * s.clientes.length)];
    for (let t = desde; t + sv.duracion <= hd.fin; t += intervalo * 2) {
      for (const p of [...s.profesionales].sort(() => Math.random() - 0.5)) {
        const c = { clienteId: cli.id, servicioId: sv.id, profesionalId: p.id, fecha, hora: hhmm(t), duracion: sv.duracion,
          estado: 'agendada', notas: 'Agendada en línea', notasAtencion: '', facturaId: null, creada: hoy };
        if (cli.mascotas?.length) c.mascotaId = cli.mascotas[0].id;
        if (!validarCita(s, c).length) return c;
      }
    }
  }
  return null;
}

const VISTAS_EN_VIVO = new Set(['dashboard', 'agenda']);
// "Ver agenda" desde el aviso: abre el día de la cita y la resalta.
async function verCitaEnAgenda(c) {
  location.hash = `#/agenda?fecha=${c.fecha}`;
  for (let i = 0; i < 30; i++) {
    const n = document.querySelector(`[data-cita="${c.id}"]`);
    if (n) { n.scrollIntoView({ block: 'center', behavior: 'smooth' }); n.classList.add('kit-nuevo'); return; }
    await new Promise((r) => setTimeout(r, 100));
  }
}
function simular() {
  if (!usuario) return null;
  const s = store.obtener();
  // Redibuja la vista si muestra lo que cambió y resalta el elemento nuevo un momento.
  const refrescar = (citaId) => {
    const { modulo } = parseHash();
    if (!VISTAS_EN_VIVO.has(modulo) || document.querySelector('.modal-fondo')) return;
    render();
    requestAnimationFrame(() => {
      const n = modulo === 'agenda' ? (citaId ? document.querySelector(`[data-cita="${citaId}"]`) : null)
        : modulo === 'dashboard' ? document.querySelector('.kpis > :first-child') : null;
      if (n) n.classList.add('kit-nuevo');
    });
  };
  // La mitad de las veces un cliente confirma su cita de hoy; si no hay, llega una nueva reserva en línea.
  const hoy = hoyISO();
  const porConfirmar = s.citas.filter((c) => c.fecha === hoy && c.estado === 'agendada' && minutos(c.hora) > minutos(ahoraHHMM()));
  if (porConfirmar.length && Math.random() < 0.5) {
    const c = porConfirmar[0];
    store.actualizar((st) => { st.citas.find((x) => x.id === c.id).estado = 'confirmada'; });
    refrescar(c.id);
    return { mensaje: `${etiquetaCliente(s, c, cliente(s, c.clienteId))} confirmó su cita de hoy a las ${c.hora}.`, tipo: 'info' };
  }
  const nueva = nuevaCitaEnLinea(s);
  if (!nueva) return null;
  const creada = store.actualizar((st) => { const c = { ...nueva, id: store.nuevoId(st, 'a') }; st.citas.push(c); return c; });
  refrescar(creada.id);
  const cuando = creada.fecha === hoy ? 'hoy' : creada.fecha === addDays(hoy, 1) ? 'mañana' : 'pasado mañana';
  return {
    mensaje: `Nueva reserva en línea: ${servicio(s, creada.servicioId)?.nombre} con ${profesional(s, creada.profesionalId)?.nombre}, ${cuando} a las ${creada.hora}.`,
    accion: { texto: 'Ver agenda', ir: () => verCitaEnAgenda(creada) },
  };
}
