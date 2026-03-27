// permisos.js - VERSIÓN SÚPER SIMPLE

// Configuración de permisos
const PERMISOS_POR_ROL = {
    'super_admin': ['all'],           // Ve TODO
    'admin': ['all'],                 // Ve TODO  
    'logistica_arriendo': ['all'],    // Ve TODO
    'mecanico': ['mantencion', 'inventario']  // NO ve arriendos
};

// Páginas por módulo
const PAGINAS_MODULOS = {
    'mantencion': ['mantencion.html', 'stock.html', 'registrarmantencion.html'],
    'inventario': ['inventario.html', 'registrarherramienta.html'],
    'arriendo': ['arriendotabla.html', 'arriendo.html', 'historialarriendo.html', 'registrararriendo.html']
};

// Variable global para el rol
let rolUsuarioActual = null;

// Función simple para obtener rol
async function obtenerRol() {
    if (rolUsuarioActual) return rolUsuarioActual;
    
    try {
        // Intentar múltiples formas de acceder a Supabase
        let cliente = null;
        if (window.supabaseClient) {
            cliente = window.supabaseClient;
        } else if (typeof supabaseClient !== 'undefined') {
            cliente = supabaseClient;
        } else if (window.supabase) {
            console.log('❌ Supabase disponible pero cliente no inicializado correctamente');
            return 'logistica_arriendo'; // Solo como último recurso
        }
        
        if (!cliente) {
            console.log('❌ No se pudo acceder a Supabase, usando rol por defecto');
            return 'logistica_arriendo';
        }
        
        const { data: { session } } = await cliente.auth.getSession();
        if (!session?.user?.email) {
            console.log('❌ No hay sesión');
            return 'logistica_arriendo';
        }
        
        const email = session.user.email;
        console.log('📧 Usuario:', email);
        
        // Consulta simple
        const { data } = await cliente
            .from('usuarios')
            .select('rol')
            .eq('email', email)
            .single();
            
        rolUsuarioActual = data?.rol || 'logistica_arriendo';
        console.log('✅ Rol obtenido:', rolUsuarioActual);
        return rolUsuarioActual;
        
    } catch (error) {
        console.log('❌ Error obteniendo rol:', error.message);
        return 'logistica_arriendo';
    }
}

// Función simple para verificar acceso
function puedeAcceder(rol, modulo) {
    const permisos = PERMISOS_POR_ROL[rol] || [];
    return permisos.includes('all') || permisos.includes(modulo);
}

// Función principal
async function verificarPermisos() {
    const paginaActual = window.location.pathname.split('/').pop();
    console.log('📄 Página actual:', paginaActual);
    
    // Si es dashboard o página sin restricciones, permitir
    if (!paginaActual || paginaActual === 'dashboard.html') {
        console.log('✅ Página sin restricciones');
        return true;
    }
    
    // Obtener rol
    const rol = await obtenerRol();
    console.log('👤 Rol del usuario:', rol);
    
    // Verificar si la página necesita permisos
    for (const [modulo, paginas] of Object.entries(PAGINAS_MODULOS)) {
        if (paginas.includes(paginaActual)) {
            console.log(`📋 Página pertenece al módulo: ${modulo}`);
            
            if (!puedeAcceder(rol, modulo)) {
                console.log(`❌ SIN ACCESO al módulo: ${modulo}`);
                
                // Mostrar error simple
                document.body.innerHTML = `
                    <div style="padding: 50px; text-align: center; font-family: Arial;">
                        <h2 style="color: red;">❌ Sin Acceso</h2>
                        <p>No puedes acceder al módulo de <b>${modulo}</b></p>
                        <p>Tu rol: <b>${rol}</b></p>
                        <button onclick="window.location.href='dashboard.html'" 
                                style="padding: 10px 20px; background: blue; color: white; border: none; border-radius: 5px; cursor: pointer;">
                            Volver al Dashboard
                        </button>
                    </div>
                `;
                return false;
            }
            
            console.log(`✅ CON ACCESO al módulo: ${modulo}`);
            return true;
        }
    }
    
    console.log('⚠️ Página no requiere permisos específicos');
    return true;
}

// Ocultar módulos en sidebar
async function ocultarModulosSidebar() {
    if (!window.location.pathname.includes('dashboard')) return;
    
    const rol = await obtenerRol();
    console.log('🔧 Aplicando permisos de sidebar para rol:', rol);
    
    // Buscar y ocultar elementos
    const elementos = document.querySelectorAll('a, .nav-link, .sidebar-item');
    
    elementos.forEach(elemento => {
        const texto = elemento.textContent.toLowerCase();
        
        // Mantención
        if (texto.includes('mantenci') && !puedeAcceder(rol, 'mantencion')) {
            const contenedor = elemento.closest('li') || elemento.closest('.nav-item') || elemento;
            contenedor.style.display = 'none';
            console.log('🔒 Ocultado: Mantención');
        }
        
        // Inventario
        if (texto.includes('inventario') && !puedeAcceder(rol, 'inventario')) {
            const contenedor = elemento.closest('li') || elemento.closest('.nav-item') || elemento;
            contenedor.style.display = 'none';
            console.log('🔒 Ocultado: Inventario');
        }
        
        // Arriendos/Operaciones
        if ((texto.includes('arriendo') || texto.includes('operacion')) && !puedeAcceder(rol, 'arriendo')) {
            const contenedor = elemento.closest('li') || elemento.closest('.nav-item') || elemento;
            contenedor.style.display = 'none';
            console.log('🔒 Ocultado: Arriendos');
        }
    });
}

// Inicializar todo
async function inicializar() {
    console.log('🚀 Inicializando permisos (versión simple)...');
    
    // Esperar un poco para que todo cargue
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    try {
        await verificarPermisos();
        await ocultarModulosSidebar();
        console.log('✅ Permisos aplicados correctamente');
    } catch (error) {
        console.log('❌ Error aplicando permisos:', error);
    }
}

// Debug simple
window.debugPermisos = async function() {
    const rol = await obtenerRol();
    console.log('=== DEBUG SIMPLE ===');
    console.log('Rol:', rol);
    console.log('Página:', window.location.pathname.split('/').pop());
    console.log('Puede ver mantención:', puedeAcceder(rol, 'mantencion'));
    console.log('Puede ver inventario:', puedeAcceder(rol, 'inventario'));
    console.log('Puede ver arriendos:', puedeAcceder(rol, 'arriendo'));
    console.log('===================');
};

// Ejecutar cuando sea posible
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
} else {
    setTimeout(inicializar, 1000);
}