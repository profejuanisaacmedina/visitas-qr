-- Visitas-QR · esquema inicial (Cloudflare D1)
-- Multi-empresa: cada organización (cliente) tiene sus propias sedes, áreas, motivos, usuarios, visitantes y visitas.
-- Las fechas se guardan como texto en hora de Panamá ('AAAA-MM-DD HH:MM:SS'), lo que simplifica filtros y totales.

-- ---------- Clientes ----------
CREATE TABLE organizaciones (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'demo' CHECK (plan IN ('demo', 'completo')),
  estado TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'suspendida')),
  demo_vence TEXT,                          -- fin de la prueba (solo plan demo)
  plan_desde TEXT,                          -- desde cuándo tiene el plan completo
  max_usuarios INTEGER,                     -- plan completo: límite contratado (NULL = sin límite)
  max_sedes INTEGER,
  contacto_nombre TEXT,
  contacto_correo TEXT,
  telefono TEXT,
  solicitud_plan TEXT,                      -- fecha de la última solicitud del plan completo
  solicitud_detalle TEXT,
  notas TEXT,                               -- notas internas de MyTics AI (solo la plataforma)
  creada TEXT NOT NULL,
  actualizada TEXT NOT NULL
);

-- ---------- Acceso ----------
CREATE TABLE sedes (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES organizaciones(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL COLLATE NOCASE,
  tipo TEXT NOT NULL DEFAULT 'regional' CHECK (tipo IN ('principal', 'regional')),
  ubicacion TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  UNIQUE (org_id, nombre)
);

CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES organizaciones(id) ON DELETE CASCADE,
  usuario TEXT NOT NULL UNIQUE COLLATE NOCASE,   -- correo o nombre de usuario (único en toda la plataforma)
  nombre TEXT NOT NULL,
  correo TEXT COLLATE NOCASE,
  -- admin: administrador general de la organización · admin_regional: administra su sede · recepcion: registra visitas
  rol TEXT NOT NULL CHECK (rol IN ('admin', 'admin_regional', 'recepcion')),
  superadmin INTEGER NOT NULL DEFAULT 0,         -- MyTics AI: administra la plataforma (todas las organizaciones)
  hash TEXT NOT NULL,
  debe_cambiar INTEGER NOT NULL DEFAULT 0,
  activo INTEGER NOT NULL DEFAULT 1,
  intentos_fallidos INTEGER NOT NULL DEFAULT 0,
  bloqueado_hasta TEXT,
  ultimo_acceso TEXT,
  sede_id INTEGER REFERENCES sedes(id),
  creado TEXT NOT NULL,
  creado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX usuarios_org ON usuarios(org_id);

CREATE TABLE sesiones (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira TEXT NOT NULL,                     -- ISO UTC
  ip TEXT,
  creado TEXT NOT NULL
);
CREATE INDEX sesiones_expira ON sesiones(expira);

-- ---------- Catálogos de cada organización ----------
CREATE TABLE areas (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES organizaciones(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL COLLATE NOCASE,
  piso TEXT,
  todas_sedes INTEGER NOT NULL DEFAULT 1,   -- 1: el área está en todas las sedes
  activo INTEGER NOT NULL DEFAULT 1,
  UNIQUE (org_id, nombre)
);

CREATE TABLE area_sedes (
  area_id INTEGER NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  sede_id INTEGER NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
  PRIMARY KEY (area_id, sede_id)
);

CREATE TABLE motivos (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES organizaciones(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL COLLATE NOCASE,
  activo INTEGER NOT NULL DEFAULT 1,
  UNIQUE (org_id, nombre)
);

-- ---------- Visitantes y visitas ----------
CREATE TABLE visitantes (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES organizaciones(id) ON DELETE CASCADE,
  tipo_documento TEXT NOT NULL CHECK (tipo_documento IN ('cedula', 'pasaporte', 'otro')),
  numero_documento TEXT NOT NULL,           -- normalizado (ver worker/lib/documento.ts)
  nombres TEXT NOT NULL,
  apellidos TEXT,
  sexo TEXT CHECK (sexo IN ('M', 'F')),
  nacionalidad TEXT,
  fecha_nacimiento TEXT,
  telefono TEXT,
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL,
  creado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  UNIQUE (org_id, tipo_documento, numero_documento)
);
CREATE INDEX visitantes_numero ON visitantes(org_id, numero_documento);

CREATE TABLE visitas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,      -- sin reutilizar ids: el QR de una etiqueta vieja nunca apunta a otra visita
  org_id INTEGER NOT NULL REFERENCES organizaciones(id) ON DELETE CASCADE,
  visitante_id INTEGER NOT NULL REFERENCES visitantes(id),
  sede_id INTEGER REFERENCES sedes(id),
  procedencia TEXT,                         -- empresa o institución que representa
  area_id INTEGER REFERENCES areas(id),
  motivo_id INTEGER REFERENCES motivos(id),
  persona_visitada TEXT,
  detalle TEXT,
  foto TEXT,                                -- clave del objeto en R2 (FOTOS)
  datos_documento TEXT,                     -- JSON con lo leído del documento
  entrada TEXT NOT NULL,
  salida TEXT,
  salida_automatica INTEGER NOT NULL DEFAULT 0,
  observacion_salida TEXT,
  registrado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  salida_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX visitas_org_entrada ON visitas(org_id, entrada);
CREATE INDEX visitas_org_sede ON visitas(org_id, sede_id, entrada);
CREATE INDEX visitas_visitante ON visitas(visitante_id, entrada);
CREATE INDEX visitas_abiertas ON visitas(salida, entrada);

-- Visitas con los datos de su visitante (listado, filtros, dashboard y exportación)
CREATE VIEW vista_visitas AS
  SELECT v.*, p.tipo_documento, p.numero_documento, p.nombres, p.apellidos, p.sexo, p.nacionalidad, p.fecha_nacimiento, p.telefono
  FROM visitas v JOIN visitantes p ON p.id = v.visitante_id;

-- ---------- Bitácora y límites de intentos ----------
CREATE TABLE auditoria (
  id INTEGER PRIMARY KEY,
  org_id INTEGER,
  fecha TEXT NOT NULL,
  usuario_id INTEGER,
  accion TEXT NOT NULL,
  detalle TEXT,
  ip TEXT
);
CREATE INDEX auditoria_org ON auditoria(org_id, fecha);

CREATE TABLE limites (
  clave TEXT PRIMARY KEY,
  cuenta INTEGER NOT NULL,
  reinicia INTEGER NOT NULL
);
