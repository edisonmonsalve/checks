import bcrypt from 'bcryptjs';
import { pool, q, run, tx } from './db.js';
import { crearVersion, type Item } from './modules/listas.js';

// Referencia: https://gestion.datadiscol.com/cierre-de-sede/ (formulario real DISCOL)
const it = (area: string, texto: string, critico = false): Item => ({ area, texto, critico, foto_requerida: false });

const sedes = ['Barranquilla (BAQ)', 'Cartagena (CTG)', 'Santa Marta (STM)', 'Valledupar (VAL)', 'Sincelejo (SIN)', 'Montería (MON)'];
const pisos = ['Piso 1', 'Piso 2', 'Piso 3', 'Piso 4', 'Salida (cierre de la sede)'];

// Cierre de sede: 8 ítems por piso (SÍ/NO/N.A.). Si queda en NO: acción tomada + descripción + foto + responsable del área.
const cierreSede = pisos.flatMap((p) => [
  it(p, 'Luces apagadas (oficinas, pasillos, baños, salas de reuniones)'),
  it(p, 'Aires acondicionados apagados'),
  it(p, 'Electrodomésticos desconectados (cafetera, microondas, hervidor, ventiladores, cargadores)'),
  it(p, 'Equipos de cómputo e impresoras apagados'),
  it(p, 'Ventanas cerradas'),
  it(p, 'Puertas de oficinas y áreas restringidas cerradas', true),
  it(p, 'Grifos y llaves de agua cerradas'),
  it(p, 'Sin olores a quemado, humo ni filtraciones visibles', true),
  it(p, 'Equipos críticos que deben permanecer encendidos verificados (nevera, servidores/rack, cámaras, alarma)'),
]);

const serviciosGenerales = [
  it('Limpieza', 'Limpieza general de oficinas'),
  it('Limpieza', 'Primera limpieza de los baños'),
  it('Limpieza', 'Limpieza de vidrios'),
  it('Limpieza', 'Limpieza de muebles, enseres y mobiliario'),
  it('Limpieza', 'Limpieza complementaria y atención de cafetería'),
  it('Inspección', 'Inspección general'),
  it('Limpieza', 'Segundo barrido y trapeado de pisos'),
  it('Inspección', 'Revisión de oficinas y zonas de atención'),
  it('Residuos', 'Recolección y clasificación de residuos'),
  it('Cierre', 'Segunda limpieza de los baños e inspección final'),
];

const email = process.env.ADMIN_EMAIL;
const pass = process.env.ADMIN_PASSWORD;
if (!email || !pass) throw new Error('Define ADMIN_EMAIL y ADMIN_PASSWORD en .env');

const [{ n: usuarios }] = await q('SELECT COUNT(*) AS n FROM users');
if (!usuarios) {
  await run('INSERT INTO users (nombre, email, password_hash, rol) VALUES (?,?,?,?)', [
    'Administrador',
    email,
    await bcrypt.hash(pass, 10),
    'admin',
  ]);
  console.log('Usuario administrador creado:', email);
}

const [{ n: sedesCount }] = await q('SELECT COUNT(*) AS n FROM sedes');
if (!sedesCount) {
  for (const nombre of sedes) {
    const s = await run('INSERT INTO sedes (nombre) VALUES (?)', [nombre]);
    for (const [i, piso] of pisos.entries()) {
      await run('INSERT INTO sede_pisos (sede_id, nombre, orden) VALUES (?,?,?)', [s.insertId, piso, i + 1]);
    }
  }
  console.log('Sedes y pisos creados:', sedes.length);
}

const [{ n: listas }] = await q('SELECT COUNT(*) AS n FROM listas');
if (!listas) {
  const [admin] = await q('SELECT id FROM users WHERE rol = ? ORDER BY id LIMIT 1', ['admin']);
  await tx(async (cx) => {
    for (const [nombre, items] of [
      ['Cierre de sede', cierreSede],
      ['Servicios generales', serviciosGenerales],
    ] as const) {
      const l = await run('INSERT INTO listas (nombre) VALUES (?)', [nombre], cx);
      await crearVersion(cx, l.insertId, admin.id, [...items]);
    }
  });
  console.log('Listas de chequeo creadas (Cierre de sede + Servicios generales)');
}
await pool.end();
