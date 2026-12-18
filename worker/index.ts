// Visitas-QR · Worker: API en /api/* y el frontend (landing + aplicación, dist/) para todo lo demás.
// © MyTics AI. Datos personales tratados conforme a la Ley 81 de 2019 de la República de Panamá.
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { ZodError } from 'zod'
import type { Vars } from './lib/auth'
import { ahora, ejecutar, hoy, type Env } from './lib/db'
import { auth } from './rutas/auth'
import { catalogos } from './rutas/catalogos'
import { contacto } from './rutas/contacto'
import { cuenta } from './rutas/cuenta'
import { panel } from './rutas/panel'
import { plataforma } from './rutas/plataforma'
import { usuarios } from './rutas/usuarios'
import { visitas } from './rutas/visitas'

const api = new Hono<Vars>().basePath('/api')
api.get('/salud', (c) => c.json({ ok: true, app: 'Visitas-QR' }))
api.route('/auth', auth)
api.route('/cuenta', cuenta)
api.route('/contacto', contacto)
api.route('/visitas', visitas)
api.route('/panel', panel)
api.route('/usuarios', usuarios)
api.route('/catalogos', catalogos)
api.route('/plataforma', plataforma)
api.notFound((c) => c.json({ error: 'Ruta no encontrada.' }, 404))
api.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status)
  if (err instanceof ZodError) return c.json({ error: err.issues[0]?.message ?? 'Datos inválidos.' }, 400)
  console.error('[API]', err)
  return c.json({ error: 'Ocurrió un error inesperado. Inténtalo de nuevo.' }, 500)
})

const CSP = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': lectores de QR/PDF417 (zxing-wasm) y OCR del pasaporte (Tesseract)
  "script-src 'self' 'wasm-unsafe-eval' https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://challenges.cloudflare.com",
  'frame-src https://challenges.cloudflare.com',
  "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'",
].join('; ')

const CABECERAS: Record<string, string> = {
  'Content-Security-Policy': CSP,
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // La cámara se usa para escanear documentos y tomar la foto del visitante
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

function conCabeceras(res: Response, esApi: boolean) {
  const r = new Response(res.body, res)
  for (const [k, v] of Object.entries(CABECERAS)) r.headers.set(k, v)
  if (esApi) r.headers.set('Cache-Control', 'no-store')
  return r
}

/**
 * Videos de la landing: responde las peticiones por rangos (206). Safari en iPhone no reproduce un video sin ellas,
 * y los archivos estáticos que pasan por el Worker se entregan siempre completos.
 */
async function conRango(req: Request, res: Response): Promise<Response> {
  if (res.status !== 200 || !res.body) return res
  const rango = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range') ?? '')
  if (!rango || (!rango[1] && !rango[2])) {
    const r = new Response(res.body, res)
    r.headers.set('Accept-Ranges', 'bytes')
    return r
  }
  const datos = await res.arrayBuffer()
  const total = datos.byteLength
  // «bytes=-N» son los últimos N bytes
  const inicio = rango[1] ? Number(rango[1]) : Math.max(0, total - Number(rango[2]))
  const fin = rango[1] && rango[2] ? Math.min(Number(rango[2]), total - 1) : total - 1
  if (inicio >= total || inicio > fin) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}`, 'Accept-Ranges': 'bytes' } })
  }
  const parte = datos.slice(inicio, fin + 1)
  const cabeceras = new Headers(res.headers)
  cabeceras.set('Accept-Ranges', 'bytes')
  cabeceras.set('Content-Range', `bytes ${inicio}-${fin}/${total}`)
  cabeceras.set('Content-Length', String(parte.byteLength))
  return new Response(parte, { status: 206, headers: cabeceras })
}

/** Protección CSRF: las solicitudes que modifican datos deben venir del propio sitio y en JSON. */
function mismoOrigen(req: Request, env: Env) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true
  const origen = req.headers.get('Origin')
  if (!origen) return false
  if (!(req.headers.get('Content-Type') ?? '').includes('application/json')) return false
  if (origen === new URL(req.url).origin || origen === env.APP_ORIGIN) return true
  // Desarrollo local: Vite (localhost:5175) reenvía /api a wrangler
  return env.DESARROLLO === 'true' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origen)
}

const OBSERVACION_SALIDA_AUTOMATICA = 'Salida automática realizada por el sistema al finalizar el día: no se registró la salida del visitante.'

/**
 * Salida automática (cron): ninguna visita queda abierta de un día para otro. Las de hoy salen a la hora del cron;
 * las de días anteriores (si el cron no corrió) a las 23:59:59 de su día. No cuentan en la permanencia promedio.
 */
async function salidaAutomatica(env: Env) {
  const ya = ahora()
  const dia = hoy()
  const corte = (env.SALIDA_AUTOMATICA ?? '23:55').slice(0, 5)
  const limite = ya.slice(11, 16) >= corte ? `${dia} 23:59:59` : `${dia} 00:00:00`
  const r = await ejecutar(env.DB, `update visitas set salida = case when substr(entrada, 1, 10) = ? then ? else substr(entrada, 1, 10) || ' 23:59:59' end,
      salida_automatica = 1, observacion_salida = ? where salida is null and entrada < ?`, dia, ya, OBSERVACION_SALIDA_AUTOMATICA, limite)
  const n = r.meta.changes ?? 0
  if (n) await ejecutar(env.DB, 'insert into auditoria (fecha, accion, detalle) values (?, ?, ?)', ya, 'salida_automatica', JSON.stringify({ visitas: n }))
  await ejecutar(env.DB, 'delete from sesiones where expira < ?', new Date().toISOString())
  await ejecutar(env.DB, 'delete from limites where reinicia < ?', Date.now())
  await ejecutar(env.DB, 'delete from registros_pendientes where expira < ?', Date.now() - 86_400_000)
  console.log(`[CRON] ${ya} · salida automática de ${n} visita(s)`)
}

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url)
    const esApi = pathname === '/api' || pathname.startsWith('/api/')
    if (!esApi) {
      const res = await env.ASSETS.fetch(req)
      return conCabeceras(pathname.startsWith('/video/') ? await conRango(req, res) : res, false)
    }
    if (!mismoOrigen(req, env)) return conCabeceras(Response.json({ error: 'Origen no permitido.' }, { status: 403 }), true)
    // Límite de tamaño (la foto viaja en el JSON del registro)
    if (Number(req.headers.get('Content-Length') ?? 0) > 6 * 1024 * 1024) {
      return conCabeceras(Response.json({ error: 'La solicitud es demasiado grande.' }, { status: 413 }), true)
    }
    return conCabeceras(await api.fetch(req, env, ctx), true)
  },
  async scheduled(_evento, env, ctx) {
    ctx.waitUntil(salidaAutomatica(env))
  },
} satisfies ExportedHandler<Env>
