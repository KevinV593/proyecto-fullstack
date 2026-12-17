const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./db');

const app = express();
const clientesInventario = new Set();
app.use(cors());
app.use(express.json());

// Servir los archivos del Frontend (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, '../frontend')));

// Forzar UTF-8 solo en las respuestas de la API
app.use('/api', (req, res, next) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    next();
});

function validarProducto(data) {
    const { codigo, nombre, categoria, precio, stock } = data;
    if (!codigo || !nombre || !categoria || precio === undefined || stock === undefined) {
        return 'Todos los campos (codigo, nombre, categoria, precio, stock) son obligatorios.';
    }
    if (typeof precio !== 'number' || Number.isNaN(precio) || precio <= 0) {
        return 'El precio debe ser un número mayor a 0.';
    }
    if (!Number.isInteger(stock) || stock < 0) {
        return 'El stock debe ser un número entero mayor o igual a 0.';
    }
    return null;
}

// 1. GET: Consultar todos los registros
app.get('/api/productos', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM productos ORDER BY id DESC');
        res.status(200).json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al obtener los productos' });
    }
});

app.get('/api/productos/eventos', (req, res) => {
    res.set({
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no'
    });
    res.write(': conectado\n\n');
    clientesInventario.add(res);

    const latido = setInterval(() => res.write(': activo\n\n'), 25000);
    res.once('close', () => {
        clearInterval(latido);
        clientesInventario.delete(res);
    });
});

function notificarCambio() {
    for (const cliente of clientesInventario) {
        cliente.write('event: productos-actualizados\ndata: {}\n\n');
    }
}

// 2. GET: Consultar un registro por ID
app.get('/api/productos/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID inválido' });
    }

    try {
        const result = await pool.query('SELECT * FROM productos WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al buscar el producto' });
    }
});

// 3. POST: Registrar nuevo producto
app.post('/api/productos', async (req, res) => {
    const errorValidacion = validarProducto(req.body);
    if (errorValidacion) {
        return res.status(400).json({ error: errorValidacion });
    }

    const { codigo, nombre, categoria, precio, stock } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO productos (codigo, nombre, categoria, precio, stock)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [codigo.trim(), nombre.trim(), categoria.trim(), precio, stock]
        );
        notificarCambio();
        res.status(201).json({
            ...result.rows[0],
            mensaje: 'Producto creado exitosamente'
        });
    } catch (error) {
        // 23505 es el código de violación de UNIQUE en PostgreSQL
        if (error.code === '23505') {
            return res.status(400).json({ error: 'El código de producto ya existe.' });
        }
        console.error(error);
        res.status(500).json({ error: 'Error al registrar el producto' });
    }
});

// 4. PUT: Actualizar registro existente
app.put('/api/productos/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID inválido' });
    }

    const errorValidacion = validarProducto(req.body);
    if (errorValidacion) {
        return res.status(400).json({ error: errorValidacion });
    }

    const { codigo, nombre, categoria, precio, stock } = req.body;
    try {
        const result = await pool.query(
            `UPDATE productos
             SET codigo = $1, nombre = $2, categoria = $3, precio = $4, stock = $5
             WHERE id = $6
             RETURNING *`,
            [codigo.trim(), nombre.trim(), categoria.trim(), precio, stock, id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Producto no encontrado para actualizar' });
        }
        notificarCambio();
        res.status(200).json({
            ...result.rows[0],
            mensaje: 'Producto actualizado correctamente'
        });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(400).json({ error: 'El código ya pertenece a otro producto.' });
        }
        console.error(error);
        res.status(500).json({ error: 'Error al actualizar el producto' });
    }
});

// 5. DELETE: Eliminar registro
app.delete('/api/productos/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID inválido' });
    }

    try {
        const result = await pool.query('DELETE FROM productos WHERE id = $1 RETURNING id', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Producto no encontrado para eliminar' });
        }
        notificarCambio();
        res.status(200).json({ mensaje: 'Producto eliminado correctamente' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al eliminar el producto' });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Servidor API REST corriendo en http://localhost:${PORT}`);
});
