import { ArrowRight, CheckCircle2, Loader2, Mail, MapPin, MessageCircle } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Turnstile, type TurnstileHandle } from '../components/Turnstile'
import { cn } from '../components/ui'
import { CONTACTO, MODALIDADES, type Modalidad } from './datos'

const campo = 'w-full rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-[15px] text-white placeholder:text-marca-200/50 focus:border-cian focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-cian/25'

/** Formulario de contacto: llega al CRM de MyTics AI (admin.mytics-ai.com) como prospecto de Visitas-QR. */
export default function Contacto() {
  const [f, setF] = useState({ name: '', email: '', org: '', phone: '', message: '', website: '', modalidad: '' as Modalidad | '' })
  // Los botones «Solicitar propuesta» de la landing eligen la modalidad
  useEffect(() => {
    const f = (e: Event) => setF((x) => ({ ...x, modalidad: (e as CustomEvent<Modalidad>).detail }))
    window.addEventListener('vqr:modalidad', f)
    return () => window.removeEventListener('vqr:modalidad', f)
  }, [])
  const [estado, setEstado] = useState<'' | 'enviando' | 'enviado' | 'correo' | 'error'>('')
  const [error, setError] = useState('')
  const turnstile = useRef<TurnstileHandle>(null)
  const [botFallo, setBotFallo] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  /** Respaldo: abre la aplicación de correo con el mensaje listo. */
  const abrirCorreo = () => {
    const modalidad = MODALIDADES.find((m) => m.id === f.modalidad)?.texto
    const cuerpo = [`Nombre: ${f.name}`, `Correo: ${f.email}`, f.org && `Organización: ${f.org}`, f.phone && `Teléfono: ${f.phone}`, modalidad && `Modalidad: ${modalidad}`, '', f.message].filter((x) => x !== '').join('\n')
    window.location.href = `mailto:${CONTACTO.correo}?subject=${encodeURIComponent(`[Visitas-QR] ${f.org || f.name}`)}&body=${encodeURIComponent(cuerpo)}`
    setEstado('correo')
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    // Si la verificación no carga (bloqueador, sin conexión…), se usa la aplicación de correo
    if (botFallo || !turnstile.current) return abrirCorreo()
    setEstado('enviando'); setError('')
    // El reto de Cloudflare se resuelve al enviar; el CRM valida el token con siteverify
    let token: string
    try { token = await turnstile.current.getToken() } catch (err) { setEstado('error'); setError((err as Error).message); return }
    try {
      const r = await fetch('/api/contacto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, turnstileToken: token }) })
      const j = await r.json().catch(() => null)
      if (r.ok && j?.ok) { setEstado('enviado'); setF((x) => ({ ...x, message: '' })); return }
      if (j?.error && r.status < 500) { setEstado('error'); setError(j.error); return }
      abrirCorreo()
    } catch { abrirCorreo() }
  }

  return (
    <section id="contacto" className="rejilla relative overflow-hidden bg-noche py-20 text-white sm:py-28">
      <div className="pointer-events-none absolute -left-32 top-10 size-[28rem] rounded-full bg-cian/15 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-40 right-0 size-[32rem] rounded-full bg-violeta/20 blur-3xl" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-cian">Contacto</p>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">Hablemos de tu recepción</h2>
          <p className="mt-5 text-lg leading-relaxed text-marca-100">
            ¿Varias sedes, muchos visitantes al día o prefieres instalarlo en tus servidores con Directorio Activo y etiquetas impresas? Cuéntanos cómo trabajan y te preparamos una propuesta y una demostración para tu equipo.
          </p>
          <ul className="mt-8 space-y-4 text-marca-100">
            <li className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-white/10"><Mail className="size-5 text-cian" /></span>
              <a href={`mailto:${CONTACTO.correo}`} className="hover:text-white hover:underline">{CONTACTO.correo}</a></li>
            <li className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-white/10"><MessageCircle className="size-5 text-cian" /></span>
              <a href={`https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent('Hola, me interesa Visitas-QR para registrar a los visitantes de mi organización.')}`}
                target="_blank" rel="noopener noreferrer" className="hover:text-white hover:underline">WhatsApp {CONTACTO.whatsappVisible}</a></li>
            <li className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-white/10"><MapPin className="size-5 text-cian" /></span>Panamá</li>
          </ul>
        </div>

        <form onSubmit={enviar} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl backdrop-blur sm:p-8">
          {estado === 'enviado' ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
              <CheckCircle2 className="size-14 text-emerald-400" />
              <h3 className="mt-4 font-display text-2xl font-bold">¡Gracias! Recibimos tu mensaje</h3>
              <p className="mt-2 max-w-sm text-marca-100">Te responderemos muy pronto. Mientras tanto, puedes crear tu cuenta y probar Visitas-QR gratis.</p>
              <a href="/registrarse" className="degradado mt-6 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold">Probar gratis <ArrowRight className="size-4" /></a>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block"><span className="mb-1.5 block text-sm font-medium text-marca-100">Nombre</span>
                  <input required autoComplete="name" className={campo} value={f.name} onChange={set('name')} /></label>
                <label className="block"><span className="mb-1.5 block text-sm font-medium text-marca-100">Correo</span>
                  <input required type="email" autoComplete="email" className={campo} value={f.email} onChange={set('email')} /></label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block"><span className="mb-1.5 block text-sm font-medium text-marca-100">Empresa o institución</span>
                  <input autoComplete="organization" className={campo} value={f.org} onChange={set('org')} /></label>
                <label className="block"><span className="mb-1.5 block text-sm font-medium text-marca-100">Teléfono (opcional)</span>
                  <input type="tel" autoComplete="tel" className={campo} value={f.phone} onChange={set('phone')} /></label>
              </div>
              <fieldset>
                <legend className="mb-1.5 block text-sm font-medium text-marca-100">¿Qué modalidad te interesa?</legend>
                <div className="flex flex-wrap gap-2">
                  {MODALIDADES.map((m) => (
                    <label key={m.id} className={cn('cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition',
                      f.modalidad === m.id ? 'border-cian bg-cian/15 font-semibold text-white' : 'border-white/15 bg-white/5 text-marca-100 hover:border-white/30')}>
                      <input type="radio" name="modalidad" value={m.id} className="sr-only" checked={f.modalidad === m.id}
                        onChange={() => setF({ ...f, modalidad: m.id })} />{m.texto}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-marca-100">¿Qué necesitas?</span>
                <textarea required rows={4} className={campo} value={f.message} onChange={set('message')}
                  placeholder="Ej.: Tenemos 2 sedes y recibimos unas 80 visitas al día. Queremos una demostración." /></label>
              {/* Campo trampa para bots: oculto para las personas */}
              <div className="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true">
                <label>Sitio web<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></label>
              </div>
              <Turnstile ref={turnstile} action="contacto" theme="dark" onError={() => setBotFallo(true)} />
              <button disabled={estado === 'enviando'} className="degradado flex w-full items-center justify-center gap-2 rounded-lg py-3 font-semibold shadow-lg shadow-marca-700/30 transition hover:brightness-110 disabled:opacity-60">
                {estado === 'enviando' ? <><Loader2 className="size-4 animate-spin" />Enviando…</> : <>Enviar mensaje <ArrowRight className="size-4" /></>}
              </button>
              <p role="status" className={estado === 'error' ? 'rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200' : 'text-xs text-marca-200/70'}>
                {estado === 'error' ? error : estado === 'correo' ? 'Se abrió tu aplicación de correo con el mensaje listo para enviar.'
                  : <>Usaremos tus datos solo para responderte. <a href="https://mytics-ai.com/privacidad" className="underline hover:text-white">Política de privacidad</a></>}
              </p>
            </div>
          )}
        </form>
      </div>
    </section>
  )
}
