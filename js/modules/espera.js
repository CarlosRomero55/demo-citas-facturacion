// Lista de espera: clientes que quieren un espacio antes. Cuando se libera un horario (cancelación)
// o cuando la recepción lo decide, se ofrece el espacio con un toque y un mensaje de WhatsApp listo.
import { h, cabecera, campo, select, modal, toast, whatsappUrl } from '../ui.js';
import { nuevoId } from '../store.js';
import { cliente, servicio, profesional, validarCita, horarioDelDia, txt } from '../dominio.js';
import { hoyISO, addDays, minutos, hhmm, ahoraHHMM, fechaLarga, diffDias } from '../fechas.js';

/** Crea entradas de ejemplo la primera vez (la demo no las traía). */
export function sembrarEspera(st) {
  if (st.espera) return;
  const hoy = hoyISO();
  const sv = st.servicios.filter((x) => x.activo !== false);
  st.espera = [0, 7, 19].map((i, k) => ({
    id: nuevoId(st, 'e'), clienteId: st.clientes[i].id, mascotaId: st.clientes[i].mascotas?.[0]?.id, servicioId: sv[k % sv.length].id, profesionalId: k === 1 ? st.profesionales[0].id : null,
    nota: ['Puede cualquier día en la mañana', 'Prefiere con la misma profesional', 'Urgente, lo antes posible'][k], creada: addDays(hoy, -(k + 1) * 2),
  }));
}

/** Próximo espacio libre para una entrada de la lista de espera. */
export function proximoEspacio(s, e) {
  const sv = servicio(s, e.servicioId);
  const pros = e.profesionalId ? s.profesionales.filter((p) => p.id === e.profesionalId) : s.profesionales.filter((p) => p.activo !== false);
  for (let d = 0; d < 14; d++) {
    const fecha = addDays(hoyISO(), d); const hd = horarioDelDia(s, fecha); if (!hd) continue;
    const desde = d === 0 ? Math.max(hd.inicio, Math.ceil((minutos(ahoraHHMM()) + 60) / 15) * 15) : hd.inicio;
    for (let t = desde; t + sv.duracion <= hd.fin; t += 15) {
      for (const p of pros) {
        const c = { clienteId: e.clienteId, mascotaId: e.mascotaId, servicioId: sv.id, profesionalId: p.id, fecha, hora: hhmm(t), duracion: sv.duracion, estado: 'agendada' };
        if (!validarCita(s, c).length) return c;
      }
    }
  }
  return null;
}

function mensajeOferta(s, e, c) {
  const cli = cliente(s, e.clienteId);
  return `Hola ${cli.nombre.split(' ')[0]}, le escribimos de ${s.negocio.nombre}. Se liberó un espacio para ${servicio(s, c.servicioId).nombre} el ${fechaLarga(c.fecha)} a las ${c.hora} con ${profesional(s, c.profesionalId).nombre}. ¿Lo tomamos para usted? Responda SÍ para confirmarlo.`;
}

/** Modal para ofrecer un espacio concreto a una persona de la lista. */
export function ofrecer(ctx, e, espacio, { titulo = 'Ofrecer espacio' } = {}) {
  const s = ctx.s; const cli = cliente(s, e.clienteId);
  const agendar = () => {
    ctx.actualizar((st) => {
      const c = { ...espacio, id: nuevoId(st, 'a'), clienteId: e.clienteId, notas: 'Desde la lista de espera', notasAtencion: '', facturaId: null, creada: hoyISO() };
      if (validarCita(st, c).length) throw new Error('El espacio ya no está libre');
      st.citas.push(c);
      st.espera = st.espera.filter((x) => x.id !== e.id);
    });
    m.cerrar();
    toast(`Cita agendada para ${cli.nombre}`);
  };
  const m = modal(titulo, h('div', { class: 'oferta' },
    h('p', {}, h('strong', {}, cli.nombre), ` espera ${servicio(s, e.servicioId).nombre}.`),
    h('p', { class: 'oferta-espacio' }, `${fechaLarga(espacio.fecha)} · ${espacio.hora} · ${profesional(s, espacio.profesionalId).nombre}`),
    e.nota ? h('p', { class: 'sub' }, `Nota: ${e.nota}`) : null,
    h('div', { class: 'acciones izq' },
      h('a', { class: 'btn btn-wa', href: whatsappUrl(cli.telefono, mensajeOferta(s, e, espacio)), target: '_blank', rel: 'noopener noreferrer' }, 'Enviar oferta por WhatsApp'),
      h('button', { class: 'btn', type: 'button', onclick: agendar }, 'Agendar ahora'))), { ancho: '520px' });
}

/** Tras cancelar una cita: si alguien de la lista cabe en ese horario, se propone ofrecérselo. */
export function alCancelar(ctx, citaCancelada) {
  const s = ctx.s; const lista = s.espera || [];
  if (!lista.length) return;
  const candidatos = lista.filter((e) => (!e.profesionalId || e.profesionalId === citaCancelada.profesionalId) && servicio(s, e.servicioId).duracion <= citaCancelada.duracion);
  const e = candidatos.sort((a, b) => a.creada.localeCompare(b.creada))[0];
  if (!e) return;
  const espacio = { mascotaId: e.mascotaId, servicioId: e.servicioId, profesionalId: citaCancelada.profesionalId, fecha: citaCancelada.fecha, hora: citaCancelada.hora, duracion: servicio(s, e.servicioId).duracion, estado: 'agendada', clienteId: e.clienteId };
  if (validarCita(s, espacio).length) return;
  ofrecer(ctx, e, espacio, { titulo: `Se liberó un espacio · ${lista.length} en lista de espera` });
}

export function render(ctx) {
  const { s } = ctx; const t = txt(s);
  const lista = [...(s.espera || [])].sort((a, b) => a.creada.localeCompare(b.creada));
  const agregar = () => {
    const selCli = select(s.clientes.map((c) => [c.id, c.nombre]), s.clientes[0].id);
    const selSv = select(s.servicios.filter((x) => x.activo !== false).map((x) => [x.id, x.nombre]), s.servicios[0].id);
    const selPro = select([['', 'Cualquiera'], ...s.profesionales.map((p) => [p.id, p.nombre])], '');
    const nota = h('input', { maxlength: 80, placeholder: 'Ej.: solo en las tardes' });
    const m = modal('Agregar a la lista de espera', h('form', { class: 'form', novalidate: true, onsubmit: (ev) => {
      ev.preventDefault();
      ctx.actualizar((st) => { st.espera ||= []; st.espera.push({ id: nuevoId(st, 'e'), clienteId: selCli.value, mascotaId: st.clientes.find((c) => c.id === selCli.value)?.mascotas?.[0]?.id, servicioId: selSv.value, profesionalId: selPro.value || null, nota: nota.value.trim(), creada: hoyISO() }); });
      m.cerrar(); toast('Agregado a la lista de espera');
    } }, campo(t.cliente, selCli), campo('Servicio', selSv), campo(t.profesional, selPro), campo('Nota', nota),
    h('div', { class: 'acciones' }, h('button', { class: 'btn', type: 'submit' }, 'Agregar'))));
  };
  return h('div', { class: 'pagina' },
    cabecera('Lista de espera', lista.length ? `${lista.length} ${lista.length === 1 ? 'persona espera' : 'personas esperan'} un espacio` : 'Nadie en espera',
      h('button', { class: 'btn', type: 'button', onclick: agregar }, '+ Agregar')),
    h('p', { class: 'aviso' }, 'Cuando canceles una cita, el sistema te propone ofrecer ese horario a la primera persona de esta lista que quepa.'),
    lista.length
      ? h('ul', { class: 'espera-lista' }, lista.map((e) => {
        const cli = cliente(s, e.clienteId); const sv = servicio(s, e.servicioId);
        const dias = diffDias(e.creada, hoyISO());
        return h('li', { class: 'tarjeta espera-item' },
          h('div', {}, h('strong', {}, cli.nombre), h('p', { class: 'sub' }, `${sv.nombre} · ${e.profesionalId ? profesional(s, e.profesionalId).nombre : 'cualquier profesional'} · espera hace ${dias} ${dias === 1 ? 'día' : 'días'}`), e.nota ? h('p', { class: 'sub' }, e.nota) : null),
          h('div', { class: 'acciones' },
            h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { const esp = proximoEspacio(ctx.s, e); if (esp) ofrecer(ctx, e, esp); else toast('No hay espacios libres en las próximas dos semanas', 'error'); } }, 'Ofrecer próximo espacio'),
            h('button', { class: 'btn btn-sec btn-sm', type: 'button', onclick: () => { ctx.actualizar((st) => { st.espera = st.espera.filter((x) => x.id !== e.id); }); toast('Quitado de la lista'); } }, 'Quitar')));
      }))
      : h('div', { class: 'tarjeta vacio-mod' }, h('p', {}, 'No hay nadie esperando. Agrega a quien quiera un espacio antes de su cita.')));
}
