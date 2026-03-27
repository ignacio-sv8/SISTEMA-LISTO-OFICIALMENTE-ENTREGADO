// arriendo_supabase.js - Sistema de arriendos con Supabase
// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

// Inicializar cliente de Supabase
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let arriendos = [];
let herramientasDisponibles = [];

// FUNCIÓN 1: Inicialización mejorada
// ============================================
window.onload = async function() {
    console.log('Iniciando aplicación...');
    try {
        cerrarTodosLosModales();
        await Promise.all([
            cargarArriendos(),
            cargarHerramientasDisponibles(),
            cargarArriendosCompletados()
        ]);
        configurarEventListeners();
        console.log('Aplicación cargada correctamente');
    } catch (error) {
        console.error('Error en window.onload:', error);
        mostrarAlerta('Error al cargar la aplicación', 'error');
    }
};

// FUNCIÓN 3: Configurar event listeners
// ============================================
function configurarEventListeners() {
    // Cerrar modal al hacer clic fuera
    window.addEventListener('click', function(event) {
        const modales = ['modalEditar', 'modalCambiar', 'modalCompletar'];
        modales.forEach(modalId => {
            const modal = document.getElementById(modalId);
            if (modal && event.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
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

function formatearValorConTipo(valor, tipo) {
    if (!valor) return 'No especificado';
    const valorFormateado = new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
    const tipoTexto = tipo === 'diario' ? '/día' : '/mes';
    return `${valorFormateado}${tipoTexto}`;
}

function formatearValor(valor) {
    if (!valor) return 'No especificado';
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
}
// FUNCIÓN 4: Cargar arriendos mejorada
// ============================================
// CÓDIGO DE DEBUG - Agregar en arriendo.js
// Reemplaza tu función cargarArriendos() actual
// ============================================

async function cargarArriendos() {
    try {
        console.log('🔄 Cargando arriendos...');
        
        const { data: arriendosData, error } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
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
            .eq('estado', 'Activo')
            .order('creado_en', { ascending: false });

        if (error) {
            console.error('❌ Error loading arriendos:', error);
            mostrarAlerta('Error al cargar arriendos: ' + error.message, 'error');
            return;
        }

        arriendos = arriendosData || [];
        
        // 🔍 DEBUG: Mostrar información detallada de cada arriendo
        console.log('✅ Total de arriendos cargados:', arriendos.length);
        
        arriendos.forEach((arriendo, index) => {
            console.log(`\n📋 ARRIENDO ${index + 1}:`, arriendo.id_arriendo);
            console.log('   - ID:', arriendo.id);
            console.log('   - Empresa:', arriendo.nombre_empresa);
            console.log('   - Tipo:', arriendo.tipo_arriendo);
            console.log('   - fecha_termino_estimada:', arriendo.fecha_termino_estimada);
            console.log('   - dias_totales:', arriendo.dias_totales);
            console.log('   - valor_total_estimado:', arriendo.valor_total_estimado);
            console.log('   - Campos disponibles:', Object.keys(arriendo));
        });
        
        mostrarArriendosActivos();
    } catch (error) {
        console.error('❌ Unexpected error in cargarArriendos:', error);
        mostrarAlerta('Error inesperado al cargar arriendos', 'error');
    }
}

// 8. Event listener para cerrar modales al hacer clic fuera
document.addEventListener('DOMContentLoaded', function() {
    // Cerrar modal al hacer clic fuera
    window.addEventListener('click', function(event) {
        const modales = ['modalEditar', 'modalCambiar', 'modalCompletar'];
        modales.forEach(modalId => {
            const modal = document.getElementById(modalId);
            if (modal && event.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
});

// ============================================
// ============================================
// FUNCIÓN COMPLETA Y CORREGIDA: mostrarArriendosActivos
// ============================================
async function mostrarArriendosActivos() {
    const container = document.getElementById('arriendosContainer');
    if (!container) return;
    
    if (arriendos.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 40px; color: #666;">No hay arriendos activos</div>';
        return;
    }
    
    container.innerHTML = '';
    
    // Obtener todas las series de herramientas
    const todasLasSeries = new Set();
    arriendos.forEach(arriendo => {
        todasLasSeries.add(arriendo.herramienta_serie);
        if (arriendo.historial_arriendos) {
            arriendo.historial_arriendos.forEach(h => todasLasSeries.add(h.herramienta_serie));
        }
    });
    
    // Consulta única para todas las herramientas
    const { data: herramientasData } = await supabaseClient
        .from('herramientas')
        .select('serie, id_maquina, imagen')
        .in('serie', Array.from(todasLasSeries));
    
    const mapaHerramientas = new Map();
    if (herramientasData) {
        herramientasData.forEach(h => {
            mapaHerramientas.set(h.serie, {
                id_maquina: h.id_maquina,
                imagen: h.imagen
            });
        });
    }
    
    // Fecha actual para comparar
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    // Renderizar cada arriendo
    for (const arriendo of arriendos) {
        try {
            const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
                ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
                : {
                    herramienta_nombre: arriendo.herramienta_nombre,
                    herramienta_marca: arriendo.herramienta_marca,
                    herramienta_modelo: arriendo.herramienta_modelo,
                    herramienta_serie: arriendo.herramienta_serie
                };
            
            const infoHerramienta = mapaHerramientas.get(herramientaActual.herramienta_serie) || {};
            const idMaquina = infoHerramienta.id_maquina || 'N/A';
            const imagenHerramienta = infoHerramienta.imagen || null;
            
            const tieneHistorial = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0;
            
            // ✅ CALCULAR ESTADO DE VENCIMIENTO
            let estadoVencimiento = '';
            let colorVencimiento = '#28a745';
            let iconoVencimiento = '✅';
            let mensajeVencimiento = 'EN TIEMPO';
            
            // Buscar fecha de término estimada
            const fechaEstimadaCampo = arriendo.fecha_termino_estimada || arriendo.fechaTermino || arriendo.fecha_termino;
            
            console.log('🔍 Verificando arriendo:', arriendo.id_arriendo);
            console.log('   - fecha_termino_estimada:', arriendo.fecha_termino_estimada);
            console.log('   - tipo_arriendo:', arriendo.tipo_arriendo);
            console.log('   - dias_totales:', arriendo.dias_totales);
            
            if (fechaEstimadaCampo) {
                const fechaEstimada = new Date(fechaEstimadaCampo);
                fechaEstimada.setHours(0, 0, 0, 0);
                
                const diasDiferencia = Math.floor((fechaEstimada - hoy) / (1000 * 60 * 60 * 24));
                
                console.log('   - Días diferencia:', diasDiferencia);
                
                if (diasDiferencia < 0) {
                    colorVencimiento = '#dc3545';
                    iconoVencimiento = '🚨';
                    mensajeVencimiento = `VENCIDO (${Math.abs(diasDiferencia)} días)`;
                } else if (diasDiferencia <= 3) {
                    colorVencimiento = '#ffc107';
                    iconoVencimiento = '⚠️';
                    mensajeVencimiento = `POR VENCER (${diasDiferencia} días)`;
                } else if (diasDiferencia <= 7) {
                    colorVencimiento = '#17a2b8';
                    iconoVencimiento = '📅';
                    mensajeVencimiento = `${diasDiferencia} días restantes`;
                } else {
                    colorVencimiento = '#28a745';
                    iconoVencimiento = '✅';
                    mensajeVencimiento = `${diasDiferencia} días restantes`;
                }
                
                estadoVencimiento = `
                    <span style="background: ${colorVencimiento}; color: white; padding: 6px 15px; border-radius: 20px; font-weight: bold; font-size: 0.85em; margin-left: 10px; display: inline-flex; align-items: center; gap: 5px; animation: ${diasDiferencia < 0 ? 'pulsar 1.5s infinite' : 'none'};">
                        ${iconoVencimiento} ${mensajeVencimiento}
                    </span>
                `;
            } else if (arriendo.tipo_arriendo === 'diario') {
                estadoVencimiento = `
                    <span style="background: #6c757d; color: white; padding: 6px 15px; border-radius: 20px; font-weight: bold; font-size: 0.85em; margin-left: 10px; display: inline-flex; align-items: center; gap: 5px;">
                        ⚠️ Sin fecha término
                    </span>
                `;
            }
            
            const card = document.createElement('div');
            card.style.cssText = `
                background: white; 
                border-radius: 12px; 
                padding: 25px; 
                margin-bottom: 25px; 
                box-shadow: 0 4px 8px rgba(0,0,0,0.1);
                border-left: 5px solid ${fechaEstimadaCampo && new Date(fechaEstimadaCampo) < hoy ? '#dc3545' : '#007bff'};
            `;
            
            card.innerHTML = `
                <!-- ENCABEZADO CON ALERTAS -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 2px solid #e9ecef; padding-bottom: 15px; flex-wrap: wrap; gap: 10px;">
                    <h3 style="margin: 0; color: #007bff; font-size: 1.5em;">
                        ${arriendo.id_arriendo}
                    </h3>
                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        <span style="background: #28a745; color: white; padding: 6px 15px; border-radius: 20px; font-weight: bold; font-size: 0.9em;">
                            ACTIVO
                        </span>
                        ${estadoVencimiento}
                    </div>
                </div>
                
                <!-- INFORMACIÓN DEL ARRIENDO -->
                <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                    <h4 style="margin: 0 0 15px 0; color: #495057; border-bottom: 2px solid #dee2e6; padding-bottom: 8px;">
                        Información del Cliente
                    </h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px;">
                        <div><strong>Empresa:</strong> ${arriendo.nombre_empresa}</div>
                        <div><strong>RUT:</strong> ${arriendo.rut_empresa}</div>
                        <div><strong>Administrador:</strong> ${arriendo.administrador || 'No asignado'}</div>
                        <div><strong>Responsable:</strong> ${arriendo.responsable_entrega}</div>
                        <div><strong>Fecha Inicio:</strong> ${formatearFecha(arriendo.fecha_inicio)}</div>
                        <div><strong>Valor:</strong> <span style="color: #28a745; font-weight: bold;">${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</span></div>
                    </div>
                    
                    ${fechaEstimadaCampo ? `
                        <div style="margin-top: 15px; padding: 15px; background: ${new Date(fechaEstimadaCampo) < hoy ? '#fff5f5' : '#f0f8ff'}; border-radius: 8px; border-left: 4px solid ${new Date(fechaEstimadaCampo) < hoy ? '#dc3545' : '#2196f3'};">
                            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                                <div style="flex: 1; min-width: 200px;">
                                    <strong style="color: ${new Date(fechaEstimadaCampo) < hoy ? '#dc3545' : '#1976d2'}; font-size: 1.05em;">📅 Fecha Término Estimada:</strong>
                                    <span style="font-size: 1.15em; margin-left: 10px; font-weight: bold; color: ${new Date(fechaEstimadaCampo) < hoy ? '#dc3545' : '#1976d2'};">${formatearFecha(fechaEstimadaCampo)}</span>
                                </div>
                                ${arriendo.dias_totales ? `
                                    <div style="background: white; padding: 8px 15px; border-radius: 6px; border: 1px solid #dee2e6;">
                                        <strong style="color: #495057;">Período:</strong>
                                        <span style="color: #007bff; font-weight: bold;">${arriendo.dias_totales} días</span>
                                    </div>
                                ` : ''}
                                ${arriendo.valor_total_estimado && arriendo.tipo_arriendo === 'diario' ? `
                                    <div style="background: white; padding: 8px 15px; border-radius: 6px; border: 1px solid #dee2e6;">
                                        <strong style="color: #495057;">Total Estimado:</strong>
                                        <span style="color: #28a745; font-weight: bold;">${formatearValor(arriendo.valor_total_estimado)}</span>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    ` : arriendo.tipo_arriendo === 'diario' ? `
                        <div style="margin-top: 15px; padding: 12px; background: #fff3cd; border-radius: 6px; border-left: 4px solid #ffc107;">
                            <small style="color: #856404;">
                                ⚠️ <strong>Arriendo Diario sin fecha de término</strong> - Se recomienda establecer una fecha para mejor seguimiento
                            </small>
                        </div>
                    ` : ''}
                    
                    <div style="margin-top: 12px;">
                        <strong>Dirección:</strong> ${arriendo.direccion_entrega}
                    </div>
                </div>
                
                <!-- HERRAMIENTA ACTUAL CON GUÍA INICIAL -->
                <div style="background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%); padding: 20px; border-radius: 8px; margin-bottom: 20px; border: 2px solid #2196f3;">
                    <h4 style="margin: 0 0 15px 0; color: #1976d2;">
                        Herramienta Actual en Arriendo
                    </h4>
                    
                    <div style="display: grid; grid-template-columns: ${imagenHerramienta ? 'auto 1fr' : '1fr'}; gap: 20px; align-items: start; margin-bottom: 15px;">
                        ${imagenHerramienta ? `
                            <img src="${imagenHerramienta}" 
                                 alt="Herramienta" 
                                 style="width: 120px; height: 120px; object-fit: cover; border-radius: 8px; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">
                        ` : ''}
                        <div>
                            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px;">
                                <div><strong>ID Máquina:</strong> <span style="background: #fff; padding: 4px 8px; border-radius: 4px; font-weight: bold; color: #1976d2;">${idMaquina}</span></div>
                                <div><strong>Nombre:</strong> ${herramientaActual.herramienta_nombre}</div>
                                <div><strong>Marca:</strong> ${herramientaActual.herramienta_marca}</div>
                                <div><strong>Modelo:</strong> ${herramientaActual.herramienta_modelo}</div>
                                <div><strong>Serie:</strong> <code style="background: #fff; padding: 2px 6px; border-radius: 3px;">${herramientaActual.herramienta_serie}</code></div>
                            </div>
                        </div>
                    </div>
                    
                    ${arriendo.foto_guia_entrega ? `
                        <div style="background: white; padding: 15px; border-radius: 6px; border-left: 4px solid #2196f3;">
                            <strong style="display: block; margin-bottom: 10px; color: #1976d2;">Guía de Despacho Inicial:</strong>
                            <div style="display: flex; gap: 15px; align-items: center;">
                                <img src="${arriendo.foto_guia_entrega}" 
                                     alt="Guía Inicial" 
                                     style="max-width: 150px; border-radius: 6px; border: 2px solid #2196f3; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.2);"
                                     onclick="window.open('${arriendo.foto_guia_entrega}', '_blank')">
                                <div style="flex: 1;">
                                    <div><strong>Nº Guía:</strong> ${arriendo.numero_guia_entrega || 'N/A'}</div>
                                    <div style="font-size: 0.85em; color: #6c757d; margin-top: 5px;">
                                        <em>Click para ampliar</em>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ` : ''}
                </div>
                
                <!-- BOTÓN HISTORIAL COLAPSABLE -->
                ${tieneHistorial ? `
                    <div style="margin-bottom: 20px;">
                        <button id="toggleHistorial_${arriendo.id}" 
                                onclick="toggleHistorialArriendo(${arriendo.id})"
                                style="width: 100%; background: #fff3cd; color: #856404; padding: 15px; border: 2px solid #ffc107; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 1em; display: flex; align-items: center; justify-content: space-between; transition: all 0.3s;"
                                onmouseover="this.style.background='#ffc107'; this.style.color='white';"
                                onmouseout="this.style.background='#fff3cd'; this.style.color='#856404';">
                            <span>Historial de Cambios (${arriendo.historial_arriendos.length} eventos)</span>
                            <span id="arrow_${arriendo.id}" style="font-size: 1.2em; transition: transform 0.3s;">▶</span>
                        </button>
                        
                        <div id="historial_${arriendo.id}" style="display: none; margin-top: 15px; background: #fff3cd; padding: 20px; border-radius: 8px; border: 2px solid #ffc107;">
                            <h4 style="margin: 0 0 15px 0; color: #856404;">
                                Historial Completo
                            </h4>
                            <div id="historialContent_${arriendo.id}">
                                ${generarHTMLHistorial(arriendo.historial_arriendos, mapaHerramientas, arriendo.tipo_arriendo)}
                            </div>
                        </div>
                    </div>
                ` : ''}
                
                <!-- BOTONES DE ACCIÓN -->
                <div style="display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; padding-top: 15px; border-top: 2px solid #e9ecef;">
                    <button onclick="abrirModalEditar(${arriendo.id})" 
                            style="flex: 1; min-width: 120px; background: #007bff; color: white; padding: 12px 20px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; transition: all 0.3s;"
                            onmouseover="this.style.background='#0056b3'"
                            onmouseout="this.style.background='#007bff'">
                        Editar
                    </button>
                    <button onclick="abrirModalCambiar(${arriendo.id})" 
                            style="flex: 1; min-width: 120px; background: #ffc107; color: black; padding: 12px 20px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; transition: all 0.3s;"
                            onmouseover="this.style.background='#e0a800'"
                            onmouseout="this.style.background='#ffc107'">
                        Cambiar Herramienta
                    </button>
                    <button onclick="abrirModalCompletar(${arriendo.id})" 
                            style="flex: 1; min-width: 120px; background: #28a745; color: white; padding: 12px 20px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; transition: all 0.3s;"
                            onmouseover="this.style.background='#218838'"
                            onmouseout="this.style.background='#28a745'">
                        Completar
                    </button>
                </div>
            `;
            
            container.appendChild(card);
            
        } catch (error) {
            console.error('Error creando tarjeta:', error);
        }
    }
    
    // Agregar animación CSS para el efecto pulsar
    if (!document.getElementById('animacionPulsar')) {
        const style = document.createElement('style');
        style.id = 'animacionPulsar';
        style.textContent = `
            @keyframes pulsar {
                0%, 100% { 
                    transform: scale(1);
                    box-shadow: 0 0 0 0 rgba(220, 53, 69, 0.7);
                }
                50% { 
                    transform: scale(1.05);
                    box-shadow: 0 0 0 10px rgba(220, 53, 69, 0);
                }
            }
        `;
        document.head.appendChild(style);
    }
}

// FUNCIÓN PARA CARGAR HISTORIAL DETALLADO
async function cargarHistorialDetallado(arriendoId, contentDiv) {
    try {
        const arriendo = arriendos.find(a => a.id === arriendoId);
        if (!arriendo || !arriendo.historial_arriendos) return;
        
        const historialHTML = await Promise.all(arriendo.historial_arriendos.map(async (h, index) => {
            const { data: herramientaEvento } = await supabaseClient
                .from('herramientas')
                .select('id_maquina')
                .eq('serie', h.herramienta_serie)
                .single();
            
            const idMaquinaEvento = herramientaEvento?.id_maquina || 'N/A';
            
            const iconos = {
                'Entrega': '📦',
                'Cambio de Herramienta': '🔄',
                'Cambio': '🔄',
                'Devolución': '✅'
            };
            const icono = iconos[h.tipo] || '📌';
            
            const colores = {
                'Entrega': '#28a745',
                'Cambio de Herramienta': '#ffc107',
                'Cambio': '#ffc107',
                'Devolución': '#17a2b8'
            };
            const color = colores[h.tipo] || '#6c757d';
            
            return `
                <div style="position: relative; margin-bottom: ${index < arriendo.historial_arriendos.length - 1 ? '20px' : '0'}; padding-left: 30px;">
                    <div style="position: absolute; left: 0; top: 8px; width: 20px; height: 20px; border-radius: 50%; background: ${color}; border: 3px solid white; box-shadow: 0 0 0 2px ${color};"></div>
                    ${index < arriendo.historial_arriendos.length - 1 ? `
                        <div style="position: absolute; left: 9px; top: 28px; bottom: -20px; width: 2px; background: ${color};"></div>
                    ` : ''}
                    
                    <div style="background: white; padding: 15px; border-radius: 8px; border: 2px solid ${color}; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 10px;">
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <span style="font-size: 1.3em;">${icono}</span>
                                <strong style="color: ${color}; font-size: 1.1em;">${h.tipo}</strong>
                            </div>
                            <span style="background: ${color}; color: white; padding: 3px 10px; border-radius: 12px; font-size: 0.85em; font-weight: bold;">
                                ${formatearFecha(h.fecha)}
                            </span>
                        </div>
                        
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-top: 12px; padding: 12px; background: #f8f9fa; border-radius: 6px;">
                            <div><strong>ID Máquina:</strong> <span style="background: white; padding: 2px 8px; border-radius: 3px; font-weight: bold;">${idMaquinaEvento}</span></div>
                            <div><strong>Herramienta:</strong> ${h.herramienta_nombre}</div>
                            <div><strong>Marca/Modelo:</strong> ${h.herramienta_marca} ${h.herramienta_modelo}</div>
                            <div><strong>Serie:</strong> <code>${h.herramienta_serie}</code></div>
                            ${h.numero_guia ? `<div><strong>Nº Guía:</strong> ${h.numero_guia}</div>` : ''}
                        </div>
                        
                        ${h.observaciones && limpiarObservaciones(h.observaciones) !== 'N/A' ? `
                            <div style="margin-top: 10px; padding: 10px; background: #e9ecef; border-radius: 4px;">
                                <strong>Observaciones:</strong><br>
                                ${limpiarObservaciones(h.observaciones)}
                            </div>
                        ` : ''}
                        
                        ${h.foto_guia ? `
                            <div style="margin-top: 12px;">
                                <strong style="display: block; margin-bottom: 8px;">Guía de Despacho:</strong>
                                <img src="${h.foto_guia}" 
                                     alt="Guía" 
                                     style="max-width: 200px; border-radius: 6px; border: 2px solid ${color}; cursor: pointer;"
                                     onclick="window.open('${h.foto_guia}', '_blank')">
                                <div style="font-size: 0.85em; color: #6c757d; margin-top: 5px;">
                                    <em>Click para ampliar</em>
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;
        }));
        
        contentDiv.innerHTML = historialHTML.join('');
        
    } catch (error) {
        console.error('Error cargando historial:', error);
        contentDiv.innerHTML = '<div style="color: red; padding: 20px; text-align: center;">Error al cargar historial</div>';
    }
}
// FUNCIONES AUXILIARES
// ============================================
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

// FUNCIÓN 5: Cargar herramientas disponibles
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
            return;
        }

        herramientasDisponibles = herramientas || [];
    } catch (error) {
        console.error('Unexpected error loading tools:', error);
    }
}

// Función actualizada para mostrar las herramientas filtradas (con ID personalizado)
function mostrarHerramientasFiltradas(herramientasFiltradas) {
    const resultsContainer = document.getElementById('herramientas-results');
    resultsContainer.innerHTML = '';
    
    if (herramientasFiltradas.length === 0) {
        resultsContainer.innerHTML = '<div class="no-results">No se encontraron herramientas</div>';
        return;
    }
    
    herramientasFiltradas.forEach((herramienta, indexOriginal) => {
        // Buscar el índice original en el array completo
        const originalIndex = herramientasDisponibles.findIndex(h => h.id === herramienta.id);
        
        const item = document.createElement('div');
        item.className = 'herramienta-item';
        item.innerHTML = `
            <div class="herramienta-info">
                <strong>ID:</strong> ${herramienta.id_maquina} - <strong>Nombre:</strong> ${herramienta.nombre} - <strong>Serie:</strong> ${herramienta.serie}
            </div>
        `;
        
        item.addEventListener('click', function() {
            seleccionarHerramienta(herramienta, originalIndex);
        });
        
        resultsContainer.appendChild(item);
    });
}

// Función actualizada para seleccionar una herramienta (con ID personalizado)
function seleccionarHerramienta(herramienta, index) {
    // Remover selección anterior
    document.querySelectorAll('.herramienta-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    // Marcar como seleccionada
    event.target.closest('.herramienta-item').classList.add('selected');
    
    // Guardar la selección
    document.getElementById('herramienta-seleccionada').value = index;
    document.getElementById('herramienta-display').textContent = `${herramienta.id_maquina} - ${herramienta.nombre} - Serie: ${herramienta.serie}`;
}

function filtrarHerramientas() {
    const searchTerm = document.getElementById('search-herramienta').value.toLowerCase();
    const resultsContainer = document.getElementById('herramientas-results');
    
    if (!resultsContainer) return;
    
    if (searchTerm.length === 0) {
        resultsContainer.innerHTML = '';
        return;
    }
    
    const herramientasFiltradas = herramientasDisponibles.filter(h => 
        h.id_maquina.toString().toLowerCase().includes(searchTerm) || 
        h.nombre.toLowerCase().includes(searchTerm) ||
        h.serie.toLowerCase().includes(searchTerm)
    );
    
    resultsContainer.innerHTML = '';
    
    if (herramientasFiltradas.length === 0) {
        resultsContainer.innerHTML = '<div style="padding: 15px; text-align: center; color: #666;">No se encontraron herramientas</div>';
        return;
    }
    
    herramientasFiltradas.forEach((h, index) => {
        const indexOriginal = herramientasDisponibles.findIndex(item => item.id === h.id);
        const item = document.createElement('div');
        item.style.cssText = 'padding: 10px; border: 1px solid #ddd; margin-bottom: 5px; cursor: pointer; border-radius: 4px; transition: background 0.2s;';
        item.innerHTML = `<strong>${h.id_maquina}</strong> - ${h.nombre} - Serie: ${h.serie}`;
        item.onmouseover = () => item.style.background = '#f0f0f0';
        item.onmouseout = () => item.style.background = 'white';
        item.onclick = () => seleccionarHerramientaParaCambio(h, indexOriginal);
        resultsContainer.appendChild(item);
    });
}

function seleccionarHerramientaParaCambio(herramienta, index) {
    document.getElementById('herramienta-seleccionada').value = index;
    document.getElementById('herramienta-display').textContent = `${herramienta.id_maquina} - ${herramienta.nombre} - Serie: ${herramienta.serie}`;
    document.getElementById('herramientas-results').innerHTML = '';
    document.getElementById('search-herramienta').value = '';
}

// FUNCIÓN 6: Abrir modal editar MEJORADA
// ============================================
async function abrirModalEditar(arriendoId) {
    const arriendo = arriendos.find(a => a.id === arriendoId);
    if (!arriendo) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }
    
    // Cargar datos en el formulario
    document.getElementById('edit-index').value = arriendoId;
    document.getElementById('edit-nombreEmpresa').value = arriendo.nombre_empresa || '';
    document.getElementById('edit-rutEmpresa').value = arriendo.rut_empresa || '';
    document.getElementById('edit-fechaInicio').value = arriendo.fecha_inicio || '';
    document.getElementById('edit-responsableEntrega').value = arriendo.responsable_entrega || '';
    document.getElementById('edit-administrador').value = arriendo.administrador || '';
    document.getElementById('edit-direccionEntrega').value = arriendo.direccion_entrega || '';
    
    const valorArriendoInput = document.getElementById('edit-valorArriendo');
    if (valorArriendoInput) {
        valorArriendoInput.value = arriendo.valor_arriendo || '';
    }
    
    // Establecer tipo de arriendo
    const tipoArriendo = arriendo.tipo_arriendo || 'mensual';
    const radioMensual = document.getElementById('edit-tipoMensual');
    const radioDiario = document.getElementById('edit-tipoDiario');
    
    if (radioMensual && radioDiario) {
        if (tipoArriendo === 'diario') {
            radioDiario.checked = true;
        } else {
            radioMensual.checked = true;
        }
        
        if (typeof actualizarPreviewEdicion === 'function') {
            actualizarPreviewEdicion();
        }
    }
    
    document.getElementById('modalEditar').style.display = 'flex';
}

// FUNCIÓN 7: Guardar edición MEJORADA
// ============================================
async function guardarEdicion() {
    const arriendoId = document.getElementById('edit-index').value;
    
    // Validar campos obligatorios
    const nombreEmpresa = document.getElementById('edit-nombreEmpresa').value.trim();
    const rutEmpresa = document.getElementById('edit-rutEmpresa').value.trim();
    const administrador = document.getElementById('edit-administrador').value.trim();
    
    if (!nombreEmpresa || !rutEmpresa || !administrador) {
        mostrarAlerta('Por favor complete todos los campos obligatorios', 'error');
        return;
    }
    
    const tipoArriendoRadio = document.querySelector('input[name="editTipoArriendo"]:checked');
    const tipoArriendo = tipoArriendoRadio ? tipoArriendoRadio.value : 'mensual';
    
    const valorArriendoInput = document.getElementById('edit-valorArriendo');
    const valorArriendo = valorArriendoInput && valorArriendoInput.value ? parseFloat(valorArriendoInput.value) : null;
    
    const datosActualizados = {
        nombre_empresa: nombreEmpresa,
        rut_empresa: rutEmpresa,
        fecha_inicio: document.getElementById('edit-fechaInicio').value,
        responsable_entrega: document.getElementById('edit-responsableEntrega').value,
        administrador: administrador,
        direccion_entrega: document.getElementById('edit-direccionEntrega').value,
        valor_arriendo: valorArriendo,
        tipo_arriendo: tipoArriendo,
        updated_at: new Date().toISOString()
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
        cargarArriendos();
    } catch (error) {
        console.error('Unexpected error:', error);
        mostrarAlerta('Error inesperado: ' + error.message, 'error');
    }
}

function mostrarAlerta(mensaje, tipo) {
    const alertContainer = document.getElementById('alertContainer');
    if (!alertContainer) return;
    
    const colorMap = {
        'success': '#28a745',
        'error': '#dc3545',
        'warning': '#ffc107',
        'info': '#17a2b8'
    };
    
    alertContainer.innerHTML = `
        <div class="alert alert-${tipo}" style="background: ${colorMap[tipo]}; color: white; padding: 15px; border-radius: 8px; margin-bottom: 10px;">
            ${mensaje}
        </div>
    `;
    
    setTimeout(() => {
        alertContainer.innerHTML = '';
    }, 3000);
}

// ✅ FUNCIÓN CORREGIDA: guardarCambio()
// Ahora crea mantención con estado_previo correcto
async function guardarCambio() {
    const arriendoId = document.getElementById('cambiar-index').value;
    const herramientaIndex = document.getElementById('herramienta-seleccionada').value;
    
    if (herramientaIndex === '') {
        mostrarAlerta('Debe seleccionar una herramienta', 'error');
        return;
    }
    
    const nuevaHerramienta = herramientasDisponibles[herramientaIndex];
    const arriendoActual = arriendos.find(a => a.id == arriendoId);
    
    if (!arriendoActual) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }

    if (!confirm(`¿Está seguro de cambiar la herramienta?

🔄 CAMBIO:
   Herramienta actual → Nueva herramienta
   
📋 ACCIÓN AUTOMÁTICA:
   ✅ La herramienta retirada se enviará a mantención automáticamente
   ✅ Estado: "Pendiente" - Requiere revisión del técnico
   ✅ Se creará registro para seguimiento
   ⚠️ Permanecerá en mantención HASTA QUE UN TÉCNICO LA LIBERE
   
¿Desea continuar?`)) {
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
            mostrarAlerta('Error al obtener información de la herramienta anterior', 'error');
            return;
        }

        const fechaActual = new Date().toISOString().split('T')[0];

        // ✅ VALIDAR QUE NO EXISTA MANTENCIÓN ACTIVA
        const { data: mantencionExistente, error: errorValidacion } = await supabaseClient
            .from('mantenimientos')
            .select('id, estado')
            .eq('herramienta_id', herramientaAnteriorCompleta.id)
            .in('estado', ['Pendiente', 'En proceso', 'Pausada'])
            .maybeSingle();

        if (errorValidacion) {
            console.error('Error validando mantención existente:', errorValidacion);
        }

        if (mantencionExistente) {
            mostrarAlerta('⚠️ Esta herramienta ya tiene una mantención activa. No se puede crear otra.', 'warning');
            return;
        }

        // ✅ CREAR MANTENCIÓN CON estado_previo = 'Arriendo'
        const mantencionData = {
            herramienta_id: herramientaAnteriorCompleta.id,
            herramienta_serie: herramientaAnteriorCompleta.serie,
            tipo_mantenimiento: 'Correctiva',
            prioridad: 'Media',
            tipo_falla: 'DanoUsoYMantenimiento',
            fecha_programada: null,
            fecha_inicio: null,
            tecnico: 'Por asignar',
            costo: 0,
            estado: 'Pendiente',
            ubicacion: 'Bodega - Pendiente revisión',
            estado_previo: 'Arriendo', // ✅ CLAVE: Guardar estado previo
            observaciones: `🔄 RETORNO DE ARRIENDO

📋 Información del Arriendo:
   • ID Arriendo: ${arriendoActual.id_arriendo}
   • Empresa: ${arriendoActual.nombre_empresa}
   • Fecha Retiro: ${fechaActual}
   
🔧 Motivo:
   • Cambio de herramienta solicitado
   • Reemplazada por: ${nuevaHerramienta.id_maquina} - ${nuevaHerramienta.nombre}
   
⚠️ ACCIÓN REQUERIDA:
   • Revisar estado general de la herramienta
   • Verificar desgaste y funcionamiento
   • Asignar técnico responsable
   • Programar fecha de inicio de mantención
   • Actualizar prioridad según hallazgos
   
⚠️ IMPORTANTE: Esta herramienta venía de un arriendo activo.
   NO se volverá a "Arriendo" automáticamente al completar la mantención.
   El técnico debe liberarla manualmente.

📝 Nota: Esta mantención fue generada automáticamente por el sistema.`
        };

        console.log('📋 Creando mantención con datos:', mantencionData);

        const { error: mantencionError } = await supabaseClient
            .from('mantenimientos')
            .insert([mantencionData]);

        if (mantencionError) {
            console.error('❌ Error al crear mantención:', mantencionError);
            mostrarAlerta('Error al crear registro de mantención: ' + mantencionError.message, 'error');
            return;
        }

        console.log('✅ Mantención creada exitosamente con estado_previo = Arriendo');

        // PASO 2: Actualizar estado de herramienta anterior
        const { error: errorAnterior } = await actualizarEstadoHerramienta(
            herramientaAnterior.herramienta_serie, 
            'En Mantención'
        );
        
        if (errorAnterior) {
            console.error('Error actualizando herramienta anterior:', errorAnterior);
            throw errorAnterior;
        }
        
        // PASO 3: Actualizar estado de nueva herramienta
        const { error: errorNueva } = await actualizarEstadoHerramienta(
            nuevaHerramienta.serie, 
            'Arriendo'
        );
        
        if (errorNueva) {
            console.error('Error actualizando nueva herramienta:', errorNueva);
            throw errorNueva;
        }
        
        // PASO 4: Agregar al historial
        const observacionCambio = `🔄 Cambio de herramienta realizado

Herramienta retirada: ${herramientaAnteriorCompleta.id_maquina} - ${herramientaAnteriorCompleta.nombre}
Nueva herramienta: ${nuevaHerramienta.id_maquina} - ${nuevaHerramienta.nombre}

⚠️ La herramienta retirada fue enviada a mantención y permanecerá allí hasta que un técnico la libere manualmente.`;
        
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
            mostrarAlerta('Error al agregar al historial: ' + historialError.message, 'error');
            return;
        }

        mostrarAlerta(`✅ Cambio de herramienta completado exitosamente

   
🔧 Mantención Registrada:
   • Estado: "Pendiente"
   • Fecha: Por Confirmar
   • Técnico: Por asignar
   • Prioridad: Media
   
⚠️ IMPORTANTE:
   La herramienta retirada NO volverá a "Arriendo" automáticamente.
   Permanecerá en mantención hasta que un técnico la revise y libere.
   
➡️ Siguiente Paso:
   Diríjase al módulo de Mantención para revisar y liberar la herramienta.`, 'success');
        
        cerrarModalCambiar();
        cargarArriendos();
        cargarHerramientasDisponibles();

        setTimeout(() => {
            if (confirm('¿Desea ir al módulo de Mantención ahora?')) {
                window.location.href = 'mantencion.html';
            }
        }, 2000);

    } catch (error) {
        console.error('❌ Error en guardarCambio:', error);
        mostrarAlerta('Error inesperado al cambiar herramienta: ' + error.message, 'error');
    }
}

// ============================================
// ============================================
// FUNCIÓN CORREGIDA: completarArriendo
// ============================================
async function completarArriendo() {
    const arriendoId = document.getElementById('completar-index').value;
    const arriendoActual = arriendos.find(a => a.id == arriendoId);
    
    if (!arriendoActual) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }

    const responsableRecepcion = document.getElementById('responsableRecepcion').value.trim();
    const fechaDevolucionReal = document.getElementById('fechaDevolucion').value;
    
    if (!responsableRecepcion) {
        mostrarAlerta('Debe ingresar el responsable de recepción', 'error');
        return;
    }
    
    if (!fechaDevolucionReal) {
        mostrarAlerta('Debe ingresar la fecha de devolución', 'error');
        return;
    }

    try {
        console.log('🔄 Completando arriendo:', arriendoActual.id_arriendo);
        
        // ✅ CALCULAR SI HUBO RETRASO
        let mensajeRetraso = '';
        let diasRetraso = 0;
        
        if (arriendoActual.fecha_termino_estimada) {
            const fechaEstimada = new Date(arriendoActual.fecha_termino_estimada);
            const fechaReal = new Date(fechaDevolucionReal);
            fechaEstimada.setHours(0, 0, 0, 0);
            fechaReal.setHours(0, 0, 0, 0);
            
            diasRetraso = Math.floor((fechaReal - fechaEstimada) / (1000 * 60 * 60 * 24));
            
            if (diasRetraso > 0) {
                mensajeRetraso = `⚠️ RETRASO: ${diasRetraso} días después de lo estimado. `;
            } else if (diasRetraso < 0) {
                mensajeRetraso = `✅ ANTICIPADO: ${Math.abs(diasRetraso)} días antes de lo estimado. `;
            } else {
                mensajeRetraso = `✅ A TIEMPO: Devuelto en la fecha estimada. `;
            }
        }
        
        // ✅ RECOPILAR TODAS LAS HERRAMIENTAS QUE PARTICIPARON
        const herramientasParaLiberar = new Set();
        
        // 1. Herramienta inicial
        herramientasParaLiberar.add(arriendoActual.herramienta_serie);
        console.log('📦 Herramienta inicial:', arriendoActual.herramienta_serie);
        
        // 2. Todas las del historial de cambios
        if (arriendoActual.historial_arriendos && arriendoActual.historial_arriendos.length > 0) {
            arriendoActual.historial_arriendos.forEach(h => {
                if (h.tipo === 'Cambio de Herramienta' || h.tipo === 'Cambio') {
                    herramientasParaLiberar.add(h.herramienta_serie);
                    console.log('🔄 Herramienta cambiada:', h.herramienta_serie);
                }
            });
        }
        
        console.log(`✅ Total de herramientas participantes: ${herramientasParaLiberar.size}`);
        console.log('📋 Series:', Array.from(herramientasParaLiberar));
        
        // ✅ LIBERAR HERRAMIENTAS (PERO SOLO LAS QUE NO ESTÁN EN MANTENCION)
        let herramientasLiberadas = 0;
        let herramientasEnMantencion = [];
        let erroresLiberacion = [];
        
        for (const serie of herramientasParaLiberar) {
            try {
                // ✅ VERIFICAR ESTADO ACTUAL ANTES DE LIBERAR
                const { data: herramienta } = await supabaseClient
                    .from('herramientas')
                    .select('id, serie, estado, id_maquina, nombre')
                    .eq('serie', serie)
                    .single();
                
                if (!herramienta) {
                    console.error(`❌ Herramienta no encontrada: ${serie}`);
                    erroresLiberacion.push(serie);
                    continue;
                }
                
                // ✅ VERIFICAR SI TIENE MANTENCION ACTIVA
                const { data: mantencionActiva, error: errorMantencion } = await supabaseClient
                    .from('mantenimientos')
                    .select('id, estado, tipo_mantenimiento')
                    .eq('herramienta_serie', serie)
                    .neq('estado', 'Completada')
                    .maybeSingle();
                
                if (errorMantencion) {
                    console.error(`Error verificando mantención para ${serie}:`, errorMantencion);
                }
                
                // ✅ SI TIENE MANTENCION ACTIVA O ESTÁ EN MANTENCION, NO TOCARLA
                if (mantencionActiva || herramienta.estado === 'En Mantención') {
                    console.log(`⚠️ ${serie} tiene mantención activa o está en mantención. NO se liberará.`);
                    herramientasEnMantencion.push({
                        serie: serie,
                        id_maquina: herramienta.id_maquina,
                        nombre: herramienta.nombre,
                        mantencion: mantencionActiva ? mantencionActiva.tipo_mantenimiento : 'En proceso'
                    });
                    continue;
                }
                
                // ✅ SOLO SI NO ESTÁ EN MANTENCION, LIBERAR
                const { error } = await supabaseClient
                    .from('herramientas')
                    .update({ 
                        estado: 'Disponible',
                        actualizado_en: new Date().toISOString()
                    })
                    .eq('serie', serie);
                
                if (error) {
                    console.error(`❌ Error liberando ${serie}:`, error);
                    erroresLiberacion.push(serie);
                } else {
                    herramientasLiberadas++;
                    console.log(`✅ ${serie} → Disponible`);
                }
            } catch (err) {
                console.error(`❌ Error inesperado con ${serie}:`, err);
                erroresLiberacion.push(serie);
            }
        }
        
        console.log(`✅ Liberadas: ${herramientasLiberadas}/${herramientasParaLiberar.size}`);
        console.log(`⚠️ En mantención: ${herramientasEnMantencion.length}`);
        
        // ✅ OBTENER HERRAMIENTA FINAL PARA EL HISTORIAL
        const herramientaFinal = arriendoActual.historial_arriendos && arriendoActual.historial_arriendos.length > 0
            ? arriendoActual.historial_arriendos[arriendoActual.historial_arriendos.length - 1]
            : {
                herramienta_serie: arriendoActual.herramienta_serie,
                herramienta_nombre: arriendoActual.herramienta_nombre,
                herramienta_marca: arriendoActual.herramienta_marca,
                herramienta_modelo: arriendoActual.herramienta_modelo
            };
        
        const herramientaCompleta = await obtenerHerramientaPorSerie(herramientaFinal.herramienta_serie);
        
        // ✅ AGREGAR REGISTRO DE DEVOLUCIÓN AL HISTORIAL
        let observacionesDevolucion = mensajeRetraso + 
            `Devolución completada. ${herramientasLiberadas} herramienta(s) liberada(s) a Disponible.`;
        
        if (herramientasEnMantencion.length > 0) {
            observacionesDevolucion += `\n\n⚠️ HERRAMIENTAS EN MANTENCIÓN (NO LIBERADAS):\n`;
            herramientasEnMantencion.forEach(h => {
                observacionesDevolucion += `• ${h.id_maquina} - ${h.nombre} (Mantención: ${h.mantencion})\n`;
            });
            observacionesDevolucion += `\nEstas herramientas permanecerán en mantención hasta que un técnico las libere.`;
        }
        
        const { error: historialError } = await supabaseClient
            .from('historial_arriendos')
            .insert({
                arriendo_id: arriendoId,
                fecha: fechaDevolucionReal,
                tipo: 'Devolución',
                herramienta_id: herramientaCompleta?.id || null,
                herramienta_serie: herramientaFinal.herramienta_serie,
                herramienta_nombre: herramientaFinal.herramienta_nombre,
                herramienta_marca: herramientaFinal.herramienta_marca,
                herramienta_modelo: herramientaFinal.herramienta_modelo,
                numero_guia: document.getElementById('numeroGuiaDevolucion').value,
                foto_guia: document.getElementById('previewDevolucion').src || null,
                valor_arriendo: arriendoActual.valor_arriendo,
                observaciones: observacionesDevolucion
            });

        if (historialError) {
            console.error('❌ Error en historial:', historialError);
            mostrarAlerta('Error al agregar al historial', 'error');
            return;
        }
        
        // ✅ MARCAR ARRIENDO COMO COMPLETADO
        const datosActualizacion = {
            estado: 'Completado',
            fecha_devolucion: fechaDevolucionReal,
            responsable_recepcion: responsableRecepcion,
            numero_guia_devolucion: document.getElementById('numeroGuiaDevolucion').value,
            foto_guia_devolucion: document.getElementById('previewDevolucion').src || null,
            observaciones_devolucion: document.getElementById('observacionesDevolucion').value || observacionesDevolucion,
            updated_at: new Date().toISOString()
        };
        
        console.log('📝 Datos a actualizar:', datosActualizacion);
        
        const { error: updateError } = await supabaseClient
            .from('arriendos')
            .update(datosActualizacion)
            .eq('id', arriendoId);

        if (updateError) {
            console.error('❌ Error actualizando arriendo:', updateError);
            mostrarAlerta('Error al completar arriendo', 'error');
            return;
        }

        // ✅ MENSAJE DE ÉXITO CON ADVERTENCIAS
        let mensaje = `✅ Arriendo completado exitosamente.\n\n`;
        mensaje += `📊 Resumen:\n`;
        mensaje += `• ${herramientasLiberadas} herramienta(s) liberada(s) a Disponible\n`;
        
        if (herramientasEnMantencion.length > 0) {
            mensaje += `\n⚠️ ATENCIÓN - ${herramientasEnMantencion.length} herramienta(s) en mantención:\n\n`;
            herramientasEnMantencion.forEach(h => {
                mensaje += `• ${h.id_maquina} - ${h.nombre}\n  └─ Mantención: ${h.mantencion}\n`;
            });
            mensaje += `\n⚠️ Estas herramientas NO fueron liberadas automáticamente.\n`;
            mensaje += `Un técnico debe revisarlas y liberarlas manualmente desde el módulo de Mantención.`;
        }
        
        if (erroresLiberacion.length > 0) {
            mensaje += `\n\n⚠️ Errores: No se pudieron procesar: ${erroresLiberacion.join(', ')}`;
        }
        
        if (diasRetraso > 0) {
            mensaje += `\n\n⚠️ Nota: Hubo un retraso de ${diasRetraso} días.`;
        } else if (diasRetraso < 0) {
            mensaje += `\n\n✅ Nota: Se devolvió ${Math.abs(diasRetraso)} días antes de lo estimado.`;
        }
        
        mostrarAlerta(mensaje, herramientasEnMantencion.length > 0 ? 'warning' : 'success');
        
        cerrarModalCompletar();
        cargarArriendos();
        cargarHerramientasDisponibles();

    } catch (error) {
        console.error('❌ Error inesperado:', error);
        mostrarAlerta('Error inesperado al completar arriendo: ' + error.message, 'error');
    }
}
// ============================================
// SISTEMA DE EXPORTACIÓN DE ESTADOS DE PAGO
// Agregar al final de arriendo.js
// ============================================

// Variable global para almacenar arriendos seleccionados
let arriendosSeleccionados = new Set();

// Función para abrir modal de exportación
function abrirModalExportarEstados() {
    const modal = document.createElement('div');
    modal.id = 'modalExportarEstados';
    modal.className = 'modal-exportar';
    modal.style.cssText = `
        display: flex;
        position: fixed;
        z-index: 1000;
        left: 0;
        top: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0,0,0,0.5);
        justify-content: center;
        align-items: center;
    `;
    
    modal.innerHTML = `
        <div style="
            background: white;
            border-radius: 12px;
            padding: 30px;
            max-width: 900px;
            width: 90%;
            max-height: 85vh;
            overflow-y: auto;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        ">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 25px; border-bottom: 2px solid #e9ecef; padding-bottom: 15px;">
                <h2 style="margin: 0; color: #007bff;">📊 Exportar Estados de Pago</h2>
                <button onclick="cerrarModalExportarEstados()" style="
                    background: none;
                    border: none;
                    font-size: 28px;
                    cursor: pointer;
                    color: #999;
                    transition: color 0.3s;
                " onmouseover="this.style.color='#dc3545'" onmouseout="this.style.color='#999'">&times;</button>
            </div>
            
            <!-- Buscador Inteligente -->
            <div style="margin-bottom: 25px;">
                <label style="display: block; margin-bottom: 8px; font-weight: bold; color: #495057;">
                    🔍 Buscar Arriendos por Empresa:
                </label>
                <input 
                    type="text" 
                    id="buscarEmpresaExportar" 
                    placeholder="Buscar por nombre de empresa, RUT o ID arriendo..."
                    style="
                        width: 100%;
                        padding: 12px;
                        border: 2px solid #ddd;
                        border-radius: 8px;
                        font-size: 14px;
                        transition: border-color 0.3s;
                    "
                    oninput="filtrarArriendosExportar()"
                    onfocus="this.style.borderColor='#007bff'"
                    onblur="this.style.borderColor='#ddd'"
                >
            </div>
            
            <!-- Información de selección -->
            <div id="infoSeleccion" style="
                background: #e7f3ff;
                padding: 15px;
                border-radius: 8px;
                margin-bottom: 20px;
                border-left: 4px solid #007bff;
            ">
                <strong style="color: #0056b3;">Seleccionados: 0 arriendos</strong>
                <div style="margin-top: 8px; font-size: 14px; color: #495057;">
                    💡 Selecciona los arriendos activos que deseas incluir en el estado de pago
                </div>
            </div>
            
            <!-- Acciones rápidas -->
            <div style="display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap;">
                <button onclick="seleccionarTodos()" style="
                    background: #28a745;
                    color: white;
                    border: none;
                    padding: 8px 15px;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 13px;
                    transition: background 0.3s;
                " onmouseover="this.style.background='#218838'" onmouseout="this.style.background='#28a745'">
                    ✓ Seleccionar Todos
                </button>
                <button onclick="deseleccionarTodos()" style="
                    background: #dc3545;
                    color: white;
                    border: none;
                    padding: 8px 15px;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 13px;
                    transition: background 0.3s;
                " onmouseover="this.style.background='#c82333'" onmouseout="this.style.background='#dc3545'">
                    ✗ Deseleccionar Todos
                </button>
            </div>
            
            <!-- Lista de arriendos -->
            <div id="listaArriendosExportar" style="
                max-height: 400px;
                overflow-y: auto;
                border: 1px solid #ddd;
                border-radius: 8px;
                padding: 15px;
                background: #f8f9fa;
            ">
                <!-- Se llena dinámicamente -->
            </div>
            
            <!-- Botones de acción -->
            <div style="display: flex; gap: 15px; margin-top: 25px; justify-content: flex-end; padding-top: 20px; border-top: 2px solid #e9ecef;">
                <button onclick="cerrarModalExportarEstados()" style="
                    background: #6c757d;
                    color: white;
                    border: none;
                    padding: 12px 25px;
                    border-radius: 6px;
                    cursor: pointer;
                    font-weight: bold;
                    transition: background 0.3s;
                " onmouseover="this.style.background='#5a6268'" onmouseout="this.style.background='#6c757d'">
                    Cancelar
                </button>
                <button onclick="generarExcelEstadosPago()" style="
                    background: #28a745;
                    color: white;
                    border: none;
                    padding: 12px 25px;
                    border-radius: 6px;
                    cursor: pointer;
                    font-weight: bold;
                    transition: all 0.3s;
                    box-shadow: 0 2px 4px rgba(40,167,69,0.3);
                " onmouseover="this.style.background='#218838'; this.style.transform='translateY(-1px)'" onmouseout="this.style.background='#28a745'; this.style.transform='translateY(0)'">
                    📊 Exportar a Excel
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    cargarArriendosEnModal();
}

// Función para cerrar modal
function cerrarModalExportarEstados() {
    const modal = document.getElementById('modalExportarEstados');
    if (modal) {
        modal.remove();
    }
    arriendosSeleccionados.clear();
}

// Función para cargar arriendos en el modal
async function cargarArriendosEnModal() {
    const lista = document.getElementById('listaArriendosExportar');
    if (!lista) return;
    
    if (arriendos.length === 0) {
        lista.innerHTML = '<div style="text-align: center; padding: 40px; color: #666;">No hay arriendos activos disponibles</div>';
        return;
    }
    
    lista.innerHTML = '';
    
    arriendos.forEach((arriendo, index) => {
        const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
            ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
            : {
                herramienta_nombre: arriendo.herramienta_nombre,
                herramienta_serie: arriendo.herramienta_serie
            };
        
        const card = document.createElement('div');
        card.className = 'arriendo-item-exportar';
        card.style.cssText = `
            background: white;
            border: 2px solid #ddd;
            border-radius: 8px;
            padding: 15px;
            margin-bottom: 12px;
            cursor: pointer;
            transition: all 0.3s;
            display: flex;
            align-items: center;
            gap: 15px;
        `;
        
        card.innerHTML = `
            <input 
                type="checkbox" 
                id="check_${arriendo.id}"
                onchange="toggleSeleccionArriendo(${arriendo.id})"
                style="width: 20px; height: 20px; cursor: pointer;"
            >
            <div style="flex: 1;">
                <div style="font-weight: bold; color: #007bff; margin-bottom: 5px;">
                    ${arriendo.id_arriendo} - ${arriendo.nombre_empresa}
                </div>
                <div style="font-size: 13px; color: #6c757d;">
                    <span style="margin-right: 15px;">📋 RUT: ${arriendo.rut_empresa}</span>
                    <span style="margin-right: 15px;">🔧 ${herramientaActual.herramienta_nombre}</span>
                    <span>💰 ${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</span>
                </div>
            </div>
        `;
        
        card.addEventListener('mouseenter', function() {
            if (!arriendosSeleccionados.has(arriendo.id)) {
                this.style.borderColor = '#007bff';
                this.style.background = '#f0f8ff';
            }
        });
        
        card.addEventListener('mouseleave', function() {
            if (!arriendosSeleccionados.has(arriendo.id)) {
                this.style.borderColor = '#ddd';
                this.style.background = 'white';
            }
        });
        
        card.onclick = function(e) {
            if (e.target.type !== 'checkbox') {
                const checkbox = document.getElementById(`check_${arriendo.id}`);
                checkbox.checked = !checkbox.checked;
                toggleSeleccionArriendo(arriendo.id);
            }
        };
        
        lista.appendChild(card);
    });
}

// Función para toggle selección
function toggleSeleccionArriendo(arriendoId) {
    const checkbox = document.getElementById(`check_${arriendoId}`);
    const card = checkbox.closest('.arriendo-item-exportar');
    
    if (checkbox.checked) {
        arriendosSeleccionados.add(arriendoId);
        card.style.borderColor = '#28a745';
        card.style.background = '#e7f9e7';
    } else {
        arriendosSeleccionados.delete(arriendoId);
        card.style.borderColor = '#ddd';
        card.style.background = 'white';
    }
    
    actualizarInfoSeleccion();
}

// Función para actualizar info de selección
function actualizarInfoSeleccion() {
    const infoDiv = document.getElementById('infoSeleccion');
    if (!infoDiv) return;
    
    const count = arriendosSeleccionados.size;
    const color = count > 0 ? '#28a745' : '#0056b3';
    
    infoDiv.innerHTML = `
        <strong style="color: ${color};">Seleccionados: ${count} arriendo${count !== 1 ? 's' : ''}</strong>
        <div style="margin-top: 8px; font-size: 14px; color: #495057;">
            ${count > 0 
                ? `✓ Listo para exportar ${count} estado${count !== 1 ? 's' : ''} de pago` 
                : '💡 Selecciona los arriendos activos que deseas incluir en el estado de pago'
            }
        </div>
    `;
}

// Función para filtrar arriendos
function filtrarArriendosExportar() {
    const filtro = document.getElementById('buscarEmpresaExportar').value.toLowerCase();
    const items = document.querySelectorAll('.arriendo-item-exportar');
    
    items.forEach(item => {
        const texto = item.textContent.toLowerCase();
        item.style.display = texto.includes(filtro) ? 'flex' : 'none';
    });
}

// Función para seleccionar todos
function seleccionarTodos() {
    const items = document.querySelectorAll('.arriendo-item-exportar');
    items.forEach(item => {
        if (item.style.display !== 'none') {
            const checkbox = item.querySelector('input[type="checkbox"]');
            const id = parseInt(checkbox.id.replace('check_', ''));
            checkbox.checked = true;
            arriendosSeleccionados.add(id);
            item.style.borderColor = '#28a745';
            item.style.background = '#e7f9e7';
        }
    });
    actualizarInfoSeleccion();
}

// Función para deseleccionar todos
function deseleccionarTodos() {
    const checkboxes = document.querySelectorAll('.arriendo-item-exportar input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = false;
        const card = checkbox.closest('.arriendo-item-exportar');
        card.style.borderColor = '#ddd';
        card.style.background = 'white';
    });
    arriendosSeleccionados.clear();
    actualizarInfoSeleccion();
}

// Función principal para generar Excel
async function generarExcelEstadosPago() {
    if (arriendosSeleccionados.size === 0) {
        mostrarAlerta('Debe seleccionar al menos un arriendo', 'error');
        return;
    }
    
    const loadingModal = mostrarModalCargando('Generando estado de pago...');
    
    try {
        // Obtener arriendos seleccionados con sus historiales
        const arriendosExportar = arriendos.filter(a => arriendosSeleccionados.has(a.id));
        
        // Agrupar por empresa
        const empresas = {};
        arriendosExportar.forEach(arriendo => {
            const key = `${arriendo.nombre_empresa}_${arriendo.rut_empresa}`;
            if (!empresas[key]) {
                empresas[key] = {
                    nombre: arriendo.nombre_empresa,
                    rut: arriendo.rut_empresa,
                    direccion: arriendo.direccion_entrega,
                    administrador: arriendo.administrador,
                    arriendos: []
                };
            }
            empresas[key].arriendos.push(arriendo);
        });
        
        // Crear libro de Excel
        const libro = XLSX.utils.book_new();
        
        // Crear una hoja por cada empresa
        for (const [key, empresa] of Object.entries(empresas)) {
            const hoja = await crearHojaEstadoPago(empresa);
            const nombreHoja = empresa.nombre.substring(0, 30).replace(/[\\\/\?\*\[\]]/g, '');
            XLSX.utils.book_append_sheet(libro, hoja, nombreHoja);
        }
        
        // Generar nombre de archivo
        const fecha = new Date().toISOString().split('T')[0];
        const nombreArchivo = `Estado_Pago_${fecha}.xlsx`;
        
        // Descargar archivo
        XLSX.writeFile(libro, nombreArchivo);
        
        cerrarModalCargando(loadingModal);
        mostrarAlerta('Estado de pago exportado exitosamente', 'success');
        cerrarModalExportarEstados();
        
    } catch (error) {
        cerrarModalCargando(loadingModal);
        console.error('Error generando Excel:', error);
        mostrarAlerta('Error al generar el estado de pago', 'error');
    }
}

// Función para crear hoja de estado de pago
async function crearHojaEstadoPago(empresa) {
    const datos = [];
    
    // FILA 1: TREFESA LTDA
    datos.push(['', '', '', '', '', 'TREFESA  LTDA.']);
    
    // FILA 2: RUT y contacto
    datos.push(['', 'RUT :', '76.361.719-K', '', '', '', '', 'Fono', '22 493 3493']);
    
    // FILA 3: Casa Matriz
    datos.push(['', 'CASA MATRIZ', 'VOLCAN CALBUCO Nº 5819 - LA FLORIDA', '', '', '', '', 'Celular Oficina :', '95 940 2457']);
    
    // FILA 4: Bodega
    datos.push(['', 'BODEGA MAQUINARIA', 'MARIA ELENA Nº 760 - LA FLORIDA', '', '', '', '', 'Correo:', 'trefesaltda@gmail.com']);
    
    // FILA 5: Vacía
    datos.push([]);
    
    // FILA 6: Servicios
    datos.push(['', '', '', 'SERVICIOS DE ARRIENDO DE MAQUINAS & HERRAMIENTAS PARA LA CONSTRUCCION']);
    
    // FILA 7: NOMBRE y FECHA
    datos.push(['', 'NOMBRE :', empresa.nombre, '', '', '', '', 'FECHA:', new Date().toLocaleDateString('es-CL')]);
    
    // FILA 8: DIRECCION y CONTACTO
    datos.push(['', 'DIRECCION:', empresa.direccion, '', '', '', '', 'CONTACTO:', '']);
    
    // FILA 9: RUT y VENTA
    datos.push(['', 'RUT:', empresa.rut, '', '', '', '', 'VENTA :', '']);
    
    // FILA 10: AT.Sr y CELULAR
    datos.push(['', 'AT.Sr:', empresa.administrador || '', '', '', '', '', 'CELULAR:', '']);
    
    // FILA 11: CONTACTO y FORMA PAGO
    datos.push(['', 'CONTACTO:', '', '', '', '', '', 'FORMA PAGO:', '30 DIAS C/ RECEPCION FACTURA']);
    
    // FILA 12: Vacía
    datos.push([]);
    
    // FILA 13: Título tabla
    datos.push(['', '', '', 'ESTADO DE PAGO - ARRIENDO MAQUINAS Y HERRAMIENTAS']);
    
    // FILA 14: Encabezados principales
    datos.push([
        '',
        'GUIA Nº INICIAL',
        'DESCRIPCION HERRAMIENTAS',
        'PERIODO',
        '',
        'ARRIENDO',
        'VALOR MENSUAL',
        'VALOR DIA',
        'Nº DIAS',
        'TOTAL NETO',
        '',
        'GUIA CAMBIO',
        'SERIE HERR.',
        '',
        'T.A'
    ]);
    
    // FILA 15: Subencabezados
    datos.push([
        '',
        '',
        '',
        'DESDE',
        'HASTA',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        ''
    ]);
    
    // Obtener datos de las herramientas desde Supabase
    const seriesTotales = new Set();
    empresa.arriendos.forEach(a => {
        seriesTotales.add(a.herramienta_serie);
        if (a.historial_arriendos) {
            a.historial_arriendos.forEach(h => seriesTotales.add(h.herramienta_serie));
        }
    });
    
    const { data: herramientasData } = await supabaseClient
        .from('herramientas')
        .select('serie, id_maquina, nombre')
        .in('serie', Array.from(seriesTotales));
    
    const mapaHerramientas = new Map();
    if (herramientasData) {
        herramientasData.forEach(h => {
            mapaHerramientas.set(h.serie, {
                id_maquina: h.id_maquina,
                nombre: h.nombre
            });
        });
    }
    
    // FILAS DE DATOS (empiezan en fila 16)
    for (const arriendo of empresa.arriendos) {
        const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
            ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
            : {
                herramienta_serie: arriendo.herramienta_serie,
                herramienta_nombre: arriendo.herramienta_nombre
            };
        
        const infoHerramienta = mapaHerramientas.get(herramientaActual.herramienta_serie) || {};
        const idMaquina = infoHerramienta.id_maquina || 'N/A';
        const nombreHerramienta = infoHerramienta.nombre || herramientaActual.herramienta_nombre;
        
        // Calcular periodo
        const fechaInicio = new Date(arriendo.fecha_inicio);
        const fechaFin = new Date();
        
        // ✅ CORRECCIÓN: Formatear correctamente el periodo
        const diaInicio = String(fechaInicio.getDate()).padStart(2, '0');
        const mesInicio = String(fechaInicio.getMonth() + 1).padStart(2, '0');
        const añoInicio = fechaInicio.getFullYear();
        
        const diaFin = String(fechaFin.getDate()).padStart(2, '0');
        const mesFin = String(fechaFin.getMonth() + 1).padStart(2, '0');
        const añoFin = fechaFin.getFullYear();
        
        // Formato: DD-MM-YYYY
        const periodoDesde = `${diaInicio}-${mesInicio}-${añoInicio}`;
        const periodoHasta = `${diaFin}-${mesFin}-${añoFin}`;
        
        // Mes en texto para la columna MES (basado en fecha de inicio)
        const meses = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 
                       'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
        const mesTexto = meses[fechaInicio.getMonth()];
        
        const diasArriendo = Math.ceil((fechaFin - fechaInicio) / (1000 * 60 * 60 * 24));
        
        // Calcular valores
        const valorMensual = arriendo.tipo_arriendo === 'mensual' ? arriendo.valor_arriendo : 0;
        const valorDia = arriendo.tipo_arriendo === 'diario' ? arriendo.valor_arriendo : 0;
        const totalNeto = arriendo.tipo_arriendo === 'mensual' 
            ? valorMensual 
            : valorDia * diasArriendo;
        
        // 🔍 BUSCAR EL ÚLTIMO CAMBIO DE HERRAMIENTA (si existe)
        let guiaCambio = '';
        let idHerramientaCambio = '';
        
        if (arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0) {
            const cambios = arriendo.historial_arriendos.filter(h => 
                h.tipo === 'Cambio de Herramienta' || h.tipo === 'Cambio'
            );
            
            if (cambios.length > 0) {
                const ultimoCambio = cambios[cambios.length - 1];
                guiaCambio = ultimoCambio.numero_guia || '';
                
                const infoHerramientaCambio = mapaHerramientas.get(ultimoCambio.herramienta_serie) || {};
                idHerramientaCambio = infoHerramientaCambio.id_maquina || ultimoCambio.herramienta_serie;
            }
        }
        
        const guiaDevolucion = arriendo.numero_guia_devolucion || '';
        
        // Crear la fila con la estructura correcta
        datos.push([
            '',
            arriendo.numero_guia_entrega || '',
            `${idMaquina} - ${nombreHerramienta}`,
            periodoDesde,        // ✅ DESDE: 01-09-2025
            periodoHasta,        // ✅ HASTA: 12-10-2025
            arriendo.tipo_arriendo === 'mensual' ? 'MENSUAL' : 'DIARIO',
            valorMensual || '',
            valorDia || '',
            diasArriendo,
            totalNeto,
            '',
            guiaCambio,
            idHerramientaCambio,
            '',
            guiaDevolucion
        ]);
    }
    
    // FILA VACÍA
    datos.push([]);
    
    // FILA TOTAL
    const totalGeneral = empresa.arriendos.reduce((sum, a) => {
        const fechaInicio = new Date(a.fecha_inicio);
        const fechaFin = new Date();
        const dias = Math.ceil((fechaFin - fechaInicio) / (1000 * 60 * 60 * 24));
        return sum + (a.tipo_arriendo === 'mensual' ? a.valor_arriendo : a.valor_arriendo * dias);
    }, 0);
    
    datos.push(['', '', '', '', '', '', '', '', '', `$ ${totalGeneral.toLocaleString('es-CL')}`]);
    
    // Crear hoja
    const hoja = XLSX.utils.aoa_to_sheet(datos);
    
    // Configurar anchos de columnas
    hoja['!cols'] = [
        { wch: 3 },   // A - margen
        { wch: 12 },  // B - GUIA Nº INICIAL
        { wch: 28 },  // C - DESCRIPCION HERRAMIENTAS
        { wch: 14 },  // D - PERIODO DESDE
        { wch: 14 },  // E - PERIODO HASTA
        { wch: 10 },  // F - ARRIENDO
        { wch: 15 },  // G - VALOR MENSUAL
        { wch: 12 },  // H - VALOR DIA
        { wch: 8 },   // I - Nº DIAS
        { wch: 15 },  // J - TOTAL NETO
        { wch: 3 },   // K - espacio
        { wch: 12 },  // L - GUIA CAMBIO
        { wch: 15 },  // M - SERIE HERR.
        { wch: 3 },   // N - espacio
        { wch: 10 }   // O - T.A
    ];
    
    // Combinar celdas del encabezado
    if (!hoja['!merges']) hoja['!merges'] = [];
    
    // TREFESA LTDA (fila 1)
    hoja['!merges'].push({ s: { r: 0, c: 5 }, e: { r: 0, c: 8 } });
    
    // SERVICIOS (fila 6)
    hoja['!merges'].push({ s: { r: 5, c: 3 }, e: { r: 5, c: 8 } });
    
    // ESTADO DE PAGO (fila 13)
    hoja['!merges'].push({ s: { r: 12, c: 3 }, e: { r: 12, c: 8 } });
    
    // PERIODO en encabezado (fila 14, columnas D-E)
    hoja['!merges'].push({ s: { r: 13, c: 3 }, e: { r: 13, c: 4 } });
    
    return hoja;
}
// Función auxiliar para mostrar modal de cargando
function mostrarModalCargando(mensaje) {
    const modal = document.createElement('div');
    modal.id = 'modalCargando';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 1001;
    `;
    
    modal.innerHTML = `
        <div style="
            background: white;
            padding: 30px;
            border-radius: 12px;
            text-align: center;
            min-width: 250px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        ">
            <p style="margin-bottom: 20px; color: #333; font-size: 16px;">${mensaje}</p>
            <div style="
                width: 40px;
                height: 40px;
                border: 4px solid #f3f3f3;
                border-top: 4px solid #007bff;
                border-radius: 50%;
                animation: spin 1s linear infinite;
                margin: 0 auto;
            "></div>
        </div>
    `;
    
    // Agregar animación
    if (!document.getElementById('spinAnimation')) {
        const style = document.createElement('style');
        style.id = 'spinAnimation';
        style.textContent = `
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(modal);
    return modal;
}

// Función para cerrar modal de cargando
function cerrarModalCargando(modal) {
    if (modal && document.body.contains(modal)) {
        document.body.removeChild(modal);
    }
}

// ============================================
// INICIALIZACIÓN: Agregar botón al cargar la página
// ============================================
window.addEventListener('DOMContentLoaded', function() {
    // Buscar el contenedor del buscador
    const buscarContainer = document.querySelector('.buscar-container');
    
    if (buscarContainer) {
        // Crear contenedor flex para buscador y botón
        const wrapper = document.createElement('div');
        wrapper.style.cssText = `
            display: flex;
            gap: 15px;
            align-items: center;
            flex-wrap: wrap;
            margin: 20px 0;
        `;
        
        // Mover el input al wrapper
        const input = buscarContainer.querySelector('input');
        buscarContainer.parentNode.insertBefore(wrapper, buscarContainer);
        wrapper.appendChild(input);
        
        // Modificar estilos del input
        input.style.flex = '1';
        input.style.minWidth = '300px';
        
        // Crear botón de exportar
        const btnExportar = document.createElement('button');
        btnExportar.innerHTML = '📊 Exportar Estados de Pago';
        btnExportar.style.cssText = `
            background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
            color: white;
            border: none;
            padding: 12px 20px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 14px;
            font-weight: bold;
            transition: all 0.3s;
            box-shadow: 0 2px 8px rgba(40, 167, 69, 0.3);
            white-space: nowrap;
        `;
        
        btnExportar.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-2px)';
            this.style.boxShadow = '0 4px 12px rgba(40, 167, 69, 0.4)';
        });
        
        btnExportar.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
            this.style.boxShadow = '0 2px 8px rgba(40, 167, 69, 0.3)';
        });
        
        btnExportar.addEventListener('click', abrirModalExportarEstados);
        
        wrapper.appendChild(btnExportar);
        
        // Remover el contenedor original vacío
        buscarContainer.remove();
    }
});

async function actualizarEstadoHerramienta(serie, nuevoEstado) {
    try {
        const { error } = await supabaseClient
            .from('herramientas')
            .update({ 
                estado: nuevoEstado,
                actualizado_en: new Date().toISOString()
            })
            .eq('serie', serie);

        if (error) throw error;
        return { success: true };
    } catch (error) {
        console.error('Error in actualizarEstadoHerramienta:', error);
        throw error;
    }
}

async function cargarArriendosCompletados() {
    try {
        const { data: arriendosCompletados, error } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_serie,
                    herramienta_nombre
                )
            `)
            .eq('estado', 'Completado')
            .order('fecha_devolucion', { ascending: false });

        if (error) {
            console.error('Error loading completed arriendos:', error);
            return;
        }

        mostrarArriendosCompletados(arriendosCompletados || []);
    } catch (error) {
        console.error('Unexpected error loading completed arriendos:', error);
    }
}

function mostrarArriendosCompletados(arriendosCompletados) {
    const container = document.getElementById('arriendosCompletadosContainer');
    if (!container) return;

    if (arriendosCompletados.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 40px; color: #666;">No hay arriendos completados</div>';
        return;
    }

    container.innerHTML = '';

    arriendosCompletados.forEach(arriendo => {
        const card = document.createElement('div');
        card.style.cssText = 'background: white; border-radius: 8px; padding: 20px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); opacity: 0.85;';
        
        card.innerHTML = `
            <h3 style="margin-top: 0; color: #28a745;">${arriendo.id_arriendo} (Completado)</h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div><strong>Empresa:</strong> ${arriendo.nombre_empresa}</div>
                <div><strong>Fecha Inicio:</strong> ${arriendo.fecha_inicio}</div>
                <div><strong>Fecha Término:</strong> ${arriendo.fecha_devolucion || 'N/A'}</div>
                <div><strong>Administrador:</strong> ${arriendo.administrador || 'No asignado'}</div>
                <div><strong>Valor:</strong> ${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</div>
                <div><strong>Responsable Recepción:</strong> ${arriendo.responsable_recepcion || 'N/A'}</div>
            </div>
        `;
        
        container.appendChild(card);
    });
}

// 5. Función mostrarArriendosCompletados CORREGIDA (con campo Administrador)
function mostrarArriendosCompletados(arriendosCompletados) {
    const container = document.getElementById('arriendosCompletadosContainer');
    if (!container) return; // Si no existe el contenedor, salir

    if (arriendosCompletados.length === 0) {
        container.innerHTML = '<div class="no-arriendos">No hay arriendos completados</div>';
        return;
    }

    container.innerHTML = '';

    arriendosCompletados.forEach((arriendo) => {
        try {
            const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
                ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
                : {
                    herramienta_nombre: arriendo.herramienta_nombre,
                    herramienta_marca: arriendo.herramienta_marca,
                    herramienta_modelo: arriendo.herramienta_modelo,
                    herramienta_serie: arriendo.herramienta_serie
                };

            const card = document.createElement('div');
            card.className = 'arriendo-card completado';

            card.innerHTML = `
                <h3>${arriendo.id_arriendo} (Completado)</h3>
                <div class="arriendo-info">
                    <div><strong>Empresa:</strong> <span>${arriendo.nombre_empresa}</span></div>
                    <div><strong>RUT:</strong> <span>${arriendo.rut_empresa}</span></div>
                    <div><strong>Fecha Inicio:</strong> <span>${formatearFecha(arriendo.fecha_inicio)}</span></div>
                    <div><strong>Fecha Término:</strong> <span>${formatearFecha(arriendo.fecha_devolucion) || 'N/A'}</span></div>
                    <div><strong>Valor Arriendo:</strong> <span>${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</span></div>
                    <div><strong>Tipo:</strong> <span class="tipo-arriendo ${arriendo.tipo_arriendo || 'mensual'}">${(arriendo.tipo_arriendo || 'mensual').charAt(0).toUpperCase() + (arriendo.tipo_arriendo || 'mensual').slice(1)}</span></div>
                    <div><strong>Responsable Entrega:</strong> <span>${arriendo.responsable_entrega}</span></div>
                    <div><strong>Administrador:</strong> <span>${arriendo.administrador || 'No asignado'}</span></div>
                    <div><strong>Responsable Recepción:</strong> <span>${arriendo.responsable_recepcion || 'N/A'}</span></div>
                    <div><strong>Dirección:</strong> <span>${arriendo.direccion_entrega}</span></div>
                </div>

                <div class="herramienta-info">
                    <h4>Herramienta Final</h4>
                    <div><strong>Nombre:</strong> ${herramientaActual.herramienta_nombre}</div>
                    <div><strong>Marca:</strong> ${herramientaActual.herramienta_marca}</div>
                    <div><strong>Modelo:</strong> ${herramientaActual.herramienta_modelo}</div>
                    <div><strong>Serie:</strong> ${herramientaActual.herramienta_serie}</div>
                </div>

                ${arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0 ? `
                    <div class="historial-section">
                        <h4>Historial de Cambios</h4>
                        ${arriendo.historial_arriendos.map(h => `
                            <div class="historial-item">
                                <strong>Fecha:</strong> ${h.fecha} <br>
                                <strong>Tipo:</strong> ${h.tipo} <br>
                                <strong>Herramienta:</strong> ${h.herramienta_nombre} (${h.herramienta_marca} ${h.herramienta_modelo}) (Serie: ${h.herramienta_serie})<br>
                                <strong>Número Guía:</strong> ${h.numero_guia || 'N/A'} <br>
                                <strong>Observaciones:</strong> ${limpiarObservaciones(h.observaciones)} <br>
                                ${h.foto_guia ? `<img src="${h.foto_guia}" alt="Foto Guía" style="max-width:150px; margin-top:8px; border-radius:4px; border:1px solid #ccc;">` : ''}
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
            `;

            container.appendChild(card);
        } catch (error) {
            console.error('Error creando tarjeta de arriendo completado:', error);
        }
    });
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

// Función para abrir modal de completar arriendo
async function abrirModalCompletar(arriendoId) {
    const arriendo = arriendos.find(a => a.id === arriendoId);
    if (!arriendo) return;
    
    document.getElementById('completar-index').value = arriendoId;
    
    // Establecer fecha actual como predeterminada
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById('fechaDevolucion').value = hoy;
    
    // Limpiar campos
    document.getElementById('responsableRecepcion').value = '';
    document.getElementById('numeroGuiaDevolucion').value = '';
    document.getElementById('observacionesDevolucion').value = '';
    document.getElementById('previewDevolucion').style.display = 'none';
    
    document.getElementById('modalCompletar').style.display = 'flex';
}

// Función para abrir modal de cambiar herramienta
async function abrirModalCambiar(arriendoId) {
    const arriendo = arriendos.find(a => a.id === arriendoId);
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
// Función para actualizar preview del valor en edición
function actualizarPreviewEdicion() {
    const valor = document.getElementById('edit-valorArriendo').value;
    const tipo = document.querySelector('input[name="editTipoArriendo"]:checked')?.value || 'mensual';
    const preview = document.getElementById('edit-valorPreview');
    
    if (!preview) return;
    
    if (valor && !isNaN(valor)) {
        const valorFormateado = new Intl.NumberFormat('es-CL', {
            style: 'currency',
            currency: 'CLP',
            minimumFractionDigits: 0
        }).format(valor);
        
        const tipoTexto = tipo === 'diario' ? '/día' : '/mes';
        preview.textContent = `${valorFormateado}${tipoTexto}`;
        preview.style.color = '#28a745';
    } else {
        preview.textContent = '';
    }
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
// FUNCIÓN 2: Cerrar todos los modales
// ============================================
function cerrarTodosLosModales() {
    const modales = ['modalEditar', 'modalCambiar', 'modalCompletar'];
    modales.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
        }
    });
}

// FUNCIÓN AUXILIAR: Limpiar observaciones (ya la tienes pero por si acaso)
function limpiarObservaciones(observaciones) {
    if (!observaciones) return 'N/A';
    let observacionesLimpias = observaciones.replace(/\s*-\s*Valor:\s*\$[\d,.]+\s*(diario|mensual|\/día|\/mes)?\s*/gi, '');
    observacionesLimpias = observacionesLimpias.replace(/^Valor:\s*\$[\d,.]+\s*(diario|mensual|\/día|\/mes)?\s*-?\s*/gi, '');
    return observacionesLimpias.trim() || 'N/A';
}

function filtrarArriendosActivos() {
    const input = document.getElementById("buscarInputActivos");
    if (!input) return;
    
    const filtro = input.value.toLowerCase();
    const tarjetas = document.querySelectorAll("#arriendosContainer > div");

    tarjetas.forEach(tarjeta => {
        const texto = tarjeta.textContent.toLowerCase();
        tarjeta.style.display = texto.includes(filtro) ? "" : "none";
    });
}

function filtrarArriendosCompletados() {
    const input = document.getElementById("buscarInputCompletados");
    if (!input) return;
    
    const filtro = input.value.toLowerCase();
    const tarjetas = document.querySelectorAll("#arriendosCompletadosContainer > div");

    tarjetas.forEach(tarjeta => {
        const texto = tarjeta.textContent.toLowerCase();
        tarjeta.style.display = texto.includes(filtro) ? "" : "none";
    });
}

// FUNCIÓN SIMPLIFICADA para toggle
function toggleHistorialArriendo(arriendoId) {
    const historialDiv = document.getElementById(`historial_${arriendoId}`);
    const arrow = document.getElementById(`arrow_${arriendoId}`);
    
    if (!historialDiv || !arrow) return;
    
    if (historialDiv.style.display === 'none') {
        historialDiv.style.display = 'block';
        arrow.style.transform = 'rotate(90deg)';
        arrow.textContent = '▼';
    } else {
        historialDiv.style.display = 'none';
        arrow.style.transform = 'rotate(0deg)';
        arrow.textContent = '▶';
    }
}

function generarHTMLHistorial(historial, mapaHerramientas, tipoArriendo) {
    if (!historial || historial.length === 0) return '<p>Sin cambios</p>';
    
    return historial.map((h, index) => {
        const infoHerramienta = mapaHerramientas.get(h.herramienta_serie) || {};
        const idMaquinaEvento = infoHerramienta.id_maquina || 'N/A';
        
        const iconos = {
            'Entrega': '📦',
            'Entrega Inicial': '📦',
            'Cambio de Herramienta': '🔄',
            'Cambio': '🔄',
            'Devolución': '✅'
        };
        const icono = iconos[h.tipo] || '📌';
        
        const colores = {
            'Entrega': '#28a745',
            'Entrega Inicial': '#28a745',
            'Cambio de Herramienta': '#ffc107',
            'Cambio': '#ffc107',
            'Devolución': '#17a2b8'
        };
        const color = colores[h.tipo] || '#6c757d';
        
        return `
            <div style="position: relative; margin-bottom: ${index < historial.length - 1 ? '20px' : '0'}; padding-left: 30px;">
                <div style="position: absolute; left: 0; top: 8px; width: 20px; height: 20px; border-radius: 50%; background: ${color}; border: 3px solid white; box-shadow: 0 0 0 2px ${color};"></div>
                ${index < historial.length - 1 ? `
                    <div style="position: absolute; left: 9px; top: 28px; bottom: -20px; width: 2px; background: ${color};"></div>
                ` : ''}
                
                <div style="background: white; padding: 15px; border-radius: 8px; border: 2px solid ${color};">
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 10px;">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span style="font-size: 1.3em;">${icono}</span>
                            <strong style="color: ${color}; font-size: 1.1em;">${h.tipo}</strong>
                        </div>
                        <span style="background: ${color}; color: white; padding: 3px 10px; border-radius: 12px; font-size: 0.85em; font-weight: bold;">
                            ${h.fecha}
                        </span>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; padding: 12px; background: #f8f9fa; border-radius: 6px;">
                        <div><strong>ID Máquina:</strong> <span style="background: white; padding: 2px 8px; border-radius: 3px; font-weight: bold;">${idMaquinaEvento}</span></div>
                        <div><strong>Herramienta:</strong> ${h.herramienta_nombre}</div>
                        <div><strong>Marca/Modelo:</strong> ${h.herramienta_marca} ${h.herramienta_modelo}</div>
                        <div><strong>Serie:</strong> <code>${h.herramienta_serie}</code></div>
                        ${h.numero_guia ? `<div><strong>Nº Guía:</strong> ${h.numero_guia}</div>` : ''}
                    </div>
                    
                    ${h.observaciones && limpiarObservaciones(h.observaciones) !== 'N/A' ? `
                        <div style="margin-top: 10px; padding: 10px; background: #e9ecef; border-radius: 4px;">
                            <strong>Observaciones:</strong><br>
                            ${limpiarObservaciones(h.observaciones)}
                        </div>
                    ` : ''}
                    
                    ${h.foto_guia ? `
                        <div style="margin-top: 12px;">
                            <strong style="display: block; margin-bottom: 8px;">Guía de Despacho:</strong>
                            <img src="${h.foto_guia}" 
                                 alt="Guía" 
                                 style="max-width: 200px; border-radius: 6px; border: 2px solid ${color}; cursor: pointer;"
                                 onclick="window.open('${h.foto_guia}', '_blank')">
                            <div style="font-size: 0.85em; color: #6c757d; margin-top: 5px;">
                                <em>Click para ampliar</em>
                            </div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

