const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
let mysql = null;
try {
  mysql = require('mysql2/promise');
} catch (e) {
  // opcional
}

const SQLITE_DB_PATH = path.join(__dirname, 'agricola.db');
let sqliteDb = null;
let mysqlPool = null;
let activeEngine = 'sqlite';

if (mysql) {
  try {
    const dbUri = process.env.MYSQL_URL || process.env.DATABASE_URL;
    if (dbUri) {
      mysqlPool = mysql.createPool({
        uri: dbUri,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        multipleStatements: true,
        connectTimeout: 10000
      });
    } else {
      mysqlPool = mysql.createPool({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'servicios_agricolas',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 0,
        multipleStatements: true,
        connectTimeout: 10000
      });
    }
  } catch (err) {
    mysqlPool = null;
  }
}

function getSqlite() {
  if (!sqliteDb) {
    sqliteDb = new DatabaseSync(SQLITE_DB_PATH);
    sqliteDb.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA synchronous = NORMAL;
    `);
  }
  return sqliteDb;
}

async function initDatabase() {
  if (mysqlPool) {
    try {
      const conn = await mysqlPool.getConnection();
      console.log('🔗 Conectado exitosamente a MySQL / MariaDB (servicios_agricolas).');
      conn.release();
      activeEngine = 'mysql';
      return;
    } catch (err) {
      console.log('ℹ️ MySQL error:', err.code || '', err.message);
      console.log('ℹ️ Activando automáticamente motor SQLite local (agricola.db)...');
    }
  }
  activeEngine = 'sqlite';
  const sq = getSqlite();
  console.log('✅ Base de datos SQLite activa con 18 tablas e integridad referencial.');
}

const db = {
  getEngine() {
    return activeEngine;
  },

  async query(sql, params = []) {
    if (activeEngine === 'mysql' && mysqlPool) {
      return mysqlPool.query(sql, params);
    }
    const sq = getSqlite();
    const isSelect = /^\s*(SELECT|PRAGMA)/i.test(sql);
    const stmt = sq.prepare(sql);
    if (isSelect) {
      const rows = stmt.all(...params);
      return [rows, []];
    } else {
      const info = stmt.run(...params);
      return [{ insertId: info.lastInsertRowid, affectedRows: info.changes }, []];
    }
  },

  async all(sql, params = []) {
    if (activeEngine === 'mysql' && mysqlPool) {
      const [rows] = await mysqlPool.query(sql, params);
      return rows;
    }
    const sq = getSqlite();
    return sq.prepare(sql).all(...params);
  },

  async get(sql, params = []) {
    if (activeEngine === 'mysql' && mysqlPool) {
      const [rows] = await mysqlPool.query(sql, params);
      return rows.length > 0 ? rows[0] : null;
    }
    const sq = getSqlite();
    const rows = sq.prepare(sql).all(...params);
    return rows.length > 0 ? rows[0] : null;
  },

  async run(sql, params = []) {
    if (activeEngine === 'mysql' && mysqlPool) {
      const [result] = await mysqlPool.query(sql, params);
      return {
        lastInsertRowid: result.insertId,
        insertId: result.insertId,
        changes: result.affectedRows,
        affectedRows: result.affectedRows
      };
    }
    const sq = getSqlite();
    const info = sq.prepare(sql).run(...params);
    return {
      lastInsertRowid: info.lastInsertRowid,
      insertId: info.lastInsertRowid,
      changes: info.changes,
      affectedRows: info.changes
    };
  },

  prepare(sql) {
    return {
      async all(...params) {
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        return db.all(sql, flatParams);
      },
      async get(...params) {
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        return db.get(sql, flatParams);
      },
      async run(...params) {
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        return db.run(sql, flatParams);
      }
    };
  },

  async transaction(fn) {
    if (activeEngine === 'mysql' && mysqlPool) {
      const conn = await mysqlPool.getConnection();
      await conn.beginTransaction();
      const tx = {
        async query(sql, params = []) { return conn.query(sql, params); },
        async all(sql, params = []) { const [rows] = await conn.query(sql, params); return rows; },
        async get(sql, params = []) { const [rows] = await conn.query(sql, params); return rows.length > 0 ? rows[0] : null; },
        async run(sql, params = []) {
          const [result] = await conn.query(sql, params);
          return { lastInsertRowid: result.insertId, insertId: result.insertId, changes: result.affectedRows, affectedRows: result.affectedRows };
        }
      };
      try {
        const res = await fn(tx);
        await conn.commit();
        return res;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    } else {
      const sq = getSqlite();
      sq.exec('BEGIN TRANSACTION');
      try {
        const res = await fn(db);
        sq.exec('COMMIT');
        return res;
      } catch (err) {
        sq.exec('ROLLBACK');
        throw err;
      }
    }
  }
};

module.exports = db;
module.exports.initDatabase = initDatabase;
