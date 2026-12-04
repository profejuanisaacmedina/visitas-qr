import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEMO } from '../../shared/planes'
import { Turnstile, type TurnstileHandle } from '../components/Turnstile'
import { api } from '../lib/api'
import { useSesion } from '../lib/sesion'
import { botonPrincipal, CampoLinea, DisenoAcceso, ErrorTexto } from './Entrar'

/** Segundos de espera entre un código y el siguiente (el servidor también lo controla). */
const ESPERA_REENVIO = 60

/**
 * Alta de una cuenta demo en dos pasos:
 * 1) datos de la cuenta → el servidor envía un código de 6 dígitos al correo;
 * 2) el código → se crean la organización y su administrador, y entra directo al registro de visitas.
 */
export default function Registrarse() {
  const { yo, recargar } = useSesion()
  const navegar = useNavigate()
  const [d, setD] = useState({ nombre: '', correo: '', organizacion: '', telefono: '', clave: '', website: '' })
  const [acepta, setAcepta] = useState(false)
  const [ver, setVer] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [verificacion, setVerificacion] = useState<{ correo: string; minutos: number } | null>(null)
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
      const r = await api.post<{ correo: string; minutos: number }>('/cuenta/registrarse', { ...d, acepta, turnstileToken })
      setVerificacion({ correo: r.correo, minutos: r.minutos })
    } catch (err) {
      setError((err as Error).message)
    } finally { setEnviando(false) }
  }

  if (verificacion) {
    return (
      <DisenoAcceso titulo={<>Prueba gratis <span className="texto-degradado">{DEMO.dias} días</span></>}>
        <VerificarCorreo {...verificacion}
          alVolver={() => { setVerificacion(null); setError('') }}
          alVerificar={async () => { await recargar(); navegar('/app/registro', { replace: true }) }} />
      </DisenoAcceso>
    )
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
          <button className={botonPrincipal} disabled={enviando}>{enviando && <Loader2 className="size-4 animate-spin" />}Continuar</button>
          <p className="text-center text-xs text-slate-500">Te enviaremos un código a tu correo para confirmar que es tuyo.</p>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          ¿Ya tienes cuenta? <Link to="/entrar" className="font-semibold text-marca-700 hover:underline">Entra aquí</Link>
        </p>
      </form>
    </DisenoAcceso>
  )
}

/** Paso 2: el código de 6 dígitos que llegó al correo. */
function VerificarCorreo({ correo, minutos, alVolver, alVerificar }:
  { correo: string; minutos: number; alVolver: () => void; alVerificar: () => Promise<void> }) {
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [reenviando, setReenviando] = useState(false)
  const [espera, setEspera] = useState(ESPERA_REENVIO)
  const entrada = useRef<HTMLInputElement>(null)
  useEffect(() => { entrada.current?.focus() }, [])
  useEffect(() => {
    if (espera <= 0) return
    const t = setTimeout(() => setEspera(espera - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  async function verificar(e?: FormEvent) {
    e?.preventDefault()
    if (!/^\d{6}$/.test(codigo)) return setError('Escribe los 6 dígitos del código.')
    setEnviando(true); setError(''); setAviso('')
    try {
      await api.post('/cuenta/registrarse/verificar', { correo, codigo })
      await alVerificar()
    } catch (err) {
      setError((err as Error).message); setCodigo(''); entrada.current?.focus()
    } finally { setEnviando(false) }
  }

  async function reenviar() {
    setReenviando(true); setError(''); setAviso('')
    try {
      await api.post('/cuenta/registrarse/reenviar', { correo })
      setAviso('Te enviamos un código nuevo. El anterior ya no sirve.')
      setEspera(ESPERA_REENVIO); setCodigo(''); entrada.current?.focus()
    } catch (err) {
      setError((err as Error).message)
    } finally { setReenviando(false) }
  }

  return (
    <form onSubmit={verificar}>
      <span className="grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><MailCheck className="size-7" /></span>
      <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Revisa tu correo</h2>
      <p className="mt-3 text-[15px] text-slate-600">
        Enviamos un código de 6 dígitos a <b className="break-all text-slate-900">{correo}</b>. Escríbelo aquí para crear tu cuenta.
        Vence en {minutos} minutos.
      </p>
      <label className="mt-7 block">
        <span className="sr-only">Código de verificación</span>
        <input ref={entrada} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required
          value={codigo} placeholder="000000"
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 6)
            setCodigo(v)
          }}
          className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-4 text-center font-mono text-3xl font-bold tracking-[0.5em] text-slate-900 placeholder:text-slate-300 focus:border-marca-600 focus:bg-white focus:outline-none" />
      </label>
      <div className="mt-5 space-y-3">
        {error && <ErrorTexto>{error}</ErrorTexto>}
        {aviso && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{aviso}</p>}
        <button className={botonPrincipal} disabled={enviando || codigo.length !== 6}>{enviando && <Loader2 className="size-4 animate-spin" />}Verificar y crear mi cuenta</button>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button type="button" onClick={alVolver} className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="size-4" />Cambiar el correo
        </button>
        <button type="button" onClick={reenviar} disabled={espera > 0 || reenviando}
          className="font-semibold text-marca-700 hover:underline disabled:cursor-default disabled:font-medium disabled:text-slate-400 disabled:no-underline">
          {reenviando ? 'Enviando…' : espera > 0 ? `Reenviar código en ${espera} s` : 'Reenviar código'}
        </button>
      </div>
      <p className="mt-6 text-xs text-slate-500">¿No te llega? Revisa la carpeta de spam o de promociones. Si el correo está mal escrito, cámbialo.</p>
    </form>
  )
}
