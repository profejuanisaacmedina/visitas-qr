// Usuarios de una organización (plan completo). El administrador general gestiona a todos; el de sede, solo a los de
// su sede (que siempre quedan en ella) y solo puede dar los perfiles «Registro de visitas» o «Administrador de sede».
import { Hono } from 'hono'
import { z } from 'zod'
import {
  auditar, cerrarSesionesDe, claveTemporal, hashClave, normalizarUsuario, requiere, requiereSesion, sedePropia,
  soloAdministradores, USUARIO_VALIDO, type Usuario, type Vars,
} from '../lib/auth'
import { ahora, ejecutar, una, varias } from '../lib/db'
import { cuerpo, error, texto, textoOpc } from '../lib/http'

export const usuarios = new Hono<Vars>()
usuarios.use('*', requiereSesion, requiere('usuarios'), soloAdministradores)

usuarios.get('/', async (c) => {
  const u = c.get('usuario')
  const propia = sedePropia(u)
  return c.json(await varias(c.env.DB, `select x.id, x.usuario, x.nombre, x.correo, x.rol, x.activo, x.debe_cambiar, x.ultimo_acceso, x.creado,
      x.sede_id, sd.nombre as sede, x.bloqueado_hasta > ? as bloqueado, (select count(*) from visitas v where v.registrado_por = x.id) as visitas
    from usuarios x left join sedes sd on sd.id = x.sede_id where x.org_id = ? ${propia === null ? '' : 'and x.sede_id = ?'}
    order by x.activo desc, sd.tipo = 'regional', sd.nombre, x.nombre`, ahora(), u.org_id, ...(propia === null ? [] : [propia])))
})

const esquemaUsuario = z.object({
  usuario: z.string().transform(normalizarUsuario).refine((v) => USUARIO_VALIDO.test(v), 'Usuario inválido: usa un correo o letras, números, punto y guion (mínimo 3).'),
  nombre: texto(120).min(2, 'Indica el nombre de la persona.'),
  correo: textoOpc(160),
  rol: z.enum(['admin', 'admin_regional', 'recepcion']),
  sede_id: z.coerce.number({ message: 'Indica la sede donde trabaja.' }).int().positive('Indica la sede donde trabaja.'),
})

/** Reglas del administrador de sede: su sede siempre, sin perfil de administrador general, y solo usuarios de su sede. */
function limitarSede(yo: Usuario, d: { rol: string; sede_id: number }, objetivo?: { rol: string; sede_id: number | null }) {
  const propia = sedePropia(yo)
  if (propia === null) return
  if (objetivo && (objetivo.sede_id !== propia || objetivo.rol === 'admin')) throw error(403, 'Solo puedes administrar los usuarios de tu sede.')
  if (d.rol === 'admin') throw error(403, 'Solo el administrador general puede asignar ese perfil.')
  d.sede_id = propia
}

const validarSede = async (db: D1Database, orgId: number, id: number) => {
  if (!(await una(db, 'select 1 from sedes where id = ? and org_id = ? and activo = 1', id, orgId))) throw error(400, 'La sede indicada no está disponible.')
}

/** Límite de usuarios contratado (si la organización tiene uno). */
async function validarCupo(db: D1Database, orgId: number) {
  const o = await una<{ max: number | null; n: number }>(db,
    'select max_usuarios as max, (select count(*) from usuarios where org_id = ?1 and activo = 1) as n from organizaciones where id = ?1', orgId)
  if (o?.max && o.n >= o.max) throw error(402, `Tu plan incluye ${o.max} usuarios activos. Desactiva alguno o escríbenos para ampliarlo.`)
}

usuarios.post('/', async (c) => {
  const yo = c.get('usuario')
  const db = c.env.DB
  const d = await cuerpo(c, esquemaUsuario)
  if (await una(db, 'select 1 from usuarios where usuario = ?', d.usuario)) throw error(409, `El usuario "${d.usuario}" ya existe. Elige otro (los usuarios son únicos en Visitas-QR).`)
  limitarSede(yo, d)
  await validarSede(db, yo.org_id, d.sede_id)
  await validarCupo(db, yo.org_id)
  // Contraseña temporal que se cambia al entrar
  const clave = claveTemporal()
  const correo = d.correo ?? (d.usuario.includes('@') ? d.usuario : null)
  const r = await ejecutar(db, `insert into usuarios (org_id, usuario, nombre, correo, rol, sede_id, hash, debe_cambiar, creado, creado_por)
    values (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`, yo.org_id, d.usuario, d.nombre, correo, d.rol, d.sede_id, await hashClave(clave), ahora(), yo.id)
  const id = Number(r.meta.last_row_id)
  await auditar(c, 'crear_usuario', { id, usuario: d.usuario, rol: d.rol, sede_id: d.sede_id })
  return c.json({ id, usuario: d.usuario, clave })
})

usuarios.put('/:id{[0-9]+}', async (c) => {
  const yo = c.get('usuario')
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const d = await cuerpo(c, esquemaUsuario.omit({ usuario: true }).extend({ activo: z.boolean() }))
  const actual = await una<{ rol: string; activo: number; sede_id: number | null }>(db, 'select rol, activo, sede_id from usuarios where id = ? and org_id = ?', id, yo.org_id)
  if (!actual) throw error(404, 'El usuario no existe.')
  limitarSede(yo, d, actual)
  if (d.sede_id !== actual.sede_id) await validarSede(db, yo.org_id, d.sede_id)
  if (id === yo.id && (!d.activo || d.rol !== yo.rol)) throw error(400, 'No puedes cambiar tu propio perfil ni desactivarte a ti mismo.')
  if (d.activo && !actual.activo) await validarCupo(db, yo.org_id)
  // Siempre debe quedar al menos un administrador general activo
  if (actual.rol === 'admin' && actual.activo && (d.rol !== 'admin' || !d.activo)) {
    const n = (await una<{ n: number }>(db, "select count(*) as n from usuarios where org_id = ? and rol = 'admin' and activo = 1", yo.org_id))!.n
    if (n <= 1) throw error(400, 'Debe quedar al menos un administrador general activo.')
  }
  // Al activar un usuario también se desbloquea
  await ejecutar(db, `update usuarios set nombre = ?, correo = ?, rol = ?, sede_id = ?, activo = ?,
      intentos_fallidos = case when ? then 0 else intentos_fallidos end, bloqueado_hasta = case when ? then null else bloqueado_hasta end
    where id = ? and org_id = ?`,
  d.nombre, d.correo, d.rol, d.sede_id, d.activo ? 1 : 0, d.activo ? 1 : 0, d.activo ? 1 : 0, id, yo.org_id)
  if (!d.activo || d.rol !== actual.rol) await cerrarSesionesDe(db, id)
  await auditar(c, 'editar_usuario', { id, rol: d.rol, activo: d.activo, sede_id: d.sede_id })
  return c.json({ ok: true })
})

/** Nueva contraseña temporal. También desbloquea la cuenta. */
usuarios.post('/:id{[0-9]+}/restablecer', async (c) => {
  const yo = c.get('usuario')
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const x = await una<{ usuario: string; rol: string; sede_id: number | null }>(db, 'select usuario, rol, sede_id from usuarios where id = ? and org_id = ?', id, yo.org_id)
  if (!x) throw error(404, 'El usuario no existe.')
  const propia = sedePropia(yo)
  if (propia !== null && (x.sede_id !== propia || x.rol === 'admin')) throw error(403, 'Solo puedes administrar los usuarios de tu sede.')
  const clave = claveTemporal()
  await ejecutar(db, 'update usuarios set hash = ?, debe_cambiar = 1, intentos_fallidos = 0, bloqueado_hasta = null where id = ?', await hashClave(clave), id)
  await cerrarSesionesDe(db, id)
  await auditar(c, 'restablecer_clave', { id })
  return c.json({ usuario: x.usuario, clave })
})
