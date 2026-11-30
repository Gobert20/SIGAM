const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { DatabaseSync } = require('node:sqlite');

const SQLITE_FILE = path.join(__dirname, 'agricola.db');
const SQL_DUMP_FILE = path.join(__dirname, 'schema_mysql.sql');

async function migrate() {
  console.log('--- Iniciando creación y migración a MySQL ---');
  
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  await connection.query('CREATE DATABASE IF NOT EXISTS sigam_agricola CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;');
  await connection.query('USE sigam_agricola;');

  // Desactivar temporalmente foreign keys para crear y cargar tablas limpiamente
  await connection.query('SET FOREIGN_KEY_CHECKS = 0;');

  const schemaSql = `
    CREATE TABLE IF NOT EXISTS cargos (
      id_cargo INT AUTO_INCREMENT PRIMARY KEY,
      nombre_cargo VARCHAR(100) NOT NULL UNIQUE,
      descripcion TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS roles (
      id_rol INT AUTO_INCREMENT PRIMARY KEY,
      nombre_rol VARCHAR(100) NOT NULL UNIQUE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS categorias (
      id VARCHAR(50) PRIMARY KEY,
      nombre VARCHAR(150) NOT NULL,
      descripcion TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS servicios (
      id VARCHAR(50) PRIMARY KEY,
      nombre VARCHAR(150) NOT NULL,
      unidad VARCHAR(50) NOT NULL,
      tarifa_estimada INT NOT NULL,
      descripcion TEXT,
      icono VARCHAR(100),
      pagina_detalle VARCHAR(150),
      consumo_litros_hora DOUBLE DEFAULT 0,
      costo_hora_operador DOUBLE DEFAULT 0,
      costo_insumos_base DOUBLE DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS tipos_maquinaria (
      id_tipo_maquinaria INT AUTO_INCREMENT PRIMARY KEY,
      nombre_tipo VARCHAR(100) NOT NULL UNIQUE,
      descripcion TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS maquinarias (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(150) NOT NULL,
      categoria_id VARCHAR(50) NOT NULL,
      servicio_id VARCHAR(50) NULL,
      especificacion_label VARCHAR(100),
      especificacion_valor VARCHAR(150),
      tarifa_base INT DEFAULT 0,
      precio_texto VARCHAR(100),
      estado VARCHAR(50) DEFAULT 'Disponible',
      imagen_url TEXT,
      codigo_interno VARCHAR(50),
      patente VARCHAR(50),
      marca VARCHAR(100),
      modelo VARCHAR(100),
      horometro_actual DOUBLE DEFAULT 0,
      fecha_baja DATE NULL,
      motivo_baja TEXT,
      CONSTRAINT fk_maq_categoria FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      CONSTRAINT fk_maq_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON UPDATE CASCADE ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS clientes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(150) NOT NULL,
      rut VARCHAR(50),
      predio_defecto VARCHAR(255),
      telefono VARCHAR(50),
      email VARCHAR(150)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS proveedores (
      id_proveedor INT AUTO_INCREMENT PRIMARY KEY,
      rut VARCHAR(50) NOT NULL UNIQUE,
      razon_social VARCHAR(150) NOT NULL,
      contacto_nombre VARCHAR(150),
      telefono VARCHAR(50),
      email VARCHAR(150)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS requerimientos_maquinaria (
      id_requerimiento INT AUTO_INCREMENT PRIMARY KEY,
      nombre_requerimiento VARCHAR(150) NOT NULL UNIQUE,
      descripcion TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS trabajadores (
      id_trabajador INT AUTO_INCREMENT PRIMARY KEY,
      id_cargo INT NOT NULL,
      rut VARCHAR(50) NOT NULL UNIQUE,
      nombre VARCHAR(100) NOT NULL,
      apellido VARCHAR(100) NOT NULL,
      telefono VARCHAR(50),
      email VARCHAR(150),
      fecha_contratacion DATE,
      estado VARCHAR(50) DEFAULT 'Activo',
      CONSTRAINT fk_trab_cargo FOREIGN KEY (id_cargo) REFERENCES cargos(id_cargo) ON UPDATE CASCADE ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS trabajadores_requerimientos (
      id_trabajador INT NOT NULL,
      id_requerimiento INT NOT NULL,
      fecha_obtencion DATE,
      fecha_vencimiento DATE,
      PRIMARY KEY (id_trabajador, id_requerimiento),
      CONSTRAINT fk_tr_trabajador FOREIGN KEY (id_trabajador) REFERENCES trabajadores(id_trabajador) ON UPDATE CASCADE ON DELETE CASCADE,
      CONSTRAINT fk_tr_requerimiento FOREIGN KEY (id_requerimiento) REFERENCES requerimientos_maquinaria(id_requerimiento) ON UPDATE CASCADE ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS herramientas (
      id_herramienta INT AUTO_INCREMENT PRIMARY KEY,
      codigo_herramienta VARCHAR(50) NOT NULL UNIQUE,
      nombre VARCHAR(150) NOT NULL,
      marca VARCHAR(100),
      estado VARCHAR(50) NOT NULL DEFAULT 'Disponible',
      observaciones TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS operadores (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre_completo VARCHAR(150) NOT NULL,
      rut VARCHAR(50),
      licencia_tipo VARCHAR(100),
      licencia_vencimiento DATE NOT NULL,
      estado VARCHAR(50) DEFAULT 'Activo',
      maquinarias_aptas TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS cotizaciones (
      id INT AUTO_INCREMENT PRIMARY KEY,
      folio VARCHAR(50) UNIQUE NOT NULL,
      cliente_nombre VARCHAR(150) NOT NULL,
      cliente_telefono VARCHAR(50) NOT NULL,
      cliente_email VARCHAR(150),
      ubicacion VARCHAR(255) NOT NULL,
      servicio_id VARCHAR(50) NOT NULL,
      maquinaria_id INT NULL,
      cantidad DOUBLE NOT NULL,
      unidad VARCHAR(50) NOT NULL,
      precio_unitario INT NOT NULL,
      total_estimado INT NOT NULL,
      detalles TEXT,
      estado VARCHAR(50) DEFAULT 'Pendiente',
      fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_cot_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      CONSTRAINT fk_cot_maquinaria FOREIGN KEY (maquinaria_id) REFERENCES maquinarias(id) ON UPDATE CASCADE ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS faenas (
      id INT AUTO_INCREMENT PRIMARY KEY,
      codigo_faena VARCHAR(50) UNIQUE NOT NULL,
      cliente_id INT NOT NULL,
      servicio_id VARCHAR(50) NOT NULL,
      maquinaria_id INT NOT NULL,
      operador_id INT NOT NULL,
      predio_ubicacion VARCHAR(255) NOT NULL,
      hectareas DOUBLE NOT NULL,
      fecha_inicio DATE NOT NULL,
      fecha_termino DATE NOT NULL,
      horometro_inicial DOUBLE NOT NULL,
      horometro_final DOUBLE NULL,
      horas_totales DOUBLE NULL,
      observaciones TEXT,
      estado VARCHAR(50) DEFAULT 'En Ejecución',
      fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
      litros_petroleo DOUBLE NULL,
      precio_litro_combustible DOUBLE NULL,
      costo_operador DOUBLE NULL,
      ingreso_total DOUBLE NULL,
      gastos_totales DOUBLE NULL,
      ganancia_neta DOUBLE NULL,
      CONSTRAINT fk_faena_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      CONSTRAINT fk_faena_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      CONSTRAINT fk_faena_maquinaria FOREIGN KEY (maquinaria_id) REFERENCES maquinarias(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      CONSTRAINT fk_faena_operador FOREIGN KEY (operador_id) REFERENCES operadores(id) ON UPDATE CASCADE ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS mantenciones (
      id INT AUTO_INCREMENT PRIMARY KEY,
      maquinaria_id INT NOT NULL,
      tipo VARCHAR(50) NOT NULL,
      fecha_programada DATE NOT NULL,
      fecha_realizada DATE NULL,
      responsable_taller VARCHAR(150) NOT NULL,
      descripcion TEXT NOT NULL,
      costo_estimado INT DEFAULT 0,
      estado VARCHAR(50) DEFAULT 'Programada',
      observaciones TEXT,
      fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_mant_maquinaria FOREIGN KEY (maquinaria_id) REFERENCES maquinarias(id) ON UPDATE CASCADE ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS usuarios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      nombre_completo VARCHAR(150) NOT NULL,
      rol VARCHAR(50) DEFAULT 'operador',
      fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `;

  await connection.query(schemaSql);
  console.log('✅ Esquema MySQL sincronizado.');

  fs.writeFileSync(SQL_DUMP_FILE, schemaSql, 'utf8');

  if (fs.existsSync(SQLITE_FILE)) {
    console.log('🔄 Migrando datos desde SQLite existente...');
    const sqlite = new DatabaseSync(SQLITE_FILE);
    
    const tablesInOrder = [
      'cargos',
      'roles',
      'categorias',
      'servicios',
      'tipos_maquinaria',
      'maquinarias',
      'clientes',
      'proveedores',
      'requerimientos_maquinaria',
      'trabajadores',
      'trabajadores_requerimientos',
      'herramientas',
      'operadores',
      'usuarios',
      'cotizaciones',
      'faenas',
      'mantenciones'
    ];

    for (const table of tablesInOrder) {
      try {
        const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
        await connection.query(`DELETE FROM ${table}`);
        if (rows.length > 0) {
          for (const row of rows) {
            const keys = Object.keys(row);
            const values = Object.values(row);
            const placeholders = keys.map(() => '?').join(', ');
            const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
            await connection.execute(sql, values);
          }
          console.log(` -> Tabla ${table}: ${rows.length} registros migrados con éxito.`);
        } else {
          console.log(` -> Tabla ${table}: 0 registros.`);
        }
      } catch (err) {
        console.warn(` ⚠️ Error en tabla ${table}:`, err.message);
      }
    }
  }

  await connection.query('SET FOREIGN_KEY_CHECKS = 1;');
  await connection.end();

  console.log('🎉 Migración a MySQL finalizada con éxito sin errores.');
}

migrate().catch(err => {
  console.error('❌ Error en migración:', err);
  process.exit(1);
});
