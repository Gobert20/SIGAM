const db = require('./database.js');

async function test() {
  await db.initDatabase();
  console.log('MOTOR_ACTIVO:', db.getEngine());
  const rows = await db.all('SELECT count(*) as total_clientes FROM clientes');
  console.log('TOTAL_CLIENTES:', rows[0].total_clientes);
  const maquinarias = await db.all('SELECT id, nombre, estado, horometro_actual FROM maquinarias LIMIT 3');
  console.log('MAQUINARIAS_MYSQL:', JSON.stringify(maquinarias));
  process.exit(0);
}

test().catch(err => {
  console.error('ERROR_TEST:', err);
  process.exit(1);
});
