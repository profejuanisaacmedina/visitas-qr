// Widget de Cloudflare Turnstile (verificación contra bots).
//
// Usa el modo «execute»: el reto NO se resuelve al abrir la página, sino al enviar el formulario
// (getToken). Así cada token que emite Cloudflare se valida en el servidor con siteverify, y las
// visitas que no envían nada no generan tokens sin usar. La casilla solo se ve si Cloudflare
// necesita que la persona interactúe (appearance: 'interaction-only').
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { api } from '../lib/api'

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  execute: (id: string) => void
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

export interface TurnstileHandle {
  /** Resuelve el reto y devuelve un token nuevo (de un solo uso). Falla si no se pudo verificar. */
  getToken: () => Promise<string>
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const ESPERA_MAX = 120_000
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

export function Turnstile({ action, onError, theme = 'auto', ref }: {
  action: string
  /** El widget no pudo cargarse (bloqueador, sin conexión…) o no está configurado. */
  onError?: () => void
  theme?: 'light' | 'dark' | 'auto'
  ref?: Ref<TurnstileHandle>
}) {
  const caja = useRef<HTMLDivElement>(null)
  const widget = useRef<{ ts: TurnstileApi; id: string } | null>(null)
  const pendiente = useRef<{ ok: (t: string) => void; mal: (e: Error) => void } | null>(null)
  const usado = useRef(false)
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const [sinClave, setSinClave] = useState(false)

  useEffect(() => {
    let cancelado = false
    const resolver = (token: string | null, msg?: string) => {
      const p = pendiente.current
      pendiente.current = null
      if (!p) return
      if (token) p.ok(token)
      else p.mal(new Error(msg ?? 'No se pudo completar la verificación de seguridad. Inténtalo de nuevo.'))
    }
    claveTurnstile().then((sitekey) => {
      if (cancelado) return
      if (!sitekey) { setSinClave(true); onErrorRef.current?.(); return }
      return cargarTurnstile().then((ts) => {
        if (cancelado || !caja.current) return
        const id = ts.render(caja.current, {
          sitekey, action, theme, language: 'es',
          execution: 'execute',
          appearance: 'interaction-only',
          callback: (t: string) => resolver(t),
          'expired-callback': () => resolver(null, 'La verificación de seguridad venció. Inténtalo de nuevo.'),
          'timeout-callback': () => resolver(null, 'La verificación de seguridad tardó demasiado. Inténtalo de nuevo.'),
          'error-callback': () => { resolver(null); onErrorRef.current?.() },
        })
        widget.current = { ts, id }
      })
    }).catch(() => onErrorRef.current?.())
    return () => {
      cancelado = true
      if (widget.current) widget.current.ts.remove(widget.current.id)
      widget.current = null
    }
  }, [action, theme])

  useImperativeHandle(ref, () => ({
    getToken: () => new Promise<string>((ok, mal) => {
      const w = widget.current
      if (!w) { mal(new Error('La verificación de seguridad aún no carga. Espera un momento.')); return }
      pendiente.current?.mal(new Error('Solicitud reemplazada.'))
      const reloj = setTimeout(() => {
        if (pendiente.current) {
          pendiente.current = null
          mal(new Error('La verificación de seguridad tardó demasiado. Inténtalo de nuevo.'))
        }
      }, ESPERA_MAX)
      pendiente.current = {
        ok: (t) => { clearTimeout(reloj); ok(t) },
        mal: (e) => { clearTimeout(reloj); mal(e) },
      }
      // Cada token sirve una vez: desde el segundo envío hay que reiniciar el widget
      if (usado.current) w.ts.reset(w.id)
      usado.current = true
      w.ts.execute(w.id)
    }),
  }))

  return sinClave ? null : <div ref={caja} className="flex justify-center empty:hidden" />
}
