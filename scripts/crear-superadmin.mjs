#!/usr/bin/env node
// Crea el administrador de la plataforma (MyTics AI) o le cambia la contraseña si ya existe.
// Queda en la organización "MyTics AI" con el plan completo: administra la plataforma (todas las cuentas)
// y además usa el sistema completo de registro de visitas.
//
//   npm run superadmin -- --usuario jimedina --nombre "Juan Medina" --correo tu@correo.com            (base local)
//   npm run superadmin -- --usuario jimedina --nombre "Juan Medina" --correo tu@correo.com --remote   (producción)
//
// La contraseña se pide en la terminal y no queda guardada en ningún archivo ni en el historial.
import { execFileSync } from 'node:child_process'
import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const arg = (n) => {
  const i = args.indexOf(`--${n}`)
  return i >= 0 ? args[i + 1] : undefined
}
const usuario = (arg('usuario') ?? 'jimedina').trim().toLowerCase()
const nombre = (arg('nombre') ?? '').trim()
const correo = (arg('correo') ?? '').trim().toLowerCase()
const organizacion = (arg('organizacion') ?? 'MyTics AI').trim()
const remote = args.includes('--remote')

if (!/^[a-z0-9][a-z0-9._@-]{2,59}$/.test(usuario) || !nombre) {
  console.error('Uso: npm run superadmin -- --usuario jimedina --nombre "Nombre" [--correo correo@dominio.com] [--remote]')
  process.exit(1)
}

// Una sola interfaz para todas las preguntas (también sirve con la entrada canalizada); lo que se escribe no se muestra.
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY })
let mudo = false
rl._writeToOutput = (s) => {
  if (!mudo) rl.output.write(s)
}
// Las líneas se leen en cola: así funciona igual en la consola que con la entrada canalizada
const lineas = rl[Symbol.asyncIterator]()
async function preguntarOculto(pregunta) {
  process.stdout.write(pregunta)
  mudo = true
  const { value } = await lineas.next()
  mudo = false
  process.stdout.write('\n')
  return value ?? ''
}

const clave = await preguntarOculto('Contraseña (mínimo 12 caracteres, con letras y números): ')
if (clave.length < 12 || !/\p{L}/u.test(clave) || !/\d/.test(clave)) {
  console.error('La contraseña debe tener al menos 12 caracteres, con letras y números.')
  process.exit(1)
}
if ((await preguntarOculto('Repite la contraseña: ')) !== clave) {
  console.error('Las contraseñas no coinciden.')
  process.exit(1)
}

rl.close()

// Mismo formato que worker/lib/auth.ts: pbkdf2$<iteraciones>$<sal>$<hash> (base64url)
const b64url = (b) => Buffer.from(b).toString('base64url')
const sal = randomBytes(16)
const hash = `pbkdf2$100000$${b64url(sal)}$${b64url(pbkdf2Sync(clave.normalize('NFC'), sal, 100_000, 32, 'sha256'))}`

const q = (s) => (s ? `'${String(s).replace(/'/g, "''")}'` : 'NULL')
const ahora = `strftime('%Y-%m-%d %H:%M:%S', 'now', '-5 hours')`
const ORG = `(select org_id from usuarios where usuario = ${q(usuario)})`
const ORG_NUEVA = `(select id from organizaciones where nombre = ${q(organizacion)} and contacto_correo is ${q(correo || usuario)} order by id desc limit 1)`

// Si el usuario no existe: organización MyTics AI (plan completo) + sede + catálogos + usuario.
// Si existe: se actualizan la contraseña y el permiso de plataforma, y su organización queda con el plan completo.
const NUEVO = `where not exists (select 1 from usuarios where usuario = ${q(usuario)})`
// Una sentencia por área y por motivo (D1 limita los SELECT compuestos)
const CATALOGOS = [
  ...['Recepción', 'Gerencia', 'Administración', 'Desarrollo', 'Ventas', 'Otra'].map((n) =>
    `insert into areas (org_id, nombre, todas_sedes) select ${ORG_NUEVA}, ${q(n)}, 1 ${NUEVO};`),
  ...['Reunión', 'Demostración', 'Entrega de documentos', 'Proveedor o servicio técnico', 'Entrevista', 'Visita personal', 'Otro'].map((n) =>
    `insert into motivos (org_id, nombre) select ${ORG_NUEVA}, ${q(n)} ${NUEVO};`),
].join('\n')

const sql = `
insert into organizaciones (nombre, plan, plan_desde, contacto_nombre, contacto_correo, creada, actualizada)
  select ${q(organizacion)}, 'completo', ${ahora}, ${q(nombre)}, ${q(correo || usuario)}, ${ahora}, ${ahora}
  where not exists (select 1 from usuarios where usuario = ${q(usuario)});
insert into sedes (org_id, nombre, tipo)
  select ${ORG_NUEVA}, 'Sede principal', 'principal'
  where not exists (select 1 from usuarios where usuario = ${q(usuario)});
${CATALOGOS}
insert into usuarios (org_id, usuario, nombre, correo, rol, superadmin, hash, sede_id, creado)
  select ${ORG_NUEVA}, ${q(usuario)}, ${q(nombre)}, ${q(correo || null)}, 'admin', 1, ${q(hash)},
    (select id from sedes where org_id = ${ORG_NUEVA} and tipo = 'principal'), ${ahora}
  where not exists (select 1 from usuarios where usuario = ${q(usuario)});
update usuarios set hash = ${q(hash)}, superadmin = 1, rol = 'admin', activo = 1, debe_cambiar = 0, intentos_fallidos = 0, bloqueado_hasta = null,
  nombre = ${q(nombre)}${correo ? `, correo = ${q(correo)}` : ''} where usuario = ${q(usuario)};
update organizaciones set plan = 'completo', estado = 'activa', demo_vence = null,
  plan_desde = coalesce(plan_desde, ${ahora}) where id = ${ORG};
delete from sesiones where usuario_id = (select id from usuarios where usuario = ${q(usuario)});
`

const dir = mkdtempSync(join(tmpdir(), 'vqr-'))
const archivo = join(dir, 'superadmin.sql')
writeFileSync(archivo, sql)
try {
  const raiz = fileURLToPath(new URL('..', import.meta.url))
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'visitas-qr', remote ? '--remote' : '--local', `--file=${archivo}`, '--yes'], {
    cwd: raiz,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  console.log(`\nListo: "${usuario}" administra la plataforma Visitas-QR (${remote ? 'producción' : 'base local'}).`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
