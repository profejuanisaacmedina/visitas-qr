// Envío de correos con Resend (los Workers no pueden usar SMTP; todo va por HTTPS).
// Configuración: secreto RESEND_API_KEY (puede ser la misma clave del CRM) y la variable CORREO_REMITENTE,
// de un dominio verificado en Resend. En desarrollo (DESARROLLO=true) sin clave, el correo se escribe en la consola.
import type { Env } from './db'

export interface Correo {
  para: string
  asunto: string
  html: string
  texto: string
}

/** Devuelve true si el proveedor aceptó el correo. */
export async function enviarCorreo(env: Env, c: Correo): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    if (env.DESARROLLO === 'true') {
      console.log(`\n[CORREO DE PRUEBA] Para: ${c.para}\nAsunto: ${c.asunto}\n${c.texto}\n`)
      return true
    }
    console.error('[CORREO] Falta configurar el secreto RESEND_API_KEY')
    return false
  }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.CORREO_REMITENTE || 'Visitas-QR <no-reply@mytics-ai.com>',
        to: [c.para],
        subject: c.asunto,
        html: c.html,
        text: c.texto,
      }),
    })
    const d = (await r.json().catch(() => ({}))) as { id?: string; name?: string; message?: string }
    if (r.ok && d.id) return true
    console.error('[CORREO] Resend respondió:', r.status, d.name, (d.message ?? '').slice(0, 300))
  } catch (e) {
    console.error('[CORREO] Error al llamar a Resend:', (e as Error).message)
  }
  return false
}

const escapar = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)

/** Correo con el código para confirmar el registro de la cuenta. */
export function correoCodigo(nombre: string, codigo: string, minutos: number): Omit<Correo, 'para'> {
  const primerNombre = nombre.split(/\s+/)[0] ?? nombre
  const asunto = `${codigo} es tu código de verificación de Visitas-QR`
  const texto = [
    `Hola, ${primerNombre}:`,
    '',
    `Tu código para confirmar tu cuenta de Visitas-QR es: ${codigo}`,
    '',
    `Vence en ${minutos} minutos. Si no fuiste tú, ignora este correo: no se creará ninguna cuenta.`,
    '',
    'Visitas-QR · Un producto de MyTics AI',
  ].join('\n')
  const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#060918;padding:22px 28px;color:#ffffff;font-size:20px;font-weight:700">Visitas<span style="color:#00C994">-QR</span></td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 12px;font-size:16px">Hola, ${escapar(primerNombre)}:</p>
<p style="margin:0 0 20px;font-size:15px;color:#334155">Escribe este código para confirmar tu correo y crear tu cuenta:</p>
<p style="margin:0 0 20px;text-align:center"><span style="display:inline-block;padding:14px 22px;border-radius:12px;background:#eef2ff;color:#1600C9;font-size:32px;font-weight:700;letter-spacing:8px;font-family:Consolas,monospace">${codigo}</span></p>
<p style="margin:0 0 8px;font-size:14px;color:#475569">Vence en ${minutos} minutos.</p>
<p style="margin:0;font-size:13px;color:#64748b">Si no fuiste tú, ignora este correo: no se creará ninguna cuenta.</p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8">Visitas-QR · Un producto de MyTics AI</td></tr>
</table></td></tr></table></body></html>`
  return { asunto, html, texto }
}
