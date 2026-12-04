// Textos y datos de contacto de la landing. Edita aquí para cambiarlos en todo el sitio.

export const CONTACTO = {
  correo: 'contacto@mytics-ai.com',
  /** WhatsApp con código de país, solo dígitos. */
  whatsapp: '50761864439',
  whatsappVisible: '+507 6186-4439',
}

/** Modalidades de Visitas-QR (formulario de contacto). Los textos llegan tal cual al CRM. */
export type Modalidad = 'nube' | 'local' | 'sin-definir'
export const MODALIDADES: { id: Modalidad; texto: string }[] = [
  { id: 'nube', texto: 'En la nube' },
  { id: 'local', texto: 'Instalación local' },
  { id: 'sin-definir', texto: 'Aún no lo sé' },
]
/** Lleva al formulario de contacto con la modalidad ya elegida (botones de la landing). */
export function contactarPor(m: Modalidad) {
  window.dispatchEvent(new CustomEvent<Modalidad>('vqr:modalidad', { detail: m }))
  document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' })
}

export const PREGUNTAS: { p: string; r: string }[] = [
  { p: '¿Qué necesito para empezar?', r: 'Solo un navegador y una cámara: la de una laptop, una tableta o un celular. Creas tu cuenta en un minuto y empiezas a registrar visitas de inmediato. No hay nada que instalar.' },
  { p: '¿Qué documentos puede leer?', r: 'El código QR de la cédula panameña, el código de barras de la licencia de conducir y la zona de lectura mecánica (MRZ) de los pasaportes. También acepta lectores USB y la escritura manual de cualquier otro documento.' },
  { p: '¿Qué incluye la demo gratuita?', r: 'El registro de visitas completo —escaneo de documentos, foto, visitantes frecuentes y salidas— durante 14 días y hasta 100 visitas, para un usuario y una sede. Puedes consultar las visitas de los últimos 7 días.' },
  { p: '¿Qué pasa con mis datos si contrato el plan completo?', r: 'Se conservan. Al activar el plan completo, tu misma cuenta obtiene todas las funciones —dashboard, usuarios, sedes y exportación— sin perder ninguna visita registrada en la demo.' },
  { p: '¿Funciona con varias sedes o sucursales?', r: 'Sí. Cada sede tiene sus propias áreas y usuarios. La recepción de cada sede ve solo sus visitas, los administradores de sede su dashboard, y la administración general todas las sedes.' },
  { p: '¿Cómo se protegen los datos de los visitantes?', r: 'Los datos viajan cifrados, las fotos solo se ven con una sesión válida de tu organización, cada usuario ve únicamente lo que le corresponde y las acciones importantes quedan en una bitácora. El tratamiento se apega a la Ley 81 de 2019 de Protección de Datos Personales de Panamá.' },
  { p: '¿Puedo imprimir un gafete para el visitante?', r: 'Sí, en la instalación local. Al registrar la visita, la etiqueta se imprime sola en tu Impresora de Etiquetas conectada a la red, con el nombre, el documento, el área y un código QR. Al salir, la recepción escanea el QR y registra la salida en un segundo.' },
  { p: '¿Se puede conectar con nuestro Directorio Activo?', r: 'Sí, en la instalación local. Tu personal entra con su usuario y contraseña de Windows, y quien se deshabilite en el Directorio Activo pierde el acceso. La conexión es cifrada (LDAPS) y la configuramos junto con tu equipo de TI.' },
  { p: '¿Qué diferencia hay entre la nube y la instalación local?', r: 'En la nube no instalas nada: entras desde cualquier navegador y nosotros nos encargamos de los servidores y las copias de seguridad. La instalación local corre en tus propios servidores, los datos no salen de tu red y suma el inicio de sesión con Directorio Activo y la impresión automática de etiquetas.' },
  { p: '¿Cuánto cuesta el plan completo?', r: 'Depende del número de sedes y usuarios. Escríbenos o solicítalo desde tu cuenta demo y te enviamos una propuesta a la medida.' },
]
