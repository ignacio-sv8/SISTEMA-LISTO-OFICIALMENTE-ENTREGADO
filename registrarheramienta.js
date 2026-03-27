// regherr.js - Conectado con Supabase
// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

// Inicializar cliente de Supabase
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const form = document.getElementById('formRegistrarHerramienta');

form.addEventListener('submit', function(event) {
    event.preventDefault();

    const idMaquina = form.idMaquina.value.trim();
    const nombre = form.nombre.value.trim();
    const serie = form.numeroSerie.value.trim();
    const marca = form.marca.value.trim();
    const modelo = form.modelo.value.trim();
    const tipo = form.tipoMaquinaria.value.trim();
    const fechaIngreso = form.fechaIngreso.value;
    const categoria = form.categoria.value.trim();
    const peso = parseFloat(form.peso.value);

    // Validaciones básicas
    if (!idMaquina || !nombre || !serie || !marca || !modelo || !tipo || !fechaIngreso || !categoria || !peso) {
        alert('Por favor, completa todos los campos obligatorios.');
        return;
    }

    // Leer imagen y convertir a base64 si hay archivo
    const inputImagen = form.imagen;
    if (inputImagen.files.length > 0) {
        const reader = new FileReader();
        reader.onload = function(e) {
            guardarHerramienta(e.target.result);
        };
        reader.readAsDataURL(inputImagen.files[0]);
    } else {
        guardarHerramienta(null);
    }

    async function guardarHerramienta(imagenData) {
        try {
            // Cambiar esta parte en registrarheramienta.js (línea 47-58)
// En registrarheramienta.js, reemplaza las líneas 47-58 con esto:

// Verificar si ya existe una herramienta con el mismo número de serie
const { data: existingTool, error: checkError } = await supabaseClient
    .from('herramientas')
    .select('id')
    .eq('serie', serie)  // Solo verificar serie, permitir IDs diferentes
    .maybeSingle();

if (checkError && checkError.code !== 'PGRST116') {
    console.error('Error checking existing tool:', checkError);
    alert('Error al verificar herramienta existente');
    return;
}

if (existingTool) {
    alert('Ya existe una herramienta con ese número de serie: ' + serie);
    return;
}

            // Crear nueva herramienta
            const { data, error } = await supabaseClient
                .from('herramientas')
                .insert([
                    {
                        id_maquina: idMaquina,
                        nombre: nombre,
                        serie: serie,
                        marca: marca,
                        modelo: modelo,
                        tipo: tipo,
                        estado: 'Disponible',
                        imagen: imagenData,
                        fecha_ingreso: fechaIngreso,
                        categoria: categoria,
                        peso: peso
                    }
                ])
                .select();

            if (error) {
                console.error('Error creating tool:', error);
                alert('Error al registrar la herramienta: ' + error.message);
            } else {
                console.log('Tool created successfully:', data);
                alert('Herramienta registrada con éxito.');
                form.reset();
            }
        } catch (error) {
            console.error('Unexpected error:', error);
            alert('Error inesperado al registrar la herramienta');
        }
    }
});

// Función para probar la conexión
async function testConnection() {
    try {
        const { data, error } = await supabaseClient
            .from('herramientas')
            .select('count', { count: 'exact', head: true });
        
        if (error) {
            console.error('Connection test failed:', error);
        } else {
            console.log('Supabase connection successful');
        }
    } catch (error) {
        console.error('Connection test error:', error);
    }
}

// Probar conexión al cargar la página
window.addEventListener('load', testConnection);