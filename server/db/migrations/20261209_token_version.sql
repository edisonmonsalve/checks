-- Revocación de sesiones en servidor: versión del token por usuario.
-- Se incrementa al cerrar sesión, cambiar contraseña, rol o desactivar la cuenta.
ALTER TABLE users ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0;
