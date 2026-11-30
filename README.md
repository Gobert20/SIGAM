# Sistema Integral de Gestión Agrícola y Maquinaria (SIGAM)
**Agrícola Santa Marta y Zúñiga SpA**

Proyecto desarrollado para tesis académica. Integra catálogo comercial web interactivo con backend centralizado y base de datos relacional SQLite para el seguimiento de faenas, control de maquinaria y registro de cotizaciones en tiempo real.

---

## 🚜 1. ¿Cómo Iniciar el Proyecto en Local?

Tienes dos opciones muy sencillas:

### Opción A (Un solo clic - Recomendado):
1. Haz doble clic sobre el archivo **`iniciar_servidor.bat`** ubicado en la raíz del proyecto.
2. Se abrirá una ventana de consola indicando:
   ```
   =======================================================
     SIGAM - Agrícola Santa Marta y Zúñiga SpA
     Servidor activo y base de datos SQLite conectada
     Acceso Local: http://localhost:3000
     Intranet SIGAM: http://localhost:3000/login.html
   =======================================================
   ```

### Opción B (Desde Terminal / Consola):
1. Abre PowerShell o CMD en la carpeta del proyecto.
2. Ejecuta:
   ```bash
   node backend/server.js
   ```

---

## 🌐 2. Enlaces de Acceso Local

Una vez iniciado el servidor:
- **Sitio Web Público:** [http://localhost:3000/index.html](http://localhost:3000/index.html)
- **Catálogo Dinámico de Maquinaria:** [http://localhost:3000/maquinaria.html](http://localhost:3000/maquinaria.html)
- **Intranet SIGAM (Login):** [http://localhost:3000/login.html](http://localhost:3000/login.html)
- **Panel Administrativo:** [http://localhost:3000/admin.html](http://localhost:3000/admin.html)

---

## 🔑 3. Credenciales de Demostración (Intranet)

| Rol | Usuario | Contraseña | Permisos |
|---|---|---|---|
| **Administrador General** | `admin` | `admin123` | Control total de cotizaciones, estados y maquinaria |
| **Operador de Faena** | `operador` | `campo2026` | Consulta operativa y asignación en terreno |

---

## 🗄️ 4. Estructura de la Base de Datos (`agricola.db`)

La base de datos relacional SQLite cuenta con 5 tablas normalizadas:
1. **`categorias`**: Familias de faenas (*suelo, siembra, forrajes, traslado*).
2. **`servicios`**: Servicios comercializados con sus unidades operativas (*horas, hectáreas, toneladas*) y tarifas estándar.
3. **`maquinarias`**: Parque de tractores e implementos, con sus especificaciones técnicas y estados operativos en vivo (*Disponible, En Terreno, Mantenimiento*).
4. **`cotizaciones`**: Registros de solicitudes generadas desde la web, con folio único correlativo, desglose de costos, cliente y estado (*Pendiente, Contactado, Aprobado, Rechazado*).
5. **`usuarios`**: Cuentas con roles para el acceso seguro a la intranet corporativa SIGAM.

---

## 🔌 5. Endpoints API REST

- `GET /api/servicios` - Obtiene listado de servicios y tarifas.
- `GET /api/maquinarias` - Catálogo completo o filtrado (`?categoria=suelo`).
- `POST /api/maquinarias` - Registro de nuevos implementos/tractores.
- `PUT /api/maquinarias/:id/estado` - Cambio de disponibilidad en terreno.
- `GET /api/cotizaciones` - Listado de cotizaciones para el panel administrativo.
- `POST /api/cotizaciones` - Registro de cotización desde el formulario web.
- `PUT /api/cotizaciones/:id/estado` - Gestión del ciclo de vida de la cotización.
- `POST /api/auth/login` - Autenticación de operadores y administradores.
- `GET /api/estadisticas` - Métricas operativas y financieras en tiempo real.
