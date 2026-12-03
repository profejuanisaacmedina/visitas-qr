// Catálogos de cada organización: sedes (principal y sucursales), áreas y motivos de visita.
// Todos los consultan (para el formulario de registro); solo el administrador general del plan completo los cambia.
import { Hono } from 'hono'
import { z } from 'zod'
import { auditar, requiere, requiereSesion, soloAdmin, type Vars } from '../lib/auth'
import { ejecutar, sentencia, una, varias } from '../lib/db'
import { cuerpo, error, texto, textoOpc } from '../lib/http'

export const catalogos = new Hono<Vars>()
catalogos.use('*', requiereSesion)

const TABLAS = { sedes: 'sedes', areas: 'areas', motivos: 'motivos' } as const
type Tabla = (typeof TABLAS)[keyof typeof TABLAS]
const tabla = (t: string): Tabla => {
  const x = TABLAS[t as keyof typeof TABLAS]
  if (!x) throw error(404, 'Catálogo no encontrado.')
  return x
}

/**
 * Activos, para los formularios: las áreas son las de la sede del usuario.
 * Con ?todos=1 (administrador general): todo, con cuántas visitas y usuarios usan cada uno.
 */
catalogos.get('/', async (c) => {
  const u = c.get('usuario')
  const db = c.env.DB
  const todos = c.req.query('todos') === '1' && u.rol === 'admin'
  const sedesDe = '(select group_concat(x.sede_id) from area_sedes x where x.area_id = a.id) as sedes_ids'
  const [sedes, areas, motivos] = await Promise.all([
    varias(db, `select s.id, s.nombre, s.tipo, s.ubicacion, s.activo,
        (select count(*) from visitas v where v.sede_id = s.id) as usos, (select count(*) from usuarios x where x.sede_id = s.id and x.activo = 1) as usuarios
      from sedes s where s.org_id = ? ${todos ? '' : 'and s.activo = 1'} order by s.tipo = 'regional', s.nombre`, u.org_id),
    todos
      ? varias<Record<string, unknown>>(db, `select a.id, a.nombre, a.piso, a.todas_sedes, a.activo, ${sedesDe},
            (select count(*) from visitas v where v.area_id = a.id) as usos
          from areas a where a.org_id = ? order by a.todas_sedes desc, a.nombre`, u.org_id)
      : varias<Record<string, unknown>>(db, `select a.id, a.nombre, a.piso, a.todas_sedes, ${sedesDe} from areas a
          where a.org_id = ? and a.activo = 1 and (a.todas_sedes = 1 or exists (select 1 from area_sedes x where x.area_id = a.id and x.sede_id = ?))
          order by a.todas_sedes, a.nombre`, u.org_id, u.sede_id ?? 0),
    varias(db, `select m.id, m.nombre, m.activo, (select count(*) from visitas v where v.motivo_id = m.id) as usos
      from motivos m where m.org_id = ? ${todos ? '' : 'and m.activo = 1'} order by m.nombre`, u.org_id),
  ])
  return c.json({
    sedes,
    areas: areas.map((a) => ({ ...a, sedes_ids: a.sedes_ids ? String(a.sedes_ids).split(',').map(Number) : [] })),
    motivos,
  })
})

const esquema = z.object({
  nombre: texto(150).min(2, 'Indica el nombre.'),
  piso: textoOpc(60),          // áreas: piso o edificio
  ubicacion: textoOpc(120),    // sedes: dirección o ciudad
  todas_sedes: z.boolean().default(false),
  sedes: z.array(z.coerce.number().int().positive()).max(200).default([]),
  activo: z.boolean().default(true),
})
type Datos = z.infer<typeof esquema>

async function validar(db: D1Database, orgId: number, t: Tabla, d: Datos, id?: number) {
  if (t === 'areas' && !d.todas_sedes) {
    if (!d.sedes.length) throw error(400, 'Indica en qué sedes está el área, o marca «Todas las sedes».')
    const n = (await una<{ n: number }>(db, `select count(*) as n from sedes where org_id = ? and id in (${d.sedes.map(() => '?').join(',')})`, orgId, ...d.sedes))!.n
    if (n !== new Set(d.sedes).size) throw error(400, 'Alguna de las sedes indicadas no existe.')
  }
  if (t === 'sedes' && id && !d.activo) {
    if (await una(db, "select 1 from sedes where id = ? and tipo = 'principal'", id)) throw error(400, 'La sede principal no se puede desactivar.')
    const n = (await una<{ n: number }>(db, 'select count(*) as n from usuarios where sede_id = ? and activo = 1', id))!.n
    if (n) throw error(400, `Hay ${n} usuario${n === 1 ? '' : 's'} activo${n === 1 ? '' : 's'} en esta sede: cámbialos de sede o desactívalos primero.`)
  }
  // Límite de sedes contratado
  if (t === 'sedes' && d.activo) {
    const o = await una<{ max: number | null; n: number }>(db,
      'select max_sedes as max, (select count(*) from sedes where org_id = ?1 and activo = 1 and id <> ?2) as n from organizaciones where id = ?1', orgId, id ?? 0)
    if (o?.max && o.n >= o.max) throw error(402, `Tu plan incluye ${o.max} sede${o.max === 1 ? '' : 's'}. Escríbenos para ampliarlo.`)
  }
}

/** Sentencias que reemplazan las sedes de un área (sin filas cuando está en todas). */
const sedesArea = (db: D1Database, areaId: number, d: Datos) => [
  sentencia(db, 'delete from area_sedes where area_id = ?', areaId),
  ...(d.todas_sedes ? [] : [...new Set(d.sedes)].map((s) => sentencia(db, 'insert into area_sedes (area_id, sede_id) values (?, ?)', areaId, s))),
]

catalogos.post('/:tipo', requiere('catalogos'), soloAdmin, async (c) => {
  const u = c.get('usuario')
  const db = c.env.DB
  const t = tabla(c.req.param('tipo'))
  const d = await cuerpo(c, esquema)
  if (await una(db, `select 1 from ${t} where org_id = ? and nombre = ?`, u.org_id, d.nombre)) throw error(409, `Ya existe "${d.nombre}".`)
  await validar(db, u.org_id, t, d)
  const activo = d.activo ? 1 : 0
  const r = t === 'areas'
    ? await ejecutar(db, 'insert into areas (org_id, nombre, piso, todas_sedes, activo) values (?, ?, ?, ?, ?)', u.org_id, d.nombre, d.piso, d.todas_sedes ? 1 : 0, activo)
    : t === 'sedes'
      ? await ejecutar(db, "insert into sedes (org_id, nombre, tipo, ubicacion, activo) values (?, ?, 'regional', ?, ?)", u.org_id, d.nombre, d.ubicacion, activo)
      : await ejecutar(db, 'insert into motivos (org_id, nombre, activo) values (?, ?, ?)', u.org_id, d.nombre, activo)
  const id = Number(r.meta.last_row_id)
  if (t === 'areas') await db.batch(sedesArea(db, id, d))
  await auditar(c, `crear_${t}`, { nombre: d.nombre })
  return c.json({ id })
})

// No se borran (las visitas anteriores los usan): se desactivan
catalogos.put('/:tipo/:id{[0-9]+}', requiere('catalogos'), soloAdmin, async (c) => {
  const u = c.get('usuario')
  const db = c.env.DB
  const t = tabla(c.req.param('tipo'))
  const id = Number(c.req.param('id'))
  const d = await cuerpo(c, esquema)
  if (!(await una(db, `select 1 from ${t} where id = ? and org_id = ?`, id, u.org_id))) throw error(404, 'No existe.')
  if (await una(db, `select 1 from ${t} where org_id = ? and nombre = ? and id <> ?`, u.org_id, d.nombre, id)) throw error(409, `Ya existe "${d.nombre}".`)
  await validar(db, u.org_id, t, d, id)
  const activo = d.activo ? 1 : 0
  if (t === 'areas') {
    await db.batch([sentencia(db, 'update areas set nombre = ?, piso = ?, todas_sedes = ?, activo = ? where id = ?', d.nombre, d.piso, d.todas_sedes ? 1 : 0, activo, id), ...sedesArea(db, id, d)])
  } else if (t === 'sedes') {
    await ejecutar(db, 'update sedes set nombre = ?, ubicacion = ?, activo = ? where id = ?', d.nombre, d.ubicacion, activo, id)
  } else {
    await ejecutar(db, 'update motivos set nombre = ?, activo = ? where id = ?', d.nombre, activo, id)
  }
  await auditar(c, `editar_${t}`, { id, nombre: d.nombre, activo: d.activo })
  return c.json({ ok: true })
})
