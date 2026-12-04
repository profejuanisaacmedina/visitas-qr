// Formulario de contacto de la landing → CRM (mytics-admin/LeadsService.submit).
// El CRM valida los datos, verifica Turnstile (acción "contacto") y limita los envíos por IP.
import { Hono } from 'hono'
import type { Vars } from '../lib/auth'
import { error, ipDe } from '../lib/http'

export const contacto = new Hono<Vars>()

/** Modalidad elegida en el formulario (se agrega al mensaje que llega al CRM). */
const MODALIDADES: Record<string, string> = {
  nube: 'En la nube',
  local: 'Instalación local (infraestructura propia, con Directorio Activo y etiquetas)',
  'sin-definir': 'Aún no lo sabe',
}

contacto.post('/', async (c) => {
  if (!c.env.LEADS) throw error(503, 'El formulario no está disponible en este momento. Escríbenos por correo.')
  const body = await c.req.json().catch(() => null)
  if (!body || typeof body !== 'object') throw error(400, 'Solicitud inválida.')
  const b = body as Record<string, unknown>
  // El teléfono (si lo dejan) viaja en el mensaje: el CRM no tiene ese campo en el formulario
  const telefono = typeof b.phone === 'string' && b.phone.trim() ? `Teléfono: ${b.phone.trim().slice(0, 40)}` : ''
  const modalidad = typeof b.modalidad === 'string' && Object.hasOwn(MODALIDADES, b.modalidad) ? `Modalidad: ${MODALIDADES[b.modalidad]}` : ''
  const datos = [telefono, modalidad].filter(Boolean).join('\n')
  const mensaje = `${typeof b.message === 'string' ? b.message : ''}${datos ? `\n\n${datos}` : ''}`
  try {
    const r = await c.env.LEADS.submit({ ...b, phone: undefined, modalidad: undefined, message: mensaje, interest: 'Visitas-QR' }, ipDe(c))
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status as 400)
  } catch (e) {
    console.error('[CONTACTO]', e)
    throw error(502, 'No pudimos enviar tu mensaje. Escríbenos por correo.')
  }
})
