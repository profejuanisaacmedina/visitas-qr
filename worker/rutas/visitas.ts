// Registro de visitas: alta (documento escrito o escaneado, foto opcional), salida, listado, foto, exportación y eliminación.
// Todo se limita a la organización del usuario; las cuentas demo tienen los límites de shared/planes.ts.
import { Hono } from 'hono'
import { z } from 'zod'
import { DEMO, tieneFuncion } from '../../shared/planes'
import { auditar, requiere, requiereSesion, sedePropia, soloAdmin, soloAdministradores, visitasRestantesDemo, type Usuario, type Vars } from '../lib/auth'
import { ahora, ejecutar, hoy, sentencia, sumarDias, una, varias, type Valor } from '../lib/db'
import { normalizarDocumento, variantesDocumento } from '../lib/documento'
import { filtrosVisitas, SELECT_VISITAS } from '../lib/filtros'
import { cuerpo, error, idOpc, texto, textoOpc } from '../lib/http'

export const visitas = new Hono<Vars>()
visitas.use('*', requiereSesion)

/** Fecha más antigua que puede consultar el usuario (demo: los últimos días). */
const desdeMinimo = (u: Usuario) => (tieneFuncion(u.plan, 'historial') ? undefined : sumarDias(hoy(), -(DEMO.diasHistorial - 1)))

/** Consulta del listado: su sede (registro y administrador de sede) o la que indique el administrador general. */
const consultaDe = (u: Usuario, q: Record<string, string>) => {
  const propia = sedePropia(u)
  return propia === null ? q : { ...q, sede_id: String(propia) }
}

visitas.get('/', async (c) => {
  const u = c.get('usuario')
  const f = filtrosVisitas(u.org_id, consultaDe(u, c.req.query()), desdeMinimo(u))
  const max = tieneFuncion(u.plan, 'historial') ? 2000 : DEMO.maxListado
  const limite = Math.min(Number(c.req.query('limite')) || 300, max)
  return c.json(await varias(c.env.DB, `${SELECT_VISITAS} where ${f.where} order by v.entrada desc limit ${limite}`, ...f.params))
})

/** Una visita por su id (para el QR de la etiqueta). Limitada a la organización y a la sede del usuario. */
visitas.get('/:id{[0-9]+}', async (c) => {
  const u = c.get('usuario')
  const propia = sedePropia(u)
  const p: Valor[] = [Number(c.req.param('id')), u.org_id]
  const v = await una(c.env.DB, `${SELECT_VISITAS} where v.id = ? and v.org_id = ?${propia === null ? '' : ' and v.sede_id = ?'}`,
    ...(propia === null ? p : [...p, propia]))
  if (!v) throw error(404, 'La visita no existe o es de otra sede.')
  return c.json(v)
})

const inicioHoy = () => `${hoy()} 00:00:00`

/** Visita de hoy sin salida de un visitante (una persona no puede estar registrada dos veces adentro). */
const visitaAbierta = (db: D1Database, visitanteId: number) =>
  una<{ id: number; entrada: string }>(db, 'select id, entrada from visitas where visitante_id = ? and salida is null and entrada >= ? order by entrada desc limit 1',
    visitanteId, inicioHoy())

/**
 * Busca al visitante por su documento (o por la cédula que trae su pasaporte, en `otro`) para autocompletar:
 * sus datos, su última visita (para repetirla), cuántas visitas tiene y si sigue adentro.
 */
visitas.get('/documento/:numero', async (c) => {
  const u = c.get('usuario')
  const db = c.env.DB
  const buscar = (n?: string) => {
    if (!n?.trim()) return null
    const v = variantesDocumento(n.slice(0, 40))
    return una<Record<string, unknown> & { id: number }>(db, `select id, tipo_documento, numero_documento, nombres, apellidos, sexo, nacionalidad,
        fecha_nacimiento from visitantes where org_id = ? and numero_documento in (${v.map(() => '?').join(',')}) order by actualizado desc limit 1`, u.org_id, ...v)
  }
  const p = (await buscar(c.req.param('numero'))) ?? (await buscar(c.req.query('otro')))
  if (!p) return c.json(null)
  const n = (await una<{ n: number }>(db, 'select count(*) as n from visitas where visitante_id = ?', p.id))!.n
  const ultima = await una(db, `select v.id, (select f.procedencia from visitas f where f.visitante_id = v.visitante_id and f.procedencia is not null
        order by f.entrada desc limit 1) as procedencia, v.area_id, a.nombre as area, v.motivo_id, m.nombre as motivo, v.persona_visitada, v.entrada,
      (select max(f.id) from visitas f where f.visitante_id = v.visitante_id and f.foto is not null) as foto_id
    from visitas v left join areas a on a.id = v.area_id left join motivos m on m.id = v.motivo_id
    where v.visitante_id = ? order by v.entrada desc limit 1`, p.id)
  return c.json({ ...p, visitas_previas: n, ultima, abierta: await visitaAbierta(db, p.id) })
})

/** Valida una foto en data URL (JPG o PNG). */
function leerFoto(dataUrl: string): { bytes: Uint8Array; tipo: 'jpg' | 'png' } {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!m) throw error(400, 'La foto debe ser JPG o PNG.')
  const bin = atob(m[2])
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0))
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8
  const png = bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  if (!(jpg || png) || bytes.length > 3_000_000) throw error(400, 'La foto no es válida o pesa más de 3 MB.')
  return { bytes, tipo: jpg ? 'jpg' : 'png' }
}

const fechaOpc = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish().or(z.literal('')).transform((v) => v || null)

visitas.post('/', async (c) => {
  const u = c.get('usuario')
  const db = c.env.DB
  const d = await cuerpo(c, z.object({
    visitante_id: idOpc,
    tipo_documento: z.enum(['cedula', 'pasaporte', 'otro']),
    numero_documento: texto(40).min(2, 'Indica el número de documento.'),
    nombres: texto(100).min(1, 'Indica el nombre del visitante.'),
    apellidos: textoOpc(100),
    sexo: z.enum(['M', 'F']).nullish().or(z.literal('')).transform((v) => v || null),
    nacionalidad: textoOpc(60), fecha_nacimiento: fechaOpc,
    procedencia: textoOpc(150),
    area_id: idOpc, motivo_id: idOpc,
    persona_visitada: textoOpc(150), detalle: textoOpc(500),
    foto: z.string().max(4_500_000).nullish(),
    datos_documento: textoOpc(1000),
  }))
  // Límites de la cuenta
  if (u.demo_vencida) throw error(402, 'Tu prueba gratuita terminó. Solicita el plan completo para seguir registrando visitas.')
  const restantes = await visitasRestantesDemo(db, u)
  if (restantes === 0) throw error(402, `Llegaste al límite de ${DEMO.maxVisitas} visitas de la demo. Solicita el plan completo para seguir registrando.`)
  if (!u.sede_id) throw error(400, 'Tu usuario no tiene una sede asignada. Pide al administrador que la indique.')
  if (!d.area_id) throw error(400, 'Indica el área a la que se dirige.')
  if (!d.motivo_id) throw error(400, 'Indica el motivo de la visita.')
  if (!(await una(db, `select 1 from areas a where a.id = ? and a.org_id = ? and a.activo = 1
      and (a.todas_sedes = 1 or exists (select 1 from area_sedes x where x.area_id = a.id and x.sede_id = ?))`, d.area_id, u.org_id, u.sede_id))) {
    throw error(400, 'El área indicada no está disponible en tu sede.')
  }
  if (!(await una(db, 'select 1 from motivos where id = ? and org_id = ? and activo = 1', d.motivo_id, u.org_id))) throw error(400, 'El motivo indicado no está disponible.')
  const numero = normalizarDocumento(d.tipo_documento, d.numero_documento)

  // El visitante se busca primero por el que eligió la recepción (p. ej. encontrado por la cédula de su pasaporte) y luego por su documento
  const elegido = d.visitante_id ? await una<{ id: number }>(db, 'select id from visitantes where id = ? and org_id = ?', d.visitante_id, u.org_id) : null
  const existente = elegido ?? (await una<{ id: number }>(db, 'select id from visitantes where org_id = ? and tipo_documento = ? and numero_documento = ?',
    u.org_id, d.tipo_documento, numero))
  if (existente) {
    const abierta = await visitaAbierta(db, existente.id)
    if (abierta) throw error(409, `${d.nombres} ya tiene una visita de hoy sin salida (entrada ${abierta.entrada.slice(11, 16)}). Marca su salida antes de registrar otra.`)
  }

  // Foto en R2 (privada). Si algo falla después, se borra.
  let foto: string | null = null
  if (d.foto) {
    const f = leerFoto(d.foto)
    foto = `${u.org_id}/${crypto.randomUUID()}.${f.tipo}`
    await c.env.FOTOS.put(foto, f.bytes, { httpMetadata: { contentType: f.tipo === 'png' ? 'image/png' : 'image/jpeg' } })
  }
  try {
    const t = ahora()
    let visitanteId: number
    let nuevo = false
    if (existente) {
      visitanteId = existente.id
      await ejecutar(db, `update visitantes set nombres = ?, apellidos = coalesce(?, apellidos), sexo = coalesce(?, sexo), nacionalidad = coalesce(?, nacionalidad),
          fecha_nacimiento = coalesce(?, fecha_nacimiento), actualizado = ? where id = ?`,
      d.nombres, d.apellidos, d.sexo, d.nacionalidad, d.fecha_nacimiento, t, visitanteId)
    } else {
      nuevo = true
      const r = await ejecutar(db, `insert into visitantes (org_id, tipo_documento, numero_documento, nombres, apellidos, sexo, nacionalidad,
          fecha_nacimiento, creado, actualizado, creado_por) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      u.org_id, d.tipo_documento, numero, d.nombres, d.apellidos, d.sexo, d.nacionalidad, d.fecha_nacimiento, t, t, u.id)
      visitanteId = Number(r.meta.last_row_id)
    }
    const r = await ejecutar(db, `insert into visitas (org_id, visitante_id, sede_id, procedencia, area_id, motivo_id, persona_visitada, detalle, foto,
        datos_documento, entrada, registrado_por) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    u.org_id, visitanteId, u.sede_id, d.procedencia, d.area_id, d.motivo_id, d.persona_visitada, d.detalle, foto, d.datos_documento, t, u.id)
    const id = Number(r.meta.last_row_id)
    await auditar(c, 'registrar_visita', { id, visitante_id: visitanteId, documento: numero })
    return c.json({ id, visitante_id: visitanteId, nuevo, entrada: t, visitas_restantes: restantes === null ? null : restantes - 1 })
  } catch (e) {
    if (foto) await c.env.FOTOS.delete(foto)
    if (String(e).includes('UNIQUE')) throw error(409, 'Ese documento se acaba de registrar desde otro equipo. Vuelve a intentarlo.')
    throw e
  }
})

visitas.post('/:id{[0-9]+}/salida', async (c) => {
  const u = c.get('usuario')
  const id = Number(c.req.param('id'))
  const propia = sedePropia(u)
  const r = propia === null
    ? await ejecutar(c.env.DB, 'update visitas set salida = ?, salida_por = ? where id = ? and org_id = ? and salida is null', ahora(), u.id, id, u.org_id)
    : await ejecutar(c.env.DB, 'update visitas set salida = ?, salida_por = ? where id = ? and org_id = ? and salida is null and sede_id = ?', ahora(), u.id, id, u.org_id, propia)
  if (!r.meta.changes) throw error(400, 'La visita no existe, es de otra sede o ya tiene salida.')
  await auditar(c, 'salida_visita', { id })
  return c.json({ ok: true })
})

/**
 * Elimina definitivamente una visita (administrador general, plan completo). Borra también su foto y, si el
 * visitante se queda sin visitas, el visitante. Acción irreversible y auditada.
 */
visitas.delete('/:id{[0-9]+}', requiere('eliminar'), soloAdmin, async (c) => {
  const u = c.get('usuario')
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const v = await una<{ visitante_id: number; foto: string | null; numero_documento: string }>(db,
    'select v.visitante_id, v.foto, vi.numero_documento from visitas v join visitantes vi on vi.id = v.visitante_id where v.id = ? and v.org_id = ?', id, u.org_id)
  if (!v) throw error(404, 'La visita no existe o ya fue eliminada.')
  const [, , quedan] = await db.batch([
    sentencia(db, 'delete from visitas where id = ? and org_id = ?', id, u.org_id),
    sentencia(db, 'delete from visitantes where id = ? and not exists (select 1 from visitas where visitante_id = ?)', v.visitante_id, v.visitante_id),
    sentencia(db, 'select count(*) as n from visitantes where id = ?', v.visitante_id),
  ])
  const visitanteEliminado = !(quedan.results[0] as { n: number }).n
  if (v.foto) await c.env.FOTOS.delete(v.foto)
  await auditar(c, 'eliminar_visita', { id, visitante_id: v.visitante_id, documento: v.numero_documento, visitante_eliminado: visitanteEliminado })
  return c.json({ ok: true, visitante_eliminado: visitanteEliminado })
})

/** Foto del visitante (con sesión y de la propia organización; no es pública). */
visitas.get('/:id{[0-9]+}/foto', async (c) => {
  const u = c.get('usuario')
  const f = await una<{ foto: string | null }>(c.env.DB, 'select foto from visitas where id = ? and org_id = ?', Number(c.req.param('id')), u.org_id)
  const obj = f?.foto ? await c.env.FOTOS.get(f.foto) : null
  if (!obj) throw error(404, 'Sin foto.')
  return new Response(obj.body, {
    headers: { 'Content-Type': obj.httpMetadata?.contentType ?? 'image/jpeg', 'Cache-Control': 'private, no-store' },
  })
})

/** Exporta a CSV (se abre en Excel) las visitas que cumplen los filtros. */
visitas.get('/exportar/csv', requiere('exportar'), soloAdministradores, async (c) => {
  const u = c.get('usuario')
  const f = filtrosVisitas(u.org_id, consultaDe(u, c.req.query()))
  const filas = await varias<Record<string, unknown>>(c.env.DB, `${SELECT_VISITAS} where ${f.where} order by v.entrada limit 50000`, ...f.params)
  const DOC: Record<string, string> = { cedula: 'Cédula', pasaporte: 'Pasaporte', otro: 'Otro' }
  const columnas: [string, (v: Record<string, unknown>) => unknown][] = [
    ['Sede', (v) => v.sede], ['Fecha', (v) => String(v.entrada).slice(0, 10)], ['Entrada', (v) => String(v.entrada).slice(11, 16)],
    ['Salida', (v) => (v.salida ? String(v.salida).slice(11, 16) : '')], ['Minutos', (v) => v.minutos ?? ''],
    ['Tipo de documento', (v) => DOC[String(v.tipo_documento)]], ['Documento', (v) => v.numero_documento],
    ['Nombres', (v) => v.nombres], ['Apellidos', (v) => v.apellidos], ['Sexo', (v) => v.sexo], ['Nacionalidad', (v) => v.nacionalidad],
    ['Empresa o institución', (v) => v.procedencia], ['Área', (v) => v.area], ['Motivo', (v) => v.motivo],
    ['Persona visitada', (v) => v.persona_visitada], ['Detalle', (v) => v.detalle],
    ['Registrado por', (v) => v.registrado_por], ['Salida marcada por', (v) => v.salida_por], ['Observación de salida', (v) => v.observacion_salida],
  ]
  // Escapa comillas y evita que Excel interprete fórmulas (=, +, -, @)
  const celda = (x: unknown) => {
    let s = x == null ? '' : String(x)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = '﻿' + [columnas.map(([t]) => t).join(';'), ...filas.map((v) => columnas.map(([, fn]) => celda(fn(v))).join(';'))].join('\r\n')
  await auditar(c, 'exportar_visitas', { desde: f.desde, hasta: f.hasta, filas: filas.length })
  return c.body(csv, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="visitas_${f.desde}_${f.hasta}.csv"`,
  })
})
