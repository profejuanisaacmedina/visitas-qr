import { Building2, CalendarClock, CheckCircle2, ClipboardList, Crown, Send, Server, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { COMPARATIVA, NOMBRE_PLAN, type Plan } from '../../shared/planes'
import { ValorPlan } from '../components/ValorPlan'
import { AreaTexto, Aviso, Boton, Campo, Cargando, cn, Encabezado, Entrada, Tarjeta } from '../components/ui'
import { api } from '../lib/api'
import { fechaCorta, numero } from '../lib/formato'
import { diasDemo, useSesion } from '../lib/sesion'

interface Resumen {
  id: number; nombre: string; plan: Plan; estado: string; demo_vence: string | null; plan_desde: string | null
  max_usuarios: number | null; max_sedes: number | null; telefono: string | null; solicitud_plan: string | null; creada: string
  visitas: number; visitas_mes: number; usuarios: number; sedes: number; visitas_restantes: number | null
  demo: { dias: number; maxVisitas: number; diasHistorial: number }
}


export default function MiPlan() {
  const { yo, recargar } = useSesion()
  const [r, setR] = useState<Resumen | null>(null)
  const cargar = () => api.get<Resumen>('/cuenta/plan').then(setR)
  useEffect(() => { cargar() }, [])
  if (!r || !yo) return <Cargando />
  const demo = r.plan === 'demo'
  const dias = diasDemo(r)

  return (
    <>
      <Encabezado titulo="Mi plan" descripcion={`${r.nombre} · cliente desde ${fechaCorta(r.creada)}`} />
      {r.estado === 'suspendida' && <div className="mb-4"><Aviso tipo="error">La cuenta está suspendida. Escríbenos a contacto@mytics-ai.com para reactivarla.</Aviso></div>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Indicador icono={Crown} titulo="Plan actual" valor={NOMBRE_PLAN[r.plan]}
          detalle={demo ? (yo.demo_vencida ? `Venció el ${fechaCorta(r.demo_vence!)}` : `Vence el ${fechaCorta(r.demo_vence!)} · ${dias} día${dias === 1 ? '' : 's'}`) : r.plan_desde ? `Desde el ${fechaCorta(r.plan_desde)}` : 'Activo'}
          resaltado={!demo} />
        <Indicador icono={ClipboardList} titulo="Visitas registradas" valor={numero(r.visitas)}
          detalle={demo ? `${numero(r.visitas_restantes ?? 0)} disponibles de ${r.demo.maxVisitas}` : `${numero(r.visitas_mes)} este mes`}
          barra={demo ? r.visitas / r.demo.maxVisitas : undefined} />
        <Indicador icono={Users} titulo="Usuarios activos" valor={numero(r.usuarios)} detalle={demo ? 'La demo incluye 1 usuario' : r.max_usuarios ? `De ${r.max_usuarios} contratados` : 'Sin límite'} />
        <Indicador icono={Building2} titulo="Sedes activas" valor={numero(r.sedes)} detalle={demo ? 'La demo incluye 1 sede' : r.max_sedes ? `De ${r.max_sedes} contratadas` : 'Sin límite'} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Tarjeta titulo="Qué incluye cada plan" sinRelleno>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left">
                  <th className="px-5 py-3 font-medium text-slate-500">Función</th>
                  <th className={cn('w-36 px-3 py-3 text-center', demo && 'bg-slate-50')}>Demo{demo && <span className="block text-[11px] font-normal text-slate-500">tu plan</span>}</th>
                  <th className={cn('w-36 px-3 py-3 text-center text-marca-800', !demo && 'bg-marca-50')}>Completo{!demo && <span className="block text-[11px] font-normal text-marca-600">tu plan</span>}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARATIVA.filter((f) => !f.soloLocal).map((f) => (
                  <tr key={f.texto}>
                    <td className="px-5 py-2.5 text-slate-700">{f.texto}</td>
                    <td className={cn('px-3 py-2.5 text-center', demo && 'bg-slate-50/70')}><ValorPlan v={f.demo} /></td>
                    <td className={cn('px-3 py-2.5 text-center', !demo && 'bg-marca-50/60')}><ValorPlan v={f.completo} destacado /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>

        <div className="space-y-6">
          {demo && (yo.rol === 'admin'
            ? <SolicitarPlan resumen={r} alEnviar={() => { cargar(); recargar() }} />
            : <Aviso tipo="info">Para activar el plan completo, pídeselo al administrador de tu cuenta.</Aviso>)}
          {!demo && (
            <Tarjeta titulo={<span className="inline-flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600" />Tienes el plan completo</span>}>
              <p className="text-sm text-slate-600">Todas las funciones están activas. Para ampliar usuarios o sedes, o para soporte, escríbenos a{' '}
                <a className="font-medium text-marca-700 hover:underline" href="mailto:contacto@mytics-ai.com">contacto@mytics-ai.com</a> o por{' '}
                <a className="font-medium text-marca-700 hover:underline" href="https://wa.me/50761864439" target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
            </Tarjeta>
          )}
          <Tarjeta titulo={<span className="inline-flex items-center gap-2"><Server className="size-4 text-marca-700" />Instalación local</span>}>
            <p className="text-sm text-slate-600">¿Necesitas que tu personal entre con su cuenta de Windows (Directorio Activo) o imprimir automáticamente
              etiquetas con QR en una Impresora de Etiquetas? Esas funciones están disponibles en la instalación de Visitas-QR en tus propios servidores.
              Escríbenos a <a className="font-medium text-marca-700 hover:underline" href="mailto:contacto@mytics-ai.com?subject=Visitas-QR%20-%20Instalaci%C3%B3n%20local">contacto@mytics-ai.com</a>.</p>
          </Tarjeta>
          {yo.rol === 'admin' && <DatosOrganizacion resumen={r} alGuardar={() => { cargar(); recargar() }} />}
        </div>
      </div>
    </>
  )
}

function Indicador({ icono: Icono, titulo, valor, detalle, resaltado, barra }:
  { icono: typeof Crown; titulo: string; valor: string; detalle: string; resaltado?: boolean; barra?: number }) {
  return (
    <div className={cn('rounded-xl border p-5 shadow-sm', resaltado ? 'degradado border-transparent text-white' : 'border-slate-200 bg-white')}>
      <p className={cn('flex items-center gap-2 text-sm', resaltado ? 'text-white/85' : 'text-slate-500')}><Icono className="size-4" />{titulo}</p>
      <p className={cn('mt-1 font-display text-2xl font-bold', resaltado ? 'text-white' : 'text-slate-900')}>{valor}</p>
      <p className={cn('mt-0.5 text-xs', resaltado ? 'text-white/80' : 'text-slate-500')}>{detalle}</p>
      {barra !== undefined && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className={cn('h-full rounded-full', barra >= 0.9 ? 'bg-amber-500' : 'bg-marca-600')} style={{ width: `${Math.min(100, barra * 100)}%` }} />
        </div>
      )}
    </div>
  )
}

function SolicitarPlan({ resumen, alEnviar }: { resumen: Resumen; alEnviar: () => void }) {
  const [d, setD] = useState({ telefono: resumen.telefono ?? '', usuarios: '', sedes: '', mensaje: '' })
  const [estado, setEstado] = useState<'' | 'enviando' | 'listo'>(resumen.solicitud_plan ? 'listo' : '')
  const [error, setError] = useState('')
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })
  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEstado('enviando'); setError('')
    try {
      await api.post('/cuenta/plan/solicitar', { telefono: d.telefono, usuarios: d.usuarios || null, sedes: d.sedes || null, mensaje: d.mensaje })
      setEstado('listo'); alEnviar()
    } catch (err) { setError((err as Error).message); setEstado('') }
  }
  return (
    <Tarjeta titulo={<span className="inline-flex items-center gap-2"><Crown className="size-4 text-marca-700" />Activa el plan completo</span>}>
      {estado === 'listo' ? (
        <div className="space-y-3 text-sm text-slate-600">
          <p className="flex items-center gap-2 font-medium text-emerald-700"><CheckCircle2 className="size-5" />Recibimos tu solicitud{resumen.solicitud_plan ? ` (${fechaCorta(resumen.solicitud_plan)})` : ''}.</p>
          <p>Te contactaremos muy pronto con la propuesta para {resumen.nombre}. En cuanto se active el plan, verás todas las funciones sin hacer nada más: tus visitas de la demo se conservan.</p>
          <Boton variante="secundario" tam="sm" onClick={() => setEstado('')}>Enviar otra solicitud</Boton>
        </div>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          <p className="text-sm text-slate-600">Cuéntanos qué necesitas y te enviamos la propuesta. Tus datos y visitas de la demo se conservan.</p>
          <Campo etiqueta="Teléfono o WhatsApp"><Entrada type="tel" value={d.telefono} onChange={set('telefono')} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Usuarios"><Entrada type="number" min={1} value={d.usuarios} onChange={set('usuarios')} placeholder="Ej.: 5" /></Campo>
            <Campo etiqueta="Sedes o sucursales"><Entrada type="number" min={1} value={d.sedes} onChange={set('sedes')} placeholder="Ej.: 2" /></Campo>
          </div>
          <Campo etiqueta="Comentarios (opcional)"><AreaTexto rows={3} value={d.mensaje} onChange={set('mensaje')} placeholder="¿Cuántas visitas reciben al día? ¿Cuántas sedes tienen?" /></Campo>
          {error && <Aviso>{error}</Aviso>}
          <Boton cargando={estado === 'enviando'} className="w-full"><Send className="size-4" />Solicitar el plan completo</Boton>
        </form>
      )}
    </Tarjeta>
  )
}

function DatosOrganizacion({ resumen, alGuardar }: { resumen: Resumen; alGuardar: () => void }) {
  const [d, setD] = useState({ nombre: resumen.nombre, telefono: resumen.telefono ?? '' })
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  async function guardar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true); setMsg(null)
    try { await api.put('/cuenta/plan/organizacion', d); setMsg({ ok: true, t: 'Datos guardados.' }); alGuardar() }
    catch (err) { setMsg({ ok: false, t: (err as Error).message }) }
    finally { setEnviando(false) }
  }
  return (
    <Tarjeta titulo={<span className="inline-flex items-center gap-2"><CalendarClock className="size-4 text-marca-700" />Datos de la organización</span>}>
      <form onSubmit={guardar} className="space-y-4">
        <Campo etiqueta="Nombre de la empresa o institución" requerido><Entrada required value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} /></Campo>
        <Campo etiqueta="Teléfono de contacto"><Entrada type="tel" value={d.telefono} onChange={(e) => setD({ ...d, telefono: e.target.value })} /></Campo>
        {msg && <Aviso tipo={msg.ok ? 'exito' : 'error'}>{msg.t}</Aviso>}
        <Boton variante="secundario" cargando={enviando}>Guardar</Boton>
      </form>
    </Tarjeta>
  )
}
