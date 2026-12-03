// Widget de Cloudflare Turnstile (verificación contra bots).
// Carga el script de Cloudflare una sola vez y muestra el reto; entrega el token con onToken.
// Cada token sirve una sola vez: cambia `resetKey` después de cada envío para pedir uno nuevo.
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let cargando: Promise<TurnstileApi> | null = null
function cargarTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  cargando ??= new Promise((ok, mal) => {
    const s = document.createElement('script')
    s.src = SCRIPT_URL
    s.async = true
    s.onload = () => (window.turnstile ? ok(window.turnstile) : mal(new Error('Turnstile no disponible')))
    s.onerror = () => { cargando = null; mal(new Error('No se pudo cargar Turnstile')) }
    document.head.appendChild(s)
  })
  return cargando
}

// En local se usa la clave de prueba oficial de Cloudflare (siempre aprueba)
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
let clave: Promise<string | null> | null = null
/** Clave pública del sitio (la entrega la API, desde wrangler.toml). */
export const claveTurnstile = () => (clave ??= LOCAL ? Promise.resolve('1x00000000000000000000AA')
  : api.get<{ turnstileSiteKey: string | null }>('/cuenta/config').then((r) => r.turnstileSiteKey).catch(() => null))

export function Turnstile({ action, onToken, onError, resetKey = 0, theme = 'auto' }: {
  action: string
  onToken: (token: string) => void
  /** El widget no pudo cargarse (bloqueador, sin conexión…) o no está configurado. */
  onError?: () => void
  resetKey?: number
  theme?: 'light' | 'dark' | 'auto'
}) {
  const caja = useRef<HTMLDivElement>(null)
  const id = useRef<string | null>(null)
  const cb = useRef({ onToken, onError })
  cb.current = { onToken, onError }
  const [sinClave, setSinClave] = useState(false)

  useEffect(() => {
    let cancelado = false
    claveTurnstile().then((sitekey) => {
      if (cancelado) return
      if (!sitekey) { setSinClave(true); cb.current.onError?.(); return }
      return cargarTurnstile().then((ts) => {
        if (cancelado || !caja.current) return
        id.current = ts.render(caja.current, {
          sitekey, action, theme, language: 'es',
          callback: (t: string) => cb.current.onToken(t),
          'expired-callback': () => cb.current.onToken(''),
          'error-callback': () => { cb.current.onToken(''); cb.current.onError?.() },
        })
      })
    }).catch(() => cb.current.onError?.())
    return () => {
      cancelado = true
      if (id.current && window.turnstile) window.turnstile.remove(id.current)
      id.current = null
    }
  }, [action, theme])

  useEffect(() => {
    if (resetKey && id.current && window.turnstile) {
      cb.current.onToken('')
      window.turnstile.reset(id.current)
    }
  }, [resetKey])

  return sinClave ? null : <div ref={caja} className="min-h-[65px]" />
}
