import { BarChart3, Building2, Crown, Download, Lock, QrCode, Trash2, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Funcion } from '../../shared/planes'
import { useSesion } from '../lib/sesion'

const INFO: Partial<Record<Funcion, { titulo: string; texto: string; icono: typeof Lock }>> = {
  dashboard: { titulo: 'Dashboard de indicadores', icono: BarChart3, texto: 'Visitas por día, hora, área y motivo, tiempo promedio de permanencia, visitantes frecuentes y quién está adentro ahora, con filtros y modo pantalla completa.' },
  usuarios: { titulo: 'Usuarios y perfiles', icono: Users, texto: 'Crea usuarios para recepción, seguridad y administradores de cada sede. Cada quien ve solo lo que le corresponde.' },
  catalogos: { titulo: 'Sedes, áreas y motivos', icono: Building2, texto: 'Registra varias sedes o sucursales y define tus propias áreas y motivos de visita.' },
  eliminar: { titulo: 'Depuración de datos', icono: Trash2, texto: 'Elimina registros de visitas de forma auditada, para corregir errores o atender solicitudes de los titulares de los datos.' },
  exportar: { titulo: 'Exportación a Excel', icono: Download, texto: 'Descarga las visitas con todos sus datos para tus reportes.' },
  etiquetas: { titulo: 'Etiquetas con QR', icono: QrCode, texto: 'Imprime una etiqueta para cada visitante y registra su salida escaneando el QR.' },
}

/** Lo que se muestra al entrar a una función del plan completo desde una cuenta demo. */
export default function FuncionBloqueada({ funcion }: { funcion: Funcion }) {
  const { yo } = useSesion()
  const i = INFO[funcion] ?? { titulo: 'Función del plan completo', icono: Lock, texto: '' }
  return (
    <div className="mx-auto mt-6 max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white text-center shadow-sm">
      <div className="degradado px-6 py-10 text-white">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/30"><i.icono className="size-8" /></span>
        <h1 className="mt-4 font-display text-2xl font-bold">{i.titulo}</h1>
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold uppercase tracking-wide"><Crown className="size-3.5" />Plan completo</p>
      </div>
      <div className="space-y-5 p-6">
        <p className="text-slate-600">{i.texto}</p>
        <p className="text-sm text-slate-500">Tu cuenta usa la demo gratuita, que incluye el registro de visitas. {yo?.rol === 'admin' ? 'Activa el plan completo para usar esta función.' : 'Pídele al administrador de tu cuenta que active el plan completo.'}</p>
        <Link to="/app/plan" className="degradado inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:brightness-110">
          <Crown className="size-4" />Ver el plan completo
        </Link>
      </div>
    </div>
  )
}
