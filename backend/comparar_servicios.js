const { DatabaseSync } = require('node:sqlite');
const mysql = require('mysql2/promise');
const path = require('node:path');

async function sync() {
  const sq = new DatabaseSync(path.join(__dirname, 'agricola.db'));
  const sqliteRows = sq.prepare('SELECT id, nombre, unidad, tarifa_estimada, descripcion, icono, pagina_detalle, consumo_litros_hora, costo_hora_operador, costo_insumos_base FROM servicios').all();

  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'sigam_agricola'
  });

  const [mysqlRows] = await conn.query('SELECT id, nombre FROM servicios');
  console.log('Servicios en MySQL actualmente:', mysqlRows.map(r => r.id));

  await conn.end();
  process.exit(0);
}

sync().catch(e => {
  console.error(e);
  process.exit(1);
});
