// Página pública de reservas: el cliente elige servicio, profesional, día y hora, y deja sus datos.
// La cita se guarda en el mismo almacenamiento que el sistema: si el sistema está abierto en otra
// pestaña, la cita aparece al instante en la agenda (evento "storage").
import * as store from './store.js';
import { h, limpiar, dinero } from './ui.js';
import { GIROS } from './config-giros.js';
import { validarCita, horarioDelDia, giro } from './dominio.js';
import { hoyISO, addDays, minutos, hhmm, ahoraHHMM, diaCorto, fechaLarga, parseISO } from './fechas.js';

const raiz = document.getElementById('reserva');
const sel = { servicioId: null, profesionalId: 'cualquiera', fecha: null, hora: null, profAsignado: null };
let paso = 1;

function s() { return store.obtener(); }

function cabecera() {
  const st = s(); const g = GIROS[st.giro];
  return h('header', { class: 'res-cab' },
    h('span', { class: 'res-logo', 'aria-hidden': 'true' }, g.inicial),
    h('div', {}, h('p', { class: 'res-negocio' }, st.negocio.nombre), h('p', { class: 'res-sub' }, 'Reserva tu cita en línea')),
    h('ol', { class: 'res-pasos', 'aria-label': `Paso ${paso} de 4` }, [1, 2, 3, 4].map((n) => h('li', { class: n < paso ? 'hecho' : n === paso ? 'actual' : '' }, ''))));
}

function boton(texto, onclick, clase = '') { return h('button', { type: 'button', class: `res-btn ${clase}`, onclick }, texto); }

/** Horas libres de un día: para un profesional o, si es "cualquiera", para el primero que esté libre. */
function horasLibres(fecha) {
  const st = s(); const hd = horarioDelDia(st, fecha); if (!hd) return [];
  const sv = st.servicios.find((x) => x.id === sel.servicioId);
  const activos = st.profesionales.filter((p) => p.activo !== false);
  const pros = sel.profesionalId === 'cualquiera' ? activos : activos.filter((p) => p.id === sel.profesionalId);
  const desde = fecha === hoyISO() ? Math.max(hd.inicio, Math.ceil((minutos(ahoraHHMM()) + 45) / 30) * 30) : hd.inicio;
  const libres = [];
  for (let t = desde; t + sv.duracion <= hd.fin; t += 30) {
    const ref = st.clientes[0];
    const pro = pros.find((p) => !validarCita(st, { clienteId: ref.id, mascotaId: ref.mascotas?.[0]?.id, servicioId: sv.id, profesionalId: p.id, fecha, hora: hhmm(t), duracion: sv.duracion, estado: 'agendada' }).length);
    if (pro) libres.push({ hora: hhmm(t), profesionalId: pro.id });
  }
  return libres;
}

function pintar() {
  const st = s(); const g = giro(st);
  limpiar(raiz).append(cabecera());
  const cuerpo = h('section', { class: 'res-cuerpo' });
  raiz.append(cuerpo);

  if (paso === 1) {
    cuerpo.append(h('h1', {}, '¿Qué servicio necesitas?'),
      h('ul', { class: 'res-lista' }, st.servicios.filter((x) => x.activo !== false).map((sv) => h('li', {},
        h('button', { type: 'button', class: `res-opcion ${sel.servicioId === sv.id ? 'sel' : ''}`, onclick: () => { sel.servicioId = sv.id; paso = 2; pintar(); } },
          h('span', { class: 'res-op-tit' }, sv.nombre), h('span', { class: 'res-op-meta' }, `${sv.duracion} min · ${dinero(sv.precio)}`))))));
  }
  if (paso === 2) {
    const opciones = [{ id: 'cualquiera', nombre: 'Cualquiera disponible', esp: 'El primer horario libre' }, ...st.profesionales.filter((p) => p.activo !== false).map((p) => ({ id: p.id, nombre: p.nombre, esp: p.especialidad || g.textos.profesional }))];
    cuerpo.append(h('h1', {}, `¿Con quién?`),
      h('ul', { class: 'res-lista' }, opciones.map((p) => h('li', {},
        h('button', { type: 'button', class: `res-opcion ${sel.profesionalId === p.id ? 'sel' : ''}`, onclick: () => { sel.profesionalId = p.id; paso = 3; sel.fecha = null; pintar(); } },
          h('span', { class: 'res-op-tit' }, p.nombre), h('span', { class: 'res-op-meta' }, p.esp))))),
      boton('Atrás', () => { paso = 1; pintar(); }, 'sec'));
  }
  if (paso === 3) {
    const dias = []; for (let i = 0; i < 10 && dias.length < 7; i++) { const f = addDays(hoyISO(), i); if (horarioDelDia(st, f)) dias.push(f); }
    sel.fecha ||= dias.find((f) => horasLibres(f).length) || dias[0];
    const horas = horasLibres(sel.fecha);
    cuerpo.append(h('h1', {}, 'Elige día y hora'),
      h('div', { class: 'res-dias', role: 'group', 'aria-label': 'Días disponibles' }, dias.map((f) => h('button', {
        type: 'button', class: `res-dia ${f === sel.fecha ? 'sel' : ''}`, 'aria-pressed': String(f === sel.fecha),
        onclick: () => { sel.fecha = f; pintar(); } }, h('span', {}, f === hoyISO() ? 'Hoy' : diaCorto(f)), h('strong', {}, String(parseISO(f).getDate()))))),
      horas.length
        ? h('div', { class: 'res-horas', role: 'group', 'aria-label': `Horas libres del ${fechaLarga(sel.fecha)}` }, horas.map((x) => h('button', {
          type: 'button', class: 'res-hora', onclick: () => { sel.hora = x.hora; sel.profAsignado = x.profesionalId; paso = 4; pintar(); } }, x.hora)))
        : h('p', { class: 'res-vacio' }, 'No quedan horas libres ese día. Prueba con otro día.'),
      boton('Atrás', () => { paso = 2; pintar(); }, 'sec'));
  }
  if (paso === 4) {
    const sv = st.servicios.find((x) => x.id === sel.servicioId); const pro = st.profesionales.find((p) => p.id === sel.profAsignado);
    const nombre = h('input', { id: 'r-nombre', required: true, maxlength: 60, autocomplete: 'name' });
    const tel = h('input', { id: 'r-tel', required: true, inputmode: 'tel', maxlength: 10, placeholder: '09XXXXXXXX', autocomplete: 'tel' });
    const mascota = g.features.mascotas ? h('input', { id: 'r-mascota', required: true, maxlength: 30, placeholder: 'Ej.: Rocky' }) : null;
    const error = h('p', { class: 'res-error', role: 'alert' });
    cuerpo.append(h('h1', {}, 'Tus datos'),
      h('p', { class: 'res-resumen' }, h('strong', {}, sv.nombre), ` con ${pro.nombre}`, h('br'), `${fechaLarga(sel.fecha)} a las ${sel.hora}`),
      h('form', { class: 'res-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); confirmarReserva(nombre.value.trim(), tel.value.trim(), mascota?.value.trim(), error); } },
        h('label', { for: 'r-nombre' }, 'Nombre y apellido'), nombre,
        h('label', { for: 'r-tel' }, 'Celular'), tel,
        mascota ? [h('label', { for: 'r-mascota' }, 'Nombre de tu mascota'), mascota] : null,
        error,
        h('button', { type: 'submit', class: 'res-btn' }, 'Confirmar reserva')),
      boton('Atrás', () => { paso = 3; pintar(); }, 'sec'));
    nombre.focus();
  }
  if (paso === 5) {
    const c = s().citas.find((x) => x.id === sel.citaId);
    const sv = st.servicios.find((x) => x.id === c.servicioId); const pro = st.profesionales.find((p) => p.id === c.profesionalId);
    cuerpo.append(h('div', { class: 'res-ok' },
      h('div', { class: 'res-check', 'aria-hidden': 'true' }),
      h('h1', {}, '¡Cita reservada!'),
      h('p', {}, h('strong', {}, sv.nombre), ` con ${pro.nombre}`), h('p', {}, `${fechaLarga(c.fecha)} a las ${c.hora}`),
      h('p', { class: 'res-sub' }, 'Te enviaremos un recordatorio por WhatsApp el día anterior.'),
      boton('Reservar otra cita', () => { Object.assign(sel, { servicioId: null, profesionalId: 'cualquiera', fecha: null, hora: null }); paso = 1; pintar(); }, 'sec')));
  }
}

function confirmarReserva(nombre, tel, nombreMascota, error) {
  if (nombre.length < 3) { error.textContent = 'Escribe tu nombre y apellido.'; return; }
  if (!/^09\d{8}$/.test(tel)) { error.textContent = 'El celular debe tener 10 dígitos y empezar con 09.'; return; }
  if (giro(s()).features.mascotas && !nombreMascota) { error.textContent = 'Escribe el nombre de tu mascota.'; return; }
  try {
    const id = store.actualizar((st) => {
      const sv = st.servicios.find((x) => x.id === sel.servicioId);
      let cli = st.clientes.find((x) => x.telefono === tel);
      if (!cli) {
        cli = { id: store.nuevoId(st, 'c'), tipoId: 'consumidor', identificacion: '', nombre, telefono: tel, email: '', direccion: '', notas: 'Registrado desde la página de reservas', creado: hoyISO() };
        if (giro(st).features.mascotas) cli.mascotas = [];
        st.clientes.push(cli);
      }
      let mascotaId;
      if (cli.mascotas && nombreMascota) {
        let m = cli.mascotas.find((x) => x.nombre.toLowerCase() === nombreMascota.toLowerCase());
        if (!m) { m = { id: store.nuevoId(st, 'm'), nombre: nombreMascota, especie: 'Perro', raza: 'Mestizo', edad: 1, peso: 1, vacunas: [] }; cli.mascotas.push(m); }
        mascotaId = m.id;
      }
      const c = { id: store.nuevoId(st, 'a'), clienteId: cli.id, mascotaId, servicioId: sv.id, profesionalId: sel.profAsignado, fecha: sel.fecha, hora: sel.hora,
        duracion: sv.duracion, estado: 'agendada', notas: 'Reserva en línea', notasAtencion: '', facturaId: null, creada: hoyISO(), origen: 'web' };
      const errores = validarCita(st, c);
      if (errores.length) throw new Error(errores[0]);
      st.citas.push(c);
      return c.id;
    });
    sel.citaId = id; paso = 5; pintar();
  } catch (e) {
    error.textContent = `Ese horario acaba de ocuparse. Elige otro. (${e.message})`;
    paso = 3; setTimeout(pintar, 1500);
  }
}

store.cargar();
pintar();
