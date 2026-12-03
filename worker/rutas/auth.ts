// Entrada, salida, datos de la sesión y cambio de contraseña.
import { Hono } from 'hono'
import { z } from 'zod'
import {
  auditar, cerrarSesion, cerrarSesionesDe, crearSesion, hashClave, limitado, normalizarUsuario, requiereSesion,
  validarClaveNueva, verificarClave, visitasRestantesDemo, type Vars,
} from '../lib/auth'
import { ahora, ejecutar, una } from '../lib/db'
import { cuerpo, error, ipDe } from '../lib/http'

export const auth = new Hono<Vars>()

const MAX_FALLOS = 5
const BLOQUEO_MIN = 15
const FALLO = 'Usuario o contraseña incorrectos.'

auth.post('/entrar', async (c) => {
  const b = await cuerpo(c, z.object({ usuario: z.string().max(200), clave: z.string().max(200) }))
  const usuario = normalizarUsuario(b.usuario)
  if (!usuario || !b.clave) throw error(400, 'Escribe tu usuario y tu contraseña.')
  if (await limitado(c.env.DB, `entrar:${ipDe(c)}`, 30, 15 * 60_000)) throw error(429, 'Demasiados intentos desde tu conexión. Espera unos minutos.')

  const u = await una<{ id: number; org_id: number; hash: string; activo: number; bloqueado_hasta: string | null }>(c.env.DB,
    'select id, org_id, hash, activo, bloqueado_hasta from usuarios where usuario = ?', usuario)
  if (u?.bloqueado_hasta && u.bloqueado_hasta > ahora()) {
    const min = Math.max(1, Math.ceil((new Date(u.bloqueado_hasta.replace(' ', 'T') + '-05:00').getTime() - Date.now()) / 60000))
    throw error(429, `Cuenta bloqueada por intentos fallidos. Intenta de nuevo en ${min} min.`)
  }
  const ok = await verificarClave(u?.hash, b.clave)
  if (!u || !ok) {
    if (u) {
      await ejecutar(c.env.DB, `update usuarios set intentos_fallidos = intentos_fallidos + 1,
        bloqueado_hasta = case when intentos_fallidos + 1 >= ? then ? end where id = ?`, MAX_FALLOS, ahora(BLOQUEO_MIN * 60_000), u.id)
    }
    await auditar(c, 'login_fallido', { usuario }, u?.org_id ?? null, u?.id ?? null)
    throw error(401, FALLO)
  }
  if (!u.activo) throw error(401, 'Tu usuario está desactivado. Consulta con el administrador de tu cuenta.')
  await crearSesion(c, u.id)
  await auditar(c, 'login', undefined, u.org_id, u.id)
  return c.json({ ok: true })
})

auth.post('/salir', async (c) => {
  await cerrarSesion(c)
  return c.json({ ok: true })
})

/** Usuario de la sesión, con su organización, su plan y lo que le queda de la demo. */
auth.get('/yo', requiereSesion, async (c) => {
  const u = c.get('usuario')
  return c.json({ ...u, visitas_restantes: await visitasRestantesDemo(c.env.DB, u) })
})

auth.post('/cambiar-clave', requiereSesion, async (c) => {
  const u = c.get('usuario')
  const b = await cuerpo(c, z.object({ actual: z.string().max(200), nueva: z.string().max(200) }))
  const fila = await una<{ hash: string }>(c.env.DB, 'select hash from usuarios where id = ?', u.id)
  if (!(await verificarClave(fila?.hash, b.actual))) throw error(400, 'La contraseña actual no es correcta.')
  const problema = validarClaveNueva(b.nueva)
  if (problema) throw error(400, problema)
  if (b.nueva === b.actual) throw error(400, 'La nueva contraseña debe ser distinta de la actual.')
  await ejecutar(c.env.DB, 'update usuarios set hash = ?, debe_cambiar = 0 where id = ?', await hashClave(b.nueva), u.id)
  await cerrarSesionesDe(c.env.DB, u.id)
  await crearSesion(c, u.id)
  await auditar(c, 'cambiar_clave')
  return c.json({ ok: true })
})
