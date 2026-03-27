// inventario.js - VERSIÓN COMPLETA CON ÍNDICE DE FALLO Y FILTROS MEJORADOS
// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

const { createClient } = window.supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Variables globales
let herramientasCache = [];
let herramientasFiltradas = [];
let paginaActual = 1;
const elementosPorPagina = 20;
let cacheIndiceFallo = null;
let timestampCacheIndiceFallo = null;
const DURACION_CACHE_MILISEGUNDOS = 5 * 60 * 1000; // 5 minutos

// Variables para rankings
let rankingCalculado = false;
let datosRanking = [];
let datosIndiceFallo = [];
let indiceFalloCalculado = false;

// Variables para filtros mejorados
let filtroRankingActual = 'todos';
let filtroTipoActual = 'todos';
let filtroCategoriaActual = 'todos';
let filtroIndiceFalloActual = 'todos';
let busquedaActual = '';



// ============================================
// FUNCIÓN: Verificar conexión a Supabase
// ============================================
async function verificarConexion() {
    try {
        const { data, error } = await supabaseClient
            .from('herramientas')
            .select('count')
            .limit(1);
        
        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Error de conexión con Supabase:', error);
        mostrarAlerta('Error de conexión con la base de datos', 'error');
        return false;
    }
}

// FUNCIÓN AUXILIAR: Formatear fecha DD-MM-YYYY
// ============================================
function formatearFechaChilena(fechaISO) {
    if (!fechaISO) return 'N/A';
    
    const fecha = new Date(fechaISO + 'T00:00:00');
    const dia = String(fecha.getDate()).padStart(2, '0');
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const anio = fecha.getFullYear();
    
    return `${dia}-${mes}-${anio}`;
}
// ============================================
// ============================================
// FUNCIÓN: Calcular Índice de Fallo (CON CACHÉ)
// ============================================
async function calcularIndiceFallo() {
    try {
        // ✅ VERIFICAR CACHÉ
        const ahoraMs = Date.now();
        if (cacheIndiceFallo && timestampCacheIndiceFallo) {
            const tiempoTranscurrido = ahoraMs - timestampCacheIndiceFallo;
            if (tiempoTranscurrido < DURACION_CACHE_MILISEGUNDOS) {
                console.log(`💾 Usando caché de índice de fallo (${Math.floor(tiempoTranscurrido / 1000)}s desde último cálculo)`);
                datosIndiceFallo = cacheIndiceFallo;
                indiceFalloCalculado = true;
                return;
            } else {
                console.log('🔄 Caché expirado, recalculando índice de fallo...');
            }
        }
        
        console.log('📊 Calculando Índice de Fallo (solo mantenciones finalizadas)...');

        // ✅ OBTENER DATOS UNA SOLA VEZ
        const { data: mantencionesHistorial } = await supabaseClient
            .from('historial_mantenciones')
            .select('herramienta_serie, tipo_mantenimiento, fecha_fin, estado');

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

        // ✅ AGRUPAR MANTENCIONES POR SERIE (Optimización O(n) en vez de O(n²))
        const mantencionesMap = new Map();
        if (mantencionesHistorial) {
            mantencionesHistorial.forEach(m => {
                if (!mantencionesMap.has(m.herramienta_serie)) {
                    mantencionesMap.set(m.herramienta_serie, []);
                }
                mantencionesMap.get(m.herramienta_serie).push(m);
            });
        }

        datosIndiceFallo = herramientasCache.map(h => {
            if (h.estado === 'Extraviada' || h.estado === 'Fuera de Servicio') {
                return {
                    serie: h.serie,
                    categoria: 'EXCLUIDA',
                    color: '#6c757d',
                    indiceFallo: 0,
                    tasaUtilizacion: 0,
                    excluido: true
                };
            }

            // ✅ OBTENER MANTENCIONES DE ESTA HERRAMIENTA (desde Map)
            const mantencionesFinalizadas = mantencionesMap.get(h.serie) || [];

            const reparacionesTotales = mantencionesFinalizadas.filter(m => 
                m.tipo_mantenimiento === 'Reparación Total'
            ).length;

            const emergencias = mantencionesFinalizadas.filter(m => 
                m.tipo_mantenimiento === 'Emergencia'
            ).length;

            const correctivas = mantencionesFinalizadas.filter(m => 
                m.tipo_mantenimiento === 'Correctiva'
            ).length;

            console.log(`📊 ${h.serie} (finalizadas): RT=${reparacionesTotales}, EMG=${emergencias}, COR=${correctivas}`);

            // ✅ CALCULAR ÍNDICE DE FALLO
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

            const diasEnInventario = calcularDiasDesde(h.fecha_ingreso);
            const diasArrendados = calcularDiasArrendados(h.serie, arriendos);
            const tasaUtilizacion = diasEnInventario > 0 ? (diasArrendados / diasEnInventario) * 100 : 0;

            let categoria, color;
            
            if (indiceFallo >= 60 && tasaUtilizacion < 20) {
                categoria = 'CRÍTICA';
                color = '#dc3545';
            } else if (indiceFallo >= 60 && tasaUtilizacion >= 50) {
                categoria = 'ALTO RIESGO';
                color = '#fd7e14';
            } else if (indiceFallo >= 40 && tasaUtilizacion < 30) {
                categoria = 'PROBLEMÁTICA';
                color = '#ffc107';
            } else if (indiceFallo < 25 && tasaUtilizacion >= 50) {
                categoria = 'EXCELENTE';
                color = '#28a745';
            } else if (indiceFallo < 40 && tasaUtilizacion >= 30) {
                categoria = 'BUENA';
                color = '#17a2b8';
            } else {
                categoria = 'REGULAR';
                color = '#6c757d';
            }

            return {
                serie: h.serie,
                categoria,
                color,
                indiceFallo: indiceFallo.toFixed(1),
                tasaUtilizacion: tasaUtilizacion.toFixed(1),
                reparacionesTotales,
                emergencias,
                correctivas,
                diasArrendados,
                diasEnInventario,
                excluido: false
            };
        });

        // ✅ GUARDAR EN CACHÉ
        cacheIndiceFallo = datosIndiceFallo;
        timestampCacheIndiceFallo = Date.now();
        indiceFalloCalculado = true;
        
        console.log('✅ Índice de Fallo calculado y guardado en caché');

    } catch (error) {
        console.error('Error calculando Índice de Fallo:', error);
        datosIndiceFallo = herramientasCache.map(h => ({
            serie: h.serie,
            categoria: 'N/A',
            color: '#6c757d',
            indiceFallo: 0,
            tasaUtilizacion: 0,
            excluido: h.estado === 'Extraviada' || h.estado === 'Fuera de Servicio'
        }));
    }
}

// ============================================
// FUNCIÓN AUXILIAR: Calcular días desde fecha
// ============================================
function calcularDiasDesde(fecha) {
    const inicio = new Date(fecha);
    const hoy = new Date();
    return Math.floor((hoy - inicio) / (1000 * 60 * 60 * 24));
}

// ============================================
// FUNCIÓN AUXILIAR: Calcular días arrendados (MISMA LÓGICA)
// ============================================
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

// ============================================
// FUNCIÓN: Invalidar caché manualmente (opcional)
// ============================================
function invalidarCacheIndiceFallo() {
    console.log('🗑️ Invalidando caché de índice de fallo...');
    cacheIndiceFallo = null;
    timestampCacheIndiceFallo = null;
    indiceFalloCalculado = false;
}



function obtenerIndiceFallo(serie) {
    if (!indiceFalloCalculado) {
        return { categoria: 'N/A', color: '#6c757d', indiceFallo: 0 };
    }
    const datos = datosIndiceFallo.find(d => d.serie === serie);
    return datos || { categoria: 'N/A', color: '#6c757d', indiceFallo: 0 };
}

// ============================================
// FUNCIÓN: Calcular Ranking Mejorado (SOLO HISTORIAL)
// ============================================
async function calcularRankingMejorado() {
    try {
        console.log('📊 Calculando ranking (solo mantenciones críticas finalizadas)...');

        // ✅ SOLO HISTORIAL - Mantenciones críticas finalizadas
        const { data: mantencionesHistorial, error: errorHistorialMant } = await supabaseClient
            .from('historial_mantenciones')
            .select('herramienta_serie, tipo_mantenimiento, fecha_programada, tecnico, estado')
            .or('tipo_mantenimiento.eq.Reparación Total,tipo_mantenimiento.eq.Emergencia');

        if (errorHistorialMant) {
            console.error('Error fetching historical maintenances:', errorHistorialMant);
        }

        datosRanking = herramientasCache.map(herramienta => {
            const serie = herramienta.serie;
            
            if (herramienta.estado === 'Extraviada' || herramienta.estado === 'Fuera de Servicio') {
                return {
                    serie: serie,
                    score: 0,
                    ranking: null,
                    diasArrendados: 0,
                    mantencionesEmergencia: 0,
                    scoreDias: 0,
                    scoreMantencion: 0,
                    excluido: true,
                    motivoExclusion: herramienta.estado
                };
            }
            
            // Días se calcularán después en calcularRankingCombinado
            const diasArrendados = 0;

            // ✅ Solo mantenciones críticas finalizadas
            const mantencionesFinalizadas = mantencionesHistorial?.filter(m => 
                m.herramienta_serie === serie
            ) || [];

            const contadorMantenciones = mantencionesFinalizadas.length;

            console.log(`🔧 ${serie}: ${contadorMantenciones} mantenciones críticas finalizadas`);

            // Scores temporales
            let scoreDias = 0;
            let scoreMantencion = 50;
            if (contadorMantenciones === 0) scoreMantencion = 50;
            else if (contadorMantenciones === 1) scoreMantencion = 40;
            else if (contadorMantenciones === 2) scoreMantencion = 30;
            else if (contadorMantenciones === 3) scoreMantencion = 20;
            else if (contadorMantenciones === 4) scoreMantencion = 10;
            else scoreMantencion = 0;

            const score = scoreDias + scoreMantencion;
            let ranking = 5;

            return {
                serie: serie,
                score: score,
                ranking: ranking,
                diasArrendados: diasArrendados,
                mantencionesEmergencia: contadorMantenciones,
                scoreDias: scoreDias,
                scoreMantencion: scoreMantencion,
                excluido: false,
                mantencionesDetalle: mantencionesFinalizadas
            };
        });

        rankingCalculado = true;
        console.log('✅ Ranking calculado (solo mantenciones finalizadas)');

    } catch (error) {
        console.error('Error calculando ranking:', error);
        datosRanking = herramientasCache.map(h => ({
            serie: h.serie,
            score: 0,
            ranking: h.estado === 'Extraviada' || h.estado === 'Fuera de Servicio' ? null : 5,
            diasArrendados: 0,
            mantencionesEmergencia: 0,
            excluido: h.estado === 'Extraviada' || h.estado === 'Fuera de Servicio'
        }));
    }
}



// ============================================
// ============================================
async function guardarRankingHistorico() {
    try {
        console.log('💾 Verificando si ya existe snapshot de hoy...');
        
        const hoy = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        
        // Verificar si ya existe un snapshot de hoy
        const { data: snapshotHoy, error: errorCheck } = await supabaseClient
            .from('historial_ranking')
            .select('id')
            .gte('fecha_calculo', `${hoy} 00:00:00`)
            .lt('fecha_calculo', `${hoy} 23:59:59`)
            .limit(1);
        
        if (errorCheck) {
            console.error('Error verificando snapshot:', errorCheck);
            return;
        }
        
        if (snapshotHoy && snapshotHoy.length > 0) {
            console.log('ℹ️ Ya existe un snapshot de hoy. No se creará duplicado.');
            return;
        }
        
        console.log('💾 Guardando snapshot de ranking...');
        
        const registrosParaInsertar = [];
        
        for (const herramienta of herramientasCache) {
            if (herramienta.estado === 'Extraviada' || herramienta.estado === 'Fuera de Servicio') {
                continue;
            }
            
            const rankingData = obtenerRanking(herramienta.serie);
            
            if (!rankingData || rankingData.excluido) continue;
            
            const datosNuevos = {
                herramienta_serie: herramienta.serie,
                herramienta_id_maquina: herramienta.id_maquina,
                dias_arriendo_totales: rankingData.diasArrendados || 0,
                mantenciones_criticas_totales: rankingData.mantencionesEmergencia || 0,
                arriendos_completados: 0,
                score_dias: rankingData.scoreDias || 0,
                score_mantencion: rankingData.scoreMantencion || 0,
                score_total: rankingData.score || 0,
                ranking: rankingData.ranking,
                observaciones: `Score: ${rankingData.score}, Días: ${rankingData.diasArrendados}, Mantenciones: ${rankingData.mantencionesEmergencia}`
            };
            
            registrosParaInsertar.push(datosNuevos);
        }
        
        if (registrosParaInsertar.length > 0) {
            const { error: errorInsercion } = await supabaseClient
                .from('historial_ranking')
                .insert(registrosParaInsertar);
            
            if (errorInsercion) {
                console.error('⚠️ Error insertando ranking:', errorInsercion);
            } else {
                console.log(`✅ Snapshot guardado: ${registrosParaInsertar.length} registros`);
            }
        }
        
    } catch (error) {
        console.error('❌ Error guardando snapshot:', error);
    }
}

// ============================================
// FUNCIÓN: Obtener Ranking Histórico Acumulativo
// ============================================
async function obtenerRankingHistorico(serie) {
    try {
        const { data: historial } = await supabaseClient
            .from('historial_ranking')
            .select('*')
            .eq('herramienta_serie', serie)
            .order('fecha_calculo', { ascending: false })
            .limit(1)
            .maybeSingle();
        
        return historial;
        
    } catch (error) {
        console.error('Error:', error);
        return null;
    }
}


// ============================================
// FUNCIÓN: Calcular Ranking Combinado (ACUMULATIVO VALIDADO)
// ============================================
async function calcularRankingCombinado() {
    try {
        console.log('🔄 Calculando ranking combinado (acumulativo real)...');
        
        // ✅ OBTENER ARRIENDOS COMPLETOS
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
        
        const { data: arriendosBackup } = await supabaseClient
            .from('arriendos_backup')
            .select('*');
        
        // ✅ PROCESAR CADA HERRAMIENTA
        for (const rankingActual of datosRanking) {
            if (rankingActual.excluido) continue;
            
            console.log(`\n📊 Procesando ${rankingActual.serie}:`);
            
            // ✅ CALCULAR DÍAS REALES ACUMULADOS
            let diasRealesAcumulados = 0;
            let arriendosParticipados = [];
            
            // Arriendos activos
            if (arriendos) {
                arriendos.forEach(arriendo => {
                    const diasArriendo = calcularDiasDeArriendo(arriendo, rankingActual.serie);
                    if (diasArriendo > 0) {
                        diasRealesAcumulados += diasArriendo;
                        arriendosParticipados.push({
                            id: arriendo.id_arriendo,
                            dias: diasArriendo,
                            tipo: 'activo'
                        });
                        console.log(`  ✅ Arriendo ${arriendo.id_arriendo}: ${diasArriendo} días (activo)`);
                    }
                });
            }
            
            // Arriendos eliminados (backup)
            if (arriendosBackup) {
                arriendosBackup.forEach(arriendo => {
                    const arriendoReconstruido = {
                        id_arriendo: arriendo.id_arriendo,
                        fecha_inicio: arriendo.fecha_inicio,
                        fecha_devolucion: arriendo.fecha_devolucion,
                        herramienta_serie: arriendo.herramienta_serie,
                        historial_arriendos: []
                    };
                    const diasArriendo = calcularDiasDeArriendo(arriendoReconstruido, rankingActual.serie);
                    if (diasArriendo > 0) {
                        diasRealesAcumulados += diasArriendo;
                        arriendosParticipados.push({
                            id: arriendo.id_arriendo,
                            dias: diasArriendo,
                            tipo: 'eliminado'
                        });
                        console.log(`  ✅ Arriendo ${arriendo.id_arriendo}: ${diasArriendo} días (eliminado)`);
                    }
                });
            }
            
            // ✅ VALIDACIÓN: Detectar posible duplicación
            if (diasRealesAcumulados !== rankingActual.diasArrendados) {
                console.warn(`⚠️ DISCREPANCIA en ${rankingActual.serie}:`);
                console.warn(`   Anterior: ${rankingActual.diasArrendados} días`);
                console.warn(`   Calculado: ${diasRealesAcumulados} días`);
                console.warn(`   Diferencia: ${Math.abs(diasRealesAcumulados - rankingActual.diasArrendados)} días`);
            }
            
            // ✅ ACTUALIZAR CON DATOS REALES
            rankingActual.diasArrendados = diasRealesAcumulados;
            rankingActual.arriendosDetalle = arriendosParticipados;
            
            console.log(`  📊 TOTAL ACUMULADO: ${diasRealesAcumulados} días en ${arriendosParticipados.length} arriendos`);
            
            // ✅ RECALCULAR SCORES CON DATOS REALES
            let scoreDias = 0;
            if (rankingActual.diasArrendados >= 60) scoreDias = 50;
            else if (rankingActual.diasArrendados >= 40) scoreDias = 40;
            else if (rankingActual.diasArrendados >= 30) scoreDias = 30;
            else if (rankingActual.diasArrendados >= 20) scoreDias = 20;
            else if (rankingActual.diasArrendados >= 10) scoreDias = 10;
            
            let scoreMantencion = 50;
            const mant = rankingActual.mantencionesEmergencia;
            if (mant === 0) scoreMantencion = 50;
            else if (mant === 1) scoreMantencion = 40;
            else if (mant === 2) scoreMantencion = 30;
            else if (mant === 3) scoreMantencion = 20;
            else if (mant === 4) scoreMantencion = 10;
            else scoreMantencion = 0;
            
            rankingActual.scoreDias = scoreDias;
            rankingActual.scoreMantencion = scoreMantencion;
            rankingActual.score = scoreDias + scoreMantencion;
            
            // ✅ ASIGNAR RANKING FINAL
            if (rankingActual.score >= 85) rankingActual.ranking = 1;
            else if (rankingActual.score >= 70) rankingActual.ranking = 2;
            else if (rankingActual.score >= 50) rankingActual.ranking = 3;
            else if (rankingActual.score >= 35) rankingActual.ranking = 4;
            else rankingActual.ranking = 5;
            
            rankingActual.tieneHistorico = true;
            
            console.log(`  🏆 RANKING FINAL: #${rankingActual.ranking} (Score: ${rankingActual.score})`);
        }
        
        console.log('\n✅ Ranking combinado calculado con días reales acumulados (SIN duplicación)');
        
    } catch (error) {
        console.error('❌ Error calculando ranking combinado:', error);
    }
}

// ============================================
// FUNCIÓN AUXILIAR: Calcular días de arriendo (VALIDADA)
// Asegura que no haya duplicación de períodos
// ============================================
function calcularDiasDeArriendo(arriendo, serieObjetivo) {
    let diasTotales = 0;
    
    // ✅ CASO 1: La herramienta fue la INICIAL del arriendo
    if (arriendo.herramienta_serie === serieObjetivo) {
        const fechaInicio = new Date(arriendo.fecha_inicio);
        let fechaFin = arriendo.fecha_devolucion ? 
            new Date(arriendo.fecha_devolucion) : new Date();
        
        // Si hay cambios, buscar el primer cambio para determinar cuándo salió
        if (arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0) {
            const cambios = arriendo.historial_arriendos
                .filter(h => h.tipo === 'Cambio de Herramienta' || h.tipo === 'Cambio')
                .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
            
            if (cambios.length > 0) {
                fechaFin = new Date(cambios[0].fecha);
            }
        }
        
        const dias = Math.floor((fechaFin - fechaInicio) / (1000 * 60 * 60 * 24));
        diasTotales += Math.max(0, dias);
        
        console.log(`    → Inicial: ${serieObjetivo} desde ${arriendo.fecha_inicio} hasta ${fechaFin.toISOString().split('T')[0]} = ${dias} días`);
    }
    
    // ✅ CASO 2: La herramienta entró por CAMBIO
    if (arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0) {
        const cambios = arriendo.historial_arriendos
            .filter(h => h.tipo === 'Cambio de Herramienta' || h.tipo === 'Cambio')
            .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
        
        // Buscar en qué posición entró esta herramienta
        const indiceEntrada = cambios.findIndex(h => h.herramienta_serie === serieObjetivo);
        
        if (indiceEntrada !== -1) {
            const fechaEntrada = new Date(cambios[indiceEntrada].fecha);
            let fechaSalida;
            
            // Determinar cuándo salió
            if (indiceEntrada < cambios.length - 1) {
                // Salió en el siguiente cambio
                fechaSalida = new Date(cambios[indiceEntrada + 1].fecha);
            } else {
                // Es la última herramienta, usar fecha devolución o hoy
                fechaSalida = arriendo.fecha_devolucion ? 
                    new Date(arriendo.fecha_devolucion) : new Date();
            }
            
            const dias = Math.floor((fechaSalida - fechaEntrada) / (1000 * 60 * 60 * 24));
            diasTotales += Math.max(0, dias);
            
            console.log(`    → Cambio: ${serieObjetivo} desde ${cambios[indiceEntrada].fecha} hasta ${fechaSalida.toISOString().split('T')[0]} = ${dias} días`);
        }
    }
    
    return diasTotales;
}


function obtenerRanking(serie) {
    if (!rankingCalculado) {
        const herramienta = herramientasCache.find(h => h.serie === serie);
        if (herramienta && (herramienta.estado === 'Extraviada' || herramienta.estado === 'Fuera de Servicio')) {
            return { ranking: null, score: 0, excluido: true, motivoExclusion: herramienta.estado };
        }
        return { ranking: 5, score: 0 };
    }
    
    const datos = datosRanking.find(d => d.serie === serie);
    return datos || { ranking: 5, score: 0 };
}

function obtenerColorRanking(ranking) {
    const colores = {
        1: '#28a745', 2: '#17a2b8', 3: '#ffc107', 
        4: '#fd7e14', 5: '#dc3545'
    };
    return colores[ranking] || '#6c757d';
}

function obtenerTextoRanking(ranking) {
    const textos = {
        1: 'TOP', 2: 'MUY BUENO', 3: 'BUENO',
        4: 'REGULAR', 5: 'MEJORAR'
    };
    return textos[ranking] || 'N/A';
}

async function cargarInventario() {
    try {
        console.log('🔄 Iniciando carga de inventario...');
        
        const conectado = await verificarConexion();
        if (!conectado) return;

        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .order('id', { ascending: true });

        if (error) {
            console.error('Error loading inventory:', error);
            mostrarAlerta('Error al cargar el inventario: ' + error.message, 'error');
            return;
        }

        herramientasCache = herramientas || [];
        console.log('✅ Herramientas cargadas:', herramientasCache.length);
        
        // 1. Calcular ranking actual
        await calcularRankingMejorado();
        console.log('✅ Ranking calculado');
        
        // ELIMINADO: NO guardar en cada carga
        // await guardarRankingHistorico();
        
        // 2. Combinar con histórico
        await calcularRankingCombinado();
        console.log('✅ Ranking combinado');
        
        // 3. Calcular índice de fallo
        await calcularIndiceFallo();
        console.log('✅ Índice de fallo calculado');
        
        aplicarFiltros();
        console.log('✅ Filtros aplicados. herramientasFiltradas:', herramientasFiltradas.length);
        
        mostrarInventario();
        console.log('✅ Inventario mostrado');
        
        actualizarPaginacion();
        console.log('✅ Paginación actualizada');
        
    } catch (error) {
        console.error('❌ Unexpected error loading inventory:', error);
        mostrarAlerta('Error inesperado al cargar el inventario', 'error');
    }
}

// ============================================
// FILTROS MEJORADOS
// ============================================
function aplicarFiltros() {
    // IMPORTANTE: Asegurarse de que siempre hay datos base
    if (!herramientasCache || herramientasCache.length === 0) {
        herramientasFiltradas = [];
        return;
    }
    
    let resultado = [...herramientasCache];

    if (busquedaActual && busquedaActual.trim() !== '') {
        resultado = busquedaInteligente(resultado, busquedaActual);
    }

    if (filtroRankingActual !== 'todos') {
        const rankingFiltro = parseInt(filtroRankingActual);
        resultado = resultado.filter(h => obtenerRanking(h.serie).ranking === rankingFiltro);
    }

    if (filtroTipoActual !== 'todos') {
        resultado = resultado.filter(h => h.tipo === filtroTipoActual);
    }

    if (filtroCategoriaActual !== 'todos') {
        resultado = resultado.filter(h => h.categoria === filtroCategoriaActual);
    }

    if (filtroIndiceFalloActual !== 'todos') {
        resultado = resultado.filter(h => {
            const indice = obtenerIndiceFallo(h.serie);
            return indice.categoria === filtroIndiceFalloActual;
        });
    }

    herramientasFiltradas = resultado;
    paginaActual = 1;
}

function busquedaInteligente(herramientas, termino) {
    if (!termino || termino.trim() === '') return herramientas;

    const terminoLimpio = termino.toLowerCase().trim();
    
    return herramientas.filter(h => {
        const rankingData = obtenerRanking(h.serie);
        const indiceFalloData = obtenerIndiceFallo(h.serie);
        
        const busquedaBasica = [
            h.id_maquina,
            h.nombre,
            h.serie,
            h.marca,
            h.modelo,
            h.tipo,
            h.estado,
            h.categoria,
            h.ubicacion || ''
        ].some(campo => 
            campo.toString().toLowerCase().includes(terminoLimpio)
        );

        const busquedaRanking = 
            obtenerTextoRanking(rankingData.ranking).toLowerCase().includes(terminoLimpio) ||
            `ranking ${rankingData.ranking}`.includes(terminoLimpio) ||
            `#${rankingData.ranking}`.includes(terminoLimpio);

        const busquedaIndiceFallo = 
            indiceFalloData.categoria.toLowerCase().includes(terminoLimpio);

        const busquedaEstado = 
            (terminoLimpio.includes('disponible') && h.estado === 'Disponible') ||
            (terminoLimpio.includes('mantencion') && h.estado === 'En Mantención') ||
            (terminoLimpio.includes('arriendo') && h.estado === 'Arriendo');

        return busquedaBasica || busquedaRanking || busquedaIndiceFallo || busquedaEstado;
    });
}

function filtrarTabla() {
    busquedaActual = document.getElementById("buscarInput").value;
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

function filtrarPorRanking(ranking) {
    filtroRankingActual = ranking;
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

function filtrarPorTipo(tipo) {
    filtroTipoActual = tipo;
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

function filtrarPorCategoria(categoria) {
    filtroCategoriaActual = categoria;
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

function filtrarPorIndiceFallo(categoria) {
    filtroIndiceFalloActual = categoria;
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

function limpiarFiltros() {
    busquedaActual = '';
    document.getElementById('buscarInput').value = '';
    filtroRankingActual = 'todos';
    filtroTipoActual = 'todos';
    filtroCategoriaActual = 'todos';
    filtroIndiceFalloActual = 'todos';
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

// ============================================
// MOSTRAR INVENTARIO
// ============================================
function mostrarInventario() {
    const tablaBody = document.querySelector('#tablaInventario tbody');
    
    const indiceInicio = (paginaActual - 1) * elementosPorPagina;
    const indiceFin = indiceInicio + elementosPorPagina;
    const herramientasPagina = herramientasFiltradas.slice(indiceInicio, indiceFin);
    
    const hayDisponibles = herramientasPagina.some(h => h.estado === 'Disponible');
    actualizarEncabezadosTabla(hayDisponibles);
    
    tablaBody.innerHTML = '';

    if (herramientasPagina.length === 0) {
        const filaVacia = document.createElement('tr');
        filaVacia.innerHTML = `<td colspan="100%" style="text-align: center; padding: 20px; color: #666;">No se encontraron herramientas</td>`;
        tablaBody.appendChild(filaVacia);
        return;
    }

    herramientasPagina.forEach((h) => {
        const fila = document.createElement('tr');
        const rankingData = obtenerRanking(h.serie);
        const indiceFalloData = obtenerIndiceFallo(h.serie);
        
        let estadoClass = '';
        switch(h.estado) {
            case 'En Mantención': estadoClass = 'style="background-color: #fff3cd;"'; break;
            case 'Disponible': estadoClass = 'style="background-color: #d4edda;"'; break;
            case 'Arriendo': estadoClass = 'style="background-color: #d1ecf1;"'; break;
            case 'Fuera de Servicio': estadoClass = 'style="background-color: #f8d7da;"'; break;
            case 'X cambio': estadoClass = 'style="background-color: #d1ecf1;"'; break;
            case 'Extraviada': estadoClass = 'style="background-color: #c90011ff; color: white;"'; break;
        }

        let rankingHTML = '';
        if (rankingData.excluido || rankingData.ranking === null) {
            rankingHTML = `
                <div style="background: #6c757d; color: white; padding: 4px 8px; border-radius: 12px; font-weight: bold; font-size: 0.8em; text-align: center; min-width: 60px; cursor: help;" 
                     title="Excluida del ranking: ${rankingData.motivoExclusion || h.estado}">
                    ---<br><small>SIN RANK</small>
                </div>
            `;
        } else {
            const colorRanking = obtenerColorRanking(rankingData.ranking);
            const textoRanking = obtenerTextoRanking(rankingData.ranking);
            
            const tooltipTexto = `Puntaje Total: ${rankingData.score.toFixed(1)} puntos

Días Arriendo: ${rankingData.diasArrendados} días
Puntaje: ${rankingData.scoreDias || 0}/50 pts

Mantenciones: ${rankingData.mantencionesEmergencia}
Puntaje: ${rankingData.scoreMantencion || 0}/50 pts

${rankingData.tieneHistorico ? '📊 Incluye datos históricos preservados' : '⚡ Datos actuales'}`;

rankingHTML = `
    <div style="background: ${colorRanking}; color: white; padding: 4px 8px; border-radius: 12px; font-weight: bold; font-size: 0.8em; text-align: center; min-width: 60px; cursor: help;" 
         title="${tooltipTexto}">
        #${rankingData.ranking}<br><small>${textoRanking}</small>
    </div>
`;
        }

        const indiceFalloHTML = indiceFalloData.excluido ?
            `<div style="background: #6c757d; color: white; padding: 4px 8px; border-radius: 12px; text-align: center; font-size: 0.75em;">EXCLUIDA</div>` :
            `<div style="background: ${indiceFalloData.color}; color: white; padding: 6px 10px; border-radius: 12px; text-align: center; font-size: 0.8em; font-weight: bold; cursor: help;" 
                  title="Índice: ${indiceFalloData.indiceFallo} | Uso: ${indiceFalloData.tasaUtilizacion}%">
                ${indiceFalloData.categoria}
            </div>`;

        let filaHTML = `
            <td>${rankingHTML}</td>
            <td>${indiceFalloHTML}</td>
            <td>${h.id_maquina}</td>
            <td>${h.nombre}</td>
            <td>${h.serie}</td>
            <td>${h.marca}</td>
            <td>${h.modelo}</td>
            <td>${h.tipo}</td>
            <td ${estadoClass}><strong>${h.estado}</strong></td>
            <td>${h.imagen ? `<img src="${h.imagen}" class="maquina-img"/>` : 'Sin imagen'}</td>
            <td>${formatearFechaChilena(h.fecha_ingreso)}</td>
            <td style="padding: 6px 8px; background: ${getCategoriaColor(h.categoria)}; color: white; font-weight: bold; font-size: 0.8rem; text-align: center; border-radius: 4px;">${h.categoria}</td>
            <td>${h.peso} kg</td>
        `;

        if (hayDisponibles) {
            filaHTML += h.estado === 'Disponible' ? 
                `<td><strong>${h.ubicacion || 'Sin ubicación'}</strong></td>` :
                `<td style="color: #6c757d; font-style: italic;">N/A</td>`;
        }

        filaHTML += `
            <td>
                <button class="edit-btn" onclick="editar(${h.id})">Editar</button>
                <button class="delete-btn" onclick="eliminar(${h.id})">Eliminar</button>
                ${h.estado !== 'En Mantención' ? 
                    `<button class="mantenimiento-btn" onclick="irAMantencion(${h.id})">Mantención</button>` : 
                    `<button class="mantenimiento-btn" onclick="verEstadoMantencion('${h.serie}')" style="background-color: #6c757d;">En Mantención</button>`
                }
                <button class="mantenimiento-btn" onclick="verHistorial('${h.serie}')" style="background-color: #007bff;">Historial</button>
                <button class="mantenimiento-btn" onclick="verHistorialArriendo('${h.serie}')" style="background-color: #17a2b8;">Historial Arriendo</button>
                <button class="mantenimiento-btn" onclick="verRankingDetallado('${h.serie}')" style="background-color: #28a745;">Ranking</button>
                ${h.estado === 'Disponible' ? 
                    `<button class="arriendo-btn" onclick="irAArriendo(${h.id})">Arriendo</button>` : 
                    `<button class="arriendo-btn" onclick="alert('No disponible para arriendo')" style="background-color: #6c757d;">No Disponible</button>`
                }
            </td>
        `;

        fila.innerHTML = filaHTML;
        tablaBody.appendChild(fila);
    });

    mostrarInfoPaginacion();
}

function actualizarEncabezadosTabla(hayDisponibles) {
    const tablaHead = document.querySelector('#tablaInventario thead tr');
    if (!tablaHead) return;
    
    let encabezados = [
        'Ranking', 'Índice Fallo', 'ID', 'Nombre', 'Serie', 'Marca', 
        'Modelo', 'Tipo', 'Estado', 'Imagen', 'Fecha', 'Categoría', 'Peso'
    ];
    
    if (hayDisponibles) encabezados.push('Ubicación');
    encabezados.push('Acciones');
    
    tablaHead.innerHTML = encabezados.map(e => `<th>${e}</th>`).join('');
}

function getCategoriaColor(categoria) {
    const colores = {
        'Eléctrica': '#007bff',
        'Manual': '#28a745', 
        'Soldadura': '#fd7e14',
        'Medición': '#6f42c1',
        'Corte': '#dc3545',
        'Neumática': '#17a2b8',
        'Hidráulica': '#ffc107'
    };
    return colores[categoria] || '#6c757d';
}

function mostrarInfoPaginacion() {
    let infoElemento = document.getElementById('info-paginacion');
    if (!infoElemento) {
        infoElemento = document.createElement('div');
        infoElemento.id = 'info-paginacion';
        const tabla = document.getElementById('tablaInventario');
        tabla.parentNode.insertBefore(infoElemento, tabla);
    }
    
    const indiceInicio = (paginaActual - 1) * elementosPorPagina + 1;
    const indiceFin = Math.min(paginaActual * elementosPorPagina, herramientasFiltradas.length);
    
    const tiposUnicos = [...new Set(herramientasCache.map(h => h.tipo))].sort();
    const categoriasUnicas = [...new Set(herramientasCache.map(h => h.categoria))].sort();
    
    infoElemento.innerHTML = `
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 15px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <span style="font-weight: bold;">Mostrando ${indiceInicio} - ${indiceFin} de ${herramientasFiltradas.length}</span>
                <button onclick="limpiarFiltros()" style="background: #e9ecef; color: #495057; border: 1px solid #ced4da; padding: 6px 12px; border-radius: 4px; cursor: pointer;">
                    Limpiar Filtros
                </button>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">
                <div>
                    <label style="font-size: 0.85em; color: #666; margin-bottom: 5px; display: block;">Ranking</label>
                    <select onchange="filtrarPorRanking(this.value)" style="width: 100%; padding: 6px; border-radius: 4px; border: 1px solid #ced4da;">
                        <option value="todos" ${filtroRankingActual === 'todos' ? 'selected' : ''}>Todos</option>
                        <option value="1" ${filtroRankingActual === '1' ? 'selected' : ''}>TOP (#1)</option>
                        <option value="2" ${filtroRankingActual === '2' ? 'selected' : ''}>Muy Bueno (#2)</option>
                        <option value="3" ${filtroRankingActual === '3' ? 'selected' : ''}>Bueno (#3)</option>
                        <option value="4" ${filtroRankingActual === '4' ? 'selected' : ''}>Regular (#4)</option>
                        <option value="5" ${filtroRankingActual === '5' ? 'selected' : ''}>Mejorar (#5)</option>
                    </select>
                </div>
                
                <div>
                    <label style="font-size: 0.85em; color: #666; margin-bottom: 5px; display: block;">Tipo</label>
                    <select onchange="filtrarPorTipo(this.value)" style="width: 100%; padding: 6px; border-radius: 4px; border: 1px solid #ced4da;">
                        <option value="todos" ${filtroTipoActual === 'todos' ? 'selected' : ''}>Todos</option>
                        ${tiposUnicos.map(tipo => `<option value="${tipo}" ${filtroTipoActual === tipo ? 'selected' : ''}>${tipo}</option>`).join('')}
                    </select>
                </div>
                
                <div>
                    <label style="font-size: 0.85em; color: #666; margin-bottom: 5px; display: block;">Categoría</label>
                    <select onchange="filtrarPorCategoria(this.value)" style="width: 100%; padding: 6px; border-radius: 4px; border: 1px solid #ced4da;">
                        <option value="todos" ${filtroCategoriaActual === 'todos' ? 'selected' : ''}>Todas</option>
                        ${categoriasUnicas.map(cat => `<option value="${cat}" ${filtroCategoriaActual === cat ? 'selected' : ''}>${cat}</option>`).join('')}
                    </select>
                </div>
                
                <div>
                    <label style="font-size: 0.85em; color: #666; margin-bottom: 5px; display: block;">Índice de Fallo</label>
                    <select onchange="filtrarPorIndiceFallo(this.value)" style="width: 100%; padding: 6px; border-radius: 4px; border: 1px solid #ced4da;">
                        <option value="todos" ${filtroIndiceFalloActual === 'todos' ? 'selected' : ''}>Todos</option>
                        <option value="EXCELENTE" ${filtroIndiceFalloActual === 'EXCELENTE' ? 'selected' : ''}>Excelente</option>
                        <option value="BUENA" ${filtroIndiceFalloActual === 'BUENA' ? 'selected' : ''}>Buena</option>
                        <option value="REGULAR" ${filtroIndiceFalloActual === 'REGULAR' ? 'selected' : ''}>Regular</option>
                        <option value="PROBLEMÁTICA" ${filtroIndiceFalloActual === 'PROBLEMÁTICA' ? 'selected' : ''}>Problemática</option>
                        <option value="ALTO RIESGO" ${filtroIndiceFalloActual === 'ALTO RIESGO' ? 'selected' : ''}>Alto Riesgo</option>
                        <option value="CRÍTICA" ${filtroIndiceFalloActual === 'CRÍTICA' ? 'selected' : ''}>Crítica</option>
                    </select>
                </div>
            </div>
        </div>
    `;
}

// ============================================
// FUNCIONES DE PAGINACIÓN
// ============================================
function actualizarPaginacion() {
    const totalPaginas = Math.ceil(herramientasFiltradas.length / elementosPorPagina);
    let contenedorPaginacion = document.getElementById('paginacion');
    
    if (!contenedorPaginacion) {
        contenedorPaginacion = document.createElement('div');
        contenedorPaginacion.id = 'paginacion';
        contenedorPaginacion.style.cssText = 'display: flex; justify-content: center; gap: 10px; margin: 20px 0; flex-wrap: wrap;';
        const tabla = document.getElementById('tablaInventario');
        tabla.parentNode.insertBefore(contenedorPaginacion, tabla.nextSibling);
    }
    
    contenedorPaginacion.innerHTML = '';

    if (totalPaginas <= 1) {
        contenedorPaginacion.style.display = 'none';
        return;
    }

    contenedorPaginacion.style.display = 'flex';

    const btnAnterior = document.createElement('button');
    btnAnterior.textContent = '← Anterior';
    btnAnterior.disabled = paginaActual === 1;
    btnAnterior.style.cssText = 'padding: 8px 15px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer; background: white;';
    btnAnterior.onclick = () => cambiarPagina(paginaActual - 1);
    contenedorPaginacion.appendChild(btnAnterior);

    for (let i = 1; i <= totalPaginas; i++) {
        if (i === 1 || i === totalPaginas || (i >= paginaActual - 2 && i <= paginaActual + 2)) {
            const btnPagina = document.createElement('button');
            btnPagina.textContent = i;
            btnPagina.style.cssText = `padding: 8px 12px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer; background: ${i === paginaActual ? '#007bff' : 'white'}; color: ${i === paginaActual ? 'white' : 'black'};`;
            btnPagina.onclick = () => cambiarPagina(i);
            contenedorPaginacion.appendChild(btnPagina);
        } else if (i === paginaActual - 3 || i === paginaActual + 3) {
            const span = document.createElement('span');
            span.textContent = '...';
            span.style.cssText = 'padding: 8px 12px;';
            contenedorPaginacion.appendChild(span);
        }
    }

    const btnSiguiente = document.createElement('button');
    btnSiguiente.textContent = 'Siguiente →';
    btnSiguiente.disabled = paginaActual === totalPaginas;
    btnSiguiente.style.cssText = 'padding: 8px 15px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer; background: white;';
    btnSiguiente.onclick = () => cambiarPagina(paginaActual + 1);
    contenedorPaginacion.appendChild(btnSiguiente);
}

function cambiarPagina(nuevaPagina) {
    const totalPaginas = Math.ceil(herramientasFiltradas.length / elementosPorPagina);
    if (nuevaPagina < 1 || nuevaPagina > totalPaginas) return;
    paginaActual = nuevaPagina;
    mostrarInventario();
    actualizarPaginacion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================
// FUNCIONES DE EDICIÓN Y ELIMINACIÓN
// ============================================
async function editar(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta) {
        mostrarAlerta('Herramienta no encontrada', 'error');
        return;
    }

    document.getElementById('edit-id').value = herramienta.id;
    document.getElementById('edit-nombre').value = herramienta.nombre;
    document.getElementById('edit-serie').value = herramienta.serie;
    document.getElementById('edit-marca').value = herramienta.marca;
    document.getElementById('edit-modelo').value = herramienta.modelo;
    document.getElementById('edit-tipo').value = herramienta.tipo;
    document.getElementById('edit-estado').value = herramienta.estado;
    document.getElementById('edit-imagen').value = herramienta.imagen || '';
    document.getElementById('edit-fecha').value = herramienta.fecha_ingreso;
    document.getElementById('edit-categoria').value = herramienta.categoria;
    document.getElementById('edit-peso').value = herramienta.peso;
    document.getElementById('edit-ubicacion').value = herramienta.ubicacion || '';

    document.getElementById('modalEditar').style.display = 'flex';
}

function cerrarModal() {
    document.getElementById('modalEditar').style.display = 'none';
}

async function guardarEdicion() {
    const herramientaId = document.getElementById('edit-id').value;
    
    const datosActualizados = {
        nombre: document.getElementById('edit-nombre').value.trim(),
        serie: document.getElementById('edit-serie').value.trim(),
        marca: document.getElementById('edit-marca').value.trim(),
        modelo: document.getElementById('edit-modelo').value.trim(),
        tipo: document.getElementById('edit-tipo').value.trim(),
        estado: document.getElementById('edit-estado').value,
        imagen: document.getElementById('edit-imagen').value.trim(),
        fecha_ingreso: document.getElementById('edit-fecha').value,
        categoria: document.getElementById('edit-categoria').value,
        peso: parseFloat(document.getElementById('edit-peso').value),
        ubicacion: document.getElementById('edit-ubicacion').value.trim(),
        actualizado_en: new Date().toISOString()
    };

    if (!datosActualizados.nombre || !datosActualizados.serie || !datosActualizados.marca) {
        mostrarAlerta('Complete todos los campos obligatorios', 'error');
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from('herramientas')
            .update(datosActualizados)
            .eq('id', herramientaId)
            .select();

        if (error) {
            console.error('Error updating tool:', error);
            mostrarAlerta('Error al actualizar: ' + error.message, 'error');
        } else {
            mostrarAlerta('Herramienta actualizada con éxito', 'success');
            cerrarModal();
            cargarInventario();
        }
    } catch (error) {
        console.error('Unexpected error:', error);
        mostrarAlerta('Error inesperado', 'error');
    }
}

// ============================================
// FUNCIÓN MEJORADA: Eliminar herramienta con manejo de dependencias
// ============================================
async function eliminar(herramientaId) {
    if (!confirm('¿Estás seguro de eliminar esta herramienta?\n\n⚠️ Esta acción eliminará TODOS los registros asociados (arriendos, mantenciones, historial).')) return;

    const claveIngresada = prompt('Por seguridad, ingresa la clave de administrador:');
    if (claveIngresada === null) return;

    const CLAVE_ADMIN = 'Marco2025';
    
    if (claveIngresada !== CLAVE_ADMIN) {
        mostrarAlerta('Clave incorrecta', 'error');
        return;
    }

    try {
        // 1. Primero obtener la serie de la herramienta
        const { data: herramienta, error: errorHerramienta } = await supabaseClient
            .from('herramientas')
            .select('serie')
            .eq('id', herramientaId)
            .single();

        if (errorHerramienta || !herramienta) {
            mostrarAlerta('Error: Herramienta no encontrada', 'error');
            return;
        }

        const serie = herramienta.serie;
        
        console.log(`🗑️ Iniciando eliminación en cascada para serie: ${serie}`);

        // 2. ELIMINAR EN ESTE ORDEN (para evitar conflictos de FK):

        // a) Eliminar de historial_ranking
        const { error: errorRanking } = await supabaseClient
            .from('historial_ranking')
            .delete()
            .eq('herramienta_serie', serie);

        if (errorRanking) console.warn('⚠️ No se pudo eliminar historial_ranking:', errorRanking);

        // b) Eliminar de historial_mantenciones
        const { error: errorHistorialMant } = await supabaseClient
            .from('historial_mantenciones')
            .delete()
            .eq('herramienta_serie', serie);

        if (errorHistorialMant) console.warn('⚠️ No se pudo eliminar historial_mantenciones:', errorHistorialMant);

        // c) Eliminar de mantenimientos (activos)
        const { error: errorMantenciones } = await supabaseClient
            .from('mantenimientos')
            .delete()
            .eq('herramienta_serie', serie);

        if (errorMantenciones) console.warn('⚠️ No se pudo eliminar mantenimientos:', errorMantenciones);

        // d) Eliminar de arriendos_backup
        const { error: errorArriendosBackup } = await supabaseClient
            .from('arriendos_backup')
            .delete()
            .eq('herramienta_serie', serie);

        if (errorArriendosBackup) console.warn('⚠️ No se pudo eliminar arriendos_backup:', errorArriendosBackup);

        // e) Para arriendos activos, necesitamos manejar los cambios
        // Primero buscar arriendos que involucren esta herramienta
        const { data: arriendosConHerramienta, error: errorBuscarArriendos } = await supabaseClient
            .from('arriendos')
            .select('id_arriendo, herramienta_serie, historial_arriendos')
            .or(`herramienta_serie.eq.${serie}`);

        if (!errorBuscarArriendos && arriendosConHerramienta) {
            for (const arriendo of arriendosConHerramienta) {
                // Si es la herramienta principal, marcar arriendo como problemático
                if (arriendo.herramienta_serie === serie) {
                    await supabaseClient
                        .from('arriendos')
                        .update({ 
                            estado: 'Problemático - Herramienta Eliminada',
                            observaciones: `HERRAMIENTA PRINCIPAL ELIMINADA: ${serie}`
                        })
                        .eq('id_arriendo', arriendo.id_arriendo);
                }
                
                // Eliminar del historial de arriendos
                await supabaseClient
                    .from('historial_arriendos')
                    .delete()
                    .eq('herramienta_serie', serie)
                    .eq('arriendo_id', arriendo.id_arriendo);
            }
        }

        // 3. FINALMENTE: Eliminar la herramienta
        const { error: errorEliminar } = await supabaseClient
            .from('herramientas')
            .delete()
            .eq('id', herramientaId);

        if (errorEliminar) {
            console.error('❌ Error final eliminando herramienta:', errorEliminar);
            
            if (errorEliminar.code === '23503') { // Foreign key violation
                mostrarAlerta(
                    'No se puede eliminar: Existen registros activos vinculados.\n\n' +
                    'Solución: Contacta al administrador para eliminación manual.', 
                    'error'
                );
            } else {
                mostrarAlerta('Error al eliminar: ' + errorEliminar.message, 'error');
            }
        } else {
            mostrarAlerta('✅ Herramienta eliminada exitosamente', 'success');
            
            // Invalidar caché para forzar recálculo
            invalidarCacheIndiceFallo();
            
            // Recargar inventario
            cargarInventario();
        }
        
    } catch (error) {
        console.error('❌ Error inesperado:', error);
        mostrarAlerta('Error inesperado al eliminar: ' + error.message, 'error');
    }
}

// ============================================
// FUNCIONES DE NAVEGACIÓN
// ============================================
async function irAArriendo(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta || herramienta.estado !== 'Disponible') {
        alert('Esta herramienta no está disponible para arriendo');
        return;
    }

    sessionStorage.setItem('herramientaArriendo', JSON.stringify(herramienta));
    window.location.href = 'registrararriendo.html';
}

async function irAMantencion(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta) {
        alert('Herramienta no encontrada');
        return;
    }

    if (herramienta.estado === 'En Mantención') {
        alert('Esta herramienta ya está en mantención');
        return;
    }

    herramienta.estado_previo = herramienta.estado;
    sessionStorage.setItem('herramientaMantencion', JSON.stringify(herramienta));
    window.location.href = 'registrarmantencion.html';
}

async function verEstadoMantencion(numeroSerie) {
    try {
        const { data: mantenciones, error } = await supabaseClient
            .from('mantenciones')
            .select('*')
            .eq('herramienta_serie', numeroSerie)
            .neq('estado', 'Completada')
            .order('creado_en', { ascending: false })
            .limit(1);

        if (error) {
            console.error('Error fetching maintenance:', error);
            alert('Error al obtener información');
            return;
        }

        if (mantenciones && mantenciones.length > 0) {
            const m = mantenciones[0];
            alert(`Estado de Mantención:\nTipo: ${m.tipo_mantencion}\nEstado: ${m.estado}\nTécnico: ${m.tecnico}\nFecha: ${m.fecha_programada}`);
        } else {
            alert('No se encontró información de mantención activa');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error inesperado');
    }
}

// ============================================
// FUNCIÓN MEJORADA: Ver ranking detallado con RECOMENDACIONES INTELIGENTES
// ============================================
async function verRankingDetallado(serie) {
    const herramienta = herramientasCache.find(h => h.serie === serie);
    const rankingData = obtenerRanking(serie);
    const indiceFalloData = obtenerIndiceFallo(serie);
    
    if (!herramienta) {
        mostrarAlerta('Herramienta no encontrada', 'error');
        return;
    }
    
    const modal = document.getElementById('modalRanking');
    const contenido = document.getElementById('rankingDetalladoContenido');
    
    if (!modal || !contenido) {
        mostrarAlerta('Error: Modal no encontrado', 'error');
        return;
    }
    
    const modalTitle = modal.querySelector('h2');
    if (modalTitle) {
        modalTitle.innerHTML = `Análisis Completo - ${herramienta.nombre}<br><small style="font-size: 0.6em; color: #6c757d;">Serie: ${serie}</small>`;
    }
    
    if (rankingData.excluido) {
        contenido.innerHTML = `
            <div style="text-align: center; padding: 40px; background: #f8d7da; border-radius: 8px;">
                <h3 style="color: #721c24;">Herramienta Excluida del Análisis</h3>
                <p>Estado: ${herramienta.estado}</p>
                <p style="margin-top: 15px; color: #666;">Esta herramienta no participa en el ranking debido a su estado actual.</p>
            </div>
        `;
        modal.style.display = 'flex';
        return;
    }

    // ✅ GENERAR RECOMENDACIONES INTELIGENTES
    const recomendacion = generarRecomendacionInteligente(rankingData, indiceFalloData, herramienta);

    // ✅ OBTENER DESGLOSE DE ARRIENDOS
    let desglosHTML = '<p style="text-align: center; color: #666;">Cargando historial de arriendos...</p>';
    
    try {
        const { data: arriendosActivos } = await supabaseClient
            .from('arriendos')
            .select(`
                id_arriendo,
                fecha_inicio,
                fecha_devolucion,
                herramienta_serie,
                estado,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_serie
                )
            `)
            .or(`herramienta_serie.eq.${serie}`)
            .order('fecha_inicio', { ascending: false });

        const { data: arriendosBackup } = await supabaseClient
            .from('arriendos_backup')
            .select('*')
            .or(`herramienta_serie.eq.${serie}`)
            .order('fecha_inicio', { ascending: false });

        const todosArriendos = [];

        if (arriendosActivos) {
            arriendosActivos.forEach(arriendo => {
                const diasCalculados = calcularDiasDeArriendo(arriendo, serie);
                if (diasCalculados > 0) {
                    todosArriendos.push({
                        id: arriendo.id_arriendo,
                        dias: diasCalculados,
                        fechaInicio: arriendo.fecha_inicio,
                        fechaFin: arriendo.fecha_devolucion || 'Activo',
                        estado: arriendo.estado,
                        esBackup: false
                    });
                }
            });
        }

        if (arriendosBackup) {
            arriendosBackup.forEach(arriendo => {
                const arriendoReconstruido = {
                    fecha_inicio: arriendo.fecha_inicio,
                    fecha_devolucion: arriendo.fecha_devolucion,
                    herramienta_serie: arriendo.herramienta_serie,
                    historial_arriendos: []
                };
                
                const diasCalculados = calcularDiasDeArriendo(arriendoReconstruido, serie);
                if (diasCalculados > 0) {
                    todosArriendos.push({
                        id: arriendo.id_arriendo,
                        dias: diasCalculados,
                        fechaInicio: arriendo.fecha_inicio,
                        fechaFin: arriendo.fecha_devolucion || 'Eliminado',
                        estado: 'Eliminado',
                        esBackup: true
                    });
                }
            });
        }

        if (todosArriendos.length === 0) {
            desglosHTML = `
                <div style="text-align: center; padding: 20px; background: #f8f9fa; border-radius: 8px;">
                    <p style="color: #6c757d; margin: 0;">No hay arriendos registrados para esta herramienta</p>
                </div>
            `;
        } else {
            const totalDias = todosArriendos.reduce((sum, a) => sum + a.dias, 0);
            
            desglosHTML = `
                <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin-bottom: 15px; border-left: 4px solid #2196f3;">
                    <h4 style="margin: 0 0 10px 0; color: #1976d2;">Desglose de Arriendos (${todosArriendos.length} arriendos)</h4>
                    <div style="font-weight: bold; font-size: 1.1em; color: #1565c0;">
                        Total acumulado: ${totalDias} días
                    </div>
                </div>
                
                <div style="max-height: 300px; overflow-y: auto; border: 1px solid #ddd; border-radius: 8px; padding: 10px;">
                    ${todosArriendos.map((arriendo) => {
                        const bgColor = arriendo.esBackup ? '#fff3cd' : (arriendo.estado === 'Activo' ? '#d1ecf1' : '#d4edda');
                        const borderColor = arriendo.esBackup ? '#ffc107' : (arriendo.estado === 'Activo' ? '#17a2b8' : '#28a745');
                        const badge = arriendo.esBackup ? 
                            '<span style="background: #ffc107; color: #000; padding: 2px 8px; border-radius: 10px; font-size: 0.75em; margin-left: 8px;">ELIMINADO</span>' :
                            (arriendo.estado === 'Activo' ? 
                                '<span style="background: #17a2b8; color: white; padding: 2px 8px; border-radius: 10px; font-size: 0.75em; margin-left: 8px;">ACTIVO</span>' :
                                '<span style="background: #28a745; color: white; padding: 2px 8px; border-radius: 10px; font-size: 0.75em; margin-left: 8px;">COMPLETADO</span>');
                        
                        return `
                            <div style="background: ${bgColor}; border-left: 4px solid ${borderColor}; padding: 12px; margin-bottom: 10px; border-radius: 6px;">
                                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                                    <div>
                                        <strong style="font-size: 1.05em;">${arriendo.id}</strong>
                                        ${badge}
                                    </div>
                                    <div style="background: ${borderColor}; color: white; padding: 4px 12px; border-radius: 15px; font-weight: bold; font-size: 0.95em;">
                                        ${arriendo.dias} días
                                    </div>
                                </div>
                                <div style="font-size: 0.9em; color: #495057;">
                                    <div>Inicio: ${formatearFechaChilena(arriendo.fechaInicio)}</div>
                                    <div>Fin: ${arriendo.fechaFin === 'Activo' || arriendo.fechaFin === 'Eliminado' ? arriendo.fechaFin : formatearFechaChilena(arriendo.fechaFin)}</div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }
    } catch (error) {
        console.error('Error obteniendo arriendos:', error);
        desglosHTML = `
            <div style="text-align: center; padding: 20px; background: #f8d7da; border-radius: 8px;">
                <p style="color: #721c24; margin: 0;">Error al cargar historial de arriendos</p>
            </div>
        `;
    }

    const colorRanking = obtenerColorRanking(rankingData.ranking);
    const textoRanking = obtenerTextoRanking(rankingData.ranking);
    
    contenido.innerHTML = `
        <!-- ✅ SECCIÓN DE RECOMENDACIONES (NUEVA) -->
        <div style="background: linear-gradient(135deg, ${recomendacion.colorFondo} 0%, ${recomendacion.colorFondo}dd 100%); 
                    border-radius: 12px; 
                    padding: 25px; 
                    margin-bottom: 25px; 
                    border-left: 6px solid ${recomendacion.colorBorde};
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
            <div style="display: flex; align-items: center; gap: 15px; margin-bottom: 15px;">
                <div style="font-size: 2.5em;">${recomendacion.icono}</div>
                <div>
                    <h3 style="margin: 0; color: ${recomendacion.colorTexto}; font-size: 1.3em;">
                        ${recomendacion.titulo}
                    </h3>
                    <div style="color: ${recomendacion.colorTexto}; opacity: 0.9; font-size: 0.9em; margin-top: 5px;">
                        ${recomendacion.subtitulo}
                    </div>
                </div>
            </div>
            
            <div style="background: rgba(255,255,255,0.9); padding: 20px; border-radius: 8px; margin-bottom: 15px;">
                <h4 style="margin: 0 0 12px 0; color: #333; font-size: 1.1em;">📋 Diagnóstico:</h4>
                <p style="margin: 0; line-height: 1.6; color: #555;">${recomendacion.diagnostico}</p>
            </div>
            
            <div style="background: rgba(255,255,255,0.95); padding: 20px; border-radius: 8px;">
                <h4 style="margin: 0 0 12px 0; color: #333; font-size: 1.1em;">✅ Acciones Recomendadas:</h4>
                <ul style="margin: 0; padding-left: 20px; line-height: 1.8; color: #555;">
                    ${recomendacion.acciones.map(accion => `<li><strong>${accion}</strong></li>`).join('')}
                </ul>
            </div>
            
            ${recomendacion.urgencia ? `
                <div style="background: rgba(220, 53, 69, 0.15); 
                            padding: 15px; 
                            border-radius: 8px; 
                            margin-top: 15px; 
                            border-left: 4px solid #dc3545;">
                    <strong style="color: #dc3545;">⚠️ URGENCIA:</strong> 
                    <span style="color: #721c24;">${recomendacion.urgencia}</span>
                </div>
            ` : ''}
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px;">
            <div style="background: ${colorRanking}20; border-radius: 12px; padding: 25px; border-left: 5px solid ${colorRanking};">
                <h3 style="margin: 0 0 10px 0; color: ${colorRanking};">Ranking Operativo</h3>
                <div style="text-align: center; margin: 20px 0;">
                    <div style="font-size: 3em; font-weight: bold; color: ${colorRanking};">#${rankingData.ranking}</div>
                    <div style="font-size: 1.2em; color: #6c757d;">${textoRanking}</div>
                    <div style="margin-top: 10px; font-size: 1.5em; font-weight: bold;">${rankingData.score.toFixed(1)} pts</div>
                </div>
                <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 15px;">
                    <div style="margin: 8px 0;"><strong>Días Arrendados:</strong> ${rankingData.diasArrendados} días</div>
                    <div style="margin: 8px 0;"><strong>Mantenciones Críticas:</strong> ${rankingData.mantencionesEmergencia}</div>
                </div>
            </div>
            
            <div style="background: ${indiceFalloData.color}20; border-radius: 12px; padding: 25px; border-left: 5px solid ${indiceFalloData.color};">
                <h3 style="margin: 0 0 10px 0; color: ${indiceFalloData.color};">Índice de Fallo</h3>
                <div style="text-align: center; margin: 20px 0;">
                    <div style="font-size: 2.5em; font-weight: bold; color: ${indiceFalloData.color};">${indiceFalloData.categoria}</div>
                    <div style="font-size: 1.5em; margin-top: 10px;">${indiceFalloData.indiceFallo} / 100</div>
                </div>
                <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 15px;">
                    <div style="margin: 8px 0;"><strong>Tasa de Uso:</strong> ${indiceFalloData.tasaUtilizacion}%</div>
                    <div style="margin: 8px 0;"><strong>Reparaciones Totales:</strong> ${indiceFalloData.reparacionesTotales}</div>
                    <div style="margin: 8px 0;"><strong>Emergencias:</strong> ${indiceFalloData.emergencias}</div>
                    <div style="margin: 8px 0;"><strong>Correctivas:</strong> ${indiceFalloData.correctivas}</div>
                </div>
            </div>
        </div>
        
        <div style="background: #f8f9fa; border-radius: 10px; padding: 20px; margin-bottom: 20px;">
            <h4 style="margin: 0 0 15px 0; color: #495057; display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 1.3em;">📋</span>
                Historial Detallado de Arriendos
            </h4>
            ${desglosHTML}
        </div>
        
        <div style="background: #f8f9fa; border-radius: 10px; padding: 20px;">
            <h4>Información de la Herramienta</h4>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div><strong>ID:</strong> ${herramienta.id_maquina}</div>
                <div><strong>Marca:</strong> ${herramienta.marca}</div>
                <div><strong>Modelo:</strong> ${herramienta.modelo}</div>
                <div><strong>Estado:</strong> ${herramienta.estado}</div>
                <div><strong>Categoría:</strong> ${herramienta.categoria}</div>
                <div><strong>Tipo:</strong> ${herramienta.tipo}</div>
            </div>
        </div>
    `;
    
    modal.style.display = 'flex';
}
// ============================================
// FUNCIÓN NUEVA: Generar Recomendación Inteligente
// ============================================
function generarRecomendacionInteligente(rankingData, indiceFalloData, herramienta) {
    const ranking = rankingData.ranking;
    const score = rankingData.score;
    const diasArrendados = rankingData.diasArrendados;
    const mantencionesCriticas = rankingData.mantencionesEmergencia;
    
    const categoria = indiceFalloData.categoria;
    const indiceFallo = parseFloat(indiceFalloData.indiceFallo);
    const tasaUso = parseFloat(indiceFalloData.tasaUtilizacion);
    const reparacionesTotales = indiceFalloData.reparacionesTotales;
    const emergencias = indiceFalloData.emergencias;
    
    // ============================================
    // CASO 1: EXCELENTE (Ranking #1 + Índice Bajo)
    // ============================================
    if (ranking === 1 && categoria === 'EXCELENTE') {
        return {
            titulo: '🌟 HERRAMIENTA ESTRELLA',
            subtitulo: 'Rendimiento excepcional - Máxima confiabilidad',
            icono: '⭐',
            colorFondo: '#d4edda',
            colorBorde: '#28a745',
            colorTexto: '#155724',
            diagnostico: `Esta herramienta es ejemplar. Ha sido arrendada ${diasArrendados} días sin presentar fallas graves (${mantencionesCriticas} mantenciones críticas). Su tasa de utilización del ${tasaUso}% demuestra alta demanda y rentabilidad.`,
            acciones: [
                'Mantener programa de mantenimiento preventivo actual',
                'Considerar adquirir más unidades de este modelo',
                'Priorizar en ofertas comerciales por su confiabilidad',
                'Usar como referencia para futuras compras',
                'Monitorear que mantenga este desempeño'
            ],
            urgencia: null
        };
    }
    
    // ============================================
    // CASO 2: RANKING #1 PERO ÍNDICE REGULAR/BUENO
    // ============================================
    if (ranking === 1 && (categoria === 'BUENA' || categoria === 'REGULAR')) {
        return {
            titulo: '✅ BUEN DESEMPEÑO CON ÁREA DE MEJORA',
            subtitulo: 'Alto uso pero requiere atención en mantenciones',
            icono: '📊',
            colorFondo: '#d1ecf1',
            colorBorde: '#17a2b8',
            colorTexto: '#0c5460',
            diagnostico: `Herramienta de alto rendimiento (${diasArrendados} días arrendados), pero presenta ${mantencionesCriticas} mantenciones críticas que afectan su confiabilidad. El índice de fallo de ${indiceFallo} puntos sugiere desgaste acumulado.`,
            acciones: [
                'Intensificar mantenimiento preventivo',
                'Revisar causas de las fallas recurrentes',
                'Evaluar reemplazo de componentes críticos',
                'Capacitar a clientes en uso correcto',
                'Programar revisión técnica exhaustiva'
            ],
            urgencia: null
        };
    }
    
    // ============================================
    // CASO 3: RANKING #2 (MUY BUENO)
    // ============================================
    if (ranking === 2) {
        return {
            titulo: '👍 MUY BUEN RENDIMIENTO',
            subtitulo: 'Herramienta confiable y rentable',
            icono: '✨',
            colorFondo: '#d1ecf1',
            colorBorde: '#17a2b8',
            colorTexto: '#0c5460',
            diagnostico: `Desempeño sólido con ${diasArrendados} días de trabajo. Presenta ${mantencionesCriticas} mantenciones críticas, pero se mantiene en niveles aceptables. Tasa de uso: ${tasaUso}%.`,
            acciones: [
                'Continuar con mantenimiento preventivo programado',
                'Monitorear que no aumente el índice de fallo',
                'Registrar observaciones de clientes sobre su uso',
                'Mantener en cartera activa de arriendos',
                'Considerar como segunda opción para clientes'
            ],
            urgencia: null
        };
    }
    
    // ============================================
    // CASO 4: RANKING #3 (BUENO) - NORMAL
    // ============================================
    if (ranking === 3 && mantencionesCriticas <= 2) {
        return {
            titulo: '👌 RENDIMIENTO ACEPTABLE',
            subtitulo: 'Desempeño estable dentro de lo esperado',
            icono: '📈',
            colorFondo: '#fff3cd',
            colorBorde: '#ffc107',
            colorTexto: '#856404',
            diagnostico: `Herramienta con desempeño normal. ${diasArrendados} días arrendados y ${mantencionesCriticas} mantenciones críticas. Tasa de uso del ${tasaUso}% indica demanda moderada.`,
            acciones: [
                'Mantener ciclos de mantenimiento preventivo',
                'Evaluar oportunidades de aumentar su uso',
                'Revisar estrategia de precios si es necesario',
                'Asegurar disponibilidad para temporadas altas',
                'Monitorear evolución del índice de fallo'
            ],
            urgencia: null
        };
    }
    
    // ============================================
    // CASO 5: RANKING #3 PERO CON MUCHAS FALLAS
    // ============================================
    if (ranking === 3 && mantencionesCriticas >= 3) {
        return {
            titulo: '⚠️ RENDIMIENTO INESTABLE',
            subtitulo: 'Buen uso pero fallas frecuentes',
            icono: '🔧',
            colorFondo: '#fff3cd',
            colorBorde: '#ffc107',
            colorTexto: '#856404',
            diagnostico: `Aunque tiene ${diasArrendados} días de arriendo, presenta ${mantencionesCriticas} mantenciones críticas (${reparacionesTotales} reparaciones totales, ${emergencias} emergencias). Esto genera costos elevados y afecta satisfacción del cliente.`,
            acciones: [
                'Realizar inspección técnica completa inmediata',
                'Identificar componente o sistema problemático',
                'Evaluar costo vs. beneficio de reparación mayor',
                'Considerar reemplazo si costos exceden 40% del valor',
                'Aumentar precio de arriendo para compensar mantenciones'
            ],
            urgencia: 'Programar revisión técnica en los próximos 15 días'
        };
    }
    
    // ============================================
    // CASO 6: RANKING #4 (REGULAR) - POCO USO
    // ============================================
    if (ranking === 4 && tasaUso < 30) {
        return {
            titulo: '📉 BAJO RENDIMIENTO - POCO DEMANDADA',
            subtitulo: 'Herramienta subutilizada',
            icono: '💤',
            colorFondo: '#ffe5b4',
            colorBorde: '#fd7e14',
            colorTexto: '#8a4a00',
            diagnostico: `Solo ${diasArrendados} días arrendados en su historial. Tasa de uso del ${tasaUso}% muy por debajo del objetivo (60%). ${mantencionesCriticas} mantenciones críticas agravan la situación.`,
            acciones: [
                'Analizar por qué no se arrienda (precio, modelo obsoleto, competencia)',
                'Evaluar reducción de precio o promociones',
                'Considerar cambio de mercado objetivo',
                'Revisar si cumple necesidades actuales de clientes',
                'Evaluar venta o dar de baja si no mejora en 3 meses'
            ],
            urgencia: 'Decisión estratégica requerida en próxima reunión gerencial'
        };
    }
    
    // ============================================
    // CASO 7: RANKING #4 CON FALLAS
    // ============================================
    if (ranking === 4 && mantencionesCriticas >= 2) {
        return {
            titulo: '⚠️ RENDIMIENTO DEFICIENTE',
            subtitulo: 'Bajo uso y alta tasa de fallas',
            icono: '🔴',
            colorFondo: '#f8d7da',
            colorBorde: '#dc3545',
            colorTexto: '#721c24',
            diagnostico: `Situación preocupante: solo ${diasArrendados} días arrendados pero ya acumula ${mantencionesCriticas} mantenciones críticas. El índice de fallo de ${indiceFallo} puntos indica problemas serios. No está generando retorno adecuado.`,
            acciones: [
                'Suspender arriendos hasta reparación completa',
                'Calcular costo total de mantenciones vs. ingresos generados',
                'Evaluar reparación mayor solo si es económicamente viable',
                'Considerar venta por repuestos si costos superan 50% del valor',
                'NO invertir más sin análisis financiero detallado'
            ],
            urgencia: 'DECISIÓN URGENTE: Evaluar continuidad en próximos 7 días'
        };
    }
    
    // ============================================
    // CASO 8: RANKING #5 + ÍNDICE CRÍTICO
    // ============================================
    if (ranking === 5 && categoria === 'CRÍTICA') {
        return {
            titulo: '🚨 SITUACIÓN CRÍTICA - ACCIÓN INMEDIATA',
            subtitulo: 'Herramienta no rentable - Pérdida de dinero',
            icono: '❌',
            colorFondo: '#f8d7da',
            colorBorde: '#dc3545',
            colorTexto: '#721c24',
            diagnostico: `ALERTA MÁXIMA: Solo ${diasArrendados} días arrendados (tasa ${tasaUso}%) con ${mantencionesCriticas} mantenciones críticas. Índice de fallo: ${indiceFallo}/100. Esta herramienta está generando PÉRDIDAS económicas directas.`,
            acciones: [
                'DETENER todos los arriendos inmediatamente',
                'Calcular pérdida total acumulada',
                'Vender "como está" para recuperar algo de inversión',
                'Donar y descontar impuestos si no hay compradores',
                'Dar de baja y enviar a desguace si no vale la pena reparar'
            ],
            urgencia: 'ACCIÓN INMEDIATA REQUERIDA - NO ESPERAR'
        };
    }
    
    // ============================================
    // CASO 9: RANKING #5 + ALTO RIESGO
    // ============================================
    if (ranking === 5 && categoria === 'ALTO RIESGO') {
        return {
            titulo: '🔥 ALTO RIESGO OPERACIONAL',
            subtitulo: 'Se usa pero falla constantemente',
            icono: '⚠️',
            colorFondo: '#ffe5b4',
            colorBorde: '#fd7e14',
            colorTexto: '#8a4a00',
            diagnostico: `Paradoja peligrosa: ${diasArrendados} días arrendados (demanda existe) pero ${mantencionesCriticas} mantenciones críticas (${reparacionesTotales} reparaciones totales). Los clientes la necesitan pero está fallando repetidamente, dañando reputación.`,
            acciones: [
                'Reemplazar URGENTE en próximos 30-60 días',
                'Informar a clientes frecuentes sobre reemplazo programado',
                'No aceptar arriendos de largo plazo hasta reemplazar',
                'Comprar modelo más confiable del mismo tipo',
                'Mantener como respaldo solo hasta llegada del reemplazo'
            ],
            urgencia: 'CRÍTICO: Riesgo de perder clientes por fallas constantes'
        };
    }
    
    // ============================================
    // CASO 10: RANKING #5 PERO PROBLEMÁTICA
    // ============================================
    if (ranking === 5 && categoria === 'PROBLEMÁTICA') {
        return {
            titulo: '📊 RENDIMIENTO INSUFICIENTE',
            subtitulo: 'Bajo uso y fallas recurrentes',
            icono: '⏬',
            colorFondo: '#ffe5b4',
            colorBorde: '#fd7e14',
            colorTexto: '#8a4a00',
            diagnostico: `Rendimiento muy por debajo de expectativas. Solo ${diasArrendados} días arrendados con ${mantencionesCriticas} mantenciones críticas. Índice de fallo: ${indiceFallo} puntos. No justifica mantenerla en inventario activo.`,
            acciones: [
                'Suspender arriendos por 30 días',
                'Realizar reparación integral si costo < 35% del valor',
                'Publicar para venta en mercado secundario',
                'Evaluar donación para descuento tributario',
                'Si no mejora en 90 días: dar de baja definitiva'
            ],
            urgencia: 'Decisión estratégica requerida en próximos 30 días'
        };
    }
    
    // ============================================
    // CASO 11: HERRAMIENTA NUEVA (pocos días)
    // ============================================
    if (diasArrendados < 20 && mantencionesCriticas === 0) {
        return {
            titulo: '🆕 HERRAMIENTA NUEVA EN EVALUACIÓN',
            subtitulo: 'Desempeño inicial prometedor',
            icono: '🎯',
            colorFondo: '#e3f2fd',
            colorBorde: '#2196f3',
            colorTexto: '#0c5460',
            diagnostico: `Herramienta recién incorporada con solo ${diasArrendados} días de uso. Sin mantenciones críticas hasta el momento. Es muy pronto para evaluación definitiva.`,
            acciones: [
                'Continuar monitoreando desempeño durante primeros 6 meses',
                'Registrar cualquier observación de clientes',
                'Mantener mantenimiento preventivo estricto',
                'Evaluar rentabilidad después de 60 días de uso',
                'Comparar con modelos similares en cartera'
            ],
            urgencia: null
        };
    }
    
    // ============================================
    // CASO 12: HERRAMIENTA NUEVA CON FALLAS TEMPRANAS
    // ============================================
    if (diasArrendados < 20 && mantencionesCriticas >= 1) {
        return {
            titulo: '🚩 ALERTA TEMPRANA - FALLAS INICIALES',
            subtitulo: 'Problemas detectados en etapa inicial',
            icono: '⚠️',
            colorFondo: '#fff3cd',
            colorBorde: '#ffc107',
            colorTexto: '#856404',
            diagnostico: `PREOCUPANTE: Solo ${diasArrendados} días de uso pero ya presenta ${mantencionesCriticas} mantenciones críticas. Esto sugiere defecto de fábrica, mala compra o uso indebido.`,
            acciones: [
                'Verificar garantía del fabricante INMEDIATAMENTE',
                'Suspender arriendos hasta identificar causa raíz',
                'Revisar condiciones de primera entrega al cliente',
                'Evaluar devolución o cambio si está en garantía',
                'NO invertir en reparaciones si puede reclamar garantía'
            ],
            urgencia: 'URGENTE: Verificar garantía en próximos 3 días hábiles'
        };
    }
    
    // ============================================
    // CASO 13: ÍNDICE CRÍTICO PERO BUEN RANKING
    // ============================================
    if ((ranking === 1 || ranking === 2) && (categoria === 'CRÍTICA' || categoria === 'ALTO RIESGO')) {
        return {
            titulo: '⚡ PARADOJA: ALTA DEMANDA + ALTA FALLA',
            subtitulo: 'Herramienta popular pero poco confiable',
            icono: '🔄',
            colorFondo: '#ffe5b4',
            colorBorde: '#fd7e14',
            colorTexto: '#8a4a00',
            diagnostico: `Situación contradictoria: ${diasArrendados} días arrendados (alta demanda) pero índice de fallo crítico con ${mantencionesCriticas} mantenciones. Esto indica que los clientes la necesitan pero está fallando demasiado.`,
            acciones: [
                'Comprar reemplazo del mismo tipo URGENTE',
                'Mantener esta unidad solo como respaldo temporal',
                'Reparar solo fallas críticas para mantenerla operativa',
                'Priorizar el reemplazo en próximo presupuesto',
                'Advertir a clientes sobre posibilidad de fallas'
            ],
            urgencia: 'ALTA PRIORIDAD: Adquirir reemplazo en próximos 60 días'
        };
    }
    
    // ============================================
    // CASO 14: EXCELENTE ÍNDICE PERO MAL RANKING
    // ============================================
    if ((ranking === 4 || ranking === 5) && categoria === 'EXCELENTE') {
        return {
            titulo: '💎 OPORTUNIDAD: HERRAMIENTA INFRAUTILIZADA',
            subtitulo: 'Excelente condición pero poco arrendada',
            icono: '🔍',
            colorFondo: '#e3f2fd',
            colorBorde: '#2196f3',
            colorTexto: '#0c5460',
            diagnostico: `Paradoja comercial: Solo ${diasArrendados} días arrendados (tasa ${tasaUso}%) pero sin fallas críticas. Esta herramienta está en excelente estado pero no se está aprovechando comercialmente.`,
            acciones: [
                'Revisar estrategia de marketing y promoción',
                'Evaluar si el precio es competitivo',
                'Ofrecer paquetes combinados con otras herramientas',
                'Capacitar equipo comercial sobre sus ventajas',
                'Considerar si el mercado realmente necesita este tipo'
            ],
            urgencia: 'Oportunidad de mejora: Reunión comercial en 15 días'
        };
    }
    
    // ============================================
    // CASO PREDETERMINADO (Fallback)
    // ============================================
    return {
        titulo: '📊 ANÁLISIS EN CURSO',
        subtitulo: 'Herramienta requiere evaluación detallada',
        icono: '🔍',
        colorFondo: '#f8f9fa',
        colorBorde: '#6c757d',
        colorTexto: '#495057',
        diagnostico: `Herramienta con ${diasArrendados} días arrendados y ${mantencionesCriticas} mantenciones críticas. Índice de fallo: ${indiceFallo} puntos. Tasa de uso: ${tasaUso}%. Requiere análisis más profundo.`,
        acciones: [
            'Realizar evaluación técnica completa',
            'Revisar historial detallado de mantenciones',
            'Analizar rentabilidad vs. costos operativos',
            'Comparar con herramientas similares',
            'Definir estrategia según resultados del análisis'
        ],
        urgencia: null
    };
}



function cerrarModalRanking() {
    document.getElementById('modalRanking').style.display = 'none';
}

// ============================================
// FUNCIÓN MEJORADA: Ver historial completo de mantenciones
// Muestra AMBAS: activas (mantenimientos) + finalizadas (historial_mantenciones)
// ============================================
async function verHistorial(serieHerramienta) {
    try {
        console.log('🔧 Buscando mantenciones para serie:', serieHerramienta);

        // ✅ 1. OBTENER MANTENCIONES ACTIVAS (en proceso)
        const { data: mantencionesActivas, error: errorActivas } = await supabaseClient
            .from('mantenimientos')
            .select('*')
            .eq('herramienta_serie', serieHerramienta)
            .neq('estado', 'Completada')
            .order('fecha_programada', { ascending: false });

        if (errorActivas) {
            console.error('Error fetching active maintenances:', errorActivas);
        }

        // ✅ 2. OBTENER HISTORIAL COMPLETO (finalizadas + eliminadas)
        const { data: historial, error: errorHistorial } = await supabaseClient
            .from('historial_mantenciones')
            .select('*')
            .eq('herramienta_serie', serieHerramienta)
            .order('fecha_fin', { ascending: false });

        if (errorHistorial) {
            console.error('Error fetching maintenance history:', errorHistorial);
            alert('Error al obtener historial de mantenciones');
            return;
        }

        console.log(`📊 Activas: ${mantencionesActivas?.length || 0}, Finalizadas: ${historial?.length || 0}`);

        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = '';

        // ✅ 3. RESUMEN
        const totalActivas = mantencionesActivas?.length || 0;
        const totalFinalizadas = historial?.length || 0;
        const totalEliminadas = historial?.filter(m => m.estado === 'Eliminada').length || 0;

        contenedor.innerHTML = `
            <div style="background: #e3f2fd; padding: 15px; border-radius: 6px; margin-bottom: 20px; border-left: 4px solid #2196f3;">
                <h4 style="margin: 0 0 10px 0; color: #1976d2;">📊 Resumen de Mantenciones</h4>
                <p style="margin: 5px 0;"><strong>Serie consultada:</strong> ${serieHerramienta}</p>
                <p style="margin: 5px 0;"><strong>🔧 En proceso:</strong> ${totalActivas}</p>
                <p style="margin: 5px 0;"><strong>✅ Completadas:</strong> ${totalFinalizadas - totalEliminadas}</p>
                <p style="margin: 5px 0;"><strong>🗑️ Eliminadas:</strong> ${totalEliminadas}</p>
                <p style="margin: 5px 0;"><strong>Total:</strong> ${totalActivas + totalFinalizadas}</p>
            </div>
        `;

        let contadorMantenciones = 0;

        // ✅ 4. MOSTRAR MANTENCIONES ACTIVAS PRIMERO
        if (mantencionesActivas && mantencionesActivas.length > 0) {
            const seccionActivas = document.createElement('div');
            seccionActivas.innerHTML = `
                <h3 style="background: #fff3cd; padding: 12px; border-radius: 6px; color: #856404; margin-bottom: 15px; border-left: 4px solid #ffc107;">
                    🔧 Mantenciones en Proceso (${mantencionesActivas.length})
                </h3>
            `;
            contenedor.appendChild(seccionActivas);

            for (const m of mantencionesActivas) {
                contadorMantenciones++;
                const divMantencion = await crearTarjetaMantencion(m, contadorMantenciones, true);
                contenedor.appendChild(divMantencion);
            }
        }

        // ✅ 5. MOSTRAR HISTORIAL (FINALIZADAS + ELIMINADAS)
        if (historial && historial.length > 0) {
            const seccionHistorial = document.createElement('div');
            seccionHistorial.innerHTML = `
                <h3 style="background: #d4edda; padding: 12px; border-radius: 6px; color: #155724; margin: 25px 0 15px 0; border-left: 4px solid #28a745;">
                    ✅ Historial Completo (${historial.length})
                </h3>
            `;
            contenedor.appendChild(seccionHistorial);

            for (const m of historial) {
                contadorMantenciones++;
                const divMantencion = await crearTarjetaMantencion(m, contadorMantenciones, false);
                contenedor.appendChild(divMantencion);
            }
        }

        if (totalActivas === 0 && totalFinalizadas === 0) {
            contenedor.innerHTML = '<p>No hay historial de mantenciones para esta herramienta.</p>';
        }

        const modalTitle = document.querySelector('#modalHistorial h2');
        if (modalTitle) {
            modalTitle.textContent = `Historial Completo de Mantenciones - Serie: ${serieHerramienta}`;
        }

        document.getElementById('modalHistorial').style.display = 'flex';
        
    } catch (error) {
        console.error('Error en verHistorial:', error);
        alert('Error al cargar historial de mantenciones: ' + error.message);
    }
}

// ============================================
// FUNCIÓN AUXILIAR: Crear tarjeta de mantención
// ============================================
async function crearTarjetaMantencion(m, index, esActiva) {
    const div = document.createElement('div');
    
    // Determinar estilo según estado
    let estiloEspecial = '';
    let badgeEstado = '';
    
    if (esActiva) {
        estiloEspecial = 'border: 2px solid #ffc107; background: #fff3cd; border-left: 5px solid #ffc107;';
        badgeEstado = '<span style="background: #ffc107; color: #000; padding: 4px 12px; border-radius: 12px; font-size: 0.8em; float: right; font-weight: bold;">🔧 EN PROCESO</span>';
    } else if (m.estado === 'Eliminada') {
        estiloEspecial = 'border: 2px solid #dc3545; background: #f8d7da; border-left: 5px solid #dc3545;';
        badgeEstado = '<span style="background: #dc3545; color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.8em; float: right; font-weight: bold;">🗑️ ELIMINADA</span>';
    } else {
        estiloEspecial = 'border: 1px solid #28a745; background: #d4edda; border-left: 5px solid #28a745;';
        badgeEstado = '<span style="background: #28a745; color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.8em; float: right; font-weight: bold;">✅ COMPLETADA</span>';
    }
    
    div.style.cssText = `
        ${estiloEspecial}
        margin-bottom: 20px;
        padding: 20px;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    `;
    
    // ✅ OBTENER REPUESTOS
    let repuestosHTML = '';
    let costoTotalRepuestos = 0;
    
    if (esActiva) {
        // Para mantenciones activas: buscar en mantencion_repuestos
        const { data: repuestos } = await supabaseClient
            .from('mantencion_repuestos')
            .select(`
                *,
                repuestos:repuesto_id (
                    codigo, nombre, descripcion, precio
                )
            `)
            .eq('mantencion_id', m.id);
        
        if (repuestos && repuestos.length > 0) {
            costoTotalRepuestos = repuestos.reduce((total, ru) => {
                return total + (ru.cantidad_usada * (ru.repuestos?.precio || 0));
            }, 0);
            
            repuestosHTML = generarTablaRepuestos(repuestos, costoTotalRepuestos, '#ffc107');
        }
    } else {
        // Para mantenciones finalizadas: usar JSON o buscar por matching
        if (m.repuestos_utilizados) {
            try {
                const repuestos = JSON.parse(m.repuestos_utilizados).map(ru => ({
                    cantidad_usada: ru.cantidad_usada,
                    repuestos: {
                        codigo: ru.codigo,
                        nombre: ru.nombre,
                        descripcion: ru.descripcion,
                        precio: ru.precio
                    }
                }));
                
                costoTotalRepuestos = repuestos.reduce((total, ru) => {
                    return total + (ru.cantidad_usada * (ru.repuestos?.precio || 0));
                }, 0);
                
                const colorTabla = m.estado === 'Eliminada' ? '#dc3545' : '#28a745';
                repuestosHTML = generarTablaRepuestos(repuestos, costoTotalRepuestos, colorTabla);
            } catch (parseError) {
                console.error('Error parsing repuestos JSON:', parseError);
            }
        }
    }
    
    if (!repuestosHTML) {
        repuestosHTML = `
            <div style="background: #f8f9fa; border-radius: 6px; padding: 12px; text-align: center; border: 1px dashed #ddd;">
                <span style="color: #6c757d;">📋 No se utilizaron repuestos en esta mantención</span>
            </div>
        `;
    }
    
    const costoTotal = (m.costo || 0) + costoTotalRepuestos;
    
    // ✅ HTML DE LA TARJETA
    let htmlMantencion = `
        <h4 style="color: #495057; border-bottom: 2px solid #007bff; padding-bottom: 8px; margin-bottom: 15px;">
            🔧 Mantención #${index} ${badgeEstado}
        </h4>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
            <p><strong>Tipo:</strong> ${m.tipo_mantenimiento || m.tipo_mantencion}</p>
            <p><strong>Técnico:</strong> ${m.tecnico}</p>
            <p><strong>Estado:</strong> <span style="color: ${esActiva ? '#856404' : (m.estado === 'Eliminada' ? '#721c24' : '#155724')}; font-weight: bold;">${m.estado}</span></p>
            <p><strong>Fecha ${esActiva ? 'Programada' : 'Fin'}:</strong> ${esActiva ? (m.fecha_programada || 'No especificada') : (m.fecha_fin || 'N/A')}</p>
            <p><strong>Prioridad:</strong> ${m.prioridad || 'No especificada'}</p>
            <p><strong>Costo Mano de Obra:</strong> $${Number(m.costo || 0).toLocaleString('es-CL')}</p>
        </div>
    `;

    if (m.observaciones) {
        htmlMantencion += `
            <div style="margin-bottom: 15px;">
                <strong>Observaciones:</strong>
                <pre style="background: #e9ecef; padding: 10px; border-radius: 4px; margin: 5px 0; white-space: pre-wrap; font-family: inherit;">${m.observaciones}</pre>
            </div>
        `;
    }

    htmlMantencion += repuestosHTML;

    htmlMantencion += `
        <div style="background: #e7f3ff; border-radius: 6px; padding: 15px; border-left: 4px solid #2196f3; margin-top: 15px;">
            <h5 style="color: #1976d2; margin: 0 0 10px 0;">💰 Resumen de Costos</h5>
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; font-size: 0.9em;">
                <div><strong>Mano de Obra:</strong><br>$${Number(m.costo || 0).toLocaleString('es-CL')}</div>
                <div><strong>Repuestos:</strong><br>$${costoTotalRepuestos.toLocaleString('es-CL')}</div>
                <div style="color: #1976d2;"><strong>TOTAL:</strong><br><strong>$${costoTotal.toLocaleString('es-CL')}</strong></div>
            </div>
        </div>
    `;
    
    div.innerHTML = htmlMantencion;
    return div;
}

// ============================================
// FUNCIÓN AUXILIAR: Generar tabla de repuestos
// ============================================
function generarTablaRepuestos(repuestos, costoTotal, colorTema) {
    return `
        <div style="background: ${colorTema}15; border-radius: 6px; padding: 15px; border-left: 4px solid ${colorTema}; margin-top: 15px;">
            <h5 style="color: ${colorTema}; margin: 0 0 12px 0;">📦 Repuestos Utilizados</h5>
            <div style="overflow-x: auto;">
                <table style="width: 100%; border-collapse: collapse; font-size: 0.9em;">
                    <thead>
                        <tr style="background: rgba(0,0,0,0.05);">
                            <th style="padding: 8px; text-align: left;">Código</th>
                            <th style="padding: 8px; text-align: left;">Nombre</th>
                            <th style="padding: 8px; text-align: center;">Cantidad</th>
                            <th style="padding: 8px; text-align: right;">Precio Unit.</th>
                            <th style="padding: 8px; text-align: right;">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${repuestos.map(ru => {
                            const subtotal = ru.cantidad_usada * (ru.repuestos?.precio || 0);
                            return `
                                <tr style="background: white; border-bottom: 1px solid #eee;">
                                    <td style="padding: 8px;"><strong>${ru.repuestos?.codigo || 'N/A'}</strong></td>
                                    <td style="padding: 8px;">
                                        ${ru.repuestos?.nombre || 'Desconocido'}
                                        ${ru.repuestos?.descripcion ? `<br><small style="color: #666;">${ru.repuestos.descripcion}</small>` : ''}
                                    </td>
                                    <td style="padding: 8px; text-align: center;"><strong>${ru.cantidad_usada}</strong></td>
                                    <td style="padding: 8px; text-align: right;">$${Number(ru.repuestos?.precio || 0).toLocaleString('es-CL')}</td>
                                    <td style="padding: 8px; text-align: right;"><strong>$${subtotal.toLocaleString('es-CL')}</strong></td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                    <tfoot>
                        <tr style="background: ${colorTema}; color: white; font-weight: bold;">
                            <td colspan="4" style="padding: 10px; text-align: right;">TOTAL REPUESTOS:</td>
                            <td style="padding: 10px; text-align: right;">$${costoTotal.toLocaleString('es-CL')}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    `;
}



// ============================================
// ============================================
// ============================================
// FUNCIÓN CORREGIDA: Ver historial de arriendos (INCLUYE CAMBIOS)
// ============================================
async function verHistorialArriendo(serie) {
    try {
        console.log('🔍 Buscando arriendos para serie:', serie);
        
        // ✅ Obtener TODOS los arriendos (activos y completados)
        const { data: arriendosActivos, error: errorActivos } = await supabaseClient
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
            .order('creado_en', { ascending: false });

        const { data: arriendosBackup, error: errorBackup } = await supabaseClient
            .from('arriendos_backup')
            .select('*')
            .order('creado_en', { ascending: false });

        if (errorActivos) {
            console.error('Error obteniendo arriendos activos:', errorActivos);
        }
        if (errorBackup) {
            console.error('Error obteniendo arriendos backup:', errorBackup);
        }

        // ✅ Filtrar arriendos donde la herramienta participó (INICIAL O POR CAMBIO)
        const arriendosFiltrados = [];
        
        // 1. PROCESAR ARRIENDOS ACTIVOS
        if (arriendosActivos) {
            arriendosActivos.forEach(arriendo => {
                let participoEnArriendo = false;
                let rolHerramienta = '';
                let detalleParticipacion = '';
                let fechaParticipacion = '';
                
                // CASO 1: ¿Fue la herramienta INICIAL del arriendo?
                if (arriendo.herramienta_serie === serie) {
                    participoEnArriendo = true;
                    rolHerramienta = '🎯 Herramienta Inicial';
                    detalleParticipacion = `Inició el arriendo como herramienta principal`;
                    fechaParticipacion = arriendo.fecha_inicio;
                }
                
                // CASO 2: ¿Entró por CAMBIO durante el arriendo?
                if (arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0) {
                    const cambiosDeEstaHerramienta = arriendo.historial_arriendos.filter(h => 
                        h.herramienta_serie === serie && 
                        (h.tipo === 'Cambio de Herramienta' || h.tipo === 'Cambio')
                    );
                    
                    if (cambiosDeEstaHerramienta.length > 0) {
                        participoEnArriendo = true;
                        rolHerramienta = '🔄 Entró por Cambio';
                        const primerCambio = cambiosDeEstaHerramienta[0];
                        detalleParticipacion = `Entró por cambio el ${formatearFechaChilena(primerCambio.fecha)}`;
                        fechaParticipacion = primerCambio.fecha;
                        
                        // Si ya era herramienta inicial, combinar información
                        if (arriendo.herramienta_serie === serie) {
                            rolHerramienta = '🎯 Inicial + 🔄 Cambios';
                            detalleParticipacion += ` (Inició el arriendo y tuvo cambios posteriores)`;
                        }
                    }
                }
                
                if (participoEnArriendo) {
                    arriendosFiltrados.push({ 
                        ...arriendo, 
                        esBackup: false,
                        rolHerramienta,
                        detalleParticipacion,
                        fechaParticipacion,
                        // Calcular días de participación específicos para esta herramienta
                        diasParticipacion: calcularDiasDeArriendo(arriendo, serie)
                    });
                }
            });
        }
        
        // 2. PROCESAR ARRIENDOS ELIMINADOS (BACKUP)
        if (arriendosBackup) {
            arriendosBackup.forEach(arriendo => {
                // Para backup, solo podemos verificar si fue herramienta inicial
                if (arriendo.herramienta_serie === serie) {
                    arriendosFiltrados.push({ 
                        ...arriendo, 
                        esBackup: true,
                        rolHerramienta: '🎯 Herramienta Inicial',
                        detalleParticipacion: `Inició el arriendo (registro eliminado)`,
                        fechaParticipacion: arriendo.fecha_inicio,
                        diasParticipacion: calcularDiasDeArriendo(arriendo, serie)
                    });
                }
                
                // NOTA: Para backup no podemos verificar cambios porque no tenemos historial_arriendos
            });
        }

        console.log(`📊 Total arriendos encontrados para ${serie}: ${arriendosFiltrados.length}`);

        // ✅ MOSTRAR RESULTADOS
        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = '';

        if (arriendosFiltrados.length === 0) {
            contenedor.innerHTML = `
                <div style="text-align: center; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                    <p style="color: #6c757d; margin: 0;">
                        No hay arriendos registrados para esta herramienta (Serie: ${serie})
                    </p>
                    <p style="color: #999; margin-top: 10px; font-size: 0.9em;">
                        La herramienta no aparece como inicial en ningún arriendo ni participó en cambios.
                    </p>
                </div>
            `;
        } else {
            // Resumen mejorado
            const totalActivos = arriendosFiltrados.filter(a => !a.esBackup && a.estado === 'Activo').length;
            const totalCompletados = arriendosFiltrados.filter(a => !a.esBackup && a.estado === 'Completado').length;
            const totalEliminados = arriendosFiltrados.filter(a => a.esBackup).length;
            
            // Contar por tipo de participación
            const porRol = {};
            arriendosFiltrados.forEach(a => {
                porRol[a.rolHerramienta] = (porRol[a.rolHerramienta] || 0) + 1;
            });
            
            let resumenRoles = '';
            Object.entries(porRol).forEach(([rol, cantidad]) => {
                const icono = rol.includes('🎯') ? '🎯' : rol.includes('🔄') ? '🔄' : '📊';
                resumenRoles += `<p style="margin: 3px 0;"><strong>${icono} ${rol}:</strong> ${cantidad}</p>`;
            });
            
            contenedor.innerHTML = `
                <div style="background: #e3f2fd; padding: 15px; border-radius: 6px; margin-bottom: 20px; border-left: 4px solid #2196f3;">
                    <h4 style="margin: 0 0 10px 0; color: #1976d2;">📊 Resumen de Participación</h4>
                    <p style="margin: 5px 0;"><strong>Serie consultada:</strong> ${serie}</p>
                    <p style="margin: 5px 0;"><strong>Total arriendos:</strong> ${arriendosFiltrados.length}</p>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 10px 0;">
                        <div>
                            <p style="margin: 3px 0;"><strong>🟢 Activos:</strong> ${totalActivos}</p>
                            <p style="margin: 3px 0;"><strong>✅ Completados:</strong> ${totalCompletados}</p>
                            <p style="margin: 3px 0;"><strong>🗑️ Eliminados:</strong> ${totalEliminados}</p>
                        </div>
                        <div>
                            ${resumenRoles}
                        </div>
                    </div>
                </div>
            `;

            // Ordenar por fecha de participación (más reciente primero)
            arriendosFiltrados.sort((a, b) => new Date(b.fechaParticipacion) - new Date(a.fechaParticipacion));

            // Generar tarjetas
            arriendosFiltrados.forEach((arriendo, index) => {
                const div = document.createElement('div');
                const esBackup = arriendo.esBackup;
                const esActivo = arriendo.estado === 'Activo';
                
                div.style.cssText = `
                    border: 2px solid ${esBackup ? '#ffc107' : (esActivo ? '#28a745' : '#17a2b8')};
                    border-left: 6px solid ${esBackup ? '#ffc107' : (esActivo ? '#28a745' : '#17a2b8')};
                    margin-bottom: 20px;
                    padding: 20px;
                    border-radius: 8px;
                    background: ${esBackup ? '#fff3cd' : (esActivo ? '#e7f9e7' : '#f8f9fa')};
                    box-shadow: 0 2px 6px rgba(0,0,0,0.1);
                `;
                
                div.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 15px;">
                        <div>
                            <h3 style="margin: 0 0 5px 0; color: #333;">
                                Arriendo #${index + 1}: ${arriendo.id_arriendo || 'S/N'}
                            </h3>
                            <div style="display: flex; gap: 10px; margin-top: 8px; flex-wrap: wrap;">
                                <span style="background: ${esBackup ? '#ffc107' : (esActivo ? '#28a745' : '#17a2b8')}; color: white; padding: 4px 12px; border-radius: 15px; font-size: 0.85em; font-weight: bold;">
                                    ${esBackup ? '📦 ELIMINADO' : (esActivo ? '🟢 ACTIVO' : '✅ COMPLETADO')}
                                </span>
                                <span style="background: #2196f3; color: white; padding: 4px 12px; border-radius: 15px; font-size: 0.85em;">
                                    ${arriendo.rolHerramienta}
                                </span>
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <div style="background: #ff9800; color: white; padding: 8px 15px; border-radius: 8px; font-weight: bold; font-size: 1.1em;">
                                ${arriendo.diasParticipacion} días
                            </div>
                            <small style="color: #666; margin-top: 5px; display: block;">de participación</small>
                        </div>
                    </div>
                    
                    ${arriendo.detalleParticipacion ? `
                        <div style="background: rgba(33, 150, 243, 0.1); padding: 10px; border-radius: 6px; margin-bottom: 15px; border-left: 3px solid #2196f3;">
                            <small style="color: #1976d2;"><strong>ℹ️ ${arriendo.detalleParticipacion}</strong></small>
                            <br>
                            <small style="color: #666;">Fecha participación: ${formatearFechaChilena(arriendo.fechaParticipacion)}</small>
                        </div>
                    ` : ''}
                    
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-bottom: 15px;">
                        <div>
                            <small style="color: #666;">Empresa:</small><br>
                            <strong>${arriendo.nombre_empresa}</strong>
                        </div>
                        <div>
                            <small style="color: #666;">RUT:</small><br>
                            <strong>${arriendo.rut_empresa}</strong>
                        </div>
                        <div>
                            <small style="color: #666;">Fecha Inicio Arriendo:</small><br>
                            <strong>${formatearFechaChilena(arriendo.fecha_inicio)}</strong>
                        </div>
                        <div>
                            <small style="color: #666;">Fecha Término:</small><br>
                            <strong>${arriendo.fecha_devolucion ? formatearFechaChilena(arriendo.fecha_devolucion) : (esActivo ? '🔄 Activo' : 'N/A')}</strong>
                        </div>
                    </div>
                    
                    <div style="background: white; padding: 15px; border-radius: 6px; border: 1px solid #ddd;">
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                            <div>
                                <small style="color: #666;">Valor Arriendo:</small><br>
                                <strong style="color: #28a745; font-size: 1.1em;">${formatearMoneda(arriendo.valor_arriendo)}</strong>
                            </div>
                            <div>
                                <small style="color: #666;">Tipo:</small><br>
                                <strong>${(arriendo.tipo_arriendo || 'mensual').toUpperCase()}</strong>
                            </div>
                        </div>
                    </div>
                    
                    ${esBackup ? `
                        <div style="margin-top: 15px; padding: 12px; background: rgba(255, 193, 7, 0.2); border-radius: 6px; border-left: 4px solid #ffc107;">
                            <small style="color: #856404;">
                                <strong>⚠️ Registro Eliminado:</strong> Este arriendo fue eliminado pero se conserva en el historial para trazabilidad.
                            </small>
                        </div>
                    ` : ''}
                `;
                
                contenedor.appendChild(div);
            });
        }

        document.querySelector('#modalHistorial h2').textContent = `Historial de Arriendos - Serie: ${serie}`;
        document.getElementById('modalHistorial').style.display = 'flex';
        
    } catch (error) {
        console.error('❌ Error:', error);
        alert('Error al cargar historial: ' + error.message);
    }
}


// FUNCIÓN AUXILIAR: Formatear moneda CLP
// ============================================
function formatearMoneda(valor) {
    if (!valor) return 'No especificado';
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
}

function cerrarHistorial() {
    document.getElementById('modalHistorial').style.display = 'none';
}

// ============================================
// FUNCIONES AUXILIARES
// ============================================
function mostrarAlerta(mensaje, tipo) {
    let alertContainer = document.getElementById('alertContainer');
    if (!alertContainer) {
        alertContainer = document.createElement('div');
        alertContainer.id = 'alertContainer';
        alertContainer.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999;';
        document.body.appendChild(alertContainer);
    }
    
    const colorMap = {
        'success': '#28a745',
        'error': '#dc3545',
        'warning': '#ffc107',
        'info': '#17a2b8'
    };
    
    const alerta = document.createElement('div');
    alerta.style.cssText = `
        background: ${colorMap[tipo] || '#17a2b8'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        margin-bottom: 10px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    `;
    alerta.textContent = mensaje;
    
    alertContainer.appendChild(alerta);
    
    setTimeout(() => alerta.remove(), 3000);
}

function configurarCierreModalClick() {
    const modales = ['modalHistorial', 'modalEditar', 'modalRanking', 'modalExportar'];
    modales.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.addEventListener('click', function(event) {
                if (event.target === modal) {
                    modal.style.display = 'none';
                }
            });
        }
    });
}

// ============================================
// FUNCIONES DE EXPORTACIÓN GLOBAL MEJORADA
// Agregar estas funciones a inventario.js
// ============================================

// Abrir modal de exportación
function abrirModalExportar() {
    const modal = document.getElementById('modalExportar');
    const lista = document.getElementById('listaHerramientasExportar');
    
    // Generar lista de herramientas con checkboxes
    lista.innerHTML = '';
    
    herramientasFiltradas.forEach((h, index) => {
        const rankingData = obtenerRanking(h.serie);
        const indiceFallo = obtenerIndiceFallo(h.serie);
        
        const div = document.createElement('div');
        div.style.cssText = 'padding: 10px; margin: 6px 0; background: #f8f9fa; border-radius: 6px; display: flex; align-items: center; gap: 12px; border-left: 4px solid #007bff;';
        
        div.innerHTML = `
            <input type="checkbox" id="herr_${index}" data-serie="${h.serie}" checked 
                   onchange="actualizarContador()" 
                   style="width: 18px; height: 18px; cursor: pointer;">
            <label for="herr_${index}" style="cursor: pointer; flex: 1; margin: 0;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <strong style="color: #007bff;">${h.id_maquina}</strong> - ${h.nombre}
                        <br>
                        <small style="color: #666;">Serie: ${h.serie} | ${h.marca} ${h.modelo}</small>
                    </div>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <span style="background: ${obtenerColorRanking(rankingData.ranking)}; color: white; padding: 4px 10px; border-radius: 12px; font-size: 0.8em; font-weight: bold;">
                            Rank #${rankingData.ranking || 'N/A'}
                        </span>
                        <span style="background: ${indiceFallo.color}; color: white; padding: 4px 10px; border-radius: 12px; font-size: 0.8em; font-weight: bold;">
                            ${indiceFallo.categoria}
                        </span>
                    </div>
                </div>
            </label>
        `;
        
        lista.appendChild(div);
    });
    
    actualizarContador();
    modal.style.display = 'flex';
}

function cerrarModalExportar() {
    document.getElementById('modalExportar').style.display = 'none';
}

function actualizarContador() {
    const seleccionadas = document.querySelectorAll('#listaHerramientasExportar input[type="checkbox"]:checked').length;
    const contador = document.getElementById('contadorSeleccionadas');
    if (contador) {
        contador.textContent = seleccionadas;
        contador.style.color = seleccionadas > 0 ? '#28a745' : '#dc3545';
    }
}

function seleccionarTodasExportar() {
    document.querySelectorAll('#listaHerramientasExportar input[type="checkbox"]').forEach(cb => {
        cb.checked = true;
    });
    actualizarContador();
}

function deseleccionarTodasExportar() {
    document.querySelectorAll('#listaHerramientasExportar input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
    });
    actualizarContador();
}

function deseleccionarVisibles() {
    const lista = document.getElementById('listaHerramientasExportar');
    const items = lista.querySelectorAll('[data-herramienta-item]');
    
    items.forEach(item => {
        const checkbox = item.querySelector('input[type="checkbox"]');
        if (item.style.display !== 'none') {
            checkbox.checked = false;
        }
    });
    
    actualizarContador();
    mostrarAlerta('ℹ️ Herramientas visibles deseleccionadas', 'info');
}

function seleccionarTodosCampos() {
    document.querySelectorAll('#modalExportar input[type="checkbox"][id^="exp_"]').forEach(cb => {
        cb.checked = true;
    });
}

function seleccionarSoloBasicos() {
    document.querySelectorAll('#modalExportar input[type="checkbox"][id^="exp_"]').forEach(cb => {
        cb.checked = false;
    });
    
    const basicos = ['exp_id_maquina', 'exp_nombre', 'exp_serie', 'exp_marca', 'exp_modelo', 
                     'exp_tipo', 'exp_categoria', 'exp_estado', 'exp_ubicacion'];
    basicos.forEach(id => {
        const cb = document.getElementById(id);
        if (cb) cb.checked = true;
    });
}


function seleccionarSoloRendimiento() {
    document.querySelectorAll('#modalExportar input[type="checkbox"][id^="exp_"]').forEach(cb => {
        cb.checked = false;
    });
    
    const rendimiento = ['exp_ranking', 'exp_score', 'exp_dias_arriendo', 'exp_mantenciones',
                        'exp_score_dias', 'exp_score_mantencion', 'exp_indice_fallo', 
                        'exp_indice_valor', 'exp_tasa_uso'];
    rendimiento.forEach(id => {
        const cb = document.getElementById(id);
        if (cb) cb.checked = true;
    });
}

// ============================================
// ============================================
// FUNCIÓN PRINCIPAL DE EXPORTACIÓN MEJORADA Y PROFESIONAL
// ============================================
async function exportarAExcel() {
    try {
        mostrarAlerta('⏳ Generando Excel profesional... Por favor espera', 'info');
        
        // 1. Obtener herramientas seleccionadas
        const herramientasSeleccionadas = [];
        document.querySelectorAll('#listaHerramientasExportar input[type="checkbox"]:checked').forEach(cb => {
            const serie = cb.getAttribute('data-serie');
            const herramienta = herramientasFiltradas.find(h => h.serie === serie);
            if (herramienta) {
                herramientasSeleccionadas.push(herramienta);
            }
        });
        
        if (herramientasSeleccionadas.length === 0) {
            mostrarAlerta('❌ Selecciona al menos una herramienta', 'warning');
            return;
        }
        
        // 2. Verificar campos seleccionados
        const campos = {
            id_maquina: document.getElementById('exp_id_maquina').checked,
            nombre: document.getElementById('exp_nombre').checked,
            serie: document.getElementById('exp_serie').checked,
            marca: document.getElementById('exp_marca').checked,
            modelo: document.getElementById('exp_modelo').checked,
            tipo: document.getElementById('exp_tipo').checked,
            categoria: document.getElementById('exp_categoria').checked,
            estado: document.getElementById('exp_estado').checked,
            peso: document.getElementById('exp_peso').checked,
            ubicacion: document.getElementById('exp_ubicacion').checked,
            fecha_ingreso: document.getElementById('exp_fecha_ingreso').checked,
            ranking: document.getElementById('exp_ranking').checked,
            score: document.getElementById('exp_score').checked,
            dias_arriendo: document.getElementById('exp_dias_arriendo').checked,
            mantenciones: document.getElementById('exp_mantenciones').checked,
            score_dias: document.getElementById('exp_score_dias').checked,
            score_mantencion: document.getElementById('exp_score_mantencion').checked,
            indice_fallo: document.getElementById('exp_indice_fallo').checked,
            indice_valor: document.getElementById('exp_indice_valor').checked,
            tasa_uso: document.getElementById('exp_tasa_uso').checked,
            reparaciones: document.getElementById('exp_reparaciones').checked,
            emergencias: document.getElementById('exp_emergencias').checked,
            correctivas: document.getElementById('exp_correctivas').checked
        };
        
        const incluirArriendos = document.getElementById('exp_historial_arriendos').checked;
        const incluirMantenciones = document.getElementById('exp_historial_mantenciones').checked;
        
        // 3. Crear workbook
        const wb = XLSX.utils.book_new();
        
        // 4. Crear hoja de PORTADA
        const wsPortada = crearHojaPortadaProfesional(herramientasSeleccionadas.length);
        XLSX.utils.book_append_sheet(wb, wsPortada, "📋 PORTADA");
        
        // 5. Crear hoja de RESUMEN
        const datosResumen = await generarHojaResumenMejorada(herramientasSeleccionadas, campos);
        const wsResumen = XLSX.utils.json_to_sheet(datosResumen);
        aplicarEstilosProfesionales(wsResumen, datosResumen, 'resumen');
        XLSX.utils.book_append_sheet(wb, wsResumen, "📊 RESUMEN GENERAL");
        
        // 6. Crear hoja de ESTADÍSTICAS
        const wsEstadisticas = crearHojaEstadisticasProfesional(herramientasSeleccionadas);
        XLSX.utils.book_append_sheet(wb, wsEstadisticas, "📈 ESTADÍSTICAS");
        
        // 7. Si se solicita, crear hoja de ARRIENDOS
        if (incluirArriendos) {
            // Cambiar línea ~1316
            const datosArriendos = await generarHojaArriendosMejorada(herramientasSeleccionadas);
            if (datosArriendos.length > 0) {
                const wsArriendos = XLSX.utils.json_to_sheet(datosArriendos);
                aplicarEstilosProfesionales(wsArriendos, datosArriendos, 'arriendos');
                XLSX.utils.book_append_sheet(wb, wsArriendos, "🚚 ARRIENDOS");
            }
        }
        
        // 8. Si se solicita, crear hoja de MANTENCIONES
        if (incluirMantenciones) {
            const datosMantenciones = await generarHojaMantencionMejorada(herramientasSeleccionadas);
            if (datosMantenciones.length > 0) {
                const wsMantenciones = XLSX.utils.json_to_sheet(datosMantenciones);
                aplicarEstilosProfesionales(wsMantenciones, datosMantenciones, 'mantenciones');
                XLSX.utils.book_append_sheet(wb, wsMantenciones, "🔧 MANTENCIONES");
            }
        }
        
        // 9. Generar nombre de archivo
        const fecha = new Date();
        const fechaStr = `${fecha.getDate().toString().padStart(2,'0')}-${(fecha.getMonth()+1).toString().padStart(2,'0')}-${fecha.getFullYear()}`;
        const horaStr = `${fecha.getHours().toString().padStart(2,'0')}${fecha.getMinutes().toString().padStart(2,'0')}`;
        const nombreArchivo = `INVENTARIO_${fechaStr}_${horaStr}_[${herramientasSeleccionadas.length}_herramientas].xlsx`;
        
        // 10. Descargar
        XLSX.writeFile(wb, nombreArchivo);
        
        mostrarAlerta(`✅ Excel generado exitosamente: ${herramientasSeleccionadas.length} herramientas`, 'success');
        cerrarModalExportar();
        
    } catch (error) {
        console.error('Error exportando:', error);
        mostrarAlerta('❌ Error al generar Excel: ' + error.message, 'error');
    }
}


// CREAR HOJA DE PORTADA PROFESIONAL
// ============================================
function crearHojaPortadaProfesional(totalHerramientas) {
    const fecha = new Date();
    const fechaFormateada = fecha.toLocaleDateString('es-CL', { 
        weekday: 'long',
        day: '2-digit', 
        month: 'long', 
        year: 'numeric' 
    });
    const horaFormateada = fecha.toLocaleTimeString('es-CL', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
    
    const datosPortada = [
        [''],
        [''],
        ['REPORTE DE INVENTARIO DE HERRAMIENTAS'],
        ['SISTEMA DE GESTIÓN INTEGRAL'],
        [''],
        [''],
        ['═══════════════════════════════════════════════════════'],
        ['INFORMACIÓN DEL REPORTE'],
        ['═══════════════════════════════════════════════════════'],
        [''],
        ['📅 Fecha de Generación:', fechaFormateada],
        ['🕐 Hora de Generación:', horaFormateada],
        ['📦 Total de Herramientas:', totalHerramientas],
        ['👤 Generado por:', 'Sistema Automatizado'],
        [''],
        [''],
        ['═══════════════════════════════════════════════════════'],
        ['CONTENIDO DEL REPORTE'],
        ['═══════════════════════════════════════════════════════'],
        [''],
        ['📊 RESUMEN GENERAL', 'Información detallada de cada herramienta'],
        ['📈 ESTADÍSTICAS', 'Análisis y métricas del inventario'],
        ['🚚 ARRIENDOS', 'Historial completo de arriendos (si aplica)'],
        ['🔧 MANTENCIONES', 'Historial de mantenciones (si aplica)'],
        [''],
        [''],
        ['═══════════════════════════════════════════════════════'],
        ['⚠️ INFORMACIÓN CONFIDENCIAL'],
        ['Este documento contiene información sensible de la empresa.'],
        ['Prohibida su reproducción o distribución sin autorización.'],
        ['═══════════════════════════════════════════════════════']
    ];
    
    const ws = XLSX.utils.aoa_to_sheet(datosPortada);
    
    // Configurar anchos de columna
    ws['!cols'] = [
        { wch: 35 },
        { wch: 50 }
    ];
    
    // Configurar alturas de fila
    ws['!rows'] = [];
    for (let i = 0; i < datosPortada.length; i++) {
        if (i === 2) ws['!rows'][i] = { hpt: 25 }; // Título principal más alto
        else if (i === 3) ws['!rows'][i] = { hpt: 20 };
        else ws['!rows'][i] = { hpt: 15 };
    }
    
    // Estilos del título principal (fila 3)
    if (ws['A3']) {
        ws['A3'].s = {
            font: { bold: true, sz: 18, color: { rgb: "FFFFFF" }, name: "Arial Black" },
            fill: { fgColor: { rgb: "1F4E78" } },
            alignment: { horizontal: "center", vertical: "center" }
        };
    }
    
    // Estilos del subtítulo (fila 4)
    if (ws['A4']) {
        ws['A4'].s = {
            font: { bold: true, sz: 14, color: { rgb: "FFFFFF" }, name: "Arial" },
            fill: { fgColor: { rgb: "2E75B5" } },
            alignment: { horizontal: "center", vertical: "center" }
        };
    }
    
    // Estilos para separadores
    [7, 9, 17, 19, 27].forEach(row => {
        if (ws[`A${row}`]) {
            ws[`A${row}`].s = {
                font: { bold: true, sz: 10, color: { rgb: "1F4E78" } },
                alignment: { horizontal: "center", vertical: "center" }
            };
        }
    });
    
    // Estilos para títulos de sección
    [8, 18, 28].forEach(row => {
        if (ws[`A${row}`]) {
            ws[`A${row}`].s = {
                font: { bold: true, sz: 12, color: { rgb: "FFFFFF" } },
                fill: { fgColor: { rgb: "2E75B5" } },
                alignment: { horizontal: "center", vertical: "center" }
            };
        }
    });
    
    // Estilos para datos (columna A)
    [11, 12, 13, 14, 21, 22, 23, 24].forEach(row => {
        if (ws[`A${row}`]) {
            ws[`A${row}`].s = {
                font: { bold: true, sz: 11 },
                alignment: { horizontal: "left", vertical: "center" }
            };
        }
        if (ws[`B${row}`]) {
            ws[`B${row}`].s = {
                font: { sz: 11 },
                alignment: { horizontal: "left", vertical: "center" }
            };
        }
    });
    
    // Merge cells para títulos
    ws['!merges'] = [
        { s: { r: 2, c: 0 }, e: { r: 2, c: 1 } }, // Título principal
        { s: { r: 3, c: 0 }, e: { r: 3, c: 1 } }, // Subtítulo
        { s: { r: 6, c: 0 }, e: { r: 6, c: 1 } }, // Separador 1
        { s: { r: 7, c: 0 }, e: { r: 7, c: 1 } }, // Info del reporte
        { s: { r: 8, c: 0 }, e: { r: 8, c: 1 } }, // Separador 2
        { s: { r: 16, c: 0 }, e: { r: 16, c: 1 } }, // Separador 3
        { s: { r: 17, c: 0 }, e: { r: 17, c: 1 } }, // Contenido
        { s: { r: 18, c: 0 }, e: { r: 18, c: 1 } }, // Separador 4
        { s: { r: 26, c: 0 }, e: { r: 26, c: 1 } }, // Separador 5
        { s: { r: 27, c: 0 }, e: { r: 27, c: 1 } }, // Confidencial título
        { s: { r: 28, c: 0 }, e: { r: 28, c: 1 } }, // Texto 1
        { s: { r: 29, c: 0 }, e: { r: 29, c: 1 } }, // Texto 2
        { s: { r: 30, c: 0 }, e: { r: 30, c: 1 } }  // Separador 6
    ];
    
    return ws;
}

// GENERAR HOJA DE RESUMEN MEJORADA
// ============================================
async function generarHojaResumenMejorada(herramientas, campos) {
    const datosExcel = [];
    
    for (const h of herramientas) {
        const rankingData = obtenerRanking(h.serie);
        const indiceFalloData = obtenerIndiceFallo(h.serie);
        
        const fila = {};
        
        // Columna de orden
        fila['N°'] = datosExcel.length + 1;
        
        // Datos básicos
        if (campos.id_maquina) fila['ID MÁQUINA'] = h.id_maquina;
        if (campos.nombre) fila['NOMBRE'] = h.nombre;
        if (campos.serie) fila['N° SERIE'] = h.serie;
        if (campos.marca) fila['MARCA'] = h.marca;
        if (campos.modelo) fila['MODELO'] = h.modelo;
        if (campos.tipo) fila['TIPO'] = h.tipo;
        if (campos.categoria) fila['CATEGORÍA'] = h.categoria;
        if (campos.estado) fila['ESTADO'] = h.estado;
        if (campos.peso) fila['PESO (KG)'] = Number(h.peso);
        if (campos.ubicacion) fila['UBICACIÓN'] = h.ubicacion || 'Sin especificar';
        if (campos.fecha_ingreso) fila['FECHA INGRESO'] = formatearFechaChilena(h.fecha_ingreso);
        
        // Datos de rendimiento
        if (campos.ranking) {
            fila['🏆 RANKING'] = rankingData.excluido ? 'EXCLUIDO' : `#${rankingData.ranking}`;
            fila['NIVEL'] = rankingData.excluido ? 'N/A' : obtenerTextoRanking(rankingData.ranking);
        }
        if (campos.score) {
            fila['SCORE TOTAL'] = rankingData.excluido ? 0 : Number(rankingData.score.toFixed(1));
        }
        if (campos.dias_arriendo) {
            fila['DÍAS ARRENDADOS'] = rankingData.diasArrendados || 0;
        }
        if (campos.mantenciones) {
            fila['MANTENCIONES CRÍTICAS'] = rankingData.mantencionesEmergencia || 0;
        }
        if (campos.score_dias) {
            fila['SCORE DÍAS'] = rankingData.scoreDias || 0;
        }
        if (campos.score_mantencion) {
            fila['SCORE MANTENCIÓN'] = rankingData.scoreMantencion || 0;
        }
        
        // Índice de fallo
        if (campos.indice_fallo) {
            fila['⚠️ ÍNDICE FALLO'] = indiceFalloData.categoria;
        }
        if (campos.indice_valor) {
            fila['VALOR ÍNDICE'] = indiceFalloData.excluido ? 0 : Number(indiceFalloData.indiceFallo);
        }
        if (campos.tasa_uso) {
            fila['TASA USO (%)'] = indiceFalloData.excluido ? 0 : Number(indiceFalloData.tasaUtilizacion);
        }
        if (campos.reparaciones) {
            fila['REPARACIONES'] = indiceFalloData.reparacionesTotales || 0;
        }
        if (campos.emergencias) {
            fila['EMERGENCIAS'] = indiceFalloData.emergencias || 0;
        }
        if (campos.correctivas) {
            fila['CORRECTIVAS'] = indiceFalloData.correctivas || 0;
        }
        
        datosExcel.push(fila);
    }
    
    return datosExcel;
}

// CREAR HOJA DE ESTADÍSTICAS PROFESIONAL
// ============================================
function crearHojaEstadisticasProfesional(herramientas) {
    const datos = [];
    
    // Encabezado
    datos.push(['']);
    datos.push(['📊 RESUMEN ESTADÍSTICO DEL INVENTARIO']);
    datos.push(['Generado: ' + new Date().toLocaleString('es-CL')]);
    datos.push(['']);
    datos.push(['']);
    
    // Resumen general
    datos.push(['═══════════════════════════════════════']);
    datos.push(['📦 TOTALES GENERALES']);
    datos.push(['═══════════════════════════════════════']);
    datos.push(['Total de Herramientas:', herramientas.length]);
    
    // Calcular totales
    let totalDiasArriendo = 0;
    let totalMantenciones = 0;
    
    herramientas.forEach(h => {
        const ranking = obtenerRanking(h.serie);
        totalDiasArriendo += ranking.diasArrendados || 0;
        totalMantenciones += ranking.mantencionesEmergencia || 0;
    });
    
    datos.push(['Total Días Arrendados:', totalDiasArriendo]);
    datos.push(['Total Mantenciones Críticas:', totalMantenciones]);
    datos.push(['Promedio Días por Herramienta:', (totalDiasArriendo / herramientas.length).toFixed(1)]);
    datos.push(['']);
    datos.push(['']);
    
    // Distribución por estado
    datos.push(['═══════════════════════════════════════']);
    datos.push(['📊 DISTRIBUCIÓN POR ESTADO']);
    datos.push(['═══════════════════════════════════════']);
    datos.push(['ESTADO', 'CANTIDAD', 'PORCENTAJE']);
    
    const porEstado = {};
    herramientas.forEach(h => {
        porEstado[h.estado] = (porEstado[h.estado] || 0) + 1;
    });
    
    Object.entries(porEstado).sort((a, b) => b[1] - a[1]).forEach(([estado, cantidad]) => {
        const porcentaje = ((cantidad / herramientas.length) * 100).toFixed(1);
        datos.push([estado, cantidad, porcentaje + '%']);
    });
    
    datos.push(['']);
    datos.push(['']);
    
    // Distribución por categoría
    datos.push(['═══════════════════════════════════════']);
    datos.push(['🔧 DISTRIBUCIÓN POR CATEGORÍA']);
    datos.push(['═══════════════════════════════════════']);
    datos.push(['CATEGORÍA', 'CANTIDAD', 'PORCENTAJE']);
    
    const porCategoria = {};
    herramientas.forEach(h => {
        porCategoria[h.categoria] = (porCategoria[h.categoria] || 0) + 1;
    });
    
    Object.entries(porCategoria).sort((a, b) => b[1] - a[1]).forEach(([categoria, cantidad]) => {
        const porcentaje = ((cantidad / herramientas.length) * 100).toFixed(1);
        datos.push([categoria, cantidad, porcentaje + '%']);
    });
    
    datos.push(['']);
    datos.push(['']);
    
    // Distribución por ranking
    datos.push(['═══════════════════════════════════════']);
    datos.push(['🏆 DISTRIBUCIÓN POR RANKING']);
    datos.push(['═══════════════════════════════════════']);
    datos.push(['RANKING', 'CANTIDAD', 'PORCENTAJE', 'CLASIFICACIÓN']);
    
    const porRanking = {};
    herramientas.forEach(h => {
        const ranking = obtenerRanking(h.serie).ranking || 'N/A';
        porRanking[ranking] = (porRanking[ranking] || 0) + 1;
    });
    
    [1, 2, 3, 4, 5, 'N/A'].forEach(ranking => {
        const cantidad = porRanking[ranking] || 0;
        const porcentaje = ((cantidad / herramientas.length) * 100).toFixed(1);
        const clasificacion = ranking === 'N/A' ? 'Sin Clasificar' : obtenerTextoRanking(ranking);
        datos.push([`Ranking #${ranking}`, cantidad, porcentaje + '%', clasificacion]);
    });
    
    datos.push(['']);
    datos.push(['']);
    
    // Distribución por índice de fallo
    datos.push(['═══════════════════════════════════════']);
    datos.push(['⚠️ DISTRIBUCIÓN POR ÍNDICE DE FALLO']);
    datos.push(['═══════════════════════════════════════']);
    datos.push(['CATEGORÍA', 'CANTIDAD', 'PORCENTAJE']);
    
    const porIndiceFallo = {};
    herramientas.forEach(h => {
        const categoria = obtenerIndiceFallo(h.serie).categoria;
        porIndiceFallo[categoria] = (porIndiceFallo[categoria] || 0) + 1;
    });
    
    ['EXCELENTE', 'BUENA', 'REGULAR', 'PROBLEMÁTICA', 'ALTO RIESGO', 'CRÍTICA', 'EXCLUIDA'].forEach(cat => {
        const cantidad = porIndiceFallo[cat] || 0;
        if (cantidad > 0) {
            const porcentaje = ((cantidad / herramientas.length) * 100).toFixed(1);
            datos.push([cat, cantidad, porcentaje + '%']);
        }
    });
    
    datos.push(['']);
    datos.push(['']);
    
    // Top 5 más arrendadas
    datos.push(['═══════════════════════════════════════']);
    datos.push(['🥇 TOP 5 HERRAMIENTAS MÁS UTILIZADAS']);
    datos.push(['═══════════════════════════════════════']);
    datos.push(['ID', 'NOMBRE', 'DÍAS ARRENDADOS', 'RANKING']);
    
    const herramientasOrdenadas = [...herramientas]
        .map(h => ({
            ...h,
            dias: obtenerRanking(h.serie).diasArrendados || 0
        }))
        .sort((a, b) => b.dias - a.dias)
        .slice(0, 5);
    
    herramientasOrdenadas.forEach((h, index) => {
        const ranking = obtenerRanking(h.serie).ranking;
        datos.push([h.id_maquina, h.nombre, h.dias, `#${ranking}`]);
    });
    
    datos.push(['']);
    datos.push(['']);
    
    // Top 5 más problemáticas
    datos.push(['═══════════════════════════════════════']);
    datos.push(['⚠️ TOP 5 HERRAMIENTAS MÁS PROBLEMÁTICAS']);
    datos.push(['═══════════════════════════════════════']);
    datos.push(['ID', 'NOMBRE', 'MANTENCIONES', 'ÍNDICE FALLO']);
    
    const problemat = [...herramientas]
        .map(h => ({
            ...h,
            mant: obtenerRanking(h.serie).mantencionesEmergencia || 0,
            indice: obtenerIndiceFallo(h.serie).categoria
        }))
        .sort((a, b) => b.mant - a.mant)
        .slice(0, 5);
    
    problemat.forEach(h => {
        datos.push([h.id_maquina, h.nombre, h.mant, h.indice]);
    });
    
    const ws = XLSX.utils.aoa_to_sheet(datos);
    
    // Configurar anchos
    ws['!cols'] = [
        { wch: 35 },
        { wch: 20 },
        { wch: 15 },
        { wch: 20 }
    ];
    
    return ws;
}

// GENERAR HOJA DE ARRIENDOS MEJORADA
// ============================================
async function generarHojaArriendosMejorada(herramientas) {
    const datosArriendos = [];
    let contador = 1;
    
    for (const h of herramientas) {
        try {
            const { data: arriendosActivos } = await supabaseClient
                .from('arriendos')
                .select(`*, historial_arriendos (*)`)
                .or(`herramienta_serie.eq.${h.serie}`)
                .order('fecha_inicio', { ascending: false });
            
            const { data: arriendosBackup } = await supabaseClient
                .from('arriendos_backup')
                .select('*')
                .or(`herramienta_serie.eq.${h.serie}`)
                .order('fecha_inicio', { ascending: false });
            
            if (arriendosActivos) {
                arriendosActivos.forEach(arriendo => {
                    const diasCalculados = calcularDiasDeArriendo(arriendo, h.serie);
                    
                    if (diasCalculados > 0) {
                        datosArriendos.push({
                            'N°': contador++,
                            'SERIE': h.serie,
                            'ID HERRAMIENTA': h.id_maquina,
                            'NOMBRE': h.nombre,
                            'ID ARRIENDO': arriendo.id_arriendo,
                            'EMPRESA': arriendo.nombre_empresa,
                            'RUT': arriendo.rut_empresa,
                            'FECHA INICIO': formatearFechaChilena(arriendo.fecha_inicio),
                            'FECHA TÉRMINO': arriendo.fecha_devolucion ? formatearFechaChilena(arriendo.fecha_devolucion) : 'EN CURSO',
                            'DÍAS': diasCalculados,
                            'ESTADO': arriendo.estado,
                            'VALOR': arriendo.valor_arriendo || 0,
                            'TIPO': arriendo.tipo_arriendo || 'Mensual',
                            'RESPONSABLE': arriendo.responsable_entrega,
                            'GUÍA ENTREGA': arriendo.numero_guia_entrega,
                            'GUÍA DEVOLUCIÓN': arriendo.numero_guia_devolucion || 'Pendiente',
                            'REGISTRO': 'ACTIVO'
                        });
                    }
                });
            }
            
            if (arriendosBackup) {
                arriendosBackup.forEach(arriendo => {
                    const arriendoReconstruido = {
                        fecha_inicio: arriendo.fecha_inicio,
                        fecha_devolucion: arriendo.fecha_devolucion,
                        herramienta_serie: arriendo.herramienta_serie,
                        historial_arriendos: []
                    };
                    
                    const diasCalculados = calcularDiasDeArriendo(arriendoReconstruido, h.serie);
                    
                    if (diasCalculados > 0) {
                        datosArriendos.push({
                            'N°': contador++,
                            'SERIE': h.serie,
                            'ID HERRAMIENTA': h.id_maquina,
                            'NOMBRE': h.nombre,
                            'ID ARRIENDO': arriendo.id_arriendo,
                            'EMPRESA': arriendo.nombre_empresa,
                            'RUT': arriendo.rut_empresa,
                            'FECHA INICIO': formatearFechaChilena(arriendo.fecha_inicio),
                            'FECHA TÉRMINO': arriendo.fecha_devolucion ? formatearFechaChilena(arriendo.fecha_devolucion) : 'N/A',
                            'DÍAS': diasCalculados,
                            'ESTADO': 'ELIMINADO',
                            'VALOR': arriendo.valor_arriendo || 0,
                            'TIPO': arriendo.tipo_arriendo || 'Mensual',
                            'RESPONSABLE': arriendo.responsable_entrega,
                            'GUÍA ENTREGA': arriendo.numero_guia_entrega,
                            'GUÍA DEVOLUCIÓN': arriendo.numero_guia_devolucion || 'N/A',
                            'REGISTRO': 'ELIMINADO'
                        });
                    }
                });
            }
            
        } catch (error) {
            console.error(`Error obteniendo arriendos para ${h.serie}:`, error);
        }
    }
    
    return datosArriendos;
}
// GENERAR HOJA DE MANTENCIONES MEJORADA (CONTINUACIÓN)
// ============================================
async function generarHojaMantencionMejorada(herramientas) {
    const datosMantenciones = [];
    let contador = 1;
    
    for (const h of herramientas) {
        try {
            const { data: historial } = await supabaseClient
                .from('historial_mantenciones')
                .select('*')
                .eq('herramienta_serie', h.serie)
                .order('fecha_fin', { ascending: false });
            
            if (historial && historial.length > 0) {
                for (const m of historial) {
                    let repuestosDetalle = 'Sin repuestos';
                    let costoRepuestos = 0;
                    
                    // Procesar repuestos
                    if (m.estado === 'Eliminada' && m.repuestos_utilizados) {
                        try {
                            const repuestos = JSON.parse(m.repuestos_utilizados);
                            repuestosDetalle = repuestos.map(r => 
                                `${r.nombre} (${r.cantidad_usada} unid.)`
                            ).join('; ');
                            costoRepuestos = repuestos.reduce((sum, r) => 
                                sum + (r.cantidad_usada * (r.precio || 0)), 0
                            );
                        } catch (e) {
                            console.error('Error parsing repuestos:', e);
                        }
                    } else {
                        const { data: mantencionActiva } = await supabaseClient
                            .from('mantenimientos')
                            .select('id')
                            .eq('herramienta_serie', m.herramienta_serie)
                            .eq('tipo_mantenimiento', m.tipo_mantenimiento)
                            .eq('tecnico', m.tecnico)
                            .limit(1)
                            .maybeSingle();
                        
                        if (mantencionActiva) {
                            const { data: repuestos } = await supabaseClient
                                .from('mantencion_repuestos')
                                .select(`
                                    *,
                                    repuestos:repuesto_id (
                                        codigo,
                                        nombre,
                                        precio
                                    )
                                `)
                                .eq('mantencion_id', mantencionActiva.id);
                            
                            if (repuestos && repuestos.length > 0) {
                                repuestosDetalle = repuestos.map(r => 
                                    `${r.repuestos.nombre} (${r.cantidad_usada} unid.)`
                                ).join('; ');
                                costoRepuestos = repuestos.reduce((sum, r) => 
                                    sum + (r.cantidad_usada * (r.repuestos?.precio || 0)), 0
                                );
                            }
                        }
                    }
                    
                    const costoTotal = (m.costo || 0) + costoRepuestos;
                    
                    datosMantenciones.push({
                        'N°': contador++,
                        'SERIE': h.serie,
                        'ID HERRAMIENTA': h.id_maquina,
                        'NOMBRE': h.nombre,
                        'TIPO MANTENCIÓN': m.tipo_mantenimiento,
                        'ESTADO': m.estado,
                        'TÉCNICO': m.tecnico,
                        'PRIORIDAD': m.prioridad || 'Media',
                        'FECHA INICIO': formatearFechaChilena(m.fecha_inicio),
                        'FECHA FIN': formatearFechaChilena(m.fecha_fin),
                        'DURACIÓN (HORAS)': m.tiempo_total_horas || 0,
                        'COSTO MANO OBRA': m.costo || 0,
                        'COSTO REPUESTOS': costoRepuestos,
                        'COSTO TOTAL': costoTotal,
                        'UBICACIÓN': m.ubicacion || 'No especificada',
                        'REPUESTOS UTILIZADOS': repuestosDetalle,
                        'OBSERVACIONES': m.observaciones || 'Sin observaciones',
                        'REGISTRO': m.estado === 'Eliminada' ? 'ELIMINADO' : 'COMPLETADO'
                    });
                }
            }
            
        } catch (error) {
            console.error(`Error obteniendo mantenciones para ${h.serie}:`, error);
        }
    }
    
    return datosMantenciones;
}

// CREAR HOJA DE PORTADA
// ============================================
function crearHojaPortada(totalHerramientas) {
    const fecha = new Date();
    const fechaFormateada = fecha.toLocaleDateString('es-CL', { 
        day: '2-digit', 
        month: 'long', 
        year: 'numeric' 
    });
    const horaFormateada = fecha.toLocaleTimeString('es-CL');
    
    const datosPortada = [
        [''],
        ['REPORTE DE INVENTARIO'],
        ['SISTEMA DE GESTIÓN DE HERRAMIENTAS'],
        [''],
        [''],
        ['Información del Reporte:'],
        ['Fecha de Generación:', fechaFormateada],
        ['Hora:', horaFormateada],
        ['Total de Herramientas:', totalHerramientas],
        ['Usuario:', 'Sistema'],
        [''],
        [''],
        ['Este documento contiene información confidencial'],
        ['Propiedad de la empresa'],
        [''],
        ['Hojas incluidas:'],
        ['📊 Resumen - Información general de herramientas'],
        ['🚚 Historial Arriendos - Registro completo de arriendos'],
        ['🔧 Historial Mantenciones - Registro de mantenciones'],
        ['📈 Estadísticas - Análisis y métricas clave']
    ];
    
    const ws = XLSX.utils.aoa_to_sheet(datosPortada);
    
    // Estilos para portada
    ws['!cols'] = [
        { wch: 30 },
        { wch: 40 }
    ];
    
    // Título principal
    if (ws['A2']) {
        ws['A2'].s = {
            font: { bold: true, sz: 20, color: { rgb: "FFFFFF" } },
            fill: { fgColor: { rgb: "1F4E78" } },
            alignment: { horizontal: "center", vertical: "center" }
        };
    }
    
    if (ws['A3']) {
        ws['A3'].s = {
            font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
            fill: { fgColor: { rgb: "2E75B5" } },
            alignment: { horizontal: "center", vertical: "center" }
        };
    }
    
    // Merge cells para título
    ws['!merges'] = [
        { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } }, // Título principal
        { s: { r: 2, c: 0 }, e: { r: 2, c: 1 } }  // Subtítulo
    ];
    
    return ws;
}

// ============================================
// CREAR HOJA DE ESTADÍSTICAS
// ============================================
function crearHojaEstadisticas(herramientas) {
    const estadisticas = [];
    
    // Resumen general
    estadisticas.push(['ESTADÍSTICAS GENERALES', '']);
    estadisticas.push(['Total de Herramientas:', herramientas.length]);
    estadisticas.push(['']);
    
    // Por estado
    estadisticas.push(['DISTRIBUCIÓN POR ESTADO', '']);
    const porEstado = {};
    herramientas.forEach(h => {
        porEstado[h.estado] = (porEstado[h.estado] || 0) + 1;
    });
    Object.entries(porEstado).forEach(([estado, cantidad]) => {
        estadisticas.push([estado, cantidad]);
    });
    estadisticas.push(['']);
    
    // Por categoría
    estadisticas.push(['DISTRIBUCIÓN POR CATEGORÍA', '']);
    const porCategoria = {};
    herramientas.forEach(h => {
        porCategoria[h.categoria] = (porCategoria[h.categoria] || 0) + 1;
    });
    Object.entries(porCategoria).forEach(([categoria, cantidad]) => {
        estadisticas.push([categoria, cantidad]);
    });
    estadisticas.push(['']);
    
    // Por ranking
    estadisticas.push(['DISTRIBUCIÓN POR RANKING', '']);
    const porRanking = {};
    herramientas.forEach(h => {
        const ranking = obtenerRanking(h.serie).ranking || 'N/A';
        porRanking[`Ranking #${ranking}`] = (porRanking[`Ranking #${ranking}`] || 0) + 1;
    });
    Object.entries(porRanking).forEach(([ranking, cantidad]) => {
        estadisticas.push([ranking, cantidad]);
    });
    estadisticas.push(['']);
    
    // Por índice de fallo
    estadisticas.push(['DISTRIBUCIÓN POR ÍNDICE DE FALLO', '']);
    const porIndiceFallo = {};
    herramientas.forEach(h => {
        const categoria = obtenerIndiceFallo(h.serie).categoria;
        porIndiceFallo[categoria] = (porIndiceFallo[categoria] || 0) + 1;
    });
    Object.entries(porIndiceFallo).forEach(([categoria, cantidad]) => {
        estadisticas.push([categoria, cantidad]);
    });
    
    const ws = XLSX.utils.aoa_to_sheet(estadisticas);
    
    ws['!cols'] = [
        { wch: 35 },
        { wch: 15 }
    ];
    
    return ws;
}


// ============================================
// APLICAR ESTILOS PROFESIONALES
// ============================================
function aplicarEstilosProfesionales(ws, datos, tipo) {
    if (!datos || datos.length === 0) return;
    
    // Ajustar ancho de columnas inteligentemente
    const columnas = Object.keys(datos[0] || {});
    const wscols = columnas.map(col => {
        let maxLength = col.length;
        
        // Calcular el ancho máximo basado en el contenido
        datos.forEach(row => {
            const cellValue = String(row[col] || '');
            if (cellValue.length > maxLength) {
                maxLength = cellValue.length;
            }
        });
        
        // Límites mínimos y máximos
        const width = Math.max(10, Math.min(maxLength + 3, 50));
        return { wch: width };
    });
    ws['!cols'] = wscols;
    
    const range = XLSX.utils.decode_range(ws['!ref']);
    
    // Estilo del encabezado (más profesional)
    for (let C = range.s.c; C <= range.e.c; ++C) {
        const address = XLSX.utils.encode_col(C) + "1";
        if (!ws[address]) continue;
        
        let colorEncabezado = "1F4E78"; // Azul oscuro por defecto
        
        if (tipo === 'arriendos') colorEncabezado = "217346"; // Verde
        else if (tipo === 'mantenciones') colorEncabezado = "C65911"; // Naranja
        else if (tipo === 'resumen') colorEncabezado = "2E75B5"; // Azul
        
        ws[address].s = {
            font: { 
                bold: true, 
                color: { rgb: "FFFFFF" }, 
                sz: 11,
                name: "Calibri"
            },
            fill: { fgColor: { rgb: colorEncabezado } },
            alignment: { 
                horizontal: "center", 
                vertical: "center", 
                wrapText: true 
            },
            border: {
                top: { style: "medium", color: { rgb: "000000" } },
                bottom: { style: "medium", color: { rgb: "000000" } },
                left: { style: "thin", color: { rgb: "000000" } },
                right: { style: "thin", color: { rgb: "000000" } }
            }
        };
    }
    
    // Aplicar estilos a las celdas de datos
    for (let R = range.s.r + 1; R <= range.e.r; ++R) {
        for (let C = range.s.c; C <= range.e.c; ++C) {
            const address = XLSX.utils.encode_col(C) + (R + 1);
            if (!ws[address]) continue;
            
            if (!ws[address].s) ws[address].s = {};
            
            // Bordes
            ws[address].s.border = {
                top: { style: "thin", color: { rgb: "D0D0D0" } },
                bottom: { style: "thin", color: { rgb: "D0D0D0" } },
                left: { style: "thin", color: { rgb: "D0D0D0" } },
                right: { style: "thin", color: { rgb: "D0D0D0" } }
            };
            
            // Alternar colores de fila (más sutil y profesional)
            if (R % 2 === 0) {
                ws[address].s.fill = { fgColor: { rgb: "F2F2F2" } };
            } else {
                ws[address].s.fill = { fgColor: { rgb: "FFFFFF" } };
            }
            
            // Alineación
            ws[address].s.alignment = { 
                vertical: "center",
                wrapText: false,
                horizontal: "left"
            };
            
            // Fuente
            ws[address].s.font = {
                name: "Calibri",
                sz: 10
            };
        }
    }
    
    // Aplicar formato especial a columnas específicas
    for (let R = range.s.r + 1; R <= range.e.r; ++R) {
        for (let C = range.s.c; C <= range.e.c; ++C) {
            const colName = XLSX.utils.encode_col(C);
            const cellAddress = colName + (R + 1);
            const headerAddress = colName + "1";
            
            if (!ws[cellAddress] || !ws[headerAddress]) continue;
            
            const headerValue = ws[headerAddress].v;
            const cellValue = ws[cellAddress].v;
            
            // Formato de moneda
            if (headerValue && (
                headerValue.includes('Valor') || 
                headerValue.includes('Costo') || 
                headerValue.includes('Precio') ||
                headerValue.includes('Total')
            )) {
                if (typeof cellValue === 'number') {
                    ws[cellAddress].z = '"$"#,##0';
                    ws[cellAddress].s.alignment = { ...ws[cellAddress].s.alignment, horizontal: "right" };
                }
            }
            
            // Formato de porcentaje
            if (headerValue && (headerValue.includes('%') || headerValue.includes('Tasa'))) {
                if (typeof cellValue === 'number') {
                    ws[cellAddress].z = '0.0"%"';
                    ws[cellAddress].s.alignment = { ...ws[cellAddress].s.alignment, horizontal: "center" };
                }
            }
            
            // Formato de números
            if (headerValue && (
                headerValue.includes('Días') ||
                headerValue.includes('Cantidad') ||
                headerValue.includes('Score')
            )) {
                if (typeof cellValue === 'number') {
                    ws[cellAddress].z = '#,##0';
                    ws[cellAddress].s.alignment = { ...ws[cellAddress].s.alignment, horizontal: "center" };
                }
            }
            
            // Formato de ranking
            if (headerValue && headerValue.includes('Ranking')) {
                ws[cellAddress].s.alignment = { ...ws[cellAddress].s.alignment, horizontal: "center" };
                ws[cellAddress].s.font = { ...ws[cellAddress].s.font, bold: true };
                
                // Color según ranking
                if (cellValue && cellValue.includes('#1')) {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "C6EFCE" } };
                    ws[cellAddress].s.font.color = { rgb: "006100" };
                } else if (cellValue && cellValue.includes('#5')) {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "FFC7CE" } };
                    ws[cellAddress].s.font.color = { rgb: "9C0006" };
                }
            }
            
            // Formato de estado
            if (headerValue && headerValue.includes('Estado')) {
                ws[cellAddress].s.alignment = { ...ws[cellAddress].s.alignment, horizontal: "center" };
                ws[cellAddress].s.font = { ...ws[cellAddress].s.font, bold: true };
                
                if (cellValue === 'Disponible') {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "C6EFCE" } };
                    ws[cellAddress].s.font.color = { rgb: "006100" };
                } else if (cellValue === 'En Mantención' || cellValue === 'Eliminado' || cellValue === 'Eliminada') {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "FFEB9C" } };
                    ws[cellAddress].s.font.color = { rgb: "9C6500" };
                } else if (cellValue === 'Extraviada' || cellValue === 'Fuera de Servicio') {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "FFC7CE" } };
                    ws[cellAddress].s.font.color = { rgb: "9C0006" };
                }
            }
            
            // Formato de categoría de fallo
            if (headerValue && headerValue.includes('Fallo')) {
                ws[cellAddress].s.alignment = { ...ws[cellAddress].s.alignment, horizontal: "center" };
                ws[cellAddress].s.font = { ...ws[cellAddress].s.font, bold: true };
                
                if (cellValue === 'EXCELENTE') {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "C6EFCE" } };
                    ws[cellAddress].s.font.color = { rgb: "006100" };
                } else if (cellValue === 'CRÍTICA') {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "FFC7CE" } };
                    ws[cellAddress].s.font.color = { rgb: "9C0006" };
                } else if (cellValue === 'ALTO RIESGO' || cellValue === 'PROBLEMÁTICA') {
                    ws[cellAddress].s.fill = { fgColor: { rgb: "FFEB9C" } };
                    ws[cellAddress].s.font.color = { rgb: "9C6500" };
                }
            }
        }
    }
    
    // Congelar primera fila (encabezados)
    ws['!freeze'] = { xSplit: 0, ySplit: 1 };
    
    // Filtros automáticos
    ws['!autofilter'] = { ref: XLSX.utils.encode_range(range) };
}
// ============================================
// GENERAR HOJA DE MANTENCIONES
// ============================================
async function generarHojaMantenciones(herramientas) {
    const datosMantenciones = [];
    
    for (const h of herramientas) {
        try {
            // Obtener historial de mantenciones (incluye completadas y eliminadas)
            const { data: historial } = await supabaseClient
                .from('historial_mantenciones')
                .select('*')
                .eq('herramienta_serie', h.serie)
                .order('fecha_fin', { ascending: false });
            
            if (historial && historial.length > 0) {
                for (const m of historial) {
                    let repuestosDetalle = '';
                    let costoRepuestos = 0;
                    
                    // Procesar repuestos
                    if (m.estado === 'Eliminada' && m.repuestos_utilizados) {
                        try {
                            const repuestos = JSON.parse(m.repuestos_utilizados);
                            repuestosDetalle = repuestos.map(r => 
                                `${r.nombre} (${r.codigo}): ${r.cantidad_usada} unid.`
                            ).join(' | ');
                            costoRepuestos = repuestos.reduce((sum, r) => 
                                sum + (r.cantidad_usada * (r.precio || 0)), 0
                            );
                        } catch (e) {
                            console.error('Error parsing repuestos:', e);
                        }
                    } else {
                        // Para mantenciones activas, buscar repuestos en la tabla
                        const { data: mantencionActiva } = await supabaseClient
                            .from('mantenimientos')
                            .select('id')
                            .eq('herramienta_serie', m.herramienta_serie)
                            .eq('tipo_mantenimiento', m.tipo_mantenimiento)
                            .eq('tecnico', m.tecnico)
                            .limit(1)
                            .maybeSingle();
                        
                        if (mantencionActiva) {
                            const { data: repuestos } = await supabaseClient
                                .from('mantencion_repuestos')
                                .select(`
                                    *,
                                    repuestos:repuesto_id (
                                        codigo,
                                        nombre,
                                        precio
                                    )
                                `)
                                .eq('mantencion_id', mantencionActiva.id);
                            
                            if (repuestos && repuestos.length > 0) {
                                repuestosDetalle = repuestos.map(r => 
                                    `${r.repuestos.nombre} (${r.repuestos.codigo}): ${r.cantidad_usada} unid.`
                                ).join(' | ');
                                costoRepuestos = repuestos.reduce((sum, r) => 
                                    sum + (r.cantidad_usada * (r.repuestos?.precio || 0)), 0
                                );
                            }
                        }
                    }
                    
                    const costoTotal = (m.costo || 0) + costoRepuestos;
                    
                    datosMantenciones.push({
                        'Serie Herramienta': h.serie,
                        'ID Herramienta': h.id_maquina,
                        'Nombre Herramienta': h.nombre,
                        'Tipo Mantención': m.tipo_mantenimiento,
                        'Estado': m.estado,
                        'Técnico': m.tecnico,
                        'Prioridad': m.prioridad || 'Media',
                        'Fecha Inicio': formatearFechaChilena(m.fecha_inicio),
                        'Fecha Fin': formatearFechaChilena(m.fecha_fin),
                        'Fecha Programada': m.fecha_programada ? formatearFechaChilena(m.fecha_programada) : 'N/A',
                        'Tiempo (horas)': m.tiempo_total_horas || 0,
                        'Costo Mano Obra': m.costo || 0,
                        'Costo Repuestos': costoRepuestos,
                        'Costo Total': costoTotal,
                        'Ubicación': m.ubicacion || 'N/A',
                        'Observaciones': m.observaciones || '',
                        'Repuestos Utilizados': repuestosDetalle || 'Ninguno',
                        'Tipo Registro': m.estado === 'Eliminada' ? 'ELIMINADA (PRESERVADA)' : 'COMPLETADA'
                    });
                }
            }
            
        } catch (error) {
            console.error(`Error obteniendo mantenciones para ${h.serie}:`, error);
        }
    }
    
    return datosMantenciones;
}

// ============================================
// APLICAR ESTILOS AL EXCEL
// ============================================
function aplicarEstilos(ws, datos) {
    if (!datos || datos.length === 0) return;
    
    // Ajustar ancho de columnas
    const columnas = Object.keys(datos[0] || {});
    const wscols = columnas.map(col => {
        const maxLength = Math.max(
            col.length,
            ...datos.map(row => String(row[col] || '').length)
        );
        return { wch: Math.min(maxLength + 2, 60) };
    });
    ws['!cols'] = wscols;
    
    // Aplicar estilo al encabezado
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let C = range.s.c; C <= range.e.c; ++C) {
        const address = XLSX.utils.encode_col(C) + "1";
        if (!ws[address]) continue;
        ws[address].s = {
            font: { bold: true, color: { rgb: "FFFFFF" }, sz: 12 },
            fill: { fgColor: { rgb: "4472C4" } },
            alignment: { horizontal: "center", vertical: "center", wrapText: true }
        };
    }
    
    // Aplicar bordes y alineación a todas las celdas
    for (let R = range.s.r; R <= range.e.r; ++R) {
        for (let C = range.s.c; C <= range.e.c; ++C) {
            const address = XLSX.utils.encode_col(C) + (R + 1);
            if (!ws[address]) continue;
            
            if (!ws[address].s) ws[address].s = {};
            
            ws[address].s.border = {
                top: { style: "thin", color: { rgb: "D0D0D0" } },
                bottom: { style: "thin", color: { rgb: "D0D0D0" } },
                left: { style: "thin", color: { rgb: "D0D0D0" } },
                right: { style: "thin", color: { rgb: "D0D0D0" } }
            };
            
            // Alternar colores de fila
            if (R > 0 && R % 2 === 0) {
                ws[address].s.fill = { fgColor: { rgb: "F8F9FA" } };
            }
            
            // Alineación
            ws[address].s.alignment = { 
                vertical: "center",
                wrapText: true
            };
        }
    }
    
    // Aplicar formato de moneda a columnas específicas
    for (let R = range.s.r + 1; R <= range.e.r; ++R) {
        for (let C = range.s.c; C <= range.e.c; ++C) {
            const colName = XLSX.utils.encode_col(C);
            const cellAddress = colName + (R + 1);
            const headerAddress = colName + "1";
            
            if (!ws[cellAddress] || !ws[headerAddress]) continue;
            
            const headerValue = ws[headerAddress].v;
            
            // Formato de moneda para columnas de valor/costo
            if (headerValue && (
                headerValue.includes('Valor') || 
                headerValue.includes('Costo') || 
                headerValue.includes('Precio')
            )) {
                if (typeof ws[cellAddress].v === 'number') {
                    ws[cellAddress].z = '$#,##0';
                }
            }
            
            // Formato de porcentaje
            if (headerValue && headerValue.includes('%')) {
                if (typeof ws[cellAddress].v === 'number') {
                    ws[cellAddress].z = '0.0"%"';
                }
            }
        }
    }
}


// FUNCIONES DEL BUSCADOR EN EL MODAL MEJORADAS
// ============================================
function filtrarHerramientasModal() {
    const busqueda = document.getElementById('buscarEnModal').value.toLowerCase().trim();
    const lista = document.getElementById('listaHerramientasExportar');
    const items = lista.querySelectorAll('[data-herramienta-item]');
    
    let visibles = 0;
    
    items.forEach(item => {
        // Obtener todos los datos del item
        const checkbox = item.querySelector('input[type="checkbox"]');
        const serie = checkbox.getAttribute('data-serie');
        const idMaquina = checkbox.getAttribute('data-id');
        const nombre = checkbox.getAttribute('data-nombre');
        const marca = checkbox.getAttribute('data-marca');
        const modelo = checkbox.getAttribute('data-modelo');
        const estado = checkbox.getAttribute('data-estado');
        const categoria = checkbox.getAttribute('data-categoria');
        
        // Buscar en todos los campos
        const textoCompleto = [
            serie, idMaquina, nombre, marca, modelo, estado, categoria,
            item.textContent
        ].join(' ').toLowerCase();
        
        if (textoCompleto.includes(busqueda)) {
            item.style.display = '';
            visibles++;
        } else {
            item.style.display = 'none';
        }
    });
    
    const contadorVisibles = document.getElementById('contadorVisibles');
    if (contadorVisibles) {
        contadorVisibles.textContent = visibles;
        contadorVisibles.style.color = visibles === 0 ? '#dc3545' : '#28a745';
    }
    
    actualizarContador();
}

function seleccionarSoloVisibles() {
    const lista = document.getElementById('listaHerramientasExportar');
    const items = lista.querySelectorAll('[data-herramienta-item]');
    
    items.forEach(item => {
        const checkbox = item.querySelector('input[type="checkbox"]');
        if (item.style.display !== 'none') {
            checkbox.checked = true;
        }
    });
    
    actualizarContador();
    mostrarAlerta('✅ Herramientas visibles seleccionadas', 'success');
}

// FUNCIÓN MEJORADA: Abrir modal con contador total
// ============================================
function abrirModalExportar() {
    const modal = document.getElementById('modalExportar');
    const lista = document.getElementById('listaHerramientasExportar');
    
    // Generar lista de herramientas con checkboxes
    lista.innerHTML = '';
    
    herramientasFiltradas.forEach((h, index) => {
        const rankingData = obtenerRanking(h.serie);
        const indiceFallo = obtenerIndiceFallo(h.serie);
        
        const div = document.createElement('div');
        div.setAttribute('data-herramienta-item', '');
        div.style.cssText = 'padding: 10px; margin: 6px 0; background: #f8f9fa; border-radius: 6px; display: flex; align-items: center; gap: 12px; border-left: 4px solid #007bff;';
        
        div.innerHTML = `
            <input type="checkbox" id="herr_${index}" data-serie="${h.serie}" checked 
                   onchange="actualizarContador()" 
                   style="width: 18px; height: 18px; cursor: pointer;">
            <label for="herr_${index}" style="cursor: pointer; flex: 1; margin: 0;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <strong style="color: #007bff;">${h.id_maquina}</strong> - ${h.nombre}
                        <br>
                        <small style="color: #666;">Serie: ${h.serie} | ${h.marca} ${h.modelo}</small>
                    </div>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <span style="background: ${obtenerColorRanking(rankingData.ranking)}; color: white; padding: 4px 10px; border-radius: 12px; font-size: 0.8em; font-weight: bold;">
                            Rank #${rankingData.ranking || 'N/A'}
                        </span>
                        <span style="background: ${indiceFallo.color}; color: white; padding: 4px 10px; border-radius: 12px; font-size: 0.8em; font-weight: bold;">
                            ${indiceFallo.categoria}
                        </span>
                    </div>
                </div>
            </label>
        `;
        
        lista.appendChild(div);
    });
    
    // Actualizar contadores
    document.getElementById('contadorTotal').textContent = herramientasFiltradas.length;
    document.getElementById('contadorVisibles').textContent = herramientasFiltradas.length;
    actualizarContador();
    
    modal.style.display = 'flex';
}
// ============================================
// INICIALIZACIÓN
// ============================================
window.onload = function() {
    cargarInventario();
    configurarCierreModalClick();
};