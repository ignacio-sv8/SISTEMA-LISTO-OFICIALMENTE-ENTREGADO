// arriendomasivo.js - Sistema de Arriendo Masivo
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let herramientasDisponibles = [];
let herramientasSeleccionadas = new Map(); // Map<id_herramienta, { herramienta, numeroGuia, valor }>
let empresas = [];
let modoEdicionManual = {
    nombre: false,
    rut: false
};

// ============================================
// INICIALIZACIÓN
// ============================================
window.onload = async function() {
    try {
        await generarIdArriendo();
        await cargarHerramientasDisponibles();
        await cargarEmpresas();
        
        configurarEventListeners();
        establecerFechaActual();
    } catch (error) {
        console.error('Error en inicialización:', error);
        mostrarAlerta('Error al inicializar la aplicación', 'error');
    }
};

// ============================================
// CONFIGURAR EVENT LISTENERS
// ============================================
function configurarEventListeners() {
    // Buscador de herramientas
    document.getElementById('buscarHerramienta').addEventListener('input', filtrarHerramientas);
    
    // Cambio de tipo de arriendo
    document.querySelectorAll('input[name="tipoArriendo"]').forEach(radio => {
        radio.addEventListener('change', manejarCambioTipo);
    });
}

// ============================================
// GENERAR ID DE ARRIENDO
// ============================================
async function generarIdArriendo() {
    try {
        const { data: arriendos, error } = await supabaseClient
            .from('arriendos')
            .select('id')
            .order('id', { ascending: false })
            .limit(1);

        if (error) throw error;

        const ultimoId = arriendos && arriendos.length > 0 ? arriendos[0].id : 0;
        const nuevoId = 'ARR-MASIVO-' + String(ultimoId + 1).padStart(4, '0');
        document.getElementById('idArriendo').value = nuevoId;
    } catch (error) {
        console.error('Error generando ID:', error);
        const fallbackId = 'ARR-MASIVO-' + Date.now().toString().slice(-4);
        document.getElementById('idArriendo').value = fallbackId;
    }
}

// ============================================
// CARGAR HERRAMIENTAS DISPONIBLES
// ============================================
async function cargarHerramientasDisponibles() {
    try {
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .eq('estado', 'Disponible')
            .order('nombre');

        if (error) throw error;

        herramientasDisponibles = herramientas || [];
        mostrarHerramientasDisponibles();
    } catch (error) {
        console.error('Error cargando herramientas:', error);
        mostrarAlerta('Error al cargar herramientas disponibles', 'error');
    }
}

// ============================================
// MOSTRAR HERRAMIENTAS DISPONIBLES
// ============================================
function mostrarHerramientasDisponibles() {
    const container = document.getElementById('herramientasDisponibles');
    container.innerHTML = '';

    if (herramientasDisponibles.length === 0) {
        container.innerHTML = '<p style="text-align: center; padding: 20px; color: #666;">No hay herramientas disponibles</p>';
        return;
    }

    herramientasDisponibles.forEach((h, index) => {
        const div = document.createElement('div');
        div.className = 'herramienta-item';
        div.dataset.id = h.id;
        
        const isSelected = herramientasSeleccionadas.has(h.id);
        if (isSelected) {
            div.classList.add('selected');
        }

        div.innerHTML = `
            <input type="checkbox" 
                   class="herramienta-checkbox" 
                   id="herr_${h.id}" 
                   ${isSelected ? 'checked' : ''}
                   onchange="toggleHerramienta(${h.id})">
            <div class="herramienta-info">
                <div class="herramienta-nombre">
                    ${h.id_maquina} - ${h.nombre}
                </div>
                <div class="herramienta-detalles">
                    📌 Serie: ${h.serie} | ${h.marca} ${h.modelo} | Categoría: ${h.categoria}
                </div>
            </div>
        `;

        div.onclick = function(e) {
            if (e.target.type !== 'checkbox') {
                const checkbox = div.querySelector('input[type="checkbox"]');
                checkbox.checked = !checkbox.checked;
                toggleHerramienta(h.id);
            }
        };

        container.appendChild(div);
    });
}

// ============================================
// TOGGLE SELECCIÓN DE HERRAMIENTA
// ============================================
function toggleHerramienta(herramientaId) {
    const herramienta = herramientasDisponibles.find(h => h.id === herramientaId);
    if (!herramienta) return;

    const checkbox = document.getElementById(`herr_${herramientaId}`);
    const item = checkbox.closest('.herramienta-item');

    if (checkbox.checked) {
        // Verificar límite de 20
        if (herramientasSeleccionadas.size >= 20) {
            checkbox.checked = false;
            mostrarAlerta('⚠️ Máximo 20 herramientas por arriendo', 'warning');
            return;
        }

        // Agregar a seleccionadas
        herramientasSeleccionadas.set(herramientaId, {
            herramienta: herramienta,
            numeroGuia: '',
            valor: 0
        });
        item.classList.add('selected');
    } else {
        // Quitar de seleccionadas
        herramientasSeleccionadas.delete(herramientaId);
        item.classList.remove('selected');
    }

    actualizarResumenSeleccionadas();
}

// ============================================
// ACTUALIZAR RESUMEN DE SELECCIONADAS
// ============================================
function actualizarResumenSeleccionadas() {
    const contador = herramientasSeleccionadas.size;
    document.getElementById('contadorSeleccionadas').textContent = contador;

    const seccionResumen = document.getElementById('seccionResumen');
    if (contador > 0) {
        seccionResumen.style.display = 'block';
        actualizarTablaSeleccionadas();
    } else {
        seccionResumen.style.display = 'none';
    }
}

// CARGAR EMPRESAS
// ============================================
async function cargarEmpresas() {
    try {
        const { data, error } = await supabaseClient
            .from('empresas')
            .select('*')
            .eq('activo', true)
            .order('nombre');

        if (error) throw error;

        empresas = data || [];
        llenarSelectorEmpresas();
    } catch (error) {
        console.error('Error cargando empresas:', error);
        mostrarAlerta('Error al cargar empresas', 'error');
    }
}

// ============================================
// LLENAR SELECTOR DE EMPRESAS
// ============================================
function llenarSelectorEmpresas() {
    const select = document.getElementById('empresaSelect');
    if (!select) return;

    select.innerHTML = '<option value="">-- Seleccione una empresa --</option>';
    
    empresas.forEach((empresa, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = empresa.nombre;
        select.appendChild(option);
    });
}

// ============================================
// SELECCIONAR EMPRESA
// ============================================
function seleccionarEmpresa() {
    const selectIndex = document.getElementById('empresaSelect').value;
    const nombreInput = document.getElementById('nombreEmpresa');
    const rutInput = document.getElementById('rutEmpresa');
    
    if (selectIndex === '') {
        nombreInput.value = '';
        rutInput.value = '';
        nombreInput.removeAttribute('readonly');
        rutInput.removeAttribute('readonly');
        return;
    }
    
    const empresa = empresas[selectIndex];
    if (empresa) {
        nombreInput.value = empresa.nombre;
        rutInput.value = empresa.rut;
        nombreInput.setAttribute('readonly', true);
        rutInput.setAttribute('readonly', true);
        modoEdicionManual.nombre = false;
        modoEdicionManual.rut = false;
    }
}

// ============================================
// TOGGLE INPUT MANUAL
// ============================================
function toggleInputManual(tipo) {
    if (tipo === 'nombre') {
        const input = document.getElementById('nombreEmpresa');
        modoEdicionManual.nombre = !modoEdicionManual.nombre;
        
        if (modoEdicionManual.nombre) {
            input.removeAttribute('readonly');
            input.focus();
        } else {
            input.setAttribute('readonly', true);
        }
    } else if (tipo === 'rut') {
        const input = document.getElementById('rutEmpresa');
        modoEdicionManual.rut = !modoEdicionManual.rut;
        
        if (modoEdicionManual.rut) {
            input.removeAttribute('readonly');
            input.focus();
        } else {
            input.setAttribute('readonly', true);
        }
    }
}

// ============================================
// ABRIR MODAL EMPRESA
// ============================================
function abrirModalEmpresa() {
    document.getElementById('modalEmpresa').classList.add('active');
    document.getElementById('modalNombreEmpresa').value = '';
    document.getElementById('modalRutEmpresa').value = '';
    document.getElementById('modalNombreEmpresa').focus();
}

// ============================================
// CERRAR MODAL EMPRESA
// ============================================
function cerrarModalEmpresa() {
    document.getElementById('modalEmpresa').classList.remove('active');
}

// ============================================
// GUARDAR NUEVA EMPRESA
// ============================================
async function guardarNuevaEmpresa() {
    const nombre = document.getElementById('modalNombreEmpresa').value.trim();
    const rut = document.getElementById('modalRutEmpresa').value.trim();
    
    if (!nombre) {
        mostrarAlerta('Debe ingresar el nombre de la empresa', 'error');
        return;
    }
    
    if (!rut) {
        mostrarAlerta('Debe ingresar el RUT de la empresa', 'error');
        return;
    }
    
    // Validar formato RUT básico
    if (!/^\d{1,2}\.\d{3}\.\d{3}-[\dkK]$/.test(rut)) {
        mostrarAlerta('El formato del RUT debe ser: XX.XXX.XXX-X', 'error');
        return;
    }
    
    try {
        const { data, error } = await supabaseClient
            .from('empresas')
            .insert({
                nombre: nombre,
                rut: rut,
                activo: true
            })
            .select()
            .single();
        
        if (error) {
            if (error.code === '23505') {
                mostrarAlerta('Esta empresa o RUT ya existe en el sistema', 'error');
            } else {
                throw error;
            }
            return;
        }
        
        mostrarAlerta('✅ Empresa agregada exitosamente', 'success');
        cerrarModalEmpresa();
        
        // Recargar empresas y seleccionar la nueva
        await cargarEmpresas();
        
        // Seleccionar automáticamente la empresa recién agregada
        const nuevoIndex = empresas.findIndex(e => e.id === data.id);
        if (nuevoIndex !== -1) {
            document.getElementById('empresaSelect').value = nuevoIndex;
            seleccionarEmpresa();
        }
        
    } catch (error) {
        console.error('Error guardando empresa:', error);
        mostrarAlerta('Error al guardar la empresa', 'error');
    }
}

// ============================================
// ACTUALIZAR TABLA DE SELECCIONADAS
// ============================================
function actualizarTablaSeleccionadas() {
    const tbody = document.querySelector('#tablaHerramientasSeleccionadas tbody');
    tbody.innerHTML = '';

    let index = 1;
    herramientasSeleccionadas.forEach((data, herramientaId) => {
        const h = data.herramienta;
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="text-align: center; font-weight: bold;">${index}</td>
            <td><strong>${h.id_maquina}</strong></td>
            <td>${h.nombre} (${h.marca} ${h.modelo})</td>
            <td><code>${h.serie}</code></td>
            <td>
                <input type="text" 
                       placeholder="Ej: 12345" 
                       value="${data.numeroGuia}"
                       onchange="actualizarDatosHerramienta(${herramientaId}, 'numeroGuia', this.value)"
                       required>
            </td>
            <td>
                <input type="number" 
                       placeholder="0" 
                       min="0"
                       step="1000"
                       value="${data.valor || ''}"
                       onchange="actualizarDatosHerramienta(${herramientaId}, 'valor', this.value)"
                       required>
            </td>
            <td style="text-align: center;">
                <button type="button" class="btn-quitar" onclick="quitarHerramienta(${herramientaId})">
                    🗑️
                </button>
            </td>
        `;
        
        tbody.appendChild(tr);
        index++;
    });
}

// ============================================
// ACTUALIZAR DATOS DE HERRAMIENTA
// ============================================
function actualizarDatosHerramienta(herramientaId, campo, valor) {
    if (!herramientasSeleccionadas.has(herramientaId)) return;
    
    const data = herramientasSeleccionadas.get(herramientaId);
    
    if (campo === 'numeroGuia') {
        data.numeroGuia = valor.trim();
    } else if (campo === 'valor') {
        data.valor = parseFloat(valor) || 0;
    }
    
    herramientasSeleccionadas.set(herramientaId, data);
}

// ============================================
// QUITAR HERRAMIENTA
// ============================================
function quitarHerramienta(herramientaId) {
    herramientasSeleccionadas.delete(herramientaId);
    
    const checkbox = document.getElementById(`herr_${herramientaId}`);
    if (checkbox) {
        checkbox.checked = false;
        const item = checkbox.closest('.herramienta-item');
        if (item) item.classList.remove('selected');
    }
    
    actualizarResumenSeleccionadas();
}

// ============================================
// FILTRAR HERRAMIENTAS
// ============================================
function filtrarHerramientas() {
    const busqueda = document.getElementById('buscarHerramienta').value.toLowerCase();
    const items = document.querySelectorAll('.herramienta-item');
    
    items.forEach(item => {
        const texto = item.textContent.toLowerCase();
        item.style.display = texto.includes(busqueda) ? '' : 'none';
    });
}

// ============================================
// MANEJAR CAMBIO DE TIPO
// ============================================
function manejarCambioTipo() {
    const tipoDiario = document.getElementById('tipoDiario').checked;
    const campoFechaTermino = document.getElementById('campoFechaTermino');
    
    if (tipoDiario) {
        campoFechaTermino.style.display = 'block';
        document.getElementById('fechaTermino').required = true;
    } else {
        campoFechaTermino.style.display = 'none';
        document.getElementById('fechaTermino').required = false;
    }
}

// ============================================
// ESTABLECER FECHA ACTUAL
// ============================================
function establecerFechaActual() {
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById('fechaInicio').value = hoy;
}

// ============================================
// VALIDAR FORMULARIO
// ============================================
function validarFormulario() {
    const errores = [];
    
    // Validar datos del cliente
    const nombreEmpresa = document.getElementById('nombreEmpresa').value.trim();
    const rutEmpresa = document.getElementById('rutEmpresa').value.trim();
    const fechaInicio = document.getElementById('fechaInicio').value;
    const responsableEntrega = document.getElementById('responsableEntrega').value.trim();
    const direccionEntrega = document.getElementById('direccionEntrega').value.trim();
    const administrador = document.getElementById('administrador').value.trim();
    
    if (!nombreEmpresa) errores.push('❌ Debe ingresar el nombre de la empresa');
    if (!rutEmpresa) errores.push('❌ Debe ingresar el RUT de la empresa');
    if (!fechaInicio) errores.push('❌ Debe ingresar la fecha de inicio');
    if (!responsableEntrega) errores.push('❌ Debe ingresar el responsable de entrega');
    if (!direccionEntrega) errores.push('❌ Debe ingresar la dirección de entrega');
    if (!administrador) errores.push('❌ Debe ingresar el administrador responsable');
    
    // Validar tipo de arriendo
    const tipoArriendoRadio = document.querySelector('input[name="tipoArriendo"]:checked');
    const tipoArriendo = tipoArriendoRadio ? tipoArriendoRadio.value : 'mensual';
    
    if (tipoArriendo === 'diario') {
        const fechaTermino = document.getElementById('fechaTermino').value;
        if (!fechaTermino) {
            errores.push('❌ Debe ingresar fecha término para arriendo diario');
        } else {
            const inicio = new Date(fechaInicio);
            const termino = new Date(fechaTermino);
            if (termino < inicio) {
                errores.push('❌ La fecha término debe ser posterior a la fecha inicio');
            }
        }
    }
    
    // Validar herramientas seleccionadas
    if (herramientasSeleccionadas.size === 0) {
        errores.push('❌ Debe seleccionar al menos una herramienta');
    }
    
    // Validar datos individuales de cada herramienta
    let faltanNumeroGuia = 0;
    let faltanValor = 0;
    const numerosGuiaUsados = new Set();
    let numerosGuiaDuplicados = [];
    
    herramientasSeleccionadas.forEach((data, herramientaId) => {
        if (!data.numeroGuia || data.numeroGuia.trim() === '') {
            faltanNumeroGuia++;
        } else {
            // Verificar duplicados
            if (numerosGuiaUsados.has(data.numeroGuia.trim())) {
                numerosGuiaDuplicados.push(data.numeroGuia.trim());
            } else {
                numerosGuiaUsados.add(data.numeroGuia.trim());
            }
        }
        
        if (!data.valor || data.valor <= 0) {
            faltanValor++;
        }
    });
    
    if (faltanNumeroGuia > 0) {
        errores.push(`❌ ${faltanNumeroGuia} herramienta(s) sin número de guía`);
    }
    
    if (faltanValor > 0) {
        errores.push(`❌ ${faltanValor} herramienta(s) sin valor de arriendo`);
    }
    
    if (numerosGuiaDuplicados.length > 0) {
        errores.push(`❌ Números de guía duplicados: ${numerosGuiaDuplicados.join(', ')}`);
    }
    
    return errores;
}

// ============================================
// REGISTRAR ARRIENDO MASIVO
// ============================================
async function registrarArriendoMasivo() {
    // Validar formulario
    const errores = validarFormulario();
    if (errores.length > 0) {
        mostrarAlerta(errores.join('\n'), 'error');
        return;
    }
    
    // Obtener datos comunes
    const idArriendoBase = document.getElementById('idArriendo').value;
    const nombreEmpresa = document.getElementById('nombreEmpresa').value.trim();
    const rutEmpresa = document.getElementById('rutEmpresa').value.trim();
    const fechaInicio = document.getElementById('fechaInicio').value;
    const responsableEntrega = document.getElementById('responsableEntrega').value.trim();
    const direccionEntrega = document.getElementById('direccionEntrega').value.trim();
    const administrador = document.getElementById('administrador').value.trim();
    
    const tipoArriendoRadio = document.querySelector('input[name="tipoArriendo"]:checked');
    const tipoArriendo = tipoArriendoRadio ? tipoArriendoRadio.value : 'mensual';
    const fechaTermino = document.getElementById('fechaTermino').value;
    
    // Calcular días totales si es diario
    let diasTotales = null;
    if (tipoArriendo === 'diario' && fechaTermino) {
        const inicio = new Date(fechaInicio);
        const termino = new Date(fechaTermino);
        diasTotales = Math.ceil((termino - inicio) / (1000 * 60 * 60 * 24)) + 1;
    }
    
    // Confirmación
    const totalHerramientas = herramientasSeleccionadas.size;
    let totalValor = 0;
    herramientasSeleccionadas.forEach(data => totalValor += data.valor);
    
    const confirmar = confirm(
        `🔔 CONFIRMAR REGISTRO DE ARRIENDO MASIVO\n\n` +
        `📊 Resumen:\n` +
        `   • Empresa: ${nombreEmpresa}\n` +
        `   • Herramientas: ${totalHerramientas}\n` +
        `   • Tipo: ${tipoArriendo.toUpperCase()}\n` +
        `   • Valor Total: ${formatearValor(totalValor * (tipoArriendo === 'diario' && diasTotales ? diasTotales : 1))}\n` +
        `   • Administrador: ${administrador}\n\n` +
        `⚠️ Esto creará ${totalHerramientas} registros individuales.\n\n` +
        `¿Desea continuar?`
    );
    
    if (!confirmar) return;
    
    // Mostrar loading
    mostrarLoading(true);
    document.getElementById('loadingTexto').textContent = `Registrando 0/${totalHerramientas} herramientas...`;
    
    let exitosos = 0;
    let fallidos = 0;
    const erroresDetallados = [];
    
    let contador = 1;
    
    // Procesar cada herramienta
    for (const [herramientaId, data] of herramientasSeleccionadas) {
        try {
            document.getElementById('loadingTexto').textContent = 
                `Registrando ${contador}/${totalHerramientas}: ${data.herramienta.id_maquina}...`;
            
            const h = data.herramienta;
            
            // Calcular valor total para esta herramienta
            let valorTotalEstimado = data.valor;
            if (tipoArriendo === 'diario' && diasTotales) {
                valorTotalEstimado = data.valor * diasTotales;
            }
            
            // Preparar observaciones
            let observaciones = `Entrega inicial (Arriendo Masivo) - ID: ${h.id_maquina} - `;
            if (tipoArriendo === 'diario') {
                observaciones += `Valor diario: ${formatearValor(data.valor)} - Período: ${diasTotales} días - Total: ${formatearValor(valorTotalEstimado)} - Admin: ${administrador}`;
            } else {
                observaciones += `Valor mensual: ${formatearValor(data.valor)} - Admin: ${administrador}`;
            }
            
            // Preparar datos del arriendo individual
            const arriendoData = {
                id_arriendo: `${idArriendoBase}-${String(contador).padStart(2, '0')}`,
                nombre_empresa: nombreEmpresa,
                rut_empresa: rutEmpresa,
                fecha_inicio: fechaInicio,
                fecha_termino_estimada: tipoArriendo === 'diario' ? fechaTermino : null,
                dias_totales: diasTotales,
                responsable_entrega: responsableEntrega,
                direccion_entrega: direccionEntrega,
                administrador: administrador,
                valor_arriendo: data.valor,
                valor_total_estimado: valorTotalEstimado,
                tipo_arriendo: tipoArriendo,
                numero_guia_entrega: data.numeroGuia,
                foto_guia_entrega: null,
                herramienta_id: h.id,
                herramienta_serie: h.serie,
                herramienta_nombre: h.nombre,
                herramienta_marca: h.marca,
                herramienta_modelo: h.modelo,
                estado: 'Activo',
                observaciones_entrega: observaciones,
                creado_en: new Date().toISOString()
            };
            
            // Insertar arriendo
            const { data: arriendoInsertado, error: arriendoError } = await supabaseClient
                .from('arriendos')
                .insert(arriendoData)
                .select()
                .single();
            
            if (arriendoError) throw arriendoError;
            
            // Agregar al historial
            const historialData = {
                arriendo_id: arriendoInsertado.id,
                fecha: fechaInicio,
                tipo: 'Entrega Inicial',
                herramienta_id: h.id,
                herramienta_serie: h.serie,
                herramienta_nombre: h.nombre,
                herramienta_marca: h.marca,
                herramienta_modelo: h.modelo,
                numero_guia: data.numeroGuia,
                foto_guia: null,
                valor_arriendo: data.valor,
                observaciones: observaciones,
                creado_en: new Date().toISOString()
            };
            
            await supabaseClient
                .from('historial_arriendos')
                .insert(historialData);
            
            // Actualizar estado de herramienta
            await supabaseClient
                .from('herramientas')
                .update({ 
                    estado: 'Arriendo',
                    actualizado_en: new Date().toISOString()
                })
                .eq('id', h.id);
            
            exitosos++;
            
        } catch (error) {
            console.error(`Error con herramienta ${data.herramienta.id_maquina}:`, error);
            fallidos++;
            erroresDetallados.push(`${data.herramienta.id_maquina}: ${error.message}`);
        }
        
        contador++;
        
        // Pequeña pausa para evitar saturar
        await new Promise(resolve => setTimeout(resolve, 200));
    }
    
    // Ocultar loading
    mostrarLoading(false);
    
    // Mostrar resultado
    let mensajeResultado = `✅ ARRIENDO MASIVO COMPLETADO\n\n`;
    mensajeResultado += `📊 Resultados:\n`;
    mensajeResultado += `   ✅ Exitosos: ${exitosos}\n`;
    mensajeResultado += `   ❌ Fallidos: ${fallidos}\n`;
    mensajeResultado += `   📦 Total: ${totalHerramientas}\n\n`;
    
    if (fallidos > 0) {
        mensajeResultado += `⚠️ Errores detectados:\n`;
        erroresDetallados.forEach(err => {
            mensajeResultado += `   • ${err}\n`;
        });
        mostrarAlerta(mensajeResultado, 'warning');
    } else {
        mensajeResultado += `🎉 Todos los arriendos fueron registrados correctamente`;
        mostrarAlerta(mensajeResultado, 'success');
    }
    
    // Limpiar formulario si todo fue exitoso
    if (fallidos === 0) {
        setTimeout(() => {
            limpiarFormulario();
        }, 3000);
    }
}

// ============================================
// LIMPIAR FORMULARIO
// ============================================
function limpiarFormulario() {
    if (herramientasSeleccionadas.size > 0) {
        if (!confirm('¿Seguro que deseas limpiar todo? Se perderán los datos ingresados.')) {
            return;
        }
    }
    
    document.getElementById('formArriendoMasivo').reset();
    herramientasSeleccionadas.clear();
    
    // Resetear checkboxes
    document.querySelectorAll('.herramienta-checkbox').forEach(cb => {
        cb.checked = false;
    });
    
    document.querySelectorAll('.herramienta-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    actualizarResumenSeleccionadas();
    establecerFechaActual();
    generarIdArriendo();
    cargarHerramientasDisponibles();
    
    // Resetear tipo
    document.getElementById('tipoMensual').checked = true;
    manejarCambioTipo();
}

// ============================================
// FORMATEAR VALOR
// ============================================
function formatearValor(valor) {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
}

// ============================================
// MOSTRAR/OCULTAR LOADING
// ============================================
function mostrarLoading(mostrar) {
    const loading = document.getElementById('loading');
    if (mostrar) {
        loading.classList.add('active');
    } else {
        loading.classList.remove('active');
    }
}

// ============================================
// MOSTRAR ALERTA
// ============================================
function mostrarAlerta(mensaje, tipo) {
    let alertContainer = document.getElementById('alertContainer');
    
    if (!alertContainer) {
        alertContainer = document.createElement('div');
        alertContainer.id = 'alertContainer';
        alertContainer.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 10000; max-width: 500px;';
        document.body.appendChild(alertContainer);
    }
    
    const colorMap = {
        'success': '#28a745',
        'error': '#dc3545',
        'warning': '#ffc107',
        'info': '#17a2b8'
    };
    
    const iconMap = {
        'success': '✅',
        'error': '❌',
        'warning': '⚠️',
        'info': 'ℹ️'
    };
    
    const alerta = document.createElement('div');
    alerta.style.cssText = `
        background: ${colorMap[tipo] || '#17a2b8'};
        color: ${tipo === 'warning' ? '#000' : 'white'};
        padding: 20px;
        border-radius: 10px;
        margin-bottom: 10px;
        box-shadow: 0 4px 10px rgba(0,0,0,0.3);
        display: flex;
        align-items: start;
        gap: 15px;
        animation: slideIn 0.3s ease;
        white-space: pre-line;
        max-height: 400px;
        overflow-y: auto;
    `;
    
    alerta.innerHTML = `
        <span style="font-size: 24px; font-weight: bold; flex-shrink: 0;">${iconMap[tipo] || 'ℹ️'}</span>
        <div style="flex: 1;">
            <div style="font-weight: bold; margin-bottom: 8px;">
                ${tipo === 'success' ? 'ÉXITO' : tipo === 'error' ? 'ERROR' : tipo === 'warning' ? 'ADVERTENCIA' : 'INFORMACIÓN'}
            </div>
            <div style="font-size: 0.95em; line-height: 1.5;">${mensaje}</div>
        </div>
    `;
    
    alertContainer.appendChild(alerta);
    
    setTimeout(() => {
        alerta.style.animation = 'fadeOut 0.3s ease';
        setTimeout(() => alerta.remove(), 300);
    }, tipo === 'success' || tipo === 'warning' ? 6000 : 4000);
}

// CSS para animaciones
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes fadeOut {
        from {
            opacity: 1;
        }
        to {
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);