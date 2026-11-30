const { DatabaseSync } = require('node:sqlite');
const mysql = require('mysql2/promise');
const path = require('node:path');

async function eliminarFumigacionCompleto() {
  console.log('--- ELIMINANDO TODO LO RELACIONADO A FUMIGACION ---');

  // 1. En MySQL
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'sigam_agricola'
  });

  const [faenasEliminadas] = await conn.query('DELETE FROM faenas WHERE servicio_id = "fumigacion"');
  console.log('MySQL - Faenas de fumigacion eliminadas:', faenasEliminadas.affectedRows);

  const [cotizEliminadas] = await conn.query('DELETE FROM cotizaciones WHERE servicio_id = "fumigacion"');
  console.log('MySQL - Cotizaciones de fumigacion eliminadas:', cotizEliminadas.affectedRows);

  const [maqActualizadas] = await conn.query('UPDATE maquinarias SET servicio_id = "tractor" WHERE servicio_id = "fumigacion"');
  console.log('MySQL - Maquinarias desvinculadas de fumigacion:', maqActualizadas.affectedRows);

  const [servEliminado] = await conn.query('DELETE FROM servicios WHERE id = "fumigacion"');
  console.log('MySQL - Servicio fumigacion eliminado:', servEliminado.affectedRows);

  const [serviciosRestantes] = await conn.query('SELECT id, nombre FROM servicios');
  console.log('MySQL - Servicios activos:', serviciosRestantes);

  await conn.end();

  // 2. En SQLite (para paridad exacta)
  const sq = new DatabaseSync(path.join(__dirname, 'agricola.db'));
  sq.exec(`
    DELETE FROM faenas WHERE servicio_id = 'fumigacion';
    DELETE FROM cotizaciones WHERE servicio_id = 'fumigacion';
    UPDATE maquinarias SET servicio_id = 'tractor' WHERE servicio_id = 'fumigacion';
    DELETE FROM servicios WHERE id = 'fumigacion';
  `);
  const sqRestantes = sq.prepare('SELECT id, nombre FROM servicios').all();
  console.log('SQLite - Servicios activos:', sqRestantes);

  console.log('--- PROCESO COMPLETADO EXITOSAMENTE ---');
  process.exit(0);
}

eliminarFumigacionCompleto().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
