-- Crear base de datos (ejecutar conectado a 'postgres')
CREATE DATABASE tienda_db;

-- Conectarse a la base de datos tienda_db antes de crear la tabla
\c tienda_db;

CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    categoria VARCHAR(50) NOT NULL,
    precio NUMERIC(10, 2) NOT NULL CHECK (precio > 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO productos (codigo, nombre, categoria, precio, stock) VALUES
('PRD-001', 'Laptop Lenovo IdeaPad', 'Computación', 650.00, 12),
('PRD-002', 'Mouse Inalámbrico Logitech', 'Accesorios', 25.50, 45);