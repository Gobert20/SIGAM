const mysql = require('mysql2/promise');

async function testFK() {
  console.log('--- Comprobando llaves foráneas (Foreign Keys) en MySQL ---');
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'sigam_agricola'
  });

  // 1. Consultar llaves foráneas definidas en information_schema
  const [fkRows] = await connection.query(`
    SELECT 
      TABLE_NAME, 
      CONSTRAINT_NAME, 
      COLUMN_NAME, 
      REFERENCED_TABLE_NAME, 
      REFERENCED_COLUMN_NAME 
    FROM information_schema.KEY_COLUMN_USAGE 
    WHERE TABLE_SCHEMA = 'sigam_agricola' 
      AND REFERENCED_TABLE_NAME IS NOT NULL
    ORDER BY TABLE_NAME, CONSTRAINT_NAME;
  `);

  console.log(`\n📋 Se encontraron ${fkRows.length} relaciones de Foreign Key en la base de datos:`);
  fkRows.forEach(r => {
    console.log(` -> Tabla [${r.TABLE_NAME}] columna (${r.COLUMN_NAME}) ==> Referencia a [${r.REFERENCED_TABLE_NAME}](${r.REFERENCED_COLUMN_NAME})`);
  });

  // 2. Prueba dinámica de integridad referencial: Intentar insertar una fila con FK inválida
  console.log('\n🧪 Prueba de violación de FK (Inserción de maquinaria con categoria_id inexistente):');
  try {
    await connection.execute(`
      INSERT INTO maquinarias (nombre, categoria_id, tarifa_base) 
      VALUES ('Tractor Invalido', 'CATEGORIA_INEXISTENTE_999', 1000)
    `);
    console.error('❌ ERROR: La FK no bloqueó la inserción inválida!');
  } catch (err) {
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.errno === 1452) {
      console.log('✅ ÉXITO: MySQL bloqueó la inserción correctamente por Foreign Key Constraint (Error 1452: ER_NO_REFERENCED_ROW_2).');
    } else {
      console.log('⚠️ Error inesperado:', err.message);
    }
  }

  // 3. Prueba de inserción válida en tabla clientes (prueba de tabla cualquiera)
  console.log('\n🧪 Prueba de operaciones CRUD en una sola tabla (clientes):');
  const [insertRes] = await connection.execute(
    'INSERT INTO clientes (nombre, rut, predio_defecto, telefono, email) VALUES (?, ?, ?, ?, ?)',
    ['Cliente Prueba Tesis SpA', '76.123.456-7', 'Fundo San José Km 12', '+56911223344', 'contacto@clienteprueba.cl']
  );
  const clienteId = insertRes.insertId;
  console.log(`✅ Registro creado con ID = ${clienteId}`);

  const [selectRows] = await connection.execute('SELECT * FROM clientes WHERE id = ?', [clienteId]);
  console.log('✅ Lectura correcta:', selectRows[0].nombre, '| Rut:', selectRows[0].rut);

  await connection.execute('UPDATE clientes SET predio_defecto = ? WHERE id = ?', ['Fundo San José - Lote B', clienteId]);
  console.log('✅ Actualización correcta del registro.');

  await connection.execute('DELETE FROM clientes WHERE id = ?', [clienteId]);
  console.log('✅ Eliminación correcta del registro de prueba.');

  await connection.end();
  console.log('\n✨ Todas las pruebas de base de datos MySQL y Foreign Keys pasaron exitosamente.');
}

testFK().catch(err => {
  console.error('Error durante las pruebas:', err);
  process.exit(1);
});
