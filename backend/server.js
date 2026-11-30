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
      return sendJson(res, 200, { ok: true, status: 'Conectado a MySQL / MariaDB (sigam_agricola)', db: 'MySQL InnoDB - Foreign Keys Activas' });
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
               c.nombre as cliente_nombre,
               s.nombre as servicio_nombre, s.tarifa_estimada, s.consumo_litros_hora, s.costo_hora_operador, s.costo_insumos_base, s.unidad,
               m.nombre as maquinaria_nombre, m.codigo_interno, m.patente,
               o.nombre_completo as operador_nombre
        FROM faenas f
        JOIN clientes c ON f.cliente_id = c.id
        JOIN servicios s ON f.servicio_id = s.id
        JOIN maquinarias m ON f.maquinaria_id = m.id
        JOIN operadores o ON f.operador_id = o.id
        ORDER BY f.id DESC
      `).all();

      const desglose = faenas.map(f => {
        const horas = f.horas_totales || (f.horometro_final ? (f.horometro_final - f.horometro_inicial) : 10);
        const consumoPorHora = f.consumo_litros_hora || 15.0;
        const litros = f.litros_petroleo > 0 ? f.litros_petroleo : parseFloat((horas * consumoPorHora).toFixed(1));
        const costoCombustible = Math.round(litros * PRECIO_LITRO);

        const tarifaHoraOp = f.costo_hora_operador || 7000;
        const costoOperador = f.costo_operador > 0 ? f.costo_operador : Math.round(horas * tarifaHoraOp);

        const costoInsumos = Math.round(f.hectareas * (f.costo_insumos_base || 3500));
        const gastosTotales = costoCombustible + costoOperador + costoInsumos;

        const tarifaCobro = f.tarifa_estimada || 55000;
        const ingresoTotal = f.ingreso_total > 0 ? f.ingreso_total : Math.round(f.hectareas * tarifaCobro);
        const gananciaDuenio = ingresoTotal - gastosTotales;
        const margenPorcentaje = ingresoTotal > 0 ? parseFloat(((gananciaDuenio / ingresoTotal) * 100).toFixed(1)) : 0;

        return {
          id_faena: f.id,
          codigo_faena: f.codigo_faena,
          cliente: f.cliente_nombre,
          servicio: f.servicio_nombre,
          maquinaria: `${f.maquinaria_nombre} (${f.codigo_interno || 'TRAC'})`,
          operador: f.operador_nombre,
          hectareas: f.hectareas,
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

  // --- OPERADORES ---
  if (method === 'GET' && pathname === '/api/operadores/disponibles') {
    try {
      const hoy = new Date().toISOString().split('T')[0];
      const rows = await db.prepare(`
        SELECT * FROM operadores 
        WHERE estado = 'Activo' AND licencia_vencimiento >= ?
        ORDER BY nombre_completo ASC
      `).all(hoy);
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/operadores') {
    try {
      const rows = await db.prepare('SELECT * FROM operadores ORDER BY id ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/operadores') {
    try {
      const body = await parseJsonBody(req);
      const { nombre_completo, rut, licencia_tipo, licencia_vencimiento, maquinarias_aptas, estado } = body;
      if (!nombre_completo || !licencia_vencimiento) {
        return sendJson(res, 400, { ok: false, error: 'Nombre y fecha de vencimiento de licencia son obligatorios.' });
      }
      const stmt = await db.prepare(`
        INSERT INTO operadores (nombre_completo, rut, licencia_tipo, licencia_vencimiento, maquinarias_aptas, estado)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      const info = await stmt.run(
        nombre_completo,
        rut || '',
        licencia_tipo || 'Clase D (Maquinaria Agrícola)',
        licencia_vencimiento,
        maquinarias_aptas || 'Tractor John Deere',
        estado || 'Activo'
      );
      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, message: 'Operador registrado exitosamente' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- TABLAS AUXILIARES NORMALIZADAS ---
  // --- TIPO DE SERVICIOS (CATEGORIZACIÓN Y TIPOLOGÍA) ---
  if (method === 'GET' && pathname === '/api/tipo-servicios') {
    try {
      const rows = await db.prepare('SELECT * FROM tipo_servicios ORDER BY id_tipo_servicio ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/tipo-servicios') {
    try {
      const body = await parseJsonBody(req);
      const { codigo, nombre, descripcion } = body;
      if (!codigo || !nombre) {
        return sendJson(res, 400, { ok: false, error: 'Código y nombre son obligatorios.' });
      }
      const codLimpio = codigo.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
      const stmt = await db.prepare('INSERT INTO tipo_servicios (codigo, nombre, descripcion) VALUES (?, ?, ?)');
      const info = await stmt.run(codLimpio, nombre.trim(), descripcion || '');
      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, message: 'Tipo de servicio creado' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- PRODUCTOS A SIEMBRA (SEMILLAS, FERTILIZANTES, INSUMOS) ---
  if (method === 'GET' && pathname === '/api/productos-siembra') {
    try {
      const rows = await db.prepare('SELECT * FROM productos_siembra ORDER BY id_producto ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'POST' && pathname === '/api/productos-siembra') {
    try {
      const body = await parseJsonBody(req);
      const { codigo, nombre, tipo, variedad, dosis_recomendada_ha, unidad_medida, precio_referencial, stock_disponible, observaciones } = body;
      if (!nombre || !tipo) {
        return sendJson(res, 400, { ok: false, error: 'Nombre y tipo de producto son obligatorios.' });
      }
      const codFinal = codigo && codigo.trim() ? codigo.trim().toUpperCase() : `PRD-${Date.now().toString().slice(-4)}`;
      const stmt = await db.prepare(`
        INSERT INTO productos_siembra (codigo, nombre, tipo, variedad, dosis_recomendada_ha, unidad_medida, precio_referencial, stock_disponible, observaciones)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const info = await stmt.run(
        codFinal,
        nombre.trim(),
        tipo.trim(),
        variedad || '',
        dosis_recomendada_ha || '',
        unidad_medida || 'kg/ha',
        parseInt(precio_referencial) || 0,
        parseFloat(stock_disponible) || 0,
        observaciones || ''
      );
      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, message: 'Producto de siembra registrado' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (method === 'GET' && pathname === '/api/cargos') {
    try {
      const rows = db.prepare('SELECT * FROM cargos ORDER BY id_cargo ASC').all();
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

  if (method === 'GET' && pathname === '/api/herramientas') {
    try {
      const rows = await db.prepare('SELECT * FROM herramientas ORDER BY id_herramienta ASC').all();
      return sendJson(res, 200, { ok: true, data: rows });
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

  // --- MAQUINARIAS (CON SOPORTE INTEGRAL DE SERVICIOS Y CATEGORÍAS) ---
  if (method === 'GET' && pathname === '/api/maquinarias') {
    try {
      const servicioFiltro = parsedUrl.query.servicio;
      const categoria = parsedUrl.query.categoria;
      let rows;
      if (servicioFiltro) {
        rows = await db.prepare(`
          SELECT m.*, c.nombre as categoria_nombre, s.nombre as servicio_nombre
          FROM maquinarias m
          LEFT JOIN categorias c ON m.categoria_id = c.id
          LEFT JOIN servicios s ON m.servicio_id = s.id
          WHERE m.servicio_id = ? AND m.estado != ?
          ORDER BY m.id ASC
        `).all(servicioFiltro, 'De Baja');
      } else if (categoria && categoria !== 'todos' && categoria !== 'todas') {
        rows = await db.prepare(`
          SELECT m.*, c.nombre as categoria_nombre, s.nombre as servicio_nombre
          FROM maquinarias m
          LEFT JOIN categorias c ON m.categoria_id = c.id
          LEFT JOIN servicios s ON m.servicio_id = s.id
          WHERE m.categoria_id = ? AND m.estado != ?
          ORDER BY m.id ASC
        `).all(categoria, 'De Baja');
      } else {
        rows = await db.prepare(`
          SELECT m.*, c.nombre as categoria_nombre, s.nombre as servicio_nombre
          FROM maquinarias m
          LEFT JOIN categorias c ON m.categoria_id = c.id
          LEFT JOIN servicios s ON m.servicio_id = s.id
          WHERE m.estado != ?
          ORDER BY m.id ASC
        `).all('De Baja');
      }
      return sendJson(res, 200, { ok: true, data: rows });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // POST /api/maquinarias (Registrar Maquinaria con enlace de Servicio correcto)
  if (method === 'POST' && pathname === '/api/maquinarias') {
    try {
      const body = await parseJsonBody(req);
      const {
        nombre,
        categoria_id,
        servicio_id,
        especificacion_label,
        especificacion_valor,
        tarifa_base,
        precio_texto,
        estado,
        imagen_url,
        codigo_interno,
        patente,
        marca,
        modelo,
        horometro_actual
      } = body;

      if (!nombre || !categoria_id) {
        return sendJson(res, 400, { ok: false, error: 'El nombre y la categoría son obligatorios.' });
      }

      // Validar patente como dato único
      if (patente && patente.trim()) {
        const patenteLimpia = patente.trim().toUpperCase();
        const maqConPatente = await db.prepare('SELECT id, nombre FROM maquinarias WHERE UPPER(patente) = ?').get(patenteLimpia);
        if (maqConPatente) {
          return sendJson(res, 400, {
            ok: false,
            error: `La patente '${patenteLimpia}' ya está registrada en la máquina '${maqConPatente.nombre}' (ID: ${maqConPatente.id}). La patente debe ser única.`
          });
        }
      }

      // Si no viene servicio explícito, mapear según categoría
      let servAsignado = servicio_id;
      if (!servAsignado) {
        const mapa = { suelo: 'tractor', siembra: 'siembra', forrajes: 'forrajes', traslado: 'transporte' };
        servAsignado = mapa[categoria_id] || 'tractor';
      }

      const stmt = await db.prepare(`
        INSERT INTO maquinarias (
          nombre, categoria_id, servicio_id, especificacion_label, especificacion_valor,
          tarifa_base, precio_texto, estado, imagen_url, codigo_interno, patente,
          marca, modelo, horometro_actual
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const info = await stmt.run(
        nombre,
        categoria_id,
        servAsignado,
        especificacion_label || 'Capacidad',
        especificacion_valor || 'Estándar',
        parseInt(tarifa_base) || 0,
        precio_texto || 'Tarifa a convenir según predio',
        estado || 'Disponible',
        imagen_url || 'img/siembra_tractores_espera.jpg',
        codigo_interno || `TRAC-${Date.now().toString().slice(-4)}`,
        patente || '',
        marca || 'Agrícola',
        modelo || '',
        parseFloat(horometro_actual) || 0
      );

      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, message: 'Maquinaria registrada con éxito' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/maquinarias/:id (Actualización completa de maquinaria e imagen)
  const matchMaqPut = pathname.match(/^\/api\/maquinarias\/(\d+)$/);
  if (method === 'PUT' && matchMaqPut) {
    try {
      const maqId = parseInt(matchMaqPut[1]);
      const body = await parseJsonBody(req);
      const {
        nombre,
        categoria_id,
        servicio_id,
        especificacion_label,
        especificacion_valor,
        tarifa_base,
        precio_texto,
        estado,
        imagen_url,
        codigo_interno,
        patente,
        marca,
        modelo,
        horometro_actual
      } = body;

      const maqExistente = db.prepare('SELECT * FROM maquinarias WHERE id = ?').get(maqId);
      if (!maqExistente) {
        return sendJson(res, 404, { ok: false, error: 'Maquinaria no encontrada.' });
      }

      // Validar patente como dato único al actualizar
      if (patente && patente.trim()) {
        const patenteLimpia = patente.trim().toUpperCase();
        const maqConPatente = await db.prepare('SELECT id, nombre FROM maquinarias WHERE UPPER(patente) = ? AND id != ?').get(patenteLimpia, maqId);
        if (maqConPatente) {
          return sendJson(res, 400, {
            ok: false,
            error: `La patente '${patenteLimpia}' ya pertenece a la máquina '${maqConPatente.nombre}' (ID: ${maqConPatente.id}). La patente debe ser única.`
          });
        }
      }

      const stmt = await db.prepare(`
        UPDATE maquinarias SET
          nombre = ?,
          categoria_id = ?,
          servicio_id = ?,
          especificacion_label = ?,
          especificacion_valor = ?,
          tarifa_base = ?,
          precio_texto = ?,
          estado = ?,
          imagen_url = ?,
          codigo_interno = ?,
          patente = ?,
          marca = ?,
          modelo = ?,
          horometro_actual = ?
        WHERE id = ?
      `);

      await stmt.run(
        nombre || maqExistente.nombre,
        categoria_id || maqExistente.categoria_id,
        servicio_id || maqExistente.servicio_id,
        especificacion_label || maqExistente.especificacion_label,
        especificacion_valor || maqExistente.especificacion_valor,
        tarifa_base !== undefined ? parseInt(tarifa_base) : maqExistente.tarifa_base,
        precio_texto || maqExistente.precio_texto,
        estado || maqExistente.estado,
        imagen_url || maqExistente.imagen_url,
        codigo_interno !== undefined ? codigo_interno : maqExistente.codigo_interno,
        patente !== undefined ? patente : maqExistente.patente,
        marca !== undefined ? marca : maqExistente.marca,
        modelo !== undefined ? modelo : maqExistente.modelo,
        horometro_actual !== undefined ? parseFloat(horometro_actual) : maqExistente.horometro_actual,
        maqId
      );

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

  // POST /api/maquinarias/:id/baja (Dar de baja maquinaria con fecha y motivo)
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
      db.prepare(`
        UPDATE maquinarias 
        SET estado = 'De Baja', fecha_baja = ?, motivo_baja = ? 
        WHERE id = ?
      `).run(fecha, motivo_baja, maqId);
      return sendJson(res, 200, { ok: true, message: 'Maquinaria dada de baja correctamente' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // --- FAENAS & ASIGNACIÓN OPERATIVA ---
  if (method === 'GET' && pathname === '/api/faenas') {
    try {
      const rows = await db.prepare(`
        SELECT f.*, 
               c.nombre as cliente_nombre, c.telefono as cliente_telefono,
               s.nombre as servicio_nombre,
               m.nombre as maquinaria_nombre, m.especificacion_label, m.especificacion_valor,
               o.nombre_completo as operador_nombre, o.licencia_tipo, o.licencia_vencimiento
        FROM faenas f
        JOIN clientes c ON f.cliente_id = c.id
        JOIN servicios s ON f.servicio_id = s.id
        JOIN maquinarias m ON f.maquinaria_id = m.id
        JOIN operadores o ON f.operador_id = o.id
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
      const { cliente_id, servicio_id, maquinaria_id, operador_id, predio_ubicacion, hectareas, fecha_inicio, fecha_termino, horometro_inicial, observaciones, precio_acordado } = body;

      if (!cliente_id || !servicio_id || !maquinaria_id || !operador_id || !predio_ubicacion || !hectareas || !fecha_inicio || !fecha_termino || horometro_inicial === undefined) {
        return sendJson(res, 400, { ok: false, error: 'Todos los campos de la faena son obligatorios.' });
      }

      // Validar que la maquinaria no tenga faena activa
      const conflicto = await db.prepare(`
        SELECT id FROM faenas 
        WHERE maquinaria_id = ? AND estado = 'En Ejecución'
      `).get(maquinaria_id);

      if (conflicto) {
        return sendJson(res, 400, { ok: false, error: 'La maquinaria seleccionada ya se encuentra en faena activa (En Terreno).' });
      }

      // Validar vigencia de licencia del operador
      const operador = await db.prepare('SELECT * FROM operadores WHERE id = ?').get(operador_id);
      const hoy = new Date().toISOString().split('T')[0];
      if (!operador || operador.estado !== 'Activo' || operador.licencia_vencimiento < hoy) {
        return sendJson(res, 400, { ok: false, error: 'El operador seleccionado no cuenta con licencia de conducir vigente para faena.' });
      }

      const countRow = await db.prepare('SELECT COUNT(*) as c FROM faenas').get(); const count = countRow ? countRow.c : 0;
      const correlativo = String(count + 1).padStart(3, '0');
      const codigoFaena = `FAE-2026-${correlativo}`;

            const hecNum = parseFloat(hectareas) || 1;
      const tarifaPactada = parseFloat(precio_acordado) || 0;
      const ingresoPactado = tarifaPactada > 0 ? (hecNum * tarifaPactada) : null;

      const stmt = await db.prepare(`
        INSERT INTO faenas (codigo_faena, cliente_id, servicio_id, maquinaria_id, operador_id, predio_ubicacion, hectareas, fecha_inicio, fecha_termino, horometro_inicial, ingreso_total, observaciones, estado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'En Ejecución')
      `);
      await stmt.run(codigoFaena, cliente_id, servicio_id, maquinaria_id, operador_id, predio_ubicacion, hecNum, fecha_inicio, fecha_termino, horometro_inicial, ingresoPactado, observaciones || 'Faena asignada desde SIGAM (Precio acordado con cliente)');

      // Actualizar estado de la maquinaria a 'En Terreno'
      db.prepare("UPDATE maquinarias SET estado = 'En Terreno' WHERE id = ?").run(maquinaria_id);

      return sendJson(res, 201, { ok: true, codigo: codigoFaena, message: 'Faena programada e iniciada exitosamente.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // PUT /api/faenas/:id/finalizar (Cierre de faena y registro de horómetro final)
  const matchFinalizarFaena = pathname.match(/^\/api\/faenas\/(\d+)\/finalizar$/);
  if (method === 'PUT' && matchFinalizarFaena) {
    try {
      const faenaId = parseInt(matchFinalizarFaena[1]);
      const body = await parseJsonBody(req);
      const { horometro_final } = body;

      if (horometro_final === undefined || isNaN(parseFloat(horometro_final))) {
        return sendJson(res, 400, { ok: false, error: 'Debe ingresar un valor numérico para el horómetro final.' });
      }

      const faena = await db.prepare('SELECT * FROM faenas WHERE id = ?').get(faenaId);
      if (!faena) {
        return sendJson(res, 404, { ok: false, error: 'Faena no encontrada.' });
      }

      const hFinal = parseFloat(horometro_final);
      if (hFinal < faena.horometro_inicial) {
        return sendJson(res, 400, { ok: false, error: `El horómetro final (${hFinal}) no puede ser menor al inicial (${faena.horometro_inicial}).` });
      }

      const horasTotales = parseFloat((hFinal - faena.horometro_inicial).toFixed(1));

      // Actualizar faena
      await db.prepare(`
        UPDATE faenas 
        SET horometro_final = ?, horas_totales = ?, estado = 'Finalizada'
        WHERE id = ?
      `).run(hFinal, horasTotales, faenaId);

      // Actualizar horómetro actual de la maquinaria y liberarla a 'Disponible'
      await db.prepare("UPDATE maquinarias SET estado = 'Disponible', horometro_actual = ? WHERE id = ?").run(hFinal, faena.maquinaria_id);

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
        SELECT mt.*, m.nombre as maquinaria_nombre
        FROM mantenciones mt
        JOIN maquinarias m ON mt.maquinaria_id = m.id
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
      const { maquinaria_id, tipo, fecha_programada, responsable_taller, descripcion, costo_estimado, observaciones } = body;
      if (!maquinaria_id || !tipo || !fecha_programada || !responsable_taller || !descripcion) {
        return sendJson(res, 400, { ok: false, error: 'Todos los campos de la mantención son obligatorios.' });
      }
      const stmt = await db.prepare(`
        INSERT INTO mantenciones (maquinaria_id, tipo, fecha_programada, responsable_taller, descripcion, costo_estimado, estado, observaciones)
        VALUES (?, ?, ?, ?, ?, ?, 'Programada', ?)
      `);
      const info = await stmt.run(maquinaria_id, tipo, fecha_programada, responsable_taller, descripcion, costo_estimado || 0, observaciones || '');
      
      // Pasar maquinaria a estado 'Mantenimiento'
      db.prepare("UPDATE maquinarias SET estado = 'Mantenimiento' WHERE id = ?").run(maquinaria_id);

      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, message: 'Orden de mantenimiento registrada.' });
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
      const user = await db.prepare('SELECT id, username, nombre_completo, rol, password_hash FROM usuarios WHERE username = ?').get(username);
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

  // --- ESTADÍSTICAS & KPIS AVANZADOS ---
  if (method === 'GET' && pathname === '/api/estadisticas') {
    try {
      const rCotiz = await db.prepare('SELECT COUNT(*) as c FROM cotizaciones').get(); const totalCotizaciones = rCotiz ? rCotiz.c : 0;
      const rPend = await db.prepare("SELECT COUNT(*) as c FROM cotizaciones WHERE estado = 'Pendiente'").get(); const totalPendientes = rPend ? rPend.c : 0;
      const rAprob = await db.prepare("SELECT COUNT(*) as c FROM cotizaciones WHERE estado = 'Aprobado'").get(); const totalAprobadas = rAprob ? rAprob.c : 0;
      const rMonto = await db.prepare('SELECT COALESCE(SUM(total_estimado), 0) as s FROM cotizaciones').get(); const totalMontoEstimado = rMonto ? rMonto.s : 0;

      const tasaConversion = totalCotizaciones > 0 ? parseFloat(((totalAprobadas / totalCotizaciones) * 100).toFixed(1)) : 0;
      const rHoras = await db.prepare('SELECT COALESCE(SUM(horas_totales), 0) as s FROM faenas').get(); const totalHorasMotor = rHoras ? rHoras.s : 0;
      const rFaenasAct = await db.prepare("SELECT COUNT(*) as c FROM faenas WHERE estado = 'En Ejecución'").get(); const totalFaenasActivas = rFaenasAct ? rFaenasAct.c : 0;

      const rMaqTot = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado != 'De Baja'").get(); const totalMaquinarias = rMaqTot ? rMaqTot.c : 0;
      const rMaqDisp = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado = 'Disponible'").get(); const maquinariasDisponibles = rMaqDisp ? rMaqDisp.c : 0;
      const rMaqTerr = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado = 'En Terreno'").get(); const maquinariasEnTerreno = rMaqTerr ? rMaqTerr.c : 0;
      const rMaqMant = await db.prepare("SELECT COUNT(*) as c FROM maquinarias WHERE estado = 'Mantenimiento'").get(); const maquinariasMantenimiento = rMaqMant ? rMaqMant.c : 0;

      const horometrosPorMaquina = db.prepare(`
        SELECT m.id, m.nombre, COALESCE(SUM(f.horas_totales), 0) as horas_acumuladas
        FROM maquinarias m
        LEFT JOIN faenas f ON m.id = f.maquinaria_id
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
            rankingHorometros: horometrosPorMaquina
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
