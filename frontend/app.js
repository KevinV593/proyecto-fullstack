const API_URL = '/api/productos';

const form = document.getElementById('productoForm');
const tabla = document.getElementById('tablaProductos');
const alerta = document.getElementById('alerta');
const btnCancelar = document.getElementById('btnCancelar');
const formTitulo = document.getElementById('formTitulo');

document.addEventListener('DOMContentLoaded', () => {
    cargarProductos();
    if ('EventSource' in window) {
        const eventos = new EventSource(API_URL + '/eventos');
        eventos.addEventListener('open', cargarProductos);
        eventos.addEventListener('productos-actualizados', cargarProductos);
    }
});

function mostrarAlerta(mensaje, tipo) {
    alerta.textContent = mensaje;
    alerta.className = `alerta ${tipo}`;
    setTimeout(() => alerta.classList.add('oculto'), 4000);
}

// 1. Listar productos (GET)
let cargandoProductos = false;
let recargaPendiente = false;

async function cargarProductos() {
    if (cargandoProductos) {
        recargaPendiente = true;
        return;
    }
    cargandoProductos = true;
    try {
        const res = await fetch(API_URL, { cache: 'no-store' });
        if (!res.ok) throw new Error('Error al consultar productos');
        const productos = await res.json();
        const filas = document.createDocumentFragment();
        for (const p of productos) {
            const fila = document.createElement('tr');
            for (const valor of [p.id, p.codigo, p.nombre, p.categoria, '$' + Number(p.precio).toFixed(2), p.stock]) {
                fila.insertCell().textContent = valor;
            }
            const acciones = fila.insertCell();
            const editar = document.createElement('button');
            editar.className = 'btn-editar';
            editar.textContent = 'Editar';
            editar.addEventListener('click', () => prepararEdicion(p.id));
            const eliminar = document.createElement('button');
            eliminar.className = 'btn-eliminar';
            eliminar.textContent = 'Eliminar';
            eliminar.addEventListener('click', () => eliminarProducto(p.id));
            acciones.append(editar, eliminar);
            filas.append(fila);
        }
        tabla.replaceChildren(filas);
    } catch (error) {
        mostrarAlerta('Error al conectar con el servidor.', 'error');
    } finally {
        cargandoProductos = false;
        if (recargaPendiente) {
            recargaPendiente = false;
            cargarProductos();
        }
    }
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = document.getElementById('productoId').value;
    const payload = {
        codigo: document.getElementById('codigo').value.trim(),
        nombre: document.getElementById('nombre').value.trim(),
        categoria: document.getElementById('categoria').value,
        precio: parseFloat(document.getElementById('precio').value),
        stock: parseInt(document.getElementById('stock').value, 10)
    };

    if (!payload.codigo || !payload.nombre || !payload.categoria) {
        return mostrarAlerta('Por favor, completa todos los campos obligatorios.', 'error');
    }
    if (isNaN(payload.precio) || payload.precio <= 0) {
        return mostrarAlerta('El precio debe ser mayor a 0.', 'error');
    }
    if (isNaN(payload.stock) || payload.stock < 0) {
        return mostrarAlerta('El stock no puede ser negativo.', 'error');
    }

    const metodo = id ? 'PUT' : 'POST';
    const url = id ? `${API_URL}/${id}` : API_URL;

    try {
        const res = await fetch(url, {
            method: metodo,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            return mostrarAlerta(data.error || 'Error en la operación', 'error');
        }

        mostrarAlerta(id ? 'Producto actualizado' : 'Producto registrado', 'exito');
        resetearFormulario();
        cargarProductos();
    } catch (error) {
        mostrarAlerta('Error de red al guardar el producto.', 'error');
    }
});

async function prepararEdicion(id) {
    try {
        const res = await fetch(`${API_URL}/${id}`);
        if (!res.ok) return mostrarAlerta('No se pudo cargar el producto', 'error');
        const p = await res.json();

        document.getElementById('productoId').value = p.id;
        document.getElementById('codigo').value = p.codigo;
        document.getElementById('nombre').value = p.nombre;
        document.getElementById('categoria').value = p.categoria;
        document.getElementById('precio').value = p.precio;
        document.getElementById('stock').value = p.stock;

        formTitulo.textContent = `Editando Producto #${p.id}`;
        btnCancelar.classList.remove('oculto');
    } catch (error) {
        mostrarAlerta('Error al obtener datos del producto', 'error');
    }
}

async function eliminarProducto(id) {
    if (!confirm('¿Estás seguro de eliminar este producto?')) return;

    try {
        const res = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        const data = await res.json();

        if (!res.ok) return mostrarAlerta(data.error, 'error');

        mostrarAlerta('Producto eliminado correctamente', 'exito');
        cargarProductos();
    } catch (error) {
        mostrarAlerta('Error al intentar eliminar', 'error');
    }
}

btnCancelar.addEventListener('click', resetearFormulario);

function resetearFormulario() {
    form.reset();
    document.getElementById('productoId').value = '';
    formTitulo.textContent = 'Registrar Nuevo Producto';
    btnCancelar.classList.add('oculto');
}
