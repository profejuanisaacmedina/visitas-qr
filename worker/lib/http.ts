import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'

/** Lee y valida el cuerpo JSON. Responde 400 con un mensaje claro si no cumple. */
export async function cuerpo<T extends z.ZodType>(c: Context, esquema: T): Promise<z.infer<T>> {
  let datos: unknown
  try {
    datos = await c.req.json()
  } catch {
    throw new HTTPException(400, { message: 'Solicitud inválida.' })
  }
  const r = esquema.safeParse(datos)
  if (!r.success) throw new HTTPException(400, { message: r.error.issues[0]?.message ?? 'Datos inválidos.' })
  return r.data
}

export const error = (status: 400 | 401 | 402 | 403 | 404 | 409 | 413 | 429 | 502 | 503, message: string) =>
  new HTTPException(status, { message })

export const texto = (max = 200) => z.string().trim().max(max, `Máximo ${max} caracteres`)
export const textoOpc = (max = 200) =>
  z.string().trim().max(max, `Máximo ${max} caracteres`).nullish().transform((v) => (v ? v : null))
export const idOpc = z.coerce.number().int().positive().nullish().or(z.literal('')).transform((v) => (v ? Number(v) : null))

export const ipDe = (c: Context) => c.req.header('cf-connecting-ip') ?? ''
