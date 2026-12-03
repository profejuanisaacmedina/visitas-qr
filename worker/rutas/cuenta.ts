// Cuentas de clientes: registro de una cuenta demo (público), plan y uso, y solicitud del plan completo.
import { Hono } from 'hono'
import { z } from 'zod'
import { DEMO } from '../../shared/planes'
import { auditar, crearSesion, hashClave, limitado, requiereSesion, soloAdmin, validarClaveNueva, visitasRestantesDemo, type Vars } from '../lib/auth'
import { avisarCrm } from '../lib/crm'
import { ahora, ejecutar, sentencia, una, type Env } from '../lib/db'
import { cuerpo, error, ipDe, texto, textoOpc } from '../lib/http'
import { verificarTurnstile } from '../lib/turnstile'

export const cuenta = new Hono<Vars>()

/** Áreas y motivos con los que empieza cada cuenta (el plan completo los puede cambiar). */
const AREAS_INICIALES = ['Recepción', 'Gerencia', 'Administración', 'Recursos Humanos', 'Ventas', 'Operaciones', 'Otra']
const MOTIVOS_INICIALES = ['Reunión', 'Trámite', 'Entrega de documentos', 'Proveedor o servicio técnico', 'Entrevista', 'Visita personal', 'Otro']

const esquemaRegistro = z.object({
  nombre: texto(120).min(3, 'Escribe tu nombre completo.'),
  correo: z.string().trim().toLowerCase().max(160).pipe(z.email('Escribe un correo válido.')),
  organizacion: texto(150).min(2, 'Escribe el nombre de tu empresa o institución.'),
  telefono: textoOpc(40),
  clave: z.string().max(200),
  acepta: z.literal(true, 'Debes aceptar los términos del servicio y la política de privacidad.'),
  turnstileToken: z.string().max(2048).optional(),
  /** Campo trampa: los humanos lo dejan vacío. */
  website: z.string().max(200).optional().default(''),
})

/** Configuración pública que necesita el frontend. */
cuenta.get('/config', (c) => c.json({ turnstileSiteKey: c.env.TURNSTILE_SITE_KEY ?? null }))

/** Crea la organización (plan demo), su sede principal, catálogos iniciales y su administrador, y abre la sesión. */
cuenta.post('/registrarse', async (c) => {
  const d = await cuerpo(c, esquemaRegistro)
  if (d.website) return c.json({ ok: true }) // bot: se descarta sin avisar
  const ip = ipDe(c)
  const bot = await verificarTurnstile(c.env, d.turnstileToken, ip, 'registro')
  if (bot) throw error(400, bot)
  if (await limitado(c.env.DB, `registro:${ip}`, 5, 24 * 3600_000)) throw error(429, 'Se crearon varias cuentas desde tu conexión. Escríbenos y te ayudamos.')
  const problema = validarClaveNueva(d.clave)
  if (problema) throw error(400, problema)
  if (await una(c.env.DB, 'select 1 from usuarios where usuario = ? or correo = ?', d.correo, d.correo)) {
    throw error(409, 'Ya existe una cuenta con ese correo. Entra con tu contraseña o escríbenos si la olvidaste.')
  }

  const db = c.env.DB
  const t = ahora()
  const vence = ahora(DEMO.dias * 86_400_000)
  const org = await db.prepare(`insert into organizaciones (nombre, plan, demo_vence, contacto_nombre, contacto_correo, telefono, creada, actualizada)
      values (?, 'demo', ?, ?, ?, ?, ?, ?)`).bind(d.organizacion, vence, d.nombre, d.correo, d.telefono, t, t).run()
  const orgId = Number(org.meta.last_row_id)
  const hash = await hashClave(d.clave)
  try {
    const sede = `(select id from sedes where org_id = ${orgId} and tipo = 'principal')`
    await db.batch([
      sentencia(db, "insert into sedes (org_id, nombre, tipo) values (?, 'Sede principal', 'principal')", orgId),
      ...AREAS_INICIALES.map((a) => sentencia(db, 'insert into areas (org_id, nombre, todas_sedes) values (?, ?, 1)', orgId, a)),
      ...MOTIVOS_INICIALES.map((m) => sentencia(db, 'insert into motivos (org_id, nombre) values (?, ?)', orgId, m)),
      sentencia(db, `insert into usuarios (org_id, usuario, nombre, correo, rol, hash, sede_id, creado)
        values (?, ?, ?, ?, 'admin', ?, ${sede}, ?)`, orgId, d.correo, d.nombre, d.correo, hash, t),
    ])
  } catch (e) {
    await ejecutar(db, 'delete from organizaciones where id = ?', orgId)
    if (String(e).includes('UNIQUE')) throw error(409, 'Ya existe una cuenta con ese correo.')
    throw e
  }
  const u = (await una<{ id: number }>(db, 'select id from usuarios where usuario = ?', d.correo))!
  await crearSesion(c, u.id)
  await auditar(c, 'crear_cuenta', { organizacion: d.organizacion, plan: 'demo' }, orgId, u.id)
  // Prospecto en el CRM (no detiene el registro si falla)
  c.executionCtx.waitUntil(avisarCrm(c.env, 'trial', {
    name: d.nombre, email: d.correo, org: d.organizacion, phone: d.telefono, accountId: orgId,
    message: `Plan: demo de ${DEMO.dias} días (vence ${vence.slice(0, 10)}).`,
  }, ip))
  return c.json({ ok: true })
})

// ------------------------------------------------------------------ Con sesión
cuenta.use('/plan', requiereSesion)
cuenta.use('/plan/*', requiereSesion)

/** Plan, límites y uso de la organización. */
cuenta.get('/plan', async (c) => {
  const u = c.get('usuario')
  return c.json(await resumenPlan(c.env, u.org_id, await visitasRestantesDemo(c.env.DB, u)))
})

export async function resumenPlan(env: Env, orgId: number, visitasRestantes: number | null = null) {
  const o = await una<Record<string, unknown>>(env.DB, `select o.id, o.nombre, o.plan, o.estado, o.demo_vence, o.plan_desde, o.max_usuarios, o.max_sedes,
      o.contacto_nombre, o.contacto_correo, o.telefono, o.solicitud_plan, o.creada,
      (select count(*) from visitas v where v.org_id = o.id) as visitas,
      (select count(*) from visitas v where v.org_id = o.id and v.entrada >= ?) as visitas_mes,
      (select count(*) from usuarios x where x.org_id = o.id and x.activo = 1) as usuarios,
      (select count(*) from sedes s where s.org_id = o.id and s.activo = 1) as sedes
    from organizaciones o where o.id = ?`, `${ahora().slice(0, 7)}-01 00:00:00`, orgId)
  if (!o) throw error(404, 'La organización no existe.')
  return { ...o, visitas_restantes: visitasRestantes, demo: DEMO }
}

/** El administrador de una cuenta pide el plan completo: queda la solicitud y llega al CRM como tarea. */
cuenta.post('/plan/solicitar', soloAdmin, async (c) => {
  const u = c.get('usuario')
  const d = await cuerpo(c, z.object({
    telefono: textoOpc(40),
    usuarios: z.coerce.number().int().min(1).max(10_000).nullish(),
    sedes: z.coerce.number().int().min(1).max(10_000).nullish(),
    mensaje: textoOpc(2000),
  }))
  if (u.plan === 'completo') throw error(400, 'Tu cuenta ya tiene el plan completo.')
  if (await limitado(c.env.DB, `solicitud:${u.org_id}`, 3, 24 * 3600_000)) throw error(429, 'Ya recibimos tu solicitud. Te contactaremos muy pronto.')
  const detalle = [
    d.usuarios ? `Usuarios que necesita: ${d.usuarios}` : '',
    d.sedes ? `Sedes o sucursales: ${d.sedes}` : '',
    d.mensaje ?? '',
  ].filter(Boolean).join('\n')
  await ejecutar(c.env.DB, 'update organizaciones set solicitud_plan = ?, solicitud_detalle = ?, telefono = coalesce(?, telefono), actualizada = ? where id = ?',
    ahora(), detalle || null, d.telefono, ahora(), u.org_id)
  await auditar(c, 'solicitar_plan', { usuarios: d.usuarios, sedes: d.sedes })
  const enviado = await avisarCrm(c.env, 'upgrade', {
    name: u.nombre, email: u.correo ?? u.usuario, org: u.organizacion, phone: d.telefono, accountId: u.org_id, message: detalle,
  }, ipDe(c))
  return c.json({ ok: true, crm: enviado })
})

/** Datos de la organización (nombre y teléfono de contacto). */
cuenta.put('/plan/organizacion', soloAdmin, async (c) => {
  const u = c.get('usuario')
  const d = await cuerpo(c, z.object({ nombre: texto(150).min(2, 'Indica el nombre.'), telefono: textoOpc(40) }))
  await ejecutar(c.env.DB, 'update organizaciones set nombre = ?, telefono = ?, actualizada = ? where id = ?', d.nombre, d.telefono, ahora(), u.org_id)
  await auditar(c, 'editar_organizacion', d)
  return c.json({ ok: true })
})
