// Configuración por giro de negocio. Todos los nombres son ficticios.
// IVA: valores de referencia para la demo. Verificar tarifas con un contador.

export const GIROS = {
  veterinaria: {
    id: 'veterinaria',
    etiqueta: 'Veterinaria', inicial: 'P',
    acento: '#0f766e',
    acentoSuave: '#ccfbf1',
    negocio: {
      nombre: 'Clínica Veterinaria Patitas',
      razonSocial: 'PATITAS SERVICIOS VETERINARIOS S.A.',
      direccion: 'Av. Las Aguas 214 y Calle 15 NO, Guayaquil',
      telefono: '042 600 100',
    },
    textos: {
      cliente: 'Cliente', clientes: 'Clientes',
      profesional: 'Veterinario/a', profesionales: 'Veterinarios',
      atencion: 'Atención', historial: 'Historial clínico',
    },
    features: { mascotas: true, piezas: false, preferencias: false },
    especies: ['Perro', 'Gato', 'Conejo', 'Ave'],
    razas: {
      Perro: ['Mestizo', 'Labrador', 'Poodle', 'Schnauzer', 'Shih Tzu', 'Pitbull', 'Golden Retriever', 'Chihuahua'],
      Gato: ['Mestizo', 'Siamés', 'Persa', 'Angora'],
      Conejo: ['Mini Lop', 'Cabeza de león'],
      Ave: ['Periquito', 'Cacatúa'],
    },
    nombresMascota: ['Max', 'Luna', 'Rocky', 'Canela', 'Toby', 'Nala', 'Simba', 'Kira', 'Bruno', 'Mía', 'Coco', 'Lola', 'Thor', 'Maya', 'Pelusa', 'Oreo', 'Zeus', 'Chispa'],
    vacunas: ['Antirrábica', 'Séxtuple', 'Triple felina', 'Leucemia felina', 'Bordetella'],
    profesionales: [
      { nombre: 'Dra. Valeria Mendoza', especialidad: 'Medicina general', color: '#0f766e' },
      { nombre: 'Dr. Andrés Salazar', especialidad: 'Cirugía', color: '#7c3aed' },
      { nombre: 'Lcda. Paola Ríos', especialidad: 'Estética canina', color: '#c2410c' },
    ],
    servicios: [
      { nombre: 'Consulta general', precio: 25, duracion: 30, iva: 15 },
      { nombre: 'Vacuna antirrábica', precio: 15, duracion: 15, iva: 15, vacuna: 'Antirrábica' },
      { nombre: 'Vacuna séxtuple', precio: 28, duracion: 15, iva: 15, vacuna: 'Séxtuple' },
      { nombre: 'Desparasitación', precio: 12, duracion: 15, iva: 15 },
      { nombre: 'Baño y corte', precio: 20, duracion: 60, iva: 15 },
      { nombre: 'Profilaxis dental', precio: 60, duracion: 60, iva: 15 },
      { nombre: 'Ecografía', precio: 45, duracion: 30, iva: 15 },
      { nombre: 'Esterilización felina', precio: 90, duracion: 90, iva: 15 },
      { nombre: 'Esterilización canina', precio: 140, duracion: 120, iva: 15 },
      { nombre: 'Control postoperatorio', precio: 15, duracion: 15, iva: 15 },
      { nombre: 'Certificado de salud para viaje', precio: 30, duracion: 30, iva: 15 },
    ],
    // índice de servicios que suele atender cada profesional (para la semilla)
    afinidad: [[0, 1, 2, 3, 6, 9, 10], [0, 5, 7, 8, 9, 6], [4, 3, 4, 4]],
    notas: [
      'Paciente estable, mucosas rosadas. Se recomienda control en 6 meses.',
      'Se aplica tratamiento. Dueño informado sobre cuidados en casa.',
      'Peso adecuado para la edad. Dieta balanceada.',
      'Leve otitis, se receta limpieza ótica por 7 días.',
      'Sin novedades. Próxima vacuna programada.',
      'Procedimiento sin complicaciones. Retirar puntos en 10 días.',
    ],
  },

  odontologia: {
    id: 'odontologia',
    etiqueta: 'Odontología', inicial: 'S',
    acento: '#1d4ed8',
    acentoSuave: '#dbeafe',
    negocio: {
      nombre: 'Sonrisa Dental',
      razonSocial: 'SONRISA DENTAL CENTRO ODONTOLÓGICO S.A.',
      direccion: 'Cdla. Kennedy Norte, Av. Francisco de Orellana, Guayaquil',
      telefono: '042 680 220',
    },
    textos: {
      cliente: 'Paciente', clientes: 'Pacientes',
      profesional: 'Odontólogo/a', profesionales: 'Odontólogos',
      atencion: 'Tratamiento', historial: 'Historial de tratamientos',
    },
    features: { mascotas: false, piezas: true, preferencias: false },
    // Numeración FDI (adultos)
    piezas: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
    profesionales: [
      { nombre: 'Dra. Camila Torres', especialidad: 'Odontología general', color: '#1d4ed8' },
      { nombre: 'Dr. Martín Vera', especialidad: 'Endodoncia', color: '#0e7490' },
      { nombre: 'Dra. Lucía Paredes', especialidad: 'Ortodoncia', color: '#9333ea' },
    ],
    servicios: [
      { nombre: 'Consulta y diagnóstico', precio: 25, duracion: 30, iva: 0 },
      { nombre: 'Profilaxis (limpieza)', precio: 35, duracion: 45, iva: 0 },
      { nombre: 'Resina simple', precio: 40, duracion: 45, iva: 0, pieza: true },
      { nombre: 'Resina compuesta', precio: 55, duracion: 60, iva: 0, pieza: true },
      { nombre: 'Extracción simple', precio: 40, duracion: 30, iva: 0, pieza: true },
      { nombre: 'Extracción de tercer molar', precio: 120, duracion: 90, iva: 0, pieza: true },
      { nombre: 'Endodoncia unirradicular', precio: 150, duracion: 90, iva: 0, pieza: true },
      { nombre: 'Radiografía periapical', precio: 12, duracion: 15, iva: 0, pieza: true },
      { nombre: 'Sellante (por pieza)', precio: 15, duracion: 20, iva: 0, pieza: true },
      { nombre: 'Control de ortodoncia', precio: 45, duracion: 30, iva: 0 },
      { nombre: 'Blanqueamiento estético', precio: 180, duracion: 90, iva: 15 },
    ],
    afinidad: [[0, 1, 2, 3, 4, 7, 8, 10], [6, 7, 5, 0, 3], [9, 9, 9, 0, 1]],
    notas: [
      'Se realiza procedimiento con anestesia local. Paciente tolera bien.',
      'Caries oclusal, se restaura con resina. Control en 6 meses.',
      'Encías con leve inflamación. Se indica técnica de cepillado.',
      'Ajuste de arco. Próximo control en 4 semanas.',
      'Sin dolor a la percusión. Evolución favorable.',
      'Se toma radiografía, sin lesiones periapicales.',
    ],
  },

  peluqueria: {
    id: 'peluqueria',
    etiqueta: 'Peluquería / Spa', inicial: 'B',
    acento: '#be185d',
    acentoSuave: '#fce7f3',
    negocio: {
      nombre: 'Studio Brillo Peluquería & Spa',
      razonSocial: 'STUDIO BRILLO BELLEZA INTEGRAL S.A.',
      direccion: 'Urdesa Central, Av. Víctor Emilio Estrada 812, Guayaquil',
      telefono: '042 380 450',
    },
    textos: {
      cliente: 'Cliente', clientes: 'Clientes',
      profesional: 'Estilista', profesionales: 'Estilistas',
      atencion: 'Servicio', historial: 'Historial de servicios',
    },
    features: { mascotas: false, piezas: false, preferencias: true },
    preferencias: ['Prefiere atención temprano', 'Cabello sensible al tinte', 'Le gusta corte en capas', 'Prefiere productos sin sulfatos', 'Prefiere productos sin fragancia', 'Prefiere silencio durante el servicio', 'Tono habitual: castaño 6.3'],
    profesionales: [
      { nombre: 'Gabriela Cedeño', especialidad: 'Colorista', color: '#be185d' },
      { nombre: 'Jorge Alvarado', especialidad: 'Corte y barbería', color: '#0369a1' },
      { nombre: 'Mónica Zambrano', especialidad: 'Spa y uñas', color: '#a16207' },
    ],
    servicios: [
      { nombre: 'Corte dama', precio: 15, duracion: 45, iva: 15 },
      { nombre: 'Corte caballero', precio: 8, duracion: 30, iva: 15 },
      { nombre: 'Tinte completo', precio: 45, duracion: 120, iva: 15 },
      { nombre: 'Mechas / balayage', precio: 85, duracion: 150, iva: 15 },
      { nombre: 'Keratina', precio: 70, duracion: 120, iva: 15 },
      { nombre: 'Peinado para evento', precio: 25, duracion: 60, iva: 15 },
      { nombre: 'Manicure', precio: 10, duracion: 45, iva: 15 },
      { nombre: 'Pedicure', precio: 15, duracion: 60, iva: 15 },
      { nombre: 'Masaje relajante', precio: 35, duracion: 60, iva: 15 },
      { nombre: 'Limpieza facial', precio: 30, duracion: 60, iva: 15 },
    ],
    afinidad: [[2, 3, 4, 0, 5], [1, 1, 0, 1, 5], [6, 7, 8, 9, 6]],
    notas: [
      'Cliente satisfecho con el resultado.',
      'Se aplicó tratamiento hidratante adicional.',
      'Recomendado retoque de raíz en 5 semanas.',
      'Se usó fórmula habitual sin cambios.',
      'Agendar próxima sesión en un mes.',
    ],
  },
};

export const ESTADOS = {
  agendada: { etiqueta: 'Agendada', clase: 'st-agendada' },
  confirmada: { etiqueta: 'Confirmada', clase: 'st-confirmada' },
  atendida: { etiqueta: 'Atendida', clase: 'st-atendida' },
  no_asistio: { etiqueta: 'No asistió', clase: 'st-noasistio' },
  cancelada: { etiqueta: 'Cancelada', clase: 'st-cancelada' },
};

// Transiciones válidas de estado de una cita
export const TRANSICIONES = {
  agendada: ['confirmada', 'atendida', 'no_asistio', 'cancelada'],
  confirmada: ['atendida', 'no_asistio', 'cancelada', 'agendada'],
  atendida: [],
  no_asistio: [],
  cancelada: [],
};

export const ROLES = {
  admin: { etiqueta: 'Administrador', modulos: ['dashboard', 'agenda', 'espera', 'clientes', 'servicios', 'facturas', 'caja', 'cxc', 'reportes', 'config'] },
  recepcion: { etiqueta: 'Recepción', modulos: ['dashboard', 'agenda', 'espera', 'clientes', 'facturas', 'caja', 'cxc'] },
  profesional: { etiqueta: 'Profesional', modulos: ['agenda', 'clientes'] },
};
