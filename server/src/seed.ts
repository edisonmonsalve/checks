import bcrypt from 'bcryptjs';
import { pool, q, run, tx } from './db.js';
import { crearVersion, type Item } from './modules/listas.js';

const it = (area: string, texto: string, critico = false): Item => ({ area, texto, critico, foto_requerida: false });
const pisos = ['Piso 1', 'Piso 2', 'Piso 3'];

const aseo = pisos.flatMap((p) => [
  it(p, 'Pisos limpios, trapeados y sin humedad'),
  it(p, 'Baños limpios y con insumos'),
  it(p, 'Sillas y muebles separados de la pared (evitan rayar la pintura)'),
  it(p, 'Paredes y pintura sin rayones, golpes ni manchas nuevas'),
  it(p, 'Canecas vaciadas y residuos retirados'),
]);

const porteria = [
  it('Entrada de vehículos', 'Ingresos de vehículos registrados (placa, hora, conductor)'),
  it('Entrada de vehículos', 'Barrera y portón cerrados y asegurados', true),
  ...pisos.flatMap((p) => [
    it(p, 'Computadores y equipos apagados'),
    it(p, 'Luces y aire acondicionado apagados'),
    it(p, 'Puertas y ventanas cerradas', true),
    it(p, 'Sin personas dentro del piso', true),
  ]),
  it('Cierre final', 'Alarma activada', true),
  it('Cierre final', 'Llaves entregadas y libro de novedades firmado'),
];

const general = [
  it('Seguridad', 'Alarma activada y verificada', true),
  it('Seguridad', 'Puertas, ventanas y rejas cerradas con llave', true),
  it('Seguridad', 'Llaves entregadas al responsable'),
  it('Caja y valores', 'Arqueo de caja realizado y firmado', true),
  it('Caja y valores', 'Dinero y documentos guardados en caja fuerte', true),
  it('Equipos', 'Computadores y equipos de oficina apagados'),
  it('Equipos', 'Aires acondicionados apagados'),
  it('Energía', 'Luces apagadas y breakers verificados'),
  it('Gas y agua', 'Llaves de gas y agua cerradas', true),
  it('Emergencias', 'Extintores en su lugar y salidas libres', true),
  it('Limpieza', 'Áreas despejadas y residuos retirados'),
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

const [{ n: sedes }] = await q('SELECT COUNT(*) AS n FROM sedes');
if (!sedes) {
  const s = await run('INSERT INTO sedes (nombre) VALUES (?)', ['Sede Centro']);
  const nombres = ['Entrada de vehículos', ...pisos];
  for (const [i, nombre] of nombres.entries())
    await run('INSERT INTO sede_pisos (sede_id, nombre, orden) VALUES (?,?,?)', [s.insertId, nombre, i + 1]);
  console.log('Sede de ejemplo creada');
}

const [{ n: listas }] = await q('SELECT COUNT(*) AS n FROM listas');
if (!listas) {
  const [admin] = await q('SELECT id FROM users WHERE rol = ? ORDER BY id LIMIT 1', ['admin']);
  await tx(async (cx) => {
    for (const [nombre, items] of [
      ['Cierre general', general],
      ['Aseo por piso', aseo],
      ['Portería y cierre', porteria],
    ] as const) {
      const l = await run('INSERT INTO listas (nombre) VALUES (?)', [nombre], cx);
      await crearVersion(cx, l.insertId, admin.id, [...items]);
    }
  });
  console.log('Listas de chequeo de ejemplo creadas');
}
await pool.end();
