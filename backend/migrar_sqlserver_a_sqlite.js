/**
 * Script de migración de Microsoft SQL Server (.sql) a SQLite (.db)
 * Agrícola Santa Marta y Zúñiga SpA - SIGAM
 */

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const SQL_FILE_PATH = 'C:\\Users\\molin\\Downloads\\sigam_agricola_sqlserver.sql';
const DB_PATH = path.join(__dirname, 'agricola.db');
const BACKUP_PATH = path.join(__dirname, `agricola.db.bak_${Date.now()}`);

console.log('=== INICIANDO MIGRACIÓN DE SQL SERVER A SQLITE ===');

if (!fs.existsSync(SQL_FILE_PATH)) {
    console.error('No se encontró el archivo SQL:', SQL_FILE_PATH);
    process.exit(1);
}

// Backup previo de la base de datos si existe
if (fs.existsSync(DB_PATH)) {
    console.log(`Creando respaldo de BD actual en: ${BACKUP_PATH}`);
    fs.copyFileSync(DB_PATH, BACKUP_PATH);
}

// Inicializar SQLite
const db = new DatabaseSync(DB_PATH);

// Configuraciones críticas para evitar desconexiones y bloqueos (especialmente en OneDrive)
db.exec(`
    PRAGMA foreign_keys = OFF;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA synchronous = NORMAL;
`);

// Leer archivo SQL
const sqlContent = fs.readFileSync(SQL_FILE_PATH, 'utf8');

// Definición DDL optimizada para SQLite
const schemaSqlite = `
DROP TABLE IF EXISTS mantenciones;
DROP TABLE IF EXISTS faenas;
DROP TABLE IF EXISTS cotizaciones;
DROP TABLE IF EXISTS maquinarias;
DROP TABLE IF EXISTS trabajadores_requerimientos;
DROP TABLE IF EXISTS trabajadores;
DROP TABLE IF EXISTS requerimientos_maquinaria;
DROP TABLE IF EXISTS proveedores;
DROP TABLE IF EXISTS operadores;
DROP TABLE IF EXISTS herramientas;
DROP TABLE IF EXISTS clientes;
DROP TABLE IF EXISTS servicios;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS cargos;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS tipos_maquinaria;
DROP TABLE IF EXISTS usuarios;

CREATE TABLE cargos (
    id_cargo INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_cargo TEXT NOT NULL UNIQUE,
    descripcion TEXT
);

CREATE TABLE categorias (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    descripcion TEXT
);

CREATE TABLE clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    rut TEXT,
    predio_defecto TEXT,
    telefono TEXT,
    email TEXT
);

CREATE TABLE herramientas (
    id_herramienta INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_herramienta TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    marca TEXT,
    estado TEXT NOT NULL DEFAULT 'Disponible',
    observaciones TEXT
);

CREATE TABLE operadores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_completo TEXT NOT NULL,
    rut TEXT,
    licencia_tipo TEXT,
    licencia_vencimiento DATE NOT NULL,
    estado TEXT DEFAULT 'Activo',
    maquinarias_aptas TEXT
);

CREATE TABLE proveedores (
    id_proveedor INTEGER PRIMARY KEY AUTOINCREMENT,
    rut TEXT NOT NULL UNIQUE,
    razon_social TEXT NOT NULL,
    contacto_nombre TEXT,
    telefono TEXT,
    email TEXT
);

CREATE TABLE requerimientos_maquinaria (
    id_requerimiento INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_requerimiento TEXT NOT NULL UNIQUE,
    descripcion TEXT
);

CREATE TABLE roles (
    id_rol INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_rol TEXT NOT NULL UNIQUE
);

CREATE TABLE servicios (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    unidad TEXT NOT NULL,
    tarifa_estimada INTEGER NOT NULL,
    descripcion TEXT,
    icono TEXT,
    pagina_detalle TEXT
);

CREATE TABLE tipos_maquinaria (
    id_tipo_maquinaria INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_tipo TEXT NOT NULL UNIQUE,
    descripcion TEXT
);

CREATE TABLE usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    nombre_completo TEXT NOT NULL,
    rol TEXT DEFAULT 'operador',
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE trabajadores (
    id_trabajador INTEGER PRIMARY KEY AUTOINCREMENT,
    rut TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    apellido TEXT NOT NULL,
    telefono TEXT,
    email TEXT,
    id_cargo INTEGER,
    estado TEXT NOT NULL DEFAULT 'Activo',
    FOREIGN KEY (id_cargo) REFERENCES cargos (id_cargo)
);

CREATE TABLE trabajadores_requerimientos (
    id_trabajador INTEGER NOT NULL,
    id_requerimiento INTEGER NOT NULL,
    fecha_acreditacion DATE NOT NULL,
    PRIMARY KEY (id_trabajador, id_requerimiento),
    FOREIGN KEY (id_requerimiento) REFERENCES requerimientos_maquinaria (id_requerimiento),
    FOREIGN KEY (id_trabajador) REFERENCES trabajadores (id_trabajador)
);

CREATE TABLE maquinarias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    categoria_id TEXT NOT NULL,
    servicio_id TEXT,
    especificacion_label TEXT,
    especificacion_valor TEXT,
    tarifa_base INTEGER DEFAULT 0,
    precio_texto TEXT,
    estado TEXT DEFAULT 'Disponible',
    imagen_url TEXT,
    codigo_interno TEXT,
    patente TEXT,
    marca TEXT,
    modelo TEXT,
    horometro_actual REAL DEFAULT 0,
    fecha_baja DATE,
    motivo_baja TEXT,
    FOREIGN KEY (servicio_id) REFERENCES servicios (id),
    FOREIGN KEY (categoria_id) REFERENCES categorias (id)
);

CREATE TABLE cotizaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    folio TEXT NOT NULL UNIQUE,
    cliente_nombre TEXT NOT NULL,
    cliente_telefono TEXT NOT NULL,
    cliente_email TEXT,
    ubicacion TEXT NOT NULL,
    servicio_id TEXT NOT NULL,
    maquinaria_id INTEGER,
    cantidad REAL NOT NULL,
    unidad TEXT NOT NULL,
    precio_unitario INTEGER NOT NULL,
    total_estimado INTEGER NOT NULL,
    detalles TEXT,
    estado TEXT DEFAULT 'Pendiente',
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (maquinaria_id) REFERENCES maquinarias (id),
    FOREIGN KEY (servicio_id) REFERENCES servicios (id)
);

CREATE TABLE faenas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_faena TEXT NOT NULL UNIQUE,
    cliente_id INTEGER NOT NULL,
    servicio_id TEXT NOT NULL,
    maquinaria_id INTEGER NOT NULL,
    operador_id INTEGER NOT NULL,
    predio_ubicacion TEXT NOT NULL,
    hectareas REAL NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_termino DATE NOT NULL,
    horometro_inicial REAL NOT NULL,
    horometro_final REAL,
    horas_totales REAL,
    observaciones TEXT,
    estado TEXT DEFAULT 'En Ejecución',
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (operador_id) REFERENCES operadores (id),
    FOREIGN KEY (maquinaria_id) REFERENCES maquinarias (id),
    FOREIGN KEY (servicio_id) REFERENCES servicios (id),
    FOREIGN KEY (cliente_id) REFERENCES clientes (id)
);

CREATE TABLE mantenciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    maquinaria_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    fecha_programada DATE NOT NULL,
    fecha_realizada DATE,
    responsable_taller TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    costo_estimado INTEGER DEFAULT 0,
    estado TEXT DEFAULT 'Programada',
    observaciones TEXT,
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (maquinaria_id) REFERENCES maquinarias (id)
);
`;

console.log('Creando esquema limpio en SQLite...');
db.exec(schemaSqlite);

// Extraer INSERTs del archivo SQL Server y transformarlos a SQLite
const lines = sqlContent.split('\n');
let insertCount = 0;

for (let line of lines) {
    line = line.trim();
    if (!line.startsWith('INSERT INTO')) continue;

    // Transformar T-SQL a SQLite:
    // [dbo].[tabla] -> tabla
    // [columna] -> columna
    // N'texto' -> 'texto'
    let sqliteInsert = line
        .replace(/\[dbo\]\.\[([a-zA-Z0-9_]+)\]/g, '$1')
        .replace(/\[([a-zA-Z0-9_]+)\]/g, '$1')
        .replace(/N'((?:[^']|'')*)'/g, "'$1'");

    try {
        db.exec(sqliteInsert);
        insertCount++;
    } catch (err) {
        console.error('Error insertando fila:', sqliteInsert, '\nError:', err.message);
    }
}

// Reactivar claves foráneas
db.exec('PRAGMA foreign_keys = ON;');

console.log(`✅ Migración completada con éxito. Se insertaron ${insertCount} registros en SQLite.`);

// Resumen de registros por tabla
const tablas = [
    'cargos', 'categorias', 'clientes', 'herramientas', 'operadores',
    'proveedores', 'requerimientos_maquinaria', 'roles', 'servicios',
    'tipos_maquinaria', 'usuarios', 'trabajadores', 'trabajadores_requerimientos',
    'maquinarias', 'cotizaciones', 'faenas', 'mantenciones'
];

console.log('\n--- RESUMEN DE REGISTROS EN SQLITE ---');
for (const t of tablas) {
    const row = db.prepare(`SELECT COUNT(*) as total FROM ${t}`).get();
    console.log(`• ${t.padEnd(28)}: ${row.total} filas`);
}
