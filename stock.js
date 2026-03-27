// Variables globales
let repuestos = [];
let movimientosStock = [];
let supabase;

// Clave para acceder al sistema (cámbiala por la que quieras)
const CLAVE_ACCESO = "admin2024"; // ← Cambia esta clave principal
const CLAVE_STOCK = "stock123";   // ← Cambia esta clave para gestión de stock

// Verificar acceso al cargar la página
document.addEventListener('DOMContentLoaded', function() {
  // Verificar si ya se autenticó en esta sesión
  const autenticado = sessionStorage.getItem('stock_autenticado');
  
  if (!autenticado) {
    verificarAcceso();
  } else {
    inicializarSistema();
  }
});

// Función para verificar acceso
function verificarAcceso() {
  const claveIngresada = prompt("🔐 Ingresa la clave para acceder al sistema de stock:");
  
  if (claveIngresada === null) {
    alert("❌ Acceso denegado. Serás redirigido al panel principal.");
    window.location.href = 'dashboard.html';
    return;
  }
  
  if (claveIngresada !== CLAVE_ACCESO) {
    alert("❌ Clave incorrecta. Acceso denegado.");
    window.location.href = 'dashboard.html';
    return;
  }
  
  // Si la clave es correcta, guardar en sesión e inicializar
  sessionStorage.setItem('stock_autenticado', 'true');
  inicializarSistema();
}

// Inicializar Supabase cuando esté disponible
function initSupabase() {
  if (typeof window.supabase !== 'undefined') {
    const supabaseUrl = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
    const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';
    supabase = window.supabase.createClient(supabaseUrl, supabaseKey);
    return true;
  }
  return false;
}

// Inicialización del sistema
function inicializarSistema() {
  // Intentar inicializar Supabase
  if (!initSupabase()) {
    console.error('Supabase no está disponible. Asegúrate de incluir el script de Supabase.');
    document.getElementById('tbody-repuestos').innerHTML = 
      '<tr><td colspan="11" style="color: red;">Error: Librería de Supabase no cargada. Incluye el script de Supabase en tu HTML.</td></tr>';
    return;
  }

  cargarRepuestos();
  
  // Event listeners para filtros
  const buscarInput = document.getElementById('buscar-repuesto');
  const filtroCategoria = document.getElementById('filtro-categoria');
  const filtroStock = document.getElementById('filtro-stock');
  
  if (buscarInput) buscarInput.addEventListener('input', filtrarRepuestos);
  if (filtroCategoria) filtroCategoria.addEventListener('change', filtrarRepuestos);
  if (filtroStock) filtroStock.addEventListener('change', filtrarRepuestos);

  // Mostrar botón de cerrar sesión
  mostrarBotonCerrarSesion();
}

// Función para cerrar sesión
function cerrarSesion() {
  if (confirm("¿Seguro que deseas cerrar la sesión?")) {
    sessionStorage.removeItem('stock_autenticado');
    window.location.href = 'dashboard.html';
  }
}

// Mostrar botón de cerrar sesión
function mostrarBotonCerrarSesion() {
  const header = document.querySelector('.content-header');
  if (header) {
    const botonCerrar = document.createElement('button');
    botonCerrar.innerHTML = '🚪 Cerrar Sesión';
    botonCerrar.className = 'btn btn-danger';
    botonCerrar.style.float = 'right';
    botonCerrar.onclick = cerrarSesion;
    header.appendChild(botonCerrar);
  }
}

async function cargarRepuestos() {
  const tbody = document.getElementById('tbody-repuestos');
  if (!tbody) {
    console.error('Elemento tbody-repuestos no encontrado');
    return;
  }
  
  tbody.innerHTML = '<tr><td colspan="11">Cargando repuestos...</td></tr>';

  if (!supabase) {
    tbody.innerHTML = '<tr><td colspan="11" style="color: red;">Error: Supabase no inicializado</td></tr>';
    return;
  }

  try {
    const { data: repuestosData, error } = await supabase
      .from('repuestos')
      .select('*')
      .order('codigo');

    if (error) {
      console.error("Error al cargar repuestos:", error);
      tbody.innerHTML = `<tr><td colspan="11" style="color: red;">Error al cargar repuestos: ${error.message}</td></tr>`;
      return;
    }

    repuestos = repuestosData || [];
    await actualizarEstadisticas();
    await cargarCategorias();
    mostrarRepuestosEnTabla();

  } catch (error) {
    console.error("Error inesperado:", error);
    tbody.innerHTML = '<tr><td colspan="11" style="color: red;">Error inesperado al cargar repuestos</td></tr>';
  }
}

function mostrarRepuestosEnTabla() {
  const tbody = document.getElementById('tbody-repuestos');
  tbody.innerHTML = '';

  if (repuestos.length === 0) {
    tbody.innerHTML = '<tr><td colspan="11" class="no-repuestos">No hay repuestos registrados. ¡Agrega el primero!</td></tr>';
    return;
  }

  repuestos.forEach((rep, index) => {
    const nivelStock = obtenerNivelStock(rep.stock, rep.stock_minimo);
    const fila = document.createElement('tr');
    
    fila.innerHTML = `
      <td><strong>${rep.codigo}</strong></td>
      <td>${rep.nombre}</td>
      <td>${rep.descripcion || '-'}</td>
      <td><span class="badge">${rep.categoria}</span></td>
      <td><strong>${rep.stock}</strong></td>
      <td>${rep.stock_minimo}</td>
      <td><span class="stock-level stock-${nivelStock.clase}">${nivelStock.texto}</span></td>
      <td>$${Number(rep.precio || 0).toLocaleString('es-CL')}</td>
      <td>${rep.proveedor || '-'}</td>
      <td>${rep.ubicacion || '-'}</td>
      <td>
        <button class="btn btn-primary btn-small" onclick="gestionarStock(${rep.id})">📦</button>
        <button class="btn btn-success btn-small" onclick="editarRepuesto(${rep.id})">✏️</button>
        <button class="btn btn-danger btn-small" onclick="eliminarRepuesto(${rep.id})">🗑️</button>
      </td>
    `;
    tbody.appendChild(fila);
  });
}

function obtenerNivelStock(stock, stockMinimo) {
  if (stock === 0) return { clase: 'agotado', texto: 'Agotado' };
  if (stock <= stockMinimo) return { clase: 'bajo', texto: 'Bajo' };
  if (stock <= stockMinimo * 2) return { clase: 'medio', texto: 'Medio' };
  return { clase: 'alto', texto: 'Alto' };
}

async function actualizarEstadisticas() {
  const totalRepuestos = repuestos ? repuestos.length : 0;
  const stockBajo = repuestos ? repuestos.filter(r => r.stock <= r.stock_minimo).length : 0;
  const valorTotal = repuestos ? repuestos.reduce((total, r) => total + (r.stock * (r.precio || 0)), 0) : 0;
  const categorias = repuestos ? [...new Set(repuestos.map(r => r.categoria))].length : 0;

  const totalElement = document.getElementById('total-repuestos');
  const stockBajoElement = document.getElementById('stock-bajo');
  const valorTotalElement = document.getElementById('valor-total');
  const categoriasElement = document.getElementById('total-categorias');

  if (totalElement) totalElement.textContent = totalRepuestos;
  if (stockBajoElement) stockBajoElement.textContent = stockBajo;
  if (valorTotalElement) valorTotalElement.textContent = '$' + valorTotal.toLocaleString('es-CL');
  if (categoriasElement) categoriasElement.textContent = categorias;
}

async function cargarCategorias() {
  const select = document.getElementById('filtro-categoria');
  if (!select || !repuestos) return;
  
  const categorias = [...new Set(repuestos.map(r => r.categoria))];
  
  select.innerHTML = '<option value="">Todas las categorías</option>';
  categorias.forEach(cat => {
    select.innerHTML += `<option value="${cat}">${cat}</option>`;
  });
}

async function agregarRepuesto() {
  if (!supabase) {
    alert('Error: Supabase no está inicializado');
    return;
  }

  const codigo = document.getElementById('codigo-repuesto')?.value.trim() || '';
  const nombre = document.getElementById('nombre-repuesto')?.value.trim() || '';
  const descripcion = document.getElementById('descripcion-repuesto')?.value.trim() || '';
  const categoria = document.getElementById('categoria-repuesto')?.value.trim() || '';
  const stock = parseInt(document.getElementById('stock-inicial')?.value) || 0;
  const stockMinimo = parseInt(document.getElementById('stock-minimo')?.value) || 0;
  const precio = parseFloat(document.getElementById('precio-unitario')?.value) || 0;
  const proveedor = document.getElementById('proveedor-repuesto')?.value.trim() || '';
  const ubicacion = document.getElementById('ubicacion-repuesto')?.value.trim() || '';

  // Validaciones
  if (!codigo || !nombre || !categoria) {
    alert('Por favor, completa los campos obligatorios (Código, Nombre y Categoría).');
    return;
  }

  // Verificar código único
  if (repuestos && repuestos.some(r => r.codigo === codigo)) {
    alert('El código ya existe. Por favor, usa un código diferente.');
    return;
  }

  try {
    const nuevoRepuesto = {
      codigo,
      nombre,
      descripcion,
      categoria,
      stock,
      stock_minimo: stockMinimo,
      precio,
      proveedor,
      ubicacion
    };

    const { data, error } = await supabase
      .from('repuestos')
      .insert([nuevoRepuesto])
      .select()
      .single();

    if (error) {
      console.error("Error al agregar repuesto:", error);
      alert('Error al agregar repuesto: ' + error.message);
      return;
    }

    // Registrar movimiento inicial si hay stock
    if (stock > 0) {
      await registrarMovimiento(data.id, 'entrada', stock, `Stock inicial - ${nombre}`);
    }
    
    await cargarRepuestos(); // Recargar datos
    limpiarFormulario();
    
    mostrarAlerta('Repuesto agregado exitosamente', 'success');

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al agregar repuesto.');
  }
}

function limpiarFormulario() {
  const campos = [
    'codigo-repuesto', 'nombre-repuesto', 'descripcion-repuesto',
    'categoria-repuesto', 'stock-inicial', 'stock-minimo',
    'precio-unitario', 'proveedor-repuesto', 'ubicacion-repuesto'
  ];
  
  campos.forEach(campo => {
    const elemento = document.getElementById(campo);
    if (elemento) elemento.value = '';
  });
}

function editarRepuesto(id) {
  const rep = repuestos.find(r => r.id === id);
  if (!rep) return;
  
  document.getElementById('edit-id').value = id;
  document.getElementById('edit-codigo').value = rep.codigo;
  document.getElementById('edit-nombre').value = rep.nombre;
  document.getElementById('edit-descripcion').value = rep.descripcion || '';
  document.getElementById('edit-categoria').value = rep.categoria;
  document.getElementById('edit-stock-minimo').value = rep.stock_minimo;
  document.getElementById('edit-precio').value = rep.precio || 0;
  document.getElementById('edit-proveedor').value = rep.proveedor || '';
  document.getElementById('edit-ubicacion').value = rep.ubicacion || '';
  
  document.getElementById('modal-editar').style.display = 'block';
}

async function guardarEdicion() {
  const id = parseInt(document.getElementById('edit-id').value);
  const codigo = document.getElementById('edit-codigo').value.trim();
  const nombre = document.getElementById('edit-nombre').value.trim();
  
  if (!codigo || !nombre) {
    alert('Código y nombre son obligatorios.');
    return;
  }

  // Verificar código único (excepto el actual)
  if (repuestos.some((r) => r.codigo === codigo && r.id !== id)) {
    alert('El código ya existe. Por favor, usa un código diferente.');
    return;
  }

  try {
    const datosActualizados = {
      codigo,
      nombre,
      descripcion: document.getElementById('edit-descripcion').value.trim(),
      categoria: document.getElementById('edit-categoria').value.trim(),
      stock_minimo: parseInt(document.getElementById('edit-stock-minimo').value) || 0,
      precio: parseFloat(document.getElementById('edit-precio').value) || 0,
      proveedor: document.getElementById('edit-proveedor').value.trim(),
      ubicacion: document.getElementById('edit-ubicacion').value.trim()
    };

    const { error } = await supabase
      .from('repuestos')
      .update(datosActualizados)
      .eq('id', id);

    if (error) {
      console.error("Error al actualizar repuesto:", error);
      alert('Error al actualizar repuesto: ' + error.message);
      return;
    }

    await cargarRepuestos(); // Recargar datos
    cerrarModal();
    
    mostrarAlerta('Repuesto actualizado exitosamente', 'success');

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al actualizar repuesto.');
  }
}

// Función para gestionar stock (modificada)
function gestionarStock(id) {
  // Pedir la clave antes de abrir el modal
  const claveIngresada = prompt("🔐 Ingresa la clave para gestionar el stock:");
  
  // Si no ingresa nada o cancela
  if (claveIngresada === null) {
    return; // No hace nada
  }
  
  // Verificar la clave
  if (claveIngresada !== CLAVE_STOCK) {
    alert("❌ Clave incorrecta. No tienes acceso para gestionar el stock.");
    return;
  }
  
  // Si la clave es correcta, continuar con la función original
  const rep = repuestos.find(r => r.id === id);
  if (!rep) return;
  
  document.getElementById('stock-id').value = id;
  document.getElementById('stock-nombre').textContent = rep.nombre;
  document.getElementById('stock-actual').textContent = rep.stock;
  document.getElementById('cantidad-movimiento').value = '';
  document.getElementById('motivo-movimiento').value = '';
  document.getElementById('observaciones-movimiento').value = '';
  document.getElementById('observaciones-group').style.display = 'none';
  
  document.getElementById('modal-stock').style.display = 'block';
}

// Función para agregar stock (modificada)
async function agregarStock() {
  const id = parseInt(document.getElementById('stock-id').value);
  const cantidad = parseInt(document.getElementById('cantidad-movimiento').value);
  const motivoSelect = document.getElementById('motivo-movimiento').value;
  const observaciones = document.getElementById('observaciones-movimiento').value.trim();
  
  if (!cantidad || cantidad <= 0) {
    alert('Ingresa una cantidad válida.');
    return;
  }
  
  if (!motivoSelect) {
    alert('Selecciona un motivo para el movimiento.');
    return;
  }
  
  // Si seleccionó "Otro motivo" pero no especificó observaciones
  if (motivoSelect === "Otro motivo (especificar en observaciones)" && !observaciones) {
    alert('Por favor, especifica el motivo en las observaciones.');
    return;
  }
  
  // Construir el motivo final
  let motivoFinal = motivoSelect;
  if (motivoSelect === "Otro motivo (especificar en observaciones)") {
    motivoFinal = `Otro: ${observaciones}`;
  } else if (observaciones) {
    motivoFinal = `${motivoSelect} - ${observaciones}`;
  }

  try {
    const repuesto = repuestos.find(r => r.id === id);
    const nuevoStock = repuesto.stock + cantidad;

    // Actualizar stock en la base de datos
    const { error } = await supabase
      .from('repuestos')
      .update({ stock: nuevoStock })
      .eq('id', id);

    if (error) {
      console.error("Error al actualizar stock:", error);
      alert('Error al actualizar stock.');
      return;
    }

    // Registrar movimiento con el motivo completo
    await registrarMovimiento(id, 'entrada', cantidad, motivoFinal);
    
    await cargarRepuestos(); // Recargar datos
    cerrarModalStock();
    
    mostrarAlerta(`Se agregaron ${cantidad} unidades al stock`, 'success');

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al agregar stock.');
  }
}

// Función para retirar stock (modificada)
async function retirarStock() {
  const id = parseInt(document.getElementById('stock-id').value);
  const cantidad = parseInt(document.getElementById('cantidad-movimiento').value);
  const motivoSelect = document.getElementById('motivo-movimiento').value;
  const observaciones = document.getElementById('observaciones-movimiento').value.trim();
  
  if (!cantidad || cantidad <= 0) {
    alert('Ingresa una cantidad válida.');
    return;
  }
  
  if (!motivoSelect) {
    alert('Selecciona un motivo para el movimiento.');
    return;
  }
  
  // Si seleccionó "Otro motivo" pero no especificó observaciones
  if (motivoSelect === "Otro motivo (especificar en observaciones)" && !observaciones) {
    alert('Por favor, especifica el motivo en las observaciones.');
    return;
  }

  const repuesto = repuestos.find(r => r.id === id);
  
  if (cantidad > repuesto.stock) {
    alert('No hay suficiente stock disponible.');
    return;
  }
  
  // Construir el motivo final
  let motivoFinal = motivoSelect;
  if (motivoSelect === "Otro motivo (especificar en observaciones)") {
    motivoFinal = `Otro: ${observaciones}`;
  } else if (observaciones) {
    motivoFinal = `${motivoSelect} - ${observaciones}`;
  }

  try {
    const nuevoStock = repuesto.stock - cantidad;

    // Actualizar stock en la base de datos
    const { error } = await supabase
      .from('repuestos')
      .update({ stock: nuevoStock })
      .eq('id', id);

    if (error) {
      console.error("Error al actualizar stock:", error);
      alert('Error al actualizar stock.');
      return;
    }

    // Registrar movimiento con el motivo completo
    await registrarMovimiento(id, 'salida', cantidad, motivoFinal);
    
    await cargarRepuestos(); // Recargar datos
    cerrarModalStock();
    
    mostrarAlerta(`Se retiraron ${cantidad} unidades del stock`, 'warning');

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al retirar stock.');
  }
}

// Función para cerrar modal de stock (modificada)
function cerrarModalStock() {
  document.getElementById('modal-stock').style.display = 'none';
  // Limpiar campos
  document.getElementById('cantidad-movimiento').value = '';
  document.getElementById('motivo-movimiento').value = '';
  document.getElementById('observaciones-movimiento').value = '';
  document.getElementById('observaciones-group').style.display = 'none';
}

// Event listener para mostrar/ocultar campo de observaciones
document.addEventListener('DOMContentLoaded', function() {
  // Otros event listeners existentes...
  
  // Event listener para el select de motivos
  const motivoSelect = document.getElementById('motivo-movimiento');
  if (motivoSelect) {
    motivoSelect.addEventListener('change', function() {
      const observacionesGroup = document.getElementById('observaciones-group');
      if (this.value === "Otro motivo (especificar en observaciones)") {
        observacionesGroup.style.display = 'block';
      } else {
        observacionesGroup.style.display = 'none';
        document.getElementById('observaciones-movimiento').value = '';
      }
    });
  }
});

async function retirarStock() {
  const id = parseInt(document.getElementById('stock-id').value);
  const cantidad = parseInt(document.getElementById('cantidad-movimiento').value);
  const motivo = document.getElementById('motivo-movimiento').value.trim();
  
  if (!cantidad || cantidad <= 0) {
    alert('Ingresa una cantidad válida.');
    return;
  }
  
  if (!motivo) {
    alert('Ingresa el motivo del movimiento.');
    return;
  }

  const repuesto = repuestos.find(r => r.id === id);
  
  if (cantidad > repuesto.stock) {
    alert('No hay suficiente stock disponible.');
    return;
  }

  try {
    const nuevoStock = repuesto.stock - cantidad;

    // Actualizar stock en la base de datos
    const { error } = await supabase
      .from('repuestos')
      .update({ stock: nuevoStock })
      .eq('id', id);

    if (error) {
      console.error("Error al actualizar stock:", error);
      alert('Error al actualizar stock.');
      return;
    }

    // Registrar movimiento
    await registrarMovimiento(id, 'salida', cantidad, motivo);
    
    await cargarRepuestos(); // Recargar datos
    cerrarModalStock();
    
    mostrarAlerta(`Se retiraron ${cantidad} unidades del stock`, 'warning');

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al retirar stock.');
  }
}

async function eliminarRepuesto(id) {
  const rep = repuestos.find(r => r.id === id);
  if (!rep) return;
  
  if (!confirm(`¿Estás seguro de eliminar el repuesto "${rep.nombre}"?`)) {
    return;
  }

  try {
    const { error } = await supabase
      .from('repuestos')
      .delete()
      .eq('id', id);

    if (error) {
      console.error("Error al eliminar repuesto:", error);
      alert('Error al eliminar repuesto: ' + error.message);
      return;
    }

    await cargarRepuestos(); // Recargar datos
    
    mostrarAlerta('Repuesto eliminado exitosamente', 'danger');

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al eliminar repuesto.');
  }
}

async function registrarMovimiento(repuestoId, tipo, cantidad, motivo) {
  try {
    const movimiento = {
      repuesto_id: repuestoId,
      tipo,
      cantidad,
      motivo,
      usuario: 'Sistema' // Puedes cambiarlo por el usuario actual
    };
    
    const { error } = await supabase
      .from('movimientos_stock')
      .insert([movimiento]);

    if (error) {
      console.error("Error al registrar movimiento:", error);
    }

  } catch (error) {
    console.error("Error inesperado al registrar movimiento:", error);
  }
}

function filtrarRepuestos() {
  const busqueda = document.getElementById('buscar-repuesto').value.toLowerCase();
  const categoriaFiltro = document.getElementById('filtro-categoria').value;
  const stockFiltro = document.getElementById('filtro-stock').value;
  
  const filas = document.querySelectorAll('#tbody-repuestos tr');
  
  filas.forEach(fila => {
    const texto = fila.textContent.toLowerCase();
    const categoria = fila.cells[3]?.textContent || '';
    const stock = parseInt(fila.cells[4]?.textContent || '0');
    const stockMinimo = parseInt(fila.cells[5]?.textContent || '0');
    
    let mostrar = true;
    
    // Filtro de búsqueda
    if (busqueda && !texto.includes(busqueda)) {
      mostrar = false;
    }
    
    // Filtro de categoría
    if (categoriaFiltro && categoria !== categoriaFiltro) {
      mostrar = false;
    }
    
    // Filtro de nivel de stock
    if (stockFiltro) {
      const nivel = obtenerNivelStock(stock, stockMinimo);
      if (stockFiltro !== nivel.clase) {
        mostrar = false;
      }
    }
    
    fila.style.display = mostrar ? '' : 'none';
  });
}

function cerrarModal() {
  document.getElementById('modal-editar').style.display = 'none';
}

function cerrarModalStock() {
  document.getElementById('modal-stock').style.display = 'none';
}

function mostrarAlerta(mensaje, tipo) {
  // Crear elemento de alerta
  const alerta = document.createElement('div');
  alerta.className = `alert alert-${tipo}`;
  alerta.textContent = mensaje;
  alerta.style.position = 'fixed';
  alerta.style.top = '20px';
  alerta.style.right = '20px';
  alerta.style.zIndex = '3000';
  alerta.style.minWidth = '300px';
  alerta.style.animation = 'slideInRight 0.3s ease';
  
  document.body.appendChild(alerta);
  
  // Remover después de 3 segundos
  setTimeout(() => {
    alerta.style.animation = 'slideOutRight 0.3s ease';
    setTimeout(() => {
      document.body.removeChild(alerta);
    }, 300);
  }, 3000);
}

// API pública para usar desde mantenciones (manteniendo compatibilidad)
window.stockAPI = {
  obtenerRepuestos: () => repuestos,
  
  usarRepuesto: async (codigo, cantidad, motivo = 'Uso en mantención') => {
    const repuesto = repuestos.find(r => r.codigo === codigo);
    if (!repuesto) {
      throw new Error('Repuesto no encontrado');
    }
    
    if (repuesto.stock < cantidad) {
      throw new Error('Stock insuficiente');
    }
    
    try {
      const nuevoStock = repuesto.stock - cantidad;
      
      // Actualizar stock en la base de datos
      const { error } = await supabase
        .from('repuestos')
        .update({ stock: nuevoStock })
        .eq('id', repuesto.id);

      if (error) {
        throw new Error('Error al actualizar stock: ' + error.message);
      }

      // Registrar movimiento
      await registrarMovimiento(repuesto.id, 'salida', cantidad, motivo);
      
      // Actualizar datos locales
      repuesto.stock = nuevoStock;
      
      return {
        success: true,
        stockRestante: nuevoStock,
        mensaje: `Se usaron ${cantidad} unidades de ${repuesto.nombre}`
      };

    } catch (error) {
      throw new Error('Error al usar repuesto: ' + error.message);
    }
  },
  
  obtenerRepuestoPorCodigo: (codigo) => {
    return repuestos.find(r => r.codigo === codigo);
  },

  // Nueva función para recargar datos desde otras páginas
  recargarDatos: async () => {
    await cargarRepuestos();
  }
};

// Cerrar modales al hacer clic fuera
window.onclick = function(event) {
  const modalEditar = document.getElementById('modal-editar');
  const modalStock = document.getElementById('modal-stock');
  
  if (event.target === modalEditar) {
    cerrarModal();
  }
  if (event.target === modalStock) {
    cerrarModalStock();
  }
};

// Agregar estilos para animaciones
const style = document.createElement('style');
style.textContent = `
  @keyframes slideInRight {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes slideOutRight {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }
  
  .badge {
    background: #e9ecef;
    color: #495057;
    padding: 4px 8px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 500;
  }
`;
document.head.appendChild(style);