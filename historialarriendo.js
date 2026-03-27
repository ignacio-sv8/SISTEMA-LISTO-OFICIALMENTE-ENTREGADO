// historialarriendo.js - Sistema de historial de arriendos con Supabase
// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

// Contraseña de administrador (CAMBIA ESTA CONTRASEÑA POR UNA MÁS SEGURA)
const ADMIN_PASSWORD = "Marco2025";

// Inicializar cliente de Supabase
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

window.onload = function () {
  cargarHistorial();
};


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

// ✅ AGREGAR ESTA FUNCIÓN SI NO LA TIENES
function formatearValor(valor) {
    if (!valor) return 'No especificado';
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
}


// FUNCIÓN COMPLETA Y CORREGIDA: cargarHistorial
// Muestra AMBAS fechas: estimada y real + estado
// ============================================

async function cargarHistorial() {
  const contenedor = document.getElementById('arriendosCompletadosContainer');
  
  try {
    // Obtener parámetro de búsqueda por serie (si existe)
    const serieBuscada = getQueryParam('serie') || '';
    
    console.log('🔄 Cargando historial de arriendos completados...');
    
    let query = supabaseClient
      .from('arriendos')
      .select(`
        *,
        historial_arriendos (
          fecha,
          tipo,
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
      .eq('estado', 'Completado')
      .order('fecha_devolucion', { ascending: false });

    const { data: arriendosCompletados, error } = await query;

    if (error) {
      console.error('❌ Error loading completed arriendos:', error);
      contenedor.innerHTML = '<p>Error al cargar el historial de arriendos.</p>';
      return;
    }

    // Filtrar por serie si se especifica
    let completados = arriendosCompletados || [];
    if (serieBuscada) {
      completados = completados.filter(arriendo => {
        if (arriendo.herramienta_serie === serieBuscada) return true;
        if (arriendo.historial_arriendos && arriendo.historial_arriendos.some(h => h.herramienta_serie === serieBuscada)) {
          return true;
        }
        return false;
      });
    }

    console.log(`✅ Total de arriendos completados: ${completados.length}`);

    if (completados.length === 0) {
      contenedor.innerHTML = '<p>No hay arriendos completados.</p>';
      return;
    }

    contenedor.innerHTML = '';

    completados.forEach((arriendo) => {
      // Debug para cada arriendo
      console.log(`\n📋 Arriendo: ${arriendo.id_arriendo}`);
      console.log('   - fecha_termino_estimada:', arriendo.fecha_termino_estimada);
      console.log('   - fecha_devolucion:', arriendo.fecha_devolucion);
      console.log('   - tipo_arriendo:', arriendo.tipo_arriendo);
      console.log('   - dias_totales:', arriendo.dias_totales);
      
      // Obtener la herramienta final del historial o la inicial
      const herramientaFinal = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
        ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
        : {
            herramienta_nombre: arriendo.herramienta_nombre,
            herramienta_marca: arriendo.herramienta_marca,
            herramienta_modelo: arriendo.herramienta_modelo,
            herramienta_serie: arriendo.herramienta_serie
          };

      // ✅ CALCULAR DIFERENCIA ENTRE FECHAS
      let estadoFechas = '';
      let colorEstado = '#6c757d';
      let iconoEstado = '📅';
      let mensajeEstado = '';
      
      if (arriendo.fecha_termino_estimada && arriendo.fecha_devolucion) {
        const fechaEstimada = new Date(arriendo.fecha_termino_estimada);
        const fechaReal = new Date(arriendo.fecha_devolucion);
        fechaEstimada.setHours(0, 0, 0, 0);
        fechaReal.setHours(0, 0, 0, 0);
        
        const diasDiferencia = Math.floor((fechaReal - fechaEstimada) / (1000 * 60 * 60 * 24));
        
        console.log('   - Diferencia de días:', diasDiferencia);
        
        if (diasDiferencia > 0) {
          // Hubo retraso
          colorEstado = '#dc3545';
          iconoEstado = '⚠️';
          mensajeEstado = `RETRASO: ${diasDiferencia} día${diasDiferencia !== 1 ? 's' : ''}`;
          estadoFechas = `<span style="background: ${colorEstado}; color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.85em; font-weight: bold; display: inline-flex; align-items: center; gap: 5px;">${iconoEstado} ${mensajeEstado}</span>`;
        } else if (diasDiferencia < 0) {
          // Se devolvió antes
          colorEstado = '#28a745';
          iconoEstado = '✅';
          mensajeEstado = `ANTICIPADO: ${Math.abs(diasDiferencia)} día${Math.abs(diasDiferencia) !== 1 ? 's' : ''}`;
          estadoFechas = `<span style="background: ${colorEstado}; color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.85em; font-weight: bold; display: inline-flex; align-items: center; gap: 5px;">${iconoEstado} ${mensajeEstado}</span>`;
        } else {
          // Justo a tiempo
          colorEstado = '#17a2b8';
          iconoEstado = '✅';
          mensajeEstado = 'A TIEMPO';
          estadoFechas = `<span style="background: ${colorEstado}; color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.85em; font-weight: bold; display: inline-flex; align-items: center; gap: 5px;">${iconoEstado} ${mensajeEstado}</span>`;
        }
      } else if (arriendo.fecha_termino_estimada && !arriendo.fecha_devolucion) {
        estadoFechas = `<span style="background: #ffc107; color: #000; padding: 4px 12px; border-radius: 12px; font-size: 0.85em; font-weight: bold;">⚠️ Sin fecha de devolución registrada</span>`;
      } else if (!arriendo.fecha_termino_estimada && arriendo.fecha_devolucion) {
        estadoFechas = `<span style="background: #6c757d; color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.85em; font-weight: bold;">📅 Sin fecha estimada</span>`;
      }

      const card = document.createElement('div');
      card.classList.add('arriendo-card');

      card.innerHTML = `
        <div class="arriendo-header" onclick="toggleDetalles(this)">
          <span class="flecha">▶</span>
          ID: ${arriendo.id_arriendo || '-'} | Empresa: ${arriendo.nombre_empresa} | Herramienta: ${herramientaFinal.herramienta_nombre || 'Desconocida'} | Valor: ${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}
        </div>
        <div class="arriendo-detalles" style="display:none;">
          <!-- INFORMACIÓN BÁSICA -->
          <p><strong>RUT Empresa:</strong> ${arriendo.rut_empresa}</p>
          <p><strong>Administrador:</strong> ${arriendo.administrador || 'No especificado'}</p>
          <p><strong>Responsable Entrega:</strong> ${arriendo.responsable_entrega}</p>
          <p><strong>Responsable Recepción:</strong> ${arriendo.responsable_recepcion || '-'}</p>
          <p><strong>Dirección:</strong> ${arriendo.direccion_entrega}</p>
          <p><strong>Guía Entrega:</strong> ${arriendo.numero_guia_entrega || '-'}</p>
          <p><strong>Guía Devolución:</strong> ${arriendo.numero_guia_devolucion || '-'}</p>
          
          <!-- ✅ SECCIÓN DE FECHAS MEJORADA -->
          <div style="background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 5px solid ${colorEstado}; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <h4 style="margin: 0 0 15px 0; color: #495057; font-size: 1.1em; display: flex; align-items: center; gap: 8px;">
              📅 Control de Fechas y Tiempo
            </h4>
            
            <div style="display: grid; gap: 12px;">
              <div style="background: white; padding: 12px; border-radius: 6px; border-left: 3px solid #007bff;">
                <strong style="color: #495057;">📆 Fecha de Inicio:</strong>
                <div style="color: #007bff; font-weight: bold; font-size: 1.05em; margin-top: 4px;">
                  ${formatearFecha(arriendo.fecha_inicio)}
                </div>
              </div>
              
              ${arriendo.fecha_termino_estimada ? `
                <div style="background: white; padding: 12px; border-radius: 6px; border-left: 3px solid #6f42c1;">
                  <strong style="color: #495057;">🎯 Fecha Término Estimada:</strong>
                  <div style="color: #6f42c1; font-weight: bold; font-size: 1.05em; margin-top: 4px;">
                    ${formatearFecha(arriendo.fecha_termino_estimada)}
                  </div>
                </div>
              ` : `
                <div style="background: #fff3cd; padding: 12px; border-radius: 6px; border-left: 3px solid #ffc107;">
                  <strong style="color: #856404;">⚠️ Sin Fecha Término Estimada</strong>
                  <div style="color: #856404; font-size: 0.9em; margin-top: 4px;">
                    No se estableció una fecha estimada para este arriendo
                  </div>
                </div>
              `}
              
              <div style="background: white; padding: 12px; border-radius: 6px; border-left: 3px solid ${colorEstado};">
                <strong style="color: #495057;">✔️ Fecha Devolución Real:</strong>
                <div style="color: ${colorEstado}; font-weight: bold; font-size: 1.05em; margin-top: 4px;">
                  ${formatearFecha(arriendo.fecha_devolucion) || 'Sin información'}
                </div>
              </div>
              
              ${estadoFechas ? `
                <div style="background: white; padding: 15px; border-radius: 6px; text-align: center; border: 2px solid ${colorEstado};">
                  <strong style="color: #495057; display: block; margin-bottom: 8px;">Estado del Arriendo:</strong>
                  ${estadoFechas}
                </div>
              ` : ''}
              
              ${arriendo.dias_totales ? `
                <div style="background: white; padding: 12px; border-radius: 6px; border-left: 3px solid #17a2b8;">
                  <strong style="color: #495057;">⏱️ Período Estimado:</strong>
                  <div style="color: #17a2b8; font-weight: bold; font-size: 1.05em; margin-top: 4px;">
                    ${arriendo.dias_totales} día${arriendo.dias_totales !== 1 ? 's' : ''}
                  </div>
                </div>
              ` : ''}
              
              ${arriendo.valor_total_estimado && arriendo.tipo_arriendo === 'diario' ? `
                <div style="background: white; padding: 12px; border-radius: 6px; border-left: 3px solid #28a745;">
                  <strong style="color: #495057;">💰 Total Estimado:</strong>
                  <div style="color: #28a745; font-weight: bold; font-size: 1.05em; margin-top: 4px;">
                    ${formatearValor(arriendo.valor_total_estimado)}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
          
          <!-- INFORMACIÓN FINANCIERA -->
          <p><strong>Valor Arriendo:</strong> ${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</p>
          <p><strong>Tipo Arriendo:</strong> <span class="tipo-badge ${arriendo.tipo_arriendo || 'mensual'}">${(arriendo.tipo_arriendo || 'mensual').charAt(0).toUpperCase() + (arriendo.tipo_arriendo || 'mensual').slice(1)}</span></p>
          
          ${arriendo.observaciones_devolucion ? `
            <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #17a2b8;">
              <p style="margin: 0;"><strong>📝 Observaciones:</strong></p>
              <p style="margin: 8px 0 0 0; color: #495057;">${arriendo.observaciones_devolucion}</p>
            </div>
          ` : ''}
          
          <!-- HERRAMIENTA FINAL -->
          <div class="herramienta-final" style="background: #e7f3ff; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #2196f3;">
            <h4 style="margin: 0 0 10px 0; color: #1976d2;">🔧 Herramienta Final:</h4>
            <p><strong>Nombre:</strong> ${herramientaFinal.herramienta_nombre}</p>
            <p><strong>Marca:</strong> ${herramientaFinal.herramienta_marca}</p>
            <p><strong>Modelo:</strong> ${herramientaFinal.herramienta_modelo}</p>
            <p><strong>Serie:</strong> ${herramientaFinal.herramienta_serie}</p>
          </div>

          ${arriendo.foto_guia_entrega ? `
            <div class="foto-guia" style="margin: 15px 0;">
              <p><strong>📸 Foto Guía Entrega:</strong></p>
              <img src="${arriendo.foto_guia_entrega}" alt="Guía Entrega" style="max-width:200px; margin:5px 0; border-radius:8px; border:2px solid #2196f3; cursor: pointer;" onclick="window.open('${arriendo.foto_guia_entrega}', '_blank')">
            </div>
          ` : ''}
          
          ${arriendo.foto_guia_devolucion ? `
            <div class="foto-guia-devolucion" style="margin: 15px 0;">
              <p><strong>📸 Foto Guía Devolución:</strong></p>
              <img src="${arriendo.foto_guia_devolucion}" alt="Guía Devolución" style="max-width:200px; margin:5px 0; border-radius:8px; border:2px solid #28a745; cursor: pointer;" onclick="window.open('${arriendo.foto_guia_devolucion}', '_blank')">
            </div>
          ` : ''}
          
          ${arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0 ? `
            <div class="historial-section" style="margin-top: 20px;">
              <h4 style="color: #495057; border-bottom: 2px solid #dee2e6; padding-bottom: 8px;">📜 Historial de Cambios:</h4>
              ${arriendo.historial_arriendos.map(h => `
                <div class="historial-item" style="border:1px solid #ddd; padding:15px; margin:10px 0; border-radius:8px; background: #f8f9fa;">
                  <p><strong>📅 Fecha:</strong> ${formatearFecha(h.fecha)}</p>
                  <p><strong>🔄 Tipo:</strong> ${h.tipo}</p>
                  <p><strong>🔧 Herramienta:</strong> ${h.herramienta_nombre} (${h.herramienta_marca} ${h.herramienta_modelo})</p>
                  <p><strong>🔢 Serie:</strong> ${h.herramienta_serie}</p>
                  <p><strong>📋 Número Guía:</strong> ${h.numero_guia || 'N/A'}</p>
                  <p><strong>💰 Valor:</strong> ${formatearValorConTipo(h.valor_arriendo, arriendo.tipo_arriendo)}</p>
                  ${h.observaciones ? `<p><strong>📝 Observaciones:</strong> ${h.observaciones}</p>` : ''}
                  ${h.foto_guia ? `<img src="${h.foto_guia}" alt="Foto Guía" style="max-width:150px; margin-top:8px; border-radius:4px; border:1px solid #ccc; cursor: pointer;" onclick="window.open('${h.foto_guia}', '_blank')">` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}
          
          <div class="acciones" style="margin-top:20px; display: flex; gap: 10px; align-items: center; padding-top: 15px; border-top: 2px solid #dee2e6;">
            <button class="btn-eliminar" onclick="mostrarModalEliminacion('${arriendo.id}')" style="background-color:#dc3545; color:white; padding:10px 18px; border:none; border-radius:6px; cursor:pointer; font-weight: bold; transition: all 0.3s;" onmouseover="this.style.backgroundColor='#c82333'" onmouseout="this.style.backgroundColor='#dc3545'">
              🗑️ Eliminar
            </button>
            <button class="btn-exportar-individual" onclick="exportarArriendoIndividual('${arriendo.id}')" style="background-color:#28a745; color:white; padding:10px 18px; border:none; border-radius:6px; cursor:pointer; font-weight: bold; transition: all 0.3s;" onmouseover="this.style.backgroundColor='#218838'" onmouseout="this.style.backgroundColor='#28a745'">
              📊 Exportar
            </button>
          </div>
        </div>
      `;

      contenedor.appendChild(card);
    });

  } catch (error) {
    console.error('❌ Unexpected error loading history:', error);
    contenedor.innerHTML = '<p>Error inesperado al cargar el historial.</p>';
  }
}


// ========== FUNCIONES DE SEGURIDAD ==========

// Función para mostrar modal de confirmación con contraseña
function mostrarModalEliminacion(arriendoId) {
  // Crear el modal
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <h3>⚠️ Confirmación de Eliminación</h3>
        <span class="modal-close" onclick="cerrarModal()">&times;</span>
      </div>
      <div class="modal-body">
        <p><strong>¿Estás seguro de eliminar este arriendo completado?</strong></p>
        <p style="color: #dc3545; font-size: 0.9em;">Esta acción no se puede deshacer.</p>
        
        <div class="password-section">
          <label for="adminPassword">Ingresa la contraseña de administrador:</label>
          <input 
            type="password" 
            id="adminPassword" 
            placeholder="Contraseña"
            style="width: 100%; padding: 8px; margin: 10px 0; border: 1px solid #ddd; border-radius: 4px;"
          >
          <div id="passwordError" style="color: #dc3545; font-size: 0.9em; display: none;">
            Contraseña incorrecta
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-cancelar" onclick="cerrarModal()">Cancelar</button>
        <button class="btn-confirmar" onclick="confirmarEliminacion('${arriendoId}')">
          Eliminar
        </button>
      </div>
    </div>
  `;

  // Agregar estilos al modal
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
    z-index: 1000;
  `;

  // Estilos para el contenido del modal
  const modalContent = modal.querySelector('.modal-content');
  modalContent.style.cssText = `
    background: white;
    border-radius: 8px;
    padding: 0;
    max-width: 500px;
    width: 90%;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  `;

  // Estilos para el header
  const modalHeader = modal.querySelector('.modal-header');
  modalHeader.style.cssText = `
    padding: 20px;
    border-bottom: 1px solid #eee;
    display: flex;
    justify-content: space-between;
    align-items: center;
  `;

  // Estilos para el body
  const modalBody = modal.querySelector('.modal-body');
  modalBody.style.cssText = `
    padding: 20px;
  `;

  // Estilos para el footer
  const modalFooter = modal.querySelector('.modal-footer');
  modalFooter.style.cssText = `
    padding: 20px;
    border-top: 1px solid #eee;
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  `;

  // Estilos para los botones
  const btnCancelar = modal.querySelector('.btn-cancelar');
  btnCancelar.style.cssText = `
    padding: 10px 20px;
    border: 1px solid #ddd;
    background: white;
    border-radius: 4px;
    cursor: pointer;
  `;

  const btnConfirmar = modal.querySelector('.btn-confirmar');
  btnConfirmar.style.cssText = `
    padding: 10px 20px;
    border: none;
    background: #dc3545;
    color: white;
    border-radius: 4px;
    cursor: pointer;
  `;

  // Estilos para el botón de cerrar
  const modalClose = modal.querySelector('.modal-close');
  modalClose.style.cssText = `
    font-size: 24px;
    cursor: pointer;
    color: #999;
  `;

  document.body.appendChild(modal);

  // Focus en el input de contraseña
  setTimeout(() => {
    document.getElementById('adminPassword').focus();
  }, 100);

  // Permitir Enter para confirmar
  document.getElementById('adminPassword').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
      confirmarEliminacion(arriendoId);
    }
  });
}

// Función para cerrar el modal
function cerrarModal() {
  const modal = document.querySelector('.modal-overlay');
  if (modal) {
    document.body.removeChild(modal);
  }
}

// Función para confirmar la eliminación con verificación de contraseña
function confirmarEliminacion(arriendoId) {
  const passwordInput = document.getElementById('adminPassword');
  const passwordError = document.getElementById('passwordError');
  const password = passwordInput.value;

  // Limpiar error anterior
  passwordError.style.display = 'none';
  passwordInput.style.borderColor = '#ddd';

  // Verificar contraseña
  if (password !== ADMIN_PASSWORD) {
    passwordError.style.display = 'block';
    passwordInput.style.borderColor = '#dc3545';
    passwordInput.focus();
    passwordInput.select();
    return;
  }

  // Si la contraseña es correcta, cerrar modal y proceder con la eliminación
  cerrarModal();
  eliminarArriendo(arriendoId);
}

async function eliminarArriendo(arriendoId) {
  try {
    const loadingModal = document.createElement('div');
    loadingModal.className = 'loading-modal';
    loadingModal.innerHTML = `
      <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: rgba(0, 0, 0, 0.5); display: flex; justify-content: center; align-items: center; z-index: 1001;">
        <div style="background: white; padding: 20px; border-radius: 8px; text-align: center;">
          <p>Respaldando datos antes de eliminar...</p>
          <div style="width: 20px; height: 20px; border: 2px solid #f3f3f3; border-top: 2px solid #3498db; border-radius: 50%; animation: spin 1s linear infinite; margin: 10px auto;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(loadingModal);

    // PASO 1: Obtener arriendo completo
    const { data: arriendoData, error: arriendoError } = await supabaseClient
      .from('arriendos')
      .select('*')
      .eq('id', arriendoId)
      .single();

    if (arriendoError) {
      console.error('Error obteniendo arriendo:', arriendoError);
      document.body.removeChild(loadingModal);
      alert('Error al obtener los datos del arriendo');
      return;
    }

    // PASO 2: Obtener historial completo
    const { data: historialData, error: historialError } = await supabaseClient
      .from('historial_arriendos')
      .select('*')
      .eq('arriendo_id', arriendoId);

    if (historialError) {
      console.error('Error obteniendo historial:', historialError);
      document.body.removeChild(loadingModal);
      alert('Error al obtener el historial');
      return;
    }

    // PASO 3: Respaldar arriendo principal en backup
    const arriendoBackup = {
      ...arriendoData,
      fecha_eliminacion: new Date().toISOString(),
      motivo_eliminacion: 'Eliminado desde historial'
    };

    const { error: backupArriendoError } = await supabaseClient
      .from('arriendos_backup')
      .insert([arriendoBackup]);

    if (backupArriendoError) {
      console.error('Error respaldando arriendo:', backupArriendoError);
      document.body.removeChild(loadingModal);
      alert('Error al respaldar el arriendo. No se eliminará.');
      return;
    }

    // PASO 4: Respaldar historial en backup
    if (historialData && historialData.length > 0) {
      const { error: backupHistorialError } = await supabaseClient
        .from('historial_arriendos_backup')
        .insert(historialData);

      if (backupHistorialError) {
        console.error('Error respaldando historial:', backupHistorialError);
        document.body.removeChild(loadingModal);
        alert('Error al respaldar el historial. No se eliminará.');
        return;
      }
    }

    // PASO 5: Ahora sí eliminar el historial
    const { error: deleteHistorialError } = await supabaseClient
      .from('historial_arriendos')
      .delete()
      .eq('arriendo_id', arriendoId);

    if (deleteHistorialError) {
      console.error('Error eliminando historial:', deleteHistorialError);
      document.body.removeChild(loadingModal);
      alert('Error al eliminar el historial');
      return;
    }

    // PASO 6: Eliminar el arriendo principal
    const { error: deleteArriendoError } = await supabaseClient
      .from('arriendos')
      .delete()
      .eq('id', arriendoId);

    if (deleteArriendoError) {
      console.error('Error eliminando arriendo:', deleteArriendoError);
      document.body.removeChild(loadingModal);
      alert('Error al eliminar el arriendo');
      return;
    }

    document.body.removeChild(loadingModal);
    mostrarMensajeExito('✅ Arriendo eliminado. Los datos fueron respaldados y seguirán visibles en el inventario.');
    cargarHistorial();

  } catch (error) {
    console.error('Error inesperado:', error);
    const loadingModal = document.querySelector('.loading-modal');
    if (loadingModal) document.body.removeChild(loadingModal);
    alert('Error inesperado: ' + error.message);
  }
}

// Función para mostrar mensaje de éxito
function mostrarMensajeExito(mensaje) {
  const successModal = document.createElement('div');
  successModal.innerHTML = `
    <div style="
      position: fixed;
      top: 20px;
      right: 20px;
      background: #28a745;
      color: white;
      padding: 15px 20px;
      border-radius: 4px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
      z-index: 1002;
      animation: slideIn 0.3s ease-out;
    ">
      ✅ ${mensaje}
    </div>
  `;

  // Agregar animación
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `;
  document.head.appendChild(style);

  document.body.appendChild(successModal);

  // Remover después de 3 segundos
  setTimeout(() => {
    if (document.body.contains(successModal)) {
      document.body.removeChild(successModal);
    }
  }, 3000);
}

function getQueryParam(param) {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get(param);
}

// Función para mostrar alertas (opcional)
function mostrarAlerta(mensaje, tipo) {
  const alertContainer = document.getElementById('alertContainer');
  if (alertContainer) {
    alertContainer.innerHTML = `
      <div class="alert alert-${tipo}">
        ${mensaje}
      </div>
    `;
    setTimeout(() => {
      alertContainer.innerHTML = '';
    }, 3000);
  } else {
    alert(mensaje);
  }
}

// Función actualizada para formatear valor con tipo en historial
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

// Función para mostrar/ocultar detalles del arriendo
function toggleDetalles(elemento) {
  const detalles = elemento.nextElementSibling;
  const flecha = elemento.querySelector('.flecha');
  
  if (detalles.style.display === 'none' || detalles.style.display === '') {
    detalles.style.display = 'block';
    flecha.textContent = '▼';
  } else {
    detalles.style.display = 'none';
    flecha.textContent = '▶';
  }
}

// Función para exportar historial de arriendos a Excel
async function exportarArriendosAExcel() {
  try {
    // Mostrar indicador de carga
    const loadingModal = document.createElement('div');
    loadingModal.className = 'loading-modal-export';
    loadingModal.innerHTML = `
      <div style="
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
      ">
        <div style="
          background: white;
          padding: 20px;
          border-radius: 8px;
          text-align: center;
          min-width: 250px;
        ">
          <p style="margin-bottom: 15px; color: #333;">Generando archivo Excel...</p>
          <div style="
            width: 30px;
            height: 30px;
            border: 3px solid #f3f3f3;
            border-top: 3px solid #28a745;
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin: 0 auto;
          "></div>
        </div>
      </div>
    `;
    
    document.body.appendChild(loadingModal);

    // Obtener datos de arriendos completados
    let query = supabaseClient
      .from('arriendos')
      .select(`
        *,
        historial_arriendos (
          fecha,
          tipo,
          herramienta_serie,
          herramienta_nombre,
          herramienta_marca,
          herramienta_modelo,
          numero_guia,
          valor_arriendo,
          observaciones
        )
      `)
      .eq('estado', 'Completado')
      .order('fecha_devolucion', { ascending: false });

    const { data: arriendosCompletados, error } = await query;

    if (error) {
      console.error('Error loading data for export:', error);
      document.body.removeChild(loadingModal);
      alert('Error al cargar los datos para exportar');
      return;
    }

    // Preparar datos para Excel
    const datosExcel = [];
    
    // Encabezados de la tabla
    const encabezados = [
  'ID Arriendo',
  'Empresa',
  'RUT Empresa',
  'Responsable Entrega',
  'Responsable Recepción',
  'Administrador',  // <-- AGREGAR ESTA LÍNEA
  'Fecha Inicio',
  'Fecha Término',
  'Tipo Arriendo',
  'Valor Arriendo',
  'Dirección Entrega',
  'Guía Entrega',
  'Guía Devolución',
      'Herramienta Inicial - Nombre',
      'Herramienta Inicial - Marca',
      'Herramienta Inicial - Modelo',
      'Herramienta Inicial - Serie',
      'Herramienta Final - Nombre',
      'Herramienta Final - Marca',
      'Herramienta Final - Modelo',
      'Herramienta Final - Serie',
      'Cambios Realizados',
      'Observaciones Devolución'
    ];
    
    datosExcel.push(encabezados);

    // Procesar cada arriendo
    (arriendosCompletados || []).forEach(arriendo => {
      // Obtener herramienta final del historial o la inicial
      const herramientaFinal = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
        ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
        : {
            herramienta_nombre: arriendo.herramienta_nombre,
            herramienta_marca: arriendo.herramienta_marca,
            herramienta_modelo: arriendo.herramienta_modelo,
            herramienta_serie: arriendo.herramienta_serie
          };

      // Procesar historial de cambios
      const cambiosRealizados = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
        ? arriendo.historial_arriendos.map(h => 
            `${h.fecha}: ${h.tipo} - ${h.herramienta_nombre} (${h.herramienta_serie}) - Valor: ${formatearValorParaExcel(h.valor_arriendo, arriendo.tipo_arriendo)}`
          ).join(' | ')
        : 'Sin cambios';

      const fila = [
        arriendo.id_arriendo || '',
        arriendo.nombre_empresa || '',
        arriendo.rut_empresa || '',
        arriendo.responsable_entrega || '',
        arriendo.responsable_recepcion || '',
        arriendo.administrador || '',  // <-- AGREGAR ESTA LÍNEA
        arriendo.fecha_inicio || '',
        arriendo.fecha_devolucion || '',
        (arriendo.tipo_arriendo || 'mensual').charAt(0).toUpperCase() + (arriendo.tipo_arriendo || 'mensual').slice(1),
        formatearValorParaExcel(arriendo.valor_arriendo, arriendo.tipo_arriendo),
        arriendo.direccion_entrega || '',
        arriendo.numero_guia_entrega || '',
        arriendo.numero_guia_devolucion || '',
        arriendo.herramienta_nombre || '',
        arriendo.herramienta_marca || '',
        arriendo.herramienta_modelo || '',
        arriendo.herramienta_serie || '',
        herramientaFinal.herramienta_nombre || '',
        herramientaFinal.herramienta_marca || '',
        herramientaFinal.herramienta_modelo || '',
        herramientaFinal.herramienta_serie || '',
        cambiosRealizados,
        arriendo.observaciones_devolucion || ''
      ];

      datosExcel.push(fila);
    });

    // Crear libro de Excel
    const libro = XLSX.utils.book_new();
    const hoja = XLSX.utils.aoa_to_sheet(datosExcel);

    // Configurar anchos de columna
    const anchosColumnas = [
      { wch: 12 }, // ID Arriendo
      { wch: 25 }, // Empresa
      { wch: 15 }, // RUT Empresa
      { wch: 20 }, // Responsable Entrega
      { wch: 20 }, // Responsable Recepción
      { wch: 18 },
      { wch: 12 }, // Fecha Inicio
      { wch: 12 }, // Fecha Término
      { wch: 12 }, // Tipo Arriendo
      { wch: 15 }, // Valor Arriendo
      { wch: 30 }, // Dirección
      { wch: 15 }, // Guía Entrega
      { wch: 15 }, // Guía Devolución
      { wch: 20 }, // Herramienta Inicial - Nombre
      { wch: 15 }, // Herramienta Inicial - Marca
      { wch: 15 }, // Herramienta Inicial - Modelo
      { wch: 18 }, // Herramienta Inicial - Serie
      { wch: 20 }, // Herramienta Final - Nombre
      { wch: 15 }, // Herramienta Final - Marca
      { wch: 15 }, // Herramienta Final - Modelo
      { wch: 18 }, // Herramienta Final - Serie
      { wch: 50 }, // Cambios Realizados
      { wch: 30 }  // Observaciones
    ];
    hoja['!cols'] = anchosColumnas;

    // Formatear encabezados (primera fila)
    const rango = XLSX.utils.decode_range(hoja['!ref']);
    for (let C = rango.s.c; C <= rango.e.c; ++C) {
      const direccion = XLSX.utils.encode_cell({ r: 0, c: C });
      if (!hoja[direccion]) continue;
      
      hoja[direccion].s = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "366092" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: {
          top: { style: "thin" },
          bottom: { style: "thin" },
          left: { style: "thin" },
          right: { style: "thin" }
        }
      };
    }

    // Agregar bordes a todas las celdas con datos
    for (let R = rango.s.r; R <= rango.e.r; ++R) {
      for (let C = rango.s.c; C <= rango.e.c; ++C) {
        const direccion = XLSX.utils.encode_cell({ r: R, c: C });
        if (!hoja[direccion]) continue;
        
        if (!hoja[direccion].s) hoja[direccion].s = {};
        hoja[direccion].s.border = {
          top: { style: "thin" },
          bottom: { style: "thin" },
          left: { style: "thin" },
          right: { style: "thin" }
        };

        // Alternar colores de filas (excepto encabezado)
        if (R > 0 && R % 2 === 0) {
          hoja[direccion].s.fill = { fgColor: { rgb: "F8F9FA" } };
        }
      }
    }

    // Agregar hoja al libro
    XLSX.utils.book_append_sheet(libro, hoja, "Historial Arriendos");

    // Generar nombre de archivo con fecha
    const fechaActual = new Date();
    const fechaFormateada = fechaActual.toISOString().split('T')[0];
    const nombreArchivo = `Historial_Arriendos_${fechaFormateada}.xlsx`;

    // Remover modal de carga
    document.body.removeChild(loadingModal);

    // Generar y descargar archivo
    XLSX.writeFile(libro, nombreArchivo);

    // Mostrar mensaje de éxito
    mostrarMensajeExito(`Archivo Excel exportado exitosamente: ${nombreArchivo}`);

  } catch (error) {
    console.error('Error exporting to Excel:', error);
    
    // Remover modal de carga si existe
    const loadingModal = document.querySelector('.loading-modal-export');
    if (loadingModal && document.body.contains(loadingModal)) {
      document.body.removeChild(loadingModal);
    }
    
    alert('Error al exportar a Excel: ' + error.message);
  }
}

// Función auxiliar para formatear valores monetarios para Excel
function formatearValorParaExcel(valor, tipo) {
  if (!valor) return '';
  const valorFormateado = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    minimumFractionDigits: 0
  }).format(valor);
  
  const tipoTexto = tipo === 'diario' ? '/día' : '/mes';
  return `${valorFormateado}${tipoTexto}`;
}

// Función para agregar el botón de exportar al DOM
function agregarBotonExportar() {
  // Buscar el contenedor principal
  const mainContent = document.querySelector('.main-content');
  if (!mainContent) return;

  // Verificar si ya existe el botón
  if (document.getElementById('btnExportarExcel')) return;

  // Crear contenedor para el botón
  const contenedorBoton = document.createElement('div');
  contenedorBoton.style.cssText = `
    margin: 20px 0;
    text-align: right;
  `;

  // Crear botón de exportar
  const botonExportar = document.createElement('button');
  botonExportar.id = 'btnExportarExcel';
  botonExportar.innerHTML = '📊 Exportar a Excel';
  botonExportar.style.cssText = `
    background-color: #28a745;
    color: white;
    border: none;
    padding: 12px 20px;
    border-radius: 5px;
    cursor: pointer;
    font-size: 14px;
    font-weight: bold;
    transition: background-color 0.3s;
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  `;

  // Efectos hover
  botonExportar.addEventListener('mouseenter', function() {
    this.style.backgroundColor = '#218838';
    this.style.transform = 'translateY(-1px)';
  });

  botonExportar.addEventListener('mouseleave', function() {
    this.style.backgroundColor = '#28a745';
    this.style.transform = 'translateY(0)';
  });

  // Agregar evento click
  botonExportar.addEventListener('click', exportarArriendosAExcel);

  // Agregar botón al contenedor
  contenedorBoton.appendChild(botonExportar);

  // Insertar después del input de búsqueda
  const buscarInput = document.getElementById('buscarInput');
  if (buscarInput) {
    buscarInput.parentNode.insertBefore(contenedorBoton, buscarInput.nextSibling);
  } else {
    // Si no encuentra el input, insertarlo al principio del contenido
    mainContent.insertBefore(contenedorBoton, mainContent.firstChild.nextSibling);
  }
}

// Agregar esta función al final de tu historialarriendo.js:

// REEMPLAZA tu función exportarArriendoIndividual() con esta versión más simple:

async function exportarArriendoIndividual(arriendoId) {
  try {
    // Obtener datos del arriendo específico
    const { data: arriendo, error } = await supabaseClient
      .from('arriendos')
      .select('*')
      .eq('id', arriendoId)
      .single();

    if (error) {
      alert('Error al cargar los datos del arriendo');
      return;
    }

    // Preparar datos simples para Excel
    const datosExcel = [];
    
    // Encabezados
    datosExcel.push(['Campo', 'Información']);
    
    // Datos básicos
    datosExcel.push(['ID Arriendo', arriendo.id_arriendo || '']);
    datosExcel.push(['Empresa', arriendo.nombre_empresa || '']);
    datosExcel.push(['RUT Empresa', arriendo.rut_empresa || '']);
    datosExcel.push(['Fecha Inicio', arriendo.fecha_inicio || '']);
    datosExcel.push(['Fecha Fin', arriendo.fecha_devolucion || '']);
    datosExcel.push(['Tipo Arriendo', arriendo.tipo_arriendo || 'mensual']);
    datosExcel.push(['Valor', formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)]);
    datosExcel.push(['Herramienta', arriendo.herramienta_nombre || '']);
    datosExcel.push(['Marca', arriendo.herramienta_marca || '']);
    datosExcel.push(['Modelo', arriendo.herramienta_modelo || '']);
    datosExcel.push(['Serie', arriendo.herramienta_serie || '']);
    datosExcel.push(['Responsable Entrega', arriendo.responsable_entrega || '']);
    datosExcel.push(['Responsable Recepción', arriendo.responsable_recepcion || '']);
    datosExcel.push(['Dirección', arriendo.direccion_entrega || '']);
    datosExcel.push(['Observaciones', arriendo.observaciones_devolucion || '']);

    // Crear libro de Excel simple
    const libro = XLSX.utils.book_new();
    const hoja = XLSX.utils.aoa_to_sheet(datosExcel);

    // Configurar anchos
    hoja['!cols'] = [{ wch: 20 }, { wch: 40 }];

    // Formatear encabezados
    if (hoja['A1']) {
      hoja['A1'].s = { font: { bold: true }, fill: { fgColor: { rgb: "2E86AB" } } };
    }
    if (hoja['B1']) {
      hoja['B1'].s = { font: { bold: true }, fill: { fgColor: { rgb: "2E86AB" } } };
    }

    // Agregar hoja
    XLSX.utils.book_append_sheet(libro, hoja, "Arriendo");

    // Descargar archivo
    const fecha = new Date().toISOString().split('T')[0];
    const nombreArchivo = `Arriendo_${arriendo.id_arriendo || arriendoId}_${fecha}.xlsx`;
    XLSX.writeFile(libro, nombreArchivo);

    // Mostrar confirmación
    alert(`Excel descargado: ${nombreArchivo}`);

  } catch (error) {
    console.error('Error:', error);
    alert('Error al exportar: ' + error.message);
  }
}

function formatearValorSimple(valor, tipo) {
  if (!valor) return 'No especificado';
  const valorFormateado = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    minimumFractionDigits: 0
  }).format(valor);
  return valorFormateado + (tipo === 'diario' ? '/día' : '/mes');
}