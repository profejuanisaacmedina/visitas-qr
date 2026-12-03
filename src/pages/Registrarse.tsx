import { CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEMO } from '../../shared/planes'
import { Turnstile, type TurnstileHandle } from '../components/Turnstile'
import { api } from '../lib/api'
import { useSesion } from '../lib/sesion'
import { botonPrincipal, CampoLinea, DisenoAcceso, ErrorTexto } from './Entrar'

/** Alta de una cuenta demo: crea la organización y su administrador, y entra directo al registro de visitas. */
export default function Registrarse() {
  const { yo, recargar } = useSesion()
  const navegar = useNavigate()
  const [d, setD] = useState({ nombre: '', correo: '', organizacion: '', telefono: '', clave: '', website: '' })
  const [acepta, setAcepta] = useState(false)
  const [ver, setVer] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const turnstile = useRef<TurnstileHandle>(null)
  const [botFallo, setBotFallo] = useState(false)
  useEffect(() => { if (yo) navegar('/app', { replace: true }) }, [yo, navegar])
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!acepta) return setError('Debes aceptar los términos del servicio y la política de privacidad.')
    setEnviando(true); setError('')
    try {
      // El reto de Cloudflare se resuelve al enviar; el servidor valida el token con siteverify.
      // Si el widget no cargó, se envía sin token y el servidor decide (lo exige si Turnstile está activo).
      const turnstileToken = !botFallo && turnstile.current ? await turnstile.current.getToken() : undefined
      await api.post('/cuenta/registrarse', { ...d, acepta, turnstileToken })
      await recargar()
      navegar('/app/registro', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally { setEnviando(false) }
  }

  return (
    <DisenoAcceso titulo={<>Prueba gratis <span className="texto-degradado">{DEMO.dias} días</span></>}>
      <form onSubmit={enviar}>
        <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Crea tu cuenta</h2>
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          {[`Registra hasta ${DEMO.maxVisitas} visitas durante ${DEMO.dias} días`, 'Escaneo de cédula, licencia y pasaporte incluido', 'Sin tarjeta de crédito'].map((t) => (
            <li key={t} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600" />{t}</li>
          ))}
        </ul>
        <div className="mt-7 space-y-4">
          <CampoLinea etiqueta="Tu nombre completo" autoComplete="name" required value={d.nombre} onChange={set('nombre')} />
          <CampoLinea etiqueta="Empresa o institución" autoComplete="organization" required value={d.organizacion} onChange={set('organizacion')} />
          <CampoLinea etiqueta="Correo (será tu usuario)" type="email" autoComplete="email" required value={d.correo} onChange={set('correo')} autoCapitalize="none" />
          <CampoLinea etiqueta="Teléfono o WhatsApp (opcional)" type="tel" autoComplete="tel" value={d.telefono} onChange={set('telefono')} />
          <div className="relative">
            <CampoLinea etiqueta="Contraseña (10+ caracteres, letras y números)" type={ver ? 'text' : 'password'} autoComplete="new-password" required
              value={d.clave} onChange={set('clave')} />
            <button type="button" onClick={() => setVer(!ver)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-slate-700"
              aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button>
          </div>
          {/* Campo trampa para bots: oculto para las personas */}
          <div className="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true">
            <label>Sitio web<input tabIndex={-1} autoComplete="off" value={d.website} onChange={set('website')} /></label>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-600">
            <input type="checkbox" className="mt-0.5 size-4 accent-marca-700" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
            <span>
              Acepto los <a href="https://mytics-ai.com/terminos" target="_blank" rel="noopener noreferrer" className="font-medium text-marca-700 hover:underline">términos del servicio</a> y
              la <a href="https://mytics-ai.com/privacidad" target="_blank" rel="noopener noreferrer" className="font-medium text-marca-700 hover:underline">política de privacidad</a>,
              y confirmo que mi organización informará a sus visitantes del tratamiento de sus datos (Ley 81 de 2019).
            </span>
          </label>
          <Turnstile ref={turnstile} action="registro" onError={() => setBotFallo(true)} theme="light" />
        </div>
        <div className="mt-6 space-y-3">
          {error && <ErrorTexto>{error}</ErrorTexto>}
          <button className={botonPrincipal} disabled={enviando}>{enviando && <Loader2 className="size-4 animate-spin" />}Crear mi cuenta gratis</button>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          ¿Ya tienes cuenta? <Link to="/entrar" className="font-semibold text-marca-700 hover:underline">Entra aquí</Link>
        </p>
      </form>
    </DisenoAcceso>
  )
}
