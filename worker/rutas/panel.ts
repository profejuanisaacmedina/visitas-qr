// Dashboard: indicadores y totales de las visitas según los filtros (plan completo, administradores).
import { Hono } from 'hono'
import { requiere, requiereSesion, sedePropia, soloAdministradores, type Vars } from '../lib/auth'
import { hoy, sumarDias, una, varias } from '../lib/db'
import { filtrosVisitas } from '../lib/filtros'

export const panel = new Hono<Vars>()
panel.use('*', requiereSesion, requiere('dashboard'), soloAdministradores)

const DIA = 86_400_000

panel.get('/', async (c) => {
  const u = c.get('usuario')
  const db = c.env.DB
  // El administrador de sede solo ve su sede
  const propia = sedePropia(u)
  const q = propia === null ? c.req.query() : { ...c.req.query(), sede_id: String(propia) }
  const f = filtrosVisitas(u.org_id, q)
  const W = `from vista_visitas v where ${f.where}`
  const p = f.params
  const dias = Math.round((Date.parse(f.hasta) - Date.parse(f.desde)) / DIA) + 1
  const con = (join: string) => W.replace('from vista_visitas v', `from vista_visitas v ${join}`)

  // Mismo filtro en el periodo anterior de igual duración (para la variación)
  const anterior = filtrosVisitas(u.org_id, { ...q, desde: sumarDias(f.desde, -dias), hasta: sumarDias(f.desde, -1) })
  // Personas adentro ahora (no depende del rango de fechas)
  const sede = /^\d+$/.test(q.sede_id ?? '') ? Number(q.sede_id) : null

  const [k, totalAnterior, dentro, porDiaBD, porHoraBD, porSemanaBD, porSede, porArea, porMotivo, porNacionalidad, porUsuario, frecuentes] = await Promise.all([
    una<Record<string, number | null>>(db, `select count(*) as total, count(distinct v.visitante_id) as unicos,
        sum(v.salida is null) as sin_salida, sum(v.salida_automatica) as salidas_automaticas,
        avg(case when v.salida is not null and v.salida_automatica = 0 then (julianday(v.salida) - julianday(v.entrada)) * 1440 end) as promedio_min,
        sum(v.tipo_documento = 'cedula') as cedula, sum(v.tipo_documento = 'pasaporte') as pasaporte, sum(v.tipo_documento = 'otro') as otro,
        sum(v.sexo = 'M') as hombres, sum(v.sexo = 'F') as mujeres, sum(v.foto is not null) as con_foto ${W}`, ...p),
    una<{ n: number }>(db, `select count(*) as n from vista_visitas v where ${anterior.where}`, ...anterior.params),
    una<{ n: number }>(db, `select count(*) as n from visitas where org_id = ? and salida is null and entrada >= ? ${sede ? 'and sede_id = ?' : ''}`,
      u.org_id, `${hoy()} 00:00:00`, ...(sede ? [sede] : [])),
    varias<{ fecha: string; n: number }>(db, `select substr(v.entrada, 1, 10) as fecha, count(*) as n ${W} group by 1`, ...p),
    varias<{ hora: number; n: number }>(db, `select cast(substr(v.entrada, 12, 2) as integer) as hora, count(*) as n ${W} group by 1`, ...p),
    varias<{ d: number; n: number }>(db, `select cast(strftime('%w', v.entrada) as integer) as d, count(*) as n ${W} group by 1`, ...p),
    varias(db, `select coalesce(s.nombre, 'Sin sede') as nombre, count(*) as n ${con('left join sedes s on s.id = v.sede_id')} group by 1 order by 2 desc`, ...p),
    varias(db, `select coalesce(a.nombre, 'Sin área') as nombre, count(*) as n ${con('left join areas a on a.id = v.area_id')} group by 1 order by 2 desc`, ...p),
    varias(db, `select coalesce(m.nombre, 'Sin motivo') as nombre, count(*) as n ${con('left join motivos m on m.id = v.motivo_id')} group by 1 order by 2 desc`, ...p),
    varias(db, `select coalesce(nullif(v.nacionalidad, ''), 'No indicada') as nombre, count(*) as n ${W} group by 1 order by 2 desc limit 8`, ...p),
    varias(db, `select coalesce(x.nombre, '—') as nombre, count(*) as n ${con('left join usuarios x on x.id = v.registrado_por')} group by 1 order by 2 desc`, ...p),
    varias(db, `select v.numero_documento, max(v.nombres || ' ' || coalesce(v.apellidos, '')) as nombre, max(v.procedencia) as procedencia,
        count(*) as n, max(v.entrada) as ultima ${W} group by v.visitante_id having count(*) > 1 order by n desc, ultima desc limit 10`, ...p),
  ])

  const mapa = new Map(porDiaBD.map((x) => [x.fecha, x.n]))
  const porDia = dias <= 400 ? Array.from({ length: dias }, (_, i) => { const d = sumarDias(f.desde, i); return { fecha: d, n: mapa.get(d) ?? 0 } }) : porDiaBD
  const horas = porHoraBD.map((x) => x.hora)
  const hMin = Math.min(7, ...horas), hMax = Math.max(17, ...horas)
  const porHora = Array.from({ length: hMax - hMin + 1 }, (_, i) => ({ hora: hMin + i, n: porHoraBD.find((x) => x.hora === hMin + i)?.n ?? 0 }))
  const porDiaSemana = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ dia: d, n: porSemanaBD.find((x) => x.d === d)?.n ?? 0 }))
  const total = k?.total ?? 0

  return c.json({
    rango: { desde: f.desde, hasta: f.hasta, dias },
    kpis: { ...k, total_anterior: totalAnterior?.n ?? 0, dentro_ahora: dentro?.n ?? 0, promedio_diario: total ? total / dias : 0 },
    por_dia: porDia,
    por_hora: porHora,
    por_dia_semana: porDiaSemana,
    por_sede: porSede,
    por_area: porArea,
    por_motivo: porMotivo,
    por_nacionalidad: porNacionalidad,
    por_usuario: porUsuario,
    frecuentes,
  })
})
