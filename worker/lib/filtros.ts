// Filtros comunes del listado, el dashboard y la exportación de visitas. Siempre limitados a una organización.
import { hoy, type Valor } from './db'
import { error } from './http'

export interface Filtros { where: string; params: Valor[]; desde: string; hasta: string }

const FECHA = /^\d{4}-\d{2}-\d{2}$/
const entero = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : null)

/** `desdeMinimo`: fecha más antigua que se puede consultar (cuentas demo). */
export function filtrosVisitas(orgId: number, q: Record<string, string>, desdeMinimo?: string): Filtros {
  let desde = q.desde || hoy()
  let hasta = q.hasta || desde
  if (!FECHA.test(desde) || !FECHA.test(hasta)) throw error(400, 'Fecha inválida (AAAA-MM-DD).')
  if (desde > hasta) throw error(400, 'La fecha inicial es posterior a la final.')
  if (desdeMinimo) {
    if (desde < desdeMinimo) desde = desdeMinimo
    if (hasta < desdeMinimo) hasta = desdeMinimo
  }
  const c = ['v.org_id = ?', 'v.entrada >= ?', 'v.entrada <= ?']
  const params: Valor[] = [orgId, `${desde} 00:00:00`, `${hasta} 23:59:59`]
  const area = entero(q.area_id), motivo = entero(q.motivo_id), registrador = entero(q.registrado_por), sede = entero(q.sede_id)
  if (sede !== null) { c.push('v.sede_id = ?'); params.push(sede) }
  if (area) { c.push('v.area_id = ?'); params.push(area) }
  if (motivo) { c.push('v.motivo_id = ?'); params.push(motivo) }
  if (registrador) { c.push('v.registrado_por = ?'); params.push(registrador) }
  if (['cedula', 'pasaporte', 'otro'].includes(q.tipo_documento)) { c.push('v.tipo_documento = ?'); params.push(q.tipo_documento) }
  if (q.sexo === 'M' || q.sexo === 'F') { c.push('v.sexo = ?'); params.push(q.sexo) }
  if (q.estado === 'dentro') c.push('v.salida is null')
  if (q.estado === 'salio') c.push('v.salida is not null')
  if (q.buscar?.trim()) {
    const b = `%${q.buscar.trim().slice(0, 80)}%`
    c.push("(v.numero_documento like ? or (v.nombres || ' ' || coalesce(v.apellidos, '')) like ? or v.procedencia like ? or v.persona_visitada like ?)")
    params.push(b, b, b, b)
  }
  return { where: c.join(' and '), params, desde, hasta }
}

/** Columnas del listado de visitas (con nombres de sede, área, motivo y usuario). */
export const SELECT_VISITAS = `select v.id, v.visitante_id, v.tipo_documento, v.numero_documento, v.nombres, v.apellidos, v.sexo, v.nacionalidad, v.fecha_nacimiento,
    v.procedencia, v.persona_visitada, v.detalle, v.entrada, v.salida, v.salida_automatica, v.observacion_salida, v.foto is not null as tiene_foto,
    v.sede_id, sd.nombre as sede, v.area_id, a.nombre as area, v.motivo_id, m.nombre as motivo, ur.nombre as registrado_por,
    case when v.salida_automatica = 1 then 'Sistema (automática)' else us.nombre end as salida_por,
    case when v.salida is not null and v.salida_automatica = 0 then cast(round((julianday(v.salida) - julianday(v.entrada)) * 1440) as integer) end as minutos
  from vista_visitas v left join sedes sd on sd.id = v.sede_id left join areas a on a.id = v.area_id left join motivos m on m.id = v.motivo_id
  left join usuarios ur on ur.id = v.registrado_por left join usuarios us on us.id = v.salida_por`
