import { BellRing, Building2, ClipboardList, Crown, KeyRound, Search, Settings2, Sparkles, UserPlus, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { DEMO, NOMBRE_PLAN, type Plan } from '../../../shared/planes'
import { AreaTexto, Aviso, Boton, Campo, Cargando, ClaveTemporal, cn, Encabezado, Entrada, Insignia, Modal, Selector, Tabla, Tarjeta, Td } from '../../components/ui'
import { api } from '../../lib/api'
import { fechaCorta, fechaHora, numero } from '../../lib/formato'
import { diasDemo, NOMBRE_ROL, type Rol } from '../../lib/sesion'

interface Org {
  id: number; nombre: string; plan: Plan; estado: 'activa' | 'suspendida'; demo_vence: string | null; plan_desde: string | null
  max_usuarios: number | null; max_sedes: number | null; contacto_nombre: string | null; contacto_correo: string | null; telefono: string | null
  solicitud_plan: string | null; creada: string; visitas: number; ultima_visita: string | null; usuarios: number; ultimo_acceso: string | null; es_plataforma: number
}
/** Detalle de una organización: sus datos, uso, usuarios y actividad reciente. */
type DetalleApi = Omit<Org, 'usuarios'> & {
  solicitud_detalle: string | null; notas: string | null; sedes: number; visitas_mes: number
  usuarios: { id: number; usuario: string; nombre: string; rol: Rol; activo: number; superadmin: number; ultimo_acceso: string | null; sede: string | null }[]
  actividad: { fecha: string; accion: string; detalle: string | null; usuario: string | null }[]
}

const FILTROS = [['', 'Todas'], ['solicitudes', 'Solicitudes'], ['demo', 'Demos activas'], ['vencidas', 'Demos vencidas'], ['completo', 'Clientes'], ['suspendida', 'Suspendidas']] as const

/** Administración de la plataforma (MyTics AI): todas las cuentas de clientes. */
export default function Plataforma() {
  const [resumen, setResumen] = useState<Record<string, number> | null>(null)
  const [orgs, setOrgs] = useState<Org[] | null>(null)
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>('')
  const [buscar, setBuscar] = useState('')
  const [abierta, setAbierta] = useState<number | null>(null)
  const cargar = () => {
    api.get('/plataforma/resumen').then(setResumen)
    api.get<Org[]>('/plataforma/organizaciones').then(setOrgs)
  }
  useEffect(cargar, [])

  const vencida = (o: Org) => o.plan === 'demo' && !!o.demo_vence && diasDemo(o) === 0
  const visibles = (orgs ?? []).filter((o) => {
    if (filtro === 'solicitudes' && !(o.plan === 'demo' && o.solicitud_plan)) return false
    if (filtro === 'demo' && !(o.plan === 'demo' && !vencida(o) && o.estado === 'activa')) return false
    if (filtro === 'vencidas' && !vencida(o)) return false
    if (filtro === 'completo' && o.plan !== 'completo') return false
    if (filtro === 'suspendida' && o.estado !== 'suspendida') return false
    const b = buscar.trim().toLowerCase()
    return !b || [o.nombre, o.contacto_nombre, o.contacto_correo, o.telefono].some((x) => x?.toLowerCase().includes(b))
  })

  return (
    <>
      <Encabezado titulo="Plataforma Visitas-QR" descripcion="Cuentas de los clientes: planes, demos, solicitudes y soporte. Los prospectos también llegan al CRM (admin.mytics-ai.com)." />
      {!resumen ? <Cargando /> : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Kpi icono={Building2} titulo="Organizaciones" valor={resumen.organizaciones} detalle={`${numero(resumen.nuevas_mes)} nuevas este mes`} />
          <Kpi icono={Crown} titulo="Clientes (plan completo)" valor={resumen.clientes} detalle="Activos" destacado />
          <Kpi icono={Sparkles} titulo="Demos activas" valor={resumen.demos_activas} detalle={`${numero(resumen.demos_vencidas)} vencidas`} />
          <Kpi icono={BellRing} titulo="Solicitudes del plan" valor={resumen.solicitudes} detalle="Demos que pidieron el plan completo" alerta={resumen.solicitudes > 0} />
          <Kpi icono={ClipboardList} titulo="Visitas este mes" valor={resumen.visitas_mes} detalle={`${numero(resumen.usuarios)} usuarios activos`} />
        </div>
      )}
      <Tarjeta sinRelleno titulo="Organizaciones" acciones={<>
        <div className="relative">
          <Search className="absolute left-2.5 top-2 size-4 text-slate-400" />
          <Entrada className="w-64 py-1.5 pl-8" placeholder="Buscar por nombre, contacto o correo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        </div>
        <div className="flex flex-wrap rounded-lg bg-slate-100 p-0.5 text-sm" role="group" aria-label="Filtro">
          {FILTROS.map(([k, t]) => (
            <button key={k} onClick={() => setFiltro(k)} aria-pressed={filtro === k}
              className={cn('rounded-md px-2.5 py-1', filtro === k ? 'bg-white font-medium text-marca-800 shadow-sm' : 'text-slate-500')}>{t}</button>
          ))}
        </div>
      </>}>
        {!orgs ? <Cargando /> : (
          <Tabla columnas={['Organización', 'Contacto', 'Plan', 'Estado', 'Visitas', 'Usuarios', 'Último uso', 'Creada', '']} vacio={!visibles.length}>
            {visibles.map((o) => (
              <tr key={o.id} className={cn('cursor-pointer hover:bg-slate-50', o.estado === 'suspendida' && 'opacity-60')} onClick={() => setAbierta(o.id)}>
                <Td className="whitespace-normal">
                  <span className="font-medium text-slate-900">{o.nombre}</span>
                  {!!o.es_plataforma && <Insignia color="azul">MyTics AI</Insignia>}
                  {o.plan === 'demo' && o.solicitud_plan && <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-amber-700"><BellRing className="size-3" />Pidió el plan completo · {fechaCorta(o.solicitud_plan)}</span>}
                </Td>
                <Td className="whitespace-normal text-xs text-slate-600">{o.contacto_nombre}<span className="block text-slate-500">{o.contacto_correo}{o.telefono ? ` · ${o.telefono}` : ''}</span></Td>
                <Td>
                  {o.plan === 'completo' ? <Insignia color="verde"><Crown className="size-3" />Completo</Insignia>
                    : vencida(o) ? <Insignia color="ambar">Demo vencida</Insignia>
                      : <Insignia color="azul">Demo · {diasDemo(o)} d</Insignia>}
                </Td>
                <Td>{o.estado === 'activa' ? <Insignia color="verde">Activa</Insignia> : <Insignia color="rojo">Suspendida</Insignia>}</Td>
                <Td className="tabular-nums">{numero(o.visitas)}{o.plan === 'demo' && <span className="text-xs text-slate-400"> / {DEMO.maxVisitas}</span>}</Td>
                <Td className="tabular-nums">{numero(o.usuarios)}{o.max_usuarios ? <span className="text-xs text-slate-400"> / {o.max_usuarios}</span> : null}</Td>
                <Td className="text-xs text-slate-500">{o.ultimo_acceso ? fechaHora(o.ultimo_acceso) : 'Nunca'}</Td>
                <Td className="text-xs text-slate-500">{fechaCorta(o.creada)}</Td>
                <Td><Boton tam="sm" variante="fantasma" title="Administrar"><Settings2 className="size-4" /></Boton></Td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {abierta && <DetalleOrganizacion id={abierta} alCerrar={(cambio) => { setAbierta(null); if (cambio) cargar() }} />}
    </>
  )
}

function Kpi({ icono: Icono, titulo, valor, detalle, destacado, alerta }: { icono: typeof Crown; titulo: string; valor: number; detalle: string; destacado?: boolean; alerta?: boolean }) {
  return (
    <div className={cn('rounded-xl border p-4 shadow-sm', destacado ? 'degradado border-transparent text-white' : alerta ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white')}>
      <p className={cn('flex items-center gap-2 text-sm', destacado ? 'text-white/85' : 'text-slate-500')}><Icono className="size-4" />{titulo}</p>
      <p className={cn('mt-1 font-display text-3xl font-bold tabular-nums', destacado ? 'text-white' : 'text-slate-900')}>{numero(valor)}</p>
      <p className={cn('text-xs', destacado ? 'text-white/80' : 'text-slate-500')}>{detalle}</p>
    </div>
  )
}

const ACCIONES: Record<string, string> = {
  crear_cuenta: 'Creó la cuenta', login: 'Entró', login_fallido: 'Intento de entrada fallido', registrar_visita: 'Registró una visita',
  salida_visita: 'Marcó una salida', solicitar_plan: 'Solicitó el plan completo', crear_usuario: 'Creó un usuario', editar_usuario: 'Editó un usuario',
  exportar_visitas: 'Exportó visitas', eliminar_visita: 'Eliminó una visita', plan_completo: 'Plan completo activado', plan_demo: 'Pasó a demo',
  cuenta_actualizada_por_soporte: 'Soporte actualizó la cuenta', cambiar_clave: 'Cambió su contraseña', restablecer_clave: 'Restableció una contraseña',
  plataforma_restablecer_clave: 'Soporte restableció una contraseña', editar_organizacion: 'Editó los datos de la organización',
}

function DetalleOrganizacion({ id, alCerrar }: { id: number; alCerrar: (cambio?: boolean) => void }) {
  const [o, setO] = useState<DetalleApi | null>(null)
  const [d, setD] = useState({ nombre: '', plan: 'demo' as Plan, estado: 'activa', demo_vence: '', max_usuarios: '', max_sedes: '', notas: '' })
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [clave, setClave] = useState<{ usuario: string; clave: string } | null>(null)
  useEffect(() => {
    api.get<DetalleApi>(`/plataforma/organizaciones/${id}`).then((x) => {
      setO(x)
      setD({ nombre: x.nombre, plan: x.plan, estado: x.estado, demo_vence: x.demo_vence?.slice(0, 10) ?? '', max_usuarios: x.max_usuarios ? String(x.max_usuarios) : '',
        max_sedes: x.max_sedes ? String(x.max_sedes) : '', notas: x.notas ?? '' })
    }).catch((e) => setError(e.message))
  }, [id])
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })
  const extender = (dias: number) => {
    const base = d.demo_vence && d.demo_vence > new Date().toISOString().slice(0, 10) ? new Date(`${d.demo_vence}T12:00:00`) : new Date()
    base.setDate(base.getDate() + dias)
    setD({ ...d, plan: 'demo', demo_vence: base.toISOString().slice(0, 10) })
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true); setError('')
    try { await api.put(`/plataforma/organizaciones/${id}`, d); alCerrar(true) }
    catch (err) { setError((err as Error).message) }
    finally { setEnviando(false) }
  }

  return (
    <Modal abierto ancho="xl" titulo={o ? o.nombre : 'Organización'} alCerrar={() => alCerrar()}>
      {!o ? (error ? <Aviso>{error}</Aviso> : <Cargando />) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <form onSubmit={guardar} className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center text-sm">
              {([['Visitas', o.visitas], ['Este mes', o.visitas_mes], ['Sedes', o.sedes]] as const).map(([t, v]) => (
                <div key={t} className="rounded-lg bg-slate-50 p-2"><p className="font-display text-xl font-bold text-slate-900">{numero(v)}</p><p className="text-xs text-slate-500">{t}</p></div>
              ))}
            </div>
            <p className="text-sm text-slate-600"><b>{o.contacto_nombre}</b> · {o.contacto_correo}{o.telefono ? ` · ${o.telefono}` : ''}<br /><span className="text-xs text-slate-500">Cuenta n.º {o.id} · creada el {fechaCorta(o.creada)}</span></p>
            {o.solicitud_plan && (
              <Aviso tipo="alerta"><b>Solicitó el plan completo el {fechaCorta(o.solicitud_plan)}.</b>{o.solicitud_detalle && <span className="mt-1 block whitespace-pre-line">{o.solicitud_detalle}</span>}</Aviso>
            )}
            <Campo etiqueta="Nombre" requerido><Entrada required value={d.nombre} onChange={set('nombre')} /></Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Plan">
                <Selector value={d.plan} onChange={set('plan')}>
                  <option value="demo">{NOMBRE_PLAN.demo}</option><option value="completo">{NOMBRE_PLAN.completo}</option>
                </Selector>
              </Campo>
              <Campo etiqueta="Estado">
                <Selector value={d.estado} onChange={set('estado')}><option value="activa">Activa</option><option value="suspendida">Suspendida</option></Selector>
              </Campo>
            </div>
            {d.plan === 'demo' ? (
              <Campo etiqueta="La demo vence el" ayuda="Al vencer, la cuenta puede consultar sus visitas pero no registrar nuevas.">
                <div className="flex flex-wrap gap-2">
                  <Entrada type="date" className="w-44" value={d.demo_vence} onChange={set('demo_vence')} />
                  <Boton type="button" variante="secundario" tam="sm" onClick={() => extender(7)}>+7 días</Boton>
                  <Boton type="button" variante="secundario" tam="sm" onClick={() => extender(14)}>+14 días</Boton>
                </div>
              </Campo>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Usuarios contratados" ayuda="Vacío = sin límite"><Entrada type="number" min={1} value={d.max_usuarios} onChange={set('max_usuarios')} /></Campo>
                <Campo etiqueta="Sedes contratadas" ayuda="Vacío = sin límite"><Entrada type="number" min={1} value={d.max_sedes} onChange={set('max_sedes')} /></Campo>
              </div>
            )}
            <Campo etiqueta="Notas internas (solo MyTics AI)"><AreaTexto rows={3} value={d.notas} onChange={set('notas')} placeholder="Precio acordado, fecha de facturación, contacto de soporte…" /></Campo>
            {d.plan === 'completo' && o.plan === 'demo' && <Aviso tipo="exito">Al guardar, la cuenta tendrá todas las funciones de inmediato y conserva sus visitas.</Aviso>}
            {d.estado === 'suspendida' && o.estado === 'activa' && <Aviso tipo="alerta">Al suspender, se cierran las sesiones abiertas de todos sus usuarios.</Aviso>}
            {error && <Aviso>{error}</Aviso>}
            <div className="flex justify-end gap-2">
              <Boton type="button" variante="secundario" onClick={() => alCerrar()}>Cerrar</Boton>
              <Boton cargando={enviando}>Guardar cambios</Boton>
            </div>
          </form>

          <div className="space-y-5">
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"><Users className="size-4" />Usuarios</h4>
              {clave && <div className="mb-2"><ClaveTemporal {...clave} /></div>}
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
                {o.usuarios.map((u) => (
                  <li key={u.id} className={cn('flex items-center gap-2 px-3 py-2', !u.activo && 'opacity-60')}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">{u.nombre} {!!u.superadmin && <Insignia color="azul">Plataforma</Insignia>}</p>
                      <p className="truncate text-xs text-slate-500">{u.usuario} · {NOMBRE_ROL[u.rol]}{u.sede ? ` · ${u.sede}` : ''} · {u.ultimo_acceso ? fechaHora(u.ultimo_acceso) : 'nunca entró'}</p>
                    </div>
                    {!u.superadmin && (
                      <Boton type="button" tam="sm" variante="fantasma" title="Contraseña temporal (soporte)" onClick={async () => {
                        if (!confirm(`¿Generar una contraseña temporal para ${u.usuario}? La actual dejará de funcionar.`)) return
                        try { setClave(await api.post(`/plataforma/usuarios/${u.id}/restablecer`)) } catch (e) { setError((e as Error).message) }
                      }}><KeyRound className="size-4" /></Boton>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"><UserPlus className="size-4" />Actividad reciente</h4>
              <ul className="max-h-72 space-y-1.5 overflow-y-auto text-xs">
                {o.actividad.map((a, i) => (
                  <li key={i} className="flex gap-2"><span className="w-32 shrink-0 text-slate-400">{fechaHora(a.fecha)}</span>
                    <span className="text-slate-700">{ACCIONES[a.accion] ?? a.accion}{a.usuario ? <span className="text-slate-500"> · {a.usuario}</span> : ''}</span></li>
                ))}
                {!o.actividad.length && <li className="text-slate-500">Sin actividad.</li>}
              </ul>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
