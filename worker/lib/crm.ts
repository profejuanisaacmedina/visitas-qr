// Envío de prospectos al CRM de MyTics AI (admin.mytics-ai.com) por service binding (LEADS → mytics-admin/LeadsService).
// Es una llamada interna de Cloudflare: la dirección del panel nunca aparece en el sitio.
import type { Env, ResultadoCrm } from './db'

export interface DatosCuentaCrm {
  name: string
  email: string
  org: string
  phone?: string | null
  accountId: number
  message?: string
}

/**
 * Avisa al CRM de una cuenta demo nueva o de una solicitud del plan completo. Nunca lanza: si el CRM no responde,
 * la cuenta funciona igual (queda el registro en la base de Visitas-QR y en la consola del Worker).
 */
export async function avisarCrm(env: Env, tipo: 'trial' | 'upgrade', d: DatosCuentaCrm, ip: string): Promise<boolean> {
  if (!env.LEADS) {
    console.warn(`[CRM] sin service binding LEADS: no se envió ${tipo} de la cuenta ${d.accountId}`)
    return false
  }
  try {
    const r: ResultadoCrm = await env.LEADS[tipo]({ ...d, phone: d.phone ?? '' }, ip)
    if (!r.ok) console.error(`[CRM] ${tipo} rechazado:`, r.error)
    return r.ok
  } catch (e) {
    console.error(`[CRM] ${tipo} falló:`, (e as Error).message)
    return false
  }
}
