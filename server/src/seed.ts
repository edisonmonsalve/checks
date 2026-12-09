import bcrypt from 'bcryptjs';
import { pool, q, run, tx } from './db.js';
import { crearVersion, type Item } from './modules/listas.js';

// Referencia: https://gestion.datadiscol.com/cierre-de-sede/ (formulario real DISCOL)
const it = (
  area: string,
  texto: string,
  opts: { critico?: boolean; foto_requerida?: boolean; descripcion?: string; horario?: string } = {},
): Item => ({
  area,
  texto,
  critico: opts.critico ?? false,
  foto_requerida: opts.foto_requerida ?? false,
  descripcion: opts.descripcion ?? null,
  horario: opts.horario ?? null,
});

const sedes = [
  { nombre: 'Barranquilla (BAQ)', direccion: 'Sede Barranquilla' },
  { nombre: 'Cartagena (CTG)', direccion: 'Sede Cartagena' },
  { nombre: 'Santa Marta (STM)', direccion: 'Sede Santa Marta' },
  { nombre: 'Valledupar (VAL)', direccion: 'Sede Valledupar' },
  { nombre: 'Sincelejo (SIN)', direccion: 'Sede Sincelejo' },
  { nombre: 'Montería (MON)', direccion: 'Sede Montería' },
];
const pisos = ['Piso 1', 'Piso 2', 'Piso 3', 'Piso 4', 'Salida (cierre de la sede)'];

// Cierre de sede: verificación por piso/área (SÍ/NO/N.A.). Si queda en NO: acción tomada + descripción + foto + responsable del área.
const cierreSede = pisos.flatMap((p) => [
  it(p, 'Luces apagadas (oficinas, pasillos, baños, salas de reuniones)', {
    descripcion:
      'Recorrer el área y apagar todas las luminarias. Verificar baños, pasillos, salas de reuniones y oficinas. No dejar iluminación innecesaria encendida.',
  }),
  it(p, 'Aires acondicionados apagados', {
    descripcion: 'Apagar aires acondicionados y controles. Confirmar que no queden equipos enfriando sin ocupación.',
  }),
  it(p, 'Electrodomésticos desconectados (cafetera, microondas, hervidor, ventiladores, cargadores)', {
    descripcion:
      'Desconectar electrodomésticos y cargadores no esenciales. Dejar conectados únicamente los equipos autorizados para operación continua.',
  }),
  it(p, 'Equipos de cómputo e impresoras apagados', {
    descripcion:
      'Apagar computadores, monitores e impresoras. Salvo equipos críticos autorizados (servidores/rack) que deben quedar encendidos.',
  }),
  it(p, 'Ventanas cerradas', {
    descripcion: 'Verificar que ventanas y ventanales estén cerrados y asegurados para evitar ingreso de agua o personas.',
  }),
  it(p, 'Puertas de oficinas y áreas restringidas cerradas', {
    critico: true,
    descripcion: 'Cerrar con llave/seguro puertas de oficinas, bodegas y áreas restringidas. Confirmar que no queden accesos abiertos.',
  }),
  it(p, 'Grifos y llaves de agua cerradas', {
    descripcion: 'Revisar baños, cafetería y puntos de agua. Cerrar grifos y reportar fugas o goteos.',
  }),
  it(p, 'Sin olores a quemado, humo ni filtraciones visibles', {
    critico: true,
    descripcion: 'Inspección visual y olfativa. Si hay humo, olor a quemado o filtración, reportar de inmediato y dejar evidencia.',
  }),
  it(p, 'Equipos críticos autorizados que deben permanecer encendidos verificados', {
    descripcion:
      'Confirmar únicamente los equipos autorizados: nevera, servidores/rack, cámaras y alarma. Registrar novedad si algún equipo crítico quedó apagado o si quedó encendido un equipo no autorizado.',
  }),
]);

// Servicios generales / aseo y mantenimiento: actividades con horario y descripción.
const serviciosGenerales = [
  it('Limpieza', 'Limpieza general de oficinas', {
    horario: '06:00 - 07:00',
    descripcion:
      'Barrido y trapeado de pisos de oficinas, pasillos y áreas comunes. Retirar polvo superficial de escritorios desocupados y organizar mobiliario.',
  }),
  it('Limpieza', 'Primera limpieza de los baños', {
    horario: '07:00 - 07:30',
    descripcion:
      'Lavar sanitarios, lavamanos y espejos. Reponer papel higiénico, toallas/jabón. Trapear piso y dejar señalización si hay humedad.',
  }),
  it('Limpieza', 'Limpieza de vidrios', {
    horario: '07:30 - 08:30',
    descripcion: 'Limpiar vidrios interiores y particiones de vidrio en áreas de atención y oficinas. Retirar marcas y huellas.',
  }),
  it('Limpieza', 'Limpieza de muebles, enseres y mobiliario', {
    horario: '08:30 - 09:30',
    descripcion:
      'Limpiar y desinfectar superficies de mesas, sillas, mostradores y mobiliario de uso común. Revisar manchas o daños visibles.',
  }),
  it('Limpieza', 'Limpieza complementaria y atención de cafetería', {
    horario: '09:30 - 10:00',
    descripcion: 'Lavar poceta, limpiar mesones, microondas y cafetera por fuera. Recolectar residuos y dejar área de cafetería en orden.',
  }),
  it('Inspección', 'Inspección general', {
    horario: '10:00 - 10:30',
    descripcion:
      'Recorrido de verificación por pisos: orden, iluminación, puertas/ventanas, estado de baños y puntos de agua. Reportar novedades.',
  }),
  it('Limpieza', 'Segundo barrido y trapeado de pisos', {
    horario: '14:00 - 15:00',
    descripcion: 'Refuerzo de aseo en zonas de mayor tránsito: recepción, pasillos y áreas comunes. Retirar residuos visibles.',
  }),
  it('Inspección', 'Revisión de oficinas y zonas de atención', {
    horario: '15:00 - 15:30',
    descripcion: 'Verificar orden de puestos de trabajo, apagado de equipos no usados y estado de salas de reuniones/zonas de atención.',
  }),
  it('Residuos', 'Recolección y clasificación de residuos', {
    horario: '16:00 - 16:30',
    descripcion: 'Vaciar canecas, clasificar residuos (ordinarios/reciclables) y disponer bolsas en punto de acopio. Reponer bolsas.',
  }),
  it('Cierre', 'Segunda limpieza de los baños e inspección final', {
    horario: '16:30 - 17:00',
    descripcion: 'Limpieza final de baños, reposición de insumos, revisión de grifos cerrados y recorrido final antes del cierre de sede.',
  }),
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
  for (const sede of sedes) {
    const s = await run('INSERT INTO sedes (nombre, direccion) VALUES (?,?)', [sede.nombre, sede.direccion]);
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
    for (const [nombre, descripcion, items] of [
      [
        'Cierre de sede',
        'Verificación de cierre por piso: luces, aires, equipos, puertas, agua y condiciones de seguridad. Incluye confirmación de equipos críticos autorizados encendidos.',
        cierreSede,
      ],
      [
        'Servicios generales',
        'Rutina de aseo, inspección y cierre operativo del edificio con horarios y actividades definidas.',
        serviciosGenerales,
      ],
    ] as const) {
      const l = await run('INSERT INTO listas (nombre, descripcion) VALUES (?,?)', [nombre, descripcion], cx);
      await crearVersion(cx, l.insertId, admin.id, [...items]);
    }
  });
  console.log('Listas de chequeo creadas (Cierre de sede + Servicios generales)');
}
await pool.end();
