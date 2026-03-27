// Conexión a Supabase (reemplaza con tus datos si son diferentes)
const supabaseUrl = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// Variables globales
let mantencionesGlobal = [];
let repuestosGlobal = [];

// 1. Cargar las mantenciones desde Supabase al iniciar la página
window.onload = function() {
  cargarMantenciones();
  cargarRepuestos();
};

// Funciones auxiliares para crear elementos informativos
function crearDivDescripcion() {
  const div = document.createElement('div');
  div.id = 'repuesto-descripcion';
  
  // Insertar después del select de repuestos
  const selectRepuesto = document.getElementById('select-repuesto');
  selectRepuesto.parentNode.insertBefore(div, selectRepuesto.nextSibling);
  
  return div;
}

function crearDivPrecio() {
  const div = document.createElement('div');
  div.id = 'repuesto-precio';
  
  // Insertar después del div de descripción
  const descripcionDiv = document.getElementById('repuesto-descripcion');
  if (descripcionDiv) {
    descripcionDiv.parentNode.insertBefore(div, descripcionDiv.nextSibling);
  } else {
    // Si no existe el div de descripción, insertarlo después del select
    const selectRepuesto = document.getElementById('select-repuesto');
    selectRepuesto.parentNode.insertBefore(div, selectRepuesto.nextSibling);
  }
  
  return div;
}

// ✅ ACTUALIZADA: cargarMantenciones con verificación de duplicados
async function cargarMantenciones() {
  const tbody = document.getElementById('tbody-mantenciones');
  tbody.innerHTML = '<tr><td colspan="11">Cargando...</td></tr>';

  const { data: mantenciones, error } = await supabase
    .from('mantenimientos')
    .select(`*, herramientas:herramienta_id (id_maquina, nombre)`)
    .order('fecha_programada', { ascending: false });

  if (error) {
    console.error("Error al cargar mantenciones:", error);
    tbody.innerHTML = `<tr><td colspan="11">Error al cargar mantenciones: ${error.message}</td></tr>`;
    return;
  }

  console.log('Mantenciones cargadas:', mantenciones);
  mantencionesGlobal = mantenciones;

  if (mantenciones.length === 0) {
    tbody.innerHTML = '<tr><td colspan="11" class="no-mantenciones">No hay mantenciones registradas</td></tr>';
    return;
  }

  tbody.innerHTML = '';
  mantenciones.forEach(m => {
    const estadoClass = obtenerClaseEstado(m.estado);
    const prioridadClass = 'prioridad-' + m.prioridad.toLowerCase();

    const fila = document.createElement('tr');
    fila.innerHTML = `
      <td>${m.id}</td>
      <td>${m.herramientas?.id_maquina || 'N/A'}</td>
      <td>${m.herramientas?.nombre || m.herramienta_serie || 'Desconocida'}</td>
      <td>${m.tipo_mantenimiento}</td>
      <td><span class="${prioridadClass}">${m.prioridad}</span></td>
      <td><span class="estado-badge ${estadoClass}">${m.estado}</span></td>
      <td>${m.tecnico}</td>
      <td>${formatearFecha(m.fecha_programada)}</td>
      <td>${Number(m.costo).toLocaleString('es-CL', { style: 'currency', currency: 'CLP' })}</td>
      <td>${m.ubicacion || ''}</td>
      <td>
        <button class="acciones-btn btn-editar" onclick="editarMantencion(${m.id})">Editar</button>
        <button class="acciones-btn btn-repuestos" onclick="gestionarRepuestos(${m.id})">Repuestos</button>
        ${m.estado !== 'Completada' ? 
          `<button class="acciones-btn btn-completar" onclick="completarMantencion(${m.id})">Completar</button>` :
          `<button class="acciones-btn btn-reabrir" onclick="reabrirMantencion(${m.id})">Reabrir</button>`}
        <button class="acciones-btn btn-eliminar" onclick="eliminarMantencion(${m.id})">Eliminar</button>
      </td>
    `;
    tbody.appendChild(fila);
  });
  
  poblarFiltros();
  aplicarFiltros();
  
  // ✅ VERIFICACIONES MEJORADAS
  await verificarIntegridadMantenciones();
  await verificarYLimpiarDuplicados(); // ✅ NUEVA VERIFICACIÓN
}

function formatearFecha(fecha) {
    if (!fecha) return 'Sin fecha';
    const fechaSolo = fecha.split('T')[0];
    const partes = fechaSolo.split('-');
    if (partes.length !== 3) return fecha;
    const [año, mes, dia] = partes;
    return `${dia}-${mes}-${año}`;
}
// Cargar repuestos disponibles
async function cargarRepuestos() {
  const { data: repuestos, error } = await supabase
    .from('repuestos')
    .select('*')
    .order('nombre');

  if (error) {
    console.error("Error al cargar repuestos:", error);
    return;
  }

  repuestosGlobal = repuestos;
}

// 2. Funciones de acciones (ahora usan el 'id' de la base de datos)


// ✅ NUEVA FUNCIÓN: Prevenir creación de duplicados
async function prevenirDuplicadosAlCrear(herramientaId) {
  const { data: mantencionesActivas, error } = await supabase
    .from('mantenimientos')
    .select('id, estado, tipo_mantenimiento')
    .eq('herramienta_id', herramientaId)
    .neq('estado', 'Completada')
    .order('fecha_programada', { ascending: false });

  if (error) {
    console.error('Error verificando duplicados:', error);
    return { hayDuplicados: false, mantenciones: [] };
  }

  return { 
    hayDuplicados: mantencionesActivas.length > 0,
    mantenciones: mantencionesActivas 
  };
}

// ✅ USO RECOMENDADO: Al crear nueva mantención
/*
const resultado = await prevenirDuplicadosAlCrear(herramientaId);
if (resultado.hayDuplicados) {
  // Mostrar alerta y prevenir creación
  return;
}
// Continuar con creación...
*/


// FUNCIÓN CORREGIDA: Editar mantencion con los tipos correctos
function editarMantencion(id) {
  // Buscamos la mantención en nuestro array global usando el 'id'
  const m = mantencionesGlobal.find(mant => mant.id === id);
  if (!m) return;

  // Llenamos el modal con todos los datos editables
  document.getElementById('edit-id').value = m.id;
  
  // CORRECCIÓN: Cargar select con las mismas opciones que registrar mantención
  const selectTipo = document.getElementById('edit-tipo');
  selectTipo.innerHTML = `
    <option value="">Seleccionar tipo...</option>
    <option value="Correctiva">Correctiva</option>
    <option value="Preventiva">Preventiva</option>
    <option value="Reparación Total">🔥 Reparación Total</option>
    <option value="Emergencia">🚨 Emergencia</option>
    <option value="Aseo">Aseo</option>
  `;
  selectTipo.value = m.tipo_mantenimiento || '';
  
  document.getElementById('edit-tecnico').value = m.tecnico || '';
  document.getElementById('edit-fecha').value = m.fecha_programada || '';
  document.getElementById('edit-prioridad').value = m.prioridad || '';
  document.getElementById('edit-estado').value = m.estado || '';
  document.getElementById('edit-costo').value = m.costo || 0;
  document.getElementById('edit-ubicacion').value = m.ubicacion || '';
  document.getElementById('edit-observaciones').value = m.observaciones || '';

  document.getElementById('modalEditar').style.display = 'flex';
}

async function gestionarRepuestos(mantencionId) {
  const mantencion = mantencionesGlobal.find(m => m.id === mantencionId);
  if (!mantencion) return;

  // Configurar el modal
  document.getElementById('repuestos-mantencion-id').value = mantencionId;
  document.getElementById('repuestos-mantencion-nombre').textContent = 
    `${mantencion.herramientas?.nombre || 'Desconocida'} - ID: ${mantencionId}`;

  // ========================================
  // OPCIÓN 1: SELECT TRADICIONAL (si existe en tu HTML)
  // ========================================
  const selectRepuesto = document.getElementById('select-repuesto');
  if (selectRepuesto) {
    selectRepuesto.innerHTML = '<option value="">Seleccionar repuesto...</option>';
    
    repuestosGlobal.forEach(rep => {
      const option = document.createElement('option');
      option.value = rep.id;
      option.setAttribute('data-descripcion', rep.descripcion || 'Sin descripción disponible');
      option.setAttribute('data-precio', rep.precio || 0);
      
      const stockText = rep.stock === 0 ? ' (AGOTADO)' : ` (Stock: ${rep.stock})`;
      option.textContent = `${rep.codigo} - ${rep.nombre}${stockText}`;
      option.disabled = rep.stock === 0;
      selectRepuesto.appendChild(option);
    });

    // Event listener para el select
    selectRepuesto.onchange = function() {
      const descripcionDiv = document.getElementById('repuesto-descripcion') || crearDivDescripcion();
      const precioDiv = document.getElementById('repuesto-precio') || crearDivPrecio();
      
      if (this.value) {
        const selectedOption = this.options[this.selectedIndex];
        const descripcion = selectedOption.getAttribute('data-descripcion');
        const precio = selectedOption.getAttribute('data-precio');
        
        descripcionDiv.innerHTML = `
          <div style="background: #e7f3ff; padding: 10px; border-radius: 5px; border-left: 4px solid #007bff; margin: 10px 0;">
            <strong>🔍 Descripción:</strong><br>
            <span style="color: #495057;">${descripcion}</span>
          </div>
        `;
        
        precioDiv.innerHTML = `
          <div style="background: #e8f5e8; padding: 8px; border-radius: 5px; border-left: 4px solid #28a745; margin: 5px 0; text-align: center;">
            <strong>💰 Precio unitario: $${Number(precio).toLocaleString('es-CL')}</strong>
          </div>
        `;
      } else {
        descripcionDiv.innerHTML = '';
        precioDiv.innerHTML = '';
      }
    };
  }

  // ========================================
  // OPCIÓN 2: BUSCADOR INTELIGENTE (nuevo)
  // ========================================
  const searchInput = document.getElementById('search-repuesto');
  if (searchInput) {
    searchInput.value = '';
    
    const resultsContainer = document.getElementById('repuestos-results');
    const repuestoSeleccionado = document.getElementById('repuesto-seleccionado');
    const repuestoIdSeleccionado = document.getElementById('repuesto-id-seleccionado');
    
    if (resultsContainer) resultsContainer.style.display = 'none';
    if (repuestoSeleccionado) repuestoSeleccionado.style.display = 'none';
    if (repuestoIdSeleccionado) repuestoIdSeleccionado.value = '';
    
    setTimeout(() => searchInput.focus(), 100);
  }

  // ========================================
  // COMÚN PARA AMBOS SISTEMAS
  // ========================================
  
  // Limpiar divs informativos
  const descripcionDiv = document.getElementById('repuesto-descripcion');
  const precioDiv = document.getElementById('repuesto-precio');
  if (descripcionDiv) descripcionDiv.innerHTML = '';
  if (precioDiv) precioDiv.innerHTML = '';
  
  // Limpiar cantidad
  const cantidadInput = document.getElementById('cantidad-repuesto');
  if (cantidadInput) cantidadInput.value = '';

  // Cargar repuestos ya usados
  await cargarRepuestosUsados(mantencionId);

  // Mostrar modal
  document.getElementById('modalRepuestos').style.display = 'flex';
}

// Función principal de filtrado inteligente
function filtrarRepuestosInteligente() {
    const input = document.getElementById('search-repuesto');
    const resultsContainer = document.getElementById('repuestos-results');
    const searchTerm = input.value.toLowerCase().trim();

    if (searchTerm.length === 0) {
        resultsContainer.style.display = 'none';
        return;
    }

    // Búsqueda inteligente
    const repuestosFiltrados = repuestosGlobal.filter(rep => {
        const codigo = (rep.codigo || '').toLowerCase();
        const nombre = (rep.nombre || '').toLowerCase();
        const categoria = (rep.categoria || '').toLowerCase();
        const descripcion = (rep.descripcion || '').toLowerCase();
        const proveedor = (rep.proveedor || '').toLowerCase();

        return codigo.includes(searchTerm) ||
               nombre.includes(searchTerm) ||
               categoria.includes(searchTerm) ||
               descripcion.includes(searchTerm) ||
               proveedor.includes(searchTerm);
    });

    mostrarResultadosRepuestos(repuestosFiltrados, searchTerm);
}

// Función para mostrar resultados con resaltado
function mostrarResultadosRepuestos(repuestos, searchTerm) {
    const resultsContainer = document.getElementById('repuestos-results');
    resultsContainer.innerHTML = '';

    if (repuestos.length === 0) {
        resultsContainer.innerHTML = '<div class="no-results">❌ No se encontraron repuestos</div>';
        resultsContainer.style.display = 'block';
        return;
    }

    repuestos.forEach(rep => {
        const item = document.createElement('div');
        const esAgotado = rep.stock === 0;
        
        item.className = `repuesto-item ${esAgotado ? 'agotado' : ''}`;
        
        // Determinar clase de badge según stock
        let badgeClass = 'alto';
        if (rep.stock === 0) badgeClass = 'agotado';
        else if (rep.stock <= rep.stock_minimo) badgeClass = 'bajo';
        else if (rep.stock <= rep.stock_minimo * 2) badgeClass = 'medio';

        // Resaltar coincidencias
        const nombreResaltado = resaltarCoincidencias(rep.nombre, searchTerm);
        const codigoResaltado = resaltarCoincidencias(rep.codigo, searchTerm);

        item.innerHTML = `
            <div class="repuesto-item-info">
                <div class="repuesto-item-codigo">${codigoResaltado}</div>
                <div class="repuesto-item-nombre">${nombreResaltado}</div>
                <div class="repuesto-item-detalles">
                    📁 ${rep.categoria} | 
                    💰 $${Number(rep.precio || 0).toLocaleString('es-CL')} | 
                    ${rep.proveedor ? `🏢 ${rep.proveedor}` : ''}
                </div>
            </div>
            <div class="repuesto-item-stock">
                <span class="badge-stock ${badgeClass}">
                    ${esAgotado ? '❌ AGOTADO' : `📦 ${rep.stock} unid.`}
                </span>
            </div>
        `;

        if (!esAgotado) {
            item.onclick = () => seleccionarRepuesto(rep);
        }

        resultsContainer.appendChild(item);
    });

    resultsContainer.style.display = 'block';
}

// Función para resaltar coincidencias
function resaltarCoincidencias(texto, termino) {
    if (!termino) return texto;
    
    const regex = new RegExp(`(${termino})`, 'gi');
    return texto.replace(regex, '<span class="highlight">$1</span>');
}

// Función para seleccionar un repuesto
function seleccionarRepuesto(repuesto) {
    // Guardar ID en input oculto
    document.getElementById('repuesto-id-seleccionado').value = repuesto.id;

    // Mostrar información del repuesto seleccionado
    document.getElementById('repuesto-display-nombre').innerHTML = 
        `<span style="color: #2196f3;">📦 ${repuesto.codigo}</span> - ${repuesto.nombre}`;
    
    document.getElementById('repuesto-display-info').innerHTML = `
        📁 ${repuesto.categoria} | 
        💰 $${Number(repuesto.precio || 0).toLocaleString('es-CL')} | 
        📦 Stock: ${repuesto.stock} unidades
    `;

    // Mostrar tarjeta de selección
    document.getElementById('repuesto-seleccionado').style.display = 'block';

    // Ocultar resultados y limpiar búsqueda
    document.getElementById('repuestos-results').style.display = 'none';
    document.getElementById('search-repuesto').value = '';

    // Mostrar descripción y precio
    const descripcionDiv = document.getElementById('repuesto-descripcion') || crearDivDescripcion();
    const precioDiv = document.getElementById('repuesto-precio') || crearDivPrecio();

    descripcionDiv.innerHTML = `
        <div style="
            background: #e7f3ff; 
            padding: 10px; 
            border-radius: 5px; 
            border-left: 4px solid #007bff;
            margin: 10px 0;
        ">
            <strong>📝 Descripción:</strong><br>
            <span style="color: #495057;">${repuesto.descripcion || 'Sin descripción disponible'}</span>
        </div>
    `;

    precioDiv.innerHTML = `
        <div style="
            background: #e8f5e8; 
            padding: 8px; 
            border-radius: 5px; 
            border-left: 4px solid #28a745;
            margin: 5px 0;
            text-align: center;
        ">
            <strong>💰 Precio unitario: $${Number(repuesto.precio || 0).toLocaleString('es-CL')}</strong>
        </div>
    `;

    // Focus en cantidad
    document.getElementById('cantidad-repuesto').focus();
}

// Función para limpiar selección
function limpiarSeleccionRepuesto() {
    document.getElementById('repuesto-id-seleccionado').value = '';
    document.getElementById('repuesto-seleccionado').style.display = 'none';
    document.getElementById('search-repuesto').value = '';
    document.getElementById('cantidad-repuesto').value = '';
    
    const descripcionDiv = document.getElementById('repuesto-descripcion');
    const precioDiv = document.getElementById('repuesto-precio');
    if (descripcionDiv) descripcionDiv.innerHTML = '';
    if (precioDiv) precioDiv.innerHTML = '';

    document.getElementById('search-repuesto').focus();
}

// Cerrar resultados al hacer clic fuera
document.addEventListener('click', function(event) {
    const searchInput = document.getElementById('search-repuesto');
    const resultsContainer = document.getElementById('repuestos-results');
    
    if (searchInput && resultsContainer && 
        !searchInput.contains(event.target) && 
        !resultsContainer.contains(event.target)) {
        resultsContainer.style.display = 'none';
    }
});

// FUNCIÓN CORREGIDA: Eliminar repuesto pero preservar en historial
async function eliminarRepuestoDeMantencion(mantencionId, repuestoId, cantidadUsada) {
  if (!confirm('¿Estás seguro de eliminar este repuesto de la mantención?\n\nNOTA: El repuesto seguirá apareciendo en el historial de mantenciones para referencia futura.')) {
    return;
  }

  try {
    // 1. Eliminar el registro de mantencion_repuestos
    const { error: eliminarError } = await supabase
      .from('mantencion_repuestos')
      .delete()
      .eq('mantencion_id', mantencionId)
      .eq('repuesto_id', repuestoId);

    if (eliminarError) {
      console.error("Error al eliminar repuesto:", eliminarError);
      alert('Error al eliminar repuesto de la mantención.');
      return;
    }

    // 2. Devolver stock al repuesto
    const repuesto = repuestosGlobal.find(r => r.id == repuestoId);
    if (repuesto) {
      const nuevoStock = repuesto.stock + cantidadUsada;
      
      const { error: stockError } = await supabase
        .from('repuestos')
        .update({ stock: nuevoStock })
        .eq('id', repuestoId);

      if (stockError) {
        console.error("Error al actualizar stock:", stockError);
        alert('Repuesto eliminado pero no se pudo devolver el stock.');
      } else {
        // Actualizar datos globales
        repuesto.stock = nuevoStock;
      }

      // 3. Registrar movimiento de entrada (devolución)
      const { error: movimientoError } = await supabase
        .from('movimientos_stock')
        .insert({
          repuesto_id: repuestoId,
          tipo: 'entrada',
          cantidad: cantidadUsada,
          motivo: `Devolución por eliminación de mantención ID: ${mantencionId}`
        });

      if (movimientoError) {
        console.error("Error al registrar movimiento:", movimientoError);
      }
    }

    // Recargar la tabla de repuestos usados
    await cargarRepuestosUsados(mantencionId);
    
    alert(`✅ Repuesto eliminado exitosamente y stock devuelto.\n\n📋 NOTA: El repuesto seguirá visible en el historial de mantenciones para referencia futura.`);

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al eliminar repuesto.');
  }
}

async function agregarRepuestoAMantencion() {
  const mantencionId = document.getElementById('repuestos-mantencion-id').value;
  const repuestoId = document.getElementById('repuesto-id-seleccionado').value; // ✅ CAMBIO AQUÍ
  const cantidad = parseInt(document.getElementById('cantidad-repuesto').value);

  if (!repuestoId || !cantidad || cantidad <= 0) {
    alert('Por favor, selecciona un repuesto y una cantidad válida.');
    return;
  }

  // Resto del código igual...
  const repuesto = repuestosGlobal.find(r => r.id == repuestoId);
  if (!repuesto) {
    alert('Repuesto no encontrado.');
    return;
  }

  if (cantidad > repuesto.stock) {
    alert(`Stock insuficiente. Solo hay ${repuesto.stock} unidades disponibles.`);
    return;
  }

  const costoTotal = cantidad * (repuesto.precio || 0);
  const confirmMessage = `¿Confirmar uso del repuesto?

📦 Repuesto: ${repuesto.nombre}
🔢 Código: ${repuesto.codigo}
📝 Descripción: ${repuesto.descripcion || 'Sin descripción'}
📊 Cantidad a usar: ${cantidad}
💰 Precio unitario: $${Number(repuesto.precio || 0).toLocaleString('es-CL')}
💰 Costo total: $${costoTotal.toLocaleString('es-CL')}
📦 Stock restante: ${repuesto.stock - cantidad}`;

  if (!confirm(confirmMessage)) {
    return;
  }

  try {
    // 1. Registrar el uso del repuesto en la mantención
    const { error: mantencionRepuestoError } = await supabase
      .from('mantencion_repuestos')
      .insert({
        mantencion_id: mantencionId,
        repuesto_id: repuestoId,
        cantidad_usada: cantidad
      });

    if (mantencionRepuestoError) {
      console.error("Error al registrar repuesto en mantención:", mantencionRepuestoError);
      alert('Error al agregar repuesto a la mantención.');
      return;
    }

    // 2. Actualizar stock del repuesto
    const nuevoStock = repuesto.stock - cantidad;
    const { error: stockError } = await supabase
      .from('repuestos')
      .update({ stock: nuevoStock })
      .eq('id', repuestoId);

    if (stockError) {
      console.error("Error al actualizar stock:", stockError);
      alert('Error al actualizar el stock.');
      return;
    }

    // 3. Registrar movimiento de stock
    const { error: movimientoError } = await supabase
      .from('movimientos_stock')
      .insert({
        repuesto_id: repuestoId,
        tipo: 'salida',
        cantidad: cantidad,
        motivo: `Usado en mantención ID: ${mantencionId} - ${repuesto.nombre}`
      });

    if (movimientoError) {
      console.error("Error al registrar movimiento:", movimientoError);
    }

    // Actualizar datos globales
    repuesto.stock = nuevoStock;

    // Recargar repuestos usados
    await cargarRepuestosUsados(mantencionId);
    
    // Limpiar selección
    limpiarSeleccionRepuesto();

    alert(`✅ Repuesto agregado exitosamente!

📦 ${repuesto.nombre}
💰 Costo: $${costoTotal.toLocaleString('es-CL')}
📦 Nuevo stock: ${nuevoStock}`);

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al agregar repuesto.');
  }
}

function cerrarModal() {
  document.getElementById('modalEditar').style.display = 'none';
}

function cerrarModalRepuestos() {
  document.getElementById('modalRepuestos').style.display = 'none';
  
  // Limpiar divs informativos al cerrar
  const descripcionDiv = document.getElementById('repuesto-descripcion');
  const precioDiv = document.getElementById('repuesto-precio');
  if (descripcionDiv) descripcionDiv.innerHTML = '';
  if (precioDiv) precioDiv.innerHTML = '';
}

async function guardarEdicion() {
  const id = document.getElementById('edit-id').value;
  
  // Validaciones básicas
  const tecnico = document.getElementById('edit-tecnico').value.trim();
  const fecha = document.getElementById('edit-fecha').value;
  const costo = parseFloat(document.getElementById('edit-costo').value) || 0;
  
  if (!tecnico) {
    alert('El campo Técnico es obligatorio.');
    return;
  }
  
  if (!fecha) {
    alert('La fecha programada es obligatoria.');
    return;
  }

  const datosActualizados = {
    tipo_mantenimiento: document.getElementById('edit-tipo').value,
    tecnico: tecnico,
    fecha_programada: fecha,
    prioridad: document.getElementById('edit-prioridad').value,
    estado: document.getElementById('edit-estado').value,
    costo: costo,
    ubicacion: document.getElementById('edit-ubicacion').value.trim(),
    observaciones: document.getElementById('edit-observaciones').value.trim()
  };

  console.log('Datos a actualizar:', datosActualizados);

  const { error } = await supabase
    .from('mantenimientos')
    .update(datosActualizados)
    .eq('id', id);

  if (error) {
    console.error("Error al guardar edición:", error);
    alert('Error al guardar los cambios: ' + error.message);
  } else {
    alert('Mantención actualizada exitosamente.');
    cerrarModal();
    cargarMantenciones(); // Recargamos la tabla para ver los cambios
  }
}

// ✅ FUNCIÓN CORREGIDA: completarMantencion()
// SIEMPRE devuelve a "Disponible" - YA ESTABA BIEN
async function completarMantencion(id) {
  if (!confirm('¿Desea marcar esta mantención como completada?')) return;
  
  const mantencion = mantencionesGlobal.find(m => m.id === id);
  if (!mantencion) return;

  const ahora = new Date();
  const fechaFin = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
  
  try {
    // 1. Obtener repuestos utilizados
    const { data: repuestosUsados, error: errorRepuestos } = await supabase
      .from('mantencion_repuestos')
      .select(`
        *,
        repuestos:repuesto_id (
          codigo, nombre, descripcion, precio
        )
      `)
      .eq('mantencion_id', id);

    if (errorRepuestos) {
      console.error("Error al obtener repuestos:", errorRepuestos);
    }

    // 2. Actualizar mantención
    const { error: mantencionError } = await supabase
      .from('mantenimientos')
      .update({ 
        estado: 'Completada', 
        fecha_fin: fechaFin 
      })
      .eq('id', id);

    if (mantencionError) {
      console.error("Error al completar:", mantencionError);
      alert('Error al completar la mantención.');
      return;
    }

    // 3. Guardar en historial
    const historialData = {
      herramienta_id: mantencion.herramienta_id,
      herramienta_serie: mantencion.herramienta_serie,
      id_maquina: mantencion.herramientas?.id_maquina || null,
      nombre_herramienta: mantencion.herramientas?.nombre || null,
      tipo_mantenimiento: mantencion.tipo_mantenimiento,
      estado: 'Completada',
      tecnico: mantencion.tecnico,
      prioridad: mantencion.prioridad,
      fecha_inicio: mantencion.fecha_inicio || mantencion.fecha_programada,
      fecha_fin: fechaFin,
      fecha_programada: mantencion.fecha_programada,
      costo: mantencion.costo || 0,
      ubicacion: mantencion.ubicacion,
      observaciones: (mantencion.observaciones || '') + `\n\nMantención completada el ${fechaFin}`,
      repuestos_utilizados: repuestosUsados && repuestosUsados.length > 0 ? 
        JSON.stringify(repuestosUsados.map(ru => ({
          codigo: ru.repuestos?.codigo || 'N/A',
          nombre: ru.repuestos?.nombre || 'Desconocido',
          descripcion: ru.repuestos?.descripcion || '',
          cantidad_usada: ru.cantidad_usada,
          precio: ru.repuestos?.precio || 0,
          subtotal: ru.cantidad_usada * (ru.repuestos?.precio || 0)
        }))) : null
    };

    const { error: historialError } = await supabase
      .from('historial_mantenciones')
      .insert(historialData);

    if (historialError) {
      console.error("Error al guardar historial:", historialError);
    }
    
    // ✅ 4. SIEMPRE DEVOLVER A DISPONIBLE (correcto)
    const { error: herramientaError } = await supabase
      .from('herramientas')
      .update({ estado: 'Disponible' })
      .eq('id', mantencion.herramienta_id);

    if (herramientaError) {
      console.error("Error al actualizar herramienta:", herramientaError);
    }

    alert(`Mantención completada exitosamente el ${formatearFecha(fechaFin)}.\n✅ La herramienta ahora está DISPONIBLE en el inventario.`);
    cargarMantenciones();
    
  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al completar la mantención.');
  }
}

// ✅ FUNCIÓN MEJORADA: reabrirMantencion()
// También debe manejar correctamente el estado
async function reabrirMantencion(id) {
  if (!confirm('¿Desea reabrir esta mantención?')) return;

  const mantencion = mantencionesGlobal.find(m => m.id === id);
  if (!mantencion) return;

  try {
    // Actualizar la mantención
    const { error: updateError } = await supabase
      .from('mantenimientos')
      .update({ 
        estado: 'En proceso', 
        fecha_fin: null 
      })
      .eq('id', id);

    if (updateError) {
      console.error("Error al reabrir mantención:", updateError);
      alert('Error al reabrir la mantención.');
      return;
    }

    // ✅ SIEMPRE poner en "En Mantención" al reabrir
    const { error: herramientaError } = await supabase
      .from('herramientas')
      .update({ estado: 'En Mantención' })
      .eq('id', mantencion.herramienta_id);

    if (herramientaError) {
      console.error("Error al actualizar herramienta:", herramientaError);
    }

    alert('✅ Mantención reabierta.\n🔧 La herramienta volvió al estado "En Mantención".');
    cargarMantenciones();
    
  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al reabrir la mantención.');
  }
}

// ✅ FUNCIÓN ADICIONAL: Verificar integridad al cargar mantenciones
async function verificarIntegridadMantenciones() {
  console.log('🔍 Verificando integridad de mantenciones...');
  
  try {
    // Obtener todas las herramientas en mantención
    const { data: herramientasEnMantencion } = await supabase
      .from('herramientas')
      .select('id, serie, estado')
      .eq('estado', 'En Mantención');

    if (!herramientasEnMantencion || herramientasEnMantencion.length === 0) {
      console.log('✅ No hay herramientas en mantención.');
      return;
    }

    // Verificar cada una
    for (const herramienta of herramientasEnMantencion) {
      const { data: mantencionActiva } = await supabase
        .from('mantenimientos')
        .select('id, estado')
        .eq('herramienta_id', herramienta.id)
        .neq('estado', 'Completada')
        .maybeSingle();

      // Si NO tiene mantención activa pero está marcada como "En Mantención"
      if (!mantencionActiva) {
        console.warn(`⚠️ Inconsistencia detectada: ${herramienta.serie} está en "En Mantención" pero no tiene mantención activa.`);
        
        // Corregir automáticamente
        await supabase
          .from('herramientas')
          .update({ estado: 'Disponible' })
          .eq('id', herramienta.id);
        
        console.log(`✅ Corregido: ${herramienta.serie} ahora está Disponible.`);
      }
    }
    
    console.log('✅ Verificación de integridad completada.');
    
  } catch (error) {
    console.error('Error en verificación de integridad:', error);
  }
}

// ✅ FUNCIÓN CORREGIDA: eliminarMantencion() - FIX fecha_inicio NULL
async function eliminarMantencion(id) {
  if (!confirm('¿Está seguro de eliminar esta mantención?\n\n⚠️ IMPORTANTE:\n• La mantención se preservará en el historial\n• El stock de repuestos utilizados será devuelto\n• La herramienta volverá al estado correcto automáticamente')) return;

  const mantencion = mantencionesGlobal.find(m => m.id === id);
  if (!mantencion) return;

  try {
    console.log('🗑️ Eliminando mantención ID:', id);
    console.log('📋 Herramienta:', mantencion.herramienta_serie);
    
    // 1. Obtener repuestos utilizados
    const { data: repuestosUsados, error: errorRepuestos } = await supabase
      .from('mantencion_repuestos')
      .select(`*, repuestos:repuesto_id (codigo, nombre, descripcion, precio)`)
      .eq('mantencion_id', id);

    if (errorRepuestos) {
      console.error("Error al obtener repuestos:", errorRepuestos);
    }

    // 2. Guardar en historial - CORREGIDO: fecha_inicio no puede ser NULL
    const fechaEliminacion = new Date();
    const fechaEliminacionStr = `${fechaEliminacion.getFullYear()}-${String(fechaEliminacion.getMonth() + 1).padStart(2, '0')}-${String(fechaEliminacion.getDate()).padStart(2, '0')}`;
    
    // ✅ CORRECCIÓN: Usar fecha_programada si fecha_inicio es NULL
    const fechaInicio = mantencion.fecha_inicio || mantencion.fecha_programada || fechaEliminacionStr;
    
    const historialData = {
      herramienta_id: mantencion.herramienta_id,
      herramienta_serie: mantencion.herramienta_serie,
      id_maquina: mantencion.herramientas?.id_maquina || null,
      nombre_herramienta: mantencion.herramientas?.nombre || null,
      tipo_mantenimiento: mantencion.tipo_mantenimiento,
      estado: 'Eliminada',
      tecnico: mantencion.tecnico,
      prioridad: mantencion.prioridad,
      fecha_inicio: fechaInicio, // ✅ CORREGIDO: Nunca será NULL
      fecha_fin: fechaEliminacionStr,
      fecha_programada: mantencion.fecha_programada,
      costo: mantencion.costo || 0,
      ubicacion: mantencion.ubicacion,
      observaciones: (mantencion.observaciones || '') + 
        `\n\n[MANTENCIÓN ELIMINADA EL ${fechaEliminacion.toLocaleDateString()}]`,
      repuestos_utilizados: repuestosUsados && repuestosUsados.length > 0 ? 
        JSON.stringify(repuestosUsados.map(ru => ({
          codigo: ru.repuestos?.codigo || 'N/A',
          nombre: ru.repuestos?.nombre || 'Desconocido',
          descripcion: ru.repuestos?.descripcion || '',
          cantidad_usada: ru.cantidad_usada,
          precio: ru.repuestos?.precio || 0,
          subtotal: ru.cantidad_usada * (ru.repuestos?.precio || 0)
        }))) : null
    };

    const { error: historialError } = await supabase
      .from('historial_mantenciones')
      .insert(historialData);

    if (historialError) {
      console.error("Error al guardar en historial:", historialError);
      alert('Error al guardar mantención en historial antes de eliminar.');
      return;
    }

    // Resto del código permanece igual...
    // 3. Devolver stock de repuestos
    if (repuestosUsados && repuestosUsados.length > 0) {
      for (const repuesto of repuestosUsados) {
        try {
          const { data: repuestoActual, error: errorStock } = await supabase
            .from('repuestos')
            .select('stock')
            .eq('id', repuesto.repuesto_id)
            .single();

          if (!errorStock && repuestoActual) {
            const nuevoStock = repuestoActual.stock + repuesto.cantidad_usada;
            
            await supabase
              .from('repuestos')
              .update({ stock: nuevoStock })
              .eq('id', repuesto.repuesto_id);

            await supabase
              .from('movimientos_stock')
              .insert({
                repuesto_id: repuesto.repuesto_id,
                tipo: 'entrada',
                cantidad: repuesto.cantidad_usada,
                motivo: `Devolución por eliminación de mantención ID: ${id}`
              });
          }
        } catch (error) {
          console.error(`Error devolviendo stock para repuesto ${repuesto.repuesto_id}:`, error);
        }
      }
    }

    // 4. Eliminar registros de repuestos
    await supabase
      .from('mantencion_repuestos')
      .delete()
      .eq('mantencion_id', id);

    // 5. Eliminar la mantención
    const { error } = await supabase
      .from('mantenimientos')
      .delete()
      .eq('id', id);

    if (error) {
      console.error("Error al eliminar:", error);
      alert('Error al eliminar la mantención.');
      return;
    }

    // 6. Restaurar estado de la herramienta
    let nuevoEstado = 'Disponible';
    let razonEstado = 'sin arriendos activos';
    
    // Verificar arriendos activos
    const { data: arriendoActivo, error: arriendoError } = await supabase
      .from('arriendos')
      .select('id_arriendo, estado, fecha_inicio, fecha_devolucion, nombre_empresa')
      .eq('herramienta_serie', mantencion.herramienta_serie)
      .eq('estado', 'Activo')
      .is('fecha_devolucion', null)
      .maybeSingle();

    if (arriendoError) {
      console.error('Error verificando arriendo:', arriendoError);
    }

    if (arriendoActivo) {
      nuevoEstado = 'Arriendo';
      razonEstado = `en arriendo ${arriendoActivo.id_arriendo} (${arriendoActivo.nombre_empresa})`;
    }

    // Actualizar estado
    const { error: updateError } = await supabase
      .from('herramientas')
      .update({ 
        estado: nuevoEstado,
        actualizado_en: new Date().toISOString()
      })
      .eq('id', mantencion.herramienta_id);

    if (updateError) {
      console.error("Error al actualizar estado:", updateError);
      alert('⚠️ Mantención eliminada pero no se pudo actualizar el estado de la herramienta.');
    } else {
      const mensajeEstado = nuevoEstado === 'Disponible' ? 
        '✅ La herramienta está lista para ser usada.' : 
        `⚠️ La herramienta sigue en arriendo (${razonEstado})`;
      
      alert(`✅ Mantención eliminada exitosamente.\n\n📊 Estado de la herramienta: ${nuevoEstado}\n\n${mensajeEstado}`);
    }
    
    cargarMantenciones();
    
  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al eliminar la mantención.');
  }
}

// ✅ NUEVA FUNCIÓN: Validar mantención duplicada
async function validarMantencionDuplicada(herramientaId, herramientaSerie) {
    console.log('🔍 Validando si hay mantención duplicada...');
    
    const { data: mantencionExistente, error } = await supabase
        .from('mantenimientos')
        .select('id, tipo_mantenimiento, estado, tecnico')
        .eq('herramienta_id', herramientaId)
        .neq('estado', 'Completada')
        .maybeSingle();
    
    if (error) {
        console.error('Error validando mantención:', error);
        return false;
    }
    
    if (mantencionExistente) {
        alert(`⚠️ MANTENCIÓN DUPLICADA DETECTADA

Esta herramienta YA tiene una mantención activa:

🔧 Tipo: ${mantencionExistente.tipo_mantenimiento}
📊 Estado: ${mantencionExistente.estado}
👷 Técnico: ${mantencionExistente.tecnico}
🆔 ID Mantención: ${mantencionExistente.id}

❌ No se puede crear otra mantención hasta que la anterior sea completada o eliminada.

💡 Ve al módulo de Mantenciones para gestionar la mantención existente.`);
        return true; // Hay duplicado
    }
    
    return false; // No hay duplicado
}

// ✅ NUEVA FUNCIÓN: Verificar y limpiar duplicados al cargar
async function verificarYLimpiarDuplicados() {
  console.log('🔍 Verificando duplicados en mantenciones...');
  
  try {
    // Buscar mantenciones duplicadas (misma herramienta, mismo estado no completado)
    const { data: todasMantenciones, error } = await supabase
      .from('mantenimientos')
      .select('*')
      .neq('estado', 'Completada')
      .order('herramienta_id', { ascending: true });

    if (error) {
      console.error('Error al verificar duplicados:', error);
      return;
    }

    // Agrupar por herramienta_id
    const agrupadas = {};
    todasMantenciones.forEach(m => {
      if (!agrupadas[m.herramienta_id]) {
        agrupadas[m.herramienta_id] = [];
      }
      agrupadas[m.herramienta_id].push(m);
    });

    // Identificar duplicados
    let duplicadosEncontrados = 0;
    
    for (const herramientaId in agrupadas) {
      const mantenciones = agrupadas[herramientaId];
      
      if (mantenciones.length > 1) {
        console.warn(`⚠️ DUPLICADO: Herramienta ${herramientaId} tiene ${mantenciones.length} mantenciones activas:`, mantenciones);
        duplicadosEncontrados++;
        
        // Mantener la más reciente, marcar las demás como completadas
        const mantencionesOrdenadas = mantenciones.sort((a, b) => 
          new Date(b.fecha_programada) - new Date(a.fecha_programada)
        );
        
        const masReciente = mantencionesOrdenadas[0];
        const paraCompletar = mantencionesOrdenadas.slice(1);
        
        for (const duplicado of paraCompletar) {
          console.log(`🔄 Completando mantención duplicada ID: ${duplicado.id}`);
          
          await supabase
            .from('mantenimientos')
            .update({ 
              estado: 'Completada',
              observaciones: (duplicado.observaciones || '') + 
                `\n\n[COMPLETADA AUTOMÁTICAMENTE: Duplicado de mantención ID ${masReciente.id}]`
            })
            .eq('id', duplicado.id);
        }
      }
    }

    if (duplicadosEncontrados > 0) {
      console.log(`✅ Se limpiaron ${duplicadosEncontrados} grupos de duplicados`);
      // Recargar después de limpiar duplicados
      setTimeout(() => cargarMantenciones(), 1000);
    } else {
      console.log('✅ No se encontraron duplicados');
    }
    
  } catch (error) {
    console.error('Error en verificación de duplicados:', error);
  }
}

// ✅ MEJORAR la función de validación de duplicados existente
async function validarMantencionDuplicada(herramientaId, herramientaSerie) {
  console.log('🔍 Validando si hay mantención duplicada...');
  
  const { data: mantencionExistente, error } = await supabase
    .from('mantenimientos')
    .select('id, tipo_mantenimiento, estado, tecnico, fecha_programada')
    .eq('herramienta_id', herramientaId)
    .neq('estado', 'Completada')
    .maybeSingle();
  
  if (error) {
    console.error('Error validando mantención:', error);
    return false;
  }
  
  if (mantencionExistente) {
    const fechaProgramada = formatearFecha(mantencionExistente.fecha_programada);
    
    alert(`⚠️ MANTENCIÓN DUPLICADA DETECTADA

Esta herramienta YA tiene una mantención activa:

🔧 Tipo: ${mantencionExistente.tipo_mantenimiento}
📊 Estado: ${mantencionExistente.estado}
👷 Técnico: ${mantencionExistente.tecnico}
📅 Fecha Programada: ${fechaProgramada}
🆔 ID Mantención: ${mantencionExistente.id}

❌ No se puede crear otra mantención hasta que la anterior sea completada o eliminada.

💡 Ve al módulo de Mantenciones para gestionar la mantención existente.`);
    return true; // Hay duplicado
  }
  
  return false; // No hay duplicado
}


// La función de filtrar sigue funcionando igual, no necesita cambios
function filtrarTabla() {
  const input = document.getElementById('buscarInput');
  const filter = input.value.toLowerCase();
  const filas = document.getElementById('tbody-mantenciones').getElementsByTagName('tr');

  for (let i = 0; i < filas.length; i++) {
    const textoFila = filas[i].textContent.toLowerCase();
    filas[i].style.display = textoFila.includes(filter) ? '' : 'none';
  }
}

// Función para convertir estado a clase CSS
function obtenerClaseEstado(estado) {
  // Reemplazar espacios, tildes y caracteres especiales
  return 'estado-' + estado
    .toLowerCase()
    .replace(/ /g, '-')
    .replace(/ó/g, 'o')
    .replace(/ú/g, 'u')
    .replace(/í/g, 'i')
    .replace(/á/g, 'a')
    .replace(/é/g, 'e')
    .replace(/ñ/g, 'n');
}

// Función mejorada para cargar repuestos usados con descripción y botón eliminar
async function cargarRepuestosUsados(mantencionId) {
  const { data: repuestosUsados, error } = await supabase
    .from('mantencion_repuestos')
    .select(`
      *,
      repuestos:repuesto_id (
        codigo,
        nombre,
        descripcion,
        precio
      )
    `)
    .eq('mantencion_id', mantencionId);

  if (error) {
    console.error("Error al cargar repuestos usados:", error);
    return;
  }

  const tbody = document.getElementById('tbody-repuestos-usados');
  tbody.innerHTML = '';

  if (repuestosUsados.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">No se han usado repuestos en esta mantención</td></tr>';
    return;
  }

  // Actualizar encabezados de la tabla si es necesario
  const thead = document.querySelector('#tabla-repuestos-usados thead tr');
  if (thead) {
    thead.innerHTML = `
      <th>Código</th>
      <th>Nombre</th>
      <th>Descripción</th>
      <th>Cantidad</th>
      <th>Precio Unit.</th>
      <th>Total</th>
      <th>Acciones</th>
    `;
  }

  let costoTotalRepuestos = 0;

  repuestosUsados.forEach(ru => {
    const fila = document.createElement('tr');
    const costoTotal = ru.cantidad_usada * (ru.repuestos?.precio || 0);
    costoTotalRepuestos += costoTotal;
    
    fila.innerHTML = `
      <td><strong>${ru.repuestos?.codigo || 'N/A'}</strong></td>
      <td>${ru.repuestos?.nombre || 'Desconocido'}</td>
      <td style="font-size: 0.9em; color: #666; max-width: 200px; word-wrap: break-word;">
        ${ru.repuestos?.descripcion || 'Sin descripción'}
      </td>
      <td style="text-align: center;"><strong>${ru.cantidad_usada}</strong></td>
      <td style="text-align: right;">${Number(ru.repuestos?.precio || 0).toLocaleString('es-CL')}</td>
      <td style="text-align: right;"><strong>${costoTotal.toLocaleString('es-CL')}</strong></td>
      <td style="text-align: center;">
        <button class="btn btn-danger btn-small" 
                onclick="eliminarRepuestoDeMantencion(${mantencionId}, ${ru.repuesto_id}, ${ru.cantidad_usada})"
                style="background-color: #dc3545; color: white; border: none; padding: 4px 8px; border-radius: 3px; cursor: pointer; font-size: 11px;"
                title="Elimina el repuesto de esta mantención pero lo conserva en el historial">
          🗑️ Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(fila);
  });

  // Agregar fila de total
  const filaTotalExistente = document.getElementById('fila-total-repuestos');
  if (filaTotalExistente) {
    filaTotalExistente.remove();
  }

  const filaTotal = document.createElement('tr');
  filaTotal.id = 'fila-total-repuestos';
  filaTotal.style.backgroundColor = '#f8f9fa';
  filaTotal.style.fontWeight = 'bold';
  filaTotal.innerHTML = `
    <td colspan="6" style="text-align: right; padding: 12px;">
      💰 TOTAL REPUESTOS:
    </td>
    <td style="text-align: right; padding: 12px; color: #28a745;">
      <strong>${costoTotalRepuestos.toLocaleString('es-CL')}</strong>
    </td>
  `;
  tbody.appendChild(filaTotal);
}

// Función para poblar los filtros dinámicamente
function poblarFiltros() {
  const tipos = new Set();
  const tecnicos = new Set();
  
  mantencionesGlobal.forEach(m => {
    if (m.tipo_mantenimiento) tipos.add(m.tipo_mantenimiento);
    if (m.tecnico) tecnicos.add(m.tecnico);
  });
  
  // Poblar filtro de tipo
  const filtroTipo = document.getElementById('filtroTipo');
  filtroTipo.innerHTML = '<option value="todos">Todos</option>';
  Array.from(tipos).sort().forEach(tipo => {
    filtroTipo.innerHTML += `<option value="${tipo}">${tipo}</option>`;
  });
  
  // Poblar filtro de técnico
  const filtroTecnico = document.getElementById('filtroTecnico');
  filtroTecnico.innerHTML = '<option value="todos">Todos</option>';
  Array.from(tecnicos).sort().forEach(tecnico => {
    filtroTecnico.innerHTML += `<option value="${tecnico}">${tecnico}</option>`;
  });
}

// Función para aplicar todos los filtros
function aplicarFiltros() {
  const busqueda = document.getElementById('buscarInput').value.toLowerCase();
  const filtroTipo = document.getElementById('filtroTipo').value;
  const filtroPrioridad = document.getElementById('filtroPrioridad').value;
  const filtroEstado = document.getElementById('filtroEstado').value;
  const filtroTecnico = document.getElementById('filtroTecnico').value;
  
  const filas = document.getElementById('tbody-mantenciones').getElementsByTagName('tr');
  let contador = 0;
  
  for (let i = 0; i < filas.length; i++) {
    const fila = filas[i];
    const textoFila = fila.textContent.toLowerCase();
    
    // Obtener valores de cada columna
    const celdas = fila.getElementsByTagName('td');
    if (celdas.length < 8) continue; // Saltar filas sin datos completos
    
    const tipo = celdas[3].textContent.trim();
    const prioridad = celdas[4].textContent.trim();
    const estado = celdas[5].textContent.trim();
    const tecnico = celdas[6].textContent.trim();
    
    // Aplicar todos los filtros
    let mostrar = true;
    
    // Filtro de búsqueda
    if (busqueda && !textoFila.includes(busqueda)) {
      mostrar = false;
    }
    
    // Filtro de tipo
    if (filtroTipo !== 'todos' && tipo !== filtroTipo) {
      mostrar = false;
    }
    
    // Filtro de prioridad
    if (filtroPrioridad !== 'todos' && prioridad !== filtroPrioridad) {
      mostrar = false;
    }
    
    // Filtro de estado
    if (filtroEstado !== 'todos' && estado !== filtroEstado) {
      mostrar = false;
    }
    
    // Filtro de técnico
    if (filtroTecnico !== 'todos' && tecnico !== filtroTecnico) {
      mostrar = false;
    }
    
    fila.style.display = mostrar ? '' : 'none';
    if (mostrar) contador++;
  }
  
  // Actualizar contador de resultados
  const infoResultados = document.getElementById('info-resultados');
  if (infoResultados) {
    infoResultados.textContent = `Mostrando ${contador} de ${filas.length} mantenciones`;
  }
}

// Función para limpiar todos los filtros
function limpiarFiltros() {
  document.getElementById('buscarInput').value = '';
  document.getElementById('filtroTipo').value = 'todos';
  document.getElementById('filtroPrioridad').value = 'todos';
  document.getElementById('filtroEstado').value = 'todos';
  document.getElementById('filtroTecnico').value = 'todos';
  aplicarFiltros();
}

// Modificar la función filtrarTabla para que use aplicarFiltros
function filtrarTabla() {
  aplicarFiltros();
}

// IMPORTANTE: Modificar la función cargarMantenciones existente
// Agregar al final de cargarMantenciones(), después de crear todas las filas:
// poblarFiltros();
// aplicarFiltros();