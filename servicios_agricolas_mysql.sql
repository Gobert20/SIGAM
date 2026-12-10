-- =============================================================================
-- Base de Datos: servicios_agricolas (MySQL / MariaDB)
-- Versión Normalizada v2.0 - Proyecto SIGAM
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `servicios_agricolas`
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE `servicios_agricolas`;

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
SET time_zone = '+00:00';

-- Limpieza preventiva en orden inverso de dependencias
DROP TABLE IF EXISTS `detalle_faenas`;
DROP TABLE IF EXISTS `faenas`;
DROP TABLE IF EXISTS `cotizaciones`;
DROP TABLE IF EXISTS `mantenciones`;
DROP TABLE IF EXISTS `detalle_maquinaria`;
DROP TABLE IF EXISTS `maquinarias`;
DROP TABLE IF EXISTS `trabajadores_requerimientos`;
DROP TABLE IF EXISTS `usuarios`;
DROP TABLE IF EXISTS `trabajadores`;
DROP TABLE IF EXISTS `requerimientos_maquinaria`;
DROP TABLE IF EXISTS `tipos_maquinaria`;
DROP TABLE IF EXISTS `proveedores`;
DROP TABLE IF EXISTS `clientes`;
DROP TABLE IF EXISTS `servicios`;
DROP TABLE IF EXISTS `categorias`;
DROP TABLE IF EXISTS `roles`;

-- =============================================================================
-- DDL: TABLAS CATÁLOGO Y ENTIDADES BASE
-- =============================================================================

CREATE TABLE `roles` (
    `id_rol` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre_rol` VARCHAR(150) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `categorias` (
    `id` VARCHAR(100) PRIMARY KEY,
    `nombre` VARCHAR(255) NOT NULL,
    `descripcion` TEXT NULL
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

CREATE TABLE `clientes` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre` VARCHAR(255) NOT NULL,
    `rut` VARCHAR(100) NOT NULL UNIQUE,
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

-- =============================================================================
-- DDL: PERSONAL, ACCESO Y ACREDITACIONES
-- =============================================================================

CREATE TABLE `trabajadores` (
    `id_trabajador` INT AUTO_INCREMENT PRIMARY KEY,
    `rut` VARCHAR(100) NOT NULL UNIQUE,
    `nombre` VARCHAR(255) NOT NULL,
    `apellido` VARCHAR(255) NOT NULL,
    `telefono` VARCHAR(255) NULL,
    `email` VARCHAR(255) NULL,
    `licencia_tipo` VARCHAR(150) NULL,
    `licencia_vencimiento` DATE NULL,
    `estado` VARCHAR(150) NOT NULL DEFAULT 'Activo'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuarios` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `trabajador_id` INT NULL UNIQUE,
    `rol_id` INT NOT NULL,
    `username` VARCHAR(100) NOT NULL UNIQUE,
    `password_hash` TEXT NOT NULL,
    `fecha_registro` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_usuarios_trabajador` (`trabajador_id`),
    INDEX `idx_usuarios_rol` (`rol_id`),
    CONSTRAINT `fk_usuarios_trabajador` FOREIGN KEY (`trabajador_id`) REFERENCES `trabajadores` (`id_trabajador`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_usuarios_rol` FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id_rol`) ON DELETE RESTRICT ON UPDATE CASCADE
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

-- =============================================================================
-- DDL: FLOTA DE MAQUINARIA Y MANTENCIONES
-- =============================================================================

CREATE TABLE `maquinarias` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `nombre` VARCHAR(255) NOT NULL,
    `patente` VARCHAR(150) NOT NULL UNIQUE,
    `marca` VARCHAR(255) NOT NULL,
    `modelo` VARCHAR(255) NOT NULL,
    `categoria_id` VARCHAR(100) NOT NULL,
    `servicio_id` VARCHAR(100) NULL,
    `tipo_maquinaria_id` INT NOT NULL,
    `requerimiento_id` INT NULL,
    `tarifa_base` INT NULL DEFAULT 0,
    `estado` VARCHAR(150) NULL DEFAULT 'Disponible',
    `imagen_url` TEXT NULL,
    INDEX `idx_maq_categoria` (`categoria_id`),
    INDEX `idx_maq_servicio` (`servicio_id`),
    INDEX `idx_maq_tipo` (`tipo_maquinaria_id`),
    INDEX `idx_maq_req` (`requerimiento_id`),
    CONSTRAINT `fk_maquinarias_categoria` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_maquinarias_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_maquinarias_tipo` FOREIGN KEY (`tipo_maquinaria_id`) REFERENCES `tipos_maquinaria` (`id_tipo_maquinaria`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `fk_maquinarias_req` FOREIGN KEY (`requerimiento_id`) REFERENCES `requerimientos_maquinaria` (`id_requerimiento`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `detalle_maquinaria` (
    `id_detalle_maquinaria` INT AUTO_INCREMENT PRIMARY KEY,
    `maquinaria_id` INT NOT NULL UNIQUE,
    `proveedor_id` INT NULL,
    `fecha_adquisicion` DATE NOT NULL,
    `fecha_baja` DATE NULL,
    `motivo_baja` TEXT NULL,
    `ultima_mantencion` DATE NULL,
    `especificacion_tecnica` TEXT NULL,
    INDEX `idx_det_maq` (`maquinaria_id`),
    INDEX `idx_det_prov` (`proveedor_id`),
    CONSTRAINT `fk_detalle_maquinaria_maq` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_detalle_maquinaria_prov` FOREIGN KEY (`proveedor_id`) REFERENCES `proveedores` (`id_proveedor`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `mantenciones` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `maquinaria_id` INT NOT NULL,
    `proveedor_id` INT NULL,
    `tipo` VARCHAR(255) NOT NULL,
    `fecha_programada` DATE NOT NULL,
    `fecha_realizada` DATE NULL,
    `descripcion` TEXT NOT NULL,
    `costo_estimado` INT NULL DEFAULT 0,
    `estado` VARCHAR(150) NULL DEFAULT 'Programada',
    `observaciones` TEXT NULL,
    `fecha_registro` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_maint_maquinaria` (`maquinaria_id`),
    INDEX `idx_maint_proveedor` (`proveedor_id`),
    CONSTRAINT `fk_mantenciones_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_mantenciones_proveedor` FOREIGN KEY (`proveedor_id`) REFERENCES `proveedores` (`id_proveedor`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DDL: OPERACIONES (COTIZACIONES Y FAENAS)
-- =============================================================================

CREATE TABLE `cotizaciones` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `folio` VARCHAR(100) NOT NULL UNIQUE,
    `cliente_id` INT NULL,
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
    INDEX `idx_cotiz_cliente` (`cliente_id`),
    INDEX `idx_cotiz_servicio` (`servicio_id`),
    INDEX `idx_cotiz_maquinaria` (`maquinaria_id`),
    CONSTRAINT `fk_cotizaciones_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `clientes` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_cotizaciones_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_cotizaciones_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `faenas` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `codigo_faena` VARCHAR(100) NOT NULL UNIQUE,
    `cotizacion_id` INT NULL UNIQUE,
    `cliente_id` INT NOT NULL,
    `servicio_id` VARCHAR(100) NOT NULL,
    `maquinaria_id` INT NOT NULL,
    `trabajador_id` INT NOT NULL,
    `fecha_inicio` DATE NOT NULL,
    `fecha_termino` DATE NOT NULL,
    `estado` VARCHAR(150) NULL DEFAULT 'En Ejecución',
    `fecha_registro` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_faenas_cotizacion` (`cotizacion_id`),
    INDEX `idx_faenas_cliente` (`cliente_id`),
    INDEX `idx_faenas_servicio` (`servicio_id`),
    INDEX `idx_faenas_maquinaria` (`maquinaria_id`),
    INDEX `idx_faenas_trabajador` (`trabajador_id`),
    CONSTRAINT `fk_faenas_cotizacion` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_faenas_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `clientes` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_faenas_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_faenas_maquinaria` FOREIGN KEY (`maquinaria_id`) REFERENCES `maquinarias` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_faenas_trabajador` FOREIGN KEY (`trabajador_id`) REFERENCES `trabajadores` (`id_trabajador`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `detalle_faenas` (
    `id_detalle_faena` INT AUTO_INCREMENT PRIMARY KEY,
    `faena_id` INT NOT NULL UNIQUE,
    `predio_ubicacion` TEXT NOT NULL,
    `hectareas` DOUBLE NOT NULL,
    `horas_totales` DOUBLE NULL DEFAULT 0,
    `litros_petroleo` DOUBLE NULL DEFAULT 0,
    `precio_litro_combustible` DOUBLE NULL DEFAULT 1050,
    `costo_operador` DOUBLE NULL DEFAULT 0,
    `ingreso_total` DOUBLE NULL DEFAULT 0,
    `gastos_totales` DOUBLE NULL DEFAULT 0,
    `ganancia_neta` DOUBLE NULL DEFAULT 0,
    `observaciones` TEXT NULL,
    INDEX `idx_det_faena` (`faena_id`),
    CONSTRAINT `fk_detalle_faenas_faena` FOREIGN KEY (`faena_id`) REFERENCES `faenas` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DML: DATOS DE PRUEBA ACTUALIZADOS
-- =============================================================================

INSERT INTO `roles` (`id_rol`, `nombre_rol`) VALUES
(1, 'Administrador'),
(2, 'Operador');

INSERT INTO `categorias` (`id`, `nombre`, `descripcion`) VALUES
('suelo', 'Movimiento de Suelo', 'Preparación profunda, descompactación, arado y refinamiento de cama de siembra'),
('siembra', 'Siembra', 'Siembra mecanizada y directa cero labranza con dosificación de precisión'),
('forrajes', 'Forrajes', 'Corte, hilerado y confección de fardos de alta densidad para nutrición animal'),
('traslado', 'Traslado de Cosecha', 'Logística de granos y flete agrícola con camiones tolva cerealeros');

INSERT INTO `tipos_maquinaria` (`id_tipo_maquinaria`, `nombre_tipo`, `descripcion`) VALUES
(1, 'Tractor Agrícola', 'Unidad motriz principal para tiro e implementos'),
(2, 'Implemento de Labranza', 'Arados, subsoladores y rastras'),
(3, 'Sembradora', 'Equipos de siembra de precisión'),
(4, 'Rotoenfardadora', 'Equipos de confección y embolado de forraje'),
(5, 'Camión de Transporte', 'Camiones tolva para traslado de cosecha');

INSERT INTO `requerimientos_maquinaria` (`id_requerimiento`, `nombre_requerimiento`, `descripcion`) VALUES
(1, 'Licencia Clase D Vigente', 'Licencia municipal obligatoria para operar maquinaria agrícola y pesada'),
(2, 'Certificación Cosecha y Forraje', 'Capacitación en operación de rotoenfardadoras y emboladoras'),
(3, 'Licencia Profesional A4/A5', 'Licencia habilitante para camiones de carga de alto tonelaje');

INSERT INTO `servicios` (`id`, `nombre`, `unidad`, `tarifa_estimada`, `descripcion`, `icono`, `pagina_detalle`, `consumo_litros_hora`, `costo_hora_operador`, `costo_insumos_base`) VALUES
('tractor', 'Preparación y Movimiento de Suelo', 'Hectáreas', 45000, 'Acondicionamiento profesional de terrenos agrícolas: subsolado, arado reversible y rastraje nivelador.', 'fa-tractor', 'preparacion-suelo.html', 18, 7000, 3000),
('siembra', 'Siembra de Precisión', 'Hectáreas', 55000, 'Siembra mecanizada de cereales y granos finos, distribución homogénea de semilla y fertilizante base.', 'fa-seedling', 'servicio-siembra.html', 14, 6500, 4000),
('forrajes', 'Heno y Forrajes', 'Hectáreas', 60000, 'Confección de fardos de alta densidad para nutrición animal con empaque rápido y eficiente.', 'fa-wheat-awn', 'forrajes.html', 16.5, 7500, 6500),
('transporte', 'Logística de Cosecha y Traslado', 'Toneladas', 25000, 'Camiones tolva cerealeros y transporte especializado para traslado seguro de granos a molinos o acopios.', 'fa-truck-ramp-box', 'transporte.html', 22, 8000, 2500);

INSERT INTO `clientes` (`id`, `nombre`, `rut`, `predio_defecto`, `telefono`, `email`) VALUES
(1, 'Fundo Las Trancas SpA', '76.452.190-3', 'Ruta 5 Sur Km 480, Fundo Las Trancas, Los Ángeles', '+56987112233', 'contacto@lastrancas.cl'),
(2, 'Agrícola El Roble Ltda.', '78.910.420-K', 'Camino a Mulchén Km 12, Hijuela 4', '+56976543210', 'administracion@elroble.cl'),
(3, 'Sociedad Agrícola Doña Marta', '77.302.810-5', 'Sector Santa Clara Lote B-2, Chillán Viejo', '+56991223344', 'dmarta@agricola.cl'),
(4, 'Fundo San Manuel', '12.345.678-9', 'Fundo San Manuel Parcela 8, Negrete', '+56988776655', 'contacto@sanmanuel.cl');

INSERT INTO `proveedores` (`id_proveedor`, `rut`, `razon_social`, `contacto_nombre`, `telefono`, `email`) VALUES
(1, '76.123.456-7', 'Salfa Agrícola John Deere', 'Matías Morales', '+56432321100', 'ventas@salfaagricola.cl'),
(2, '77.888.999-1', 'Maestranza Agrícola Don Pedro', 'Pedro Soto', '+56988112233', 'taller@maestranzadonpedro.cl');

INSERT INTO `trabajadores` (`id_trabajador`, `rut`, `nombre`, `apellido`, `telefono`, `email`, `licencia_tipo`, `licencia_vencimiento`, `estado`) VALUES
(1, '15.678.901-2', 'Juan Carlos', 'Pérez Morales', '+56 9 8765 4321', 'operador1@agricolasantamarta.cl', 'Clase D', '2028-11-20', 'Activo'),
(2, '16.789.012-3', 'Manuel Antonio', 'Castro Rivas', '+56 9 8765 4322', 'operador2@agricolasantamarta.cl', 'Clase D', '2027-08-15', 'Activo'),
(3, '14.567.890-1', 'Pedro Pablo', 'Gómez Sandoval', '+56 9 8765 4323', 'operador3@agricolasantamarta.cl', 'Clase D y A4', '2029-03-10', 'Activo'),
(4, '13.456.789-0', 'Roberto', 'Valenzuela Soto', '+56 9 8765 4324', 'operador4@agricolasantamarta.cl', 'Clase A4 (Vencida)', '2023-01-15', 'Inactivo');

INSERT INTO `usuarios` (`id`, `trabajador_id`, `rol_id`, `username`, `password_hash`, `fecha_registro`) VALUES
(1, NULL, 1, 'admin', 'scrypt:5af21809303453f0c74b949163e5301c:8f210ae140653a04adeb6068de338a14b297dd46ee2796bd5ac5045af24c234d84aded36d7e79085ed8ea22eb5a65247592e99f818f28790f57513eb0090448c', '2026-10-28 17:49:21'),
(2, 1, 2, 'jperez', 'campo2026', '2026-10-28 17:49:21');

INSERT INTO `trabajadores_requerimientos` (`id_trabajador`, `id_requerimiento`, `fecha_acreditacion`) VALUES
(1, 1, '2024-03-15'),
(2, 1, '2024-05-10'),
(3, 1, '2023-11-01'),
(3, 2, '2024-01-20'),
(3, 3, '2024-06-12');

INSERT INTO `maquinarias` (`id`, `nombre`, `patente`, `marca`, `modelo`, `categoria_id`, `servicio_id`, `tipo_maquinaria_id`, `requerimiento_id`, `tarifa_base`, `estado`, `imagen_url`) VALUES
(1, 'Tractor John Deere + Arado Reversible', 'JD-2024', 'John Deere', '6125M', 'suelo', 'tractor', 1, 1, 45000, 'Disponible', 'img/siembra_tractores_espera.jpg'),
(2, 'Rotofresa / Rotavator Agrícola', 'ROTO-22', 'Maschio', 'B 205', 'suelo', 'tractor', 2, 1, 42000, 'Disponible', 'img/corte_segadora_forraje_campo.jpg'),
(3, 'Subsolador Descompactador (5 Puntas)', 'SUB-05', 'Baldan', 'SDA 5', 'suelo', 'tractor', 2, 1, 48000, 'Disponible', 'img/siembra_cabina_terreno.jpg'),
(4, 'Rastra Niveladora (24 Discos)', 'RAS-24', 'Civemasa', 'SAC 24', 'suelo', 'tractor', 2, 1, 38000, 'Disponible', 'img/siembra_gaspardo_carga_fertilizante.jpg'),
(5, 'Rotoenfardadora y Emboladora Kuhn', 'KUHN-31', 'Kuhn', 'FBP 3135', 'forrajes', 'forrajes', 4, 2, 60000, 'Disponible', 'img/embolado_rotoenfardadora_kuhn.jpg'),
(6, 'Tractor John Deere + Sembradora Gaspardo', 'GASP-06', 'Gaspardo', 'MTE 6', 'siembra', 'siembra', 3, 1, 55000, 'Disponible', 'img/siembra_tractores_espera.jpg'),
(7, 'Camión Tolva Cerealero 30T', 'LK-88-21', 'Mercedes-Benz', 'Actros 2645', 'traslado', 'transporte', 5, 3, 25000, 'Disponible', 'img/siembra_transporte_cama_baja.jpg');

INSERT INTO `detalle_maquinaria` (`id_detalle_maquinaria`, `maquinaria_id`, `proveedor_id`, `fecha_adquisicion`, `fecha_baja`, `motivo_baja`, `ultima_mantencion`, `especificacion_tecnica`) VALUES
(1, 1, 1, '2022-04-10', NULL, NULL, '2026-10-01', 'Profundidad de arado hasta 35 cm (4 Discos)'),
(2, 2, 1, '2023-01-15', NULL, NULL, '2026-11-04', 'Ancho de trabajo 2.20 m para cama de siembra'),
(3, 3, 1, '2023-06-20', NULL, NULL, NULL, 'Descompactación profunda hasta 50 cm (5 puntas)'),
(4, 4, 1, '2023-08-12', NULL, NULL, NULL, 'Ancho de trabajo 3.00 m (24 discos)'),
(5, 5, 1, '2024-02-05', NULL, NULL, NULL, 'Alta producción de fardos con encintado integrado'),
(6, 6, 1, '2024-03-18', NULL, NULL, NULL, 'Siembra de precisión para cereales y granos finos'),
(7, 7, 1, '2021-11-30', NULL, NULL, NULL, 'Tolva cerealera con capacidad de carga de 30 toneladas');

INSERT INTO `mantenciones` (`id`, `maquinaria_id`, `proveedor_id`, `tipo`, `fecha_programada`, `fecha_realizada`, `descripcion`, `costo_estimado`, `estado`, `observaciones`, `fecha_registro`) VALUES
(1, 1, 1, 'Preventiva', '2026-11-15', NULL, 'Cambio de aceite hidráulico de transmisión y filtro de aire de motor', 350000, 'Programada', 'Revisión periódica de temporada', '2026-11-12 16:26:39'),
(2, 2, 2, 'Correctiva', '2026-11-02', '2026-11-04', 'Cambio de puntas de arado reversible desgastadas por terreno pedregoso', 180000, 'Realizada', 'Probado en campo con éxito', '2026-11-12 16:26:39'),
(3, 5, 1, 'Preventiva', '2026-11-20', NULL, 'Calibración de atador de hilo y engrase de rodamientos de cámara variable', 220000, 'Programada', 'Previo a temporada alta de heno', '2026-11-12 16:26:39');

INSERT INTO `cotizaciones` (`id`, `folio`, `cliente_id`, `cliente_nombre`, `cliente_telefono`, `cliente_email`, `ubicacion`, `servicio_id`, `maquinaria_id`, `cantidad`, `unidad`, `precio_unitario`, `total_estimado`, `detalles`, `estado`, `fecha_creacion`) VALUES
(1, 'COT-2026-001', 2, 'Agrícola El Roble Ltda.', '+56976543210', 'administracion@elroble.cl', 'Camino a Mulchén Km 12, Hijuela 4', 'tractor', 1, 20, 'Hectáreas', 45000, 900000, 'Subsolado profundo para siembra de trigo de invierno', 'Aprobado', '2026-10-28 17:49:21'),
(2, 'COT-2026-2863', NULL, 'Fundo La Esperanza', '+56911223344', 'esperanza@campo.cl', 'Chillán, Ñuble', 'siembra', NULL, 15, 'Hectáreas', 55000, 825000, 'Siembra de trigo candeal con rastra preparatoria', 'Pendiente', '2026-10-28 17:55:58');

INSERT INTO `faenas` (`id`, `codigo_faena`, `cotizacion_id`, `cliente_id`, `servicio_id`, `maquinaria_id`, `trabajador_id`, `fecha_inicio`, `fecha_termino`, `estado`, `fecha_registro`) VALUES
(1, 'FAE-2026-089', NULL, 1, 'forrajes', 5, 3, '2026-11-03', '2026-11-06', 'Finalizada', '2026-11-04 18:01:52'),
(2, 'FAE-2026-002', NULL, 1, 'siembra', 6, 2, '2026-11-15', '2026-11-18', 'Finalizada', '2026-11-15 09:10:25'),
(3, 'FAE-2026-003', NULL, 4, 'siembra', 6, 3, '2026-11-18', '2026-11-18', 'Finalizada', '2026-11-16 18:26:24'),
(4, 'FAE-2026-004', 1, 2, 'tractor', 1, 1, '2026-11-10', '2026-11-12', 'Finalizada', '2026-11-19 01:59:52'),
(5, 'FAE-2026-006', NULL, 1, 'transporte', 7, 3, '2026-11-16', '2026-11-17', 'Finalizada', '2026-11-19 01:59:52');

INSERT INTO `detalle_faenas` (`id_detalle_faena`, `faena_id`, `predio_ubicacion`, `hectareas`, `horas_totales`, `litros_petroleo`, `precio_litro_combustible`, `costo_operador`, `ingreso_total`, `gastos_totales`, `ganancia_neta`, `observaciones`) VALUES
(1, 1, 'Ruta 5 Sur Km 480, Fundo Las Trancas (Potrero Central)', 45.5, 8.5, 635.3, 1050, 288750, 2730000, 1115013, 1614988, 'Faena de corte e hilerado de forraje de primavera'),
(2, 2, 'Ruta 5 Sur Km 480, Fundo Las Trancas, Los Ángeles', 17, 8.5, 119, 1050, 55250, 935000, 248200, 686800, 'Faena asignada desde SIGAM'),
(3, 3, 'Fundo San Manuel Parcela 8, Negrete', 15, 5.5, 77, 1050, 35750, 825000, 176600, 648400, 'Faena asignada desde SIGAM'),
(4, 4, 'Camino Las Rosas Km 12, Fundo El Roble, Mulchén', 30, 15, 0, 1050, 0, 0, 0, 0, 'Labor de subsolado profundo y arado reversible'),
(5, 5, 'Ruta 5 Sur Km 480 a Molino Biobío', 50, 12, 0, 1050, 0, 0, 0, 0, 'Traslado de 50 toneladas de granos de avena en camión tolva');

SET FOREIGN_KEY_CHECKS = 1;