/**
 * Script de migración y transferencia completa de SQLite (agricola.db) a MySQL / MariaDB
 * Base de Datos destino: servicios_agricolas
 * Proyecto: Servicios Agrícolas (SIGAM)
 */

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, 'agricola.db');
const SQL_OUTPUT_PATH = path.join(__dirname, '..', 'servicios_agricolas_mysql.sql');

function findMySQLBinary() {
    const candidates = [
        'C:\\Users\\admin\\Desktop\\XAMPP\\mysql\\bin\\mysql.exe',
        'C:\\xampp\\mysql\\bin\\mysql.exe',
        'mysql.exe'
    ];
    for (const p of candidates) {
        if (p === 'mysql.exe') return p;
        if (fs.existsSync(p)) return p;
    }
    return candidates[0];
}

const MYSQL_BIN = findMySQLBinary();

console.log('===============================================================');
console.log('   TRANSFERENCIA DE BASE DE DATOS: SQLite ➔ MySQL (servicios_agricolas)');
console.log('===============================================================\n');

if (!fs.existsSync(DB_PATH)) {
    console.error('❌ No se encontró la base de datos SQLite en:', DB_PATH);
    process.exit(1);
}

const db = new DatabaseSync(DB_PATH);

// Helper para escapar valores SQL para MySQL
function escapeSqlValue(val) {
    if (val === null || val === undefined) return 'NULL';
    if (typeof val === 'number') return val.toString();
    if (typeof val === 'boolean') return val ? '1' : '0';
    
    // Escapar strings
    const str = String(val)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n');
    return `'${str}'`;
}

// 1. Encabezado y creación de Base de Datos
let sql = `-- =============================================================================
-- Base de Datos: servicios_agricolas (MySQL / MariaDB)
-- Migrado automáticamente desde SQLite (agricola.db)
-- Fecha de generación: ${new Date().toISOString()}
-- =============================================================================

CREATE DATABASE IF NOT EXISTS \`servicios_agricolas\`
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE \`servicios_agricolas\`;

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
SET time_zone = '+00:00';

-- Limpieza preventiva
DROP TABLE IF EXISTS \`mantenciones\`;
DROP TABLE IF EXISTS \`faenas\`;
DROP TABLE IF EXISTS \`cotizaciones\`;
DROP TABLE IF EXISTS \`maquinarias\`;
DROP TABLE IF EXISTS \`trabajadores_requerimientos\`;
DROP TABLE IF EXISTS \`trabajadores\`;
DROP TABLE IF EXISTS \`requerimientos_maquinaria\`;
DROP TABLE IF EXISTS \`proveedores\`;
DROP TABLE IF EXISTS \`operadores\`;
DROP TABLE IF EXISTS \`herramientas\`;
DROP TABLE IF EXISTS \`clientes\`;
DROP TABLE IF EXISTS \`servicios\`;
DROP TABLE IF EXISTS \`categorias\`;
DROP TABLE IF EXISTS \`cargos\`;
DROP TABLE IF EXISTS \`roles\`;
DROP TABLE IF EXISTS \`tipos_maquinaria\`;
DROP TABLE IF EXISTS \`usuarios\`;

-- =============================================================================
-- DDL: ESTRUCTURA DE TABLAS (InnoDB + utf8mb4)
-- =============================================================================

CREATE TABLE \`cargos\` (
    \`id_cargo\` INT AUTO_INCREMENT PRIMARY KEY,
    \`nombre_cargo\` VARCHAR(150) NOT NULL UNIQUE,
    \`descripcion\` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`roles\` (
    \`id_rol\` INT AUTO_INCREMENT PRIMARY KEY,
    \`nombre_rol\` VARCHAR(150) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`categorias\` (
    \`id\` VARCHAR(100) PRIMARY KEY,
    \`nombre\` VARCHAR(255) NOT NULL,
    \`descripcion\` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`servicios\` (
    \`id\` VARCHAR(100) PRIMARY KEY,
    \`nombre\` VARCHAR(255) NOT NULL,
    \`unidad\` VARCHAR(150) NOT NULL,
    \`tarifa_estimada\` INT NOT NULL,
    \`descripcion\` TEXT NULL,
    \`icono\` VARCHAR(150) NULL,
    \`pagina_detalle\` VARCHAR(255) NULL,
    \`consumo_litros_hora\` DOUBLE NULL DEFAULT 0,
    \`costo_hora_operador\` DOUBLE NULL DEFAULT 0,
    \`costo_insumos_base\` DOUBLE NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`tipos_maquinaria\` (
    \`id_tipo_maquinaria\` INT AUTO_INCREMENT PRIMARY KEY,
    \`nombre_tipo\` VARCHAR(150) NOT NULL UNIQUE,
    \`descripcion\` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`requerimientos_maquinaria\` (
    \`id_requerimiento\` INT AUTO_INCREMENT PRIMARY KEY,
    \`nombre_requerimiento\` VARCHAR(150) NOT NULL UNIQUE,
    \`descripcion\` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`clientes\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`nombre\` VARCHAR(255) NOT NULL,
    \`rut\` VARCHAR(100) NULL,
    \`predio_defecto\` TEXT NULL,
    \`telefono\` VARCHAR(255) NULL,
    \`email\` VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`proveedores\` (
    \`id_proveedor\` INT AUTO_INCREMENT PRIMARY KEY,
    \`rut\` VARCHAR(100) NOT NULL UNIQUE,
    \`razon_social\` VARCHAR(255) NOT NULL,
    \`contacto_nombre\` VARCHAR(255) NULL,
    \`telefono\` VARCHAR(255) NULL,
    \`email\` VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`herramientas\` (
    \`id_herramienta\` INT AUTO_INCREMENT PRIMARY KEY,
    \`codigo_herramienta\` VARCHAR(100) NOT NULL UNIQUE,
    \`nombre\` VARCHAR(255) NOT NULL,
    \`marca\` VARCHAR(255) NULL,
    \`estado\` VARCHAR(150) NOT NULL DEFAULT 'Disponible',
    \`observaciones\` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`operadores\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`nombre_completo\` VARCHAR(255) NOT NULL,
    \`rut\` VARCHAR(100) NULL,
    \`licencia_tipo\` VARCHAR(150) NULL,
    \`licencia_vencimiento\` DATE NOT NULL,
    \`estado\` VARCHAR(150) NULL DEFAULT 'Activo',
    \`maquinarias_aptas\` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`usuarios\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`username\` VARCHAR(100) NOT NULL UNIQUE,
    \`password_hash\` TEXT NOT NULL,
    \`nombre_completo\` VARCHAR(255) NOT NULL,
    \`rol\` VARCHAR(150) NULL DEFAULT 'operador',
    \`fecha_registro\` DATETIME NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`trabajadores\` (
    \`id_trabajador\` INT AUTO_INCREMENT PRIMARY KEY,
    \`rut\` VARCHAR(100) NOT NULL UNIQUE,
    \`nombre\` VARCHAR(255) NOT NULL,
    \`apellido\` VARCHAR(255) NOT NULL,
    \`telefono\` VARCHAR(255) NULL,
    \`email\` VARCHAR(255) NULL,
    \`id_cargo\` INT NULL,
    \`estado\` VARCHAR(150) NOT NULL DEFAULT 'Activo',
    INDEX \`idx_trabajadores_cargo\` (\`id_cargo\`),
    CONSTRAINT \`fk_trabajadores_cargo\` FOREIGN KEY (\`id_cargo\`) REFERENCES \`cargos\` (\`id_cargo\`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`trabajadores_requerimientos\` (
    \`id_trabajador\` INT NOT NULL,
    \`id_requerimiento\` INT NOT NULL,
    \`fecha_acreditacion\` DATE NOT NULL,
    PRIMARY KEY (\`id_trabajador\`, \`id_requerimiento\`),
    INDEX \`idx_tr_req\` (\`id_requerimiento\`),
    CONSTRAINT \`fk_tr_trabajador\` FOREIGN KEY (\`id_trabajador\`) REFERENCES \`trabajadores\` (\`id_trabajador\`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT \`fk_tr_req\` FOREIGN KEY (\`id_requerimiento\`) REFERENCES \`requerimientos_maquinaria\` (\`id_requerimiento\`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`maquinarias\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`nombre\` VARCHAR(255) NOT NULL,
    \`categoria_id\` VARCHAR(100) NOT NULL,
    \`servicio_id\` VARCHAR(100) NULL,
    \`especificacion_label\` VARCHAR(255) NULL,
    \`especificacion_valor\` VARCHAR(255) NULL,
    \`tarifa_base\` INT NULL DEFAULT 0,
    \`precio_texto\` VARCHAR(255) NULL,
    \`estado\` VARCHAR(150) NULL DEFAULT 'Disponible',
    \`imagen_url\` TEXT NULL,
    \`codigo_interno\` VARCHAR(150) NULL,
    \`patente\` VARCHAR(150) NULL,
    \`marca\` VARCHAR(255) NULL,
    \`modelo\` VARCHAR(255) NULL,
    \`horometro_actual\` DOUBLE NULL DEFAULT 0,
    \`fecha_baja\` DATE NULL,
    \`motivo_baja\` TEXT NULL,
    INDEX \`idx_maq_categoria\` (\`categoria_id\`),
    INDEX \`idx_maq_servicio\` (\`servicio_id\`),
    CONSTRAINT \`fk_maquinarias_categoria\` FOREIGN KEY (\`categoria_id\`) REFERENCES \`categorias\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT \`fk_maquinarias_servicio\` FOREIGN KEY (\`servicio_id\`) REFERENCES \`servicios\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`cotizaciones\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`folio\` VARCHAR(100) NOT NULL UNIQUE,
    \`cliente_nombre\` VARCHAR(255) NOT NULL,
    \`cliente_telefono\` VARCHAR(255) NOT NULL,
    \`cliente_email\` VARCHAR(255) NULL,
    \`ubicacion\` TEXT NOT NULL,
    \`servicio_id\` VARCHAR(100) NOT NULL,
    \`maquinaria_id\` INT NULL,
    \`cantidad\` DOUBLE NOT NULL,
    \`unidad\` VARCHAR(150) NOT NULL,
    \`precio_unitario\` INT NOT NULL,
    \`total_estimado\` INT NOT NULL,
    \`detalles\` TEXT NULL,
    \`estado\` VARCHAR(150) NULL DEFAULT 'Pendiente',
    \`fecha_creacion\` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX \`idx_cotiz_servicio\` (\`servicio_id\`),
    INDEX \`idx_cotiz_maquinaria\` (\`maquinaria_id\`),
    CONSTRAINT \`fk_cotizaciones_servicio\` FOREIGN KEY (\`servicio_id\`) REFERENCES \`servicios\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT \`fk_cotizaciones_maquinaria\` FOREIGN KEY (\`maquinaria_id\`) REFERENCES \`maquinarias\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`faenas\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`codigo_faena\` VARCHAR(100) NOT NULL UNIQUE,
    \`cliente_id\` INT NOT NULL,
    \`servicio_id\` VARCHAR(100) NOT NULL,
    \`maquinaria_id\` INT NOT NULL,
    \`operador_id\` INT NOT NULL,
    \`predio_ubicacion\` TEXT NOT NULL,
    \`hectareas\` DOUBLE NOT NULL,
    \`fecha_inicio\` DATE NOT NULL,
    \`fecha_termino\` DATE NOT NULL,
    \`horometro_inicial\` DOUBLE NOT NULL,
    \`horometro_final\` DOUBLE NULL,
    \`horas_totales\` DOUBLE NULL,
    \`observaciones\` TEXT NULL,
    \`estado\` VARCHAR(150) NULL DEFAULT 'En Ejecución',
    \`fecha_registro\` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    \`litros_petroleo\` DOUBLE NULL DEFAULT 0,
    \`precio_litro_combustible\` DOUBLE NULL DEFAULT 1050,
    \`costo_operador\` DOUBLE NULL DEFAULT 0,
    \`ingreso_total\` DOUBLE NULL DEFAULT 0,
    \`gastos_totales\` DOUBLE NULL DEFAULT 0,
    \`ganancia_neta\` DOUBLE NULL DEFAULT 0,
    INDEX \`idx_faenas_cliente\` (\`cliente_id\`),
    INDEX \`idx_faenas_servicio\` (\`servicio_id\`),
    INDEX \`idx_faenas_maquinaria\` (\`maquinaria_id\`),
    INDEX \`idx_faenas_operador\` (\`operador_id\`),
    CONSTRAINT \`fk_faenas_cliente\` FOREIGN KEY (\`cliente_id\`) REFERENCES \`clientes\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT \`fk_faenas_servicio\` FOREIGN KEY (\`servicio_id\`) REFERENCES \`servicios\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT \`fk_faenas_maquinaria\` FOREIGN KEY (\`maquinaria_id\`) REFERENCES \`maquinarias\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT \`fk_faenas_operador\` FOREIGN KEY (\`operador_id\`) REFERENCES \`operadores\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`mantenciones\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`maquinaria_id\` INT NOT NULL,
    \`tipo\` VARCHAR(255) NOT NULL,
    \`fecha_programada\` DATE NOT NULL,
    \`fecha_realizada\` DATE NULL,
    \`responsable_taller\` VARCHAR(255) NOT NULL,
    \`descripcion\` TEXT NOT NULL,
    \`costo_estimado\` INT NULL DEFAULT 0,
    \`estado\` VARCHAR(150) NULL DEFAULT 'Programada',
    \`observaciones\` TEXT NULL,
    \`fecha_registro\` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX \`idx_maint_maquinaria\` (\`maquinaria_id\`),
    CONSTRAINT \`fk_mantenciones_maquinaria\` FOREIGN KEY (\`maquinaria_id\`) REFERENCES \`maquinarias\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DML: INSERCIÓN DE DATOS TRANSFERIDOS
-- =============================================================================
`;

// Orden de tablas para respetar claves foráneas
const ordenTablas = [
    'cargos',
    'roles',
    'categorias',
    'servicios',
    'tipos_maquinaria',
    'requerimientos_maquinaria',
    'clientes',
    'proveedores',
    'herramientas',
    'operadores',
    'usuarios',
    'trabajadores',
    'trabajadores_requerimientos',
    'maquinarias',
    'cotizaciones',
    'faenas',
    'mantenciones'
];

let totalFilas = 0;
const resumen = {};

for (const tabla of ordenTablas) {
    const rows = db.prepare(`SELECT * FROM ${tabla}`).all();
    resumen[tabla] = rows.length;
    totalFilas += rows.length;

    if (rows.length === 0) continue;

    sql += `\n-- Datos para la tabla: \`${tabla}\` (${rows.length} registros)\n`;
    
    // Obtener nombres de columnas del primer objeto
    const cols = Object.keys(rows[0]);
    const colsEscaped = cols.map(c => `\`${c}\``).join(', ');

    const valuesList = rows.map(r => {
        const vals = cols.map(c => escapeSqlValue(r[c]));
        return `(${vals.join(', ')})`;
    });

    sql += `INSERT INTO \`${tabla}\` (${colsEscaped}) VALUES\n${valuesList.join(',\n')};\n`;
}

sql += `\nSET FOREIGN_KEY_CHECKS = 1;\n`;
sql += `-- =============================================================================\n`;
sql += `-- Fin del Script de Migración (${totalFilas} registros en 17 tablas)\n`;
sql += `-- =============================================================================\n`;

// Guardar el archivo SQL
fs.writeFileSync(SQL_OUTPUT_PATH, sql, 'utf8');
console.log(`✅ Archivo SQL para MySQL generado exitosamente en:\n   ${SQL_OUTPUT_PATH}`);

// 2. Si MySQL de XAMPP está disponible, ejecutar la importación directamente
if (fs.existsSync(MYSQL_BIN)) {
    console.log('\n⚙️  Importando directamente en el servidor MySQL / MariaDB local...');
    try {
        // Ejecutar script con mysql.exe
        execSync(`"${MYSQL_BIN}" -u root < "${SQL_OUTPUT_PATH}"`, { stdio: 'pipe' });
        console.log('✅ Base de datos `servicios_agricolas` creada e importada exitosamente en MySQL!');

        // Verificar tablas en MySQL
        const checkResult = execSync(`"${MYSQL_BIN}" -u root -e "USE servicios_agricolas; SHOW TABLES;"`, { encoding: 'utf8' });
        console.log('\n📋 Tablas verificadas en MySQL (servicios_agricolas):');
        console.log(checkResult);
    } catch (err) {
        console.warn('⚠️  No se pudo importar directamente por CLI:', err.message);
        console.log('   Puedes importar manualmente el archivo servicios_agricolas_mysql.sql en phpMyAdmin o MySQL Workbench.');
    }
}

console.log('\n--- RESUMEN DE REGISTROS TRANSFERIDOS ---');
for (const [tbl, cnt] of Object.entries(resumen)) {
    console.log(`• ${tbl.padEnd(28)}: ${cnt} filas`);
}
console.log('-----------------------------------------');
console.log(`Total acumulado: ${totalFilas} filas listas en MySQL.`);
