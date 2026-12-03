import { BarChart3, Eye, EyeOff, Loader2, ScanLine, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Marca, PorMyTics } from '../components/Marca'
import { api } from '../lib/api'
import { useSesion } from '../lib/sesion'

/** Diseño de las pantallas de acceso: panel de bienvenida con la marca + panel del formulario. */
export function DisenoAcceso({ children, titulo = 'Registra a cada visitante en segundos' }: { children: ReactNode; titulo?: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-white">
      <aside className="rejilla relative hidden w-[52%] shrink-0 overflow-hidden bg-noche text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-cian/20 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-48 -right-32 size-[36rem] rounded-full bg-violeta/25 blur-3xl" aria-hidden />
        <div className="relative px-14 pt-10 xl:px-20"><Link to="/"><Marca claro tam="lg" /></Link></div>
        <div className="relative flex flex-1 flex-col justify-center px-14 xl:px-20">
          <h1 className="font-display text-5xl font-bold leading-[1.1] tracking-tight xl:text-6xl">{titulo}</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-marca-100">
            Escanea la cédula, la licencia de conducir o el pasaporte, toma la foto y listo. Sabe en todo momento quién está en tus instalaciones.
          </p>
          <ul className="mt-10 grid max-w-lg gap-3 text-[15px] text-white/90">
            {([[ScanLine, 'Lectura de cédula panameña, licencia y pasaporte'], [BarChart3, 'Dashboard con indicadores en tiempo real'],
              [ShieldCheck, 'Datos protegidos en la nube, con acceso por perfiles']] as const).map(([Icono, t]) => (
              <li key={t} className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-white/10 ring-1 ring-white/15"><Icono className="size-5 text-cian" /></span>{t}</li>
            ))}
          </ul>
        </div>
        <div className="relative px-14 pb-10 text-sm text-marca-200/80 xl:px-20">
          <p>© {new Date().getFullYear()} Visitas-QR · <PorMyTics className="text-white/90" /></p>
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-1 flex-col bg-white">
        <div className="relative flex flex-1 flex-col px-6 py-8 sm:px-12 lg:px-12 xl:px-16">
          <div className="flex items-center justify-between lg:justify-end">
            <Link to="/" className="lg:hidden"><Marca /></Link>
            <Link to="/" className="text-sm font-medium text-slate-500 hover:text-marca-700">← Volver al sitio</Link>
          </div>
          <div className="flex flex-1 items-center py-8">
            <div className="w-full max-w-md">{children}</div>
          </div>
          <p className="text-center text-xs text-slate-500 lg:hidden">© {new Date().getFullYear()} Visitas-QR · <PorMyTics /></p>
        </div>
      </main>
    </div>
  )
}

/** Campo con fondo gris claro y línea inferior. */
export function CampoLinea({ etiqueta, ...p }: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string }) {
  return (
    <label className="block">
      <span className="sr-only">{etiqueta}</span>
      <input {...p} placeholder={p.placeholder ?? etiqueta}
        className="w-full rounded-t-md border-0 border-b-2 border-slate-300 bg-slate-50/90 px-3 py-3.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-marca-600 focus:bg-white focus:outline-none" />
    </label>
  )
}

export const botonPrincipal = 'degradado flex w-full items-center justify-center gap-2 rounded-lg py-3.5 text-sm font-semibold text-white shadow-md shadow-marca-700/20 transition hover:brightness-110 disabled:opacity-60'
export const ErrorTexto = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{children}</p>

export default function Entrar() {
  const { yo, recargar } = useSesion()
  const navegar = useNavigate()
  const [usuario, setUsuario] = useState(() => localStorage.getItem('vqr.usuario') || '')
  const [clave, setClave] = useState('')
  const [ver, setVer] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (yo) navegar('/app', { replace: true }) }, [yo, navegar])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true); setError('')
    try {
      await api.post('/auth/entrar', { usuario, clave })
      localStorage.setItem('vqr.usuario', usuario.trim())
      await recargar()
    } catch (err) { setError((err as Error).message); setClave('') }
    finally { setEnviando(false) }
  }

  return (
    <DisenoAcceso>
      <form onSubmit={enviar}>
        <h2 className="font-display text-4xl font-bold tracking-tight text-slate-900">¡Bienvenido!</h2>
        <p className="mt-3 text-[15px] text-slate-500">Entra con tu correo o el usuario que te asignó el administrador de tu cuenta.</p>
        <div className="mt-10 space-y-5">
          <CampoLinea etiqueta="Correo o usuario" autoComplete="username" required autoFocus={!usuario} value={usuario}
            onChange={(e) => setUsuario(e.target.value)} autoCapitalize="none" spellCheck={false} />
          <div className="relative">
            <CampoLinea etiqueta="Contraseña" type={ver ? 'text' : 'password'} autoComplete="current-password" required autoFocus={!!usuario}
              value={clave} onChange={(e) => setClave(e.target.value)} />
            <button type="button" onClick={() => setVer(!ver)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-slate-700"
              aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button>
          </div>
        </div>
        <div className="mt-8 space-y-3">
          {error && <ErrorTexto>{error}</ErrorTexto>}
          <button className={botonPrincipal} disabled={enviando}>{enviando && <Loader2 className="size-4 animate-spin" />}Entrar</button>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          ¿Aún no tienes cuenta? <Link to="/registrarse" className="font-semibold text-marca-700 hover:underline">Prueba gratis</Link>
        </p>
        <p className="mt-3 text-center text-xs text-slate-400">¿Olvidaste tu contraseña? Pídele una nueva al administrador de tu cuenta o escríbenos a contacto@mytics-ai.com.</p>
      </form>
    </DisenoAcceso>
  )
}
