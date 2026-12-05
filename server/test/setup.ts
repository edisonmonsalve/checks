// Valores mínimos para poder importar configuración y módulos en pruebas unitarias.
process.env.NODE_ENV ??= 'test';
process.env.DB_USER ??= 'test';
process.env.DB_PASSWORD ??= '';
process.env.JWT_SECRET ??= 'test-secret-with-at-least-32-characters!!';
