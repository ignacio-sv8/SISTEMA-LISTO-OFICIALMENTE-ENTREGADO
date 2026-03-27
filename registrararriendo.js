// registrararriendo.js - Funciones Corregidas y Mejoradas
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let herramientaSeleccionada = null;
let herramientasDisponibles = [];
let imagenGuiaBase64 = null;
let empresas = [];
let modoEdicionManual = {
    nombre: false,
    rut: false
};

// ============================================
// FUNCIÓN 1: Inicialización mejorada
// ============================================
window.onload = async function() {
    try {
        await generarIdArriendo();
        await cargarHerramientasDisponibles();
        await cargarEmpresas();
        verificarHerramientaPreseleccionada();
        configurarEventListeners();
        actualizarPreviewValor();
    } catch (error) {
        console.error('Error en inicialización:', error);
        mostrarAlerta('Error al inicializar la aplicación', 'error');
    }
};

// ============================================
// FUNCIÓN 2: Configurar event listeners MEJORADA
// ============================================
function configurarEventListeners() {
    // Listener para cambio de valor
    const valorInput = document.getElementById('valorArriendo');
    if (valorInput) {
        valorInput.addEventListener('input', actualizarPreviewValor);
    }
    
    // Listener para cambio de tipo de arriendo
    const radioButtons = document.querySelectorAll('input[name="tipoArriendo"]');
    radioButtons.forEach(radio => {
        radio.addEventListener('change', actualizarPreviewValor);
    });
    
    // Listener para cambio de fechas
    const fechaInicio = document.getElementById('fechaInicio');
    const fechaTermino = document.getElementById('fechaTermino');
    if (fechaInicio) {
        fechaInicio.addEventListener('change', actualizarPreviewValor);
    }
    if (fechaTermino) {
        fechaTermino.addEventListener('change', actualizarPreviewValor);
    }
    
    // Listener para imagen
    const inputImagen = document.getElementById('fotoGuia');
    if (inputImagen) {
        inputImagen.addEventListener('change', function(e) {
            previewImage(this, 'previewGuia');
        });
    }
}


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
// TOGGLE INPUT MANUAL (para editar manualmente)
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
// ABRIR MODAL PARA AGREGAR EMPRESA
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
// FUNCIÓN 3: Generar ID de arriendo
// ============================================
async function generarIdArriendo() {
    try {
        const { data: arriendos, error } = await supabaseClient
            .from('arriendos')
            .select('id')
            .order('id', { ascending: false })
            .limit(1);

        if (error) {
            console.error('Error getting last arriendo:', error);
            throw error;
        }

        const ultimoId = arriendos && arriendos.length > 0 ? arriendos[0].id : 0;
        const nuevoId = 'ARR' + String(ultimoId + 1).padStart(4, '0');
        document.getElementById('idArriendo').value = nuevoId;
    } catch (error) {
        console.error('Error generating ID:', error);
        const fallbackId = 'ARR' + Date.now().toString().slice(-4);
        document.getElementById('idArriendo').value = fallbackId;
    }
}

// ============================================
// FUNCIÓN 4: Cargar herramientas disponibles
// ============================================
async function cargarHerramientasDisponibles() {
    try {
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .eq('estado', 'Disponible')
            .order('nombre');

        if (error) {
            console.error('Error loading tools:', error);
            mostrarAlerta('Error al cargar herramientas disponibles', 'error');
            return;
        }

        herramientasDisponibles = herramientas || [];
        
        const select = document.getElementById('herramientaSelect');
        if (select) {
            select.innerHTML = '<option value="">-- Seleccione una herramienta --</option>';
            
            herramientasDisponibles.forEach((h, index) => {
                const option = document.createElement('option');
                option.value = index;
                option.textContent = `${h.id_maquina} - ${h.nombre} - ${h.marca} ${h.modelo} (Serie: ${h.serie})`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Unexpected error loading tools:', error);
        mostrarAlerta('Error inesperado al cargar herramientas', 'error');
    }
}

// ============================================
// FUNCIÓN 5: Verificar herramienta preseleccionada
// ============================================
function verificarHerramientaPreseleccionada() {
    const herramientaPreseleccionada = sessionStorage.getItem('herramientaArriendo');
    
    if (herramientaPreseleccionada) {
        herramientaSeleccionada = JSON.parse(herramientaPreseleccionada);
        mostrarHerramientaSeleccionada();
        sessionStorage.removeItem('herramientaArriendo');
    } else {
        const seleccionDiv = document.getElementById('seleccionHerramienta');
        const containerDiv = document.getElementById('herramientaContainer');
        
        if (seleccionDiv) seleccionDiv.style.display = 'block';
        if (containerDiv) containerDiv.style.display = 'none';
    }
}

// ============================================
// FUNCIÓN 6: Mostrar info de herramienta
// ============================================
function mostrarInfoHerramienta() {
    const selectIndex = document.getElementById('herramientaSelect').value;
    if (selectIndex !== '') {
        herramientaSeleccionada = herramientasDisponibles[selectIndex];
        mostrarHerramientaSeleccionada();
    }
}

// ============================================
// FUNCIÓN 7: Mostrar herramienta seleccionada
// ============================================
function mostrarHerramientaSeleccionada() {
    if (!herramientaSeleccionada) return;

    const container = document.getElementById('herramientaContainer');
    const info = document.getElementById('herramientaInfo');
    const seleccion = document.getElementById('seleccionHerramienta');

    if (info) {
        info.innerHTML = `
            <div><strong>ID Máquina:</strong> ${herramientaSeleccionada.id_maquina || herramientaSeleccionada.id}</div>
            <div><strong>Nombre:</strong> ${herramientaSeleccionada.nombre}</div>
            <div><strong>Serie:</strong> ${herramientaSeleccionada.serie}</div>
            <div><strong>Marca:</strong> ${herramientaSeleccionada.marca}</div>
            <div><strong>Modelo:</strong> ${herramientaSeleccionada.modelo}</div>
            <div><strong>Tipo:</strong> ${herramientaSeleccionada.tipo}</div>
            <div><strong>Categoría:</strong> ${herramientaSeleccionada.categoria}</div>
            <div><strong>Peso:</strong> ${herramientaSeleccionada.peso} kg</div>
        `;
    }

    if (container) container.style.display = 'block';
    if (seleccion) seleccion.style.display = 'none';
}

// ============================================
// FUNCIÓN 8: Cambiar herramienta
// ============================================
function cambiarHerramienta() {
    const container = document.getElementById('herramientaContainer');
    const seleccion = document.getElementById('seleccionHerramienta');
    
    if (container) container.style.display = 'none';
    if (seleccion) seleccion.style.display = 'block';
    
    herramientaSeleccionada = null;
    const select = document.getElementById('herramientaSelect');
    if (select) select.value = '';
}

// ============================================
// FUNCIÓN 9: Preview de imagen MEJORADA
// ============================================
async function previewImage(input, previewId) {
    const preview = document.getElementById(previewId);
    const file = input.files[0];
    
    if (!file) {
        imagenGuiaBase64 = null;
        if (preview) preview.style.display = 'none';
        return;
    }
    
    // Validar tipo de archivo
    if (!file.type.startsWith('image/')) {
        mostrarAlerta('Por favor seleccione un archivo de imagen válido', 'error');
        input.value = '';
        return;
    }
    
    // Validar tamaño (máximo 5MB)
    if (file.size > 5 * 1024 * 1024) {
        mostrarAlerta('La imagen no debe superar 5MB', 'error');
        input.value = '';
        return;
    }
    
    try {
        imagenGuiaBase64 = await convertirImagenABase64(file);
        if (preview) {
            preview.src = imagenGuiaBase64;
            preview.style.display = 'block';
        }
    } catch (error) {
        console.error('Error al procesar imagen:', error);
        mostrarAlerta('Error al procesar la imagen', 'error');
    }
}

// ============================================
// FUNCIÓN 10: Convertir imagen a Base64
// ============================================
function convertirImagenABase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
}

// ============================================
// FUNCIÓN 11: Actualizar preview del valor MEJORADA
// ============================================
function actualizarPreviewValor() {
    const valorInput = document.getElementById('valorArriendo');
    const tipoArriendoRadio = document.querySelector('input[name="tipoArriendo"]:checked');
    const previewDiv = document.getElementById('valorPreview');
    const fechaInicio = document.getElementById('fechaInicio');
    const fechaTermino = document.getElementById('fechaTermino');
    
    if (!valorInput || !tipoArriendoRadio || !previewDiv) return;
    
    const valor = parseFloat(valorInput.value);
    const tipoArriendo = tipoArriendoRadio.value;
    
    if (!valor || valor <= 0) {
        previewDiv.innerHTML = '';
        return;
    }
    
    if (tipoArriendo === 'mensual') {
        // Para MENSUAL: solo mostrar el valor mensual
        const valorFormateado = formatearValor(valor);
        previewDiv.innerHTML = `
            <div style="margin-top: 8px; padding: 12px; background: #e7f9e7; border-left: 4px solid #28a745; border-radius: 6px;">
                <div style="font-size: 14px; color: #155724; font-weight: bold;">
                    💰 Valor Mensual: ${valorFormateado}
                </div>
            </div>
        `;
    } else {
        // Para DIARIO: calcular días y total
        if (fechaInicio.value && fechaTermino.value) {
            const inicio = new Date(fechaInicio.value);
            const termino = new Date(fechaTermino.value);
            
            if (termino < inicio) {
                previewDiv.innerHTML = `
                    <div style="margin-top: 8px; padding: 12px; background: #fff3cd; border-left: 4px solid #ffc107; border-radius: 6px;">
                        <div style="font-size: 14px; color: #856404;">
                            ⚠️ La fecha término debe ser posterior a la fecha inicio
                        </div>
                    </div>
                `;
                return;
            }
            
            const dias = Math.ceil((termino - inicio) / (1000 * 60 * 60 * 24)) + 1; // +1 para incluir ambos días
            const totalAproximado = valor * dias;
            const valorDiarioFormateado = formatearValor(valor);
            const totalFormateado = formatearValor(totalAproximado);
            
            previewDiv.innerHTML = `
                <div style="margin-top: 8px; padding: 12px; background: #e7f3ff; border-left: 4px solid #007bff; border-radius: 6px;">
                    <div style="font-size: 14px; color: #004085; margin-bottom: 6px;">
                        <strong>📅 Período:</strong> ${dias} día${dias !== 1 ? 's' : ''}
                    </div>
                    <div style="font-size: 13px; color: #495057; margin-bottom: 6px;">
                        <strong>Valor diario:</strong> ${valorDiarioFormateado}
                    </div>
                    <div style="font-size: 16px; color: #28a745; font-weight: bold; padding-top: 8px; border-top: 1px solid #bee5eb;">
                        💰 Total Aproximado: ${totalFormateado}
                    </div>
                    <div style="font-size: 11px; color: #6c757d; margin-top: 4px; font-style: italic;">
                        * Cálculo: ${dias} días × ${valorDiarioFormateado}
                    </div>
                </div>
            `;
        } else {
            // Si falta alguna fecha
            const valorDiarioFormateado = formatearValor(valor);
            previewDiv.innerHTML = `
                <div style="margin-top: 8px; padding: 12px; background: #fff3cd; border-left: 4px solid #ffc107; border-radius: 6px;">
                    <div style="font-size: 14px; color: #856404; margin-bottom: 6px;">
                        <strong>Valor diario:</strong> ${valorDiarioFormateado}
                    </div>
                    <div style="font-size: 13px; color: #856404;">
                        ℹ️ Selecciona fecha inicio y término para ver el total
                    </div>
                </div>
            `;
        }
    }
}

// ============================================
// FUNCIÓN 12: Formatear valor como moneda
// ============================================
function formatearValor(valor) {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
}

// ============================================
// FUNCIÓN 13: Validar formulario MEJORADA
// ============================================
function validarFormulario() {
    const errores = [];
    
    // Validar herramienta
    if (!herramientaSeleccionada) {
        errores.push('Debe seleccionar una herramienta');
    }
    
    // Validar campos obligatorios
    const nombreEmpresa = document.getElementById('nombreEmpresa').value.trim();
    const rutEmpresa = document.getElementById('rutEmpresa').value.trim();
    const fechaInicio = document.getElementById('fechaInicio').value;
    const fechaTermino = document.getElementById('fechaTermino').value;
    const responsableEntrega = document.getElementById('responsableEntrega').value.trim();
    const direccionEntrega = document.getElementById('direccionEntrega').value.trim();
    const administrador = document.getElementById('administrador').value.trim();
    const valorArriendo = parseFloat(document.getElementById('valorArriendo').value);
    const numeroGuia = document.getElementById('numeroGuia').value.trim();
    const tipoArriendoRadio = document.querySelector('input[name="tipoArriendo"]:checked');
    const tipoArriendo = tipoArriendoRadio ? tipoArriendoRadio.value : 'mensual';
    
    if (!nombreEmpresa) errores.push('Debe ingresar el nombre de la empresa');
    if (!rutEmpresa) errores.push('Debe ingresar el RUT de la empresa');
    if (!fechaInicio) errores.push('Debe ingresar la fecha de inicio');
    if (!responsableEntrega) errores.push('Debe ingresar el responsable de entrega');
    if (!direccionEntrega) errores.push('Debe ingresar la dirección de entrega');
    if (!administrador) errores.push('Debe ingresar el nombre del administrador responsable');
    if (!numeroGuia) errores.push('Debe ingresar el número de guía');
    
    // Validar valor de arriendo
    if (!valorArriendo || valorArriendo <= 0) {
        errores.push('Debe ingresar un valor de arriendo válido');
    }
    
    // Validar fechas
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const inicio = new Date(fechaInicio);
    
    if (inicio > hoy) {
        errores.push('La fecha de inicio no puede ser futura');
    }
    
    // Validar fecha término solo para arriendo DIARIO
    if (tipoArriendo === 'diario') {
        if (!fechaTermino) {
            errores.push('Debe ingresar la fecha término para arriendo diario');
        } else {
            const termino = new Date(fechaTermino);
            if (termino < inicio) {
                errores.push('La fecha término debe ser posterior a la fecha inicio');
            }
        }
    }
    
    return errores;
}

// ============================================
// FUNCIÓN 14: Registrar arriendo MEJORADA con días
// ============================================
async function registrarArriendo() {
    // Validar formulario
    const errores = validarFormulario();
    if (errores.length > 0) {
        mostrarAlerta(errores.join('\n'), 'error');
        return;
    }

    // Obtener datos del formulario
    const tipoArriendoRadio = document.querySelector('input[name="tipoArriendo"]:checked');
    const tipoArriendo = tipoArriendoRadio ? tipoArriendoRadio.value : 'mensual';
    const valorArriendo = parseFloat(document.getElementById('valorArriendo').value);
    const administrador = document.getElementById('administrador').value.trim();
    const fechaInicio = document.getElementById('fechaInicio').value;
    const fechaTermino = document.getElementById('fechaTermino').value;
    
    // Calcular días totales y valor total para arriendo diario
    let diasTotales = 0;
    let valorTotal = valorArriendo;
    let mensajeConfirmacion = '';
    
    if (tipoArriendo === 'diario' && fechaTermino) {
        const inicio = new Date(fechaInicio);
        const termino = new Date(fechaTermino);
        diasTotales = Math.ceil((termino - inicio) / (1000 * 60 * 60 * 24)) + 1;
        valorTotal = valorArriendo * diasTotales;
        mensajeConfirmacion = `\nPeríodo: ${diasTotales} días\nTotal: ${formatearValor(valorTotal)}`;
    }

    // Confirmación final
    const confirmar = confirm(
        `¿Confirmar registro de arriendo?\n\n` +
        `Empresa: ${document.getElementById('nombreEmpresa').value}\n` +
        `Herramienta: ${herramientaSeleccionada.id_maquina}\n` +
        `Tipo: ${tipoArriendo.toUpperCase()}\n` +
        `Valor ${tipoArriendo === 'diario' ? 'diario' : 'mensual'}: ${formatearValor(valorArriendo)}` +
        mensajeConfirmacion +
        `\nAdministrador: ${administrador}`
    );
    
    if (!confirmar) return;

    try {
        // Preparar observaciones con información de días para arriendo diario
        let observaciones = `Entrega inicial de herramienta ID: ${herramientaSeleccionada.id_maquina} - `;
        
        if (tipoArriendo === 'diario') {
            observaciones += `Valor diario: ${formatearValor(valorArriendo)} - Período: ${diasTotales} días - Total: ${formatearValor(valorTotal)} - Admin: ${administrador}`;
        } else {
            observaciones += `Valor mensual: ${formatearValor(valorArriendo)} - Admin: ${administrador}`;
        }
        
        // Preparar datos del arriendo
        const arriendoData = {
            id_arriendo: document.getElementById('idArriendo').value,
            nombre_empresa: document.getElementById('nombreEmpresa').value.trim(),
            rut_empresa: document.getElementById('rutEmpresa').value.trim(),
            fecha_inicio: fechaInicio,
            fecha_termino_estimada: tipoArriendo === 'diario' ? fechaTermino : null,
            dias_totales: tipoArriendo === 'diario' ? diasTotales : null,
            responsable_entrega: document.getElementById('responsableEntrega').value.trim(),
            direccion_entrega: document.getElementById('direccionEntrega').value.trim(),
            administrador: administrador,
            valor_arriendo: valorArriendo,
            valor_total_estimado: tipoArriendo === 'diario' ? valorTotal : valorArriendo,
            tipo_arriendo: tipoArriendo,
            numero_guia_entrega: document.getElementById('numeroGuia').value.trim(),
            foto_guia_entrega: imagenGuiaBase64,
            herramienta_id: herramientaSeleccionada.id,
            herramienta_serie: herramientaSeleccionada.serie,
            herramienta_nombre: herramientaSeleccionada.nombre,
            herramienta_marca: herramientaSeleccionada.marca,
            herramienta_modelo: herramientaSeleccionada.modelo,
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

        if (arriendoError) {
            console.error('Error inserting arriendo:', arriendoError);
            mostrarAlerta('Error al registrar arriendo: ' + arriendoError.message, 'error');
            return;
        }

        // Agregar entrada al historial
        const historialData = {
            arriendo_id: arriendoInsertado.id,
            fecha: fechaInicio,
            tipo: 'Entrega Inicial',
            herramienta_id: herramientaSeleccionada.id,
            herramienta_serie: herramientaSeleccionada.serie,
            herramienta_nombre: herramientaSeleccionada.nombre,
            herramienta_marca: herramientaSeleccionada.marca,
            herramienta_modelo: herramientaSeleccionada.modelo,
            numero_guia: document.getElementById('numeroGuia').value.trim(),
            foto_guia: imagenGuiaBase64,
            valor_arriendo: valorArriendo,
            observaciones: observaciones,
            creado_en: new Date().toISOString()
        };

        const { error: historialError } = await supabaseClient
            .from('historial_arriendos')
            .insert(historialData);

        if (historialError) {
            console.warn('No se pudo agregar al historial:', historialError);
        }

        // Actualizar estado de la herramienta
        const { error: updateError } = await supabaseClient
            .from('herramientas')
            .update({ 
                estado: 'Arriendo',
                actualizado_en: new Date().toISOString()
            })
            .eq('id', herramientaSeleccionada.id);

        if (updateError) {
            console.error('Error updating tool status:', updateError);
            mostrarAlerta('Arriendo registrado pero error al actualizar herramienta', 'warning');
        }

        let mensajeExito = `Arriendo ${tipoArriendo} registrado exitosamente\n`;
        
        if (tipoArriendo === 'diario') {
            mensajeExito += `Valor diario: ${formatearValor(valorArriendo)}\n`;
            mensajeExito += `Período: ${diasTotales} días\n`;
            mensajeExito += `Total estimado: ${formatearValor(valorTotal)}\n`;
        } else {
            mensajeExito += `Valor mensual: ${formatearValor(valorArriendo)}\n`;
        }
        
        mensajeExito += `Administrador: ${administrador}`;
        
        mostrarAlerta(mensajeExito, 'success');
        
        setTimeout(() => {
            limpiarFormulario();
        }, 3000);

    } catch (error) {
        console.error('Unexpected error:', error);
        mostrarAlerta('Error inesperado al registrar arriendo: ' + error.message, 'error');
    }
}

// ============================================
// FUNCIÓN 15: Limpiar formulario MEJORADA
// ============================================
function limpiarFormulario() {
    const form = document.getElementById('formArriendo');
    if (form) form.reset();
    
    // Resetear tipo de arriendo a mensual
    const radioMensual = document.getElementById('tipoMensual');
    if (radioMensual) radioMensual.checked = true;
    
    // Limpiar variables
    herramientaSeleccionada = null;
    imagenGuiaBase64 = null;
    
    // Limpiar UI
    const previewGuia = document.getElementById('previewGuia');
    const valorPreview = document.getElementById('valorPreview');
    const herramientaContainer = document.getElementById('herramientaContainer');
    const seleccionHerramienta = document.getElementById('seleccionHerramienta');
    
    if (previewGuia) previewGuia.style.display = 'none';
    if (valorPreview) valorPreview.innerHTML = '';
    if (herramientaContainer) herramientaContainer.style.display = 'none';
    if (seleccionHerramienta) seleccionHerramienta.style.display = 'block';
    
    // Regenerar ID
    generarIdArriendo();
    cargarHerramientasDisponibles();
}

// ============================================
// FUNCIÓN 16: Mostrar alerta
// ============================================
function mostrarAlerta(mensaje, tipo) {
    let alertContainer = document.getElementById('alertContainer');
    
    if (!alertContainer) {
        alertContainer = document.createElement('div');
        alertContainer.id = 'alertContainer';
        alertContainer.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 400px;';
        document.body.appendChild(alertContainer);
    }
    
    const colorMap = {
        'success': '#28a745',
        'error': '#dc3545',
        'warning': '#ffc107',
        'info': '#17a2b8'
    };
    
    const iconMap = {
        'success': '✔',
        'error': '✕',
        'warning': '⚠',
        'info': 'ℹ'
    };
    
    const alerta = document.createElement('div');
    alerta.style.cssText = `
        background: ${colorMap[tipo] || '#17a2b8'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        margin-bottom: 10px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.2);
        display: flex;
        align-items: center;
        gap: 10px;
        animation: slideIn 0.3s ease;
        white-space: pre-line;
    `;
    
    alerta.innerHTML = `
        <span style="font-size: 20px; font-weight: bold;">${iconMap[tipo] || 'ℹ'}</span>
        <span>${mensaje}</span>
    `;
    
    alertContainer.appendChild(alerta);
    
    setTimeout(() => {
        alerta.style.animation = 'fadeOut 0.3s ease';
        setTimeout(() => alerta.remove(), 300);
    }, 4000);
}

// ============================================
// CSS para animaciones (agregar al HTML)
// ============================================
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