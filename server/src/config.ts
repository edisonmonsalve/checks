import { z } from 'zod';

const env = z
  .object({
    PORT: z.coerce.number().default(3000),
    DB_HOST: z.string().default('localhost'),
    DB_PORT: z.coerce.number().default(3306),
    DB_USER: z.string(),
    DB_PASSWORD: z.string().default(''), // MariaDB sin contraseña permitido
    DB_NAME: z.string().default('auditorias'),
    DB_TIMEZONE: z.string().default('-05:00'), // Colombia
    JWT_SECRET: z.string().min(16),
    UPLOAD_DIR: z.string().default('./uploads'),
  })
  .parse(process.env);

export default env;
