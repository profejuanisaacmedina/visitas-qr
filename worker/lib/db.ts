// Entorno del Worker y acceso a la base de datos D1.
// Las fechas se guardan como texto en hora de Panamá ('AAAA-MM-DD HH:MM:SS').

/** Resultado de las llamadas al CRM (mytics-admin · LeadsService). */
export type ResultadoCrm = { ok: true } | { ok: false; error: string; status: number }

/** Métodos RPC del CRM que usa Visitas-QR (ver mytics-ai/admin/worker/leads.ts). */
export interface ServicioCrm {
  submit(input: unknown, ip: string): Promise<ResultadoCrm>
  trial(input: unknown, ip: string): Promise<ResultadoCrm>
  upgrade(input: unknown, ip: string): Promise<ResultadoCrm>
}

export interface Env {
  DB: D1Database
  FOTOS: R2Bucket
  ASSETS: Fetcher
  LEADS?: ServicioCrm
  APP_ORIGIN?: string
  TURNSTILE_SITE_KEY?: string
  TURNSTILE_SECRET_KEY?: string
  SESION_HORAS?: string
  SALIDA_AUTOMATICA?: string
  /** Resend: clave (secreto) y remitente de los correos (código de verificación del registro). */
  RESEND_API_KEY?: string
  CORREO_REMITENTE?: string
  /** Solo en .dev.vars: acepta el origen de Vite y cookies sin Secure. */
  DESARROLLO?: string
}

export type Valor = string | number | null

export const una = <T = Record<string, unknown>>(db: D1Database, sql: string, ...p: Valor[]) => db.prepare(sql).bind(...p).first<T>()
export const varias = async <T = Record<string, unknown>>(db: D1Database, sql: string, ...p: Valor[]) =>
  (await db.prepare(sql).bind(...p).all<T>()).results
export const ejecutar = (db: D1Database, sql: string, ...p: Valor[]) => db.prepare(sql).bind(...p).run()
/** Sentencia preparada (para db.batch, que se ejecuta como una transacción). */
export const sentencia = (db: D1Database, sql: string, ...p: Valor[]) => db.prepare(sql).bind(...p)

/** Fecha y hora actual de Panamá (UTC-5, sin horario de verano). `masMs` la desplaza. */
export const ahora = (masMs = 0) => new Date(Date.now() - 5 * 3600_000 + masMs).toISOString().slice(0, 19).replace('T', ' ')
export const hoy = () => ahora().slice(0, 10)

const DIA = 86_400_000
export const sumarDias = (iso: string, n: number) => new Date(Date.parse(`${iso.slice(0, 10)}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10)
