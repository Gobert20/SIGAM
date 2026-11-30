-- =============================================================================
-- Base de Datos: servicios_agricolas (MySQL / MariaDB)
-- Migrado automáticamente desde SQLite (agricola.db)
-- Fecha de generación: 2026-11-28T17:54:47.804Z
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `servicios_agricolas`
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE `servicios_agricolas`;

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
SET time_zone = '+00:00';

-- Limpieza preventiva
DROP TABLE IF EXISTS `mantenciones`;
DROP TABLE IF EXISTS `faenas`;
DROP TABLE IF EXISTS `cotizaciones`;
DROP TABLE IF EXISTS `maquinarias`;
DROP TABLE IF EXISTS `trabajadores_requerimientos`;
DROP TABLE IF EXISTS `trabajadores`;
DROP TABLE IF EXISTS `requerimientos_maquinaria`;
DROP TABLE IF EXISTS `proveedores`;
DROP TABLE IF EXISTS `operadores`;
DROP TABLE IF EXISTS `herramientas`;
DROP TABLE IF EXISTS `clientes`;
DROP TABLE IF EXISTS `servicios`;
DROP TABLE IF EXISTS `categorias`;
DROP TABLE IF EXISTS `cargos`;
DROP TABLE IF EXISTS `roles`;
DROP TABLE IF EXISTS `tipos_maquinaria`;
DROP TABLE IF EXISTS `usuarios`;

-- =============================================================================
-- DDL: ESTRUCTURA DE TABLAS (InnoDB + utf8mb4)
-- =============================================================================

CREATE TABLE `cargos` (
    `id_cargo` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre_cargo` VARCHAR(150) NOT NULL UNIQUE,
    `descripcion` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `roles` (
    `id_rol` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre_rol` VARCHAR(150) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `categorias` (
    `id` VARCHAR(100) PRIMARY KEY,
    `nombre` VARCHAR(255) NOT NULL,
    `descripcion` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `servicios` (
    `id` VARCHAR(100) PRIMARY KEY,
    `nombre` VARCHAR(255) NOT NULL,
    `unidad` VARCHAR(150) NOT NULL,
    `tarifa_estimada` INT NOT NULL,
    `descripcion` TEXT NULL,
    `icono` VARCHAR(150) NULL,
    `pagina_detalle` VARCHAR(255) NULL,
    `consumo_litros_hora` DOUBLE NULL DEFAULT 0,
    `costo_hora_operador` DOUBLE NULL DEFAULT 0,
    `costo_insumos_base` DOUBLE NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tipos_maquinaria` (
    `id_tipo_maquinaria` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre_tipo` VARCHAR(150) NOT NULL UNIQUE,
    `descripcion` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `requerimientos_maquinaria` (
    `id_requerimiento` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre_requerimiento` VARCHAR(150) NOT NULL UNIQUE,
    `descripcion` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `clientes` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre` VARCHAR(255) NOT NULL,
    `rut` VARCHAR(100) NULL,
    `predio_defecto` TEXT NULL,
    `telefono` VARCHAR(255) NULL,
    `email` VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `proveedores` (
    `id_proveedor` INT AUTO_INCREMENT PRIMARY KEY,
    `rut` VARCHAR(100) NOT NULL UNIQUE,
    `razon_social` VARCHAR(255) NOT NULL,
    `contacto_nombre` VARCHAR(255) NULL,
    `telefono` VARCHAR(255) NULL,
    `email` VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `herramientas` (
    `id_herramienta` INT AUTO_INCREMENT PRIMARY KEY,
    `codigo_herramienta` VARCHAR(100) NOT NULL UNIQUE,
    `nombre` VARCHAR(255) NOT NULL,
    `marca` VARCHAR(255) NULL,
    `estado` VARCHAR(150) NOT NULL DEFAULT 'Disponible',
    `observaciones` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `operadores` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre_completo` VARCHAR(255) NOT NULL,
    `rut` VARCHAR(100) NULL,
    `licencia_tipo` VARCHAR(150) NULL,
    `licencia_vencimiento` DATE NOT NULL,
    `estado` VARCHAR(150) NULL DEFAULT 'Activo',
    `maquinarias_aptas` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuarios` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(100) NOT NULL UNIQUE,
    `password_hash` TEXT NOT NULL,
    `nombre_completo` VARCHAR(255) NOT NULL,
    `rol` VARCHAR(150) NULL DEFAULT 'operador',
    `fecha_registro` DATETIME NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `trabajadores` (
    `id_trabajador` INT AUTO_INCREMENT PRIMARY KEY,
    `rut` VARCHAR(100) NOT NULL UNIQUE,
    `nombre` VARCHAR(255) NOT NULL,
    `apellido` VARCHAR(255) NOT NULL,
    `telefono` VARCHAR(255) NULL,
    `email` VARCHAR(255) NULL,
    `id_cargo` INT NULL,
    `estado` VARCHAR(150) NOT NULL DEFAULT 'Activo',
    INDEX `idx_trabajadores_cargo` (`id_cargo`),
    CONSTRAINT `fk_trabajadores_cargo` FOREIGN KEY (`id_cargo`) REFERENCES `cargos` (`id_cargo`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `trabajadores_requerimientos` (
    `id_trabajador` INT NOT NULL,
    `id_requerimiento` INT NOT NULL,
    `fecha_acreditacion` DATE NOT NULL,
    PRIMARY KEY (`id_trabajador`, `id_requerimiento`),
    INDEX `idx_tr_req` (`id_requerimiento`),
    CONSTRAINT `fk_tr_trabajador` FOREIGN KEY (`id_trabajador`) REFERENCES `trabajadores` (`id_trabajador`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_tr_req` FOREIGN KEY (`id_requerimiento`) REFERENCES `requerimientos_maquinaria` (`id_requerimiento`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `maquinarias` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre` VARCHAR(255) NOT NULL,
    `categoria_id` VARCHAR(100) NOT NULL,
    `servicio_id` VARCHAR(100) NULL,
    `especificacion_label` VARCHAR(255) NULL,
    `especificacion_valor` VARCHAR(255) NULL,
    `tarifa_base` INT NULL DEFAULT 0,
    `precio_texto` VARCHAR(255) NULL,
    `estado` VARCHAR(150) NULL DEFAULT 'Disponible',
    `imagen_url` TEXT NULL,
    `codigo_interno` VARCHAR(150) NULL,
    `patente` VARCHAR(150) NULL,
    `marca` VARCHAR(255) NULL,
    `modelo` VARCHAR(255) NULL,
    `horometro_actual` DOUBLE NULL DEFAULT 0,
    `fecha_baja` DATE NULL,
    `motivo_baja` TEXT NULL,
    INDEX `idx_maq_categoria` (`categoria_id`),
    INDEX `idx_maq_servicio` (`servicio_id`),
    CONSTRAINT `fk_maquinarias_categoria` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_maquinarias_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cotizaciones` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `folio` VARCHAR(100) NOT NULL UNIQUE,
    `cliente_nombre` VARCHAR(255) NOT NULL,
    `cliente_telefono` VARCHAR(255) NOT NULL,
    `cliente_email` VARCHAR(255) NULL,
    `ubicacion` TEXT NOT NULL,
    `servicio_id` VARCHAR(100) NOT NULL,
    `maquinaria_id` INT NULL,
    `cantidad` DOUBLE NOT NULL,
    `unidad` VARCHAR(150) NOT NULL,
    `precio_unitario` INT NOT NULL,
    `total_estimado` INT NOT NULL,
    `detalles` TEXT NULL,
    `estado` VARCHAR(150) NULL DEFAULT 'Pendiente',
    `fecha_creacion` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_cotiz_servicio` (`servicio_id`),
    INDEX `idx_cotiz_maquinaria` (`maquinaria_id`),
    CONSTRAINT `fk_cotizaciones_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_cotizaciones_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `faenas` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `codigo_faena` VARCHAR(100) NOT NULL UNIQUE,
    `cliente_id` INT NOT NULL,
    `servicio_id` VARCHAR(100) NOT NULL,
    `maquinaria_id` INT NOT NULL,
    `operador_id` INT NOT NULL,
    `predio_ubicacion` TEXT NOT NULL,
    `hectareas` DOUBLE NOT NULL,
    `fecha_inicio` DATE NOT NULL,
    `fecha_termino` DATE NOT NULL,
    `horometro_inicial` DOUBLE NOT NULL,
    `horometro_final` DOUBLE NULL,
    `horas_totales` DOUBLE NULL,
    `observaciones` TEXT NULL,
    `estado` VARCHAR(150) NULL DEFAULT 'En Ejecución',
    `fecha_registro` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    `litros_petroleo` DOUBLE NULL DEFAULT 0,
    `precio_litro_combustible` DOUBLE NULL DEFAULT 1050,
    `costo_operador` DOUBLE NULL DEFAULT 0,
    `ingreso_total` DOUBLE NULL DEFAULT 0,
    `gastos_totales` DOUBLE NULL DEFAULT 0,
    `ganancia_neta` DOUBLE NULL DEFAULT 0,
    INDEX `idx_faenas_cliente` (`cliente_id`),
    INDEX `idx_faenas_servicio` (`servicio_id`),
    INDEX `idx_faenas_maquinaria` (`maquinaria_id`),
    INDEX `idx_faenas_operador` (`operador_id`),
    CONSTRAINT `fk_faenas_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `clientes` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_faenas_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_faenas_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_faenas_operador` FOREIGN KEY (`operador_id`) REFERENCES `operadores` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `mantenciones` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `maquinaria_id` INT NOT NULL,
    `tipo` VARCHAR(255) NOT NULL,
    `fecha_programada` DATE NOT NULL,
    `fecha_realizada` DATE NULL,
    `responsable_taller` VARCHAR(255) NOT NULL,
    `descripcion` TEXT NOT NULL,
    `costo_estimado` INT NULL DEFAULT 0,
    `estado` VARCHAR(150) NULL DEFAULT 'Programada',
    `observaciones` TEXT NULL,
    `fecha_registro` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_maint_maquinaria` (`maquinaria_id`),
    CONSTRAINT `fk_mantenciones_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DML: INSERCIÓN DE DATOS TRANSFERIDOS
-- =============================================================================

-- Datos para la tabla: `cargos` (2 registros)
INSERT INTO `cargos` (`id_cargo`, `nombre_cargo`, `descripcion`) VALUES
(1, 'Tractorista Especializado', 'Operación de maquinaria pesada agrícola'),
(2, 'Mecánico de Taller', 'Mantenimiento preventivo y correctivo');

-- Datos para la tabla: `roles` (2 registros)
INSERT INTO `roles` (`id_rol`, `nombre_rol`) VALUES
(1, 'Administrador'),
(2, 'Operador');

-- Datos para la tabla: `categorias` (4 registros)
INSERT INTO `categorias` (`id`, `nombre`, `descripcion`) VALUES
('suelo', 'Movimiento de Suelo', 'Preparación profunda, descompactación, arado y refinamiento de cama de siembra'),
('siembra', 'Siembra', 'Siembra mecanizada y directa cero labranza con dosificación de precisión'),
('forrajes', 'Forrajes', 'Corte, hilerado y confección de fardos de alta densidad para nutrición animal'),
('traslado', 'Traslado de Cosecha', 'Logística de granos y flete agrícola con camiones tolva cerealeros');

-- Datos para la tabla: `servicios` (4 registros)
INSERT INTO `servicios` (`id`, `nombre`, `unidad`, `tarifa_estimada`, `descripcion`, `icono`, `pagina_detalle`, `consumo_litros_hora`, `costo_hora_operador`, `costo_insumos_base`) VALUES
('tractor', 'Preparación y Movimiento de Suelo', 'Hectáreas', 45000, 'Acondicionamiento profesional de terrenos agrícolas: subsolado, arado reversible y rastraje nivelador.', 'fa-tractor', 'preparacion-suelo.html', 18, 7000, 3000),
('siembra', 'Siembra de Precisión', 'Hectáreas', 55000, 'Siembra mecanizada de cereales y granos finos, distribución homogénea de semilla y fertilizante base.', 'fa-seedling', 'servicio-siembra.html', 14, 6500, 4000),
('forrajes', 'Heno y Forrajes', 'Hectáreas', 60000, 'Confección de fardos de alta densidad para nutrición animal con empaque rápido y eficiente.', 'fa-wheat-awn', 'forrajes.html', 16.5, 7500, 6500),
('transporte', 'Logística de Cosecha y Traslado', 'Toneladas', 25000, 'Camiones tolva cerealeros y transporte especializado para traslado seguro de granos a molinos o acopios.', 'fa-truck-ramp-box', 'transporte.html', 22, 8000, 2500);

-- Datos para la tabla: `tipos_maquinaria` (5 registros)
INSERT INTO `tipos_maquinaria` (`id_tipo_maquinaria`, `nombre_tipo`, `descripcion`) VALUES
(1, 'Tractor Agrícola', NULL),
(2, 'Implemento de Labranza', NULL),
(3, 'Sembradora', NULL),
(4, 'Rotoenfardadora', NULL),
(5, 'Camión de Transporte', NULL);

-- Datos para la tabla: `requerimientos_maquinaria` (2 registros)
INSERT INTO `requerimientos_maquinaria` (`id_requerimiento`, `nombre_requerimiento`, `descripcion`) VALUES
(1, 'Licencia Clase D Vigente', 'Licencia municipal para operar maquinaria agrícola'),
(2, 'Curso de Aplicador de Plaguicidas SAG', 'Acreditación SAG para equipos de pulverización');

-- Datos para la tabla: `clientes` (4 registros)
INSERT INTO `clientes` (`id`, `nombre`, `rut`, `predio_defecto`, `telefono`, `email`) VALUES
(1, 'Fundo Las Trancas SpA', '76.452.190-3', 'Ruta 5 Sur Km 480, Fundo Las Trancas, Los Ángeles', '+56987112233', 'contacto@lastrancas.cl'),
(2, 'Agrícola El Roble Ltda.', '78.910.420-K', 'Camino a Mulchén Km 12, Hijuela 4', '+56976543210', 'administracion@elroble.cl'),
(3, 'Sociedad Agrícola Doña Marta', '77.302.810-5', 'Sector Santa Clara Lote B-2, Chillán Viejo', '+56991223344', 'dmarta@agricola.cl'),
(4, 'Fundo San Manuel', '12.345.678-9', 'Fundo San Manuel Parcela 8, Negrete', '+56988776655', 'contacto@sanmanuel.cl');

-- Datos para la tabla: `proveedores` (1 registros)
INSERT INTO `proveedores` (`id_proveedor`, `rut`, `razon_social`, `contacto_nombre`, `telefono`, `email`) VALUES
(1, '76.123.456-7', 'Salfa Agrícola John Deere', 'Matías Morales', '+56432321100', NULL);

-- Datos para la tabla: `herramientas` (4 registros)
INSERT INTO `herramientas` (`id_herramienta`, `codigo_herramienta`, `nombre`, `marca`, `estado`, `observaciones`) VALUES
(1, 'HERR-01', 'Llave de Impacto Neumatica 1/2', 'DeWalt', 'Operativa', 'Para cambio rapido de puntas de arado'),
(2, 'HERR-02', 'Engrasadora Neumatica de Alta Presion', 'Samson', 'Operativa', 'Lubricacion de toma de fuerza y rodillos'),
(3, 'HERR-03', 'Calibrador de Profundidad y Presion de Siembra', 'Gaspardo', 'Operativa', 'Ajuste de trenes de siembra'),
(4, 'HERR-04', 'Medidor de Humedad de Forraje / Heno', 'Draminski', 'Operativa', 'Control previo a empaque y plastificado');

-- Datos para la tabla: `operadores` (4 registros)
INSERT INTO `operadores` (`id`, `nombre_completo`, `rut`, `licencia_tipo`, `licencia_vencimiento`, `estado`, `maquinarias_aptas`) VALUES
(1, 'Juan Carlos Pérez Morales', '15.678.901-2', 'Clase D (Maquinaria Agrícola)', '2028-11-20', 'Activo', 'Tractor John Deere, Arado, Subsolador'),
(2, 'Manuel Antonio Castro Rivas', '16.789.012-3', 'Clase D (Maquinaria Agrícola)', '2027-08-15', 'Activo', 'Tractor John Deere, Sembradora Gaspardo'),
(3, 'Pedro Pablo Gómez Sandoval', '14.567.890-1', 'Clase D (Maquinaria Pesada)', '2029-03-10', 'Activo', 'Rotoenfardadora Kuhn, Tractor John Deere'),
(4, 'Roberto Valenzuela Soto', '13.456.789-0', 'Clase D (Vencida)', '2023-01-15', 'Inactivo', 'Camion Tolva Cerealero 30T');

-- Datos para la tabla: `usuarios` (2 registros)
INSERT INTO `usuarios` (`id`, `username`, `password_hash`, `nombre_completo`, `rol`, `fecha_registro`) VALUES
(1, 'admin', 'scrypt:5af21809303453f0c74b949163e5301c:8f210ae140653a04adeb6068de338a14b297dd46ee2796bd5ac5045af24c234d84aded36d7e79085ed8ea22eb5a65247592e99f818f28790f57513eb0090448c', 'Administrador General SIGAM', 'admin', '2026-10-28 17:49:21'),
(2, 'operador', 'campo2026', 'Operador de Faena Central', 'operador', '2026-10-28 17:49:21');

-- Datos para la tabla: `trabajadores` (4 registros)
INSERT INTO `trabajadores` (`id_trabajador`, `rut`, `nombre`, `apellido`, `telefono`, `email`, `id_cargo`, `estado`) VALUES
(1, '15.678.901-2', 'Juan', 'Carlos Pérez Morales', '+56 9 8765 4321', 'operador1@agricolasantamarta.cl', 1, 'Activo'),
(2, '16.789.012-3', 'Manuel', 'Antonio Castro Rivas', '+56 9 8765 4321', 'operador2@agricolasantamarta.cl', 1, 'Activo'),
(3, '14.567.890-1', 'Pedro', 'Pablo Gómez Sandoval', '+56 9 8765 4321', 'operador3@agricolasantamarta.cl', 1, 'Activo'),
(4, '13.456.789-0', 'Roberto', 'Valenzuela Soto', '+56 9 8765 4321', 'operador4@agricolasantamarta.cl', 1, 'Inactivo');

-- Datos para la tabla: `maquinarias` (7 registros)
INSERT INTO `maquinarias` (`id`, `nombre`, `categoria_id`, `servicio_id`, `especificacion_label`, `especificacion_valor`, `tarifa_base`, `precio_texto`, `estado`, `imagen_url`, `codigo_interno`, `patente`, `marca`, `modelo`, `horometro_actual`, `fecha_baja`, `motivo_baja`) VALUES
(1, 'Tractor John Deere + Arado Reversible', 'suelo', 'tractor', 'Profundidad', 'Hasta 35 cm (4 Discos)', 45000, 'Tarifa a convenir según predio', 'Disponible', 'img/siembra_tractores_espera.jpg', 'TRAC-01', 'JD-2024', 'John Deere', '6125M', 1429, NULL, NULL),
(2, 'Rotofresa / Rotavator Agrícola', 'suelo', 'tractor', 'Ancho Trabajo', '2.20 m (Cama de siembra)', 42000, 'Tarifa a convenir según predio', 'Disponible', 'img/corte_segadora_forraje_campo.jpg', 'ROT-02', 'ROTO-22', 'Maschio', 'B 205', 540, NULL, NULL),
(3, 'Subsolador Descompactador (5 Puntas)', 'suelo', 'tractor', 'Función', 'Rompe piso de arado (50 cm)', 48000, 'Tarifa a convenir según predio', 'Disponible', 'img/siembra_cabina_terreno.jpg', 'SUB-03', 'SUB-05', 'Baldan', 'SDA 5', 320, NULL, NULL),
(4, 'Rastra Niveladora (24 Discos)', 'suelo', 'tractor', 'Ancho Trabajo', '3.00 m (Destrozado de terrones)', 38000, 'Tarifa a convenir según predio', 'Disponible', 'img/siembra_gaspardo_carga_fertilizante.jpg', 'RAS-04', 'RAS-24', 'Civemasa', 'SAC 24', 410, NULL, NULL),
(5, 'Rotoenfardadora y Emboladora Kuhn', 'forrajes', 'forrajes', 'Rendimiento', 'Alta producción de fardos', 60000, 'Tarifa a convenir según volumen', 'Disponible', 'img/embolado_rotoenfardadora_kuhn.jpg', 'FOR-05', 'KUHN-31', 'Kuhn', 'FBP 3135', 890, NULL, NULL),
(6, 'Tractor John Deere + Sembradora Gaspardo', 'siembra', 'siembra', 'Capacidad', 'Cereales y granos finos', 55000, 'Tarifa a convenir según hectáreas', 'Disponible', 'img/siembra_tractores_espera.jpg', 'SEM-06', 'GASP-06', 'Gaspardo', 'MTE 6', 670, NULL, NULL),
(7, 'Camión Tolva Cerealero 30T', 'traslado', 'transporte', 'Capacidad', '30 Toneladas', 25000, 'Tarifa a convenir según tramo', 'Disponible', 'img/siembra_transporte_cama_baja.jpg', 'CAM-07', 'LK-88-21', 'Mercedes-Benz', 'Actros 2645', 3200, NULL, NULL);

-- Datos para la tabla: `cotizaciones` (4 registros)
INSERT INTO `cotizaciones` (`id`, `folio`, `cliente_nombre`, `cliente_telefono`, `cliente_email`, `ubicacion`, `servicio_id`, `maquinaria_id`, `cantidad`, `unidad`, `precio_unitario`, `total_estimado`, `detalles`, `estado`, `fecha_creacion`) VALUES
(1, 'COT-2026-001', 'Fundo El Roble - Carlos Henríquez', '+56987654321', 'chenriquez@elroble.cl', 'Los Ángeles, Biobío', 'tractor', 1, 20, 'Horas', 45000, 900000, 'Subsolado profundo para siembra de trigo de invierno', 'Aprobado', '2026-10-28 17:49:21'),
(2, 'COT-2026-2863', 'Fundo La Esperanza', '+56911223344', 'esperanza@campo.cl', 'Chillán, Ñuble', 'siembra', NULL, 15, 'Hectáreas', 55000, 825000, 'Siembra de trigo candeal con rastra preparatoria', 'Pendiente', '2026-10-28 17:55:58'),
(3, 'COT-2026-0003', 'pruebas', '12345523523', 'prueba@ejemplo.com', 'Negrete', 'forrajes', NULL, 15, 'Hectáreas', 50000, 750000, 'mensajes de prueba', 'Pendiente', '2026-11-16 18:14:25'),
(4, 'COT-2026-0004', 'rueba', '124124', 'sfasf@ejemplo.com', 'qee', 'tractor', NULL, 21, 'Hectáreas', 45000, 945000, 'asasf', 'Aprobado', '2026-11-19 01:39:12');

-- Datos para la tabla: `faenas` (5 registros)
INSERT INTO `faenas` (`id`, `codigo_faena`, `cliente_id`, `servicio_id`, `maquinaria_id`, `operador_id`, `predio_ubicacion`, `hectareas`, `fecha_inicio`, `fecha_termino`, `horometro_inicial`, `horometro_final`, `horas_totales`, `observaciones`, `estado`, `fecha_registro`, `litros_petroleo`, `precio_litro_combustible`, `costo_operador`, `ingreso_total`, `gastos_totales`, `ganancia_neta`) VALUES
(1, 'FAE-2026-089', 1, 'forrajes', 1, 1, 'Ruta 5 Sur Km 480, Fundo Las Trancas (Potrero Central)', 45.5, '2026-11-03', '2026-11-06', 1420.5, 1429, 8.5, 'Faena de corte e hilerado de forraje de primavera', 'Finalizada', '2026-11-04 18:01:52', 635.3, 1050, 288750, 2730000, 1115013, 1614988),
(2, 'FAE-2026-002', 1, 'siembra', 6, 2, 'Ruta 5 Sur Km 480, Fundo Las Trancas, Los Ángeles', 17, '2026-11-15', '2026-11-18', 1250, 1258.5, 8.5, 'Faena asignada desde SIGAM', 'Finalizada', '2026-11-15 09:10:25', 119, 1050, 55250, 935000, 248200, 686800),
(3, 'FAE-2026-003', 4, 'siembra', 6, 3, 'Fundo San Manuel Parcela 8, Negrete', 15, '2026-11-18', '2026-11-18', 1250, 1255.5, 5.5, 'Faena asignada desde SIGAM', 'Finalizada', '2026-11-16 18:26:24', 77, 1050, 35750, 825000, 176600, 648400),
(4, 'FAE-2026-004', 2, 'tractor', 1, 1, 'Camino Las Rosas Km 12, Fundo El Roble, Mulchén', 30, '2026-11-10', '2026-11-12', 1430, 1445, 15, 'Labor de subsolado profundo y arado reversible', 'Finalizada', '2026-11-19 01:59:52', 0, 1050, 0, 0, 0, 0),
(6, 'FAE-2026-006', 1, 'transporte', 7, 3, 'Ruta 5 Sur Km 480 a Molino Biobío', 50, '2026-11-16', '2026-11-17', 820, 832, 12, 'Traslado de 50 toneladas de granos de avena en camión tolva', 'Finalizada', '2026-11-19 01:59:52', 0, 1050, 0, 0, 0, 0);

-- Datos para la tabla: `mantenciones` (3 registros)
INSERT INTO `mantenciones` (`id`, `maquinaria_id`, `tipo`, `fecha_programada`, `fecha_realizada`, `responsable_taller`, `descripcion`, `costo_estimado`, `estado`, `observaciones`, `fecha_registro`) VALUES
(1, 1, 'Preventiva', '2026-11-15', NULL, 'Taller Central John Deere Los Ángeles', 'Cambio de aceite hidráulico de transmisión y filtro de aire de motor', 350000, 'Programada', 'A los 1500 hrs motor', '2026-11-12 16:26:39'),
(2, 2, 'Correctiva', '2026-11-02', '2026-11-04', 'Maestranza Agrícola Don Pedro', 'Cambio de puntas de arado reversible desgastadas por terreno pedregoso', 180000, 'Realizada', 'Probado en campo con éxito', '2026-11-12 16:26:39'),
(3, 4, 'Preventiva', '2026-11-20', NULL, 'Servicio Técnico Kuhn Oficial', 'Calibración de atador de hilo y engrase de rodamientos de cámara variable', 220000, 'Programada', 'Previo a temporada alta de heno', '2026-11-12 16:26:39');

SET FOREIGN_KEY_CHECKS = 1;
-- =============================================================================
-- Fin del Script de Migración (57 registros en 17 tablas)
-- =============================================================================
