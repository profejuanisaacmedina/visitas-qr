// Planes de Visitas-QR. Lo usan la API (worker/) y la interfaz (src/): para cambiar un límite, edítalo aquí.

export type Plan = 'demo' | 'completo'

/** Funciones que se habilitan según el plan. */
export type Funcion =
  | 'registro'      // registrar visitas, escanear documentos, foto, marcar salida
  | 'historial'     // consultar visitas de cualquier fecha (sin el límite de la demo)
  | 'dashboard'     // indicadores y gráficos
  | 'exportar'      // exportación a Excel (CSV)
  | 'usuarios'      // crear usuarios para recepción y administradores de sede
  | 'catalogos'     // sedes, áreas y motivos propios
  | 'etiquetas'     // etiqueta con QR para el visitante y salida por QR
  | 'eliminar'      // eliminar visitas (depuración de datos)

export const FUNCIONES: Record<Plan, Funcion[]> = {
  demo: ['registro'],
  completo: ['registro', 'historial', 'dashboard', 'exportar', 'usuarios', 'catalogos', 'etiquetas', 'eliminar'],
}

export const tieneFuncion = (plan: Plan, f: Funcion) => FUNCIONES[plan].includes(f)

/** Límites de la cuenta demo. */
export const DEMO = {
  /** Días de prueba desde que se crea la cuenta. */
  dias: 14,
  /** Visitas que se pueden registrar en total durante la prueba. */
  maxVisitas: 100,
  /** Días hacia atrás que se pueden consultar (hoy incluido). */
  diasHistorial: 7,
  /** Visitas que muestra como máximo el listado. */
  maxListado: 25,
}

export const NOMBRE_PLAN: Record<Plan, string> = { demo: 'Demo gratuita', completo: 'Plan completo' }

/** Qué incluye cada plan (landing y pantalla «Mi plan»). */
export const COMPARATIVA: { texto: string; demo: boolean | string; completo: boolean | string }[] = [
  { texto: 'Lectura de cédula panameña (QR), licencia de conducir y pasaporte', demo: true, completo: true },
  { texto: 'Foto del visitante con la cámara del equipo', demo: true, completo: true },
  { texto: 'Visitantes frecuentes: se autocompletan por su documento', demo: true, completo: true },
  { texto: 'Visitas registradas', demo: `Hasta ${DEMO.maxVisitas}`, completo: 'Ilimitadas' },
  { texto: 'Consulta de visitas', demo: `Últimos ${DEMO.diasHistorial} días`, completo: 'Todo el historial' },
  { texto: 'Duración', demo: `${DEMO.dias} días`, completo: 'Suscripción' },
  { texto: 'Dashboard de indicadores en tiempo real', demo: false, completo: true },
  { texto: 'Exportación a Excel', demo: false, completo: true },
  { texto: 'Usuarios de recepción y administradores por sede', demo: '1 usuario', completo: true },
  { texto: 'Varias sedes o sucursales, áreas y motivos propios', demo: false, completo: true },
  { texto: 'Etiqueta con QR para el visitante y salida por QR', demo: false, completo: true },
  { texto: 'Salida automática al final del día', demo: true, completo: true },
  { texto: 'Soporte y acompañamiento en la puesta en marcha', demo: false, completo: true },
]
