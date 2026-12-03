import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Funcion, Plan } from '../../shared/planes'
import { api } from './api'

export type Rol = 'admin' | 'admin_regional' | 'recepcion'
export interface Yo {
  id: number
  org_id: number
  usuario: string
  nombre: string
  correo: string | null
  rol: Rol
  superadmin: boolean
  debe_cambiar: number
  sede_id: number | null
  sede: string | null
  organizacion: string
  plan: Plan
  estado: 'activa' | 'suspendida'
  demo_vence: string | null
  demo_vencida: boolean
  funciones: Funcion[]
  visitas_restantes: number | null
}

interface Ctx { yo: Yo | null; cargando: boolean; recargar: () => Promise<void>; salir: () => Promise<void> }
const SesionCtx = createContext<Ctx>(null!)

export function SesionProvider({ children }: { children: ReactNode }) {
  const [yo, setYo] = useState<Yo | null>(null)
  const [cargando, setCargando] = useState(true)
  const recargar = useCallback(async () => {
    try { setYo(await api.get<Yo>('/auth/yo')) } catch { setYo(null) } finally { setCargando(false) }
  }, [])
  useEffect(() => {
    recargar()
    const fin = () => setYo(null)
    window.addEventListener('visitas:sesion-terminada', fin)
    return () => window.removeEventListener('visitas:sesion-terminada', fin)
  }, [recargar])
  const salir = useCallback(async () => { await api.post('/auth/salir').catch(() => {}); setYo(null) }, [])
  return <SesionCtx.Provider value={{ yo, cargando, recargar, salir }}>{children}</SesionCtx.Provider>
}

export const useSesion = () => useContext(SesionCtx)

export const NOMBRE_ROL: Record<Rol, string> = { admin: 'Administrador general', admin_regional: 'Administrador de sede', recepcion: 'Registro de visitas' }
/** Administrador general o de sede (Dashboard y Usuarios). */
export const esAdministrador = (rol?: Rol) => rol === 'admin' || rol === 'admin_regional'
export const puede = (yo: Yo | null, f: Funcion) => !!yo?.funciones.includes(f)

/** Días que le quedan a la demo (0 si venció). */
export function diasDemo(yo: Pick<Yo, 'demo_vence'>) {
  if (!yo.demo_vence) return 0
  const fin = new Date(`${yo.demo_vence.replace(' ', 'T')}-05:00`).getTime()
  return Math.max(0, Math.ceil((fin - Date.now()) / 86_400_000))
}
