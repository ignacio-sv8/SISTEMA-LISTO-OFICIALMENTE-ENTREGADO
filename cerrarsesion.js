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

let pieChart, barChart;

// Verificar autenticación y cargar datos al iniciar
window.onload = async function() {
    await verificarAutenticacion();
    await cargarDatosUsuario();
    await cargarEstadisticas();
    await cargarMantencionesResumen();
    await cargarArriendosResumen();
};

// Verificar si el usuario está autenticado
async function verificarAutenticacion() {
    try {
        const { data: { session }, error } = await supabaseClient.auth.getSession();
        
        if (error) {
            console.error('Error checking session:', error);
            window.location.href = 'logjn.html';
            return;
        }
        
        if (!session) {
            console.log('No active session found');
            window.location.href = 'logjn.html';
            return;
        }
        
        console.log('Session active:', session.user);
    } catch (error) {
        console.error('Unexpected error checking authentication:', error);
        window.location.href = 'logjn.html';
    }
}

// Cargar datos del usuario
async function cargarDatosUsuario() {
    try {
        // Intentar obtener datos del usuario del sessionStorage primero
        const userInfo = sessionStorage.getItem('currentUser');
        if (userInfo) {
            const user = JSON.parse(userInfo);
            document.getElementById('userWelcome').textContent = `Bienvenido, ${user.nombre}`;
            return;
        }

        // Si no hay datos en sessionStorage, obtener de la sesión actual
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session && session.user) {
            // Buscar datos adicionales del usuario en la tabla usuarios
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

// Función para cerrar sesión
async function cerrarSesion() {
    try {
        // Mostrar confirmación
        if (!confirm('¿Estás seguro de que quieres cerrar sesión?')) {
            return;
        }

        console.log('Iniciando proceso de cerrar sesión...');

        // Cerrar sesión en Supabase
        const { error } = await supabaseClient.auth.signOut();
        
        if (error) {
            console.error('Error during logout:', error);
            alert('Error al cerrar sesión: ' + error.message);
            return;
        }

        console.log('Sesión cerrada exitosamente');

        // Limpiar datos locales
        sessionStorage.removeItem('currentUser');
        sessionStorage.clear(); // Limpiar todo el sessionStorage por seguridad
        
        // Redirigir al login
        window.location.href = 'logjn.html';
        
    } catch (error) {
        console.error('Unexpected logout error:', error);
        alert('Error inesperado al cerrar sesión');
    }
}

async function cargarEstadisticas() {
    try {
        // Cargar estadísticas de herramientas
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('estado');

        if (error) {
            console.error('Error loading statistics:', error);
            return;
        }

        // Contar por estado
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

        // Actualizar tarjetas de estadísticas
        document.getElementById('stat-disponibles').textContent = stats['Disponible'];
        document.getElementById('stat-mantencion').textContent = stats['En Mantención'];
        document.getElementById('stat-arriendo').textContent = stats['Arriendo'] + stats['X cambio'];
        document.getElementById('stat-extraviadas').textContent = stats['Extraviada'];

        // Crear gráficos
        crearGraficos(stats);

    } catch (error) {
        console.error('Unexpected error:', error);
    }
}

function crearGraficos(stats) {
    // Datos para los gráficos
    const labels = ['Disponible', 'En Mantención', 'En Arriendo', 'Extraviada', 'Fuera de Servicio'];
    const data = [
        stats['Disponible'],
        stats['En Mantención'],
        stats['Arriendo'] + stats['X cambio'],
        stats['Extraviada'],
        stats['Fuera de Servicio']
    ];
    const colors = ['#28a745', '#ffc107', '#17a2b8', '#dc3545', '#6c757d'];

    // Destruir gráficos existentes si existen
    if (pieChart) pieChart.destroy();
    if (barChart) barChart.destroy();

    // Gráfico circular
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

    // Gráfico de barras - CORREGIDO
    const barCtx = document.getElementById('barChart').getContext('2d');
    
    // Calcular el valor máximo y establecer un stepSize apropiado
    const maxValue = Math.max(...data);
    let stepSize;
    
    if (maxValue <= 10) {
        stepSize = 1;
    } else if (maxValue <= 50) {
        stepSize = 5;
    } else if (maxValue <= 100) {
        stepSize = 10;
    } else if (maxValue <= 500) {
        stepSize = 25;
    } else if (maxValue <= 1000) {
        stepSize = 50;
    } else {
        stepSize = Math.ceil(maxValue / 20); // Máximo 20 ticks
    }
    
    barChart = new Chart(barCtx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Cantidad de Herramientas',
                data: data,
                backgroundColor: colors,
                borderColor: colors,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: stepSize,
                        callback: function(value) {
                            // Mostrar solo números enteros
                            if (Number.isInteger(value)) {
                                return value;
                            }
                        }
                    },
                    // Limitar el máximo para evitar demasiados ticks
                    max: Math.ceil(maxValue / stepSize) * stepSize
                }
            }
        }
    });
}

async function cargarMantencionesResumen() {
    try {
        // Primero obtenemos todas las mantenciones no completadas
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

        // Ordenar priorizando "Pendiente", luego por fecha programada
        const mantencionesOrdenadas = mantenciones.sort((a, b) => {
            // Primero priorizar por estado (Pendiente primero)
            if (a.estado === 'Pendiente' && b.estado !== 'Pendiente') return -1;
            if (b.estado === 'Pendiente' && a.estado !== 'Pendiente') return 1;
            
            // Si ambos tienen el mismo tipo de estado, ordenar por fecha
            const fechaA = new Date(a.fecha_programada);
            const fechaB = new Date(b.fecha_programada);
            return fechaA - fechaB;
        });

        // Tomar solo las primeras 5
        const primeras5Mantenciones = mantencionesOrdenadas.slice(0, 5);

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
                ${primeras5Mantenciones.map(m => `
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
            .order('fecha_inicio', { ascending: false })
            .limit(5); // Cambié de 10 a 5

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

    } catch (error) {
        console.error('Unexpected error loading rentals:', error);
        document.getElementById('arriendo-table-container').innerHTML = 
            '<div class="no-data">Error inesperado</div>';
    }
}

// Actualizar datos cada 5 minutos
setInterval(async () => {
    await cargarEstadisticas();
    await cargarMantencionesResumen();
    await cargarArriendosResumen();
}, 300000); // 5 minutos

// Escuchar cambios de autenticación
supabaseClient.auth.onAuthStateChange((event, session) => {
    console.log('Auth state changed:', event, session);
    
    if (event === 'SIGNED_OUT') {
        // Usuario cerró sesión, redirigir al login
        console.log('User signed out, redirecting to login...');
        window.location.href = 'logjn.html';
    } else if (event === 'SIGNED_IN') {
        console.log('User signed in:', session.user);
        // Recargar datos del usuario
        cargarDatosUsuario();
    } else if (event === 'TOKEN_REFRESHED') {
        console.log('Token refreshed');
    }
});