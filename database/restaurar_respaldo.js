const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function restaurar() {
  const backupFile = path.join(process.cwd(), 'database', 'backups', 'sigam_agricola_backup_pre_owasp.sql');
  if (!fs.existsSync(backupFile)) {
    console.error('No existe el archivo de respaldo:', backupFile);
    process.exit(1);
  }

  console.log('Restaurando base de datos sigam_agricola desde:', backupFile);
  const sql = fs.readFileSync(backupFile, 'utf8');

  const conn = await mysql.createConnection({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: '',
    database: 'sigam_agricola',
    multipleStatements: true
  });

  await conn.query(sql);
  console.log('✅ Base de datos restaurada al 100%');
  await conn.end();
}

restaurar().catch(err => {
  console.error('Error restaurando:', err);
  process.exit(1);
});
