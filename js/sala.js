// Pantalla de sala de espera (para una TV): quién está siendo llamado, quién sigue con cada profesional.
// Se actualiza sola cuando en el sistema (otra pestaña) se toca "Llamar a sala".
import * as store from './store.js';
import { h, limpiar } from './ui.js';
import { GIROS } from './config-giros.js';
import { hoyISO, minutos, ahoraHHMM } from './fechas.js';

const raiz = document.getElementById('sala');
let ultimaVista = null;

/** Nombre corto y respetuoso para mostrar en público: mascota (veterinaria) o nombre + inicial. */
function quien(st, c) {
  const cli = st.clientes.find((x) => x.id === c.clienteId);
  const masc = cli?.mascotas?.find((m) => m.id === c.mascotaId);
  const [n, a] = (cli?.nombre || 'Cliente').split(' ');
  return masc ? `${masc.nombre} (${n} ${a ? a[0] + '.' : ''})` : `${n} ${a ? a[0] + '.' : ''}`;
}

function sonar() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [880, 1175].forEach((f, i) => { const o = ac.createOscillator(); const g = ac.createGain(); o.frequency.value = f; g.gain.value = 0.07; o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * 0.22); o.stop(ac.currentTime + i * 0.22 + 0.18); });
    setTimeout(() => ac.close(), 800);
  } catch { /* sin audio hasta que la persona interactúe */ }
}

function pintar() {
  const st = store.cargar();
  const g = GIROS[st.giro];
  const hoy = hoyISO(); const ahora = minutos(ahoraHHMM());
  const llamadas = (st.llamadas || []).filter((l) => Date.now() - new Date(l.en).getTime() < 5 * 60e3);
  const ultima = llamadas.at(-1);
  const citasHoy = st.citas.filter((c) => c.fecha === hoy && ['agendada', 'confirmada'].includes(c.estado)).sort((a, b) => minutos(a.hora) - minutos(b.hora));

  let llamando = null;
  if (ultima) {
    const c = st.citas.find((x) => x.id === ultima.citaId);
    const pro = c && st.profesionales.find((p) => p.id === c.profesionalId);
    if (c) llamando = { texto: quien(st, c), pro: pro?.nombre, consultorio: ultima.consultorio };
  }
  const nueva = ultima && ultima.id !== ultimaVista;
  if (nueva) { ultimaVista = ultima.id; sonar(); }

  const reloj = new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit' }).format(new Date());
  limpiar(raiz).append(
    h('header', { class: 'sala-cab' },
      h('div', { class: 'sala-marca' }, h('span', { class: 'res-logo', 'aria-hidden': 'true' }, g.inicial), h('strong', {}, st.negocio.nombre)),
      h('span', { class: 'sala-reloj' }, reloj)),
    h('section', { class: `sala-llamado ${llamando ? '' : 'vacio'} ${nueva ? 'nuevo' : ''}`, 'aria-label': 'Llamado actual' },
      llamando
        ? [h('p', { class: 'sala-et' }, 'Llamando a'), h('p', { class: 'sala-nombre' }, llamando.texto), h('p', { class: 'sala-donde' }, `${llamando.consultorio} · ${llamando.pro}`)]
        : [h('p', { class: 'sala-et' }, 'Bienvenidos'), h('p', { class: 'sala-nombre chico' }, 'Le llamaremos por esta pantalla'), h('p', { class: 'sala-donde' }, 'Por favor, permanezca en la sala de espera')]),
    h('section', { class: 'sala-cols', 'aria-label': 'Próximos turnos por profesional' },
      st.profesionales.filter((p) => p.activo !== false).map((p, i) => {
        const suyas = citasHoy.filter((c) => c.profesionalId === p.id && minutos(c.hora) + c.duracion >= ahora).slice(0, 3);
        return h('div', { class: 'sala-col' },
          h('p', { class: 'sala-pro' }, p.nombre), h('p', { class: 'sala-cons' }, `Consultorio ${i + 1}`),
          suyas.length ? h('ol', {}, suyas.map((c) => h('li', {}, h('span', { class: 'sala-hora' }, c.hora), h('span', {}, quien(st, c))))) : h('p', { class: 'sala-libre' }, 'Sin turnos pendientes'));
      })),
    h('footer', { class: 'sala-pie' }, 'Pantalla de demostración · datos ficticios'));
}

window.addEventListener('storage', pintar);
setInterval(pintar, 15000);
pintar();
