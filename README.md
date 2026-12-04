# Visitas-QR

Versión comercial (multi-empresa) del sistema de registro de visitas. Incluye:

- **Landing promocional** (`/`) con planes, preguntas frecuentes y formulario de contacto que entra al CRM de `admin.mytics-ai.com`.
- **Registro de cuentas** (`/registrarse`): cada cliente crea su organización con el **plan Demo**, después de confirmar su correo con un código de 6 dígitos.
- **Aplicación** (`/app`): registro de visitas, dashboard, usuarios, sedes y catálogos, exportación, etiquetas con QR.
- **Plataforma** (`/app/plataforma`): consola de MyTics AI (solo superadmin) para activar planes, suspender cuentas, ajustar límites y restablecer contraseñas.

## Arquitectura

| Pieza | Tecnología |
|---|---|
| API y sitio | Cloudflare Worker (Hono) + assets estáticos (React 19, Vite, Tailwind 4) |
| Base de datos | D1 `visitas-qr` (cada tabla lleva `org_id`) |
| Fotos | R2 privado `visitas-qr-fotos` (se sirven solo a la organización dueña) |
| CRM | Service binding `LEADS` → `mytics-admin` / `LeadsService` (`submit`, `trial`, `upgrade`) |
| Salida automática | Cron diario `55 4 * * *` (23:55 hora de Panamá) |
| Anti-bots | Turnstile (registro verificado aquí, contacto verificado por el CRM) |
| Correo | Resend (código de verificación del registro) |

Flujo con el CRM:
- **Formulario de contacto** → empresa + contacto + oportunidad "Visitas-QR" + actividad, con aviso por correo.
- **Cuenta demo creada** → misma oportunidad, con la nota "Creó una cuenta demo en Visitas-QR".
- **"Solicitar el plan completo"** (desde *Mi plan*) → tarea pendiente "Activar el plan completo de Visitas-QR".

## Registro con verificación del correo

1. La persona llena sus datos. El servidor valida Turnstile y la contraseña, y comprueba que el correo no tenga cuenta.
   Guarda el registro **pendiente** (tabla `registros_pendientes`, con el hash de la contraseña) y envía un código de 6 dígitos.
2. Con el código correcto se crean la organización, la sede, los catálogos y el administrador, se abre la sesión
   y se avisa al CRM. Antes de eso no existe ninguna cuenta.

Reglas (en `CODIGO`, [worker/rutas/cuenta.ts](worker/rutas/cuenta.ts)):
- El código vence en 15 minutos.
- Con 5 códigos equivocados se anula el registro pendiente.
- Hay 60 s de espera entre reenvíos y como máximo 5 correos por registro.
- Además hay límites por IP y por correo.
- Los registros vencidos se borran en el cron diario.
- El código se guarda como hash y se consume de forma atómica: no se puede reutilizar.

## Planes

| | Demo | Completo |
|---|---|---|
| Duración | 14 días | Sin vencimiento |
| Visitas | Hasta 100 | Sin límite |
| Consulta de visitas | Últimos 7 días, máx. 25 por lista | Todo el historial, con filtros |
| Usuarios / sedes | 1 / 1 | Según lo contratado (`max_usuarios`, `max_sedes`; vacío = sin límite) |
| Dashboard, exportación, eliminar visitas, usuarios, catálogos | — | ✓ |

**Instalación local** (on-premise, el sistema original `visitas`). Es la única modalidad con **Directorio Activo** y **impresión automática de etiquetas con QR en Impresora de Etiquetas**, incluida la salida por QR. La landing la ofrece como tercera opción: su botón y el formulario de contacto envían la modalidad elegida al CRM. En la nube, la función `etiquetas` está fuera del plan completo.

Los límites viven en [shared/planes.ts](shared/planes.ts). El servidor los aplica con el middleware `requiere(funcion)`, que responde 402.

No hay pasarela de pago: el cliente solicita el plan completo y el superadmin lo activa en **Plataforma** (cambia el plan a *Completo* y fija los límites). La cuenta conserva todas las visitas de la demo.

Roles dentro de cada organización: **Administrador general**, **Administrador de sede** y **Recepción**. Además, el superadmin (`jimedina`) pertenece a la organización "MyTics AI", que tiene el plan completo, y administra la plataforma.

## Desarrollo local

```bash
npm install
cp .dev.vars.example .dev.vars        # DESARROLLO=true (acepta orígenes localhost)
npm run db:migrate:local
npm run superadmin -- --usuario jimedina --nombre "Juan Medina" --correo tu@correo.com
npm run dev:api                        # worker en http://127.0.0.1:8790
npm run dev                            # sitio en http://localhost:5175
```

En local el CRM no está disponible:
- El registro funciona, pero sin avisar al CRM. Sin `RESEND_API_KEY`, el código de verificación aparece en la consola de `npm run dev:api`.
- El formulario de contacto ofrece enviar el mensaje por correo.

Turnstile usa la clave de prueba.

## Puesta en producción

1. **Desplegar primero el CRM**: ya tiene el producto Visitas-QR y los métodos nuevos de `LeadsService`.
   ```bash
   cd ../mytics-ai/admin && npm run deploy
   ```
2. **Crear los recursos** y copiar el `database_id` en [wrangler.toml](wrangler.toml), en lugar de `00000000-…`.
   ```bash
   npx wrangler d1 create visitas-qr
   npx wrangler r2 bucket create visitas-qr-fotos
   ```
3. **Aplicar el esquema** (todas las migraciones de `migrations/`):
   ```bash
   npm run db:migrate
   ```
4. **Configurar Turnstile**:
   - Autorizar el dominio `visitas-qr.mytics-ai.com` en el widget (el mismo del CRM).
   - Cargar la clave secreta:
     ```bash
     npx wrangler secret put TURNSTILE_SECRET_KEY
     ```
5. **Configurar el correo** (Resend). El dominio del remitente (`CORREO_REMITENTE` en [wrangler.toml](wrangler.toml), por defecto `no-reply@mytics-ai.com`) debe estar verificado en Resend. Puedes usar la misma clave del CRM:
   ```bash
   npx wrangler secret put RESEND_API_KEY
   ```
   Sin esta clave, en producción nadie puede crear una cuenta.
6. **Desplegar**:
   ```bash
   npm run deploy
   ```
   El dominio `visitas-qr.mytics-ai.com` se crea solo, como custom domain. Si cambias el dominio, actualiza también `routes` y `APP_ORIGIN`.
7. **Crear el superadmin en producción**. La contraseña se pide en la terminal y no se guarda.
   ```bash
   npm run superadmin -- --usuario jimedina --nombre "Juan Medina" --correo tu@correo.com --remote
   ```
   Si vuelves a ejecutarlo, cambias la contraseña.

## Seguridad

- Contraseñas con PBKDF2-SHA256 (100 000 iteraciones). Las cuentas se bloquean tras varios intentos fallidos y hay límite de intentos por IP.
- La sesión va en una cookie `HttpOnly`/`Secure`/`SameSite=Lax`, guardada como hash.
- Protección CSRF:
  - el `Origin` debe coincidir;
  - las peticiones deben ser JSON.
- Encabezados estrictos: CSP, HSTS y `Permissions-Policy` (cámara solo en el propio sitio).
- Cada consulta se filtra por la organización de la sesión. Las fotos no son públicas.
- Al suspender una organización se cierran todas sus sesiones.
- Bitácora de acciones (`auditoria`). Los ids de visita no se reutilizan, así que una etiqueta QR vieja nunca apunta a otra visita.
