// Contraseñas, sesiones, perfiles y control de acceso por plan.
import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import { DEMO, FUNCIONES, tieneFuncion, type Funcion, type Plan } from '../../shared/planes'
import { ahora, ejecutar, una, type Env } from './db'
import { ipDe } from './http'

/** admin: administrador general de la organización · admin_regional: administra su sede · recepcion: registra visitas */
export type Rol = 'admin' | 'admin_regional' | 'recepcion'

export interface Usuario {
  id: number
  org_id: number
  usuario: string
  nombre: string
  correo: string | null
  rol: Rol
  superadmin: boolean
  debe_cambiar: number
  sede_id: number | null
  sede: string | null
  organizacion: string
  plan: Plan
  estado: 'activa' | 'suspendida'
  demo_vence: string | null
  /** La prueba terminó: puede consultar, pero no registrar. */
  demo_vencida: boolean
  funciones: Funcion[]
}
export type Vars = { Bindings: Env; Variables: { usuario: Usuario } }

const COOKIE = 'vqr_sesion'
const enc = new TextEncoder()

// ------------------------------------------------------------------ Utilidades
function b64url(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function deB64url(s: string) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}
export const tokenAleatorio = (bytes = 32) => b64url(crypto.getRandomValues(new Uint8Array(bytes)))
export async function sha256(t: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t))))
}
/** Compara en tiempo constante (contraseñas, códigos). */
export function igualSeguro(a: string, b: string) {
  const x = enc.encode(a)
  const y = enc.encode(b)
  let dif = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return dif === 0
}

// ------------------------------------------------------------------ Contraseñas (PBKDF2-SHA256; Workers admite hasta 100 000 iteraciones)
// Formato: pbkdf2$<iteraciones>$<sal>$<hash> (el mismo de scripts/crear-superadmin.mjs)
const ITERACIONES = 100_000
async function pbkdf2(clave: string, sal: Uint8Array, iteraciones: number) {
  const k = await crypto.subtle.importKey('raw', enc.encode(clave.normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones }, k, 256))
}
export async function hashClave(clave: string) {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2$${ITERACIONES}$${b64url(sal)}$${b64url(await pbkdf2(clave, sal, ITERACIONES))}`
}
/** Hash de relleno: cuando el usuario no existe se calcula igual, para que la respuesta tarde lo mismo. */
const HASH_RELLENO = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
export async function verificarClave(guardado: string | null | undefined, clave: string) {
  const [alg, it, sal, h] = (guardado || HASH_RELLENO).split('$')
  if (alg !== 'pbkdf2' || !it || !sal || !h) return false
  const ok = igualSeguro(b64url(await pbkdf2(clave, deB64url(sal), Number(it))), h)
  return ok && !!guardado
}
export function validarClaveNueva(clave: string): string | null {
  if (clave.length < 10) return 'La contraseña debe tener al menos 10 caracteres.'
  if (!/\p{L}/u.test(clave) || !/\d/.test(clave)) return 'La contraseña debe tener letras y números.'
  return null
}
/** Contraseña temporal fácil de dictar (sin 0/O, 1/l). */
export function claveTemporal() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const s = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => abc[x % abc.length]).join('')
  return /\d/.test(s) ? s : s.slice(0, 11) + '7'
}

// ------------------------------------------------------------------ Límite de intentos
/** Devuelve true si se superó el límite. Cuenta este intento. */
export async function limitado(db: D1Database, clave: string, max: number, ventanaMs: number) {
  const t = Date.now()
  const r = await db
    .prepare(
      `insert into limites (clave, cuenta, reinicia) values (?1, 1, ?2)
       on conflict(clave) do update set
         cuenta = case when reinicia < ?3 then 1 else cuenta + 1 end,
         reinicia = case when reinicia < ?3 then ?2 else reinicia end
       returning cuenta`,
    )
    .bind(clave, t + ventanaMs, t)
    .first<{ cuenta: number }>()
  return (r?.cuenta ?? 0) > max
}

// ------------------------------------------------------------------ Sesiones
const horasSesion = (env: Env) => Number(env.SESION_HORAS) || 12

export async function crearSesion(c: Context<Vars>, usuarioId: number) {
  const token = tokenAleatorio()
  const expira = new Date(Date.now() + horasSesion(c.env) * 3600_000)
  await c.env.DB.batch([
    c.env.DB.prepare('insert into sesiones (token_hash, usuario_id, expira, ip, creado) values (?, ?, ?, ?, ?)').bind(
      await sha256(token), usuarioId, expira.toISOString(), ipDe(c), ahora()),
    c.env.DB.prepare('update usuarios set ultimo_acceso = ?, intentos_fallidos = 0, bloqueado_hasta = null where id = ?').bind(ahora(), usuarioId),
  ])
  setCookie(c, COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: c.env.DESARROLLO !== 'true', path: '/', expires: expira })
}

export async function cerrarSesion(c: Context<Vars>) {
  const token = getCookie(c, COOKIE)
  if (token) await ejecutar(c.env.DB, 'delete from sesiones where token_hash = ?', await sha256(token))
  deleteCookie(c, COOKIE, { path: '/' })
}

/** Cierra todas las sesiones de un usuario (al desactivarlo o cambiarle la contraseña). */
export const cerrarSesionesDe = (db: D1Database, usuarioId: number) => ejecutar(db, 'delete from sesiones where usuario_id = ?', usuarioId)

interface FilaSesion {
  id: number; org_id: number; usuario: string; nombre: string; correo: string | null; rol: Rol; superadmin: number; debe_cambiar: number
  sede_id: number | null; sede: string | null; organizacion: string; plan: Plan; estado: 'activa' | 'suspendida'; demo_vence: string | null
}

export const requiereSesion: MiddlewareHandler<Vars> = async (c, next) => {
  const token = getCookie(c, COOKIE)
  const f = token
    ? await una<FilaSesion>(c.env.DB,
      `select u.id, u.org_id, u.usuario, u.nombre, u.correo, u.rol, u.superadmin, u.debe_cambiar, u.sede_id, sd.nombre as sede,
          o.nombre as organizacion, o.plan, o.estado, o.demo_vence
        from sesiones s join usuarios u on u.id = s.usuario_id join organizaciones o on o.id = u.org_id
        left join sedes sd on sd.id = u.sede_id
        where s.token_hash = ? and s.expira > ? and u.activo = 1`,
      await sha256(token), new Date().toISOString())
    : null
  if (!f) throw new HTTPException(401, { message: 'Tu sesión terminó. Vuelve a entrar.' })
  const ruta = c.req.path
  if (f.debe_cambiar && !ruta.startsWith('/api/auth')) throw new HTTPException(403, { message: 'Debes cambiar tu contraseña antes de continuar.' })
  // Cuenta suspendida: solo puede ver su sesión y su plan (y la plataforma, si es de MyTics AI)
  if (f.estado === 'suspendida' && !f.superadmin && !ruta.startsWith('/api/auth') && !ruta.startsWith('/api/cuenta')) {
    throw new HTTPException(403, { message: 'La cuenta de tu organización está suspendida. Escríbenos para reactivarla.' })
  }
  c.set('usuario', {
    ...f,
    superadmin: !!f.superadmin,
    demo_vencida: f.plan === 'demo' && !!f.demo_vence && f.demo_vence < ahora(),
    funciones: FUNCIONES[f.plan],
  })
  await next()
}

/** Exige una función del plan (por ejemplo, el dashboard). Responde 402 si la cuenta es demo. */
export const requiere = (f: Funcion): MiddlewareHandler<Vars> => async (c, next) => {
  if (!tieneFuncion(c.get('usuario').plan, f)) {
    throw new HTTPException(402, { message: 'Esta función es del plan completo. Solicítalo desde «Mi plan».' })
  }
  await next()
}

/** Solo el administrador general de la organización. */
export const soloAdmin: MiddlewareHandler<Vars> = async (c, next) => {
  if (c.get('usuario').rol !== 'admin') throw new HTTPException(403, { message: 'Solo para el administrador general de la cuenta.' })
  await next()
}

/** Administrador general o de sede. */
export const soloAdministradores: MiddlewareHandler<Vars> = async (c, next) => {
  if (!['admin', 'admin_regional'].includes(c.get('usuario').rol)) throw new HTTPException(403, { message: 'Solo para administradores.' })
  await next()
}

/** Solo MyTics AI (administración de la plataforma). */
export const soloSuperadmin: MiddlewareHandler<Vars> = async (c, next) => {
  if (!c.get('usuario').superadmin) throw new HTTPException(403, { message: 'Solo para la administración de la plataforma.' })
  await next()
}

/** Sede a la que se limita lo que ve el usuario: ninguna (todas) para el administrador general; la suya para los demás. */
export const sedePropia = (u: Usuario): number | null => (u.rol === 'admin' ? null : u.sede_id ?? 0)

export async function auditar(c: Context<Vars>, accion: string, detalle?: unknown, orgId?: number | null, usuarioId?: number | null) {
  const u = c.get('usuario') as Usuario | undefined
  await ejecutar(c.env.DB, 'insert into auditoria (org_id, fecha, usuario_id, accion, detalle, ip) values (?, ?, ?, ?, ?, ?)',
    orgId ?? u?.org_id ?? null, ahora(), usuarioId ?? u?.id ?? null, accion, detalle === undefined ? null : JSON.stringify(detalle), ipDe(c))
}

/** Usuario válido: correo, o nombre de usuario de letras, números, punto, guion y guion bajo. */
export const USUARIO_VALIDO = /^(?:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|[a-z0-9][a-z0-9._-]{2,59})$/
export const normalizarUsuario = (u: string) => u.trim().toLowerCase()

/** Visitas que le quedan a una cuenta demo (null si no aplica). */
export async function visitasRestantesDemo(db: D1Database, u: Usuario) {
  if (u.plan !== 'demo') return null
  const n = (await una<{ n: number }>(db, 'select count(*) as n from visitas where org_id = ?', u.org_id))!.n
  return Math.max(0, DEMO.maxVisitas - n)
}
