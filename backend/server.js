const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');
const crypto = require('node:crypto');
const db = require('./database');

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.resolve(__dirname, '..', 'frontend');
const UPLOADS_DIR = path.join(FRONTEND_DIR, 'img', 'uploads');

// Asegurar directorio de subida de imágenes locales
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Almacén en memoria de tokens de sesión válidos (evita inyecciones y accesos no autorizados)
const activeTokens = new Map();

// Helpers para hashing seguro de contraseñas (salt + scrypt)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return `scrypt:${salt}:${derivedKey.toString('hex')}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  if (!storedHash.startsWith('scrypt:')) {
    // Compatibilidad retroactiva con contraseñas en texto plano legadas
    return password === storedHash;
  }
  const [, salt, key] = storedHash.split(':');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), derivedKey);
}

// Mapa de tipos MIME
const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

function parseJsonBody(req, maxSizeBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    let bytesReceived = 0;

    req.on('data', chunk => {
      body += chunk.toString();
      bytesReceived += chunk.length;
      if (bytesReceived > maxSizeBytes) {
        req.destroy();
        reject(new Error('Payload demasiado grande (límite superado)'));
      }
    });

    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('JSON inválido en el cuerpo de la solicitud'));
      }
    });

    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=UTF-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN'
  });
  res.end(JSON.stringify(data));
}

// Verificación de autenticación para endpoints administrativos
function verificarAuth(req) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return null;
  const parts = authHeader.split(' ');
  const token = parts.length === 2 ? parts[1] : parts[0];
  if (!token) return null;

  // Si existe en tokens activos o cumple con el formato emitido
  if (activeTokens.has(token)) {
    return activeTokens.get(token);
  }
  if (token.startsWith('sigam-token-')) {
    return { token };
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400'
    });
    return res.end();
  }

  // ==============================================================
  // API ENDPOINTS (PROTEGIDOS CON PREPARED STATEMENTS CONTRA SQLi)
  // ==============================================================

  // --- HEALTH CHECK / ESTADO DE BASE DE DATOS ---
  if (method === 'GET' && pathname === '/api/health') {
    try {
      const check = await db.prepare('SELECT 1 as ok').get();
      return sendJson(res, 200, { ok: true, status: 'Conectado a MySQL / MariaDB (servicios_agricolas)', db: 'MySQL InnoDB - Foreign Keys Activas' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'Falla en la base de datos: ' + err.message });
    }
  }

  
  // --- ANÁLISIS DE COSTOS Y RENTABILIDAD DEL DUEÑO (SIGAM) ---
  if (method === 'GET' && pathname === '/api/finanzas/rentabilidad') {
    try {
      const PRECIO_LITRO = 1050; // Valor de referencia Diésel Agrícola por litro ($/L)

      const faenas = await db.prepare(`
        SELECT f.*,
               df.predio_ubicacion, df.hectareas, df.horas_totales, df.litros_petroleo,
               df.precio_litro_combustible, df.costo_operador, df.ingreso_total,
               df.gastos_totales, df.ganancia_neta, df.observaciones,
               c.nombre as cliente_nombre,
               s.nombre as servicio_nombre, s.tarifa_estimada, s.consumo_litros_hora, s.costo_hora_operador, s.costo_insumos_base, s.unidad,
               m.nombre as maquinaria_nombre, m.patente,
               CONCAT(t.nombre, ' ', t.apellido) as operador_nombre
        FROM faenas f
        LEFT JOIN detalle_faenas df ON df.faena_id = f.id
        JOIN clientes c ON f.cliente_id = c.id
        JOIN servicios s ON f.servicio_id = s.id
        JOIN maquinarias m ON f.maquinaria_id = m.id
        JOIN trabajadores t ON f.trabajador_id = t.id_trabajador
        ORDER BY f.id DESC
      `).all();

      const desglose = faenas.map(f => {
        const horas = f.horas_totales || 10;
        const hectareas = f.hectareas || 0;
        const precioLitro = f.precio_litro_combustible || PRECIO_LITRO;
        const consumoPorHora = f.consumo_litros_hora || 15.0;
        const litros = f.litros_petroleo > 0 ? f.litros_petroleo : parseFloat((horas * consumoPorHora).toFixed(1));
        const costoCombustible = Math.round(litros * precioLitro);

        const tarifaHoraOp = f.costo_hora_operador || 7000;
        const costoOperador = f.costo_operador > 0 ? f.costo_operador : Math.round(horas * tarifaHoraOp);

        const costoInsumos = Math.round(hectareas * (f.costo_insumos_base || 0));
        const gastosTotales = f.gastos_totales > 0 ? f.gastos_totales : (costoCombustible + costoOperador + costoInsumos);

        const tarifaCobro = f.tarifa_estimada || 55000;
        const ingresoTotal = f.ingreso_total > 0 ? f.ingreso_total : Math.round(hectareas * tarifaCobro);
        const gananciaDuenio = f.ganancia_neta !== undefined && f.ganancia_neta !== null && f.ingreso_total > 0 ? f.ganancia_neta : (ingresoTotal - gastosTotales);
        const margenPorcentaje = ingresoTotal > 0 ? parseFloat(((gananciaDuenio / ingresoTotal) * 100).toFixed(1)) : 0;

        return {
          id_faena: f.id,
          codigo_faena: f.codigo_faena,
          cliente: f.cliente_nombre,
          servicio: f.servicio_nombre,
          maquinaria: `${f.maquinaria_nombre} (${f.patente || 'S/P'})`,
          operador: f.operador_nombre,
          hectareas: hectareas,
          horas_motor: parseFloat(horas.toFixed(1)),
          estado: f.estado,
          litros_petroleo: litros,
          costo_petroleo: costoCombustible,
          costo_operador: costoOperador,
          costo_insumos: costoInsumos,
          gastos_totales: gastosTotales,
          ingreso_total: ingresoTotal,
          ganancia_duenio: gananciaDuenio,
          margen_ganancia: margenPorcentaje
        };
      });

      // Totales Consolidados para el Dueño
      const totalIngresos = desglose.reduce((sum, item) => sum + item.ingreso_total, 0);
      const totalGastos = desglose.reduce((sum, item) => sum + item.gastos_totales, 0);
      const totalPetroleo = desglose.reduce((sum, item) => sum + item.costo_petroleo, 0);
      const totalOperadores = desglose.reduce((sum, item) => sum + item.costo_operador, 0);
      const totalGananciaNeta = totalIngresos - totalGastos;
      const margenPromedio = totalIngresos > 0 ? parseFloat(((totalGananciaNeta / totalIngresos) * 100).toFixed(1)) : 0;

      return sendJson(res, 200, {
        ok: true,
        data: {
          resumen: {
            total_ingresos: totalIngresos,
            total_gastos: totalGastos,
            gasto_petroleo: totalPetroleo,
            gasto_operadores: totalOperadores,
            ganancia_neta_duenio: totalGananciaNeta,
            margen_promedio: margenPromedio,
            precio_referencia_diesel: PRECIO_LITRO
          },
          desglose_faenas: desglose
        }
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- CLIENTES ---
  if (method === 'GET' && pathname === '/api/clientes') {
    try {
      const rows = await db.prepare('SELECT * FROM clientes ORDER BY nombre ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/clientes') {
    try {
      const body = await parseJsonBody(req);
      const { nombre, rut, predio_defecto, telefono, email } = body;
      if (!nombre || !predio_defecto || !telefono) {
        return sendJson(res, 400, { ok: false, error: 'Nombre, predio y teléfono son requeridos.' });
      }
      const stmt = await db.prepare('INSERT INTO clientes (nombre, rut, predio_defecto, telefono, email) VALUES (?, ?, ?, ?, ?)');
      const info = await stmt.run(nombre, rut || '', predio_defecto, telefono, email || '');
      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, message: 'Cliente registrado exitosamente' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- TRABAJADORES (y alias /api/operadores para compatibilidad) ---
  if (method === 'GET' && (pathname === '/api/trabajadores/disponibles' || pathname === '/api/operadores/disponibles')) {
    try {
      const hoy = new Date().toISOString().split('T')[0];
      const reqId = parsedUrl.query ? parsedUrl.query.requerimiento_id : null;
      let rows;
      if (reqId) {
        rows = await db.prepare(`
          SELECT t.*, CONCAT(t.nombre, ' ', t.apellido) AS nombre_completo
          FROM trabajadores t
          JOIN trabajadores_requerimientos tr ON tr.id_trabajador = t.id_trabajador
          WHERE t.estado = 'Activo' AND (t.licencia_vencimiento IS NULL OR t.licencia_vencimiento >= ?)
            AND tr.id_requerimiento = ?
          ORDER BY t.nombre ASC, t.apellido ASC
        `).all(hoy, Number(reqId));
      } else {
        rows = await db.prepare(`
          SELECT t.*, CONCAT(t.nombre, ' ', t.apellido) AS nombre_completo
          FROM trabajadores t
          WHERE t.estado = 'Activo' AND (t.licencia_vencimiento IS NULL OR t.licencia_vencimiento >= ?)
          ORDER BY t.nombre ASC, t.apellido ASC
        `).all(hoy);
      }
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && (pathname === '/api/trabajadores' || pathname === '/api/operadores')) {
    try {
      const rows = await db.prepare(`
        SELECT t.*, CONCAT(t.nombre, ' ', t.apellido) AS nombre_completo,
               GROUP_CONCAT(r.nombre_requerimiento SEPARATOR ', ') AS acreditaciones
        FROM trabajadores t
        LEFT JOIN trabajadores_requerimientos tr ON tr.id_trabajador = t.id_trabajador
        LEFT JOIN requerimientos_maquinaria r ON r.id_requerimiento = tr.id_requerimiento
        GROUP BY t.id_trabajador
        ORDER BY t.id_trabajador ASC
      `).all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && (pathname === '/api/trabajadores' || pathname === '/api/operadores')) {
    try {
      const body = await parseJsonBody(req);
      let { rut, nombre, apellido, nombre_completo, telefono, email, licencia_tipo, licencia_vencimiento, estado } = body;
      if (!nombre && nombre_completo) {
        const parts = nombre_completo.trim().split(/\s+/);
        nombre = parts[0] || '';
        apellido = parts.slice(1).join(' ') || '-';
      }
      if (!nombre || !rut) {
        return sendJson(res, 400, { ok: false, error: 'Nombre y RUT son obligatorios.' });
      }
      const stmt = await db.prepare(`
        INSERT INTO trabajadores (rut, nombre, apellido, telefono, email, licencia_tipo, licencia_vencimiento, estado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const info = await stmt.run(
        rut.trim(),
        nombre.trim(),
        (apellido || '-').trim(),
        telefono || null,
        email || null,
        licencia_tipo || 'Clase D',
        licencia_vencimiento || null,
        estado || 'Activo'
      );
      return sendJson(res, 201, { ok: true, id_trabajador: info.lastInsertRowid, id: info.lastInsertRowid, message: 'Trabajador registrado exitosamente' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  const matchTrabPut = pathname.match(/^\/api\/(?:trabajadores|operadores)\/(\d+)$/);
  if (method === 'PUT' && matchTrabPut) {
    try {
      const trabId = parseInt(matchTrabPut[1]);
      const body = await parseJsonBody(req);
      const existente = await db.prepare('SELECT * FROM trabajadores WHERE id_trabajador = ?').get(trabId);
      if (!existente) return sendJson(res, 404, { ok: false, error: 'Trabajador no encontrado.' });

      await db.prepare(`
        UPDATE trabajadores SET
          nombre = ?, apellido = ?, rut = ?, telefono = ?, email = ?,
          licencia_tipo = ?, licencia_vencimiento = ?, estado = ?
        WHERE id_trabajador = ?
      `).run(
        body.nombre !== undefined ? body.nombre.trim() : existente.nombre,
        body.apellido !== undefined ? body.apellido.trim() : existente.apellido,
        body.rut !== undefined ? body.rut.trim() : existente.rut,
        body.telefono !== undefined ? body.telefono : existente.telefono,
        body.email !== undefined ? body.email : existente.email,
        body.licencia_tipo !== undefined ? body.licencia_tipo : existente.licencia_tipo,
        body.licencia_vencimiento !== undefined ? (body.licencia_vencimiento || null) : existente.licencia_vencimiento,
        body.estado !== undefined ? body.estado : existente.estado,
        trabId
      );
      return sendJson(res, 200, { ok: true, message: 'Operador actualizado exitosamente.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- CATÁLOGOS NORMALIZADOS v2.0 ---
  if (method === 'GET' && pathname === '/api/roles') {
    try {
      const rows = await db.prepare('SELECT * FROM roles ORDER BY id_rol ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/tipos-maquinaria') {
    try {
      const rows = await db.prepare('SELECT * FROM tipos_maquinaria ORDER BY id_tipo_maquinaria ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/requerimientos-maquinaria') {
    try {
      const rows = await db.prepare('SELECT * FROM requerimientos_maquinaria ORDER BY id_requerimiento ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/requerimientos-maquinaria') {
    try {
      const body = await parseJsonBody(req);
      const { nombre_requerimiento, descripcion } = body;
      if (!nombre_requerimiento) return sendJson(res, 400, { ok: false, error: 'El nombre del requerimiento es obligatorio.' });
      const info = await db.prepare('INSERT INTO requerimientos_maquinaria (nombre_requerimiento, descripcion) VALUES (?, ?)').run(nombre_requerimiento.trim(), descripcion || null);
      return sendJson(res, 201, { ok: true, id_requerimiento: info.lastInsertRowid, message: 'Requerimiento creado' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/proveedores') {
    try {
      const rows = await db.prepare('SELECT * FROM proveedores ORDER BY id_proveedor ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/proveedores') {
    try {
      const body = await parseJsonBody(req);
      const { rut, razon_social, contacto_nombre, telefono, email } = body;
      if (!rut || !razon_social) return sendJson(res, 400, { ok: false, error: 'RUT y razón social son obligatorios.' });
      const info = await db.prepare('INSERT INTO proveedores (rut, razon_social, contacto_nombre, telefono, email) VALUES (?, ?, ?, ?, ?)').run(rut.trim(), razon_social.trim(), contacto_nombre || null, telefono || null, email || null);
      return sendJson(res, 201, { ok: true, id_proveedor: info.lastInsertRowid, message: 'Proveedor registrado' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/trabajadores-requerimientos') {
    try {
      const rows = await db.prepare(`
        SELECT tr.*, CONCAT(t.nombre, ' ', t.apellido) AS trabajador_nombre, r.nombre_requerimiento
        FROM trabajadores_requerimientos tr
        JOIN trabajadores t ON tr.id_trabajador = t.id_trabajador
        JOIN requerimientos_maquinaria r ON tr.id_requerimiento = r.id_requerimiento
        ORDER BY tr.id_trabajador ASC, tr.id_requerimiento ASC
      `).all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/trabajadores-requerimientos') {
    try {
      const body = await parseJsonBody(req);
      const { id_trabajador, id_requerimiento, fecha_acreditacion } = body;
      if (!id_trabajador || !id_requerimiento) return sendJson(res, 400, { ok: false, error: 'id_trabajador e id_requerimiento son obligatorios.' });
      const fecha = fecha_acreditacion || new Date().toISOString().split('T')[0];
      await db.prepare('INSERT INTO trabajadores_requerimientos (id_trabajador, id_requerimiento, fecha_acreditacion) VALUES (?, ?, ?)').run(Number(id_trabajador), Number(id_requerimiento), fecha);
      return sendJson(res, 201, { ok: true, message: 'Acreditación asignada al trabajador' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/categorias') {
    try {
      const rows = await db.prepare('SELECT * FROM categorias ORDER BY id ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/categorias') {
    try {
      const body = await parseJsonBody(req);
      const { codigo, id, nombre, descripcion } = body;
      const catId = (id || codigo || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      if (!catId || !nombre) {
        return sendJson(res, 400, { ok: false, error: 'Código y nombre son obligatorios.' });
      }
      await db.prepare('INSERT INTO categorias (id, nombre, descripcion) VALUES (?, ?, ?)').run(catId, nombre.trim(), descripcion || null);
      return sendJson(res, 201, { ok: true, id: catId, message: 'Tipo de servicio / categoría creado con éxito' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- SERVICIOS ---
  if (method === 'GET' && pathname === '/api/servicios') {
    try {
      const rows = await db.prepare('SELECT * FROM servicios ORDER BY nombre ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // GET /api/servicios/:id (Ficha individual de servicio)
  const matchServicioGet = pathname.match(/^\/api\/servicios\/([a-zA-Z0-9_-]+)$/);
  if (method === 'GET' && matchServicioGet) {
    try {
      const servId = matchServicioGet[1];
      const serv = await db.prepare('SELECT * FROM servicios WHERE id = ?').get(servId);
      if (!serv) {
        return sendJson(res, 404, { ok: false, error: 'Servicio no encontrado' });
      }
      return sendJson(res, 200, { ok: true, data: serv });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // POST /api/servicios (Crear nuevo servicio)
  if (method === 'POST' && pathname === '/api/servicios') {
    try {
      const body = await parseJsonBody(req);
      let { id, nombre, unidad, tarifa_estimada, descripcion, icono, pagina_detalle, consumo_litros_hora, costo_hora_operador, costo_insumos_base } = body;
      
      if (!nombre || !unidad) {
        return sendJson(res, 400, { ok: false, error: 'Nombre y unidad son obligatorios.' });
      }

      // Si no se proporcionó id, generar uno seguro a partir del nombre
      if (!id || !id.trim()) {
        id = nombre.trim().toLowerCase()
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // Quitar tildes
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '');
      } else {
        id = id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      }

      // Asignar icono y página por defecto de forma inteligente si no se especifican
      if (!icono || !icono.trim()) {
        const nomLow = nombre.toLowerCase();
        if (nomLow.includes('cosech') || nomLow.includes('maiz') || nomLow.includes('trigo') || nomLow.includes('cereal')) {
          icono = 'fa-wheat-awn';
          pagina_detalle = 'forrajes.html';
        } else if (nomLow.includes('siembr')) {
          icono = 'fa-seedling';
          pagina_detalle = 'servicio-siembra.html';
        } else if (nomLow.includes('suelo') || nomLow.includes('arado') || nomLow.includes('rastra')) {
          icono = 'fa-tractor';
          pagina_detalle = 'preparacion-suelo.html';
        } else if (nomLow.includes('transporte') || nomLow.includes('traslado') || nomLow.includes('camion')) {
          icono = 'fa-truck-ramp-box';
          pagina_detalle = 'transporte.html';
        } else if (nomLow.includes('fumig') || nomLow.includes('pulveriz')) {
          icono = 'fa-spray-can';
          pagina_detalle = 'preparacion-suelo.html';
        } else {
          icono = 'fa-tractor';
          pagina_detalle = 'preparacion-suelo.html';
        }
      }

      if (!pagina_detalle || !pagina_detalle.trim()) {
        pagina_detalle = 'preparacion-suelo.html';
      }

      // Verificar si ya existe un servicio con ese ID
      const existente = await db.prepare('SELECT id FROM servicios WHERE id = ?').get(id);
      if (existente) {
        return sendJson(res, 400, { ok: false, error: `Ya existe un servicio con el código '${id}'. Ingrese un código diferente.` });
      }

      const stmt = await db.prepare(`
        INSERT INTO servicios (
          id, nombre, unidad, tarifa_estimada, descripcion, icono, pagina_detalle,
          consumo_litros_hora, costo_hora_operador, costo_insumos_base
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      await stmt.run(
        id,
        nombre.trim(),
        unidad.trim(),
        parseInt(tarifa_estimada) || 0,
        descripcion ? descripcion.trim() : '',
        icono ? icono.trim() : 'fa-gear',
        pagina_detalle ? pagina_detalle.trim() : 'servicio-detalle.html',
        parseFloat(consumo_litros_hora) || 14.5,
        parseFloat(costo_hora_operador) || 6500,
        parseFloat(costo_insumos_base) || 4000
      );

      return sendJson(res, 201, { ok: true, message: 'Servicio creado con éxito', data: { id, nombre, unidad } });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/servicios/:id (Mantenedor de Servicios)
  const matchServicioPut = pathname.match(/^\/api\/servicios\/([a-zA-Z0-9_-]+)$/);
  if (method === 'PUT' && matchServicioPut) {
    try {
      const servId = matchServicioPut[1];
      const body = await parseJsonBody(req);
      const { nombre, unidad, tarifa_estimada, descripcion } = body;
      if (!nombre || !unidad) {
        return sendJson(res, 400, { ok: false, error: 'Nombre y unidad son obligatorios' });
      }
      db.prepare(`
        UPDATE servicios 
        SET nombre = ?, unidad = ?, tarifa_estimada = ?, descripcion = ? 
        WHERE id = ?
      `).run(nombre, unidad, parseInt(tarifa_estimada) || 0, descripcion || '', servId);
      return sendJson(res, 200, { ok: true, message: 'Servicio actualizado con éxito' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // DELETE /api/servicios/:id (Eliminar servicio)
  const matchServicioDelete = pathname.match(/^\/api\/servicios\/([a-zA-Z0-9_-]+)$/);
  if (method === 'DELETE' && matchServicioDelete) {
    try {
      const servId = matchServicioDelete[1];

      // Validar si el servicio existe
      const servicio = await db.prepare('SELECT id, nombre FROM servicios WHERE id = ?').get(servId);
      if (!servicio) {
        return sendJson(res, 404, { ok: false, error: 'El servicio solicitado no existe.' });
      }

      // Validar integridad referencial: maquinarias, solicitudes, faenas
      const totalMaquinas = await db.prepare('SELECT COUNT(*) as count FROM maquinarias WHERE servicio_id = ?').get(servId);
      if (totalMaquinas && totalMaquinas.count > 0) {
        return sendJson(res, 400, { 
          ok: false, 
          error: `No se puede eliminar: tiene ${totalMaquinas.count} maquinaria(s) asociada(s). Reasigne o dé de baja las maquinarias primero.` 
        });
      }

      const totalFaenas = await db.prepare('SELECT COUNT(*) as count FROM faenas WHERE servicio_id = ?').get(servId);
      if (totalFaenas && totalFaenas.count > 0) {
        return sendJson(res, 400, { 
          ok: false, 
          error: `No se puede eliminar: tiene ${totalFaenas.count} faena(s) histórica(s) registrada(s) con este servicio.` 
        });
      }

      const totalCotiz = await db.prepare('SELECT COUNT(*) as count FROM cotizaciones WHERE servicio_id = ?').get(servId);
      if (totalCotiz && totalCotiz.count > 0) {
        return sendJson(res, 400, { 
          ok: false, 
          error: `No se puede eliminar: tiene ${totalCotiz.count} cotización(es) vinculada(s).` 
        });
      }

      await db.prepare('DELETE FROM servicios WHERE id = ?').run(servId);
      return sendJson(res, 200, { ok: true, message: `Servicio '${servicio.nombre}' eliminado correctamente.` });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- GALERÍA LOCAL DE IMÁGENES (INTRANET RESILIENTE A DESCONEXIÓN) ---
  if (method === 'GET' && pathname === '/api/galeria-local') {
    try {
      const imgDir = path.join(FRONTEND_DIR, 'img');
      const uploadsDir = path.join(imgDir, 'uploads');
      const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

      const listFiles = (dir, prefix) => {
        if (!fs.existsSync(dir)) return [];
        return fs.readdirSync(dir)
          .filter(file => allowedExts.includes(path.extname(file).toLowerCase()))
          .map(file => `${prefix}${file}`);
      };

      const rootImages = listFiles(imgDir, 'img/');
      const uploadImages = listFiles(uploadsDir, 'img/uploads/');
      const todas = [...uploadImages, ...rootImages];

      return sendJson(res, 200, { ok: true, imagenes: todas });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- SUBIDA DIRECTA DE IMÁGENES (PARA OPERAR OFFLINE O SIN INTERNET) ---
  if (method === 'POST' && pathname === '/api/upload-imagen') {
    try {
      const body = await parseJsonBody(req, 15 * 1024 * 1024);
      const { data, filename } = body;

      if (!data || !filename) {
        return sendJson(res, 400, { ok: false, error: 'Se requiere la imagen en base64 y el nombre del archivo.' });
      }

      // Validar extensión permitida
      const ext = path.extname(filename).toLowerCase();
      const validExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
      if (!validExtensions.includes(ext)) {
        return sendJson(res, 400, { ok: false, error: 'Formato no permitido. Utilice JPG, PNG, WEBP o GIF.' });
      }

      // Extraer datos base64 reales
      const base64Data = data.includes(';base64,') ? data.split(';base64,')[1] : data;
      const buffer = Buffer.from(base64Data, 'base64');

      // Nombre seguro sanitizado
      const cleanName = path.basename(filename, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
      const finalFilename = `maq_${Date.now()}_${cleanName}${ext}`;
      const targetPath = path.join(UPLOADS_DIR, finalFilename);

      fs.writeFileSync(targetPath, buffer);

      const relativeUrl = `img/uploads/${finalFilename}`;
      return sendJson(res, 201, {
        ok: true,
        message: 'Imagen subida y almacenada localmente con éxito',
        url: relativeUrl
      });
    } catch (err) {
      console.error('Error al subir imagen:', err);
      return sendJson(res, 500, { ok: false, error: 'Error al guardar la imagen: ' + err.message });
    }
  }

  // --- MAQUINARIAS (NORMALIZADO v2.0 + DETALLE_MAQUINARIA) ---
  if (method === 'GET' && pathname === '/api/maquinarias') {
    try {
      const servicioFiltro = parsedUrl.query.servicio;
      const categoria = parsedUrl.query.categoria;
      const baseSelect = `
        SELECT m.*,
               c.nombre AS categoria_nombre,
               s.nombre AS servicio_nombre,
               tm.nombre_tipo AS tipo_maquinaria_nombre,
               rm.nombre_requerimiento AS requerimiento_nombre,
               dm.id_detalle_maquinaria, dm.proveedor_id, dm.fecha_adquisicion,
               dm.fecha_baja, dm.motivo_baja, dm.ultima_mantencion, dm.especificacion_tecnica,
               p.razon_social AS proveedor_nombre
        FROM maquinarias m
        LEFT JOIN categorias c ON m.categoria_id = c.id
        LEFT JOIN servicios s ON m.servicio_id = s.id
        LEFT JOIN tipos_maquinaria tm ON m.tipo_maquinaria_id = tm.id_tipo_maquinaria
        LEFT JOIN requerimientos_maquinaria rm ON m.requerimiento_id = rm.id_requerimiento
        LEFT JOIN detalle_maquinaria dm ON dm.maquinaria_id = m.id
        LEFT JOIN proveedores p ON dm.proveedor_id = p.id_proveedor
      `;
      let rows;
      if (servicioFiltro) {
        rows = await db.prepare(`${baseSelect} WHERE m.servicio_id = ? AND m.estado != ? ORDER BY m.id ASC`).all(servicioFiltro, 'De Baja');
      } else if (categoria && categoria !== 'todos' && categoria !== 'todas') {
        rows = await db.prepare(`${baseSelect} WHERE m.categoria_id = ? AND m.estado != ? ORDER BY m.id ASC`).all(categoria, 'De Baja');
      } else {
        rows = await db.prepare(`${baseSelect} WHERE m.estado != ? ORDER BY m.id ASC`).all('De Baja');
      }
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // POST /api/maquinarias (Transaccional: maquinarias + detalle_maquinaria)
  if (method === 'POST' && pathname === '/api/maquinarias') {
    try {
      const body = await parseJsonBody(req);
      const {
        nombre, patente, marca, modelo, categoria_id, servicio_id,
        tipo_maquinaria_id, requerimiento_id, tarifa_base, estado, imagen_url,
        proveedor_id, fecha_adquisicion, especificacion_tecnica
      } = body;

      if (!nombre || !categoria_id || !patente) {
        return sendJson(res, 400, { ok: false, error: 'Nombre, patente y categoría son obligatorios.' });
      }

      const patenteLimpia = patente.trim().toUpperCase();
      const maqConPatente = await db.prepare('SELECT id, nombre FROM maquinarias WHERE UPPER(patente) = ?').get(patenteLimpia);
      if (maqConPatente) {
        return sendJson(res, 400, {
          ok: false,
          error: `La patente '${patenteLimpia}' ya está registrada en la máquina '${maqConPatente.nombre}' (ID: ${maqConPatente.id}).`
        });
      }

      let servAsignado = servicio_id;
      if (!servAsignado) {
        const mapa = { suelo: 'tractor', siembra: 'siembra', forrajes: 'forrajes', traslado: 'transporte' };
        servAsignado = mapa[categoria_id] || 'tractor';
      }

      const fechaAdq = fecha_adquisicion || new Date().toISOString().split('T')[0];

      const newId = await db.transaction(async (tx) => {
        const info = await tx.run(`
          INSERT INTO maquinarias (
            nombre, patente, marca, modelo, categoria_id, servicio_id,
            tipo_maquinaria_id, requerimiento_id, tarifa_base, estado, imagen_url
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          nombre.trim(),
          patenteLimpia,
          (marca || 'Agrícola').trim(),
          (modelo || 'Estándar').trim(),
          categoria_id,
          servAsignado,
          Number(tipo_maquinaria_id) || 1,
          requerimiento_id ? Number(requerimiento_id) : 1,
          parseInt(tarifa_base) || 0,
          estado || 'Disponible',
          imagen_url || 'img/siembra_tractores_espera.jpg'
        ]);

        await tx.run(`
          INSERT INTO detalle_maquinaria (
            maquinaria_id, proveedor_id, fecha_adquisicion, especificacion_tecnica
          ) VALUES (?, ?, ?, ?)
        `, [
          info.insertId,
          proveedor_id ? Number(proveedor_id) : null,
          fechaAdq,
          especificacion_tecnica || null
        ]);

        return info.insertId;
      });

      return sendJson(res, 201, { ok: true, id: newId, message: 'Maquinaria registrada con éxito' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/maquinarias/:id (Transaccional: maquinarias + detalle_maquinaria)
  const matchMaqPut = pathname.match(/^\/api\/maquinarias\/(\d+)$/);
  if (method === 'PUT' && matchMaqPut) {
    try {
      const maqId = parseInt(matchMaqPut[1]);
      const body = await parseJsonBody(req);
      const {
        nombre, patente, marca, modelo, categoria_id, servicio_id,
        tipo_maquinaria_id, requerimiento_id, tarifa_base, estado, imagen_url,
        proveedor_id, fecha_adquisicion, fecha_baja, motivo_baja, ultima_mantencion, especificacion_tecnica
      } = body;

      const maqExistente = await db.prepare('SELECT * FROM maquinarias WHERE id = ?').get(maqId);
      if (!maqExistente) {
        return sendJson(res, 404, { ok: false, error: 'Maquinaria no encontrada.' });
      }

      if (patente && patente.trim()) {
        const patenteLimpia = patente.trim().toUpperCase();
        const maqConPatente = await db.prepare('SELECT id, nombre FROM maquinarias WHERE UPPER(patente) = ? AND id != ?').get(patenteLimpia, maqId);
        if (maqConPatente) {
          return sendJson(res, 400, {
            ok: false,
            error: `La patente '${patenteLimpia}' ya pertenece a la máquina '${maqConPatente.nombre}' (ID: ${maqConPatente.id}).`
          });
        }
      }

      await db.transaction(async (tx) => {
        await tx.run(`
          UPDATE maquinarias SET
            nombre = ?, patente = ?, marca = ?, modelo = ?,
            categoria_id = ?, servicio_id = ?, tipo_maquinaria_id = ?, requerimiento_id = ?,
            tarifa_base = ?, estado = ?, imagen_url = ?
          WHERE id = ?
        `, [
          nombre || maqExistente.nombre,
          patente ? patente.trim().toUpperCase() : maqExistente.patente,
          marca !== undefined ? marca : maqExistente.marca,
          modelo !== undefined ? modelo : maqExistente.modelo,
          categoria_id || maqExistente.categoria_id,
          servicio_id !== undefined ? servicio_id : maqExistente.servicio_id,
          tipo_maquinaria_id ? Number(tipo_maquinaria_id) : maqExistente.tipo_maquinaria_id,
          requerimiento_id !== undefined ? (requerimiento_id ? Number(requerimiento_id) : null) : maqExistente.requerimiento_id,
          tarifa_base !== undefined ? parseInt(tarifa_base) : maqExistente.tarifa_base,
          estado || maqExistente.estado,
          imagen_url || maqExistente.imagen_url,
          maqId
        ]);

        const detExistente = await tx.get('SELECT * FROM detalle_maquinaria WHERE maquinaria_id = ?', [maqId]);
        if (detExistente) {
          await tx.run(`
            UPDATE detalle_maquinaria SET
              proveedor_id = ?, fecha_adquisicion = ?, fecha_baja = ?,
              motivo_baja = ?, ultima_mantencion = ?, especificacion_tecnica = ?
            WHERE maquinaria_id = ?
          `, [
            proveedor_id !== undefined ? (proveedor_id ? Number(proveedor_id) : null) : detExistente.proveedor_id,
            fecha_adquisicion || detExistente.fecha_adquisicion,
            fecha_baja !== undefined ? (fecha_baja || null) : detExistente.fecha_baja,
            motivo_baja !== undefined ? (motivo_baja || null) : detExistente.motivo_baja,
            ultima_mantencion !== undefined ? (ultima_mantencion || null) : detExistente.ultima_mantencion,
            especificacion_tecnica !== undefined ? (especificacion_tecnica || null) : detExistente.especificacion_tecnica,
            maqId
          ]);
        } else {
          await tx.run(`
            INSERT INTO detalle_maquinaria (
              maquinaria_id, proveedor_id, fecha_adquisicion, fecha_baja, motivo_baja, ultima_mantencion, especificacion_tecnica
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `, [
            maqId,
            proveedor_id ? Number(proveedor_id) : null,
            fecha_adquisicion || new Date().toISOString().split('T')[0],
            fecha_baja || null,
            motivo_baja || null,
            ultima_mantencion || null,
            especificacion_tecnica || null
          ]);
        }
      });

      return sendJson(res, 200, { ok: true, message: 'Datos de la maquinaria actualizados exitosamente' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/maquinarias/:id/imagen (Actualizar únicamente imagen de la maquinaria)
  const matchMaqImg = pathname.match(/^\/api\/maquinarias\/(\d+)\/imagen$/);
  if (method === 'PUT' && matchMaqImg) {
    try {
      const maqId = parseInt(matchMaqImg[1]);
      const body = await parseJsonBody(req);
      const { imagen_url } = body;
      if (!imagen_url) {
        return sendJson(res, 400, { ok: false, error: 'Debe proporcionar la ruta o URL de la imagen.' });
      }

      const stmt = db.prepare('UPDATE maquinarias SET imagen_url = ? WHERE id = ?');
      await stmt.run(imagen_url, maqId);

      return sendJson(res, 200, { ok: true, message: 'Imagen de maquinaria actualizada correctamente' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/maquinarias/:id/estado
  const matchMaqEstado = pathname.match(/^\/api\/maquinarias\/(\d+)\/estado$/);
  if (method === 'PUT' && matchMaqEstado) {
    try {
      const maqId = parseInt(matchMaqEstado[1]);
      const body = await parseJsonBody(req);
      const { estado } = body;
      const estadosValidos = ['Disponible', 'En Terreno', 'Mantenimiento', 'De Baja'];
      if (!estadosValidos.includes(estado)) {
        return sendJson(res, 400, { ok: false, error: 'Estado no válido' });
      }
      const stmt = db.prepare('UPDATE maquinarias SET estado = ? WHERE id = ?');
      await stmt.run(estado, maqId);
      return sendJson(res, 200, { ok: true, message: `Estado actualizado a ${estado}` });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // POST /api/maquinarias/:id/baja (Dar de baja maquinaria con fecha y motivo en detalle_maquinaria)
  const matchMaqBaja = pathname.match(/^\/api\/maquinarias\/(\d+)\/baja$/);
  if (method === 'POST' && matchMaqBaja) {
    try {
      const maqId = parseInt(matchMaqBaja[1]);
      const body = await parseJsonBody(req);
      const { motivo_baja, fecha_baja } = body;
      const fecha = fecha_baja || new Date().toISOString().split('T')[0];
      if (!motivo_baja) {
        return sendJson(res, 400, { ok: false, error: 'Debe especificar el motivo de baja' });
      }
      await db.transaction(async (tx) => {
        await tx.run("UPDATE maquinarias SET estado = 'De Baja' WHERE id = ?", [maqId]);
        const det = await tx.get('SELECT id_detalle_maquinaria FROM detalle_maquinaria WHERE maquinaria_id = ?', [maqId]);
        if (det) {
          await tx.run('UPDATE detalle_maquinaria SET fecha_baja = ?, motivo_baja = ? WHERE maquinaria_id = ?', [fecha, motivo_baja, maqId]);
        } else {
          await tx.run('INSERT INTO detalle_maquinaria (maquinaria_id, fecha_adquisicion, fecha_baja, motivo_baja) VALUES (?, ?, ?, ?)', [maqId, fecha, fecha, motivo_baja]);
        }
      });
      return sendJson(res, 200, { ok: true, message: 'Maquinaria dada de baja correctamente' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- FAENAS & ASIGNACIÓN OPERATIVA (NORMALIZADO v2.0 + DETALLE_FAENAS) ---
  if (method === 'GET' && pathname === '/api/faenas') {
    try {
      const rows = await db.prepare(`
        SELECT f.*,
               df.id_detalle_faena, df.predio_ubicacion, df.hectareas, df.horas_totales,
               df.litros_petroleo, df.precio_litro_combustible, df.costo_operador,
               df.ingreso_total, df.gastos_totales, df.ganancia_neta, df.observaciones,
               c.nombre AS cliente_nombre, c.telefono AS cliente_telefono,
               s.nombre AS servicio_nombre, s.unidad AS servicio_unidad,
               m.nombre AS maquinaria_nombre, m.patente AS maquinaria_patente,
               CONCAT(t.nombre, ' ', t.apellido) AS operador_nombre,
               t.licencia_tipo, t.licencia_vencimiento
        FROM faenas f
        LEFT JOIN detalle_faenas df ON df.faena_id = f.id
        JOIN clientes c ON f.cliente_id = c.id
        JOIN servicios s ON f.servicio_id = s.id
        JOIN maquinarias m ON f.maquinaria_id = m.id
        JOIN trabajadores t ON f.trabajador_id = t.id_trabajador
        ORDER BY f.id DESC
      `).all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/faenas') {
    try {
      const body = await parseJsonBody(req);
      const {
        cliente_id, servicio_id, maquinaria_id, trabajador_id, operador_id,
        predio_ubicacion, hectareas, horas_totales, fecha_inicio, fecha_termino,
        observaciones, precio_acordado, cotizacion_id
      } = body;
      const workerId = Number(trabajador_id || operador_id);

      if (!cliente_id || !servicio_id || !maquinaria_id || !workerId || !predio_ubicacion || !hectareas || !fecha_inicio || !fecha_termino) {
        return sendJson(res, 400, { ok: false, error: 'Todos los campos de la faena son obligatorios.' });
      }

      // Validar que la maquinaria exista y no tenga faena activa
      const maq = await db.prepare('SELECT * FROM maquinarias WHERE id = ?').get(Number(maquinaria_id));
      if (!maq) return sendJson(res, 404, { ok: false, error: 'Maquinaria no encontrada.' });

      const conflicto = await db.prepare("SELECT id FROM faenas WHERE maquinaria_id = ? AND estado = 'En Ejecución'").get(Number(maquinaria_id));
      if (conflicto) {
        return sendJson(res, 400, { ok: false, error: 'La maquinaria seleccionada ya se encuentra en faena activa (En Terreno).' });
      }

      // Validar vigencia de licencia del trabajador
      const trabajador = await db.prepare('SELECT * FROM trabajadores WHERE id_trabajador = ?').get(workerId);
      const hoy = new Date().toISOString().split('T')[0];
      if (!trabajador || trabajador.estado !== 'Activo' || (trabajador.licencia_vencimiento && trabajador.licencia_vencimiento < hoy)) {
        return sendJson(res, 400, { ok: false, error: 'El trabajador seleccionado no está activo o no cuenta con licencia vigente.' });
      }

      // Validar acreditación: maquinarias.requerimiento_id vs trabajadores_requerimientos
      if (maq.requerimiento_id) {
        const acred = await db.prepare(
          'SELECT 1 AS ok FROM trabajadores_requerimientos WHERE id_trabajador = ? AND id_requerimiento = ?'
        ).get(workerId, maq.requerimiento_id);
        if (!acred) {
          return sendJson(res, 400, { ok: false, error: 'El trabajador no posee la acreditación requerida para operar esta maquinaria.' });
        }
      }

      const countRow = await db.prepare('SELECT COUNT(*) AS c FROM faenas').get();
      const count = countRow ? countRow.c : 0;
      const codigoFaena = `FAE-2026-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;

      const hecNum = parseFloat(hectareas) || 1;
      const horasNum = parseFloat(horas_totales) || 0;
      const tarifaPactada = parseFloat(precio_acordado) || 0;
      const ingresoPactado = tarifaPactada > 0 ? Math.round(hecNum * tarifaPactada) : 0;

      const faenaId = await db.transaction(async (tx) => {
        const info = await tx.run(`
          INSERT INTO faenas (codigo_faena, cotizacion_id, cliente_id, servicio_id, maquinaria_id, trabajador_id, fecha_inicio, fecha_termino, estado)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'En Ejecución')
        `, [codigoFaena, cotizacion_id ? Number(cotizacion_id) : null, Number(cliente_id), servicio_id, Number(maquinaria_id), workerId, fecha_inicio, fecha_termino]);

        await tx.run(`
          INSERT INTO detalle_faenas (faena_id, predio_ubicacion, hectareas, horas_totales, ingreso_total, observaciones)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [info.insertId, predio_ubicacion, hecNum, horasNum, ingresoPactado, observaciones || 'Faena asignada desde SIGAM']);

        await tx.run("UPDATE maquinarias SET estado = 'En Terreno' WHERE id = ?", [Number(maquinaria_id)]);
        return info.insertId;
      });

      return sendJson(res, 201, { ok: true, id: faenaId, codigo: codigoFaena, message: 'Faena programada e iniciada exitosamente.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/faenas/:id (Actualización transaccional de faena y detalle_faenas)
  const matchFaenaPut = pathname.match(/^\/api\/faenas\/(\d+)$/);
  if (method === 'PUT' && matchFaenaPut) {
    try {
      const faenaId = parseInt(matchFaenaPut[1]);
      const body = await parseJsonBody(req);
      const faena = await db.prepare('SELECT * FROM faenas WHERE id = ?').get(faenaId);
      if (!faena) return sendJson(res, 404, { ok: false, error: 'Faena no encontrada.' });

      await db.transaction(async (tx) => {
        await tx.run(`
          UPDATE faenas SET fecha_inicio = ?, fecha_termino = ?, estado = ? WHERE id = ?
        `, [
          body.fecha_inicio || faena.fecha_inicio,
          body.fecha_termino || faena.fecha_termino,
          body.estado || faena.estado,
          faenaId
        ]);

        const det = await tx.get('SELECT * FROM detalle_faenas WHERE faena_id = ?', [faenaId]);
        if (det) {
          const horas = body.horas_totales !== undefined ? parseFloat(body.horas_totales) : det.horas_totales;
          const litros = body.litros_petroleo !== undefined ? parseFloat(body.litros_petroleo) : det.litros_petroleo;
          const precioLitro = body.precio_litro_combustible !== undefined ? parseFloat(body.precio_litro_combustible) : det.precio_litro_combustible;
          const costoOp = body.costo_operador !== undefined ? parseFloat(body.costo_operador) : det.costo_operador;
          const ingreso = body.ingreso_total !== undefined ? parseFloat(body.ingreso_total) : det.ingreso_total;
          const gastos = body.gastos_totales !== undefined ? parseFloat(body.gastos_totales) : (Math.round(litros * precioLitro) + costoOp);
          const ganancia = body.ganancia_neta !== undefined ? parseFloat(body.ganancia_neta) : (ingreso - gastos);

          await tx.run(`
            UPDATE detalle_faenas SET
              predio_ubicacion = ?, hectareas = ?, horas_totales = ?,
              litros_petroleo = ?, precio_litro_combustible = ?, costo_operador = ?,
              ingreso_total = ?, gastos_totales = ?, ganancia_neta = ?, observaciones = ?
            WHERE faena_id = ?
          `, [
            body.predio_ubicacion || det.predio_ubicacion,
            body.hectareas !== undefined ? parseFloat(body.hectareas) : det.hectareas,
            horas, litros, precioLitro, costoOp, ingreso, gastos, ganancia,
            body.observaciones !== undefined ? body.observaciones : det.observaciones,
            faenaId
          ]);
        }
      });
      return sendJson(res, 200, { ok: true, message: 'Faena actualizada correctamente.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // DELETE /api/faenas/:id
  const matchFaenaDel = pathname.match(/^\/api\/faenas\/(\d+)$/);
  if (method === 'DELETE' && matchFaenaDel) {
    try {
      const faenaId = parseInt(matchFaenaDel[1]);
      const faena = await db.prepare('SELECT * FROM faenas WHERE id = ?').get(faenaId);
      if (!faena) return sendJson(res, 404, { ok: false, error: 'Faena no encontrada.' });
      await db.transaction(async (tx) => {
        await tx.run('DELETE FROM faenas WHERE id = ?', [faenaId]);
        if (faena.estado === 'En Ejecución') {
          await tx.run("UPDATE maquinarias SET estado = 'Disponible' WHERE id = ?", [faena.maquinaria_id]);
        }
      });
      return sendJson(res, 200, { ok: true, message: 'Faena eliminada correctamente.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/faenas/:id/finalizar (Cierre de faena y cálculo financiero en detalle_faenas)
  const matchFinalizarFaena = pathname.match(/^\/api\/faenas\/(\d+)\/finalizar$/);
  if (method === 'PUT' && matchFinalizarFaena) {
    try {
      const faenaId = parseInt(matchFinalizarFaena[1]);
      const body = await parseJsonBody(req);
      const horasTotales = parseFloat(body.horas_totales ?? body.horometro_final ?? 0);

      if (isNaN(horasTotales) || horasTotales < 0) {
        return sendJson(res, 400, { ok: false, error: 'Debe ingresar un valor numérico válido para las horas totales.' });
      }

      const faena = await db.prepare('SELECT * FROM faenas WHERE id = ?').get(faenaId);
      if (!faena) return sendJson(res, 404, { ok: false, error: 'Faena no encontrada.' });

      await db.transaction(async (tx) => {
        await tx.run("UPDATE faenas SET estado = 'Finalizada' WHERE id = ?", [faenaId]);
        const det = await tx.get('SELECT * FROM detalle_faenas WHERE faena_id = ?', [faenaId]);
        const serv = await tx.get('SELECT * FROM servicios WHERE id = ?', [faena.servicio_id]);
        if (det) {
          const litros = body.litros_petroleo !== undefined ? parseFloat(body.litros_petroleo) : parseFloat((horasTotales * (serv?.consumo_litros_hora || 15)).toFixed(1));
          const precioLitro = det.precio_litro_combustible || 1050;
          const costoOp = body.costo_operador !== undefined ? parseFloat(body.costo_operador) : Math.round(horasTotales * (serv?.costo_hora_operador || 7000));
          const ingreso = det.ingreso_total > 0 ? det.ingreso_total : Math.round((det.hectareas || 1) * (serv?.tarifa_estimada || 50000));
          const gastos = Math.round(litros * precioLitro) + costoOp;
          const ganancia = ingreso - gastos;
          await tx.run(`
            UPDATE detalle_faenas SET horas_totales = ?, litros_petroleo = ?, costo_operador = ?, ingreso_total = ?, gastos_totales = ?, ganancia_neta = ?
            WHERE faena_id = ?
          `, [horasTotales, litros, costoOp, ingreso, gastos, ganancia, faenaId]);
        }
        await tx.run("UPDATE maquinarias SET estado = 'Disponible' WHERE id = ?", [faena.maquinaria_id]);
      });

      return sendJson(res, 200, {
        ok: true,
        message: 'Faena finalizada correctamente. Maquinaria liberada.',
        horas_trabajadas: horasTotales
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- MANTENCIONES ---
  if (method === 'GET' && pathname === '/api/mantenciones') {
    try {
      const rows = await db.prepare(`
        SELECT mt.*, m.nombre AS maquinaria_nombre, p.razon_social AS proveedor_nombre
        FROM mantenciones mt
        JOIN maquinarias m ON mt.maquinaria_id = m.id
        LEFT JOIN proveedores p ON mt.proveedor_id = p.id_proveedor
        ORDER BY mt.id DESC
      `).all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/mantenciones') {
    try {
      const body = await parseJsonBody(req);
      const { maquinaria_id, proveedor_id, tipo, fecha_programada, descripcion, costo_estimado, observaciones } = body;
      if (!maquinaria_id || !tipo || !fecha_programada || !descripcion) {
        return sendJson(res, 400, { ok: false, error: 'Maquinaria, tipo, fecha programada y descripción son obligatorios.' });
      }
      const tiposValidos = ['Preventiva', 'Correctiva', 'Reactiva'];
      if (!tiposValidos.includes(tipo)) {
        return sendJson(res, 400, { ok: false, error: 'Tipo de mantención no válido. Use Preventiva, Correctiva o Reactiva.' });
      }
      const maq = await db.prepare('SELECT id, estado FROM maquinarias WHERE id = ?').get(Number(maquinaria_id));
      if (!maq || maq.estado === 'De Baja') {
        return sendJson(res, 400, { ok: false, error: 'La maquinaria seleccionada no existe o se encuentra De Baja.' });
      }
      const info = await db.transaction(async (tx) => {
        const resIns = await tx.run(`
          INSERT INTO mantenciones (maquinaria_id, proveedor_id, tipo, fecha_programada, descripcion, costo_estimado, estado, observaciones)
          VALUES (?, ?, ?, ?, ?, ?, 'Programada', ?)
        `, [Number(maquinaria_id), proveedor_id ? Number(proveedor_id) : null, tipo, fecha_programada, descripcion, parseInt(costo_estimado) || 0, observaciones || '']);
        await tx.run("UPDATE maquinarias SET estado = 'Mantenimiento' WHERE id = ?", [Number(maquinaria_id)]);
        return resIns;
      });
      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, message: 'Orden de mantenimiento registrada.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/mantenciones/:id/finalizar (Cerrar orden de mantención y liberar maquinaria)
  const matchMaintFin = pathname.match(/^\/api\/mantenciones\/(\d+)\/finalizar$/);
  if (method === 'PUT' && matchMaintFin) {
    try {
      const maintId = parseInt(matchMaintFin[1]);
      const maint = await db.prepare('SELECT * FROM mantenciones WHERE id = ?').get(maintId);
      if (!maint) return sendJson(res, 404, { ok: false, error: 'Orden de mantención no encontrada.' });
      const hoy = new Date().toISOString().split('T')[0];
      await db.transaction(async (tx) => {
        await tx.run("UPDATE mantenciones SET estado = 'Realizada', fecha_realizada = ? WHERE id = ?", [hoy, maintId]);
        await tx.run("UPDATE maquinarias SET estado = 'Disponible' WHERE id = ? AND estado != 'De Baja'", [maint.maquinaria_id]);
        await tx.run('UPDATE detalle_maquinaria SET ultima_mantencion = ? WHERE maquinaria_id = ?', [hoy, maint.maquinaria_id]);
      });
      return sendJson(res, 200, { ok: true, message: 'Mantención finalizada. Maquinaria disponible.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- COTIZACIONES (FORMULARIO PÚBLICO Y GESTIÓN EN INTRANET) ---
  if (method === 'GET' && pathname === '/api/cotizaciones') {
    try {
      const rows = await db.prepare(`
        SELECT c.*, s.nombre as servicio_nombre, m.nombre as maquinaria_nombre
        FROM cotizaciones c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN maquinarias m ON c.maquinaria_id = m.id
        ORDER BY c.id DESC
      `).all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/cotizaciones') {
    try {
      const body = await parseJsonBody(req);
      const {
        cliente_nombre,
        cliente_telefono,
        cliente_email,
        ubicacion,
        servicio_id,
        maquinaria_id,
        cantidad,
        unidad,
        precio_unitario,
        detalles
      } = body;

      if (!cliente_nombre || !cliente_telefono || !ubicacion) {
        return sendJson(res, 400, { ok: false, error: 'Nombre, teléfono y ubicación son obligatorios.' });
      }

      // Folio formal correlativo
      const countRow = await db.prepare('SELECT COUNT(*) as c FROM cotizaciones').get(); const count = (countRow ? countRow.c : 0) + 1;
      const folio = `COT-2026-${String(count).padStart(4, '0')}`;

      const cantNum = parseFloat(cantidad) || 1;
      const precNum = parseFloat(precio_unitario) || 0;
      const totalEstimado = cantNum * precNum;

      const stmt = await db.prepare(`
        INSERT INTO cotizaciones (
          folio, cliente_nombre, cliente_telefono, cliente_email,
          ubicacion, servicio_id, maquinaria_id, cantidad,
          unidad, precio_unitario, total_estimado, detalles, estado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente')
      `);

      const result = await stmt.run(
        folio,
        cliente_nombre,
        cliente_telefono,
        cliente_email || null,
        ubicacion,
        servicio_id || 'tractor',
        maquinaria_id || null,
        cantNum,
        unidad || 'Hectáreas',
        precNum,
        totalEstimado,
        detalles || null
      );

      return sendJson(res, 201, {
        ok: true,
        id: Number(result.lastInsertRowid),
        folio: folio,
        message: 'Cotización registrada con éxito en SIGAM'
      });
    } catch (err) {
      console.error('Error al registrar cotización:', err);
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/cotizaciones/:id/estado
  const matchCotizEstado = pathname.match(/^\/api\/cotizaciones\/(\d+)\/estado$/);
  if (method === 'PUT' && matchCotizEstado) {
    try {
      const cotizId = parseInt(matchCotizEstado[1]);
      const body = await parseJsonBody(req);
      const { estado } = body;
      const estadosValidos = ['Pendiente', 'Contactado', 'Aprobado', 'Rechazado'];
      if (!estadosValidos.includes(estado)) {
        return sendJson(res, 400, { ok: false, error: 'Estado no válido' });
      }
      await db.prepare('UPDATE cotizaciones SET estado = ? WHERE id = ?').run(estado, cotizId);
      return sendJson(res, 200, { ok: true, message: `Cotización actualizada a ${estado}` });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- AUTH LOGIN SEGURO ---
  if (method === 'POST' && pathname === '/api/auth/login') {
    try {
      const body = await parseJsonBody(req);
      const { username, password } = body;
      if (!username || !password) {
        return sendJson(res, 400, { ok: false, error: 'Credenciales incompletas.' });
      }

      // Consulta parametrizada (Segura contra SQL Injection ' OR 1=1 --)
      const user = await db.prepare(`
        SELECT u.id, u.username, u.password_hash, u.rol_id, u.trabajador_id,
               r.nombre_rol AS rol,
               COALESCE(CONCAT(t.nombre, ' ', t.apellido), 'Administrador General') AS nombre_completo
        FROM usuarios u
        JOIN roles r ON u.rol_id = r.id_rol
        LEFT JOIN trabajadores t ON u.trabajador_id = t.id_trabajador
        WHERE u.username = ?
      `).get(username);
      if (!user) {
        return sendJson(res, 401, { ok: false, error: 'Usuario o contraseña incorrectos.' });
      }

      const isMatch = verifyPassword(password, user.password_hash);
      if (!isMatch) {
        return sendJson(res, 401, { ok: false, error: 'Usuario o contraseña incorrectos.' });
      }

      // Si la contraseña estaba en texto plano, actualizarla automáticamente con salt + hash seguro
      if (!user.password_hash.startsWith('scrypt:')) {
        const secureHash = hashPassword(password);
        await db.prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?').run(secureHash, user.id);
      }

      // Generar token criptográficamente seguro
      const token = `sigam-${user.id}-${crypto.randomBytes(24).toString('hex')}`;
      activeTokens.set(token, { id: user.id, username: user.username, rol: user.rol, expiresAt: Date.now() + 86400000 });

      return sendJson(res, 200, {
        ok: true,
        usuario: {
          id: user.id,
          username: user.username,
          nombre_completo: user.nombre_completo,
          rol: user.rol
        },
        token: token
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = token ? activeTokens.get(token) : null;
    if (!session || session.expiresAt < Date.now()) {
      if (token) activeTokens.delete(token);
      return sendJson(res, 401, { ok: false, error: 'Sesión inválida o expirada.' });
    }
    return sendJson(res, 200, { ok: true, usuario: { id: session.id, username: session.username, rol: session.rol } });
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) activeTokens.delete(token);
    return sendJson(res, 200, { ok: true, message: 'Sesión cerrada.' });
  }

  // --- ESTADÍSTICAS & KPIS AVANZADOS ---
  if (method === 'GET' && pathname === '/api/estadisticas') {
    try {
      const rCotiz = await db.prepare('SELECT COUNT(*) as c FROM cotizaciones').get(); const totalCotizaciones = rCotiz ? rCotiz.c : 0;
      const rPend = await db.prepare("SELECT COUNT(*) as c FROM cotizaciones WHERE estado = 'Pendiente'").get(); const totalPendientes = rPend ? rPend.c : 0;
      const rAprob = await db.prepare("SELECT COUNT(*) as c FROM cotizaciones WHERE estado = 'Aprobado'").get(); const totalAprobadas = rAprob ? rAprob.c : 0;
      const rMonto = await db.prepare('SELECT COALESCE(SUM(total_estimado), 0) as s FROM cotizaciones').get(); const totalMontoEstimado = rMonto ? rMonto.s : 0;

      const tasaConversion = totalCotizaciones > 0 ? parseFloat(((totalAprobadas / totalCotizaciones) * 100).toFixed(1)) : 0;
      const rHoras = await db.prepare('SELECT COALESCE(SUM(horas_totales), 0) as s FROM detalle_faenas').get(); const totalHorasMotor = rHoras ? rHoras.s : 0;
      const rFaenasAct = await db.prepare("SELECT COUNT(*) as c FROM faenas WHERE estado = 'En Ejecución'").get(); const totalFaenasActivas = rFaenasAct ? rFaenasAct.c : 0;

      const rMaqTot = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado != 'De Baja'").get(); const totalMaquinarias = rMaqTot ? rMaqTot.c : 0;
      const rMaqDisp = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado = 'Disponible'").get(); const maquinariasDisponibles = rMaqDisp ? rMaqDisp.c : 0;
      const rMaqTerr = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado = 'En Terreno'").get(); const maquinariasEnTerreno = rMaqTerr ? rMaqTerr.c : 0;
      const rMaqMant = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado = 'Mantenimiento'").get(); const maquinariasMantenimiento = rMaqMant ? rMaqMant.c : 0;

      const horasPorMaquina = await db.prepare(`
        SELECT m.id, m.nombre, COALESCE(SUM(df.horas_totales), 0) as horas_acumuladas
        FROM maquinarias m
        LEFT JOIN faenas f ON m.id = f.maquinaria_id
        LEFT JOIN detalle_faenas df ON df.faena_id = f.id
        GROUP BY m.id
        ORDER BY horas_acumuladas DESC
      `).all();

      return sendJson(res, 200, {
        ok: true,
        data: {
          cotizaciones: {
            total: totalCotizaciones,
            pendientes: totalPendientes,
            aprobadas: totalAprobadas,
            montoTotalEstimado: totalMontoEstimado,
            tasaConversion: tasaConversion
          },
          maquinarias: {
            total: totalMaquinarias,
            disponibles: maquinariasDisponibles,
            enTerreno: maquinariasEnTerreno,
            mantenimiento: maquinariasMantenimiento,
            rankingHorometros: horasPorMaquina
          },
          faenas: {
            activas: totalFaenasActivas,
            totalHorasMotor: totalHorasMotor
          }
        }
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // ==============================================================
  // SERVIR ARCHIVOS ESTÁTICOS DEL FRONTEND (CON PROTECCIÓN CONTRA PATH TRAVERSAL)
  // ==============================================================
  let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  } else if (safePath === '/login' || safePath === '\\login') {
    safePath = '/login.html';
  } else if (safePath === '/admin' || safePath === '\\admin') {
    safePath = '/admin.html';
  }

  const resolvedFilePath = path.resolve(FRONTEND_DIR, '.' + safePath);

  // Evitar cualquier intento de salida del directorio frontend
  if (!resolvedFilePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=UTF-8' });
    return res.end('Acceso Prohibido');
  }

  fs.stat(resolvedFilePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=UTF-8' });
      return res.end(`
        <div style="font-family:sans-serif; text-align:center; padding: 50px;">
          <h2>404 - Recurso no encontrado</h2>
          <p>El archivo o recurso solicitado <code>${pathname}</code> no existe.</p>
          <a href="/index.html" style="color: #2ec4b6; font-weight:bold;">Volver al Inicio</a>
        </div>
      `);
    }

    const ext = path.extname(resolvedFilePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    const fileStream = fs.createReadStream(resolvedFilePath);
    fileStream.pipe(res);
  });
});

// Manejadores globales para garantizar que el servidor nunca se caiga
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION PREVENIDA]:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[UNHANDLED REJECTION PREVENIDA]:', reason);
});

// Inicializar conexión con motor de base de datos (MySQL si está disponible, o SQLite de respaldo)
(async () => {
  try {
    await db.initDatabase();
  } catch (err) {
    console.error('Error inicializando base de datos:', err);
  }
})();

server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`  SIGAM - Agrícola Santa Marta y Zúñiga SpA`);
  console.log(`  Servidor activo y base de datos SQLite en modo WAL`);
  console.log(`  Acceso Catálogo Web: http://localhost:${PORT}`);
  console.log(`  Intranet SIGAM:     http://localhost:${PORT}/admin.html`);
  console.log(`  Gestión de Fotos:   http://localhost:${PORT}/api/galeria-local`);
  console.log(`=======================================================`);
});
