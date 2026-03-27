// dashboard.js - SINCRONIZADO CON INVENTARIO.JS
// Toggle sidebar for mobile
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('open');
}

// Close sidebar when clicking outside on mobile
document.addEventListener('click', function(event) {
    const sidebar = document.getElementById('sidebar');
    const menuToggle = document.querySelector('.menu-toggle');
    
    if (window.innerWidth <= 1024 && !sidebar.contains(event.target) && !menuToggle.contains(event.target)) {
        sidebar.classList.remove('open');
    }
});

// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let pieChart, scatterChart;

// Verificar autenticación y cargar datos al iniciar
window.onload = async function() {
    await verificarAutenticacion();
    await cargarDatosUsuario();
    await cargarEstadisticas();
    await cargarAnalisisIndiceFallo();
    await cargarMantencionesResumen();
    await cargarArriendosResumen();
};

async function verificarAutenticacion() {
    try {
        const { data: { session }, error } = await supabaseClient.auth.getSession();
        
        if (error || !session) {
            console.log('No active session found');
            window.location.href = 'login.html';
            return;
        }
        
        console.log('Session active:', session.user);
    } catch (error) {
        console.error('Unexpected error checking authentication:', error);
        window.location.href = 'login.html';
    }
}

async function cargarDatosUsuario() {
    try {
        const userInfo = sessionStorage.getItem('currentUser');
        if (userInfo) {
            const user = JSON.parse(userInfo);
            document.getElementById('userWelcome').textContent = `Bienvenido, ${user.nombre || user.email}`;
            return;
        }

        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session && session.user) {
            const { data: userData, error } = await supabaseClient
                .from('usuarios')
                .select('nombre')
                .eq('email', session.user.email)
                .single();

            if (!error && userData) {
                document.getElementById('userWelcome').textContent = `Bienvenido, ${userData.nombre}`;
            } else {
                document.getElementById('userWelcome').textContent = `Bienvenido, ${session.user.email}`;
            }
        } else {
            document.getElementById('userWelcome').textContent = 'Bienvenido';
        }
    } catch (error) {
        console.error('Error loading user data:', error);
        document.getElementById('userWelcome').textContent = 'Bienvenido';
    }
}

async function cerrarSesion() {
    try {
        if (!confirm('¿Estás seguro de que quieres cerrar sesión?')) {
            return;
        }

        const { error } = await supabaseClient.auth.signOut();
        
        if (error) {
            console.error('Error during logout:', error);
            alert('Error al cerrar sesión: ' + error.message);
            return;
        }

        sessionStorage.clear();
        localStorage.clear();
        window.location.href = 'login.html';
        
    } catch (error) {
        console.error('Unexpected logout error:', error);
        alert('Error inesperado al cerrar sesión');
    }
}

async function cargarEstadisticas() {
    try {
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('estado');

        if (error) {
            console.error('Error loading statistics:', error);
            return;
        }

        const stats = {
            'Disponible': 0,
            'En Mantención': 0,
            'Arriendo': 0,
            'Extraviada': 0,
            'Fuera de Servicio': 0,
            'X cambio': 0
        };

        herramientas.forEach(h => {
            if (stats.hasOwnProperty(h.estado)) {
                stats[h.estado]++;
            }
        });

        document.getElementById('stat-disponibles').textContent = stats['Disponible'];
        document.getElementById('stat-mantencion').textContent = stats['En Mantención'];
        document.getElementById('stat-arriendo').textContent = stats['Arriendo'] + stats['X cambio'];
        document.getElementById('stat-extraviadas').textContent = stats['Extraviada'];

        crearGraficos(stats);

    } catch (error) {
        console.error('Unexpected error:', error);
    }
}

function crearGraficos(stats) {
    const labels = ['Disponible', 'En Mantención', 'En Arriendo', 'Extraviada', 'Fuera de Servicio'];
    const data = [
        stats['Disponible'],
        stats['En Mantención'],
        stats['Arriendo'] + stats['X cambio'],
        stats['Extraviada'],
        stats['Fuera de Servicio']
    ];
    const colors = ['#28a745', '#ffc107', '#17a2b8', '#dc3545', '#6c757d'];

    if (pieChart) pieChart.destroy();

    const pieCtx = document.getElementById('pieChart').getContext('2d');
    pieChart = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

// ============================================
// ✅ ANÁLISIS DE ÍNDICE DE FALLO - SINCRONIZADO CON INVENTARIO.JS
// ============================================
async function cargarAnalisisIndiceFallo() {
    try {
        console.log('Cargando análisis de índice de fallo (sincronizado)...');

        // 1. Obtener herramientas (excluir extraviadas y fuera de servicio)
        const { data: herramientas, error: errorHerramientas } = await supabaseClient
            .from('herramientas')
            .select('*')
            .neq('estado', 'Extraviada')
            .neq('estado', 'Fuera de Servicio');

        if (errorHerramientas) {
            console.error('Error loading tools:', errorHerramientas);
            return;
        }

        // 2. ✅ SOLO HISTORIAL DE MANTENCIONES FINALIZADAS (igual que inventario.js)
        const { data: mantencionesHistorial } = await supabaseClient
            .from('historial_mantenciones')
            .select('herramienta_serie, tipo_mantenimiento, fecha_fin, estado');

        // 3. Obtener arriendos para tasa de utilización
        const { data: arriendos } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_serie
                )
            `);

        // 4. ✅ CALCULAR ÍNDICE DE FALLO (IGUAL QUE INVENTARIO.JS)
        const analisis = herramientas.map(h => {
            // Solo mantenciones del historial (finalizadas)
            const mantencionesFinalizadas = mantencionesHistorial?.filter(m => 
                m.herramienta_serie === h.serie
            ) || [];

            const reparacionesTotales = mantencionesFinalizadas.filter(m => 
                m.tipo_mantenimiento === 'Reparación Total'
            ).length;

            const emergencias = mantencionesFinalizadas.filter(m => 
                m.tipo_mantenimiento === 'Emergencia'
            ).length;

            const correctivas = mantencionesFinalizadas.filter(m => 
                m.tipo_mantenimiento === 'Correctiva'
            ).length;

            // ✅ CÁLCULO EXACTO IGUAL A INVENTARIO.JS
            let indiceFallo = 0;
            
            if (reparacionesTotales >= 3) indiceFallo += 50;
            else if (reparacionesTotales === 2) indiceFallo += 40;
            else if (reparacionesTotales === 1) indiceFallo += 25;
            
            if (emergencias >= 4) indiceFallo += 30;
            else if (emergencias >= 2) indiceFallo += 20;
            else if (emergencias === 1) indiceFallo += 10;
            
            if (correctivas >= 5) indiceFallo += 20;
            else if (correctivas >= 3) indiceFallo += 12;
            else if (correctivas >= 1) indiceFallo += 5;

            // Calcular días en arriendo
            const diasEnInventario = calcularDiasDesde(h.fecha_ingreso);
            const diasArrendados = calcularDiasArrendados(h.serie, arriendos);
            const tasaUtilizacion = diasEnInventario > 0 ? (diasArrendados / diasEnInventario) * 100 : 0;

            // ✅ CATEGORÍAS IGUALES A INVENTARIO.JS
            let categoria, color, recomendacion, prioridad;
            
            if (indiceFallo >= 60 && tasaUtilizacion < 20) {
                categoria = 'CRÍTICA';
                color = '#dc3545';
                recomendacion = 'Vender o dar de baja. No es rentable.';
                prioridad = 1;
            } else if (indiceFallo >= 60 && tasaUtilizacion >= 50) {
                categoria = 'ALTO RIESGO';
                color = '#fd7e14';
                recomendacion = 'Se usa mucho pero falla constantemente. Reemplazar urgente.';
                prioridad = 2;
            } else if (indiceFallo >= 40 && tasaUtilizacion < 30) {
                categoria = 'PROBLEMÁTICA';
                color = '#ffc107';
                recomendacion = 'Evaluar reemplazo o mejoras.';
                prioridad = 3;
            } else if (indiceFallo < 25 && tasaUtilizacion >= 50) {
                categoria = 'EXCELENTE';
                color = '#28a745';
                recomendacion = 'Confiable y rentable. Considerar adquirir más.';
                prioridad = 5;
            } else if (indiceFallo < 40 && tasaUtilizacion >= 30) {
                categoria = 'BUENA';
                color = '#17a2b8';
                recomendacion = 'Desempeño aceptable. Continuar monitoreo.';
                prioridad = 4;
            } else {
                categoria = 'REGULAR';
                color = '#6c757d';
                recomendacion = 'Requiere atención. Analizar causas.';
                prioridad = 3;
            }

            return {
                id_maquina: h.id_maquina,
                nombre: h.nombre,
                serie: h.serie,
                indiceFallo: indiceFallo.toFixed(1),
                tasaUtilizacion: tasaUtilizacion.toFixed(1),
                categoria,
                color,
                recomendacion,
                prioridad,
                reparacionesTotales,
                emergencias,
                correctivas,
                diasArrendados,
                diasEnInventario
            };
        });

        // 5. Mostrar resultados
        mostrarAlertasCriticas(analisis);
        crearGraficoScatter(analisis);
        mostrarTablaProblematicas(analisis);

    } catch (error) {
        console.error('Error en análisis de fallo:', error);
    }
}

function calcularDiasDesde(fecha) {
    if (!fecha) return 0;
    
    const inicio = new Date(fecha + 'T00:00:00');
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    if (isNaN(inicio.getTime())) {
        console.error('Fecha inválida:', fecha);
        return 0;
    }
    
    const fechaMinima = new Date('1990-01-01');
    if (inicio < fechaMinima || inicio > hoy) {
        return 0;
    }
    
    const dias = Math.floor((hoy - inicio) / (1000 * 60 * 60 * 24));
    
    if (dias < 0 || dias > 12775) {
        return 0;
    }
    
    return dias;
}

function calcularDiasArrendados(serie, arriendos) {
    if (!arriendos) return 0;
    
    let diasTotales = 0;
    
    arriendos.forEach(arriendo => {
        if (arriendo.herramienta_serie === serie) {
            const fechaInicio = new Date(arriendo.fecha_inicio);
            let fechaFin = arriendo.fecha_devolucion ? 
                new Date(arriendo.fecha_devolucion) : new Date();
            
            if (arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0) {
                const primerCambio = arriendo.historial_arriendos
                    .filter(h => h.tipo === 'Cambio de Herramienta' || h.tipo === 'Cambio')
                    .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))[0];
                
                if (primerCambio) {
                    fechaFin = new Date(primerCambio.fecha);
                }
            }
            
            const dias = Math.floor((fechaFin - fechaInicio) / (1000 * 60 * 60 * 24));
            diasTotales += Math.max(0, dias);
        }
        
        if (arriendo.historial_arriendos) {
            const todosCambios = arriendo.historial_arriendos
                .filter(h => h.tipo === 'Cambio de Herramienta' || h.tipo === 'Cambio')
                .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
            
            const indiceEntrada = todosCambios.findIndex(h => h.herramienta_serie === serie);
            
            if (indiceEntrada !== -1) {
                const fechaEntrada = new Date(todosCambios[indiceEntrada].fecha);
                let fechaSalida;
                
                if (indiceEntrada < todosCambios.length - 1) {
                    fechaSalida = new Date(todosCambios[indiceEntrada + 1].fecha);
                } else {
                    fechaSalida = arriendo.fecha_devolucion ? 
                        new Date(arriendo.fecha_devolucion) : new Date();
                }
                
                const dias = Math.floor((fechaSalida - fechaEntrada) / (1000 * 60 * 60 * 24));
                diasTotales += Math.max(0, dias);
            }
        }
    });
    
    return diasTotales;
}

function mostrarAlertasCriticas(analisis) {
    const criticas = analisis.filter(a => a.categoria === 'CRÍTICA');
    const problematicas = analisis.filter(a => a.categoria === 'PROBLEMÁTICA');
    const altoRiesgo = analisis.filter(a => a.categoria === 'ALTO RIESGO');

    const container = document.getElementById('alertas-criticas');
    
    if (criticas.length === 0 && problematicas.length === 0 && altoRiesgo.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 20px; color: #28a745;">
                <h3 style="margin: 0;">✓ Todo en Orden</h3>
                <p style="margin: 10px 0 0 0;">No hay herramientas que requieran atención urgente</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div style="background: linear-gradient(135deg, #fff5f5 0%, #ffe0e0 100%); border-left: 5px solid #dc3545; padding: 20px; border-radius: 8px;">
            <h3 style="margin: 0 0 15px 0; color: #dc3545;">⚠️ ATENCIÓN URGENTE</h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">
                ${criticas.length > 0 ? `
                    <div class="alerta-card" onclick="mostrarDetalleCategoria('CRÍTICA', ${JSON.stringify(criticas).replace(/"/g, '&quot;')})" 
                         style="background: white; padding: 15px; border-radius: 6px; border: 2px solid #dc3545; cursor: pointer; transition: all 0.3s;">
                        <div style="font-size: 2em; font-weight: bold; color: #dc3545;">${criticas.length}</div>
                        <div style="color: #666;">CRÍTICAS</div>
                        <div style="font-size: 0.85em; color: #999; margin-top: 5px;">Requieren decisión inmediata</div>
                        <div style="font-size: 0.75em; color: #dc3545; margin-top: 8px; font-weight: bold;">👆 Click para ver detalle</div>
                    </div>
                ` : ''}
                ${altoRiesgo.length > 0 ? `
                    <div class="alerta-card" onclick="mostrarDetalleCategoria('ALTO RIESGO', ${JSON.stringify(altoRiesgo).replace(/"/g, '&quot;')})"
                         style="background: white; padding: 15px; border-radius: 6px; border: 2px solid #fd7e14; cursor: pointer; transition: all 0.3s;">
                        <div style="font-size: 2em; font-weight: bold; color: #fd7e14;">${altoRiesgo.length}</div>
                        <div style="color: #666;">ALTO RIESGO</div>
                        <div style="font-size: 0.85em; color: #999; margin-top: 5px;">Monitoreo intensivo</div>
                        <div style="font-size: 0.75em; color: #fd7e14; margin-top: 8px; font-weight: bold;">👆 Click para ver detalle</div>
                    </div>
                ` : ''}
                ${problematicas.length > 0 ? `
                    <div class="alerta-card" onclick="mostrarDetalleCategoria('PROBLEMÁTICA', ${JSON.stringify(problematicas).replace(/"/g, '&quot;')})"
                         style="background: white; padding: 15px; border-radius: 6px; border: 2px solid #ffc107; cursor: pointer; transition: all 0.3s;">
                        <div style="font-size: 2em; font-weight: bold; color: #ffc107;">${problematicas.length}</div>
                        <div style="color: #666;">PROBLEMÁTICAS</div>
                        <div style="font-size: 0.85em; color: #999; margin-top: 5px;">Evaluar en próxima reunión</div>
                        <div style="font-size: 0.75em; color: #ffc107; margin-top: 8px; font-weight: bold;">👆 Click para ver detalle</div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

// ✅ MODAL CORREGIDO - SIN COLUMNA "USO %"
function mostrarDetalleCategoria(categoria, herramientas) {
    const modal = document.createElement('div');
    modal.id = 'modalDetalleCategoria';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.7);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 9999;
    `;
    
    const colorMap = {
        'CRÍTICA': '#dc3545',
        'ALTO RIESGO': '#fd7e14',
        'PROBLEMÁTICA': '#ffc107'
    };
    
    const color = colorMap[categoria];
    
    modal.innerHTML = `
        <div style="background: white; border-radius: 12px; max-width: 900px; max-height: 80vh; overflow: auto; padding: 0; box-shadow: 0 20px 60px rgba(0,0,0,0.3);">
            <div style="background: ${color}; color: white; padding: 20px; position: sticky; top: 0; z-index: 1;">
                <h2 style="margin: 0; display: flex; justify-content: space-between; align-items: center;">
                    <span>Herramientas ${categoria}</span>
                    <button onclick="document.getElementById('modalDetalleCategoria').remove()" 
                            style="background: white; color: ${color}; border: none; width: 35px; height: 35px; border-radius: 50%; cursor: pointer; font-size: 1.2rem; font-weight: bold;">
                        ×
                    </button>
                </h2>
            </div>
            <div style="padding: 25px;">
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background: #f8f9fa; border-bottom: 2px solid ${color};">
                            <th style="padding: 12px; text-align: left;">ID</th>
                            <th style="padding: 12px; text-align: left;">Herramienta</th>
                            <th style="padding: 12px; text-align: center;">Índice Fallo</th>
                            <th style="padding: 12px; text-align: left;">Recomendación</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${herramientas.map((h, index) => `
                            <tr style="border-bottom: 1px solid #dee2e6; ${index % 2 === 0 ? 'background: #f8f9fa;' : ''}">
                                <td style="padding: 12px;"><strong>${h.id_maquina}</strong></td>
                                <td style="padding: 12px;">
                                    <strong>${h.nombre}</strong><br>
                                    <small style="color: #666;">Serie: ${h.serie}</small>
                                </td>
                                <td style="padding: 12px; text-align: center;">
                                    <span style="background: ${color}; color: white; padding: 6px 12px; border-radius: 20px; font-weight: bold;">
                                        ${h.indiceFallo}
                                    </span>
                                </td>
                                <td style="padding: 12px; font-size: 0.9em; color: #495057;">
                                    ${h.recomendacion}
                                    <div style="margin-top: 8px; padding: 8px; background: #e9ecef; border-radius: 4px; font-size: 0.85em;">
                                        <strong>Mantenciones:</strong> 
                                        ${h.reparacionesTotales} Rep. Total, 
                                        ${h.emergencias} Emerg., 
                                        ${h.correctivas} Correct.
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

function crearGraficoScatter(analisis) {
    if (scatterChart) scatterChart.destroy();

    const ctx = document.getElementById('scatterChart').getContext('2d');
    
    const datasets = [
        {
            label: 'CRÍTICA',
            data: analisis.filter(a => a.categoria === 'CRÍTICA').map(a => ({
                x: parseFloat(a.tasaUtilizacion),
                y: parseFloat(a.indiceFallo),
                label: a.id_maquina
            })),
            backgroundColor: 'rgba(220, 53, 69, 0.8)',
            borderColor: '#dc3545',
            borderWidth: 2,
            pointRadius: 8,
            pointHoverRadius: 10
        },
        {
            label: 'ALTO RIESGO',
            data: analisis.filter(a => a.categoria === 'ALTO RIESGO').map(a => ({
                x: parseFloat(a.tasaUtilizacion),
                y: parseFloat(a.indiceFallo),
                label: a.id_maquina
            })),
            backgroundColor: 'rgba(253, 126, 20, 0.8)',
            borderColor: '#fd7e14',
            borderWidth: 2,
            pointRadius: 8,
            pointHoverRadius: 10
        },
        {
            label: 'PROBLEMÁTICA',
            data: analisis.filter(a => a.categoria === 'PROBLEMÁTICA').map(a => ({
                x: parseFloat(a.tasaUtilizacion),
                y: parseFloat(a.indiceFallo),
                label: a.id_maquina
            })),
            backgroundColor: 'rgba(255, 193, 7, 0.8)',
            borderColor: '#ffc107',
            borderWidth: 2,
            pointRadius: 6,
            pointHoverRadius: 8
        },
        {
            label: 'REGULAR',
            data: analisis.filter(a => a.categoria === 'REGULAR').map(a => ({
                x: parseFloat(a.tasaUtilizacion),
                y: parseFloat(a.indiceFallo),
                label: a.id_maquina
            })),
            backgroundColor: 'rgba(108, 117, 125, 0.6)',
            borderColor: '#6c757d',
            borderWidth: 1,
            pointRadius: 5,
            pointHoverRadius: 7
        },
        {
            label: 'BUENA',
            data: analisis.filter(a => a.categoria === 'BUENA').map(a => ({
                x: parseFloat(a.tasaUtilizacion),
                y: parseFloat(a.indiceFallo),
                label: a.id_maquina
            })),
            backgroundColor: 'rgba(23, 162, 184, 0.6)',
            borderColor: '#17a2b8',
            borderWidth: 1,
            pointRadius: 5,
            pointHoverRadius: 7
        },
        {
            label: 'EXCELENTE',
            data: analisis.filter(a => a.categoria === 'EXCELENTE').map(a => ({
                x: parseFloat(a.tasaUtilizacion),
                y: parseFloat(a.indiceFallo),
                label: a.id_maquina
            })),
            backgroundColor: 'rgba(40, 167, 69, 0.8)',
            borderColor: '#28a745',
            borderWidth: 2,
            pointRadius: 8,
            pointHoverRadius: 10
        }
    ];

    scatterChart = new Chart(ctx, {
        type: 'scatter',
        data: { datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return [
                                `ID: ${context.raw.label}`,
                                `Uso: ${context.parsed.x.toFixed(1)}%`,
                                `Índice Fallo: ${context.parsed.y.toFixed(1)}`,
                                `Categoría: ${context.dataset.label}`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Tasa de Utilización (%)',
                        font: { size: 14, weight: 'bold' }
                    },
                    min: 0,
                    max: 100
                },
                y: {
                    title: {
                        display: true,
                        text: 'Índice de Fallo',
                        font: { size: 14, weight: 'bold' }
                    },
                    min: 0,
                    max: 100
                }
            }
        }
    });
}

// ✅ TABLA CORREGIDA - SIN COLUMNA "USO %"
function mostrarTablaProblematicas(analisis) {
    const top10 = analisis
        .sort((a, b) => a.prioridad - b.prioridad)
        .slice(0, 10);

    const container = document.getElementById('tabla-problematicas');
    
    const table = document.createElement('table');
    table.className = 'quick-table';
    table.innerHTML = `
        <thead>
            <tr>
                <th>ID</th>
                <th>Herramienta</th>
                <th>Índice Fallo</th>
                <th>Categoría</th>
                <th>Recomendación</th>
            </tr>
        </thead>
        <tbody>
            ${top10.map(h => `
                <tr>
                    <td><strong>${h.id_maquina}</strong></td>
                    <td>${h.nombre}</td>
                    <td><span style="color: ${h.color}; font-weight: bold;">${h.indiceFallo}</span></td>
                    <td>
                        <span style="background: ${h.color}; color: white; padding: 4px 10px; border-radius: 12px; font-size: 0.8rem; font-weight: bold;">
                            ${h.categoria}
                        </span>
                    </td>
                    <td style="font-size: 0.85rem;">${h.recomendacion}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    
    container.innerHTML = '';
    container.appendChild(table);
}

// SCROLL AUTOMÁTICO para tablas
let scrollIntervalos = {};

function iniciarScrollAutomatico(containerId, velocidad = 50) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    const tabla = container.querySelector('table');
    if (!tabla) return;
    
    if (scrollIntervalos[containerId]) {
        clearInterval(scrollIntervalos[containerId]);
    }
    
    let scrollPos = 0;
    const maxScroll = tabla.scrollHeight - container.clientHeight;
    
    if (maxScroll <= 0) return;
    
    scrollIntervalos[containerId] = setInterval(() => {
        scrollPos += 1;
        
        if (scrollPos >= maxScroll) {
            scrollPos = 0;
            setTimeout(() => {
                container.scrollTop = 0;
            }, 2000);
        }
        
        container.scrollTop = scrollPos;
    }, velocidad);
    
    container.addEventListener('mouseenter', () => {
        if (scrollIntervalos[containerId]) {
            clearInterval(scrollIntervalos[containerId]);
        }
    });
    
    container.addEventListener('mouseleave', () => {
        iniciarScrollAutomatico(containerId, velocidad);
    });
}

async function cargarMantencionesResumen() {
    try {
        const { data: mantenciones, error } = await supabaseClient
            .from('mantenimientos')
            .select(`
                id,
                tipo_mantenimiento,
                prioridad,
                estado,
                tecnico,
                fecha_programada,
                herramientas:herramienta_id (
                    id_maquina,
                    nombre
                )
            `)
            .neq('estado', 'Completada')
            .order('fecha_programada', { ascending: true });

        if (error) {
            console.error('Error loading maintenance:', error);
            document.getElementById('mantencion-table-container').innerHTML = 
                '<div class="no-data">Error al cargar mantenciones</div>';
            return;
        }

        const container = document.getElementById('mantencion-table-container');
        
        if (!mantenciones || mantenciones.length === 0) {
            container.innerHTML = '<div class="no-data">No hay mantenciones activas</div>';
            return;
        }

        const mantencionesOrdenadas = mantenciones.sort((a, b) => {
            if (a.estado === 'Pendiente' && b.estado !== 'Pendiente') return -1;
            if (b.estado === 'Pendiente' && a.estado !== 'Pendiente') return 1;
            
            const fechaA = new Date(a.fecha_programada);
            const fechaB = new Date(b.fecha_programada);
            return fechaA - fechaB;
        });

        const table = document.createElement('table');
        table.className = 'quick-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th>ID Máquina</th>
                    <th>Herramienta</th>
                    <th>Tipo</th>
                    <th>Prioridad</th>
                    <th>Técnico</th>
                    <th>Fecha</th>
                </tr>
            </thead>
            <tbody>
                ${mantencionesOrdenadas.map(m => `
                    <tr>
                        <td>${m.herramientas?.id_maquina || 'N/A'}</td>
                        <td>${m.herramientas?.nombre || 'Desconocida'}</td>
                        <td>${m.tipo_mantenimiento}</td>
                        <td><span class="prioridad-${m.prioridad.toLowerCase()}">${m.prioridad}</span></td>
                        <td>${m.tecnico}</td>
                        <td>${m.fecha_programada}</td>
                    </tr>
                `).join('')}
            </tbody>
        `;
        
        container.innerHTML = '';
        container.appendChild(table);
        
        setTimeout(() => iniciarScrollAutomatico('mantencion-table-container', 50), 1000);

    } catch (error) {
        console.error('Unexpected error loading maintenance:', error);
        document.getElementById('mantencion-table-container').innerHTML = 
            '<div class="no-data">Error inesperado</div>';
    }
}

async function cargarArriendosResumen() {
    try {
        const { data: arriendos, error } = await supabaseClient
            .from('arriendos')
            .select(`
                id_arriendo,
                nombre_empresa,
                herramienta_nombre,
                herramienta_marca,
                herramienta_modelo,
                fecha_inicio,
                responsable_entrega
            `)
            .eq('estado', 'Activo')
            .order('fecha_inicio', { ascending: false });

        if (error) {
            console.error('Error loading rentals:', error);
            document.getElementById('arriendo-table-container').innerHTML = 
                '<div class="no-data">Error al cargar arriendos</div>';
            return;
        }

        const container = document.getElementById('arriendo-table-container');
        
        if (!arriendos || arriendos.length === 0) {
            container.innerHTML = '<div class="no-data">No hay arriendos activos</div>';
            return;
        }

        const table = document.createElement('table');
        table.className = 'quick-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Empresa</th>
                    <th>Herramienta</th>
                    <th>Fecha Inicio</th>
                    <th>Responsable</th>
                </tr>
            </thead>
            <tbody>
                ${arriendos.map(a => `
                    <tr>
                        <td>${a.id_arriendo}</td>
                        <td>${a.nombre_empresa}</td>
                        <td>${a.herramienta_nombre} ${a.herramienta_marca}</td>
                        <td>${a.fecha_inicio}</td>
                        <td>${a.responsable_entrega}</td>
                    </tr>
                `).join('')}
            </tbody>
        `;
        
        container.innerHTML = '';
        container.appendChild(table);
        
        setTimeout(() => iniciarScrollAutomatico('arriendo-table-container', 50), 1000);

    } catch (error) {
        console.error('Unexpected error loading rentals:', error);
        document.getElementById('arriendo-table-container').innerHTML = 
            '<div class="no-data">Error inesperado</div>';
    }
}

// Actualizar datos cada 5 minutos
setInterval(async () => {
    await cargarEstadisticas();
    await cargarAnalisisIndiceFallo();
    await cargarMantencionesResumen();
    await cargarArriendosResumen();
}, 300000);

// Escuchar cambios de autenticación
supabaseClient.auth.onAuthStateChange((event, session) => {
    console.log('Auth state changed:', event, session);
    
    if (event === 'SIGNED_OUT') {
        console.log('User signed out, redirecting to login...');
        window.location.href = 'login.html';
    } else if (event === 'SIGNED_IN') {
        console.log('User signed in:', session.user);
        cargarDatosUsuario();
    } else if (event === 'TOKEN_REFRESHED') {
        console.log('Token refreshed');
    }
});

window.addEventListener('load', () => {
    const user = sessionStorage.getItem('currentUser');
    if (!user) {
        alert('Debes iniciar sesión para acceder a esta página.');
        window.location.href = 'login.html';
    }
});