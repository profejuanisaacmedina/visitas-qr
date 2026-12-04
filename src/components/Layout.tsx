import {
  Building2, ClipboardList, Crown, KeyRound, LayoutDashboard, ListChecks, Lock, LogOut, MapPin, Menu, PanelLeftClose, PanelLeftOpen,
  Sparkles, Trash2, UserCog, X, type LucideIcon,
} from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { NOMBRE_PLAN, type Funcion } from '../../shared/planes'
import { diasDemo, NOMBRE_ROL, puede, useSesion, type Rol, type Yo } from '../lib/sesion'
import { ModalCambiarClave } from '../pages/CambiarClave'
import { Marca, PorMyTics } from './Marca'
import { cn } from './ui'

/** Copyright (también en las pantallas de acceso). */
export function PieDePagina({ className }: { className?: string }) {
  return (
    <footer className={cn('text-center text-xs leading-relaxed', className)}>
      <p>© {new Date().getFullYear()} Visitas-QR · <PorMyTics /> · Panamá. Todos los derechos reservados.</p>
    </footer>
  )
}

// ------------------------------------------------------------------ Pantalla completa (Dashboard en un monitor aparte)
interface PantallaCompleta { activa: boolean; alternar: () => void }
const CtxPantalla = createContext<PantallaCompleta>({ activa: false, alternar: () => {} })
export const usePantallaCompleta = () => useContext(CtxPantalla)

function usarPantallaCompleta(): PantallaCompleta {
  const [activa, setActiva] = useState(false)
  useEffect(() => {
    const alCambiar = () => { if (!document.fullscreenElement) setActiva(false) }
    document.addEventListener('fullscreenchange', alCambiar)
    return () => document.removeEventListener('fullscreenchange', alCambiar)
  }, [])
  const alternar = useCallback(() => {
    if (activa) {
      setActiva(false)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    } else {
      setActiva(true)
      document.documentElement.requestFullscreen?.().catch(() => {})
    }
  }, [activa])
  return { activa, alternar }
}

interface Item { a: string; texto: string; icono: LucideIcon; roles: Rol[]; funcion?: Funcion; solo?: (yo: Yo) => boolean }
const SECCIONES: { titulo: string; items: Item[] }[] = [
  { titulo: 'Recepción', items: [{ a: '/app/registro', texto: 'Registro de visitas', icono: ClipboardList, roles: ['admin', 'admin_regional', 'recepcion'] }] },
  {
    titulo: 'Administración',
    items: [
      { a: '/app/panel', texto: 'Dashboard', icono: LayoutDashboard, roles: ['admin', 'admin_regional'], funcion: 'dashboard' },
      { a: '/app/usuarios', texto: 'Usuarios', icono: UserCog, roles: ['admin', 'admin_regional'], funcion: 'usuarios' },
      { a: '/app/catalogos', texto: 'Sedes, áreas y motivos', icono: ListChecks, roles: ['admin'], funcion: 'catalogos' },
      { a: '/app/eliminar-visitas', texto: 'Eliminar visitas', icono: Trash2, roles: ['admin'], funcion: 'eliminar' },
      { a: '/app/plan', texto: 'Mi plan', icono: Crown, roles: ['admin', 'admin_regional', 'recepcion'] },
    ],
  },
  {
    titulo: 'MyTics AI',
    items: [{ a: '/app/plataforma', texto: 'Plataforma', icono: Building2, roles: ['admin', 'admin_regional', 'recepcion'], solo: (yo) => yo.superadmin }],
  },
]

/** Aviso superior de la cuenta demo: días y visitas que quedan, o que terminó. */
function AvisoDemo({ yo }: { yo: Yo }) {
  if (yo.plan !== 'demo') return null
  const dias = diasDemo(yo)
  const agotada = yo.visitas_restantes === 0
  const fin = yo.demo_vencida || agotada
  return (
    <div className={cn('no-imprimir flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-sm',
      fin ? 'bg-amber-100 text-amber-950' : 'degradado text-white')}>
      <Sparkles className="size-4 shrink-0" />
      {fin ? (
        <span><b>{yo.demo_vencida ? 'Tu prueba gratuita terminó.' : 'Usaste todas las visitas de la demo.'}</b> Puedes consultar tus visitas; para seguir registrando, activa el plan completo.</span>
      ) : (
        <span>
          <b>Demo gratuita:</b> te quedan {dias} día{dias === 1 ? '' : 's'}
          {yo.visitas_restantes != null && <> y {yo.visitas_restantes} visita{yo.visitas_restantes === 1 ? '' : 's'}</>}.
        </span>
      )}
      <Link to="/app/plan" className={cn('rounded-full px-3 py-0.5 text-xs font-semibold', fin ? 'bg-amber-900 text-white' : 'bg-white text-marca-800')}>
        {yo.rol === 'admin' ? 'Obtener el plan completo' : 'Ver planes'}
      </Link>
    </div>
  )
}

export default function Layout() {
  const { yo, salir } = useSesion()
  const [abierto, setAbierto] = useState(false)
  const [cambiarClave, setCambiarClave] = useState(false)
  const [colapsado, setColapsado] = useState(() => localStorage.getItem('vqr.menu') === 'colapsado')
  useEffect(() => { localStorage.setItem('vqr.menu', colapsado ? 'colapsado' : 'abierto') }, [colapsado])
  const pantalla = usarPantallaCompleta()
  const secciones = SECCIONES
    .map((s) => ({ ...s, items: s.items.filter((i) => yo && i.roles.includes(yo.rol) && (!i.solo || i.solo(yo))) }))
    .filter((s) => s.items.length)
  const botonPie = 'flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-1.5 text-xs text-white hover:bg-white/20'

  const menu = (compacto: boolean) => (
    <nav className="flex h-full flex-col" aria-label="Menú principal">
      <Link to="/app" className={cn('flex items-center py-5', compacto ? 'justify-center px-2' : 'px-5')}>
        {compacto ? <img src="/marca/logo-claro.svg" alt="Visitas-QR" className="size-10" /> : <Marca claro />}
      </Link>
      {!compacto && yo && (
        <div className="mx-3 mb-2 rounded-lg bg-white/5 px-3 py-2">
          <p className="truncate text-sm font-semibold text-white" title={yo.organizacion}>{yo.organizacion}</p>
          <p className={cn('mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide', yo.plan === 'completo' ? 'text-cian' : 'text-amber-300')}>
            <Crown className="size-3" />{NOMBRE_PLAN[yo.plan]}
          </p>
        </div>
      )}
      <div className={cn('flex-1 space-y-5 overflow-y-auto pb-4 pt-2', compacto ? 'px-2' : 'px-3')}>
        {secciones.map((s) => (
          <div key={s.titulo}>
            {compacto ? <div className="mx-2 mb-2 border-t border-white/15" aria-hidden />
              : <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-marca-300/80">{s.titulo}</p>}
            {s.items.map((i) => {
              const bloqueado = !!i.funcion && !puede(yo, i.funcion)
              return (
                <NavLink key={i.a} to={i.a} end onClick={() => setAbierto(false)} title={compacto ? i.texto : bloqueado ? 'Incluido en el plan completo' : undefined}
                  aria-label={compacto ? i.texto : undefined}
                  className={({ isActive }) => cn('flex items-center gap-3 rounded-lg py-2 text-sm transition', compacto ? 'justify-center px-0' : 'px-3',
                    isActive ? 'bg-white/15 font-medium text-white' : 'text-marca-100 hover:bg-white/10 hover:text-white', bloqueado && 'opacity-60')}>
                  <i.icono className={cn('shrink-0', compacto ? 'size-5' : 'size-4.5')} />
                  {!compacto && <span className="flex-1">{i.texto}</span>}
                  {!compacto && bloqueado && <Lock className="size-3.5 text-amber-300" />}
                </NavLink>
              )
            })}
          </div>
        ))}
      </div>
      {compacto ? (
        <div className="space-y-2 border-t border-white/10 p-2">
          <p className="mx-auto grid size-10 place-items-center rounded-full bg-white/15 text-sm font-semibold text-white" title={yo?.nombre}>
            {(yo?.nombre ?? '?').split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()}
          </p>
          <button onClick={() => setCambiarClave(true)} className={cn(botonPie, 'w-full py-2')} title="Cambiar contraseña" aria-label="Cambiar contraseña"><KeyRound className="size-4" /></button>
          <button onClick={salir} className={cn(botonPie, 'w-full py-2')} title="Salir" aria-label="Salir"><LogOut className="size-4" /></button>
        </div>
      ) : (
        <div className="border-t border-white/10 p-4">
          <p className="truncate text-sm font-medium text-white">{yo?.nombre}</p>
          <p className="truncate text-xs text-marca-200">{yo && NOMBRE_ROL[yo.rol]}{yo?.superadmin ? ' · Plataforma' : ''}</p>
          {yo?.sede && <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-marca-200"><MapPin className="size-3 shrink-0" />{yo.sede}</p>}
          <div className="mt-3 flex gap-2">
            <button onClick={() => setCambiarClave(true)} className={botonPie}><KeyRound className="size-3.5" />Contraseña</button>
            <button onClick={salir} className={botonPie}><LogOut className="size-3.5" />Salir</button>
          </div>
        </div>
      )}
    </nav>
  )

  const oculto = pantalla.activa
  const fondoMenu = 'bg-gradient-to-b from-marca-950 via-[#0d1a5c] to-noche'
  return (
    <CtxPantalla.Provider value={pantalla}>
      <div className="flex min-h-screen">
        {!oculto && (
          <aside className={cn('no-imprimir fixed inset-y-0 left-0 hidden transition-[width] duration-200 lg:block', fondoMenu, colapsado ? 'w-[72px]' : 'w-64')}>
            {menu(colapsado)}
          </aside>
        )}
        {abierto && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => setAbierto(false)} />
            <aside className={cn('absolute inset-y-0 left-0 w-72', fondoMenu)}>
              <button onClick={() => setAbierto(false)} className="absolute right-3 top-5 rounded p-1 text-white/80 hover:bg-white/10" aria-label="Cerrar menú"><X className="size-5" /></button>
              {menu(false)}
            </aside>
          </div>
        )}
        <div className={cn('flex min-w-0 flex-1 flex-col transition-[padding] duration-200', oculto ? '' : colapsado ? 'lg:pl-[72px]' : 'lg:pl-64')}>
          {!oculto && yo && <AvisoDemo yo={yo} />}
          {!oculto && (
            <header className="no-imprimir sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur lg:px-8">
              <button onClick={() => setAbierto(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Abrir menú"><Menu className="size-5" /></button>
              <button onClick={() => setColapsado(!colapsado)} className="-ml-2 hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:block"
                title={colapsado ? 'Mostrar el menú' : 'Ocultar el menú'} aria-label={colapsado ? 'Mostrar el menú' : 'Ocultar el menú'} aria-expanded={!colapsado}>
                {colapsado ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
              </button>
              <span className="lg:hidden"><Marca tam="sm" /></span>
              <p className="hidden truncate font-display text-lg font-semibold text-slate-800 lg:block">{yo?.organizacion}</p>
              <div className="ml-auto hidden text-right text-sm sm:block">
                <p className="font-medium text-slate-800">{yo?.nombre}</p>
                <p className="text-xs text-slate-500">{yo && NOMBRE_ROL[yo.rol]}{yo?.sede ? ` · ${yo.sede}` : ''}</p>
              </div>
            </header>
          )}
          <main className={cn('flex-1', oculto ? 'p-4 lg:p-6' : 'p-4 lg:p-8')}><Outlet /></main>
          {!oculto && <PieDePagina className="no-imprimir border-t border-slate-200 px-4 py-5 text-slate-500 lg:px-8" />}
        </div>
        {cambiarClave && <ModalCambiarClave alCerrar={() => setCambiarClave(false)} />}
      </div>
    </CtxPantalla.Provider>
  )
}
