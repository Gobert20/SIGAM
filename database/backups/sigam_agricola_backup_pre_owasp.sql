-- ========================================================
-- RESPALDO DE SEGURIDAD PREVIO A PRUEBAS OWASP / PENTEST
-- Base de Datos: sigam_agricola
-- Fecha de Generación: 28-11-2026, 7:24:55 p. m.
-- Motor: MariaDB / MySQL InnoDB
-- ========================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `cargos`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `cargos`;
CREATE TABLE `cargos` (
  `id_cargo` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_cargo` varchar(150) NOT NULL,
  `descripcion` text DEFAULT NULL,
  PRIMARY KEY (`id_cargo`),
  UNIQUE KEY `nombre_cargo` (`nombre_cargo`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `cargos` (2 registros)

INSERT INTO `cargos` VALUES
(1, 'Tractorista Especializado', 'Operación de maquinaria pesada agrícola'),
(2, 'Mecánico de Taller', 'Mantenimiento preventivo y correctivo');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `categorias`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `categorias`;
CREATE TABLE `categorias` (
  `id` varchar(100) NOT NULL,
  `nombre` varchar(255) NOT NULL,
  `descripcion` text DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `categorias` (4 registros)

INSERT INTO `categorias` VALUES
('forrajes', 'Forrajes', 'Corte, hilerado y confección de fardos de alta densidad para nutrición animal'),
('siembra', 'Siembra', 'Siembra mecanizada y directa cero labranza con dosificación de precisión'),
('suelo', 'Movimiento de Suelo', 'Preparación profunda, descompactación, arado y refinamiento de cama de siembra'),
('traslado', 'Traslado de Cosecha', 'Logística de granos y flete agrícola con camiones tolva cerealeros');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `clientes`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `clientes`;
CREATE TABLE `clientes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(255) NOT NULL,
  `rut` varchar(100) DEFAULT NULL,
  `predio_defecto` text DEFAULT NULL,
  `telefono` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `clientes` (4 registros)

INSERT INTO `clientes` VALUES
(1, 'Fundo Las Trancas SpA', '76.452.190-3', 'Ruta 5 Sur Km 480, Fundo Las Trancas, Los Ángeles', '+56987112233', 'contacto@lastrancas.cl'),
(2, 'Agrícola El Roble Ltda.', '78.910.420-K', 'Camino a Mulchén Km 12, Hijuela 4', '+56976543210', 'administracion@elroble.cl'),
(3, 'Sociedad Agrícola Doña Marta', '77.302.810-5', 'Sector Santa Clara Lote B-2, Chillán Viejo', '+56991223344', 'dmarta@agricola.cl'),
(4, 'Fundo San Manuel', '12.345.678-9', 'Fundo San Manuel Parcela 8, Negrete', '+56988776655', 'contacto@sanmanuel.cl');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `cotizaciones`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `cotizaciones`;
CREATE TABLE `cotizaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `folio` varchar(100) NOT NULL,
  `cliente_nombre` varchar(255) NOT NULL,
  `cliente_telefono` varchar(255) NOT NULL,
  `cliente_email` varchar(255) DEFAULT NULL,
  `ubicacion` text NOT NULL,
  `servicio_id` varchar(100) NOT NULL,
  `maquinaria_id` int(11) DEFAULT NULL,
  `cantidad` double NOT NULL,
  `unidad` varchar(150) NOT NULL,
  `precio_unitario` int(11) NOT NULL,
  `total_estimado` int(11) NOT NULL,
  `detalles` text DEFAULT NULL,
  `estado` varchar(150) DEFAULT 'Pendiente',
  `fecha_creacion` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `folio` (`folio`),
  KEY `idx_cotiz_servicio` (`servicio_id`),
  KEY `idx_cotiz_maquinaria` (`maquinaria_id`),
  CONSTRAINT `fk_cotizaciones_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_cotizaciones_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `cotizaciones` (4 registros)

INSERT INTO `cotizaciones` VALUES
(1, 'COT-2026-001', 'Fundo El Roble - Carlos Henríquez', '+56987654321', 'chenriquez@elroble.cl', 'Los Ángeles, Biobío', 'tractor', 1, 20, 'Horas', 45000, 900000, 'Subsolado profundo para siembra de trigo de invierno', 'Aprobado', '2026-10-28 20:49:21'),
(2, 'COT-2026-2863', 'Fundo La Esperanza', '+56911223344', 'esperanza@campo.cl', 'Chillán, Ñuble', 'siembra', NULL, 15, 'Hectáreas', 55000, 825000, 'Siembra de trigo candeal con rastra preparatoria', 'Pendiente', '2026-10-28 20:55:58'),
(3, 'COT-2026-0003', 'pruebas', '12345523523', 'prueba@ejemplo.com', 'Negrete', 'forrajes', NULL, 15, 'Hectáreas', 50000, 750000, 'mensajes de prueba', 'Pendiente', '2026-11-16 21:14:25'),
(4, 'COT-2026-0004', 'rueba', '124124', 'sfasf@ejemplo.com', 'qee', 'tractor', NULL, 21, 'Hectáreas', 45000, 945000, 'asasf', 'Aprobado', '2026-11-19 04:39:12');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `faenas`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `faenas`;
CREATE TABLE `faenas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `codigo_faena` varchar(100) NOT NULL,
  `cliente_id` int(11) NOT NULL,
  `servicio_id` varchar(100) NOT NULL,
  `maquinaria_id` int(11) NOT NULL,
  `operador_id` int(11) NOT NULL,
  `predio_ubicacion` text NOT NULL,
  `hectareas` double NOT NULL,
  `fecha_inicio` date NOT NULL,
  `fecha_termino` date NOT NULL,
  `horometro_inicial` double NOT NULL,
  `horometro_final` double DEFAULT NULL,
  `horas_totales` double DEFAULT NULL,
  `observaciones` text DEFAULT NULL,
  `estado` varchar(150) DEFAULT 'En Ejecuci├│n',
  `fecha_registro` datetime DEFAULT current_timestamp(),
  `litros_petroleo` double DEFAULT 0,
  `precio_litro_combustible` double DEFAULT 1050,
  `costo_operador` double DEFAULT 0,
  `ingreso_total` double DEFAULT 0,
  `gastos_totales` double DEFAULT 0,
  `ganancia_neta` double DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo_faena` (`codigo_faena`),
  KEY `idx_faenas_cliente` (`cliente_id`),
  KEY `idx_faenas_servicio` (`servicio_id`),
  KEY `idx_faenas_maquinaria` (`maquinaria_id`),
  KEY `idx_faenas_operador` (`operador_id`),
  CONSTRAINT `fk_faenas_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `clientes` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_faenas_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_faenas_operador` FOREIGN KEY (`operador_id`) REFERENCES `operadores` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_faenas_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `faenas` (5 registros)

INSERT INTO `faenas` VALUES
(1, 'FAE-2026-089', 1, 'forrajes', 1, 1, 'Ruta 5 Sur Km 480, Fundo Las Trancas (Potrero Central)', 45.5, '2026-11-03 03:00:00', '2026-11-06 03:00:00', 1420.5, 1429, 8.5, 'Faena de corte e hilerado de forraje de primavera', 'Finalizada', '2026-11-04 21:01:52', 635.3, 1050, 288750, 2730000, 1115013, 1614988),
(2, 'FAE-2026-002', 1, 'siembra', 6, 2, 'Ruta 5 Sur Km 480, Fundo Las Trancas, Los Ángeles', 17, '2026-11-15 03:00:00', '2026-11-18 03:00:00', 1250, 1258.5, 8.5, 'Faena asignada desde SIGAM', 'Finalizada', '2026-11-15 12:10:25', 119, 1050, 55250, 935000, 248200, 686800),
(3, 'FAE-2026-003', 4, 'siembra', 6, 3, 'Fundo San Manuel Parcela 8, Negrete', 15, '2026-11-18 03:00:00', '2026-11-18 03:00:00', 1250, 1255.5, 5.5, 'Faena asignada desde SIGAM', 'Finalizada', '2026-11-16 21:26:24', 77, 1050, 35750, 825000, 176600, 648400),
(4, 'FAE-2026-004', 2, 'tractor', 1, 1, 'Camino Las Rosas Km 12, Fundo El Roble, Mulchén', 30, '2026-11-10 03:00:00', '2026-11-12 03:00:00', 1430, 1445, 15, 'Labor de subsolado profundo y arado reversible', 'Finalizada', '2026-11-19 04:59:52', 0, 1050, 0, 0, 0, 0),
(6, 'FAE-2026-006', 1, 'transporte', 7, 3, 'Ruta 5 Sur Km 480 a Molino Biobío', 50, '2026-11-16 03:00:00', '2026-11-17 03:00:00', 820, 832, 12, 'Traslado de 50 toneladas de granos de avena en camión tolva', 'Finalizada', '2026-11-19 04:59:52', 0, 1050, 0, 0, 0, 0);

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `herramientas`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `herramientas`;
CREATE TABLE `herramientas` (
  `id_herramienta` int(11) NOT NULL AUTO_INCREMENT,
  `codigo_herramienta` varchar(100) NOT NULL,
  `nombre` varchar(255) NOT NULL,
  `marca` varchar(255) DEFAULT NULL,
  `estado` varchar(150) NOT NULL DEFAULT 'Disponible',
  `observaciones` text DEFAULT NULL,
  PRIMARY KEY (`id_herramienta`),
  UNIQUE KEY `codigo_herramienta` (`codigo_herramienta`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `herramientas` (4 registros)

INSERT INTO `herramientas` VALUES
(1, 'HERR-01', 'Llave de Impacto Neumatica 1/2', 'DeWalt', 'Operativa', 'Para cambio rapido de puntas de arado'),
(2, 'HERR-02', 'Engrasadora Neumatica de Alta Presion', 'Samson', 'Operativa', 'Lubricacion de toma de fuerza y rodillos'),
(3, 'HERR-03', 'Calibrador de Profundidad y Presion de Siembra', 'Gaspardo', 'Operativa', 'Ajuste de trenes de siembra'),
(4, 'HERR-04', 'Medidor de Humedad de Forraje / Heno', 'Draminski', 'Operativa', 'Control previo a empaque y plastificado');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `mantenciones`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `mantenciones`;
CREATE TABLE `mantenciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `maquinaria_id` int(11) NOT NULL,
  `tipo` varchar(255) NOT NULL,
  `fecha_programada` date NOT NULL,
  `fecha_realizada` date DEFAULT NULL,
  `responsable_taller` varchar(255) NOT NULL,
  `descripcion` text NOT NULL,
  `costo_estimado` int(11) DEFAULT 0,
  `estado` varchar(150) DEFAULT 'Programada',
  `observaciones` text DEFAULT NULL,
  `fecha_registro` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_maint_maquinaria` (`maquinaria_id`),
  CONSTRAINT `fk_mantenciones_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `mantenciones` (3 registros)

INSERT INTO `mantenciones` VALUES
(1, 1, 'Preventiva', '2026-11-15 03:00:00', NULL, 'Taller Central John Deere Los Ángeles', 'Cambio de aceite hidráulico de transmisión y filtro de aire de motor', 350000, 'Programada', 'A los 1500 hrs motor', '2026-11-12 19:26:39'),
(2, 2, 'Correctiva', '2026-11-02 03:00:00', '2026-11-04 03:00:00', 'Maestranza Agrícola Don Pedro', 'Cambio de puntas de arado reversible desgastadas por terreno pedregoso', 180000, 'Realizada', 'Probado en campo con éxito', '2026-11-12 19:26:39'),
(3, 4, 'Preventiva', '2026-11-20 03:00:00', NULL, 'Servicio Técnico Kuhn Oficial', 'Calibración de atador de hilo y engrase de rodamientos de cámara variable', 220000, 'Programada', 'Previo a temporada alta de heno', '2026-11-12 19:26:39');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `maquinarias`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `maquinarias`;
CREATE TABLE `maquinarias` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(255) NOT NULL,
  `categoria_id` varchar(100) NOT NULL,
  `servicio_id` varchar(100) DEFAULT NULL,
  `especificacion_label` varchar(255) DEFAULT NULL,
  `especificacion_valor` varchar(255) DEFAULT NULL,
  `tarifa_base` int(11) DEFAULT 0,
  `precio_texto` varchar(255) DEFAULT NULL,
  `estado` varchar(150) DEFAULT 'Disponible',
  `imagen_url` text DEFAULT NULL,
  `codigo_interno` varchar(150) DEFAULT NULL,
  `patente` varchar(150) DEFAULT NULL,
  `marca` varchar(255) DEFAULT NULL,
  `modelo` varchar(255) DEFAULT NULL,
  `horometro_actual` double DEFAULT 0,
  `fecha_baja` date DEFAULT NULL,
  `motivo_baja` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_patente_unique` (`patente`),
  KEY `idx_maq_categoria` (`categoria_id`),
  KEY `idx_maq_servicio` (`servicio_id`),
  CONSTRAINT `fk_maquinarias_categoria` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_maquinarias_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `maquinarias` (7 registros)

INSERT INTO `maquinarias` VALUES
(1, 'Tractor John Deere + Arado Reversible', 'suelo', 'tractor', 'Profundidad', 'Hasta 35 cm (4 Discos)', 45000, 'Tarifa a convenir según predio', 'Disponible', 'img/siembra_tractores_espera.jpg', 'TRAC-01', 'JD-2024', 'John Deere', '6125M', 1429, NULL, NULL),
(2, 'Rotofresa / Rotavator Agrícola', 'suelo', 'tractor', 'Ancho Trabajo', '2.20 m (Cama de siembra)', 42000, 'Tarifa a convenir según predio', 'Disponible', 'img/corte_segadora_forraje_campo.jpg', 'ROT-02', 'ROTO-22', 'Maschio', 'B 205', 540, NULL, NULL),
(3, 'Subsolador Descompactador (5 Puntas)', 'suelo', 'tractor', 'Función', 'Rompe piso de arado (50 cm)', 48000, 'Tarifa a convenir según predio', 'Disponible', 'img/siembra_cabina_terreno.jpg', 'SUB-03', 'SUB-05', 'Baldan', 'SDA 5', 320, NULL, NULL),
(4, 'Rastra Niveladora (24 Discos)', 'suelo', 'tractor', 'Ancho Trabajo', '3.00 m (Destrozado de terrones)', 38000, 'Tarifa a convenir según predio', 'Mantenimiento', 'img/siembra_gaspardo_carga_fertilizante.jpg', 'RAS-04', 'RAS-24', 'Civemasa', 'SAC 24', 410, NULL, NULL),
(5, 'Rotoenfardadora y Emboladora Kuhn', 'forrajes', 'forrajes', 'Rendimiento', 'Alta producción de fardos', 60000, 'Tarifa a convenir según volumen', 'Disponible', 'img/embolado_rotoenfardadora_kuhn.jpg', 'FOR-05', 'KUHN-31', 'Kuhn', 'FBP 3135', 890, NULL, NULL),
(6, 'Tractor John Deere + Sembradora Gaspardo', 'siembra', 'siembra', 'Capacidad', 'Cereales y granos finos', 55000, 'Tarifa a convenir según hectáreas', 'Disponible', 'img/siembra_tractores_espera.jpg', 'SEM-06', 'GASP-06', 'Gaspardo', 'MTE 6', 670, NULL, NULL),
(7, 'Camión Tolva Cerealero 30T', 'traslado', 'transporte', 'Capacidad', '30 Toneladas', 25000, 'Tarifa a convenir según tramo', 'Disponible', 'img/siembra_transporte_cama_baja.jpg', 'CAM-07', 'LK-88-21', 'Mercedes-Benz', 'Actros 2645', 3200, NULL, NULL);

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `operadores`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `operadores`;
CREATE TABLE `operadores` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_completo` varchar(255) NOT NULL,
  `rut` varchar(100) DEFAULT NULL,
  `licencia_tipo` varchar(150) DEFAULT NULL,
  `licencia_vencimiento` date NOT NULL,
  `estado` varchar(150) DEFAULT 'Activo',
  `maquinarias_aptas` text DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `operadores` (4 registros)

INSERT INTO `operadores` VALUES
(1, 'Juan Carlos Pérez Morales', '15.678.901-2', 'Clase D (Maquinaria Agrícola)', '2028-11-20 03:00:00', 'Activo', 'Tractor John Deere, Arado, Subsolador'),
(2, 'Manuel Antonio Castro Rivas', '16.789.012-3', 'Clase D (Maquinaria Agrícola)', '2027-08-15 04:00:00', 'Activo', 'Tractor John Deere, Sembradora Gaspardo'),
(3, 'Pedro Pablo Gómez Sandoval', '14.567.890-1', 'Clase D (Maquinaria Pesada)', '2029-03-10 03:00:00', 'Activo', 'Rotoenfardadora Kuhn, Tractor John Deere'),
(4, 'Roberto Valenzuela Soto', '13.456.789-0', 'Clase D (Vencida)', '2023-01-15 03:00:00', 'Inactivo', 'Camion Tolva Cerealero 30T');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `productos_siembra`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `productos_siembra`;
CREATE TABLE `productos_siembra` (
  `id_producto` int(11) NOT NULL AUTO_INCREMENT,
  `codigo` varchar(50) NOT NULL,
  `nombre` varchar(150) NOT NULL,
  `tipo` varchar(50) NOT NULL,
  `variedad` varchar(100) DEFAULT NULL,
  `dosis_recomendada_ha` varchar(100) DEFAULT NULL,
  `unidad_medida` varchar(50) DEFAULT 'kg/ha',
  `precio_referencial` int(11) DEFAULT 0,
  `stock_disponible` double DEFAULT 0,
  `observaciones` text DEFAULT NULL,
  PRIMARY KEY (`id_producto`),
  UNIQUE KEY `codigo` (`codigo`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `productos_siembra` (6 registros)

INSERT INTO `productos_siembra` VALUES
(1, 'SEM-TRI-01', 'Semilla Trigo Panadero', 'Semilla', 'Campero / Maxwell', '180 - 220 kg/ha', 'kg/ha', 950, 15000, 'Alta pureza germinativa (98%), tratada contra carbón y pulgón'),
(2, 'SEM-AVE-02', 'Semilla Avena Forrajera', 'Semilla', 'Supernova', '140 - 160 kg/ha', 'kg/ha', 780, 8500, 'Rápido macollaje y follaje verde denso para corte o pastoreo'),
(3, 'SEM-MAI-03', 'Semilla Maíz Grano/Silero', 'Semilla', 'Pioneer P1197', '75.000 semillas/ha', 'sem/ha', 185000, 120, 'Híbrido de alta productividad y porte erecto para ensilaje'),
(4, 'FER-DAP-01', 'Fertilizante Fosfato Diamónico (DAP 18-46-0)', 'Fertilizante', 'Granulado', '150 - 200 kg/ha', 'kg/ha', 880, 25000, 'Nutrición fosforada inicial aplicada simultáneamente en la línea de siembra'),
(5, 'FER-UREA-02', 'Urea Perlada 46% N', 'Fertilizante', 'Perlado', '100 - 150 kg/ha', 'kg/ha', 650, 18000, 'Aporte nitrogenado para macollaje y crecimiento vegetativo'),
(6, 'INO-TRI-01', 'Inoculante / Curasemillas', 'Inoculante', 'Líquido', '150 cc / 100 kg semilla', 'cc/100kg', 12500, 50, 'Protección fungicida + insecticida de plántula');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `proveedores`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `proveedores`;
CREATE TABLE `proveedores` (
  `id_proveedor` int(11) NOT NULL AUTO_INCREMENT,
  `rut` varchar(100) NOT NULL,
  `razon_social` varchar(255) NOT NULL,
  `contacto_nombre` varchar(255) DEFAULT NULL,
  `telefono` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id_proveedor`),
  UNIQUE KEY `rut` (`rut`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `proveedores` (1 registros)

INSERT INTO `proveedores` VALUES
(1, '76.123.456-7', 'Salfa Agrícola John Deere', 'Matías Morales', '+56432321100', NULL);

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `requerimientos_maquinaria`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `requerimientos_maquinaria`;
CREATE TABLE `requerimientos_maquinaria` (
  `id_requerimiento` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_requerimiento` varchar(150) NOT NULL,
  `descripcion` text DEFAULT NULL,
  PRIMARY KEY (`id_requerimiento`),
  UNIQUE KEY `nombre_requerimiento` (`nombre_requerimiento`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `requerimientos_maquinaria` (2 registros)

INSERT INTO `requerimientos_maquinaria` VALUES
(1, 'Licencia Clase D Vigente', 'Licencia municipal para operar maquinaria agrícola'),
(2, 'Curso de Aplicador de Plaguicidas SAG', 'Acreditación SAG para equipos de pulverización');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `roles`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `roles`;
CREATE TABLE `roles` (
  `id_rol` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_rol` varchar(150) NOT NULL,
  PRIMARY KEY (`id_rol`),
  UNIQUE KEY `nombre_rol` (`nombre_rol`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `roles` (2 registros)

INSERT INTO `roles` VALUES
(1, 'Administrador'),
(2, 'Operador');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `servicios`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `servicios`;
CREATE TABLE `servicios` (
  `id` varchar(100) NOT NULL,
  `nombre` varchar(255) NOT NULL,
  `unidad` varchar(150) NOT NULL,
  `tarifa_estimada` int(11) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `icono` varchar(150) DEFAULT NULL,
  `pagina_detalle` varchar(255) DEFAULT NULL,
  `consumo_litros_hora` double DEFAULT 0,
  `costo_hora_operador` double DEFAULT 0,
  `costo_insumos_base` double DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `servicios` (4 registros)

INSERT INTO `servicios` VALUES
('forrajes', 'Heno y Forrajes', 'Hectáreas', 60000, 'Confección de fardos de alta densidad para nutrición animal con empaque rápido y eficiente.', 'fa-wheat-awn', 'forrajes.html', 16.5, 7500, 6500),
('siembra', 'Siembra de Precisión', 'Hectáreas', 55000, 'Siembra mecanizada de cereales y granos finos, distribución homogénea de semilla y fertilizante base.', 'fa-seedling', 'servicio-siembra.html', 14, 6500, 4000),
('tractor', 'Preparación y Movimiento de Suelo', 'Hectáreas', 45000, 'Acondicionamiento profesional de terrenos agrícolas: subsolado, arado reversible y rastraje nivelador.', 'fa-tractor', 'preparacion-suelo.html', 18, 7000, 3000),
('transporte', 'Logística de Cosecha y Traslado', 'Toneladas', 25000, 'Camiones tolva cerealeros y transporte especializado para traslado seguro de granos a molinos o acopios.', 'fa-truck-ramp-box', 'transporte.html', 22, 8000, 2500);

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `tipo_servicios`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `tipo_servicios`;
CREATE TABLE `tipo_servicios` (
  `id_tipo_servicio` int(11) NOT NULL AUTO_INCREMENT,
  `codigo` varchar(50) NOT NULL,
  `nombre` varchar(150) NOT NULL,
  `descripcion` text DEFAULT NULL,
  PRIMARY KEY (`id_tipo_servicio`),
  UNIQUE KEY `codigo` (`codigo`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `tipo_servicios` (4 registros)

INSERT INTO `tipo_servicios` VALUES
(1, 'SUELO', 'Preparación de Suelos', 'Laboreo primario y secundario, subsolado, arado y rastraje'),
(2, 'SIEMBRA', 'Siembra Mecanizada', 'Siembra de precisión para cereales y granos finos con fertilización'),
(3, 'FORRAJE', 'Conservación de Forrajes', 'Corte, hilerado, rotoenfardado y embolado de pasturas'),
(4, 'TRANSPORTE', 'Logística de Cosecha', 'Traslado de granos y fardos con camiones tolva');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `tipos_maquinaria`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `tipos_maquinaria`;
CREATE TABLE `tipos_maquinaria` (
  `id_tipo_maquinaria` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_tipo` varchar(150) NOT NULL,
  `descripcion` text DEFAULT NULL,
  PRIMARY KEY (`id_tipo_maquinaria`),
  UNIQUE KEY `nombre_tipo` (`nombre_tipo`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `tipos_maquinaria` (5 registros)

INSERT INTO `tipos_maquinaria` VALUES
(1, 'Tractor Agrícola', NULL),
(2, 'Implemento de Labranza', NULL),
(3, 'Sembradora', NULL),
(4, 'Rotoenfardadora', NULL),
(5, 'Camión de Transporte', NULL);

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `trabajadores`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `trabajadores`;
CREATE TABLE `trabajadores` (
  `id_trabajador` int(11) NOT NULL AUTO_INCREMENT,
  `rut` varchar(100) NOT NULL,
  `nombre` varchar(255) NOT NULL,
  `apellido` varchar(255) NOT NULL,
  `telefono` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `id_cargo` int(11) DEFAULT NULL,
  `estado` varchar(150) NOT NULL DEFAULT 'Activo',
  PRIMARY KEY (`id_trabajador`),
  UNIQUE KEY `rut` (`rut`),
  KEY `idx_trabajadores_cargo` (`id_cargo`),
  CONSTRAINT `fk_trabajadores_cargo` FOREIGN KEY (`id_cargo`) REFERENCES `cargos` (`id_cargo`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `trabajadores` (4 registros)

INSERT INTO `trabajadores` VALUES
(1, '15.678.901-2', 'Juan', 'Carlos Pérez Morales', '+56 9 8765 4321', 'operador1@agricolasantamarta.cl', 1, 'Activo'),
(2, '16.789.012-3', 'Manuel', 'Antonio Castro Rivas', '+56 9 8765 4321', 'operador2@agricolasantamarta.cl', 1, 'Activo'),
(3, '14.567.890-1', 'Pedro', 'Pablo Gómez Sandoval', '+56 9 8765 4321', 'operador3@agricolasantamarta.cl', 1, 'Activo'),
(4, '13.456.789-0', 'Roberto', 'Valenzuela Soto', '+56 9 8765 4321', 'operador4@agricolasantamarta.cl', 1, 'Inactivo');

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `trabajadores_requerimientos`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `trabajadores_requerimientos`;
CREATE TABLE `trabajadores_requerimientos` (
  `id_trabajador` int(11) NOT NULL,
  `id_requerimiento` int(11) NOT NULL,
  `fecha_acreditacion` date NOT NULL,
  PRIMARY KEY (`id_trabajador`,`id_requerimiento`),
  KEY `idx_tr_req` (`id_requerimiento`),
  CONSTRAINT `fk_tr_req` FOREIGN KEY (`id_requerimiento`) REFERENCES `requerimientos_maquinaria` (`id_requerimiento`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_tr_trabajador` FOREIGN KEY (`id_trabajador`) REFERENCES `trabajadores` (`id_trabajador`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Estructura de tabla para la tabla `usuarios`
-- --------------------------------------------------------

DROP TABLE IF EXISTS `usuarios`;
CREATE TABLE `usuarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(100) NOT NULL,
  `password_hash` text NOT NULL,
  `nombre_completo` varchar(255) NOT NULL,
  `rol` varchar(150) DEFAULT 'operador',
  `fecha_registro` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcado de datos para la tabla `usuarios` (2 registros)

INSERT INTO `usuarios` VALUES
(1, 'admin', 'scrypt:5af21809303453f0c74b949163e5301c:8f210ae140653a04adeb6068de338a14b297dd46ee2796bd5ac5045af24c234d84aded36d7e79085ed8ea22eb5a65247592e99f818f28790f57513eb0090448c', 'Administrador General SIGAM', 'admin', '2026-10-28 20:49:21'),
(2, 'operador', 'campo2026', 'Operador de Faena Central', 'operador', '2026-10-28 20:49:21');

SET FOREIGN_KEY_CHECKS = 1;
-- Fin del Respaldo
