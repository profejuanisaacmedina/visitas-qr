-- Verificación del correo al crear una cuenta: el registro queda pendiente hasta que la persona
-- escribe el código de 6 dígitos que le llega por correo. Solo entonces se crean la organización y su usuario.
CREATE TABLE registros_pendientes (
  correo TEXT PRIMARY KEY COLLATE NOCASE,
  datos TEXT NOT NULL,                      -- JSON: nombre, organizacion, telefono y el hash de la contraseña (nunca la contraseña)
  codigo_hash TEXT NOT NULL,                -- sha256 del correo + código
  intentos INTEGER NOT NULL DEFAULT 0,      -- códigos equivocados con el código vigente
  envios INTEGER NOT NULL DEFAULT 1,        -- correos enviados para este registro
  ultimo_envio INTEGER NOT NULL,            -- epoch ms
  expira INTEGER NOT NULL,                  -- epoch ms
  ip TEXT,
  creado TEXT NOT NULL
);
CREATE INDEX registros_pendientes_expira ON registros_pendientes(expira);
