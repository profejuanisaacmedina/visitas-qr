// Cloudflare Turnstile: verificación contra bots del registro de cuentas.
// (El formulario de contacto lo verifica el CRM, que recibe el token tal cual.)
// Sin TURNSTILE_SECRET_KEY (por ejemplo, en desarrollo) no se exige.
import type { Env } from './db'

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export const turnstileActivo = (env: Env) => !!(env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY)

/** Devuelve null si la verificación es válida, o el mensaje de error para mostrar. */
export async function verificarTurnstile(env: Env, token: unknown, ip: string, accion: 'registro'): Promise<string | null> {
  if (!turnstileActivo(env)) return null
  if (typeof token !== 'string' || !token || token.length > 2048) return 'Completa la verificación de seguridad antes de continuar.'
  try {
    const body = new FormData()
    body.append('secret', env.TURNSTILE_SECRET_KEY!)
    body.append('response', token)
    if (ip) body.append('remoteip', ip)
    const r = (await (await fetch(SITEVERIFY, { method: 'POST', body })).json()) as { success: boolean; action?: string; 'error-codes'?: string[] }
    if (r.success && (!r.action || r.action === accion)) return null
    console.warn('[TURNSTILE] rechazado:', accion, r['error-codes']?.join(',') ?? '')
    return r['error-codes']?.includes('timeout-or-duplicate')
      ? 'La verificación de seguridad venció. Vuelve a intentarlo.'
      : 'No pudimos verificar que no eres un robot. Vuelve a intentarlo.'
  } catch (e) {
    console.error('[TURNSTILE] error al verificar:', (e as Error).message)
    return 'No pudimos completar la verificación de seguridad. Inténtalo de nuevo en un momento.'
  }
}
