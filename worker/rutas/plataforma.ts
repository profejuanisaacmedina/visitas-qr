// Administración de la plataforma (MyTics AI): todas las organizaciones, sus planes, límites y estado.
// Solo para usuarios con superadmin = 1 (se crean con `npm run superadmin`).
import { Hono } from 'hono'
import { z } from 'zod'
import { DEMO } from '../../shared/planes'
import { auditar, cerrarSesionesDe, claveTemporal, hashClave, requiereSesion, soloSuperadmin, type Vars } from '../lib/auth'
import { ahora, ejecutar, una, varias } from '../lib/db'
import { cuerpo, error, texto, textoOpc } from '../lib/http'
import { resumenPlan } from './cuenta'

export const plataforma = new Hono<Vars>()
plataforma.use('*', requiereSesion, soloSuperadmin)

plataforma.get('/resumen', async (c) => {
  const db = c.env.DB
  const t = ahora()
  const mes = `${t.slice(0, 7)}-01 00:00:00`
  const r = await una(db, `select
      (select count(*) from organizaciones) as organizaciones,
      (select count(*) from organizaciones where plan = 'completo' and estado = 'activa') as clientes,
      (select count(*) from organizaciones where plan = 'demo' and estado = 'activa' and demo_vence >= ?1) as demos_activas,
      (select count(*) from organizaciones where plan = 'demo' and demo_vence < ?1) as demos_vencidas,
      (select count(*) from organizaciones where plan = 'demo' and solicitud_plan is not null) as solicitudes,
      (select count(*) from organizaciones where creada >= ?2) as nuevas_mes,
      (select count(*) from visitas where entrada >= ?2) as visitas_mes,
      (select count(*) from usuarios where activo = 1) as usuarios`, t, mes)
  return c.json(r)
})

plataforma.get('/organizaciones', async (c) => {
  return c.json(await varias(c.env.DB, `select o.id, o.nombre, o.plan, o.estado, o.demo_vence, o.plan_desde, o.max_usuarios, o.max_sedes,
      o.contacto_nombre, o.contacto_correo, o.telefono, o.solicitud_plan, o.creada,
      (select count(*) from visitas v where v.org_id = o.id) as visitas,
      (select max(v.entrada) from visitas v where v.org_id = o.id) as ultima_visita,
      (select count(*) from usuarios u where u.org_id = o.id and u.activo = 1) as usuarios,
      (select max(u.ultimo_acceso) from usuarios u where u.org_id = o.id) as ultimo_acceso,
      (select count(*) from usuarios u where u.org_id = o.id and u.superadmin = 1) as es_plataforma
    from organizaciones o order by (o.solicitud_plan is not null and o.plan = 'demo') desc, o.creada desc`))
})

plataforma.get('/organizaciones/:id{[0-9]+}', async (c) => {
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const o = await resumenPlan(c.env, id)
  const extra = await una(db, 'select solicitud_detalle, notas from organizaciones where id = ?', id)
  const [usuarios, actividad] = await Promise.all([
    varias(db, `select u.id, u.usuario, u.nombre, u.rol, u.activo, u.superadmin, u.ultimo_acceso, s.nombre as sede
      from usuarios u left join sedes s on s.id = u.sede_id where u.org_id = ? order by u.rol, u.nombre`, id),
    varias(db, `select a.fecha, a.accion, a.detalle, u.nombre as usuario from auditoria a left join usuarios u on u.id = a.usuario_id
      where a.org_id = ? order by a.id desc limit 30`, id),
  ])
  return c.json({ ...o, ...extra, usuarios, actividad })
})

/** Cambia plan, estado, límites, fin de la demo y notas internas de una organización. */
plataforma.put('/organizaciones/:id{[0-9]+}', async (c) => {
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const d = await cuerpo(c, z.object({
    nombre: texto(150).min(2, 'Indica el nombre.'),
    plan: z.enum(['demo', 'completo']),
    estado: z.enum(['activa', 'suspendida']),
    demo_vence: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').nullish().or(z.literal('')).transform((v) => v || null),
    max_usuarios: z.coerce.number().int().min(1).max(100_000).nullish().or(z.literal('')).transform((v) => (v ? Number(v) : null)),
    max_sedes: z.coerce.number().int().min(1).max(100_000).nullish().or(z.literal('')).transform((v) => (v ? Number(v) : null)),
    notas: textoOpc(5000),
  }))
  const actual = await una<{ plan: string; estado: string; plan_desde: string | null; es_plataforma: number }>(db,
    `select plan, estado, plan_desde, (select count(*) from usuarios u where u.org_id = o.id and u.superadmin = 1) as es_plataforma
     from organizaciones o where id = ?`, id)
  if (!actual) throw error(404, 'La organización no existe.')
  if (actual.es_plataforma && (d.plan !== 'completo' || d.estado !== 'activa')) {
    throw error(400, 'La organización de la plataforma (MyTics AI) debe quedar con el plan completo y activa.')
  }
  const vence = d.plan === 'demo' ? `${d.demo_vence ?? ahora(DEMO.dias * 86_400_000).slice(0, 10)} 23:59:59` : null
  const desde = d.plan === 'completo' ? (actual.plan === 'completo' ? actual.plan_desde : ahora()) : null
  await ejecutar(db, `update organizaciones set nombre = ?, plan = ?, estado = ?, demo_vence = ?, plan_desde = ?, max_usuarios = ?, max_sedes = ?, notas = ?,
      solicitud_plan = case when ? = 'completo' then null else solicitud_plan end, actualizada = ? where id = ?`,
  d.nombre, d.plan, d.estado, vence, desde, d.max_usuarios, d.max_sedes, d.notas, d.plan, ahora(), id)
  // Al suspender, se cierran las sesiones de la organización
  if (d.estado === 'suspendida' && actual.estado !== 'suspendida') {
    await ejecutar(db, 'delete from sesiones where usuario_id in (select id from usuarios where org_id = ?)', id)
  }
  await auditar(c, 'plataforma_editar_organizacion', { id, plan: d.plan, estado: d.estado, demo_vence: vence, max_usuarios: d.max_usuarios, max_sedes: d.max_sedes })
  await auditar(c, d.plan !== actual.plan ? `plan_${d.plan}` : 'cuenta_actualizada_por_soporte', { plan: d.plan, estado: d.estado }, id)
  return c.json({ ok: true })
})

/** Soporte: contraseña temporal para un usuario de cualquier organización (por ejemplo, si el administrador la olvidó). */
plataforma.post('/usuarios/:id{[0-9]+}/restablecer', async (c) => {
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const x = await una<{ usuario: string; org_id: number; superadmin: number }>(db, 'select usuario, org_id, superadmin from usuarios where id = ?', id)
  if (!x) throw error(404, 'El usuario no existe.')
  if (x.superadmin && id !== c.get('usuario').id) throw error(403, 'No se puede restablecer la contraseña de otro administrador de la plataforma.')
  const clave = claveTemporal()
  await ejecutar(db, 'update usuarios set hash = ?, debe_cambiar = 1, intentos_fallidos = 0, bloqueado_hasta = null, activo = 1 where id = ?', await hashClave(clave), id)
  await cerrarSesionesDe(db, id)
  await auditar(c, 'plataforma_restablecer_clave', { id, usuario: x.usuario, org_id: x.org_id })
  return c.json({ usuario: x.usuario, clave })
})
