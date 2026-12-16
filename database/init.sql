SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS la_fragua_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE la_fragua_db;

CREATE TABLE IF NOT EXISTS categorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS productos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(40) NOT NULL UNIQUE,
  nombre VARCHAR(160) NOT NULL,
  categoria_id INT NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock_actual INT NOT NULL DEFAULT 0,
  stock_minimo INT NOT NULL DEFAULT 0,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_productos_categoria
    FOREIGN KEY (categoria_id) REFERENCES categorias(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS movimientos_stock (
  id INT AUTO_INCREMENT PRIMARY KEY,
  producto_id INT NOT NULL,
  tipo_movimiento ENUM('ENTRADA', 'SALIDA') NOT NULL,
  cantidad INT NOT NULL,
  fecha_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  observaciones VARCHAR(255) DEFAULT NULL,
  CONSTRAINT fk_movimientos_producto
    FOREIGN KEY (producto_id) REFERENCES productos(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO categorias (nombre) VALUES
  ('Herramienta Eléctrica'),
  ('Tornillería Especializada'),
  ('Insumos de Soldadura'),
  ('Equipo de Protección Personal (EPP)');

INSERT INTO productos (sku, nombre, categoria_id, precio_unitario, stock_actual, stock_minimo) VALUES
  ('HE-001', 'Rotomartillo SDS Plus 1/2" 850W', 1, 2450.00, 14, 5),
  ('HE-002', 'Esmeriladora Angular 4-1/2" 900W', 1, 1380.00, 3, 5),
  ('HE-003', 'Taladro Atornillador Inalámbrico 20V', 1, 2890.00, 9, 4),
  ('TE-001', 'Tornillo Estructural Grado 8 1/2" x 2" (Caja 100 pzas)', 2, 620.00, 25, 10),
  ('TE-002', 'Taquete Expansivo Metálico 3/8" (Bolsa 50 pzas)', 2, 410.00, 4, 8),
  ('TE-003', 'Pija Punta de Broca #10 x 1-1/2" (Caja 200 pzas)', 2, 340.00, 18, 6),
  ('IS-001', 'Electrodo 6013 1/8" (Caja 5 kg)', 3, 590.00, 20, 8),
  ('IS-002', 'Disco de Corte Metal 4-1/2" x 1/16" (Pieza)', 3, 28.00, 12, 25),
  ('IS-003', 'Microalambre ER70S-6 0.035" (Rollo 5 kg)', 3, 780.00, 7, 3),
  ('EP-001', 'Careta Electrónica de Sombra Variable', 4, 1650.00, 6, 3),
  ('EP-002', 'Guante de Carnaza Reforzado para Soldador', 4, 195.00, 4, 10),
  ('EP-003', 'Lente de Seguridad Mica Clara Antiempañante', 4, 85.00, 32, 12);

INSERT INTO movimientos_stock (producto_id, tipo_movimiento, cantidad, observaciones) VALUES
  (1, 'ENTRADA', 14, 'Carga inicial de inventario en bodega'),
  (2, 'ENTRADA', 8, 'Carga inicial en bodega'),
  (2, 'SALIDA', 5, 'Despacho mostrador a contratista'),
  (5, 'ENTRADA', 12, 'Carga inicial en bodega'),
  (5, 'SALIDA', 8, 'Salida para obra regional'),
  (8, 'ENTRADA', 37, 'Carga inicial en bodega'),
  (8, 'SALIDA', 25, 'Consumo de taller y mostrador');