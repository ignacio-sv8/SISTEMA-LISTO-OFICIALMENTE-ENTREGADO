// arriendos-tabla.js - Sistema de arriendos en formato tabla con Supabase
// ConfiguraciÃ³n de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

// Inicializar cliente de Supabase
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let todosLosArriendos = [];
let herramientasDisponibles = [];

// InicializaciÃ³n al cargar la pÃ¡gina
window.onload = function() {
    console.log('Iniciando carga de gestiÃ³n de arriendos...');
    try {
        cargarTodosLosArriendos();
        cargarHerramientasDisponibles();
        cerrarTodosLosModales();
        console.log('AplicaciÃ³n cargada correctamente');
    } catch (error) {
        console.error('Error en window.onload:', error);
        mostrarAlerta('Error al cargar la aplicaciÃ³n', 'error');
    }
};

// FunciÃ³n para formatear valor con tipo de arriendo
function formatearValorConTipo(valor, tipo) {
    if (!valor) return 'No especificado';
    const valorFormateado = new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
    
    const tipoTexto = tipo === 'diario' ? '/dÃ­a' : '/mes';
    return `${valorFormateado}${tipoTexto}`;
}

// Cargar todos los arriendos (activos y completados)
async function cargarTodosLosArriendos() {
    try {
        console.log('Cargando todos los arriendos...');
        
        const { data: arriendosData, error } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                herramientas!arriendos_herramienta_id_fkey (
                    id_maquina
                ),
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_id,
                    herramienta_serie,
                    herramienta_nombre,
                    herramienta_marca,
                    herramienta_modelo,
                    numero_guia,
                    foto_guia,
                    valor_arriendo,
                    observaciones
                )
            `)
            .order('creado_en', { ascending: false });

        if (error) {
            console.error('Error loading arriendos:', error);
            mostrarAlerta('Error al cargar arriendos: ' + error.message, 'error');
            return;
        }

        todosLosArriendos = arriendosData || [];
        console.log('Arriendos cargados:', todosLosArriendos.length);
        
        mostrarArriendosEnTabla();
        actualizarEstadisticas();
    } catch (error) {
        console.error('Unexpected error in cargarTodosLosArriendos:', error);
        mostrarAlerta('Error inesperado al cargar arriendos', 'error');
    }
}

function formatearFecha(fecha) {
    if (!fecha) return 'Sin fecha';
    
    // Si la fecha viene en formato ISO completo, extraer solo la parte de la fecha
    const fechaSolo = fecha.split('T')[0];
    
    // Dividir la fecha
    const partes = fechaSolo.split('-');
    
    // Validar que tenga 3 partes
    if (partes.length !== 3) return fecha;
    
    const [año, mes, dia] = partes;
    
    // Retornar en formato DD-MM-AAAA
    return `${dia}-${mes}-${año}`;
}

// Mostrar arriendos en tabla
function mostrarArriendosEnTabla() {
    const tbody = document.getElementById('tablaArriendos');
    
    // Filtrar solo los arriendos activos para mostrar en la tabla
    const arriendosActivos = todosLosArriendos.filter(arriendo => arriendo.estado === 'Activo');

    if (arriendosActivos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="no-results">No hay arriendos activos</td></tr>';
        return;
    }

    tbody.innerHTML = '';

    arriendosActivos.forEach((arriendo) => {
        try {
            // Obtener la herramienta actual del historial o la inicial
            const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
                ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
                : {
                    herramienta_nombre: arriendo.herramienta_nombre,
                    herramienta_marca: arriendo.herramienta_marca,
                    herramienta_modelo: arriendo.herramienta_modelo,
                    herramienta_serie: arriendo.herramienta_serie
                };

            // Obtener el ID de mÃ¡quina: usar el del JOIN inicial (herramientas originales)
            const idMaquina = arriendo.herramientas?.id_maquina || 'No disponible';

            const fila = document.createElement('tr');
            fila.setAttribute('data-arriendo-id', arriendo.id);
            fila.setAttribute('data-estado', arriendo.estado);
            fila.setAttribute('data-tipo', arriendo.tipo_arriendo || 'mensual');

            fila.innerHTML = `
                <td><strong>${arriendo.id_arriendo}</strong></td>
                <td>
                    <div class="empresa-info">${arriendo.nombre_empresa}</div>
                    <div class="empresa-rut">${arriendo.rut_empresa}</div>
                </td>
                <td>
                    <div class="herramienta-info">
                        <strong>${herramientaActual.herramienta_nombre}</strong><br>
                        ${herramientaActual.herramienta_marca} ${herramientaActual.herramienta_modelo}<br>
                        <small>ID: ${idMaquina}</small><br>
                        <small>GuÃ­a: ${arriendo.numero_guia_entrega || 'No especificada'}</small>
                    </div>
                </td>
                <td>
                    <span class="valor-destacado">${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</span>
                    <br><span class="tipo-arriendo ${arriendo.tipo_arriendo || 'mensual'}">${(arriendo.tipo_arriendo || 'mensual').charAt(0).toUpperCase() + (arriendo.tipo_arriendo || 'mensual').slice(1)}</span>
                </td>
                <td>
                    <span class="fecha-destacada">${formatearFecha(arriendo.fecha_inicio)}</span>
                    ${arriendo.fecha_devolucion ? `<br><small>Fin: ${formatearFecha(arriendo.fecha_devolucion)}</small>` : ''}
                </td>
                <td>
                    <span class="estado-badge estado-${arriendo.estado.toLowerCase()}">${arriendo.estado}</span>
                </td>
                <td>
                    <div>${arriendo.responsable_entrega}</div>
                    ${arriendo.responsable_recepcion ? `<small>Recep: ${arriendo.responsable_recepcion}</small>` : ''}
                </td>
                <td>
                    <div class="administrador-info">${arriendo.administrador || 'No asignado'}</div>
                </td>
                <td>
                    <div class="acciones-container">
                        <button class="btn-accion btn-editar" onclick="abrirModalEditar(${arriendo.id})">Editar</button>
                        <button class="btn-accion btn-cambiar" onclick="abrirModalCambiar(${arriendo.id})">Cambiar</button>
                        <button class="btn-accion btn-completar" onclick="abrirModalCompletar(${arriendo.id})">Completar</button>
                        <button class="btn-accion btn-historial" onclick="verHistorial(${arriendo.id})">Historial</button>
                    </div>
                </td>
            `;
            
            tbody.appendChild(fila);
        } catch (error) {
            console.error('Error creando fila de arriendo:', error);
        }
    });
}

// Actualizar estadÃ­sticas (mantiene el conteo de todos los arriendos)
function actualizarEstadisticas() {
    const total = todosLosArriendos.length;
    const activos = todosLosArriendos.filter(a => a.estado === 'Activo').length;
    const completados = todosLosArriendos.filter(a => a.estado === 'Completado').length;

    document.getElementById('totalArriendos').textContent = total;
    document.getElementById('activosCount').textContent = activos;
    document.getElementById('completadosCount').textContent = completados;
}

// Filtrar tabla (modificado para trabajar solo con activos)
function filtrarTabla() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const estadoFilter = document.getElementById('estadoFilter').value;
    const tipoFilter = document.getElementById('tipoFilter').value;
    
    // Solo trabajar con arriendos activos
    let arriendosParaMostrar = todosLosArriendos.filter(a => a.estado === 'Activo');
    
    // Aplicar filtros adicionales si el usuario los ha seleccionado
    if (estadoFilter && estadoFilter !== 'Activo') {
        // Si selecciona "Completados", no mostrar nada pero mantener mensaje
        if (estadoFilter === 'Completado') {
            arriendosParaMostrar = [];
        }
    }
    
    if (tipoFilter) {
        arriendosParaMostrar = arriendosParaMostrar.filter(a => 
            (a.tipo_arriendo || 'mensual') === tipoFilter
        );
    }
    
    if (searchTerm) {
        arriendosParaMostrar = arriendosParaMostrar.filter(a => {
            const texto = `${a.nombre_empresa} ${a.rut_empresa} ${a.herramienta_nombre} ${a.responsable_entrega} ${a.administrador || ''}`.toLowerCase();
            return texto.includes(searchTerm);
        });
    }
    
    // Mostrar los arriendos filtrados
    mostrarArriendosFiltrados(arriendosParaMostrar);
}

// Mostrar arriendos filtrados
function mostrarArriendosFiltrados(arriendos) {
    const tbody = document.getElementById('tablaArriendos');
    
    if (arriendos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="no-results">No se encontraron arriendos que coincidan con los filtros</td></tr>';
        return;
    }
    
    tbody.innerHTML = '';
    
    arriendos.forEach((arriendo) => {
        try {
            // Obtener la herramienta actual del historial o la inicial
            const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
                ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
                : {
                    herramienta_nombre: arriendo.herramienta_nombre,
                    herramienta_marca: arriendo.herramienta_marca,
                    herramienta_modelo: arriendo.herramienta_modelo,
                    herramienta_serie: arriendo.herramienta_serie
                };

            // Obtener el ID de mÃ¡quina: usar el del JOIN inicial (herramientas originales)
            const idMaquina = arriendo.herramientas?.id_maquina || 'No disponible';

            const fila = document.createElement('tr');
            fila.setAttribute('data-arriendo-id', arriendo.id);
            fila.setAttribute('data-estado', arriendo.estado);
            fila.setAttribute('data-tipo', arriendo.tipo_arriendo || 'mensual');

            fila.innerHTML = `
                <td><strong>${arriendo.id_arriendo}</strong></td>
                <td>
                    <div class="empresa-info">${arriendo.nombre_empresa}</div>
                    <div class="empresa-rut">${arriendo.rut_empresa}</div>
                </td>
                <td>
                    <div class="herramienta-info">
                        <strong>${herramientaActual.herramienta_nombre}</strong><br>
                        ${herramientaActual.herramienta_marca} ${herramientaActual.herramienta_modelo}<br>
                        <small>ID: ${idMaquina}</small><br>
                        <small>GuÃ­a: ${arriendo.numero_guia_entrega || 'No especificada'}</small>
                    </div>
                </td>
                <td>
                    <span class="valor-destacado">${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</span>
                    <br><span class="tipo-arriendo ${arriendo.tipo_arriendo || 'mensual'}">${(arriendo.tipo_arriendo || 'mensual').charAt(0).toUpperCase() + (arriendo.tipo_arriendo || 'mensual').slice(1)}</span>
                </td>
                <td>
                    <span class="fecha-destacada">${arriendo.fecha_inicio}</span>
                    ${arriendo.fecha_devolucion ? `<br><small>Fin: ${arriendo.fecha_devolucion}</small>` : ''}
                </td>
                <td>
                    <span class="estado-badge estado-${arriendo.estado.toLowerCase()}">${arriendo.estado}</span>
                </td>
                <td>
                    <div>${arriendo.responsable_entrega}</div>
                    ${arriendo.responsable_recepcion ? `<small>Recep: ${arriendo.responsable_recepcion}</small>` : ''}
                </td>
                <td>
                    <div class="administrador-info">${arriendo.administrador || 'No asignado'}</div>
                </td>
                <td>
                    <div class="acciones-container">
                        <button class="btn-accion btn-editar" onclick="abrirModalEditar(${arriendo.id})">Editar</button>
                        <button class="btn-accion btn-cambiar" onclick="abrirModalCambiar(${arriendo.id})">Cambiar</button>
                        <button class="btn-accion btn-completar" onclick="abrirModalCompletar(${arriendo.id})">Completar</button>
                        <button class="btn-accion btn-historial" onclick="verHistorial(${arriendo.id})">Historial</button>
                    </div>
                </td>
            `;
            
            tbody.appendChild(fila);
        } catch (error) {
            console.error('Error creando fila de arriendo:', error);
        }
    });
}

// Cargar herramientas disponibles
async function cargarHerramientasDisponibles() {
    try {
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .eq('estado', 'Disponible')
            .order('nombre');

        if (error) {
            console.error('Error loading tools:', error);
            return;
        }

        herramientasDisponibles = herramientas || [];
    } catch (error) {
        console.error('Unexpected error loading tools:', error);
    }
}

// Funciones de modal y acciones (reutilizando del archivo original)
function mostrarHerramientasFiltradas(herramientasFiltradas) {
    const resultsContainer = document.getElementById('herramientas-results');
    resultsContainer.innerHTML = '';
    
    if (herramientasFiltradas.length === 0) {
        resultsContainer.innerHTML = '<div class="no-results">No se encontraron herramientas</div>';
        return;
    }
    
    herramientasFiltradas.forEach((herramienta) => {
        const originalIndex = herramientasDisponibles.findIndex(h => h.id === herramienta.id);
        
        const item = document.createElement('div');
        item.className = 'herramienta-item';
        item.innerHTML = `
            <div class="herramienta-info">
                <strong>ID:</strong> ${herramienta.id_maquina} - <strong>Nombre:</strong> ${herramienta.nombre} - <strong>Modelo:</strong> ${herramienta.modelo}
            </div>
        `;
        
        item.addEventListener('click', function() {
            seleccionarHerramienta(herramienta, originalIndex);
        });
        
        resultsContainer.appendChild(item);
    });
}

function seleccionarHerramienta(herramienta, index) {
    document.querySelectorAll('.herramienta-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    event.target.closest('.herramienta-item').classList.add('selected');
    
    document.getElementById('herramienta-seleccionada').value = index;
    document.getElementById('herramienta-display').textContent = `${herramienta.id_maquina} - ${herramienta.nombre} - Serie: ${herramienta.serie}`;
}

function filtrarHerramientas() {
    const searchTerm = document.getElementById('search-herramienta').value.toLowerCase();
    
    if (searchTerm.length === 0) {
        document.getElementById('herramientas-results').innerHTML = '';
        return;
    }
    
    const herramientasFiltradas = herramientasDisponibles.filter(herramienta => 
    herramienta.id_maquina.toString().toLowerCase().includes(searchTerm) || 
    herramienta.nombre.toLowerCase().includes(searchTerm) ||
    herramienta.serie.toLowerCase().includes(searchTerm)
     );
    
    mostrarHerramientasFiltradas(herramientasFiltradas);
}

// Obtener informaciÃ³n completa de herramienta por serie
async function obtenerHerramientaPorSerie(serie) {
    try {
        const { data: herramienta, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .eq('serie', serie)
            .single();

        if (error) {
            console.error('Error getting tool by serie:', error);
            return null;
        }

        return herramienta;
    } catch (error) {
        console.error('Error in obtenerHerramientaPorSerie:', error);
        return null;
    }
}

// Abrir modal de editar
async function abrirModalEditar(arriendoId) {
    const arriendo = todosLosArriendos.find(a => a.id === arriendoId);
    if (!arriendo) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }
    
    document.getElementById('edit-index').value = arriendoId;
    document.getElementById('edit-nombreEmpresa').value = arriendo.nombre_empresa || '';
    document.getElementById('edit-rutEmpresa').value = arriendo.rut_empresa || '';
    document.getElementById('edit-fechaInicio').value = arriendo.fecha_inicio || '';
    document.getElementById('edit-responsableEntrega').value = arriendo.responsable_entrega || '';
    document.getElementById('edit-direccionEntrega').value = arriendo.direccion_entrega || '';
    document.getElementById('edit-administrador').value = arriendo.administrador || '';
    
    const valorArriendoInput = document.getElementById('edit-valorArriendo');
    if (valorArriendoInput) {
        valorArriendoInput.value = arriendo.valor_arriendo || '';
    }
    
    const tipoArriendo = arriendo.tipo_arriendo || 'mensual';
    const radioMensual = document.getElementById('edit-tipoMensual');
    const radioDiario = document.getElementById('edit-tipoDiario');
    
    if (radioMensual && radioDiario) {
        if (tipoArriendo === 'diario') {
            radioDiario.checked = true;
            radioMensual.checked = false;
        } else {
            radioMensual.checked = true;
            radioDiario.checked = false;
        }
        
        if (typeof actualizarPreviewEdicion === 'function') {
            actualizarPreviewEdicion();
        }
    }
    
    document.getElementById('modalEditar').style.display = 'flex';
}

// Guardar ediciÃ³n
async function guardarEdicion() {
    const arriendoId = document.getElementById('edit-index').value;
    
    const tipoArriendoRadio = document.querySelector('input[name="editTipoArriendo"]:checked');
    const tipoArriendo = tipoArriendoRadio ? tipoArriendoRadio.value : 'mensual';
    
    const valorArriendoInput = document.getElementById('edit-valorArriendo');
    const valorArriendo = valorArriendoInput && valorArriendoInput.value ? parseFloat(valorArriendoInput.value) : null;
    
    const datosActualizados = {
        nombre_empresa: document.getElementById('edit-nombreEmpresa').value,
        rut_empresa: document.getElementById('edit-rutEmpresa').value,
        fecha_inicio: document.getElementById('edit-fechaInicio').value,
        responsable_entrega: document.getElementById('edit-responsableEntrega').value,
        direccion_entrega: document.getElementById('edit-direccionEntrega').value,
        valor_arriendo: valorArriendo,
        tipo_arriendo: tipoArriendo,
        administrador: document.getElementById('edit-administrador').value
    };

    try {
        const { error } = await supabaseClient
            .from('arriendos')
            .update(datosActualizados)
            .eq('id', arriendoId);

        if (error) {
            console.error('Error updating arriendo:', error);
            mostrarAlerta('Error al actualizar arriendo: ' + error.message, 'error');
            return;
        }

        mostrarAlerta('Arriendo editado exitosamente', 'success');
        cerrarModal();
        cargarTodosLosArriendos();
    } catch (error) {
        console.error('Unexpected error:', error);
        mostrarAlerta('Error inesperado: ' + error.message, 'error');
    }
}

// Abrir modal de cambiar herramienta
async function abrirModalCambiar(arriendoId) {
    const arriendo = todosLosArriendos.find(a => a.id === arriendoId);
    if (!arriendo) return;
    
    document.getElementById('cambiar-index').value = arriendoId;
    
    // Limpiar campos
    document.getElementById('search-herramienta').value = '';
    document.getElementById('herramienta-seleccionada').value = '';
    document.getElementById('herramienta-display').textContent = 'Ninguna herramienta seleccionada';
    document.getElementById('nuevo-numeroGuia').value = '';
    document.getElementById('previewNuevaGuia').style.display = 'none';
    document.getElementById('herramientas-results').innerHTML = '';
    
    document.getElementById('modalCambiar').style.display = 'flex';
}

// Guardar cambio (funciÃ³n modificada del archivo original)
async function guardarCambio() {
    const arriendoId = document.getElementById('cambiar-index').value;
    const herramientaIndex = document.getElementById('herramienta-seleccionada').value;
    
    if (herramientaIndex === '') {
        mostrarAlerta('Debe seleccionar una herramienta', 'error');
        return;
    }
    
    const nuevaHerramienta = herramientasDisponibles[herramientaIndex];
    const arriendoActual = todosLosArriendos.find(a => a.id == arriendoId);
    
    if (!arriendoActual) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }

    try {
        const herramientaAnterior = arriendoActual.historial_arriendos && arriendoActual.historial_arriendos.length > 0
            ? arriendoActual.historial_arriendos[arriendoActual.historial_arriendos.length - 1]
            : {
                herramienta_serie: arriendoActual.herramienta_serie,
                herramienta_nombre: arriendoActual.herramienta_nombre,
                herramienta_marca: arriendoActual.herramienta_marca,
                herramienta_modelo: arriendoActual.herramienta_modelo
            };

        const herramientaAnteriorCompleta = await obtenerHerramientaPorSerie(herramientaAnterior.herramienta_serie);
        
        if (!herramientaAnteriorCompleta) {
            mostrarAlerta('Error al obtener informaciÃ³n de la herramienta anterior', 'error');
            return;
        }

        // Crear registro de mantenciÃ³n automÃ¡ticamente
        const fechaActual = new Date().toISOString().split('T')[0];
        const mantencionData = {
            herramienta_id: herramientaAnteriorCompleta.id,
            herramienta_serie: herramientaAnteriorCompleta.serie,
            tipo_mantenimiento: 'Correctiva',
            prioridad: 'Media',
            tipo_falla: 'DanoUsoYMantenimiento',
            fecha_programada: fechaActual,
            tecnico: 'Por asignar',
            costo: 0,
            estado: 'En espera de mantenciÃ³n',
            ubicacion: 'Taller',
            observaciones: `Herramienta retornada de arriendo ${arriendoActual.id_arriendo} - Cambio por ID ${nuevaHerramienta.id_maquina}`
        };

        const { error: mantencionError } = await supabaseClient
            .from('mantenimientos')
            .insert([mantencionData]);

        if (mantencionError) {
            console.error('Error al crear mantenciÃ³n:', mantencionError);
            mostrarAlerta('Error al crear registro de mantenciÃ³n', 'error');
            return;
        }

        await actualizarEstadoHerramienta(herramientaAnterior.herramienta_serie, 'En MantenciÃ³n');
        await actualizarEstadoHerramienta(nuevaHerramienta.serie, 'Arriendo');
        
        const observacionCambio = `Cambio de herramienta: ID ${herramientaAnteriorCompleta.id_maquina} por ID ${nuevaHerramienta.id_maquina}`;
        
        const { error: historialError } = await supabaseClient
            .from('historial_arriendos')
            .insert({
                arriendo_id: arriendoId,
                fecha: fechaActual,
                tipo: 'Cambio de Herramienta',
                herramienta_id: nuevaHerramienta.id,
                herramienta_serie: nuevaHerramienta.serie,
                herramienta_nombre: nuevaHerramienta.nombre,
                herramienta_marca: nuevaHerramienta.marca,
                herramienta_modelo: nuevaHerramienta.modelo,
                numero_guia: document.getElementById('nuevo-numeroGuia').value,
                foto_guia: document.getElementById('previewNuevaGuia').src || null,
                valor_arriendo: arriendoActual.valor_arriendo,
                observaciones: observacionCambio
            });

        if (historialError) {
            console.error('Error adding to history:', historialError);
            mostrarAlerta('Error al agregar al historial', 'error');
            return;
        }

        mostrarAlerta('Herramienta cambiada exitosamente. La herramienta anterior ha sido enviada a mantenciÃ³n automÃ¡ticamente.', 'success');
        
        cerrarModalCambiar();
        cargarTodosLosArriendos();
        cargarHerramientasDisponibles();

    } catch (error) {
        console.error('Error in guardarCambio:', error);
        mostrarAlerta('Error inesperado', 'error');
    }
}

// Abrir modal de completar
async function abrirModalCompletar(arriendoId) {
    const arriendo = todosLosArriendos.find(a => a.id === arriendoId);
    if (!arriendo) return;
    
    document.getElementById('completar-index').value = arriendoId;
    
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById('fechaDevolucion').value = hoy;
    
    document.getElementById('responsableRecepcion').value = '';
    document.getElementById('numeroGuiaDevolucion').value = '';
    document.getElementById('observacionesDevolucion').value = '';
    document.getElementById('previewDevolucion').style.display = 'none';
    
    document.getElementById('modalCompletar').style.display = 'flex';
}

// Completar arriendo
async function completarArriendo() {
    const arriendoId = document.getElementById('completar-index').value;
    const arriendoActual = todosLosArriendos.find(a => a.id == arriendoId);
    
    if (!arriendoActual) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }

    try {
        const herramientaActual = arriendoActual.historial_arriendos && arriendoActual.historial_arriendos.length > 0
            ? arriendoActual.historial_arriendos[arriendoActual.historial_arriendos.length - 1]
            : {
                herramienta_serie: arriendoActual.herramienta_serie,
                herramienta_nombre: arriendoActual.herramienta_nombre,
                herramienta_marca: arriendoActual.herramienta_marca,
                herramienta_modelo: arriendoActual.herramienta_modelo
            };

        const herramientaCompleta = await obtenerHerramientaPorSerie(herramientaActual.herramienta_serie);

        await actualizarEstadoHerramienta(herramientaActual.herramienta_serie, 'Disponible');
        
        const { error: historialError } = await supabaseClient
            .from('historial_arriendos')
            .insert({
                arriendo_id: arriendoId,
                fecha: document.getElementById('fechaDevolucion').value,
                tipo: 'Devolución',
                herramienta_id: herramientaCompleta?.id || null,
                herramienta_serie: herramientaActual.herramienta_serie,
                herramienta_nombre: herramientaActual.herramienta_nombre,
                herramienta_marca: herramientaActual.herramienta_marca,
                herramienta_modelo: herramientaActual.herramienta_modelo,
                numero_guia: document.getElementById('numeroGuiaDevolucion').value,
                foto_guia: document.getElementById('previewDevolucion').src || null,
                valor_arriendo: arriendoActual.valor_arriendo,
                observaciones: `Devolución completada - ID máquina: ${herramientaCompleta?.id_maquina || 'N/A'}`
            });

        if (historialError) {
            console.error('Error adding to history:', historialError);
            mostrarAlerta('Error al agregar al historial', 'error');
            return;
        }

        const { error: updateError } = await supabaseClient
            .from('arriendos')
            .update({
                estado: 'Completado',
                fecha_devolucion: document.getElementById('fechaDevolucion').value,
                responsable_recepcion: document.getElementById('responsableRecepcion').value,
                numero_guia_devolucion: document.getElementById('numeroGuiaDevolucion').value,
                foto_guia_devolucion: document.getElementById('previewDevolucion').src || null,
                observaciones_devolucion: document.getElementById('observacionesDevolucion').value
            })
            .eq('id', arriendoId);

        if (updateError) {
            console.error('Error updating arriendo:', updateError);
            mostrarAlerta('Error al completar arriendo', 'error');
            return;
        }

        mostrarAlerta('Arriendo completado exitosamente', 'success');
        cerrarModalCompletar();
        cargarTodosLosArriendos();
        cargarHerramientasDisponibles();
    } catch (error) {
        console.error('Error completing arriendo:', error);
        mostrarAlerta('Error inesperado', 'error');
    }
}

// Ver historial (función placeholder - puedes expandirla)
function verHistorial(arriendoId) {
    const arriendo = todosLosArriendos.find(a => a.id === arriendoId);
    if (!arriendo) return;

    let mensaje = `Historial del Arriendo: ${arriendo.id_arriendo}\n\n`;
    
    if (arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0) {
        arriendo.historial_arriendos.forEach(h => {
            mensaje += `${h.fecha} - ${h.tipo}\n`;
            mensaje += `Herramienta: ${h.herramienta_nombre} (${h.herramienta_serie})\n`;
            if (h.observaciones) {
                mensaje += `Observaciones: ${h.observaciones}\n`;
            }
            mensaje += `\n`;
        });
    } else {
        mensaje += 'No hay cambios registrados en el historial.';
    }

    alert(mensaje);
}

// Actualizar estado de herramienta
async function actualizarEstadoHerramienta(serie, nuevoEstado) {
    try {
        const { error } = await supabaseClient
            .from('herramientas')
            .update({ estado: nuevoEstado })
            .eq('serie', serie);

        if (error) {
            console.error('Error updating tool status:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in actualizarEstadoHerramienta:', error);
        throw error;
    }
}

// Funciones de modal
function cerrarModal() {
    document.getElementById('modalEditar').style.display = 'none';
    document.getElementById('formEditar').reset();
}

function cerrarModalCambiar() {
    document.getElementById('modalCambiar').style.display = 'none';
    document.getElementById('formCambiar').reset();
    document.getElementById('herramientas-results').innerHTML = '';
    document.getElementById('herramienta-display').textContent = 'Ninguna herramienta seleccionada';
    document.getElementById('previewNuevaGuia').style.display = 'none';
}

function cerrarModalCompletar() {
    document.getElementById('modalCompletar').style.display = 'none';
    document.getElementById('formCompletar').reset();
    document.getElementById('previewDevolucion').style.display = 'none';
}

function cerrarTodosLosModales() {
    const modales = ['modalEditar', 'modalCambiar', 'modalCompletar'];
    modales.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
        }
    });
}

function previewImage(input, previewId) {
    const preview = document.getElementById(previewId);
    const file = input.files[0];
    
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }
}

function mostrarAlerta(mensaje, tipo) {
    const alertContainer = document.getElementById('alertContainer');
    alertContainer.innerHTML = `
        <div class="alert alert-${tipo}" style="padding: 10px; margin: 10px 0; border-radius: 4px; ${tipo === 'success' ? 'background-color: #d4edda; color: #155724; border: 1px solid #c3e6cb;' : 'background-color: #f8d7da; color: #721c24; border: 1px solid #f5c6cb;'}">
            ${mensaje}
        </div>
    `;
    setTimeout(() => {
        alertContainer.innerHTML = '';
    }, 3000);
}

function actualizarPreviewEdicion() {
    const valor = document.getElementById('edit-valorArriendo').value;
    const tipo = document.querySelector('input[name="editTipoArriendo"]:checked')?.value || 'mensual';
    const preview = document.getElementById('edit-valorPreview');
    
    if (valor && !isNaN(valor)) {
        const valorFormateado = new Intl.NumberFormat('es-CL', {
            style: 'currency',
            currency: 'CLP',
            minimumFractionDigits: 0
        }).format(valor);
        
        const tipoTexto = tipo === 'diario' ? '/día' : '/mes';
        preview.textContent = `${valorFormateado}${tipoTexto}`;
    } else {
        preview.textContent = '';
    }
}

// Event listeners para cerrar modales al hacer clic fuera
window.addEventListener('click', function(event) {
    const modales = ['modalEditar', 'modalCambiar', 'modalCompletar'];
    modales.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal && event.target === modal) {
            modal.style.display = 'none';
        }
    });
});

// Manejo de errores globales
window.onerror = function(message, source, lineno, colno, error) {
    console.error('Error JavaScript detectado:', {
        message: message,
        source: source,
        line: lineno,
        column: colno,
        error: error
    });
    return false;
};