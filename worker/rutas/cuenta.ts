// Cuentas de clientes: registro de una cuenta demo con verificación del correo (público), plan y uso, y solicitud del plan completo.
import { Hono } from 'hono'
import { z } from 'zod'
import { DEMO } from '../../shared/planes'
import { auditar, crearSesion, hashClave, igualSeguro, limitado, requiereSesion, sha256, soloAdmin, validarClaveNueva, visitasRestantesDemo, type Vars } from '../lib/auth'
import { correoCodigo, enviarCorreo } from '../lib/correo'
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

// ------------------------------------------------------------------ Registro con verificación del correo
// 1) POST /registrarse: valida los datos y envía un código de 6 dígitos al correo. Todavía no crea nada.
// 2) POST /registrarse/verificar: con el código correcto se crean la organización y su administrador, y se abre la sesión.
//    POST /registrarse/reenviar: envía un código nuevo (con espera entre envíos y un máximo por registro).

const CODIGO = {
  /** Minutos que dura un código. */
  minutos: 15,
  /** Códigos equivocados permitidos antes de anular el registro pendiente. */
  intentos: 5,
  /** Correos que se pueden enviar para un mismo registro. */
  envios: 5,
  /** Segundos de espera entre un envío y el siguiente. */
  esperaSeg: 60,
}

interface Pendiente {
  correo: string; datos: string; codigo_hash: string; intentos: number; envios: number; ultimo_envio: number; expira: number
}
interface DatosPendientes { nombre: string; organizacion: string; telefono: string | null; hash: string }

/** Código de 6 dígitos con distribución uniforme. */
function nuevoCodigo() {
  const x = new Uint32Array(1)
  do crypto.getRandomValues(x); while (x[0]! >= 4_294_000_000) // descarta el sobrante para no sesgar
  return String(x[0]! % 1_000_000).padStart(6, '0')
}
const hashCodigo = (correo: string, codigo: string) => sha256(`registro:${correo}:${codigo}`)

async function enviarCodigo(env: Env, correo: string, nombre: string, codigo: string) {
  const ok = await enviarCorreo(env, { para: correo, ...correoCodigo(nombre, codigo, CODIGO.minutos) })
  if (!ok) throw error(502, 'No pudimos enviar el correo con el código. Revisa la dirección o inténtalo de nuevo en unos minutos.')
}

const esquemaCorreo = z.string().trim().toLowerCase().max(160).pipe(z.email('Escribe un correo válido.'))

/** Paso 1: valida los datos y envía el código de verificación al correo. */
cuenta.post('/registrarse', async (c) => {
  const d = await cuerpo(c, esquemaRegistro)
  if (d.website) return c.json({ ok: true, verificar: true, correo: d.correo, minutos: CODIGO.minutos }) // bot: se descarta sin avisar
  const ip = ipDe(c)
  const bot = await verificarTurnstile(c.env, d.turnstileToken, ip, 'registro')
  if (bot) throw error(400, bot)
  if (await limitado(c.env.DB, `registro:${ip}`, 10, 24 * 3600_000)) throw error(429, 'Se intentaron crear varias cuentas desde tu conexión. Escríbenos y te ayudamos.')
  if (await limitado(c.env.DB, `registro-correo:${d.correo}`, 5, 3600_000)) throw error(429, 'Ya enviamos varios códigos a ese correo. Espera una hora e inténtalo de nuevo.')
  const problema = validarClaveNueva(d.clave)
  if (problema) throw error(400, problema)
  if (await una(c.env.DB, 'select 1 from usuarios where usuario = ? or correo = ?', d.correo, d.correo)) {
    throw error(409, 'Ya existe una cuenta con ese correo. Entra con tu contraseña o escríbenos si la olvidaste.')
  }

  // Se guarda el hash de la contraseña, nunca la contraseña
  const datos: DatosPendientes = { nombre: d.nombre, organizacion: d.organizacion, telefono: d.telefono, hash: await hashClave(d.clave) }
  const codigo = nuevoCodigo()
  const t = Date.now()
  await ejecutar(c.env.DB, `insert into registros_pendientes (correo, datos, codigo_hash, intentos, envios, ultimo_envio, expira, ip, creado)
      values (?, ?, ?, 0, 1, ?, ?, ?, ?)
      on conflict(correo) do update set datos = excluded.datos, codigo_hash = excluded.codigo_hash, intentos = 0, envios = 1,
        ultimo_envio = excluded.ultimo_envio, expira = excluded.expira, ip = excluded.ip, creado = excluded.creado`,
    d.correo, JSON.stringify(datos), await hashCodigo(d.correo, codigo), t, t + CODIGO.minutos * 60_000, ip, ahora())
  try {
    await enviarCodigo(c.env, d.correo, d.nombre, codigo)
  } catch (e) {
    await ejecutar(c.env.DB, 'delete from registros_pendientes where correo = ?', d.correo)
    throw e
  }
  return c.json({ ok: true, verificar: true, correo: d.correo, minutos: CODIGO.minutos })
})

/** Envía un código nuevo para un registro pendiente. */
cuenta.post('/registrarse/reenviar', async (c) => {
  const { correo } = await cuerpo(c, z.object({ correo: esquemaCorreo }))
  const ip = ipDe(c)
  if (await limitado(c.env.DB, `reenviar:${ip}`, 10, 3600_000)) throw error(429, 'Demasiados intentos. Espera unos minutos.')
  const p = await una<Pendiente>(c.env.DB, 'select * from registros_pendientes where correo = ?', correo)
  if (!p) throw error(404, 'No hay un registro pendiente con ese correo. Vuelve a crear tu cuenta.')
  const espera = Math.ceil((p.ultimo_envio + CODIGO.esperaSeg * 1000 - Date.now()) / 1000)
  if (espera > 0) throw error(429, `Espera ${espera} segundos para pedir otro código.`)
  if (p.envios >= CODIGO.envios) throw error(429, 'Ya enviamos varios códigos a ese correo. Revisa también la carpeta de spam o escríbenos.')
  const datos = JSON.parse(p.datos) as DatosPendientes
  const codigo = nuevoCodigo()
  const t = Date.now()
  await ejecutar(c.env.DB, 'update registros_pendientes set codigo_hash = ?, intentos = 0, envios = envios + 1, ultimo_envio = ?, expira = ? where correo = ?',
    await hashCodigo(correo, codigo), t, t + CODIGO.minutos * 60_000, correo)
  await enviarCodigo(c.env, correo, datos.nombre, codigo)
  return c.json({ ok: true, minutos: CODIGO.minutos, envios_restantes: CODIGO.envios - p.envios - 1 })
})

/** Paso 2: con el código correcto se crea la cuenta (plan demo) y se abre la sesión. */
cuenta.post('/registrarse/verificar', async (c) => {
  const d = await cuerpo(c, z.object({ correo: esquemaCorreo, codigo: z.string().trim().regex(/^\d{6}$/, 'El código tiene 6 dígitos.') }))
  const ip = ipDe(c)
  if (await limitado(c.env.DB, `verificar:${ip}`, 30, 3600_000)) throw error(429, 'Demasiados intentos. Espera unos minutos.')
  const db = c.env.DB
  const p = await una<Pendiente>(db, 'select * from registros_pendientes where correo = ?', d.correo)
  if (!p) throw error(404, 'No hay un registro pendiente con ese correo. Vuelve a crear tu cuenta.')
  if (p.expira < Date.now()) throw error(400, 'El código venció. Pide uno nuevo.')
  const hash = await hashCodigo(d.correo, d.codigo)
  if (!igualSeguro(hash, p.codigo_hash)) {
    const intentos = p.intentos + 1
    if (intentos >= CODIGO.intentos) {
      await ejecutar(db, 'delete from registros_pendientes where correo = ?', d.correo)
      throw error(400, 'Escribiste un código equivocado demasiadas veces. Vuelve a crear tu cuenta.')
    }
    await ejecutar(db, 'update registros_pendientes set intentos = ? where correo = ?', intentos, d.correo)
    const quedan = CODIGO.intentos - intentos
    throw error(400, `El código no es correcto. Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}.`)
  }
  // Se consume el registro de forma atómica: dos verificaciones simultáneas no crean dos cuentas
  const consumido = await una<{ datos: string }>(db, 'delete from registros_pendientes where correo = ? and codigo_hash = ? returning datos', d.correo, hash)
  if (!consumido) throw error(400, 'El código ya se usó. Si no entraste, vuelve a crear tu cuenta.')
  const datos = JSON.parse(consumido.datos) as DatosPendientes
  const { orgId, usuarioId, vence } = await crearCuenta(db, d.correo, datos)
  await crearSesion(c, usuarioId)
  await auditar(c, 'crear_cuenta', { organizacion: datos.organizacion, plan: 'demo', correo_verificado: true }, orgId, usuarioId)
  // Prospecto en el CRM (no detiene el registro si falla)
  c.executionCtx.waitUntil(avisarCrm(c.env, 'trial', {
    name: datos.nombre, email: d.correo, org: datos.organizacion, phone: datos.telefono, accountId: orgId,
    message: `Plan: demo de ${DEMO.dias} días (vence ${vence.slice(0, 10)}). Correo verificado.`,
  }, ip))
  return c.json({ ok: true })
})

/** Crea la organización (plan demo), su sede principal, catálogos iniciales y su administrador. */
async function crearCuenta(db: D1Database, correo: string, d: DatosPendientes) {
  const t = ahora()
  const vence = ahora(DEMO.dias * 86_400_000)
  if (await una(db, 'select 1 from usuarios where usuario = ? or correo = ?', correo, correo)) {
    throw error(409, 'Ya existe una cuenta con ese correo. Entra con tu contraseña.')
  }
  const org = await db.prepare(`insert into organizaciones (nombre, plan, demo_vence, contacto_nombre, contacto_correo, telefono, creada, actualizada)
      values (?, 'demo', ?, ?, ?, ?, ?, ?)`).bind(d.organizacion, vence, d.nombre, correo, d.telefono, t, t).run()
  const orgId = Number(org.meta.last_row_id)
  try {
    const sede = `(select id from sedes where org_id = ${orgId} and tipo = 'principal')`
    await db.batch([
      sentencia(db, "insert into sedes (org_id, nombre, tipo) values (?, 'Sede principal', 'principal')", orgId),
      ...AREAS_INICIALES.map((a) => sentencia(db, 'insert into areas (org_id, nombre, todas_sedes) values (?, ?, 1)', orgId, a)),
      ...MOTIVOS_INICIALES.map((m) => sentencia(db, 'insert into motivos (org_id, nombre) values (?, ?)', orgId, m)),
      sentencia(db, `insert into usuarios (org_id, usuario, nombre, correo, rol, hash, sede_id, creado)
        values (?, ?, ?, ?, 'admin', ?, ${sede}, ?)`, orgId, correo, d.nombre, correo, d.hash, t),
    ])
  } catch (e) {
    await ejecutar(db, 'delete from organizaciones where id = ?', orgId)
    if (String(e).includes('UNIQUE')) throw error(409, 'Ya existe una cuenta con ese correo.')
    throw e
  }
  const u = (await una<{ id: number }>(db, 'select id from usuarios where usuario = ?', correo))!
  return { orgId, usuarioId: u.id, vence }
}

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
